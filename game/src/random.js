// random.js — one seeded RNG the whole game draws from, so the same seed
// always builds the same Ember Reach. Mulberry32: small, fast, deterministic.
'use strict';

/** A seeded RNG: mulberry32. next() returns a float in [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** Pick one item from an array. */
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
  };
}

/** A stable hash of a string, for deriving per-system child seeds. */
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
