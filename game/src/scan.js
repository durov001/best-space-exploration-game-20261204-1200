// scan.js — scanning: point the deep scanner at a world or anomaly and get
// an answer that changes the next move. A scan that answers is criterion #3.
'use strict';

import { FINDS, ATLAS_GATE } from './config.js';

/**
 * scanAnswer(state, world) — what the scanner says about a world.
 * Returns { headline, lines[], core, fuel, days }.
 * Selin the scientist adds one extra answer line.
 */
export function scanAnswer(state, world) {
  const home = state.world.worlds[0];
  const lines = [];
  if (world.core > 0) {
    lines.push(`CORE WORTH ${world.core.toLocaleString('en-US')} ATLAS`);
  } else {
    lines.push('NO CORE — HOME PORT');
  }
  const find = FINDS.find((f) => f.world === world.id);
  if (find) lines.push(`SURVEY FILES ${find.name} · +${find.value}`);
  if (world.id === 'gildedorchard') lines.push('RIM BAND PAYS +12 TO +48 M/S FREE');
  if (world.id === 'midnightgate') {
    lines.push(state.atlas < ATLAS_GATE
      ? 'WONDER GATE — OPENS AT ATLAS 1,500'
      : 'WONDER GATE — 3 FINDS TO OPEN');
  }
  if (state.upgrades.includes('scanner')) {
    lines.push('DEEP SCAN: HAZARDS ON THE ROUTE NAMED');
  }
  return {
    headline: `SCAN ANSWER · ${world.name}`,
    lines,
    core: world.core,
    world: world.id,
  };
}

/** scanAnswer for an anomaly point. */
export function scanAnomaly(state, anomaly) {
  return {
    headline: `SCAN ANSWER · ${anomaly.name}`,
    lines: [anomaly.answer],
    core: 0,
    world: null,
    anomaly: anomaly.id,
  };
}

/** Whether the world can be scanned right now (once per world). */
export function canScan(state, world) {
  return !state.scanned.has(world.id);
}
