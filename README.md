[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/durov001/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/durov001/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# STARSLING — Chart the Ember Reach

A complete 2D space exploration game in vanilla JavaScript (no library, no build step, no network).
Fly the survey cutter **SV RIMWARD** through the Ember Reach — a burnt-out system of 12 named
worlds around a cooling ember star — in a 40-day expedition. Plot routes, scan worlds, survey
finds into a discovery log, answer hails, and file 12 cores — then bring them home.

## The signature mechanic: the gravity slingshot

Skim a world's rim ring and gravity pays your speed **for free: +12 m/s at the outer edge of the
rim band, up to +48 m/s at a rim skim — 0 fuel, 0 extra days.** At 35 m/s per day, a staged
+42 m/s sling saves 1.2 days and a rim skim saves up to ~1.4 days. The best route is never a straight
line: it bends past a giant's rim. The chart draws the bent trajectory as a dashed gold arc with
the gain on it, so the mechanic is visible in the scene itself, never only in a tooltip.

## The decision: the home line

Every fuel you burn is fuel you cannot spend getting home, and the line is drawn on the chart in
red. The bottom ledger panel shows it live: fuel aboard, fuel home from here, and what is left
after the plotted route — **SHORT 14** means the route strands you unless you burn a knot or skip
the haul. The burn knot is once per run and burns your latest filed find for +26 fuel, so the
panel shows exactly what it costs and what the line looks like after. Fuel and days both constrain
every route: cruise is cheap and slow, a hard burn is dear and fast, and a sling saves days for free.
ATLAS is a second axis, not just a score: the Midnight Gate cannot be surveyed until ATLAS reaches
1,500, so the score gates a destination.

## Content

12 worlds · 9 anomalies · 8 hazards · 6 upgrades · 5 crew · 3 wonders · 24 discoveries ·
12 cores · 40 days. Five named crew each give a visible bonus (Juno the pilot +5 m/s on every
sling, Bram the engineer −2 fuel per route, Selin the scientist +1 scan answer, Dario the gunner
−2 fuel through hazards, Mercer the trader +5 fuel on every hail). Three wonders hide at the end
of multi-step trails. Hails offer trades with a number on them. Score is ATLAS (chart value) +
cores filed + wonders found.

## Controls

- **Click a world** to plot a route (fuel + days, cruise vs hard burn, sling gain shown)
- **Enter** — fly the plotted route
- **S** — scan the destination (the scan answers what the world holds)
- **F** — survey the world you sit on (files a find into the log, banks a core)
- **T / R** — accept / refuse a hail trade
- **B** — burn knot (once per run): +26 fuel now, burns your latest filed find for its ATLAS
- **U** — refit at Brazier (buy upgrades with ATLAS)
- **WASD / arrows** — thrust in free flight (drift onto a world to arrive there)
- **P** — pause · **M** — mute

Win by filing 12 cores and returning home to Brazier. Lose on day 40, with an empty tank, or a
broken hull.

## How to run

Open `game/index.html` in a desktop browser — static files only, no server and no network
needed. `?seed=N` picks a system; `?shot=cover|play|sling|late` stages a screenshot state.

## Layout

- `main.ts` — entry program: copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via the kit's `vendor/makefun-game.ts` (unchanged).
- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config.js` (content + tuning), `random.js` (seeded RNG), `world.js` (generation, route
  costing, home line, slingshot rule), `navigation.js` (flight, thrust, rim checks),
  `scan.js` (scan answers), `discoveries.js` (the log, wonder trails), `events.js` (hails,
  refit, burn knot), `render.js` (layered illustration + ledger HUD), `input.js` (keyboard +
  mouse), `shots.js` (screenshot staging), `state.js` (game state + actions), `main.js`
  (boot + loop).
- `screenshots/` — four real renders of the game's own code: the poster cover, all-proofs
  play, the slingshot isolated, and a day-31 progression state.

Entry for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
