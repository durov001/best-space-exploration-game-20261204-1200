// events.js — hail events and the harbour refit. A hail is a trade with a
// visible choice: take fuel now or keep the find for later. The trade is
// real: accepting removes the named find from the log and pays exactly the
// fuel the panel promises.
'use strict';

import { HAILS, UPGRADES, KNOT_FUEL } from './config.js';
import { unfileFind } from './discoveries.js';

/** Pick the hail for a day: deterministic by day number. */
export function hailForDay(day) {
  // Days are fractional (1.4-day legs, 0.1-day thrust): floor the day so
  // the index is always a real hail. A fractional day used to index
  // undefined, so the hail window passed with nothing arriving — the
  // +17 CASSIAN WREN hail the winning line depends on almost never
  // showed up in real play.
  return HAILS[Math.floor(day - 1) % HAILS.length];
}

/**
 * respondHail(state, accept) — answer the open hail.
 * Accept: the offered find leaves the log (its ATLAS and cargo with it)
 * and exactly hail.fuel is paid — the number on the panel is the number
 * paid, no hidden trader bonus. Refuse: the offer sails on. If the player
 * does not hold the offered find, the trade fails honestly instead of
 * paying fuel for nothing. Returns a result line for the log panel.
 */
export function respondHail(state, accept) {
  const hail = state.hail;
  if (!hail) return null;
  state.hail = null;
  if (!accept) return `${hail.who} SAILS ON — ${hail.refuse}`;
  // V8: the payment consumes the stated item. Before this fix accepting
  // added fuel without removing anything, and a hidden +5 made the
  // displayed +17 actually pay +22.
  const idx = state.log.findIndex((e) => e.name === hail.item);
  if (idx < 0) return `${hail.who} — NO ${hail.item} IN THE HOLD · TRADE FAILS`;
  // The find leaves the log with its ATLAS, cargo and wonder progress.
  unfileFind(state, state.log[idx]);
  // V8.1: the payment quotes the fuel that ACTUALLY lands in the tank.
  // A nearly-full tank cannot take the whole offer (at 199/200 the old
  // line promised +17 for 1 fuel of room); the gain is capped, and the
  // line says the capped number.
  const gained = Math.min(state.fuelCap, state.fuel + hail.fuel) - state.fuel;
  state.fuel += gained;
  return `${hail.who} PAYS +${gained} FUEL · ${hail.item} TRADED`;
}

/** Whether the ship is at home port and can refit. */
export function atHarbour(state) {
  return state.ship.world === 'brazier';
}

/** Upgrades not yet bought. */
export function refitList(state) {
  return UPGRADES.filter((u) => !state.upgrades.includes(u.id));
}

/**
 * buyUpgrade(state, id) — buy a refit with ATLAS. Applies its effect:
 * tank raises the fuel cap, hold raises the hold cap, the rest are flags
 * the costing/scan code reads. Returns true when bought.
 */
export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.upgrades.includes(id)) return false;
  if (state.atlas < up.cost) return false;
  state.atlas -= up.cost;
  state.upgrades.push(id);
  if (id === 'tank') state.fuelCap = 230;
  if (id === 'hold') state.holdMax = 45;
  return true;
}

/**
 * knotOffer(state) — what the burn knot would cost right now, or null.
 * The knot burns the latest filed find for KNOT_FUEL fuel: the price is
 * that find's ATLAS value, so burning a big find hurts and the choice is
 * visible before it is made. Once per run. V8.1: `fuel` is the fuel that
 * will actually land in the tank — a nearly-full tank caps the gain, and
 * the offer quotes the capped number, not the nominal +26 (`nominal`
 * keeps the headline figure for the trace).
 */
export function knotOffer(state) {
  if (state.knotBurned || state.log.length === 0) return null;
  const latest = state.log[0];
  const gain = Math.min(state.fuelCap, state.fuel + KNOT_FUEL) - state.fuel;
  return { fuel: gain, nominal: KNOT_FUEL, atlas: latest.value, name: latest.name, cargo: latest.cargo || 0 };
}

/**
 * burnKnot(state) — emergency fuel now, paid for with the latest find.
 * The find leaves the log, its ATLAS leaves the total, the hold lightens
 * by a tonne (and by its cargo, if it carried any), and a wonder trail it
 * advanced drops back a step. Once per run, so the knot is a decision,
 * not a dominant button. Returns the offer, or null.
 */
export function burnKnot(state) {
  const offer = knotOffer(state);
  if (!offer) return null;
  const burned = state.log[0];
  unfileFind(state, burned);
  state.fuel = Math.min(state.fuelCap, state.fuel + offer.fuel);
  state.knotBurned = true;
  return offer;
}
