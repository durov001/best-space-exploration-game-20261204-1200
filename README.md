# STARSLING — Chart the Ember Reach

**40 days. 12 cores. One tank.** The expedition closes on day 40, and every
fuel you burn is fuel you cannot spend getting home — the red home line on
the chart is the whole game. Plot a leg to Frost Silo and the ledger does
the maths in front of you: 41 fuel aboard after the leg, 53 to get home,
SHORT 12. The only way out of the gap is the burn knot, and it is once per
run: +26 fuel now, paid for with your latest filed find and its ATLAS, the
panel showing exactly what it burns and what the line looks like after.
Spend it wrong and the run is stranded with the cores still out there.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/durov001/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/durov001/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete 2D space exploration game in vanilla JavaScript (no library, no build step, no network).
Fly the survey cutter **SV RIMWARD** through the Ember Reach — a burnt-out system of 12 named
worlds around a cooling ember star — in a 40-day expedition. Plot routes, scan worlds, survey
finds into a discovery log, answer hails, and file 12 cores — then bring them home.

## The signature mechanic: the gravity slingshot

Skim a world's rim ring and gravity pays your speed **for free: +12 m/s at the outer edge of the
rim band, up to +48 m/s at a rim skim — 0 fuel.** At 35 m/s per day, a staged
+42 m/s sling turns a 1.4-day leg into 0.2 days, and a rim skim saves up to ~1.4 days. The best
route is never a straight line: it bends past a giant's rim. The chart draws the bent trajectory
as a dashed gold arc with the gain on it, so the mechanic is visible in the scene itself, never
only in a tooltip.

Every route is a choice the player makes, not a discount the game applies: **C** flies cruise
(cheap, slow), **H** flies a hard burn (dear, 0.4 day), **G** flies the sling (cruise fuel, the
rim's saved days) — only when the route bends past a rim. The LEG panel lists all three with
their fuel and days and marks the one in effect, so the decision is on the poster, not hidden
in a tooltip.

## The decision: the home line

Every fuel you burn is fuel you cannot spend getting home, and the line is drawn on the chart in
red. The bottom ledger panel shows it live: a fuel bar for the fuel after the plotted leg
against the fuel home, the after-leg figures, and the shortfall in red — **SHORT 12** means the
route strands you unless you burn a knot or skip the haul. The burn knot is once per run and
burns your latest filed find for +26 fuel, so the panel shows exactly what it costs and what the
line looks like after. Fuel and days both constrain every route: cruise is cheap and slow, a
hard burn is dear and fast, and a sling saves days for free. Hazards the plotted line crosses
charge their advertised cost (fuel, days, hull, heat). ATLAS is a second axis, not just a score:
the Midnight Gate cannot be surveyed until ATLAS reaches 1,500, so the score gates a destination.

## Content

12 worlds · 9 anomalies · 8 hazards · 6 upgrades · 5 crew · 3 wonders · 24 discoveries ·
12 cores · 40 days. Five named crew each give a visible bonus (Juno the pilot +5 m/s on every
sling, Bram the engineer −2 fuel per route, Selin the scientist +1 scan answer, Dario the gunner
−2 fuel through hazards, Mercer the trader: hails pay the true price, no hidden bonus). Three
wonder trails end at the Stone Arbour (1 find), the Canticle (3 notes), and the Midnight Gate
(2 finds). Hails offer trades with a number on them — accepting one spends the named find from
the log and pays exactly the fuel the panel promises. Score is ATLAS (chart value) + cores
filed + wonders found. A world can be surveyed again while it still holds unfiled finds, so
all 24 discoveries are genuinely completable in normal play.

## Controls

- **Click a world** to plot a route (fuel + days, cruise vs hard burn, sling gain shown)
- **C / H / G** — pick how the route is flown: cruise / hard burn / sling
- **Enter** — fly the plotted route in the picked mode
- **S** — scan the destination (the scan answers what the world holds)
- **F** — survey the world you sit on (files a find into the log; the first survey of a world
  also banks its core — 12 worlds, 12 cores, including Brazier itself)
- **T / R** — accept / refuse a hail trade (accepting spends the named find)
- **B** — burn knot (once per run): +26 fuel now, burns your latest filed find for its ATLAS
- **U** — refit at Brazier (buy upgrades with ATLAS)
- **WASD / arrows** — thrust in free flight (2 fuel and 0.1 day per second; drift onto a world
  to arrive there)
- **P** — pause · **M** — mute

Win by filing 12 cores and returning home to Brazier. Lose on day 40, with an empty tank, or a
broken hull. A fresh game wins end to end on the optimal tour (day 31, 17 fuel aboard — see
`work/v8-tsp.mjs` for the trace).

## How to run

Open `game/index.html` in a desktop browser — static files only, no server and no network
needed. `?seed=N` picks a system; `?shot=cover|play|sling|resolution` stages a screenshot state.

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
  play, the slingshot isolated, and a completed return home (resolution).

Entry for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
