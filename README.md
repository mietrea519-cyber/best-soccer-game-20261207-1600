# Harbor Lights Cup

![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mietrea519-cyber/best-soccer-game-20261207-1600/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mietrea519-cyber/best-soccer-game-20261207-1600/reward.svg)

An original 2D soccer game built for the [Make the best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600) on make.fun.

**Harbor United vs Ember Rovers** — a complete match in your browser: kickoff,
two 45-minute halves (90 seconds each), goals, celebrations, half-time, full
time and a restart. No real clubs, no copied art or music — every pixel and
sound is original.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / Arrow keys** — move the ringed player (auto-switches to the player nearest the ball)
- **Space tap** — pass to the best-placed teammate
- **Hold Space, release** — shoot; the longer you hold, the harder and higher the shot rises
- **Click** — pass toward a spot, or shoot when you click inside the goal mouth
- **Shift** — sprint (drains stamina; a tired player runs and shoots slower)
- **Tab** — switch controlled player · **P** — pause · **R** — restart · **M** — mute

## What's in the game

- **Depth:** passing lanes, pressing, tackling, stamina management, a goalkeeper that tracks the ball and rushes loose balls, and AI teammates that hold shape and make runs.
- **Feel:** passes that travel, shots that rise over the keeper, posts that clang, a crowd that murmurs all match and erupts on a goal, confetti, and a synthesized whistle and crowd — all generated in code, no audio files.
- **Look:** a striped pitch with marked boxes, arcs and corner flags, two readable kits (sky-blue Harbor, ember-orange Rovers), a scoreboard with the clock and half, and a stamina bar under your player.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules, one job each (`config.js`, `input.js`, `world.js`, `ai.js`, `render.js`, `audio.js`, `shots.js`, `main.js`). No network requests, no external assets.
- `main.ts` — the Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — three real renders of the game (title, mid-match, full time).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
