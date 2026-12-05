// world.js — the Ember Reach itself: seeded generation, route costing,
// the home line, and the slingshot rule. Pure functions, no DOM.
'use strict';

import { WORLDS, ANOMALIES, HAZARDS, WONDERS, TUNING, ATLAS_GATE } from './config.js';
import { makeRng, hashSeed } from './random.js';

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
 * Returns { cruiseFuel, cruiseDays, hardFuel, hardDays, sling, slingWorld, via }.
 */
export function routeCost(from, to, mode, state) {
  const d = dist(from.x, from.y, to.x, to.y);
  let cruiseFuel = Math.max(4, Math.round(d * TUNING.fuelPerPx));
  // Bram the engineer trims 2 fuel off every route.
  cruiseFuel = Math.max(1, cruiseFuel - 2);
  const hardFuel = Math.max(2, Math.round(cruiseFuel * TUNING.hardFuelMult));
  const cruiseDays = Math.max(0.3, +(cruiseFuel * TUNING.cruiseDaysPerFuel).toFixed(1));
  const hardDays = TUNING.hardDays;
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
    mode,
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
 * homeLineFuel(state) — fuel to get home from the ship's current spot.
 * The red line on the chart; every detour is judged against it.
 */
export function homeLineFuel(state) {
  const home = worldById(state.world, 'brazier');
  const d = dist(state.ship.x, state.ship.y, home.x, home.y);
  return Math.max(4, Math.round(d * TUNING.fuelPerPx));
}

/** Worlds the player has charted (scanned or visited). */
export function chartedCount(state) {
  return state.charted.size;
}

/** Whether a world can be surveyed right now (arrived, not yet filed). */
export function canSurvey(state, world) {
  // The Midnight Gate is Atlas-gated: below ATLAS_GATE the door stays shut,
  // so Atlas is a key, not just a score.
  if (world.id === 'midnightgate' && state.atlas < ATLAS_GATE) return false;
  return state.ship.world === world.id && !state.surveyed.has(world.id) && world.core > 0;
}

/** Whether the Midnight Gate's Atlas lock is still shut. */
export function gateLocked(state) {
  return state.atlas < ATLAS_GATE;
}
