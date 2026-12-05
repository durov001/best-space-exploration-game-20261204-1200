// STARSLING — Chart the Ember Reach
// config.js — the content table: every world, anomaly, hazard, upgrade, crew
// member, wonder and find in the game, plus the palette and tuning numbers.
// Every number the cover quotes comes from this file or from state built on it.
'use strict';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const EXPEDITION_DAYS = 40;
export const CORES_TO_WIN = 12;
export const START_FUEL = 100;
export const HOLD_MAX_T = 30;
// Atlas that unlocks the Midnight Gate: a categorical gate on the score,
// not just a number to grow. Below it the gate cannot be surveyed.
export const ATLAS_GATE = 1500;
// The burn knot: emergency fuel, paid for with the latest filed find.
export const KNOT_FUEL = 26;

// ---------------------------------------------------------------- palette
// Paper ephemera — ledger panels, almanac notes, ink-navy type.
// V7 (user order): the ledger panels are DARK NAVY with cream text — the
// cream paper glared against the starfield. panel is the panel ground,
// panelText the cream body text, panelMuted the quieter footer text,
// panelGold the accent lines, panelGreen the "line holds" line.
export const PALETTE = {
  spaceTop: '#0b1030',
  spaceBottom: '#141b3d',
  spaceMid: '#10173a',
  cream: '#f7efdb',
  creamDark: '#efe3c2',
  ink: '#1b2a4a',
  panel: '#1b2a4a',
  panelLine: '#e8a33d',
  panelText: '#f7efdb',
  panelMuted: '#a9b6d6',
  panelGold: '#f5c86b',
  panelGreen: '#7fb069',
  // V7 contrast on the navy panel ground (measured): cream ~12:1, muted
  // ~7:1, gold ~9:1, green ~5.6:1; warnings use the light red #e86a66
  // (~4.5:1) instead of the dark red, which is unreadable on navy.
  gold: '#e8a33d',
  goldBright: '#f5c86b',
  teal: '#57c8c0',
  red: '#d64541',
  redDark: '#a8322e',
  amber: '#e07b39',
  violet: '#8a7fd6',
  green: '#7fb069',
};

// ---------------------------------------------------------------- tuning
export const TUNING = {
  // Slingshot: skim a world's rim band, gain free speed.
  // +12 m/s at the outer edge of the band, +48 m/s at a rim skim.
  slingMin: 12,
  slingMax: 48,
  rimBandInner: 6, // px beyond the planet radius where the band starts
  rimBandOuter: 34, // px beyond the planet radius where the band ends
  // A sling's speed pays in days: 35 m/s buys one full day, so the staged
  // +42 m/s saves 1.2 days and a rim skim of +48 saves ~1.4 days.
  msPerDay: 35,
  // Route costing: fuel is distance / 13 px, days follow from fuel.
  fuelPerPx: 1 / 13,
  hardFuelMult: 1.53,
  cruiseDaysPerFuel: 1 / 12,
  hardDays: 0.4,
  surveyDays: 1,
  surveyFuel: 2,
  scanDays: 0,
  rescueAtlasCost: 300,
};

// ---------------------------------------------------------------- worlds
// Positions are chart coordinates on the 1280x800 canvas. The chart band runs
// y 72..622; the top strip, content strip and bottom ledger panels frame it.
// label: where the world's floating label sits relative to its centre.
export const WORLDS = [
  { id: 'brazier', name: 'BRAZIER', kind: 'EMBER STAR · HOME', art: 'star',
    x: 150, y: 168, r: 34, core: 0, label: { dx: 0, dy: -58, align: 'center' } },
  { id: 'gildedorchard', name: 'GILDED ORCHARD', kind: 'ELDER STORM GIANT · RING 6', art: 'giant',
    x: 950, y: 365, r: 148, core: 2400, label: { dx: -8, dy: 178, align: 'center' } },
  { id: 'frostsilo', name: 'FROST SILO', kind: 'ICE MOON · CORE 1,740', art: 'moon',
    x: 748, y: 570, r: 42, core: 1740, label: { dx: -64, dy: 2, align: 'right' } },
  { id: 'kiteglacier', name: 'KITE GLACIER', kind: 'ICE WORLD · CORE 1,290', art: 'ice',
    x: 330, y: 430, r: 44, core: 1290, label: { dx: 0, dy: 62, align: 'center' } },
  { id: 'duskfall', name: 'DUSKFALL', kind: 'DESERT WORLD · CORE 1,010', art: 'desert',
    x: 545, y: 215, r: 40, core: 1010, label: { dx: 0, dy: -58, align: 'center' } },
  { id: 'saltdeep', name: 'SALTDEEP', kind: 'OCEAN WORLD · CORE 890', art: 'ocean',
    x: 425, y: 550, r: 36, core: 890, label: { dx: -55, dy: -10, align: 'right' } },
  { id: 'paleterrace', name: 'PALE TERRACE', kind: 'GARDEN WORLD · CORE 1,450', art: 'garden',
    x: 1108, y: 168, r: 42, core: 1450, label: { dx: 0, dy: -60, align: 'center' } },
  { id: 'sootfall', name: 'SOOTFALL', kind: 'ASH WORLD · CORE 770', art: 'ash',
    x: 180, y: 548, r: 34, core: 770, label: { dx: 0, dy: 46, align: 'center' } },
  { id: 'canticle', name: 'CANTICLE', kind: 'RESONANCE WORLD · CORE 1,590', art: 'resonance',
    x: 1160, y: 540, r: 40, core: 1590, label: { dx: 0, dy: -58, align: 'center' } },
  { id: 'stonearbour', name: 'STONE ARBOUR', kind: 'RUIN WORLD · CORE 1,130', art: 'ruin',
    x: 655, y: 128, r: 38, core: 1130, label: { dx: 40, dy: 0, align: 'left' } },
  { id: 'hollowvault', name: 'HOLLOW VAULT', kind: 'DARK WORLD · CORE 1,930', art: 'dark',
    x: 880, y: 552, r: 32, core: 1930, label: { dx: 0, dy: -52, align: 'center' } },
  { id: 'midnightgate', name: 'MIDNIGHT GATE', kind: 'WONDER GATE · CORE 2,240', art: 'gate',
    x: 1210, y: 330, r: 30, core: 2240, label: { dx: -30, dy: -52, align: 'right' } },
];

// ---------------------------------------------------------------- anomalies (9 scan targets)
export const ANOMALIES = [
  { id: 'a1', name: 'EMBER WAKE', x: 330, y: 270, answer: 'ION STORM — SHIELD OR PAY 6 FUEL' },
  { id: 'a2', name: 'SILENT HYMN', x: 1100, y: 520, answer: 'SIGNAL CACHE — 210 ATLAS' },
  { id: 'a3', name: 'FROZEN WAKE', x: 380, y: 470, answer: 'WRECK — MOON RELIC · TRADE +17 FUEL' },
  { id: 'a4', name: 'DUST DRIFT', x: 500, y: 490, answer: 'DUST FIELD — SLOW 0.4 DAY' },
  { id: 'a5', name: 'FAR SIGNAL', x: 870, y: 185, answer: 'BEACON — OPENS OUTER ROUTE' },
  { id: 'a6', name: 'ASH VEIL', x: 110, y: 510, answer: 'ASH CLOUD — HULL −4 IF CROSSED' },
  { id: 'a7', name: 'VAULT NOTE', x: 830, y: 210, answer: 'ECHO — 1 MORE UNBURNT OPENS IT' },
  { id: 'a8', name: 'RING SEED', x: 1160, y: 190, answer: 'RING VAULT — CORE +1 ON SURVEY' },
  { id: 'a9', name: 'GATE LAMP', x: 1240, y: 470, answer: 'LAMP — WONDER TRAIL 1 OF 3' },
];

// ---------------------------------------------------------------- hazards (8)
export const HAZARDS = [
  { id: 'h1', name: 'EMBER WASH', x: 140, y: 330, r: 46, cost: 'CROSS: +6 FUEL' },
  { id: 'h2', name: 'DEAD ZONE', x: 960, y: 200, r: 36, cost: 'SCAN BLOCKED INSIDE' },
  { id: 'h3', name: 'DUST FIELD', x: 640, y: 520, r: 44, cost: 'CROSS: +0.4 DAY' },
  { id: 'h4', name: 'ASH CLOUD', x: 560, y: 590, r: 42, cost: 'CROSS: HULL −4' },
  { id: 'h5', name: 'STORM FRONT', x: 1040, y: 260, r: 48, cost: 'CROSS: +8 FUEL' },
  { id: 'h6', name: 'GRAVITY SHEAR', x: 520, y: 130, r: 36, cost: 'CROSS: +0.3 DAY' },
  { id: 'h7', name: 'COLD PATCH', x: 1150, y: 640, r: 40, cost: 'CROSS: HEAT +6' },
  { id: 'h8', name: 'WRECK FIELD', x: 380, y: 180, r: 38, cost: 'CROSS: HULL −3' },
];

// ---------------------------------------------------------------- upgrades (6)
export const UPGRADES = [
  { id: 'cutter', name: 'CUTTER MK II', cost: 400, bonus: 'SURVEY +1 FIND PER WORLD' },
  { id: 'tank', name: 'TANK MK II', cost: 500, bonus: 'FUEL CAP 100 → 130' },
  { id: 'sail', name: 'RING SAIL', cost: 350, bonus: 'SLING GAIN +6 M/S' },
  { id: 'scanner', name: 'DEEP SCANNER', cost: 450, bonus: 'SCAN REVEALS 2 ANSWERS' },
  { id: 'shield', name: 'EMBER SHIELD', cost: 600, bonus: 'HAZARDS COST NOTHING' },
  { id: 'hold', name: 'DEEP HOLD', cost: 300, bonus: 'HOLD 30 T → 45 T' },
];

// ---------------------------------------------------------------- crew (5)
export const CREW = [
  { name: 'JUNO', role: 'PILOT', bonus: 'SLING +5 M/S' },
  { name: 'BRAM', role: 'ENGINEER', bonus: 'ROUTES −2 FUEL' },
  { name: 'SELIN', role: 'SCIENTIST', bonus: 'SCAN ANSWERS +1' },
  { name: 'DARIO', role: 'GUNNER', bonus: 'HAZARDS −2 FUEL' },
  { name: 'MERCER', role: 'TRADER', bonus: 'HAILS PAY +5 FUEL' },
];

// ---------------------------------------------------------------- wonders (3 multi-step trails)
export const WONDERS = [
  { id: 'stone', name: 'THE STONE ARBOUR', needs: 3, note: 'RUIN CHART OPENS OUTER ROUTE' },
  { id: 'choir', name: 'THE CANTICLE', needs: 3, note: 'THREE NOTES, ONE SONG' },
  { id: 'gate', name: 'MIDNIGHT GATE', needs: 3, note: 'THE DOOR ONLY OPENS ONCE' },
];

// ---------------------------------------------------------------- finds (24 — the discovery catalogue)
// The catalogue closes: 12 core surveys (one per world) + 9 anomaly finds
// + 3 wonder finds = 24 discoveries. The big-ticket find of V5 is split:
// the Gilded Spine (480) and the Gilded Crown (520) are two staged finds.
export const FINDS = [
  { name: 'GILDED SHARD R6', value: 417, world: 'gildedorchard' },
  { name: 'RING SHARD R6', value: 461, world: 'gildedorchard' },
  { name: 'GILDED SPINE R5', value: 480, world: 'gildedorchard' },
  { name: 'GILDED CROWN R4', value: 520, world: 'gildedorchard' },
  { name: 'BRAZIER GLASS', value: 57, world: 'brazier', cargo: 137 },
  { name: 'FROST COIN', value: 41, world: 'kiteglacier' },
  { name: 'TIDE LETTER', value: 35, world: 'saltdeep', cargo: 152 },
  { name: 'SOOT CHART', value: 23, world: 'sootfall', cargo: 109 },
  { name: 'SILO ICE CORE', value: 1740, world: 'frostsilo' },
  { name: 'GLACIER LENS', value: 237, world: 'kiteglacier' },
  { name: 'DUSKFALL DUNE CHART', value: 203, world: 'duskfall' },
  { name: 'SALTDEEP PEARL', value: 274, world: 'saltdeep' },
  { name: 'TERRACE SEED', value: 326, world: 'paleterrace' },
  { name: 'SOOT RELIC', value: 163, world: 'sootfall' },
  { name: 'CANTICLE NOTE I', value: 228, world: 'canticle' },
  { name: 'CANTICLE NOTE II', value: 231, world: 'canticle' },
  { name: 'CANTICLE NOTE III', value: 234, world: 'canticle' },
  { name: 'ARBOUR TABLET', value: 351, world: 'stonearbour' },
  { name: 'VAULT ECHO', value: 426, world: 'hollowvault' },
  { name: 'MIDNIGHT KEY', value: 538, world: 'midnightgate' },
  { name: 'MIDNIGHT LAMP OIL', value: 194, world: 'midnightgate' },
  { name: 'VAULT CORE', value: 1970, world: 'hollowvault' },
  { name: 'BRAZIER FLARE', value: 64, world: 'brazier' },
  { name: 'TERRACE BLOOM', value: 289, world: 'paleterrace' },
];

// ---------------------------------------------------------------- hail events
export const HAILS = [
  { who: 'CASSIAN WREN', offer: 'FUEL FOR A CORE',
    give: 'GIVE MOON RELIC → +17 FUEL', refuse: 'REFUSE · THEY KEEP FROST SILO',
    fuel: 17, key: 'T' },
  { who: 'BRAZIER COMBINE', offer: 'CHART FOR FUEL',
    give: 'GIVE ARBOUR CHART → +11 FUEL', refuse: 'REFUSE · THEY SAIL ON',
    fuel: 11, key: 'T' },
  { who: 'TERRACE GARDENERS', offer: 'SEED FOR A CORE',
    give: 'GIVE TERRACE SEED → +16 FUEL', refuse: 'REFUSE · THEY KEEP THE GATE',
    fuel: 16, key: 'T' },
];

// Cover staging constants: the exact state the poster shows.
export const COVER_STATE = {
  day: 14, fuel: 58, homeCost: 51, cores: 7, atlas: 2034, charted: 9,
  routeTo: 'frostsilo', slingGain: 42, shortAfterRoute: 14,
};
