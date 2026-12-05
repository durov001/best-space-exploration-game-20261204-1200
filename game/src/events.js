// events.js — hail events and the harbour refit. A hail is a trade with a
// visible choice: take fuel now or keep the find for later.
'use strict';

import { HAILS, UPGRADES, KNOT_FUEL } from './config.js';

/** Pick the hail for a day: deterministic by day number. */
export function hailForDay(day) {
  return HAILS[(day - 1) % HAILS.length];
}

/**
 * respondHail(state, accept) — answer the open hail.
 * Accept: +fuel (Mercer the trader adds +5). Refuse: the offer sails on.
 * Returns a result line for the log panel.
 */
export function respondHail(state, accept) {
  const hail = state.hail;
  if (!hail) return null;
  state.hail = null;
  if (accept) {
    const bonus = 5; // Mercer the trader
    const gained = hail.fuel + bonus;
    state.fuel = Math.min(state.fuelCap, state.fuel + gained);
    return `${hail.who} PAYS +${gained} FUEL`;
  }
  return `${hail.who} SAILS ON — ${hail.refuse}`;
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
  if (id === 'tank') state.fuelCap = 130;
  if (id === 'hold') state.holdMax = 45;
  return true;
}

/**
 * knotOffer(state) — what the burn knot would cost right now, or null.
 * The knot burns the latest filed find for KNOT_FUEL fuel: the price is
 * that find's ATLAS value, so burning a big find hurts and the choice is
 * visible before it is made. Once per run.
 */
export function knotOffer(state) {
  if (state.knotBurned || state.log.length === 0) return null;
  const latest = state.log[0];
  return { fuel: KNOT_FUEL, atlas: latest.value, name: latest.name, cargo: latest.cargo || 0 };
}

/**
 * burnKnot(state) — emergency fuel now, paid for with the latest find.
 * The find leaves the log, its ATLAS leaves the total, the hold lightens
 * by a tonne (and by its cargo, if it carried any). Once per run, so the
 * knot is a decision, not a dominant button. Returns the offer, or null.
 */
export function burnKnot(state) {
  const offer = knotOffer(state);
  if (!offer) return null;
  const burned = state.log.shift();
  state.atlas -= burned.value;
  state.holdT = Math.max(0, state.holdT - 1);
  if (burned.cargo) state.lade = Math.max(0, state.lade - burned.cargo);
  state.fuel = Math.min(state.fuelCap, state.fuel + offer.fuel);
  state.knotBurned = true;
  return offer;
}
