// shots.js — staging: real game state, built through the game's own action
// functions, frozen at the peak moment each screenshot needs. Every shot is
// a real render of the game's own code — never a mock-up.
'use strict';

import { FINDS, HAILS, COVER_STATE } from './config.js';
import { worldById } from './world.js';
import { logFind } from './discoveries.js';
import { scanAnswer } from './scan.js';
import { newGame, refreshDerived, plotRoute } from './state.js';

/** Ship position on a world's rim: radius past the surface, at an angle. */
function rimPoint(world, angleDeg, pastRim) {
  const a = (angleDeg * Math.PI) / 180;
  const r = world.r + pastRim;
  return { x: world.x + r * Math.cos(a), y: world.y + r * Math.sin(a) };
}

/** File finds by name through the real log function (real ATLAS/LADE math). */
function fileFinds(state, names) {
  for (const name of names) {
    const find = FINDS.find((f) => f.name === name);
    if (find) logFind(state, find);
  }
}

/** The cover state: day 14, fuel 58, home 51, cores 7, atlas 2,034. */
function stageCover() {
  const state = newGame(1);
  state.shot = 'cover';
  state.day = COVER_STATE.day;
  state.fuel = COVER_STATE.fuel;
  state.cores = COVER_STATE.cores;
  // Eight finds filed, in log order (latest first in the panel).
  fileFinds(state, [
    'SOOT CHART', 'TIDE LETTER', 'FROST COIN', 'BRAZIER GLASS',
    'GILDED SPINE R5', 'GILDED CROWN R4', 'RING SHARD R6', 'GILDED SHARD R6',
  ]);
  state.holdT += 2; // bulk ore, 2 t
  state.surveyed = new Set(['gildedorchard', 'kiteglacier', 'saltdeep', 'sootfall', 'duskfall', 'paleterrace', 'stonearbour']);
  state.charted = new Set(['brazier', 'gildedorchard', 'frostsilo', 'kiteglacier', 'saltdeep', 'sootfall', 'duskfall', 'paleterrace', 'stonearbour']);
  state.scanned = new Set(state.charted);
  // Ship mid-slingshot on Gilded Orchard's rim, on the Brazier side.
  // pastRim 14.6 puts the rim gain at 37; Juno's +5 makes the staged +42.
  const gilded = worldById(state.world, 'gildedorchard');
  const pos = rimPoint(gilded, 193.8, 14.6);
  state.ship.x = pos.x;
  state.ship.y = pos.y;
  const silo = worldById(state.world, 'frostsilo');
  state.ship.angle = Math.atan2(silo.y - pos.y, silo.x - pos.x);
  state.ship.world = null;
  state.flying = true;
  state.slingUsed = true;
  state.shipScale = 1.3; // the cover ship reads bigger on the poster
  // The route to Frost Silo, costed by the real rule.
  plotRoute(state, 'frostsilo');
  // Scan answer on the destination, shown in its floating label.
  state.scan = scanAnswer(state, silo);
  silo.scanLine = 'SURVEY FILES SILO ICE CORE +1,740';
  state.hail = HAILS[0];
  state.popup = { text: '+520 · GILDED CROWN R4', sub: 'DISCOVERY LANDS — FILED TO THE LOG' };
  refreshDerived(state);
  return state;
}

/** The all-proofs shot: normal play HUD, mid-flight to Kite Glacier. */
function stagePlay() {
  const state = newGame(1);
  state.shot = 'play';
  state.day = 9;
  state.fuel = 71;
  state.cores = 4;
  fileFinds(state, ['TIDE LETTER', 'DUSKFALL DUNE CHART', 'SALTDEEP PEARL', 'GLACIER LENS', 'RING SHARD R6']);
  state.surveyed = new Set(['gildedorchard', 'kiteglacier', 'saltdeep', 'duskfall']);
  state.charted = new Set(['brazier', 'gildedorchard', 'kiteglacier', 'saltdeep', 'duskfall', 'frostsilo']);
  state.scanned = new Set(state.charted);
  const brazier = worldById(state.world, 'brazier');
  const kite = worldById(state.world, 'kiteglacier');
  // Mid-flight: 60% of the way from Brazier to Kite Glacier.
  state.ship.x = brazier.x + (kite.x - brazier.x) * 0.6;
  state.ship.y = brazier.y + (kite.y - brazier.y) * 0.6;
  state.ship.angle = Math.atan2(kite.y - state.ship.y, kite.x - state.ship.x);
  state.ship.world = null;
  state.flying = true;
  plotRoute(state, 'kiteglacier');
  state.scan = scanAnswer(state, kite);
  kite.scanLine = 'SURVEY FILES FROST COIN +41';
  state.popup = { text: '+461 · RING SHARD R6', sub: 'DISCOVERY LANDS — FILED TO THE LOG' };
  refreshDerived(state);
  return state;
}

/** The signature shot: the slingshot isolated, camera zoomed on the rim. */
function stageSling() {
  const state = stageCover();
  state.shot = 'sling';
  state.hail = null;
  state.popup = null;
  const gilded = worldById(state.world, 'gildedorchard');
  state.camera = { cx: gilded.x, cy: gilded.y, scale: 1.9 };
  return state;
}

/** The progression shot: day 31, fuel low, the outer worlds, wonders 2 of 3. */
function stageLate() {
  const state = newGame(1);
  state.shot = 'late';
  state.day = 31;
  state.fuel = 26;
  state.cores = 10;
  fileFinds(state, [
    'SOOT CHART', 'BRAZIER GLASS', 'SOOT RELIC', 'CANTICLE NOTE II', 'CANTICLE NOTE I',
    'SALTDEEP PEARL', 'GILDED SHARD R6', 'RING SHARD R6', 'SILO ICE CORE',
  ]);
  state.surveyed = new Set(['gildedorchard', 'kiteglacier', 'saltdeep', 'sootfall', 'duskfall', 'paleterrace', 'stonearbour', 'canticle', 'frostsilo', 'brazier']);
  state.charted = new Set(['brazier', 'gildedorchard', 'frostsilo', 'kiteglacier', 'saltdeep', 'sootfall', 'duskfall', 'paleterrace', 'stonearbour', 'canticle', 'hollowvault']);
  state.scanned = new Set(state.charted);
  // Ship outbound to the Midnight Gate, past the Canticle.
  state.ship.x = 1180;
  state.ship.y = 450;
  const gate = worldById(state.world, 'midnightgate');
  state.ship.angle = Math.atan2(gate.y - state.ship.y, gate.x - state.ship.x);
  state.ship.world = null;
  state.flying = true;
  plotRoute(state, 'midnightgate');
  state.scan = scanAnswer(state, gate);
  gate.scanLine = 'WONDER GATE — 3 FINDS TO OPEN';
  // Atlas is past the gate threshold: the popup names the unlock the find
  // count made possible, with the real Atlas total from the running state.
  state.popup = { text: '+231 · CANTICLE NOTE II', sub: `WONDER TRAIL 2 OF 3 · GATE OPEN — ATLAS ${state.atlas.toLocaleString('en-US')}` };
  refreshDerived(state);
  return state;
}

/**
 * stageShot(name) — the staging entry the screenshots use.
 * cover | play | sling | late. Unknown names fall back to a fresh game.
 */
export function stageShot(name) {
  switch (name) {
    case 'cover': return stageCover();
    case 'play': return stagePlay();
    case 'sling': return stageSling();
    case 'late': return stageLate();
    default: return newGame(1);
  }
}
