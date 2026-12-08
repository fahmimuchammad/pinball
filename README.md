# Midnight Midway

A haunted-carnival pinball game, built from scratch in plain Canvas 2D and
vanilla JavaScript. No libraries, no build step, no network: every file the
game loads lives under `game/`.

## How to play

The table is a neon midway at midnight. Keep the ball alive, light the
lanes, drop the targets, ride both ramps, and start multiball.

- **Score** — bumpers 100, slingshots 100, rollover lanes 250, drop targets
  150, ramps 500 (1000 when lit). Lighting all 3 rollover lanes raises the
  multiplier (up to x5). Dropping all 3 targets lights both ramps.
- **Ramps** — ride the Ghost Ramp and the Carnival Ramp in one ball to start
  **multiball** (two extra balls, double scoring for 20 seconds).
- **Ball save** — a ball drained within 8 seconds of a launch is saved and
  re-served. A combo (bumper, then a ramp within 3 seconds) pays +500.
- **Bonus** — at the end of each ball, lit lanes, downed targets and ramps
  pay out as a counted bonus. 3 balls per game.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Left flipper | Z, A, or ← | click left half |
| Right flipper | /, L, or → | click right half |
| Plunger | hold Space or ↓, release to launch | hold the right lane, release to launch |
| Start / restart | Enter or P | click the top band |

Sounds are synthesized live with the Web Audio API (flipper, bumper, ramp,
drain, bonus). No audio files.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080/ in a desktop browser and play. The game
needs no network and stores only a local high score.

## Screenshots

The game ships a deterministic autopilot behind `?shot=`:

- `?shot=cover&seed=1` — a mid-play frame, ball live, score showing.
- `?shot=play&seed=1` — fast action, later in the same game.
- `?shot=ramp&seed=1` — the moment just after a ramp completes, flash lit.

Each one plays the real rules forward from a fresh state with a fixed seed,
so the frame is a genuine render of the game and the same seed always gives
the same frame. The definitions live in `shots.json`.

## Files

- `game/index.html` — the page; a full-window canvas.
- `game/src/main.js` — boot, fixed-timestep loop, wiring.
- `game/src/config.js` — tuning, colours, dimensions, scores.
- `game/src/random.js` — the seeded random numbers.
- `game/src/physics.js` — collision math (segments, circles, flippers).
- `game/src/table.js` — the playfield geometry and ball contact.
- `game/src/state.js` — the rules: score, multiplier, save, multiball, bonus.
- `game/src/render.js` — all canvas drawing.
- `game/src/input.js` — keyboard and pointer controls.
- `game/src/audio.js` — synthesized sound effects.
- `game/src/shots.js` — the screenshot autopilot.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json`.
- `serve.ts` — a tiny static server for play-testing.
- `shots.json` — the screenshot definitions.

## Entry

An entry for make.fun's best-pinball-game bounty
(`best-pinball-game-20261208-1600`). `main.ts` is the entrypoint: it copies
`game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`) and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
