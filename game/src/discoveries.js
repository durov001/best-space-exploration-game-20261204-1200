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
  // V8.1: collection history is INDEPENDENT of possession. A find that is
  // traded away or burned stays collected forever — the log is what the
  // ship still holds, `collected` is what the expedition has ever filed.
  // Before this fix nextFindFor read the log, so a spent find grew back
  // on the next survey of its world and could be traded a second time.
  state.collected.add(find.name);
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

/** The next unfiled find for a world, or null when its finds are all filed.
 *  "Filed" means ever collected (state.collected), not currently held: a
 *  traded or burned find is spent and never comes back. */
export function nextFindFor(state, worldId) {
  return FINDS.find((f) => f.world === worldId && !state.collected.has(f.name)) || null;
}

/**
 * unfileFind(state, find) — take a filed find back OUT of the log (a hail
 * trade or a burn knot spends it). Its ATLAS, cargo and hold tonne leave
 * with it, and a wonder trail it advanced drops back a step — a traded
 * wonder find is not still "found". The inverse of logFind.
 */
export function unfileFind(state, find) {
  const idx = state.log.findIndex((e) => e.name === find.name);
  if (idx < 0) return false;
  const [entry] = state.log.splice(idx, 1);
  state.atlas -= entry.value;
  state.holdT = Math.max(0, state.holdT - 1);
  if (entry.cargo) state.lade = Math.max(0, state.lade - entry.cargo);
  const wonderWorld = { stonearbour: 'stone', canticle: 'choir', midnightgate: 'gate' }[entry.world];
  if (wonderWorld) {
    const w = state.world.wonders.find((x) => x.id === wonderWorld);
    if (w) w.found = Math.max(0, w.found - 1);
  }
  return true;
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
