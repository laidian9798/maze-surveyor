# Blueprint Surveyor

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/laidian9798/maze-surveyor/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/laidian9798/maze-surveyor/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An entry for the make.fun bounty "Make the best maze game"
(`best-maze-game-20261212-1200`), from the repository
`laidian9798/maze-surveyor`.

## The game

The building exists only on paper. You are an 1870s surveyor with a red
pencil, walking a cyanotype sheet: every room you enter is inked onto the
blueprint in bone-white lines, so the map is the maze and it fills in
under your feet. Unexplored rooms are a faint dot grid; the stair out is
annotated in red pencil in the top-right corner from the first second —
worth finding, and worth reaching in time.

One run is two minutes, timed and counted on the sheet itself:

- **Ink at least 60% of the sheet** — the survey bar in the margin tracks
  coverage against the red 60% gate line.
- **Pocket 3 brass keys**, hidden in far dead ends.
- **Mind the rotten floors** — four cracked rooms that, stepped on, rub
  out the ink in a patch around you and send your coverage backwards.
- Then the **stair gate opens**: climb the red stair before the amber
  clock turns red and runs out.

Score is the sheet surveyed, keys pocketed, time to spare and the stair
climbed, less a penalty for every floor sprung. A finished sheet is
stamped **SURVEY COMPLETE** in red pencil, with the full breakdown.

Every sheet is generated from a seed (a recursive-backtracker maze with
walls knocked through for circuits), so `?seed=1` is the same building on
every visit and **R** deals a fresh one. Keys are always placed where
they can be reached without passing through the locked stair room.

## How to play

- **Arrow keys / WASD** — walk one room, inking as you go (hold to keep walking)
- **Click a neighbouring room** — step there
- **Enter / click** — begin the survey; **R** — a fresh sheet

Sounds are pencil scratches, brass keys and collapsing floors,
synthesised with WebAudio — no audio files, no network requests, system
fonts only.

## How to run

Requires Node.js 22 or later, standard library only:

```sh
node serve.ts        # then open http://localhost:8080
```

To hand the entry in (copies `game/` and `screenshots/` to the output and
writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`node check.mjs` runs the rule self-check: connectivity, key and stair
reachability on several seeds, the 60% gate, rotten-floor ink loss, and
the four staged screenshot scenes (`?shot=start|play|crisis|win&seed=1`)
landing on their marks, deterministically.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (`config`, `random`, `maze`, `world`, `render`, `audio`, `shots`, `main`)
- `screenshots/` — four real renders of the staged scenes, listed in `shots.json`
- `vendor/makefun-game.ts` — the kit library, copied unchanged
- `main.ts` — the hand-in program; `serve.ts` — a local static server

## License

MIT — see [LICENSE](LICENSE).
