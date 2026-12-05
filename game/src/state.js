// state.js — the game state and its actions: new game, route plotting,
// flying, scanning, surveying. Every action is a real rule the player uses;
// staging builds on the same actions.
'use strict';

import {
  START_FUEL, EXPEDITION_DAYS, CORES_TO_WIN, TUNING, ATLAS_GATE,
} from './config.js';
import { generateWorld, routeCost, homeLineFuel, worldById } from './world.js';
import { startFlight } from './navigation.js';
import { scanAnswer, canScan } from './scan.js';
import { logFind, nextFindFor } from './discoveries.js';

/** A fresh expedition. */
export function newGame(seed) {
  return {
    seed,
    world: generateWorld(seed),
    day: 1,
    fuel: START_FUEL,
    fuelCap: 100,
    atlas: 0,
    cores: 0,
    lade: 0,
    holdT: 0,
    holdMax: 30,
    heat: 9,
    hull: 91,
    charted: new Set(['brazier']),
    scanned: new Set(),
    surveyed: new Set(),
    log: [],
    upgrades: [],
    ship: { x: 150, y: 168, angle: 0, vx: 0, vy: 0, world: 'brazier' },
    route: null,
    flying: false,
    flight: null,
    hail: null,
    scan: null,
    popup: null,
    refit: false,
    refitSel: 0,
    paused: false,
    over: false,
    won: false,
    overText: '',
    muted: false,
    slingUsed: false,
    knotBurned: false,
    shot: null,
    camera: null,
    keys: null,
    homeCost: 0,
    homeFromDest: 0,
    fuelAfterRoute: START_FUEL,
    homeShort: 0,
  };
}

/** Charter progress: the combine's 8 milestones. */
export function charterOf(state) {
  const wondersDone = state.world.wonders.filter((w) => w.found >= w.needs).length;
  return Math.min(8, Math.floor(state.cores / 2) + (state.slingUsed ? 1 : 0) + wondersDone);
}

/**
 * refreshDerived(state) — recompute the home-line figures the HUD shows.
 * Called after every action so the panels never lie.
 */
export function refreshDerived(state) {
  state.homeCost = homeLineFuel(state);
  if (state.route) {
    const dest = worldById(state.world, state.route.to);
    state.fuelAfterRoute = Math.max(0, state.fuel - state.route.cruiseFuel);
    state.homeFromDest = Math.max(4, Math.round(
      Math.hypot(dest.x - 150, dest.y - 168) * TUNING.fuelPerPx));
    state.homeShort = Math.max(0, state.homeFromDest - state.fuelAfterRoute);
  } else {
    state.fuelAfterRoute = state.fuel;
    state.homeFromDest = state.homeCost;
    state.homeShort = 0;
  }
}

/**
 * plotRoute(state, worldId) — plot a route to a world. Returns the cost.
 * null clears the route.
 */
export function plotRoute(state, worldId) {
  if (!worldId) {
    state.route = null;
    state.scan = null;
    refreshDerived(state);
    return null;
  }
  const dest = worldById(state.world, worldId);
  if (!dest) return null;
  const cost = routeCost(state.ship, dest, 'cruise', state);
  state.route = { ...cost, to: worldId };
  refreshDerived(state);
  return state.route;
}

/**
 * flyRoute(state) — fly the plotted route. Fuel and days come off now;
 * the ship animates along the bent path and arrives at the destination.
 * Returns false when there is nothing to fly or not enough fuel.
 */
export function flyRoute(state) {
  const r = state.route;
  if (!r || state.flying || state.over || state.paused) return false;
  if (state.fuel < r.cruiseFuel) {
    state.popup = { text: 'NOT ENOUGH FUEL', sub: `NEED ${r.cruiseFuel} · HAVE ${state.fuel} — BURN KNOT OR HAIL` };
    return false;
  }
  const dest = worldById(state.world, r.to);
  const via = r.via ? worldById(state.world, r.via) : null;
  state.fuel -= r.cruiseFuel;
  // The sling's saved days come off the clock, but a hop never takes less
  // than 0.1 day however hard the rim pays.
  state.day = Math.min(EXPEDITION_DAYS, +(state.day + Math.max(0.1, r.cruiseDays - r.slingDays)).toFixed(1));
  if (r.sling > 0) {
    state.slingUsed = true;
    state.popup = { text: `SLING +${r.sling} M/S · 0 FUEL`, sub: 'GRAVITY PAYS — THE RIM GIVES WHAT THE TANK CANNOT' };
  }
  state.flight = startFlight(
    { x: state.ship.x, y: state.ship.y }, dest, via, 1400);
  state.flying = true;
  state.flightDest = dest.id;
  return true;
}

/** Arrive at the end of a flight: chart the world, check the win/lose. */
export function arrive(state) {
  const dest = worldById(state.world, state.flightDest);
  state.ship.x = dest.x;
  state.ship.y = dest.y;
  state.ship.world = dest.id;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.charted.add(dest.id);
  state.flying = false;
  state.flight = null;
  state.route = null;
  refreshDerived(state);
  checkEnd(state);
}

/**
 * scanCurrent(state) — scan the plotted destination, or the world the ship
 * sits on. Reveals the answer; a scan that answers is the game's feedback.
 */
export function scanCurrent(state) {
  const targetId = state.route ? state.route.to : state.ship.world;
  if (!targetId) return null;
  const w = worldById(state.world, targetId);
  if (!canScan(state, w)) return null;
  state.scanned.add(w.id);
  state.charted.add(w.id);
  state.scan = scanAnswer(state, w);
  const find = nextFindFor(state, w.id);
  if (find) w.scanLine = `SURVEY FILES ${find.name} +${find.value.toLocaleString('en-US')}`;
  else if (w.id === 'gildedorchard') w.scanLine = 'RIM BAND PAYS +12 TO +48 M/S FREE';
  else if (w.id === 'midnightgate') w.scanLine = state.atlas < ATLAS_GATE
    ? 'WONDER GATE — OPENS AT ATLAS 1,500'
    : 'WONDER GATE — 3 FINDS TO OPEN';
  else w.scanLine = 'NOTHING LEFT TO FILE HERE';
  refreshDerived(state);
  return state.scan;
}

/**
 * surveyCurrent(state) — survey the world the ship sits on: files its next
 * find, banks its core, costs a day and 2 fuel. The log grows for real.
 */
export function surveyCurrent(state) {
  const w = worldById(state.world, state.ship.world);
  if (!w || state.surveyed.has(w.id) || w.core <= 0) return null;
  if (state.fuel < TUNING.surveyFuel) return null;
  const find = nextFindFor(state, w.id);
  if (!find) return null;
  state.fuel -= TUNING.surveyFuel;
  state.day = Math.min(EXPEDITION_DAYS, state.day + TUNING.surveyDays);
  const entry = logFind(state, find);
  state.surveyed.add(w.id);
  state.cores += 1;
  state.popup = {
    text: `+${entry.value.toLocaleString('en-US')} · ${entry.name}`,
    sub: entry.wonder ? `WONDER TRAIL — ${entry.wonder}` : 'DISCOVERY LANDS — FILED TO THE LOG',
  };
  refreshDerived(state);
  checkEnd(state);
  return entry;
}

/** End-of-expedition checks: day 40, fuel 0, hull 0, or the win. */
export function checkEnd(state) {
  if (state.over) return;
  if (state.cores >= CORES_TO_WIN && state.ship.world === 'brazier') {
    state.over = true;
    state.won = true;
    state.overText = '12 CORES FILED AND HOME — THE EMBER REACH IS CHARTED';
    return;
  }
  if (state.day >= EXPEDITION_DAYS) {
    state.over = true;
    state.overText = `DAY 40 — THE EXPEDITION CLOSES · ${state.cores} OF 12 CORES FILED`;
    return;
  }
  if (state.fuel <= 0) {
    state.over = true;
    state.overText = 'ADRIFT — THE TANK IS DRY AND THE LINE IS OUT OF REACH';
    return;
  }
  if (state.hull <= 0) {
    state.over = true;
    state.overText = 'WRECK — THE HULL GAVE OUT IN THE DARK';
  }
}
