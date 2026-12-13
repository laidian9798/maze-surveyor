// The building that exists only on paper: a seeded maze of rooms, generated
// with a recursive backtracker, then a few walls knocked through to make
// circuits. Pure data and graph walks — no canvas, no clock — so the same
// module runs in the browser and in the Node self-check.

import { GRID, RUN } from './config.js';
import { makeRandom, randInt, shuffle } from './random.js';

// Wall bits on each room.
export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S },
  { name: 'east', dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W },
  { name: 'south', dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N },
  { name: 'west', dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E },
];

export const idx = (x, y) => y * GRID.cols + x;
export const cellX = (i) => i % GRID.cols;
export const cellY = (i) => Math.floor(i / GRID.cols);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID.cols && y < GRID.rows;

/** Rooms reachable from `from` through open doorways (optionally avoiding a set). */
export function neighbours(walls, from, avoid = null) {
  const x = cellX(from);
  const y = cellY(from);
  const out = [];
  for (const dir of DIRS) {
    if (walls[from] & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inGrid(nx, ny)) continue;
    const n = idx(nx, ny);
    if (avoid && avoid.has(n)) continue;
    out.push(n);
  }
  return out;
}

/** Breadth-first distances from `from`; unreachable rooms stay -1. */
export function distances(walls, from, avoid = null) {
  const dist = new Array(GRID.cols * GRID.rows).fill(-1);
  dist[from] = 0;
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const n of neighbours(walls, cur, avoid)) {
      if (dist[n] === -1) {
        dist[n] = dist[cur] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Shortest doorway path from `from` to `to` (both included), or null. */
export function pathTo(walls, from, to, avoid = null) {
  if (from === to) return [from];
  const prev = new Array(GRID.cols * GRID.rows).fill(-2);
  prev[from] = -1;
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const n of neighbours(walls, cur, avoid)) {
      if (prev[n] !== -2) continue;
      prev[n] = cur;
      if (n === to) {
        const path = [to];
        let step = to;
        while (prev[step] !== -1) {
          step = prev[step];
          path.push(step);
        }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

function carve(walls, next) {
  const seen = new Array(GRID.cols * GRID.rows).fill(false);
  const stack = [idx(0, GRID.rows - 1)];
  seen[stack[0]] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const x = cellX(cur);
    const y = cellY(cur);
    const options = DIRS.filter((dir) => {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      return inGrid(nx, ny) && !seen[idx(nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[randInt(next, options.length)];
    const n = idx(x + dir.dx, y + dir.dy);
    walls[cur] &= ~dir.wall;
    walls[n] &= ~dir.opposite;
    seen[n] = true;
    stack.push(n);
  }
}

function knockLoops(walls, next, count) {
  let knocked = 0;
  let guard = 0;
  while (knocked < count && guard < 400) {
    guard += 1;
    const x = 1 + randInt(next, GRID.cols - 2);
    const y = 1 + randInt(next, GRID.rows - 2);
    const cur = idx(x, y);
    const dir = DIRS[randInt(next, DIRS.length)];
    if (!(walls[cur] & dir.wall)) continue;
    const n = idx(x + dir.dx, y + dir.dy);
    walls[cur] &= ~dir.wall;
    walls[n] &= ~dir.opposite;
    knocked += 1;
  }
}

/**
 * Build one sheet from a seed: walls, the surveyor's start (bottom-left),
 * the stair out (top-right), three brass keys in far dead ends, and the
 * rotten floors. Everything is placed by walking distance from the start,
 * so every key and the stair are reachable by construction.
 */
export function buildMaze(seed) {
  const next = makeRandom(seed);
  const walls = new Array(GRID.cols * GRID.rows).fill(WALL_N | WALL_E | WALL_S | WALL_W);
  carve(walls, next);
  knockLoops(walls, next, RUN.loops);

  const start = idx(0, GRID.rows - 1);
  const exit = idx(GRID.cols - 1, 0);
  const dist = distances(walls, start);
  // Keys must be reachable without treading through the stair room: its
  // gate is locked until every key is in pocket, so a key behind it
  // would make the sheet impossible.
  const distNoStair = distances(walls, start, new Set([exit]));

  // Dead ends (one doorway), far from the start, spread apart: key rooms.
  const deadEnds = [];
  for (let i = 0; i < walls.length; i += 1) {
    if (i === start || i === exit || distNoStair[i] < 0) continue;
    if (neighbours(walls, i).length === 1) deadEnds.push(i);
  }
  deadEnds.sort((a, b) => dist[b] - dist[a]);
  const keys = [];
  for (const room of deadEnds) {
    if (keys.length >= RUN.keysNeeded) break;
    const spread = keys.every(
      (k) => Math.abs(cellX(k) - cellX(room)) + Math.abs(cellY(k) - cellY(room)) >= 7,
    );
    if (spread) keys.push(room);
  }
  // A cramped sheet may not offer three spread dead ends; top up with the
  // farthest rooms of any shape so the run is always completable.
  if (keys.length < RUN.keysNeeded) {
    const far = walls
      .map((_, i) => i)
      .filter((i) => i !== start && i !== exit && distNoStair[i] >= 0 && !keys.includes(i))
      .sort((a, b) => dist[b] - dist[a]);
    for (const room of far) {
      if (keys.length >= RUN.keysNeeded) break;
      keys.push(room);
    }
  }

  // Rotten floors: mid-maze rooms, not on the start, stair or a key.
  const reserved = new Set([start, exit, ...keys]);
  const candidates = shuffle(
    next,
    walls
      .map((_, i) => i)
      .filter((i) => !reserved.has(i) && dist[i] >= 8 && neighbours(walls, i).length >= 2),
  );
  const collapses = [];
  for (const room of candidates) {
    if (collapses.length >= RUN.collapses) break;
    const spread = collapses.every(
      (c) => Math.abs(cellX(c) - cellX(room)) + Math.abs(cellY(c) - cellY(room)) >= 5,
    );
    if (spread) collapses.push(room);
  }

  return { seed, walls, start, exit, keys, collapses, distFromStart: dist };
}
