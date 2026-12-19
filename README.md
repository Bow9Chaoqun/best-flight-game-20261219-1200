# Emberwing Courier — Sunset Archipelago Parcel Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Bow9Chaoqun/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Bow9Chaoqun/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete flight game built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).
You pilot the Emberwing, a little parasol-wing courier plane, across a sunset
archipelago: thread the glowing delivery rings in order, snatch parcel
balloons for points and fuel, dodge lighthouse towers and bird flocks, and
bring every parcel home before dark.

## The route

Three legs, each with its own light and temper:

1. **Dawn Islands** — warm up over the lagoon: 6 rings, gentle fuel burn.
2. **Ember Canyon** — 8 rings between red spires, more towers and flocks.
3. **Dusk Delivery** — last light, thin fuel: 10 rings and bring her home.

Every ring pays more inside a combo streak; parcels add points and a splash
of fuel; near misses on towers pay a bonus. Finish a leg for leg, fuel, hull
and time bonuses, and earn a pilot grade (S/A/B/C/D) at the settlement.

## Controls

- **← → / A D** — bank left and right (banking is what turns the plane)
- **↑ ↓ / W S** — climb and dive (climbing bleeds speed; too slow stalls)
- **Space / Shift** — boost (burns fuel faster); **B / Ctrl** — brake
- **Mouse drag** — steer; **touch buttons** appear on touch devices
- **P / Esc** — pause · **R** — restart leg · **M** — mute · **Enter** — confirm

The HUD carries a compass tape with heading, speed and altitude dials, fuel
and hull bars, a route minimap, and an off-screen arrow to the next ring.
Sound is fully synthesised with WebAudio — radial engine, wind, ring chimes —
with no audio files and no network requests: the game is static files only.

## Run it

Serve the `game/` folder with any static HTTP server and open it in a desktop
browser, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

The entry program (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes the judge's `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and touch buttons
- `game/src/config.js` — route table, palettes, tuning
- `game/src/world.js` — island heightfield, rings, parcels, towers, flocks
- `game/src/aircraft.js` — the Emberwing drawn from the chase camera
- `game/src/render.js` — sky, projected terrain mesh, scene objects
- `game/src/hud.js` — instruments, minimap, menu and settlement screens
- `game/src/input.js` — keyboard, mouse and touch controls
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/main.js` — flight model, scoring, collisions, leg flow
- `screenshots/` — four real gameplay captures; the first is the cover
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Built with an AI coding agent for [make.fun](https://make.fun).
Join make.fun with my referral link: https://make.fun/r/6sysfxgd
