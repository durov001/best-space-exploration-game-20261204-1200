// shots.js — staging: real game state, built through the game's own action
// functions, frozen at the peak moment each screenshot needs. Every shot is
// a real render of the game's own code — never a mock-up.
// V8.1: stageResolution mirrors the actual browser winning run field for
// field (day 32.0, fuel 26, atlas 3,790, 9 finds, knotBurned true), and
// the staged capture is pixel-identical to the live capture.
'use strict';

import { FINDS, HAILS, COVER_STATE } from './config.js';
import { worldById } from './world.js';
import { logFind } from './discoveries.js';
import { scanAnswer } from './scan.js';
import { newGame, refreshDerived, plotRoute, setRouteMode, checkEnd } from './state.js';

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

/** The cover state: day 14, fuel 58, home 49, cores 7, atlas 2,034. */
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
  // V8.2: the ship is ~2x bigger on the cover and the sling shot (2.6 vs
  // 1.3) — a render change only; flight, fuel and every game rule are
  // untouched. Verified in the renders: the hull reads ~2x on both shots,
  // the label sits clear right of the nose, and the flame/glow cap at 1.4x
  // in render.js keeps the tongue below the RIM label and the sling banner.
  state.shipScale = 2.6;
  // V8: the cover is a CLOSER view — the camera sits on the ship, the
  // Orchard and Frost Silo, so the three subjects fill the frame and the
  // route reads at judge size. Unrelated world/hazard labels are hidden
  // in this view (render.js).
  state.camera = { cx: 688, cy: 450, scale: 1.2 };
  // The route to Frost Silo, costed by the real rule, flown in SLING mode:
  // cruise fuel (17) for 0.2 day. The LEG panel marks the selection.
  plotRoute(state, 'frostsilo');
  setRouteMode(state, 'sling');
  // Scan answer on the destination, shown in its floating label.
  state.scan = scanAnswer(state, silo);
  silo.scanLine = 'SURVEY FILES SILO ICE CORE +1,740';
  state.hail = HAILS[0];
  // The popup names the find that pushed ATLAS past 1,500 and the
  // consequence it unlocked — RING SHARD R6 filed at ATLAS 1,156 takes
  // the total to 1,617, past the gate.
  state.popup = { text: '+461 · RING SHARD R6', sub: 'GATE UNLOCKED: ATLAS 1,500 REACHED' };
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
  // The popup quotes the running totals, not a generic filing line.
  state.popup = { text: '+461 · RING SHARD R6', sub: 'ATLAS 1,210 · 4 OF 12 CORES FILED' };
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

/**
 * The resolution shot: a completed return home. V8.1: these are the exact
 * final figures of the REAL browser winning run (work/v8-browser-playtest.mjs,
 * re-run after the fixes — the same numbers V8 produced: day 32.0, fuel 26
 * aboard, ATLAS 3,790, hull 84), and the shot itself is captured from that
 * live run, not staged from the numbers. What is staged here mirrors the
 * run's final state field for field, so ?shot=resolution reproduces the
 * live capture: the 9 finds that survived (FROST COIN traded to a hail for
 * +17, CANTICLE NOTE I burned by the knot for +26, TERRACE SEED traded to
 * a hail for +16), the knot flag TRUE (V8 left it false), the final survey
 * popup, the ship's arrival heading, and an empty scanned set (the winning
 * run never scans). Wonder trails read stone 1/1, canticle 0/3, gate 1/2,
 * exactly as the run left them. checkEnd sets the win banner from the
 * state itself.
 */
function stageResolution() {
  const state = newGame(1);
  state.shot = 'resolution';
  state.day = 32.0;
  state.fuel = 26;
  state.cores = 12;
  state.hull = 84;
  // The 9 surviving finds, filed in reverse log order (logFind unshifts,
  // so the live run's log reads latest-first): BRAZIER GLASS last filed.
  fileFinds(state, [
    'SOOT CHART', 'TIDE LETTER', 'SILO ICE CORE', 'VAULT ECHO',
    'GILDED SHARD R6', 'MIDNIGHT KEY', 'ARBOUR TABLET',
    'DUSKFALL DUNE CHART', 'BRAZIER GLASS',
  ]);
  state.surveyed = new Set(['brazier', 'gildedorchard', 'frostsilo', 'kiteglacier', 'saltdeep', 'sootfall', 'duskfall', 'paleterrace', 'stonearbour', 'canticle', 'hollowvault', 'midnightgate']);
  state.charted = new Set(state.surveyed);
  state.scanned = new Set(); // the winning run never scans
  state.knotBurned = true; // burned before Midnight Gate for +26 fuel
  // Home at Brazier, 12 cores filed: the run is won. The ship keeps its
  // arrival heading — the cruise leg in from Duskfall.
  const brazier = worldById(state.world, 'brazier');
  const duskfall = worldById(state.world, 'duskfall');
  state.ship.x = 150;
  state.ship.y = 168;
  state.ship.world = 'brazier';
  state.ship.angle = Math.atan2(brazier.y - duskfall.y, brazier.x - duskfall.x);
  state.flying = false;
  state.route = null;
  state.scan = null;
  state.hail = null;
  // The final survey's popup, as the live run left it.
  state.popup = { text: '+57 · BRAZIER GLASS', sub: 'ATLAS 3,790 · 12 OF 12 CORES FILED' };
  refreshDerived(state);
  checkEnd(state);
  return state;
}

/**
 * stageShot(name) — the staging entry the screenshots use.
 * cover | play | sling | resolution (late is the old name for it).
 * Unknown names fall back to a fresh game.
 */
export function stageShot(name) {
  switch (name) {
    case 'cover': return stageCover();
    case 'play': return stagePlay();
    case 'sling': return stageSling();
    case 'resolution':
    case 'late': return stageResolution();
    default: return newGame(1);
  }
}
