// navigation.js — flying: thrust, drift, rim-band checks and the bent
// trajectory a slingshot route draws on the chart. Thrust is charged:
// free flight burns fuel and days (applyThrustCharge), it never moves the
// ship for nothing.
'use strict';

import { dist, closestOnSegment, slingshotGain } from './world.js';

/** Build a flight path from a to b, bending through a sling world's rim. */
export function flightPath(from, to, viaWorld) {
  if (!viaWorld) return { points: [from, to], via: null };
  // Control point: the rim point of the sling world nearest the straight line.
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = viaWorld.x - mx;
  const dy = viaWorld.y - my;
  const len = Math.hypot(dx, dy) || 1;
  const rimR = viaWorld.r + 12;
  const cx = viaWorld.x - (dx / len) * rimR * 0.4;
  const cy = viaWorld.y - (dy / len) * rimR * 0.4;
  // Quadratic bezier sampled into points.
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * cx + t * t * to.x;
    const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * cy + t * t * to.y;
    points.push({ x, y });
  }
  return { points, via: viaWorld, control: { x: cx, y: cy } };
}

/**
 * stepFlight(flight, dt) — advance one flight tick. Returns the ship pose
 * { x, y, angle, sling } where sling is the gain earned this tick (0 mostly).
 * The flight is a fixed number of ticks so staging is reproducible.
 */
export function stepFlight(flight, dt) {
  flight.t += dt / flight.duration;
  const t = Math.min(1, flight.t);
  const pts = flight.points;
  const fi = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(fi));
  const f = fi - i;
  const x = pts[i].x + (pts[i + 1].x - pts[i].x) * f;
  const y = pts[i].y + (pts[i + 1].y - pts[i].y) * f;
  const angle = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
  let sling = 0;
  if (flight.via && !flight.slingPaid) {
    const d = dist(x, y, flight.via.x, flight.via.y);
    const gain = slingshotGain(d, flight.via);
    if (gain > 0) {
      sling = gain;
      flight.slingPaid = true;
    }
  }
  return { x, y, angle, sling, done: t >= 1 };
}

/** Start a flight: returns the flight object the loop steps. */
export function startFlight(from, to, viaWorld, durationMs) {
  const path = flightPath(from, to, viaWorld);
  return { points: path.points, via: path.via, control: path.control, t: 0, duration: durationMs, slingPaid: false, to };
}

/** Whether any thrust key is held right now. */
export function thrustActive(keys) {
  return !!(keys && (keys.up || keys.down || keys.left || keys.right));
}

/**
 * applyThrustCharge(state, dt) — free flight is not free. While a thrust
 * key is held, every 0.5 s of thrust burns 1 fuel and 0.05 day (2 fuel and
 * 0.1 day per second, TUNING). The charge is tallied on the state so the
 * HUD's DAY · FUEL line moves with the thrust. Returns true when a charge
 * was applied this call; the caller refreshes derived state and end checks.
 */
export function applyThrustCharge(state, dt) {
  if (!thrustActive(state.keys)) return false;
  state._thrustAcc = (state._thrustAcc || 0) + dt;
  let charged = false;
  while (state._thrustAcc >= 0.5) {
    state._thrustAcc -= 0.5;
    state.fuel = Math.max(0, state.fuel - 1);
    state.day = Math.min(40, +(state.day + 0.05).toFixed(2));
    charged = true;
  }
  return charged;
}

/** Thrust step for free flight (WASD): accel + drag, returns new velocity.
 *  Movement only — the fuel/day charge lives in applyThrustCharge, called
 *  by the loop next to this step so the two never drift apart. */
export function thrustStep(ship, keys, dt) {
  const ACCEL = 260;
  const DRAG = 0.92;
  let ax = 0;
  let ay = 0;
  if (keys.up) ay -= ACCEL;
  if (keys.down) ay += ACCEL;
  if (keys.left) ax -= ACCEL;
  if (keys.right) ax += ACCEL;
  ship.vx = (ship.vx + ax * dt) * DRAG;
  ship.vy = (ship.vy + ay * dt) * DRAG;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Keep the ship on the chart.
  ship.x = Math.max(30, Math.min(1250, ship.x));
  ship.y = Math.max(80, Math.min(615, ship.y));
  if (Math.hypot(ship.vx, ship.vy) > 4) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  return ship;
}

/** Which world, if any, the ship is skimming right now (for the rim label). */
export function rimSkim(state) {
  for (const w of state.world.worlds) {
    const d = dist(state.ship.x, state.ship.y, w.x, w.y);
    const gain = slingshotGain(d, w);
    if (gain > 0) return { world: w, gain, dist: d };
  }
  return null;
}

/** Distance from the ship to a world, in px. */
export function distanceTo(state, world) {
  return dist(state.ship.x, state.ship.y, world.x, world.y);
}
