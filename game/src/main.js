// main.js — boot, game loop, screens and the ?shot= staging entry.
// STARSLING runs at a fixed 1280x800 canvas, keyboard + mouse, offline.
'use strict';

import { CANVAS_W, CANVAS_H } from './config.js';
import { newGame, refreshDerived, plotRoute, flyRoute, arrive, scanCurrent, surveyCurrent, setRouteMode, checkEnd } from './state.js';
import { worldById, routeModeCost } from './world.js';
import { renderChart } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { stepFlight, thrustStep, rimSkim, applyThrustCharge } from './navigation.js';
import { hailForDay, respondHail, atHarbour, refitList, buyUpgrade, burnKnot } from './events.js';

/** Tiny WebAudio blips (synthesized, no audio files). */
function makeAudio(state) {
  let ctx = null;
  return function blip(freq, dur = 0.08, type = 'sine') {
    if (state.muted) return;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch (e) { /* audio is garnish; never break the game */ }
  };
}

/** Boot the game into a canvas. Returns the state for tests. */
export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1);
  const shot = params.get('shot');
  let state;
  let frozenT = 0;
  if (shot) {
    state = stageShot(shot);
    state.shot = shot;
    frozenT = 1200; // staged shots render one frozen frame: reproducible
  } else {
    state = newGame(seed);
    refreshDerived(state);
  }
  const blip = makeAudio(state);
  state.blip = blip;

  const actions = {
    plot(worldId) {
      if (state.over || state.paused) return;
      plotRoute(state, worldId);
      blip(520, 0.05);
    },
    // Pick how the plotted route is flown (C/H/G). No route, no mode.
    mode(m) {
      if (state.over || state.paused || !state.route) return;
      if (setRouteMode(state, m) === m) blip(m === 'hard' ? 700 : 600, 0.05);
    },
    fly() {
      if (flyRoute(state)) blip(660, 0.1, 'triangle');
    },
    scan() {
      const a = scanCurrent(state);
      if (a) blip(880, 0.12, 'sine');
    },
    survey() {
      const e = surveyCurrent(state);
      if (e) { blip(740, 0.1); blip(990, 0.14); }
    },
    hail(accept) {
      const line = respondHail(state, accept);
      if (line) {
        state.popup = { text: line, sub: 'THE HAIL IS ANSWERED' };
        blip(accept ? 760 : 420, 0.1);
      }
    },
    knot() {
      const k = burnKnot(state);
      if (k) {
        state.popup = { text: `BURN KNOT +${k.fuel} FUEL`, sub: `−${k.atlas.toLocaleString('en-US')} ATLAS · BURNED ${k.name}` };
        blip(300, 0.16, 'sawtooth');
      }
    },
    refit() {
      if (!atHarbour(state)) {
        state.popup = { text: 'REFIT ONLY AT BRAZIER', sub: 'FLY HOME TO BUY UPGRADES WITH ATLAS' };
        return;
      }
      state.refit = !state.refit;
      state.refitSel = 0;
    },
    buy(i) {
      if (!state.refit) return;
      const list = refitList(state);
      const up = list[i];
      if (up && buyUpgrade(state, up.id)) {
        state.popup = { text: `${up.name} FITTED`, sub: up.bonus };
        blip(920, 0.12);
        refreshDerived(state);
      }
    },
    pause() { state.paused = !state.paused; },
    mute() { state.muted = !state.muted; },
    restart() {
      const fresh = newGame(state.seed);
      Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
      state.shot = null;
      refreshDerived(state);
    },
    click(x, y) {
      if (state.over || state.paused) return;
      // Nearest world within its radius + 14 px.
      let best = null;
      let bestD = 1e9;
      for (const w of state.world.worlds) {
        const d = Math.hypot(x - w.x, y - w.y);
        if (d < w.r + 14 && d < bestD) { best = w; bestD = d; }
      }
      if (best) {
        plotRoute(state, best.id);
        blip(520, 0.05);
      } else {
        plotRoute(state, null);
      }
    },
    noteKey() { /* keys are handled in input.js; this keeps the hook */ },
  };

  attachInput(canvas, state, actions);

  // A hail arrives every 5 days of play. The schedule lives on the state
  // (V8.1: it used to live in a closure here that restart() never reset,
  // so a restarted expedition got no day-5 hail).
  function maybeHail() {
    if (!state.shot && state.day >= state.lastHailDay + 5 && !state.hail && !state.over) {
      // The hail is FOR the due day (5, 10, 15…), not for the day the
      // trigger happened to land on: the trigger day is fractional
      // (1.4-day legs), and keying the rotation to it made the same
      // hail repeat all run while the +17 CASSIAN WREN hail the
      // winning line needs almost never appeared.
      state.lastHailDay += 5;
      state.hail = hailForDay(state.lastHailDay);
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.paused && !state.over) {
      maybeHail();
      if (state.flying && state.flight) {
        const pose = stepFlight(state.flight, dt * 1000);
        state.ship.x = pose.x;
        state.ship.y = pose.y;
        state.ship.angle = pose.angle;
        if (pose.sling > 0) {
          state.popup = { text: `SLING +${pose.sling} M/S · 0 FUEL`, sub: 'THE RIM PAYS — 0 FUEL FOR THE SPEED' };
          state.slingUsed = true;
          blip(980, 0.15, 'triangle');
        }
        if (pose.done) arrive(state);
      } else if (state.keys) {
        thrustStep(state.ship, state.keys, dt);
        // V8.1: thrusting away from a world clears the location — the
        // ship is no longer "at" a world it has drifted away from, so a
        // survey cannot file a core remotely. The same 0.7 × radius the
        // arrival check uses, so the two agree.
        if (state.ship.world) {
          const here = worldById(state.world, state.ship.world);
          if (here && Math.hypot(state.ship.x - here.x, state.ship.y - here.y) > here.r * 0.7) {
            state.ship.world = null;
            refreshDerived(state);
          }
        }
        // V8: thrust is charged — fuel and days come off while a thrust
        // key is held, and the run can end adrift on an empty tank.
        if (applyThrustCharge(state, dt)) {
          refreshDerived(state);
          checkEnd(state);
        }
        // Drifted onto a world: arrive there.
        for (const w of state.world.worlds) {
          if (Math.hypot(state.ship.x - w.x, state.ship.y - w.y) < w.r * 0.7) {
            if (state.ship.world !== w.id) {
              state.ship.world = w.id;
              state.charted.add(w.id);
              refreshDerived(state);
            }
            break;
          }
        }
        const skim = rimSkim(state);
        if (skim && !state._skimShown) {
          state._skimShown = skim.world.id;
          state.popup = { text: `SLING +${skim.gain + 5} M/S · 0 FUEL`, sub: `SKIMMING ${skim.world.name} — GRAVITY PAYS` };
        } else if (!skim) {
          state._skimShown = null;
        }
      }
    }
    renderChart(ctx, state, shot ? frozenT : now, state.camera || null);
    if (!shot) requestAnimationFrame(frame);
  }

  if (shot) {
    // Staged shot: one frozen render, no loop — deterministic.
    // Hide the page footer so the 1280x800 viewport is exactly the canvas.
    const help = document.getElementById('help');
    if (help) help.style.display = 'none';
    renderChart(ctx, state, frozenT, state.camera || null);
  } else {
    requestAnimationFrame(frame);
  }

  // Test hooks: the play-test drives these, never the DOM.
  window.__game = { state, actions, plotRoute, flyRoute, scanCurrent, surveyCurrent, refreshDerived, routeModeCost };
  return state;
}

const canvas = document.getElementById('game');
if (canvas) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  boot(canvas);
}
