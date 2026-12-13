// Drawing the sheet: a cyanotype blueprint that inks itself in as the
// surveyor walks. Unexplored rooms are a faint dot grid; surveyed rooms
// get bone-white walls four pixels thick so the maze reads at thumbnail
// size. Red pencil marks the surveyor and the stair out; amber is the clock.

import { FONT, FONT_MONO, FONT_SANS, GRID, INK, RUN, SHEET } from './config.js';
import { WALL_E, WALL_N, WALL_S, WALL_W, cellX, cellY, idx } from './maze.js';
import { SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './world.js';

const MAZE_W = GRID.cols * GRID.cell;
const MAZE_H = GRID.rows * GRID.cell;
const SIDE_X = GRID.x + MAZE_W + 28;
const SIDE_W = SHEET.width - SIDE_X - 40;

export function cellCentre(room) {
  return {
    x: GRID.x + cellX(room) * GRID.cell + GRID.cell / 2,
    y: GRID.y + cellY(room) * GRID.cell + GRID.cell / 2,
  };
}

/** Which room a logical point falls in, or -1 outside the maze. */
export function roomAt(px, py) {
  const x = Math.floor((px - GRID.x) / GRID.cell);
  const y = Math.floor((py - GRID.y) / GRID.cell);
  if (x < 0 || y < 0 || x >= GRID.cols || y >= GRID.rows) return -1;
  return idx(x, y);
}

function panel(ctx, x, y, w, h, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, { font = FONT_SANS, size = 16, colour = INK.bone, align = 'left', weight = 400, spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** A brass key, drawn the same in the maze and in the margin. */
function drawKey(ctx, x, y, scale, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-6, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  line(ctx, 0, 0, 15, 0, colour, 3.4);
  line(ctx, 10, 0, 10, 6, colour, 3.2);
  line(ctx, 15, 0, 15, 7, colour, 3.2);
  ctx.restore();
}

function drawSheet(ctx) {
  const grad = ctx.createRadialGradient(520, 330, 120, 640, 360, 900);
  grad.addColorStop(0, '#10315E');
  grad.addColorStop(0.55, INK.sheet);
  grad.addColorStop(1, INK.sheetDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  // Graph-paper ruling under everything.
  ctx.strokeStyle = 'rgba(232,241,242,0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = GRID.x; x < SHEET.width - 30; x += GRID.cell) {
    ctx.moveTo(x, 24);
    ctx.lineTo(x, SHEET.height - 24);
  }
  for (let y = 24; y < SHEET.height - 20; y += GRID.cell) {
    ctx.moveTo(24, y);
    ctx.lineTo(SHEET.width - 24, y);
  }
  ctx.stroke();
  // The sheet's double border, as a draughtsman would rule it.
  ctx.strokeStyle = INK.boneDim;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, SHEET.width - 36, SHEET.height - 36);
  ctx.strokeStyle = INK.boneFaint;
  ctx.lineWidth = 1;
  ctx.strokeRect(26, 26, SHEET.width - 52, SHEET.height - 52);
}

function drawHeader(ctx, world, now) {
  text(ctx, 'SURVEY OFFICE · SHEET A-1870 · A BUILDING THAT EXISTS ONLY ON PAPER', GRID.x, 48, {
    size: 13, colour: INK.boneDim, weight: 700, spacing: 2,
  });
  text(ctx, 'BLUEPRINT SURVEYOR', GRID.x, 82, { font: FONT, size: 40, weight: 700, spacing: 1 });
  // The clock, amber until the last twenty seconds turn it red-pencil.
  const urgent = world.screen === SCREEN_PLAY && world.timeLeft <= 20;
  const pulse = urgent && Math.floor(now * 2) % 2 === 0;
  text(ctx, 'TIME LEFT', SHEET.width - 48, 44, { size: 13, colour: INK.boneDim, align: 'right', weight: 700, spacing: 3 });
  text(ctx, formatClock(world.timeLeft), SHEET.width - 48, 80, {
    font: FONT_MONO, size: 44, weight: 700, align: 'right',
    colour: urgent ? (pulse ? '#FF5A5A' : INK.pencil) : INK.amber,
  });
}

function drawMaze(ctx, world, view, now) {
  const { maze } = world;
  panel(ctx, GRID.x - 6, GRID.y - 6, MAZE_W + 12, MAZE_H + 12, 'rgba(7,26,51,0.55)', INK.boneDim);

  // Floors: inked rooms get a wash; unvisited paper stays a dot grid.
  for (let room = 0; room < maze.walls.length; room += 1) {
    const x = GRID.x + cellX(room) * GRID.cell;
    const y = GRID.y + cellY(room) * GRID.cell;
    if (world.surveyed.has(room)) {
      ctx.fillStyle = world.visited.has(room) ? INK.floor : INK.floorSeen;
      ctx.fillRect(x, y, GRID.cell, GRID.cell);
    } else {
      ctx.fillStyle = INK.dot;
      for (let dy = 0; dy < 3; dy += 1) {
        for (let dx = 0; dx < 3; dx += 1) {
          ctx.beginPath();
          ctx.arc(x + 9 + dx * 9.5, y + 9 + dy * 9.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // The red-pencil trail of rooms actually walked.
  if (world.trail.length > 1) {
    ctx.beginPath();
    world.trail.forEach((room, i) => {
      const c = cellCentre(room);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.strokeStyle = 'rgba(230,57,70,0.38)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Walls of inked rooms: bone-white, four pixels, square and readable.
  ctx.strokeStyle = INK.bone;
  ctx.lineWidth = 4;
  ctx.lineCap = 'square';
  ctx.beginPath();
  for (const room of world.surveyed) {
    const x = GRID.x + cellX(room) * GRID.cell;
    const y = GRID.y + cellY(room) * GRID.cell;
    const w = maze.walls[room];
    if (w & WALL_N) { ctx.moveTo(x, y); ctx.lineTo(x + GRID.cell, y); }
    if (w & WALL_S) { ctx.moveTo(x, y + GRID.cell); ctx.lineTo(x + GRID.cell, y + GRID.cell); }
    if (w & WALL_W) { ctx.moveTo(x, y); ctx.lineTo(x, y + GRID.cell); }
    if (w & WALL_E) { ctx.moveTo(x + GRID.cell, y); ctx.lineTo(x + GRID.cell, y + GRID.cell); }
  }
  ctx.stroke();
  // The building's outer outline is known from the start.
  ctx.strokeStyle = INK.bone;
  ctx.lineWidth = 4;
  ctx.strokeRect(GRID.x, GRID.y, MAZE_W, MAZE_H);

  // Rotten floors: a cracked amber cross once inked, a hole once sprung.
  for (const room of maze.collapses) {
    if (!world.surveyed.has(room)) continue;
    const c = cellCentre(room);
    if (world.sprung.has(room)) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#04101F';
      ctx.fill();
      ctx.strokeStyle = INK.pencil;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      line(ctx, c.x - 8, c.y - 8, c.x + 8, c.y + 8, INK.pencil, 2.5);
      line(ctx, c.x + 8, c.y - 8, c.x - 8, c.y + 8, INK.pencil, 2.5);
    } else {
      ctx.strokeStyle = INK.amber;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c.x - 11, c.y - 6);
      ctx.lineTo(c.x - 3, c.y - 1);
      ctx.lineTo(c.x + 4, c.y - 7);
      ctx.lineTo(c.x + 11, c.y - 2);
      ctx.moveTo(c.x - 9, c.y + 8);
      ctx.lineTo(c.x - 1, c.y + 3);
      ctx.lineTo(c.x + 7, c.y + 9);
      ctx.stroke();
    }
  }

  // Brass keys glint in their dead ends once the room is inked.
  for (const room of maze.keys) {
    if (!world.surveyed.has(room) || world.keysTaken.has(room)) continue;
    const c = cellCentre(room);
    const glow = 0.16 + 0.08 * Math.sin(now * 4);
    ctx.beginPath();
    ctx.arc(c.x, c.y, 15, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(242,193,78,${glow})`;
    ctx.fill();
    drawKey(ctx, c.x, c.y, 0.95, INK.brass);
  }

  drawStair(ctx, world, now);
  drawEntrance(ctx, world);

  // A dashed amber frame on the room a click would step into.
  if (view.hover >= 0 && world.screen === SCREEN_PLAY) {
    const x = GRID.x + cellX(view.hover) * GRID.cell;
    const y = GRID.y + cellY(view.hover) * GRID.cell;
    ctx.strokeStyle = INK.amber;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x + 3, y + 3, GRID.cell - 6, GRID.cell - 6);
    ctx.setLineDash([]);
  }

  drawSurveyor(ctx, world, view, now);

  // Scale bar and north point, under the plan.
  const barY = GRID.y + MAZE_H + 18;
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 ? INK.boneFaint : INK.bone;
    ctx.fillRect(GRID.x + i * 37, barY - 3, 37, 6);
  }
  text(ctx, '0 ——— 50 FT', GRID.x + 5 * 37 + 12, barY, {
    font: FONT_MONO, size: 11.5, colour: INK.boneDim,
  });
  text(ctx, 'ENTRANCE ↙ · STAIR ↗ · INK THE SHEET AS YOU WALK', GRID.x + MAZE_W, barY, {
    size: 12, colour: INK.boneDim, align: 'right', weight: 700, spacing: 1,
  });
}

function drawStair(ctx, world, now) {
  const c = cellCentre(world.maze.exit);
  const x = c.x - GRID.cell / 2;
  const y = c.y - GRID.cell / 2;
  // Stair treads, always annotated in red pencil: the way out is worth finding.
  ctx.fillStyle = world.gateOpen ? 'rgba(123,216,143,0.30)' : 'rgba(193,18,31,0.30)';
  ctx.fillRect(x + 3, y + 3, GRID.cell - 6, GRID.cell - 6);
  for (let i = 0; i < 4; i += 1) {
    line(ctx, x + 6, y + 9 + i * 7, x + GRID.cell - 6 - i * 4, y + 9 + i * 7, INK.bone, 2.6);
  }
  if (!world.gateOpen) {
    // Gate bars across the stair room.
    for (let i = 0; i < 4; i += 1) {
      line(ctx, x + 7 + i * 8, y + 3, x + 7 + i * 8, y + GRID.cell - 3, INK.pencil, 3);
    }
  }
  ctx.beginPath();
  ctx.arc(c.x, c.y, 24 + Math.sin(now * 3) * 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = INK.pencil;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hand-lettered label, tilted like a pencil note in the margin of the plan.
  ctx.save();
  ctx.translate(c.x - 152, c.y + 4);
  ctx.rotate(-0.05);
  text(ctx, world.gateOpen ? 'STAIR — OPEN!' : 'STAIR — LOCKED', 0, 0, {
    font: FONT, size: 21, weight: 700, colour: world.gateOpen ? INK.good : '#FF6B6B', align: 'center',
  });
  ctx.restore();
  line(ctx, c.x - 52, c.y + 2, c.x - 27, c.y, INK.pencil, 3);
  line(ctx, c.x - 36, c.y - 6, c.x - 27, c.y, INK.pencil, 3);
  line(ctx, c.x - 36, c.y + 6, c.x - 27, c.y, INK.pencil, 3);
}

function drawEntrance(ctx, world) {
  const c = cellCentre(world.maze.start);
  ctx.save();
  ctx.translate(c.x + 74, c.y - 2);
  ctx.rotate(0.04);
  text(ctx, 'ENTRANCE', 0, 0, { font: FONT, size: 16, weight: 700, colour: INK.boneDim, align: 'center' });
  ctx.restore();
}

function drawSurveyor(ctx, world, view, now) {
  const { x, y } = view.playerPx;
  // Pencil ring marking the man himself.
  ctx.beginPath();
  ctx.arc(x, y, 16 + Math.sin(now * 5) * 1.2, 0, Math.PI * 2);
  ctx.strokeStyle = INK.pencil;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Coat, head and the surveyor's wide hat, all in red pencil and bone.
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 12);
  ctx.lineTo(x, y - 3);
  ctx.lineTo(x + 8, y + 12);
  ctx.closePath();
  ctx.fillStyle = INK.pencilDeep;
  ctx.fill();
  ctx.strokeStyle = '#FF8A8A';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 7, 5.6, 0, Math.PI * 2);
  ctx.fillStyle = INK.bone;
  ctx.fill();
  line(ctx, x - 9, y - 11, x + 9, y - 11, INK.amber, 3.4);
  line(ctx, x - 4.5, y - 11, x - 3.5, y - 15, INK.amber, 3);
  line(ctx, x + 4.5, y - 11, x + 3.5, y - 15, INK.amber, 3);
  // A tick showing which way he faces.
  line(ctx, x, y, x + world.facing.dx * 15, y + world.facing.dy * 15, INK.amber, 3);
}

function drawSidebar(ctx, world, view) {
  const x = SIDE_X;
  let y = GRID.y - 6;
  panel(ctx, x, y, SIDE_W, MAZE_H + 12, 'rgba(7,26,51,0.55)', INK.boneDim);
  const inner = x + 22;
  const innerW = SIDE_W - 44;
  y += 30;
  text(ctx, 'THE COMMISSION', inner, y, { size: 14, weight: 700, colour: INK.amber, spacing: 2 });
  y += 26;
  const brief = [
    'Ink at least 60% of the sheet, pocket the',
    '3 brass keys in the dead ends, then climb',
    'the red stair in two minutes. Rotten',
    'floors rub your ink out — mind the cracks.',
  ];
  for (const row of brief) {
    text(ctx, row, inner, y, { font: FONT, size: 16, colour: INK.bone });
    y += 21;
  }

  y += 10;
  const pct = Math.floor(world.coverage * 100);
  text(ctx, 'SHEET SURVEYED', inner, y, { size: 13, weight: 700, colour: INK.boneDim, spacing: 2 });
  text(ctx, `${pct}%`, inner + innerW, y, {
    font: FONT_MONO, size: 30, weight: 700, align: 'right',
    colour: world.coverage >= RUN.gateCoverage ? INK.good : INK.bone,
  });
  y += 24;
  panel(ctx, inner, y, innerW, 18, 'rgba(232,241,242,0.12)', INK.boneFaint);
  const fillW = Math.min(innerW, innerW * world.coverage);
  if (fillW > 2) {
    ctx.beginPath();
    ctx.roundRect(inner, y, fillW, 18, 6);
    ctx.fillStyle = world.coverage >= RUN.gateCoverage ? INK.good : INK.amber;
    ctx.fill();
  }
  const gateX = inner + innerW * RUN.gateCoverage;
  line(ctx, gateX, y - 5, gateX, y + 23, INK.pencil, 3);
  text(ctx, '60% GATE', gateX, y + 38, { size: 11.5, weight: 700, colour: '#FF8A8A', align: 'center', spacing: 1 });
  y += 62;

  // Keys in pocket and the state of the stair gate.
  text(ctx, 'BRASS KEYS', inner, y, { size: 13, weight: 700, colour: INK.boneDim, spacing: 2 });
  for (let i = 0; i < RUN.keysNeeded; i += 1) {
    drawKey(ctx, inner + 128 + i * 52, y, 1.05, i < world.keysHeld ? INK.brass : 'rgba(232,241,242,0.25)');
  }
  text(ctx, `${world.keysHeld}/${RUN.keysNeeded}`, inner + innerW, y, {
    font: FONT_MONO, size: 24, weight: 700, align: 'right', colour: INK.brass,
  });
  y += 36;
  panel(ctx, inner, y - 17, innerW, 36, world.gateOpen ? 'rgba(123,216,143,0.18)' : 'rgba(193,18,31,0.20)',
    world.gateOpen ? INK.good : INK.pencil);
  text(ctx, world.gateOpen ? 'STAIR GATE OPEN — GO!' : 'STAIR GATE LOCKED', inner + innerW / 2, y, {
    size: 17, weight: 800, align: 'center', colour: world.gateOpen ? INK.good : '#FF8A8A', spacing: 1,
  });
  y += 48;

  // The run, counted: steps, score, floors sprung, best sheet.
  const stats = [
    ['STEPS', String(world.steps)],
    ['SCORE', String(world.scoreParts().total)],
    ['FLOORS SPRUNG', String(world.collapsesHit)],
    ['BEST SHEET', view.best > 0 ? String(view.best) : '—'],
  ];
  stats.forEach(([label, value], i) => {
    const colX = inner + (i % 2) * (innerW / 2);
    const rowY = y + Math.floor(i / 2) * 46;
    text(ctx, label, colX, rowY, { size: 12, weight: 700, colour: INK.boneDim, spacing: 1.5 });
    text(ctx, value, colX, rowY + 23, { font: FONT_MONO, size: 25, weight: 700 });
  });
  y += 100;

  text(ctx, 'LEGEND', inner, y, { size: 13, weight: 700, colour: INK.amber, spacing: 2 });
  y += 26;
  const legend = [
    ['you, the surveyor', INK.pencil],
    ['brass key', INK.brass],
    ['rotten floor', INK.amber],
    ['stair out ↗', '#FF6B6B'],
  ];
  legend.forEach(([label, colour], i) => {
    const lx = inner + (i % 2) * (innerW / 2);
    const ly = y + Math.floor(i / 2) * 24;
    ctx.beginPath();
    ctx.arc(lx + 7, ly, 6, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    text(ctx, label, lx + 22, ly, { size: 15, colour: INK.bone });
  });
  y += 50;
  text(ctx, 'ARROWS / WASD or CLICK — walk & ink', inner, y, { font: FONT_MONO, size: 14, colour: INK.boneDim });
  y += 22;
  text(ctx, 'R — fresh sheet (new seed)', inner, y, { font: FONT_MONO, size: 14, colour: INK.boneDim });

  // The draughtsman's title block in the corner of the sheet.
  const blockY = GRID.y + MAZE_H - 20;
  line(ctx, inner, blockY - 14, inner + innerW, blockY - 14, INK.boneFaint, 1.5);
  text(ctx, `DRAWN BY THE SURVEYOR · SEED ${world.seed}`, inner, blockY + 6, {
    font: FONT_MONO, size: 12.5, colour: INK.boneDim,
  });
  text(ctx, 'SCALE 1:50', inner + innerW, blockY + 6, {
    font: FONT_MONO, size: 12.5, colour: INK.boneDim, align: 'right',
  });
}

function drawMessage(ctx, world) {
  if (!world.message || world.elapsed > world.messageUntil) return;
  const w = 620;
  const x = GRID.x + (MAZE_W - w) / 2;
  const y = GRID.y + MAZE_H - 58;
  panel(ctx, x, y, w, 42, 'rgba(7,26,51,0.92)', INK.amber);
  text(ctx, world.message, x + w / 2, y + 21, {
    size: 17, weight: 800, align: 'center', colour: INK.amber, spacing: 0.5,
  });
}

function stamp(ctx, words, cx, cy, colour, size = 54) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.13);
  ctx.font = `800 ${size}px ${FONT_SANS}`;
  const w = ctx.measureText(words).width + 56;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 5;
  ctx.strokeRect(-w / 2, -size * 0.78, w, size * 1.56);
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2 + 7, -size * 0.78 + 7, w - 14, size * 1.56 - 14);
  text(ctx, words, 0, 2, { size, weight: 800, colour, align: 'center', spacing: 2 });
  ctx.restore();
}

function drawTitle(ctx, world, now) {
  const w = 600;
  const h = 356;
  const x = GRID.x + (MAZE_W - w) / 2;
  const y = GRID.y + 78;
  panel(ctx, x, y, w, h, 'rgba(6,22,43,0.94)', INK.bone);
  const cx = x + w / 2;
  text(ctx, 'EST. 1870 · SURVEY OFFICE', cx, y + 38, { size: 13, weight: 700, colour: INK.amber, align: 'center', spacing: 3 });
  text(ctx, 'Blueprint Surveyor', cx, y + 82, { font: FONT, size: 46, weight: 700, align: 'center' });
  const story = [
    'The building exists only on this sheet. Walk it, and',
    'your pencil inks each room as you go — the map is',
    'the maze, and it fills in under your feet.',
  ];
  story.forEach((row, i) => {
    text(ctx, row, cx, y + 128 + i * 26, { font: FONT, size: 19, colour: INK.bone, align: 'center' });
  });
  const goals = [
    'INK 60% OF THE SHEET',
    'POCKET 3 KEYS',
    'STAIR IN 2:00',
  ];
  goals.forEach((goal, i) => {
    const gx = x + 70 + i * 168;
    ctx.beginPath();
    ctx.arc(gx + 62, y + 226, 7, 0, Math.PI * 2);
    ctx.fillStyle = [INK.amber, INK.brass, INK.pencil][i];
    ctx.fill();
    text(ctx, goal, gx + 62, y + 252, { size: 13.5, weight: 800, align: 'center', spacing: 0.5 });
  });
  text(ctx, 'ARROWS / WASD or CLICK a neighbouring room · R for a fresh sheet', cx, y + 292, {
    font: FONT_MONO, size: 14.5, colour: INK.boneDim, align: 'center',
  });
  const blink = Math.floor(now * 1.6) % 2 === 0;
  text(ctx, 'CLICK OR PRESS ENTER TO BEGIN THE SURVEY', cx, y + 326, {
    size: 18, weight: 800, align: 'center', colour: blink ? INK.amber : INK.bone, spacing: 1,
  });
  void world;
}

function drawEnd(ctx, world, view) {
  const won = world.screen === SCREEN_WIN;
  const cx = GRID.x + MAZE_W / 2;
  // Dim the finished sheet so the stamp lands on top of it.
  ctx.fillStyle = 'rgba(5,17,34,0.45)';
  ctx.fillRect(GRID.x, GRID.y, MAZE_W, MAZE_H);
  stamp(ctx, won ? 'SURVEY COMPLETE' : 'TIME EXPIRED', cx, GRID.y + 168, won ? '#FF6B6B' : INK.boneDim, won ? 56 : 52);

  const parts = world.scoreParts();
  const rows = won
    ? [
        [`Sheet surveyed ${Math.floor(world.coverage * 100)}%`, parts.survey],
        [`Brass keys ${world.keysHeld}/${RUN.keysNeeded}`, parts.keys],
        [`Time to spare ${formatClock(world.timeLeft)}`, parts.time],
        [`Rotten floors sprung ${world.collapsesHit}`, parts.care],
        ['Stair climbed — completion', parts.finish],
      ]
    : [
        [`Sheet surveyed ${Math.floor(world.coverage * 100)}%`, parts.survey],
        [`Brass keys ${world.keysHeld}/${RUN.keysNeeded}`, parts.keys],
        [`Rotten floors sprung ${world.collapsesHit}`, parts.care],
        [`Steps taken`, world.steps],
      ];
  const w = 480;
  const h = 66 + rows.length * 32 + 92;
  const x = cx - w / 2;
  const y = GRID.y + 236;
  panel(ctx, x, y, w, h, 'rgba(6,22,43,0.95)', INK.bone);
  text(ctx, won ? 'THE SHEET IS FILED. FINE WORK, SURVEYOR.' : 'THE INK RAN DRY. THE BUILDING KEEPS ITS SECRETS.', cx, y + 34, {
    font: FONT, size: 17.5, colour: INK.bone, align: 'center',
  });
  rows.forEach(([label, value], i) => {
    const ry = y + 68 + i * 32;
    text(ctx, label, x + 36, ry, { size: 17, colour: INK.bone });
    text(ctx, String(value), x + w - 36, ry, { font: FONT_MONO, size: 18, weight: 700, align: 'right', colour: INK.amber });
  });
  const totalY = y + 68 + rows.length * 32 + 6;
  line(ctx, x + 36, totalY - 16, x + w - 36, totalY - 16, INK.boneFaint, 1.5);
  text(ctx, 'TOTAL', x + 36, totalY + 8, { size: 18, weight: 800, spacing: 2 });
  text(ctx, String(parts.total), x + w - 36, totalY + 8, {
    font: FONT_MONO, size: 26, weight: 800, align: 'right', colour: INK.brass,
  });
  void view;
  text(ctx, 'PRESS R OR CLICK — A FRESH SHEET', cx, y + h - 26, {
    size: 17, weight: 800, align: 'center', colour: INK.amber, spacing: 1,
  });
}

/** Draw one frame. `view` carries the tweened player position and hover room. */
export function draw(ctx, world, view, now) {
  drawSheet(ctx);
  drawHeader(ctx, world, now);
  drawMaze(ctx, world, view, now);
  drawSidebar(ctx, world, view);
  if (world.screen === SCREEN_PLAY) drawMessage(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, now);
  if (world.screen === SCREEN_WIN || world.screen === SCREEN_LOSE) drawEnd(ctx, world, view);
}
