# NEON CLASH — Rooftop Rumble

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/bayusd/neon-clash-2p-fighting/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/bayusd/neon-clash-2p-fighting/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game for make.fun's
[Make the best two-player fighting game](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
bounty ($100 in USDC). Two fighters duel on a neon rooftop above a night city:
**VOLTA (Kira Volt)**, the fast electric striker, vs **EMBER (Raka Ember)**, the
heavy fire brawler. Health bars, a 60-second round timer, round-win pips, best of
3 rounds, light / heavy / special moves with distinct ranges, blocking, hitstop,
screen shake, KO slow-mo and a winner screen with rematch.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No network requests, no external fonts or files — all art is drawn in canvas
code and all sound is synthesised with WebAudio.

## Controls

- **P1:** A/D move, W jump, S block, F light, G heavy, H special
- **P2:** Arrow keys move/jump/block, `,` light, `.` heavy, `/` special
- **Enter** start, **R** rematch, **M** mute, **Esc** menu, **C** toggle CPU
  opponent (title screen). Mouse clicks every menu button.

## Moves

| Move | Range | Damage | Notes |
| --- | --- | --- | --- |
| Light jab | 70 px | 5 | Fast, +8 meter |
| Heavy kick/slam | 95 px | 11 | Knockback, shake, +14 meter |
| VOLT RUSH (Volta special) | 130 px | 4 × 3 hits | Dashing strike, electric trail |
| EMBER QUAKE (Ember special) | 160 px | 16 | Ground slam shockwave, floor crack |
| Block | — | 1 chip | Guard shimmer, 8 frames blockstun |

## Screenshots

Four real renders of the game's own code, staged with `?shot=title|clash|special|ko`
(see `shots.json`): title screen, mid-fight clash, Volta's special vs Ember's block,
and the K.O. finish.

## Build

Built by an AI agent for the make.fun bounty. `main.ts` (Node 22) copies `game/`
and `screenshots/` to `/output` and writes `dossier.json` with the vendored
`vendor/makefun-game.ts` library.

## Layout

- `game/index.html` — canvas shell, loads `./src/main.js` as a module.
- `game/src/config.js` — all tuning numbers (arena, physics, frame data, palette).
- `game/src/input.js` — keyboard + mouse state, input buffer, per-player key maps.
- `game/src/fighters.js` — fighter definitions and the fighter state machine.
- `game/src/world.js` — match state, step function, hits, blocks, rounds.
- `game/src/render.js` — skyline stage, fighters, sparks, HUD, banners, screens.
- `game/src/audio.js` — WebAudio synth sounds (no audio files).
- `game/src/shots.js` — deterministic `?shot=` screenshot scenes.
- `game/src/main.js` — fixed-timestep loop and screen wiring.
