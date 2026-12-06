// state.js — the game state and its actions: new game, route plotting,
// flying, scanning, surveying. Every action is a real rule the player uses;
// staging builds on the same actions.
'use strict';

import {
  START_FUEL, EXPEDITION_DAYS, CORES_TO_WIN, TUNING, ATLAS_GATE,
} from './config.js';
import { generateWorld, routeCost, routeModeCost, homeLineFuel, worldById, canSurvey } from './world.js';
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
    fuelCap: 200,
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
    // V8.1: every find ever filed, independent of what the hold still
    // carries — a traded or burned find stays collected (discoveries.js).
    collected: new Set(),
    // V8.1: the hail schedule lives in state now, so restart() resets it
    // with everything else (main.js used to keep it in a closure that
    // restart never touched, and a restarted run got no day-5 hail).
    lastHailDay: 0,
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
 * Called after every action so the panels never lie. fuelAfterRoute uses
 * the SELECTED mode's cost (cruise / hard / sling) plus any hazard costs,
 * so the HOME LINE panel quotes the flight the player is about to make.
 */
export function refreshDerived(state) {
  state.homeCost = homeLineFuel(state);
  if (state.route) {
    const dest = worldById(state.world, state.route.to);
    const cost = routeModeCost(state.route);
    state.fuelAfterRoute = Math.max(0, state.fuel - cost.fuel);
    // V8.1: the fuel home from the destination is the ACTUAL cruise
    // charge from there — Bram's −2 and the home leg's hazards included —
    // not the raw distance (Frost Silo 55→53, Sootfall 29→31, Midnight
    // Gate 82→86). Home itself costs nothing.
    state.homeFromDest = dest.id === 'brazier' ? 0 : routeModeCost(
      routeCost(dest, worldById(state.world, 'brazier'), 'cruise', state),
    ).fuel;
    state.homeShort = Math.max(0, state.homeFromDest - state.fuelAfterRoute);
  } else {
    state.fuelAfterRoute = state.fuel;
    state.homeFromDest = state.homeCost;
    state.homeShort = 0;
  }
}

/**
 * plotRoute(state, worldId) — plot a route to a world. Returns the cost.
 * null clears the route. A fresh plot starts in CRUISE; the player picks
 * HARD (H) or SLING (G) before flying — the choice is the mechanic.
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
  state.route = { ...cost, to: worldId, mode: 'cruise' };
  refreshDerived(state);
  return state.route;
}

/**
 * setRouteMode(state, mode) — pick how the plotted route is flown:
 * 'cruise' (cheap, slow), 'hard' (dear, 0.4 day), 'sling' (cruise fuel,
 * banks the rim's saved days — only when the route bends past a rim).
 * Returns the mode in effect. The LEG panel marks the selection.
 * V8.1: the mode also picks the hazard set — a sling is charged the
 * hazards on its bent curve, cruise/hard the hazards on the straight
 * chord — so the cost the panel shows is the cost of the path flown.
 */
export function setRouteMode(state, mode) {
  const r = state.route;
  if (!r) return null;
  if (mode === 'sling' && !(r.sling > 0)) return r.mode;
  if (mode !== 'cruise' && mode !== 'hard' && mode !== 'sling') return r.mode;
  r.mode = mode;
  if (mode === 'sling') {
    r.hazardFuel = r.slingHazardFuel || 0;
    r.hazardDays = r.slingHazardDays || 0;
    r.hazardHull = r.slingHazardHull || 0;
    r.hazardHeat = r.slingHazardHeat || 0;
    r.hazardsCrossed = r.slingHazardsCrossed || [];
  } else {
    r.hazardFuel = r.chordHazardFuel ?? r.hazardFuel;
    r.hazardDays = r.chordHazardDays ?? r.hazardDays;
    r.hazardHull = r.chordHazardHull ?? r.hazardHull;
    r.hazardHeat = r.chordHazardHeat ?? r.hazardHeat;
    r.hazardsCrossed = r.chordHazardsCrossed ?? r.hazardsCrossed;
  }
  refreshDerived(state);
  return r.mode;
}

/**
 * flyRoute(state) — fly the plotted route in its SELECTED mode. Fuel, days,
 * hull and heat come off now (hazard crossing costs included); the ship
 * animates along the path and arrives at the destination. The sling mode
 * bends the flight through the rim; cruise and hard fly direct.
 * Returns false when there is nothing to fly or not enough fuel.
 */
export function flyRoute(state) {
  const r = state.route;
  if (!r || state.flying || state.over || state.paused) return false;
  const cost = routeModeCost(r);
  if (state.fuel < cost.fuel) {
    state.popup = { text: 'NOT ENOUGH FUEL', sub: `NEED ${cost.fuel} · HAVE ${state.fuel} — BURN KNOT OR HAIL` };
    return false;
  }
  const dest = worldById(state.world, r.to);
  // Only a sling flight bends through the rim; cruise and hard fly direct.
  const via = (r.mode === 'sling' && r.via) ? worldById(state.world, r.via) : null;
  state.fuel -= cost.fuel;
  state.day = Math.min(EXPEDITION_DAYS, +(state.day + cost.days).toFixed(1));
  // Hazard crossings bite now: hull and heat move with the flight.
  state.hull = Math.max(0, state.hull + cost.hull);
  state.heat = Math.max(0, state.heat + cost.heat);
  if (r.mode === 'sling' && r.sling > 0) {
    state.slingUsed = true;
    const netDays = Math.max(0.1, +(r.cruiseDays - r.slingDays).toFixed(1));
    state.popup = { text: `SLING +${r.sling} M/S · 0 FUEL`, sub: `${r.cruiseDays} DAYS → ${netDays} DAYS · SLING ADDS 0 FUEL` };
  } else if (r.mode === 'hard') {
    state.popup = { text: `HARD BURN · ${r.hardFuel} FUEL`, sub: `${r.hardDays} DAY — THE TANK PAYS FOR SPEED` };
  }
  state.flight = startFlight(
    { x: state.ship.x, y: state.ship.y }, dest, via, 1400);
  state.flying = true;
  state.flightDest = dest.id;
  // V8.1: the ship leaves the departure world the moment the flight is
  // paid for — it is not "at" that world while flying away from it, so
  // no survey can bank the departure world's core mid-flight.
  state.ship.world = null;
  refreshDerived(state);
  // V8.1: NO checkEnd here. The fuel for this flight is already paid, so
  // the flight must be allowed to complete: a return leg bought with
  // exactly the fuel home used to be frozen as an unavoidable loss
  // (fuel 0, flying, over, not won) before it could arrive. arrive()
  // runs the end check when the ship lands.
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
    : 'WONDER GATE — 2 FINDS TO OPEN';
  else w.scanLine = 'NOTHING LEFT TO FILE HERE';
  refreshDerived(state);
  return state.scan;
}

/**
 * surveyCurrent(state) — survey the world the ship sits on: files its next
 * find, costs a day and 1 fuel. The FIRST survey of a world also banks its
 * core; later surveys on the same world file its remaining finds, so the
 * 24-find catalogue is genuinely completable in normal play (V7 capped a
 * world at one survey, stranding its later finds). The Atlas gate is
 * enforced here — canSurvey is the rule, not a label. V8.1: a survey is
 * refused while paused, after game over, or while flying — the ship has
 * to actually be sitting on the world it surveys.
 */
export function surveyCurrent(state) {
  if (state.paused || state.over || state.flying) return null;
  const w = worldById(state.world, state.ship.world);
  if (!w) return null;
  // V8: the gate lock lives here. Before this fix surveyCurrent never
  // called canSurvey, so the Midnight Gate could be surveyed at ATLAS 0.
  if (!canSurvey(state, w)) return null;
  if (state.fuel < TUNING.surveyFuel) return null;
  const find = nextFindFor(state, w.id);
  if (!find) return null;
  const atlasBefore = state.atlas;
  const firstSurvey = !state.surveyed.has(w.id);
  state.fuel -= TUNING.surveyFuel;
  state.day = Math.min(EXPEDITION_DAYS, state.day + TUNING.surveyDays);
  const entry = logFind(state, find);
  // V8.1: CUTTER MK II is real now — its "SURVEY +1 FIND PER WORLD"
  // files a second find on the same survey (the world's next unfiled
  // one). The core still banks once, on the first survey.
  let extra = null;
  if (state.upgrades.includes('cutter')) {
    const second = nextFindFor(state, w.id);
    if (second) extra = logFind(state, second);
  }
  if (firstSurvey) {
    state.surveyed.add(w.id);
    state.cores += 1;
  }
  // The popup names a consequence, never a generic filing line: the find
  // that pushes ATLAS past 1,500 unlocks the gate; a wonder find names its
  // trail; anything else quotes the running totals.
  let sub;
  if (atlasBefore < ATLAS_GATE && state.atlas >= ATLAS_GATE) {
    sub = 'GATE UNLOCKED: ATLAS 1,500 REACHED';
  } else if (entry.wonder) {
    sub = `WONDER TRAIL — ${entry.wonder}`;
  } else if (extra && extra.wonder) {
    sub = `WONDER TRAIL — ${extra.wonder}`;
  } else {
    sub = `ATLAS ${state.atlas.toLocaleString('en-US')} · ${state.cores} OF 12 CORES FILED`;
  }
  state.popup = {
    text: extra
      ? `+${(entry.value + extra.value).toLocaleString('en-US')} · ${entry.name} + ${extra.name}`
      : `+${entry.value.toLocaleString('en-US')} · ${entry.name}`,
    sub,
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
