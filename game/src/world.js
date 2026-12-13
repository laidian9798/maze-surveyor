// One survey run: where the surveyor stands, which rooms are inked onto the
// sheet, keys in pocket, rotten floors sprung, the clock and the score.
// The rules live here, apart from drawing, so the staged screenshots and
// the Node self-check play exactly the game the browser plays.

import { GRID, RUN } from './config.js';
import { buildMaze, cellX, cellY, idx, inGrid, neighbours } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

export const EVENT_STEP = 1;
export const EVENT_KEY = 2;
export const EVENT_COLLAPSE = 4;
export const EVENT_GATE = 8; // the stair gate has just opened
export const EVENT_WIN = 16;
export const EVENT_LOCKED = 32; // bumped the locked stair gate

export class World {
  constructor(seed) {
    this.reset(seed);
  }

  reset(seed) {
    this.maze = buildMaze(seed);
    this.seed = seed;
    this.screen = SCREEN_TITLE;
    this.player = this.maze.start;
    this.facing = { dx: 1, dy: 0 };
    this.steps = 0;
    this.timeLeft = RUN.seconds;
    this.keysHeld = 0;
    this.keysTaken = new Set();
    this.sprung = new Set(); // rotten floors already collapsed
    this.collapsesHit = 0;
    this.surveyed = new Set(); // rooms inked on the sheet
    this.visited = new Set(); // rooms actually stood in (the pencil trail)
    this.trail = [this.player];
    this.message = '';
    this.messageUntil = 0;
    this.elapsed = 0;
    this.gateWasOpen = false;
    this.surveyAround(this.player);
    this.visited.add(this.player);
  }

  get totalRooms() {
    return GRID.cols * GRID.rows;
  }

  get coverage() {
    return this.surveyed.size / this.totalRooms;
  }

  get gateOpen() {
    return this.keysHeld >= RUN.keysNeeded && this.coverage >= RUN.gateCoverage;
  }

  /** Ink the room stood in and the rooms peered into through its walls. */
  surveyAround(room) {
    const x = cellX(room);
    const y = cellY(room);
    this.surveyed.add(room);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (inGrid(x + dx, y + dy)) this.surveyed.add(idx(x + dx, y + dy));
    }
  }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageUntil = this.elapsed + seconds;
  }

  /**
   * Try to step one room in direction (dx, dy). Returns an event bitmask.
   * The stair room refuses entry while its gate is locked; stepping onto a
   * rotten floor rubs out the ink in a small patch around it.
   */
  tryStep(dx, dy) {
    if (this.screen !== SCREEN_PLAY) return 0;
    this.facing = { dx, dy };
    const x = cellX(this.player) + dx;
    const y = cellY(this.player) + dy;
    if (!inGrid(x, y)) return 0;
    const target = idx(x, y);
    if (!neighbours(this.maze.walls, this.player).includes(target)) return 0;
    if (target === this.maze.exit && !this.gateOpen) {
      this.say(
        this.keysHeld < RUN.keysNeeded
          ? `STAIR GATE LOCKED — ${RUN.keysNeeded - this.keysHeld} brass key(s) still missing`
          : `STAIR GATE LOCKED — survey ${Math.round(RUN.gateCoverage * 100)}% of the sheet first`,
      );
      return EVENT_LOCKED;
    }

    let events = EVENT_STEP;
    this.player = target;
    this.steps += 1;
    this.visited.add(target);
    this.trail.push(target);
    if (this.trail.length > 900) this.trail.shift();
    this.surveyAround(target);

    if (this.maze.keys.includes(target) && !this.keysTaken.has(target)) {
      this.keysTaken.add(target);
      this.keysHeld += 1;
      events |= EVENT_KEY;
      this.say(`BRASS KEY ${this.keysHeld} OF ${RUN.keysNeeded} — pocketed`);
    }

    if (this.maze.collapses.includes(target) && !this.sprung.has(target)) {
      this.sprung.add(target);
      this.collapsesHit += 1;
      events |= EVENT_COLLAPSE;
      // The floor gives way and takes the ink with it: rub out a patch,
      // then re-ink only what the surveyor can see from the hole.
      const cx = cellX(target);
      const cy = cellY(target);
      for (let ry = cy - 2; ry <= cy + 2; ry += 1) {
        for (let rx = cx - 2; rx <= cx + 2; rx += 1) {
          if (Math.abs(rx - cx) + Math.abs(ry - cy) <= 2 && inGrid(rx, ry)) {
            this.surveyed.delete(idx(rx, ry));
          }
        }
      }
      this.surveyAround(target);
      this.say('ROTTEN FLOOR! The ink around you is rubbed out');
    }

    if (this.gateOpen && !this.gateWasOpen) {
      events |= EVENT_GATE;
      this.say('THE STAIR GATE IS OPEN — make for the red stair');
    }
    this.gateWasOpen = this.gateOpen;

    if (target === this.maze.exit && this.gateOpen) {
      this.screen = SCREEN_WIN;
      events |= EVENT_WIN;
    }
    return events;
  }

  /** Advance the run clock; returns true on the tick the ink runs dry. */
  tick(dt) {
    this.elapsed += dt;
    if (this.screen !== SCREEN_PLAY) return false;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.screen = SCREEN_LOSE;
      return true;
    }
    return false;
  }

  /** Score breakdown, shown live in the margin and stamped at the end. */
  scoreParts() {
    const survey = Math.round(this.coverage * 1000);
    const keys = this.keysHeld * 150;
    const time = this.screen === SCREEN_WIN ? Math.round(this.timeLeft) * 5 : 0;
    const care = -this.collapsesHit * 75;
    const finish = this.screen === SCREEN_WIN ? 500 : 0;
    return { survey, keys, time, care, finish, total: Math.max(0, survey + keys + time + care + finish) };
  }
}
