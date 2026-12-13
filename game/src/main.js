// Boot and the frame loop: scale the 1280x720 sheet to the window, feed
// keyboard and mouse steps into the world, tween the surveyor between
// rooms, and play the pencil sounds the rules call for. With ?shot= in
// the address the staged scene is frozen instead — that is how the
// screenshots are taken, of the real game, deterministically.

import { BEST_KEY, RUN, SHEET } from './config.js';
import { cellX, cellY } from './maze.js';
import { cellCentre, draw, formatClock, roomAt } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_COLLAPSE, EVENT_GATE, EVENT_KEY, EVENT_LOCKED, EVENT_STEP, EVENT_WIN,
  SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, World,
} from './world.js';
import {
  soundCollapse, soundGate, soundKey, soundLocked, soundLose, soundStep, soundWin,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const startSeed = Number.isFinite(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 999999);

const world = new World(startSeed);
if (shot) stageShot(shot, world);

let best = 0;
try {
  best = Number.parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0; // private browsing: the sheet simply keeps no memory
}

const view = { playerPx: cellCentre(world.player), hover: -1, best };
let anim = null; // { fromX, fromY, toX, toY, t } while stepping between rooms
const held = []; // direction keys currently down, most recent last

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

function announce() {
  status.textContent =
    `Surveyed ${Math.floor(world.coverage * 100)} percent, ` +
    `${world.keysHeld} of ${RUN.keysNeeded} brass keys, ` +
    `${formatClock(world.timeLeft)} left, ${world.steps} steps. ` +
    (world.gateOpen ? 'The stair gate is open.' : 'The stair gate is locked.');
}

function beginRun() {
  if (world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    announce();
  }
}

function freshSheet() {
  world.reset(1 + Math.floor(Math.random() * 999999));
  world.screen = SCREEN_PLAY;
  view.playerPx = cellCentre(world.player);
  anim = null;
  announce();
}

function playEvents(events) {
  if (events & EVENT_WIN) soundWin();
  else if (events & EVENT_COLLAPSE) soundCollapse();
  else if (events & EVENT_GATE) soundGate();
  else if (events & EVENT_KEY) soundKey();
  else if (events & EVENT_LOCKED) soundLocked();
  else if (events & EVENT_STEP) soundStep();
  if (events & EVENT_WIN) {
    const total = world.scoreParts().total;
    if (total > best) {
      best = total;
      view.best = best;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // No storage, no best sheet — the run itself is unaffected.
      }
    }
  }
  if (events) announce();
}

/** One rule step plus its tween; returns false while a tween is running. */
function step(dx, dy) {
  if (anim || world.screen !== SCREEN_PLAY) return false;
  const before = world.player;
  const events = world.tryStep(dx, dy);
  playEvents(events);
  if (world.player !== before) {
    const target = cellCentre(world.player);
    anim = { fromX: view.playerPx.x, fromY: view.playerPx.y, toX: target.x, toY: target.y, t: 0 };
  }
  return true;
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / SHEET.width, rect.height / SHEET.height);
  const ox = (rect.width - SHEET.width * scale) / 2;
  const oy = (rect.height - SHEET.height * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (shot) return;
  const p = toLogical(event);
  const room = roomAt(p.x, p.y);
  const adjacent = room >= 0 &&
    Math.abs(cellX(room) - cellX(world.player)) + Math.abs(cellY(room) - cellY(world.player)) === 1;
  view.hover = adjacent ? room : -1;
  canvas.style.cursor = world.screen === SCREEN_PLAY && !adjacent ? 'default' : 'pointer';
});

canvas.addEventListener('click', (event) => {
  if (shot) return;
  if (world.screen === SCREEN_TITLE) return beginRun();
  if (world.screen === SCREEN_WIN || world.screen === SCREEN_LOSE) return freshSheet();
  const p = toLogical(event);
  const room = roomAt(p.x, p.y);
  if (room < 0) return;
  const dx = cellX(room) - cellX(world.player);
  const dy = cellY(room) - cellY(world.player);
  if (Math.abs(dx) + Math.abs(dy) === 1) step(dx, dy);
});

window.addEventListener('keydown', (event) => {
  if (shot) return;
  if (event.code === 'KeyR') return freshSheet();
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    if (world.screen === SCREEN_TITLE) beginRun();
    else if (world.screen === SCREEN_WIN || world.screen === SCREEN_LOSE) freshSheet();
    return;
  }
  const dir = KEY_DIRS[event.code];
  if (!dir) return;
  event.preventDefault();
  beginRun();
  if (!held.includes(event.code)) held.push(event.code);
  step(dir[0], dir[1]);
});

window.addEventListener('keyup', (event) => {
  const i = held.indexOf(event.code);
  if (i >= 0) held.splice(i, 1);
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();
announce();

let last = performance.now();
let announcedSecond = -1;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    if (world.tick(dt)) {
      soundLose();
      announce();
    }
    // Keep walking while a direction is held, one room per tween.
    if (!anim && held.length > 0 && world.screen === SCREEN_PLAY) {
      const dir = KEY_DIRS[held[held.length - 1]];
      step(dir[0], dir[1]);
    }
    if (anim) {
      anim.t += (dt * 1000) / RUN.stepMs;
      const t = Math.min(1, anim.t);
      const ease = 1 - (1 - t) * (1 - t);
      view.playerPx = {
        x: anim.fromX + (anim.toX - anim.fromX) * ease,
        y: anim.fromY + (anim.toY - anim.fromY) * ease,
      };
      if (t >= 1) anim = null;
    }
    const second = Math.ceil(world.timeLeft);
    if (world.screen === SCREEN_PLAY && second !== announcedSecond) {
      announcedSecond = second;
      announce();
    }
  }
  const scale = Math.min(canvas.width / SHEET.width, canvas.height / SHEET.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04101F';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(
    scale, 0, 0, scale,
    (canvas.width - SHEET.width * scale) / 2,
    (canvas.height - SHEET.height * scale) / 2,
  );
  draw(ctx, world, view, shot ? 1.25 : nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
