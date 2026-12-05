// discoveries.js — the discovery log: every find filed, every wonder trail
// advanced. The log is a mandatory screenshot element, so it is real state.
'use strict';

import { FINDS, WONDERS } from './config.js';

/** The full find catalogue (24 entries). */
export function findCatalogue() {
  return FINDS.map((f) => ({ ...f }));
}

/**
 * logFind(state, find) — file a find into the log. Returns the log entry.
 * Filing a find pays its ATLAS value and advances wonder trails:
 * a find on a wonder world counts 1 of 3 toward that wonder.
 */
export function logFind(state, find) {
  const entry = {
    name: find.name,
    value: find.value,
    world: find.world,
    day: state.day,
    cargo: find.cargo || 0,
  };
  state.log.unshift(entry);
  state.atlas += find.value;
  state.holdT += 1;
  // Cargo finds also load the hold: their cargo value is the LADE figure.
  if (find.cargo) state.lade += find.cargo;
  // Wonder trails: finds on Stone Arbour / Canticle / Midnight Gate count.
  const wonderWorld = { stonearbour: 'stone', canticle: 'choir', midnightgate: 'gate' }[find.world];
  if (wonderWorld) {
    const w = state.world.wonders.find((x) => x.id === wonderWorld);
    if (w && w.found < w.needs) {
      w.found += 1;
      entry.wonder = `${w.name} ${w.found} OF ${w.needs}`;
    }
  }
  return entry;
}

/** The next unfiled find for a world, or null when its finds are all filed. */
export function nextFindFor(state, worldId) {
  const filed = new Set(state.log.map((e) => e.name));
  return FINDS.find((f) => f.world === worldId && !filed.has(f.name)) || null;
}

/** How many of the 24 discoveries are filed. */
export function discoveriesFiled(state) {
  return state.log.length;
}

/** Wonder trail progress lines for the HUD. */
export function wonderLines(state) {
  return state.world.wonders.map((w) => `${w.name} ${w.found} OF ${w.needs}`);
}

/** Whether every wonder trail is complete. */
export function wondersComplete(state) {
  return state.world.wonders.every((w) => w.found >= w.needs);
}
