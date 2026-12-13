// The staged scenes behind ?shot=start|play|crisis|win&seed=1. Each one
// plays the real rules forward from a fresh sheet — walking doorways,
// pocketing keys, inking rooms — steered by a simple surveyor's autopilot
// (fetch the keys, then always head for the nearest uninked room, keeping
// off the rotten floors). The frame is what a real run looks like at that
// point, and the same seed always stages the same frame.

import { cellX, cellY, neighbours, pathTo } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './world.js';

/** Rooms the autopilot refuses to tread on: rotten floors, and the stair. */
function avoidSet(world, allowExit = false) {
  const avoid = new Set(world.maze.collapses.filter((room) => !world.sprung.has(room)));
  if (!allowExit) avoid.add(world.maze.exit);
  return avoid;
}

function stepToward(world, next) {
  const dx = cellX(next) - cellX(world.player);
  const dy = cellY(next) - cellY(world.player);
  return world.tryStep(dx, dy);
}

/** Walk the doorway path to `target`; falls back to treading anywhere if cut off. */
function goTo(world, target) {
  let path = pathTo(world.maze.walls, world.player, target, avoidSet(world, target === world.maze.exit));
  if (!path) path = pathTo(world.maze.walls, world.player, target, null);
  if (!path) return false;
  for (let i = 1; i < path.length; i += 1) stepToward(world, path[i]);
  return world.player === target;
}

/** Pocket the nearest remaining brass key; false when none is left. */
function fetchKey(world) {
  let best = null;
  let bestLen = Infinity;
  for (const key of world.maze.keys) {
    if (world.keysTaken.has(key)) continue;
    // Prefer a route that keeps off the rotten floors; if a key is cut off
    // behind one, the surveyor treads carefully and takes the fall.
    const path = pathTo(world.maze.walls, world.player, key, avoidSet(world))
      ?? pathTo(world.maze.walls, world.player, key, null);
    const len = path ? path.length : Infinity;
    if (len < bestLen) {
      bestLen = len;
      best = key;
    }
  }
  if (best === null) return false;
  goTo(world, best);
  return true;
}

function fetchAllKeys(world) {
  for (let guard = 0; guard < 12 && world.keysHeld < world.maze.keys.length; guard += 1) {
    if (!fetchKey(world)) break;
  }
}

/** Shortest doorway path to the nearest uninked room, by one breadth walk. */
function nearestUninkedPath(world) {
  const avoid = avoidSet(world);
  const prev = new Array(world.maze.walls.length).fill(-2);
  prev[world.player] = -1;
  const queue = [world.player];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur !== world.player && !world.surveyed.has(cur)
      && cur !== world.maze.exit && !world.maze.collapses.includes(cur)) {
      const path = [cur];
      let step = cur;
      while (prev[step] !== -1) {
        step = prev[step];
        path.push(step);
      }
      return path.reverse();
    }
    for (const n of neighbours(world.maze.walls, cur, avoid)) {
      if (prev[n] === -2) {
        prev[n] = cur;
        queue.push(n);
      }
    }
  }
  return null;
}

/** Keep inking the nearest uninked room until coverage reaches `target`. */
function exploreUntil(world, target, maxTrips = 400) {
  for (let trip = 0; trip < maxTrips && world.coverage < target; trip += 1) {
    const path = nearestUninkedPath(world);
    if (!path || path.length < 2) break;
    for (let i = 1; i < path.length && world.coverage < target; i += 1) {
      stepToward(world, path[i]);
    }
  }
}

function freeze(world, timeLeft, message) {
  world.timeLeft = timeLeft;
  world.message = message;
  world.messageUntil = Infinity;
}

/**
 * Set `world` (already reset to the shot's seed) to the named scene.
 * Unknown names stage the title sheet.
 */
export function stageShot(name, world) {
  world.screen = SCREEN_PLAY;
  if (name === 'play') {
    fetchKey(world);
    exploreUntil(world, 0.44);
    freeze(world, 73, 'THE SHEET IS TAKING SHAPE — KEEP INKING');
    return world;
  }
  if (name === 'crisis') {
    fetchAllKeys(world);
    exploreUntil(world, 0.53);
    // End beside the stair, close enough to see the bars, short of the gate.
    const beside = neighbours(world.maze.walls, world.maze.exit)
      .filter((room) => !world.maze.collapses.includes(room));
    if (beside.length > 0) goTo(world, beside[0]);
    if (world.coverage < 0.56) {
      exploreUntil(world, 0.586);
      if (beside.length > 0) goTo(world, beside[0]);
    }
    world.facing = {
      dx: cellX(world.maze.exit) - cellX(world.player),
      dy: cellY(world.maze.exit) - cellY(world.player),
    };
    freeze(world, 17, 'STAIR GATE LOCKED — SURVEY 60% OF THE SHEET FIRST');
    return world;
  }
  if (name === 'win') {
    fetchAllKeys(world);
    exploreUntil(world, 0.66);
    goTo(world, world.maze.exit);
    freeze(world, 38, '');
    return world;
  }
  // start: a first taste of ink on the sheet, then the title over it,
  // the surveyor back at the entrance ready to begin.
  exploreUntil(world, 0.1);
  goTo(world, world.maze.start);
  world.screen = SCREEN_TITLE;
  freeze(world, 120, '');
  return world;
}
