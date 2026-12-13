// Self-check for Blueprint Surveyor, run with plain Node:
//   node check.mjs
// It proves the maze rules the screenshots claim: every sheet is fully
// connected, the keys and the stair are reachable, the gate opens only at
// 60% ink with all keys, rotten floors rub ink out, coverage is counted
// honestly, and the four staged scenes land on their marks. Same seed,
// same sheet — twice over.

import { GRID, RUN } from './game/src/config.js';
import { buildMaze, distances, neighbours, pathTo } from './game/src/maze.js';
import { stageShot } from './game/src/shots.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, World } from './game/src/world.js';

let failures = 0;
function expect(cond, label) {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`);
  if (!cond) failures += 1;
}

for (const seed of [1, 2, 7, 42, 1870, 999999]) {
  const maze = buildMaze(seed);
  const dist = distances(maze.walls, maze.start);
  expect(dist.every((d) => d >= 0), `seed ${seed}: all ${GRID.cols * GRID.rows} rooms connected`);
  expect(maze.keys.length === RUN.keysNeeded, `seed ${seed}: ${RUN.keysNeeded} keys placed`);
  expect(maze.keys.every((k) => pathTo(maze.walls, maze.start, k, new Set([maze.exit]))), `seed ${seed}: every key reachable without the stair room`);
  expect(pathTo(maze.walls, maze.start, maze.exit) !== null, `seed ${seed}: stair reachable`);
  expect(maze.collapses.length === RUN.collapses, `seed ${seed}: ${RUN.collapses} rotten floors placed`);
  const reserved = new Set([maze.start, maze.exit, ...maze.keys]);
  expect(maze.collapses.every((c) => !reserved.has(c)), `seed ${seed}: rotten floors clear of start/stair/keys`);
  // Walls agree on both sides of every doorway.
  let symmetric = true;
  for (let room = 0; room < maze.walls.length; room += 1) {
    for (const n of neighbours(maze.walls, room)) {
      if (!neighbours(maze.walls, n).includes(room)) symmetric = false;
    }
  }
  expect(symmetric, `seed ${seed}: doorways symmetric`);
}

// Determinism: the same seed draws the identical sheet.
const a = buildMaze(1);
const b = buildMaze(1);
expect(JSON.stringify(a.walls) === JSON.stringify(b.walls)
  && JSON.stringify(a.keys) === JSON.stringify(b.keys)
  && JSON.stringify(a.collapses) === JSON.stringify(b.collapses),
'seed 1 twice: identical walls, keys and rotten floors');

// Coverage is surveyed rooms over all rooms, and walking inks more.
{
  const world = new World(1);
  world.screen = SCREEN_PLAY;
  const before = world.coverage;
  expect(Math.abs(before - world.surveyed.size / (GRID.cols * GRID.rows)) < 1e-12,
    'coverage = surveyed / total rooms');
  const next = neighbours(world.maze.walls, world.player)[0];
  const dx = (next % GRID.cols) - (world.player % GRID.cols);
  const dy = Math.floor(next / GRID.cols) - Math.floor(world.player / GRID.cols);
  world.tryStep(dx, dy);
  expect(world.steps === 1 && world.coverage >= before, 'one step counted, ink does not shrink');
}

// The gate: locked without keys, locked under 60%, open with both.
{
  const world = new World(1);
  world.screen = SCREEN_PLAY;
  expect(!world.gateOpen, 'gate locked at the entrance');
  world.keysHeld = RUN.keysNeeded;
  expect(!world.gateOpen, 'gate still locked with keys but little ink');
  for (let room = 0; room < Math.ceil(GRID.cols * GRID.rows * RUN.gateCoverage); room += 1) {
    world.surveyed.add(room);
  }
  expect(world.coverage >= RUN.gateCoverage && world.gateOpen, 'gate opens at 60% ink with all keys');
}

// A rotten floor rubs out the ink around it.
{
  const world = new World(1);
  world.screen = SCREEN_PLAY;
  const hole = world.maze.collapses[0];
  const path = pathTo(world.maze.walls, world.player, hole);
  // Ink a generous patch first so the rub-out has something to erase.
  for (let room = 0; room < world.maze.walls.length; room += 1) world.surveyed.add(room);
  for (let i = 1; i < path.length; i += 1) {
    const dx = (path[i] % GRID.cols) - (path[i - 1] % GRID.cols);
    const dy = Math.floor(path[i] / GRID.cols) - Math.floor(path[i - 1] / GRID.cols);
    world.tryStep(dx, dy);
  }
  expect(world.collapsesHit >= 1 && world.surveyed.size < GRID.cols * GRID.rows,
    `rotten floor sprung, coverage fell to ${(world.coverage * 100).toFixed(1)}%`);
}

// The four staged scenes land where the screenshots promise.
const scenes = [
  ['start', (w) => w.screen === SCREEN_TITLE && w.coverage < 0.2],
  ['play', (w) => w.screen === SCREEN_PLAY && w.coverage > 0.4 && w.coverage < 0.5 && w.keysHeld >= 1],
  ['crisis', (w) => w.screen === SCREEN_PLAY && w.coverage > 0.54 && w.coverage < RUN.gateCoverage
    && !w.gateOpen && w.timeLeft <= 20
    && Math.abs((w.player % GRID.cols) - (w.maze.exit % GRID.cols))
      + Math.abs(Math.floor(w.player / GRID.cols) - Math.floor(w.maze.exit / GRID.cols)) === 1],
  ['win', (w) => w.screen === SCREEN_WIN && w.keysHeld === RUN.keysNeeded && w.coverage >= RUN.gateCoverage],
];
for (const [name, check] of scenes) {
  const world = stageShot(name, new World(1));
  console.log(
    `scene ${name}: coverage ${(world.coverage * 100).toFixed(1)}%, keys ${world.keysHeld}/${RUN.keysNeeded}, ` +
    `steps ${world.steps}, clock ${world.timeLeft}s, score ${world.scoreParts().total}, screen ${world.screen}`,
  );
  expect(check(world), `scene ${name} on its mark`);
  const again = stageShot(name, new World(1));
  expect(again.player === world.player && again.surveyed.size === world.surveyed.size
    && again.steps === world.steps, `scene ${name} deterministic`);
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
