// world.js — the Ember Reach itself: seeded generation, route costing,
// the home line, and the slingshot rule. Pure functions, no DOM.
'use strict';

import { WORLDS, ANOMALIES, HAZARDS, WONDERS, TUNING, ATLAS_GATE } from './config.js';
import { makeRng, hashSeed } from './random.js';
import { nextFindFor } from './discoveries.js';

/** Build the system for a seed: 12 worlds, 9 anomalies, 8 hazards, 3 wonders. */
export function generateWorld(seed) {
  const rng = makeRng(seed);
  const starRng = makeRng(hashSeed('stars:' + seed));
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      x: starRng.next() * 1280,
      y: 72 + starRng.next() * 550,
      r: starRng.next() < 0.12 ? 1.6 : 0.9,
      a: 0.25 + starRng.next() * 0.65,
      warm: starRng.next() < 0.3,
    });
  }
  const nebulae = [
    { x: 220, y: 300, r: 260, hue: '232, 126, 58', a: 0.10 },
    { x: 1050, y: 520, r: 300, hue: '87, 200, 192', a: 0.08 },
    { x: 640, y: 120, r: 220, hue: '138, 127, 214', a: 0.08 },
  ];
  return {
    seed,
    worlds: WORLDS.map((w) => ({ ...w })),
    anomalies: ANOMALIES.map((a) => ({ ...a })),
    hazards: HAZARDS.map((h) => ({ ...h })),
    wonders: WONDERS.map((w) => ({ ...w, found: 0 })),
    stars,
    nebulae,
    // A jitter the renderer uses for planet silhouette wobble (seeded, stable).
    wobble: rng.next() * Math.PI * 2,
  };
}

/** A world by id, or null. */
export function worldById(world, id) {
  return world.worlds.find((w) => w.id === id) || null;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Slingshot gain for skimming a world at distance d from its centre. */
export function slingshotGain(d, world) {
  const band = d - world.r;
  if (band < TUNING.rimBandInner || band > TUNING.rimBandOuter) return 0;
  const t = (band - TUNING.rimBandInner) / (TUNING.rimBandOuter - TUNING.rimBandInner);
  return Math.round(TUNING.slingMax - t * (TUNING.slingMax - TUNING.slingMin));
}

/**
 * routeCost(from, to, mode, state) — what a route costs. Cruise is cheap and
 * slow, hard burn is dear and fast. A route that bends past a giant's rim
 * earns a free slingshot: +m/s, 0 fuel, and days come off the clock.
 * Hazards the flown path crosses add their advertised cost to every
 * mode (fuel, days, hull, heat); Dario the gunner trims 2 off the fuel
 * total, and the Ember Shield upgrade waives hazard costs entirely.
 * Cruise and hard burn fly the straight chord, so their hazards are
 * measured on it; a sling bends through a rim, so its hazards are
 * measured on the bent curve it actually flies. Both sets are returned
 * (hazard* = chord, slingHazard* = curve); setRouteMode swaps the
 * active one when the player picks a mode.
 * Returns { cruiseFuel, cruiseDays, hardFuel, hardDays, sling, slingWorld,
 * via, hazardFuel, hazardDays, hazardHull, hazardHeat, hazardsCrossed,
 * slingHazardFuel, slingHazardDays, slingHazardHull, slingHazardHeat,
 * slingHazardsCrossed, mode }.
 */
export function routeCost(from, to, mode, state) {
  const d = dist(from.x, from.y, to.x, to.y);
  let cruiseFuel = Math.max(4, Math.round(d * TUNING.fuelPerPx));
  // Bram the engineer trims 2 fuel off every route.
  cruiseFuel = Math.max(1, cruiseFuel - 2);
  const hardFuel = Math.max(2, Math.round(cruiseFuel * TUNING.hardFuelMult));
  const cruiseDays = Math.max(0.3, +(cruiseFuel * TUNING.cruiseDaysPerFuel).toFixed(1));
  const hardDays = TUNING.hardDays;
  // Hazards crossed: cruise and hard burn fly the straight plotted line,
  // so their cost is measured on the chord. A sling bends through a rim,
  // so its cost is measured on the FLOWN curve instead (V8.1: the chord
  // charged DUST FIELD + ASH CLOUD on Saltdeep→Canticle while the flown
  // curve crosses only DUST FIELD, and charged nothing on
  // Brazier→Gilded Orchard while the curve crosses WRECK FIELD). Both
  // sets are stored; setRouteMode swaps the active one when the player
  // picks a mode, so routeModeCost always charges the path being flown.
  const chord = hazardsAlong([from, to], state);
  let hazardFuel = chord.fuel;
  let hazardDays = chord.days;
  let hazardHull = chord.hull;
  let hazardHeat = chord.heat;
  const hazardsCrossed = chord.crossed;
  // Best rim on the way: the straight line's closest approach to any other world.
  let sling = 0;
  let slingWorld = null;
  for (const w of state.world.worlds) {
    if (w.id === from.id || w.id === to.id || w.id === 'brazier') continue;
    const closest = closestOnSegment(from, to, w);
    const gain = slingshotGain(closest, w);
    if (gain > sling) { sling = gain; slingWorld = w; }
  }
  // Juno the pilot adds +5 m/s to any sling; the ring sail adds +6.
  if (sling > 0) {
    sling += 5;
    if (state.upgrades.includes('sail')) sling += 6;
  }
  // The sling's own hazard set, measured on the bent curve it flies.
  // Stored alongside the chord set; the active set is swapped by mode.
  let slingHazardFuel = 0;
  let slingHazardDays = 0;
  let slingHazardHull = 0;
  let slingHazardHeat = 0;
  let slingHazardsCrossed = [];
  if (slingWorld) {
    const curve = hazardsAlong(slingCurvePoints(from, to, slingWorld), state);
    slingHazardFuel = curve.fuel;
    slingHazardDays = curve.days;
    slingHazardHull = curve.hull;
    slingHazardHeat = curve.heat;
    slingHazardsCrossed = curve.crossed;
  }
  // Days saved by the sling: 35 m/s buys one full day. A sling can never
  // save more days than the hop itself takes (net flight time floors at
  // 0.1 day), so the saving caps at cruiseDays − 0.1.
  const daysOff = sling > 0
    ? Math.min(+(sling / TUNING.msPerDay).toFixed(2), +(cruiseDays - 0.1).toFixed(2))
    : 0;
  // Days are quoted WITHOUT the sling saving: the panel shows the base cost
  // and the sling saving as its own line, so the numbers always add up.
  return {
    cruiseFuel,
    cruiseDays: Math.max(0.3, +cruiseDays.toFixed(1)),
    hardFuel,
    hardDays: TUNING.hardDays,
    slingDays: daysOff,
    sling,
    slingWorld,
    via: slingWorld ? slingWorld.id : null,
    hazardFuel,
    hazardDays,
    hazardHull,
    hazardHeat,
    hazardsCrossed,
    // The chord set, kept beside the active fields so setRouteMode can
    // restore it when the player leaves sling for cruise/hard.
    chordHazardFuel: hazardFuel,
    chordHazardDays: hazardDays,
    chordHazardHull: hazardHull,
    chordHazardHeat: hazardHeat,
    chordHazardsCrossed: hazardsCrossed,
    // The sling's hazard set (curve), kept beside the chord set so the
    // mode swap in setRouteMode can pick the path actually flown.
    slingHazardFuel,
    slingHazardDays,
    slingHazardHull,
    slingHazardHeat,
    slingHazardsCrossed,
    mode,
  };
}

/**
 * routeModeCost(route) — what the route's SELECTED mode actually charges.
 * cruise pays the base cost; hard pays hard fuel for 0.4 day; sling pays
 * cruise fuel but banks the sling's saved days (net never below 0.1 day).
 * Hazard costs ride on top of every mode. The player picks the mode with
 * C / H / G before flying; flyRoute charges exactly this.
 */
export function routeModeCost(route) {
  if (!route) return null;
  let fuel;
  let days;
  if (route.mode === 'hard') {
    fuel = route.hardFuel;
    days = route.hardDays;
  } else if (route.mode === 'sling' && route.sling > 0) {
    fuel = route.cruiseFuel;
    days = Math.max(0.1, +(route.cruiseDays - route.slingDays).toFixed(1));
  } else {
    fuel = route.cruiseFuel;
    days = route.cruiseDays;
  }
  return {
    fuel: fuel + (route.hazardFuel || 0),
    days: +(days + (route.hazardDays || 0)).toFixed(1),
    hull: route.hazardHull || 0,
    heat: route.hazardHeat || 0,
  };
}

/** Closest distance from point p to segment a-b. */
export function closestOnSegment(a, b, p) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return dist(p.x, p.y, a.x + t * dx, a.y + t * dy);
}

/**
 * slingCurvePoints(from, to, viaWorld) — the sampled points of the bent
 * slingshot trajectory through a rim world. The same quadratic bezier
 * navigation.flightPath flies (same control point, same 41 samples), so a
 * cost measured along these points is a cost measured along the flown
 * path, not along the straight chord.
 */
export function slingCurvePoints(from, to, viaWorld) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = viaWorld.x - mx;
  const dy = viaWorld.y - my;
  const len = Math.hypot(dx, dy) || 1;
  const rimR = viaWorld.r + 12;
  const cx = viaWorld.x - (dx / len) * rimR * 0.4;
  const cy = viaWorld.y - (dy / len) * rimR * 0.4;
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    points.push({
      x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * cx + t * t * to.x,
      y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * cy + t * t * to.y,
    });
  }
  return points;
}

/**
 * hazardsAlong(points, state) — the hazards a polyline crosses, with their
 * summed structured cost. Each hazard is tested segment by segment, so a
 * bent sling curve is costed on the curve it actually flies. Dario the
 * gunner trims 2 off the fuel total, never below zero; the Ember Shield
 * waives hazard costs entirely.
 */
function hazardsAlong(points, state) {
  let fuel = 0;
  let days = 0;
  let hull = 0;
  let heat = 0;
  const crossed = [];
  const shielded = state.upgrades && state.upgrades.includes('shield');
  if (!shielded) {
    for (const h of state.world.hazards) {
      let hit = false;
      for (let i = 0; i < points.length - 1 && !hit; i++) {
        if (closestOnSegment(points[i], points[i + 1], h) < h.r) hit = true;
      }
      if (hit) {
        crossed.push(h.name);
        fuel += h.fuel || 0;
        days += h.days || 0;
        hull += h.hull || 0;
        heat += h.heat || 0;
      }
    }
    if (fuel > 0) fuel = Math.max(0, fuel - 2);
  }
  return { fuel, days: +days.toFixed(1), hull, heat, crossed };
}

/**
 * homeLineFuel(state) — fuel to get home from the ship's current spot.
 * The red line on the chart; every detour is judged against it. It is the
 * ACTUAL cruise charge home, not the raw distance: Bram's −2 fuel and the
 * hazards the home leg crosses are in the number (V8.1: raw distance said
 * 55 from Frost Silo, 29 from Sootfall, 82 from Midnight Gate; the real
 * charges are 53, 31 and 86). At home the line costs nothing.
 */
export function homeLineFuel(state) {
  if (state.ship.world === 'brazier') return 0;
  const home = worldById(state.world, 'brazier');
  const cost = routeCost({ x: state.ship.x, y: state.ship.y }, home, 'cruise', state);
  return routeModeCost({ ...cost, mode: 'cruise' }).fuel;
}

/** Worlds the player has charted (scanned or visited). */
export function chartedCount(state) {
  return state.charted.size;
}

/** Whether a world can be surveyed right now (arrived, core unbanked or
 *  finds still unfiled). A surveyed world stays open while it still holds
 *  unfiled finds, so the 24-find catalogue is completable; the core itself
 *  banks only on the first survey (state.js). */
export function canSurvey(state, world) {
  // The Midnight Gate is Atlas-gated: below ATLAS_GATE the door stays shut,
  // so Atlas is a key, not just a score.
  if (world.id === 'midnightgate' && state.atlas < ATLAS_GATE) return false;
  if (state.ship.world !== world.id || world.core <= 0) return false;
  if (!state.surveyed.has(world.id)) return true;
  return nextFindFor(state, world.id) !== null;
}

/** Whether the Midnight Gate's Atlas lock is still shut. */
export function gateLocked(state) {
  return state.atlas < ATLAS_GATE;
}
