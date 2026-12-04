# Starlight Hauler

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun · best-space-exploration-game-20261204-1200 · rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Nadanese93/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun · best-space-exploration-game-20261204-1200 · reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Nadanese93/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A deep-space route trader for the make.fun best space exploration game bounty.
Fly your ship between six worlds, buy low and sell high, and scan the Drift
for things worth finding. Fuel is the price of every burn — a route is a
decision. Reach 1,500 credits before Sol 30 to retire a legend.

## How to play

- **WASD / arrows** — thrust (the ship drifts; braking costs nothing but time)
- **Space** — brake
- **E** — dock at a nearby planet / undock
- **F** — scan for anomalies
- **R** — refuel while docked (2 cr per unit)
- **H** — rescue refuel when stranded (40 cr)
- **1–4** — buy one unit while docked; **Shift+1–4** — sell one unit
- **Click a planet** — set a course; the nav line shows distance and fuel
- **M** — mute · **Enter** — launch / fly again

Buy where a resource is cheap, sell where it is dear: Vireo's ore, Kessar's
water, Thale's gas, Ostro's relics. Contracts pay for deliveries — settle
them by docking with the goods aboard. Scans reveal anomalies; fly close to
claim a discovery (a comet, a derelict, a signal), which sometimes posts a
new contract.

## Run it

Serve `game/` with any static server and open `game/index.html` in a desktop
browser — no network requests, no build step. Or run the hand-in program:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the loop
- `game/src/world.js` — the rules (ship, economy, contracts, discoveries)
- `game/src/render.js` — everything drawn: star map, planets, ship, HUD, log
- `game/src/config.js` — the star system, prices, and rules constants
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=…`)
- `game/src/input.js` — keyboard and mouse · `game/src/audio.js` — synth sound
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
