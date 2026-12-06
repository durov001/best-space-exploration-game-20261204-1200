// scan.js — scanning: point the deep scanner at a world or anomaly and get
// an answer that changes the next move. A scan that answers is criterion #3.
'use strict';

import { FINDS, ATLAS_GATE } from './config.js';
import { routeCost } from './world.js';

/**
 * scanAnswer(state, world) — what the scanner says about a world.
 * Returns { headline, lines[], core, fuel, days }.
 * With DEEP SCANNER fitted, two extra lines are appended, both
 * computed live from the route to this world (hazards named, leg
 * cost). NOTE: Selin the scientist's crew line ("SCAN ANSWERS +1")
 * is display-only — no extra Selin line is added here. That is a
 * known gap, not a bug in this function; see SCORECARD.md V8.1 notes.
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
      : 'WONDER GATE — 2 FINDS TO OPEN');
  }
  if (state.upgrades.includes('scanner')) {
    // V8.1: DEEP SCANNER is real now — its "SCAN REVEALS 2 ANSWERS" is
    // two more answer lines, both computed live from the route to this
    // world: the hazards on the way, named, and what the cruise leg
    // costs. (Before this fix it only added a sentence claiming hazards
    // were named, without naming any.)
    const route = routeCost(state.ship, world, 'cruise', state);
    const hazards = route.hazardsCrossed.length ? route.hazardsCrossed.join(' · ') : 'NONE';
    lines.push(`ROUTE CROSSES: ${hazards}`);
    lines.push(`ROUTE COSTS ${route.cruiseFuel + route.hazardFuel} FUEL · ${+(route.cruiseDays + route.hazardDays).toFixed(1)} DAYS`);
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

/** Whether the world can be scanned right now (once per world). A scan
 *  answers with the world's core value, its next unfiled find, and — at
 *  the Midnight Gate — the two-find trail that opens it. */
export function canScan(state, world) {
  return !state.scanned.has(world.id);
}
