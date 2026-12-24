# Saltwind Archipelago — Courier of the Nine Tides

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/shincanx/saltwind-archipelago-y/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/shincanx/saltwind-archipelago-y/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)


An open-world parcel-courier game built for the make.fun bounty
[Make the best open world game](https://make.fun/c/best-open-world-game-20261224-0000).

Nine islands on one open sea — Port Brine, Gullrest, Emberfall the
volcano, Tanglewood, Bellhaven, Frostbite Cay, Dunemarket, Orchard
Isle and Beacon Rock. You are the courier of the Nine Tides: take each
contract parcel on foot, sail it across open water choosing your tack
against a veering wind, dodge whirlpools, reef teeth and squalls,
dock at the far port, and carry it up to the island landmark. Six
legs end with the beacon oil that lights the Grand Beacon. Tide
pearls reward detours, shipwrights at every port sell a faster sail,
a stronger hull and a storm lantern, and a swamped skiff gets towed
home for half your coins.

## How to play

Open `game/index.html` in desktop Chrome (serve the folder with any
static server, e.g. `python3 -m http.server -d game`). No network, no
build step, no dependencies.

- **WASD / arrow keys** — walk on land; steer and trim under sail
- **Shift** — run / full sail
- **E** — take a parcel, deliver it, board or beach the skiff, mend the hull at a port
- **1 / 2 / 3** — buy shipwright upgrades while standing at a port
- **Mouse hold** — walk or steer toward the pointer
- **R** — after victory, sail a fresh contract

Follow the dotted gold route and the chart (top right). The wind
arrow matters: dead into the wind you crawl, on a broad reach you fly.

## Layout

- `game/src/world.js` — the archipelago: islands, ports, landmarks, hazards, the contract
- `game/src/state.js` — rules: sailing, wind, damage, deliveries, upgrades, winning
- `game/src/render.js` — painting: sea, islands, courier, skiff, chart and HUD
- `game/src/main.js` — browser shell: input, frame loop, procedural audio
- `main.ts` — hand-in program: copies `game/` + `screenshots/` out and writes `dossier.json`
- `screenshots/` — four real renders of the game in a browser

MIT licensed. Original world, names, art and music (procedural surf
and gull cries, generated in code).
