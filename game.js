// The run: rooms, score, touch, keys and what gets drawn when.
// The rules live in logic.js, the look in art.js, block.js, scene.js and fx.js.
import { DIRS, dims, footprint, isWon, makeRoom, newGame, play, scoreRoom, solve } from './logic.js';
import { FACES, TILE, floorPanel, panel, project, shade, symbol } from './art.js';
import { drawBlock, drawShadow } from './block.js';
import { THEMES, drawScene, paintScene } from './scene.js';
import * as fx from './fx.js';

const ROLL_MS = 160, CHEER_MS = 1300, SLIDE_MS = 480;
const SWIPE_PX = 22;
const LEVELS_PER_THEME = 4;
const SAVE_KEY = 'tumble-run-1';
const KEYS = {
  ArrowUp: 'n', ArrowRight: 'e', ArrowDown: 's', ArrowLeft: 'w',
  KeyW: 'n', KeyD: 'e', KeyS: 's', KeyA: 'w',
};

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- State ----

/** The run is all that needs saving: rooms are rebuilt from the seed and level. */
let run = { seed: 1, level: 1, score: 0, streak: 0, best: 0 };
let game, past = [], hinted = false, hint = null, queued = null;
let roll = null;  // { from, dir, start } while the block tips
let cheer = null; // { start } after a win, until the next room slides in
let slide = null; // { start, picture } while the old room leaves
let scene = null, origin = { x: 0, y: 0 };

const theme = () => THEMES[Math.floor((run.level - 1) / LEVELS_PER_THEME) % THEMES.length];
const newSeed = () => Math.floor(Math.random() * 1e6) + 1;

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch { /* private window: the run just isn't kept */ }
}

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}

// ---- Moving through rooms ----

function openRoom() {
  game = newGame(makeRoom(run.seed, run.level));
  past = []; hinted = false; hint = roll = cheer = queued = null;
  layout();
  say(run.level === 1 ? 'Swipe to roll. Land the matching face on the mark.' : `${theme().name}, room ${run.level}`);
  refresh();
}

/** Leave this room, sliding the next one in over it. */
function goTo(changes) {
  if (!calm.matches && canvas.width) {
    const picture = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
    picture.getContext('2d').drawImage(canvas, 0, 0);
    slide = { start: performance.now(), picture };
  }
  fx.clear();
  run = { ...run, ...changes };
  save();
  openRoom();
}

function win() {
  const result = scoreRoom(game, { streak: run.streak, hinted });
  const score = run.score + result.points;
  run = { ...run, score, streak: result.streak, best: Math.max(run.best, score) };
  cheer = { start: performance.now() };
  say(result.perfect
    ? `Perfect! +${result.points}${result.streak > 1 ? `, ${result.streak} in a row` : ''}`
    : `+${result.points}. Best was ${game.room.par} rolls, you took ${game.rolls}.`);
  // Save as if already in the next room, so closing the page now loses nothing.
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...run, level: run.level + 1 })); } catch { /* not kept */ }
  const [x, y] = middleOf(game.block);
  fx.burst(x, y, FACES.map(f => f.color), { count: calm.matches ? 0 : 70, speed: 2.6, lift: 4, life: 1100 });
  refresh();
}

const nextRoom = () => goTo({ level: run.level + 1 });

function move(dir) {
  if (cheer) { nextRoom(); return; }
  if (roll) { queued = dir; return; }
  const next = play(game, dir);
  if (!next) { fx.shake(calm.matches ? 0 : 1.2); return; }
  past.push(game);
  roll = { from: game.block, dir, start: performance.now() };
  hint = null;
  game = next;
  refresh();
}

function land() {
  const before = past.at(-1), { color } = FACES[game.block.faces.d];
  const [x, y] = middleOf(game.block), pressed = before && game.done !== before.done;
  roll = null;
  if (!calm.matches) {
    fx.burst(x, y + 6, [theme().stone, theme().alt, '#ffffff'], { count: 9, speed: 1.3, life: 260 });
    fx.shake(pressed ? 2.6 : 1);
    if (pressed) fx.burst(x, y, [color, '#ffffff', shade(color, 0.4)], { count: 26, speed: 1.7, lift: 2.5, life: 620 });
  }
  if (isWon(game)) { queued = null; win(); return; }
  const dir = queued;
  queued = null;
  if (dir) move(dir);
}

function undo() {
  if (!past.length || cheer) return;
  game = past.pop();
  roll = queued = hint = null;
  refresh();
}

function restart() {
  if (cheer) return;
  game = newGame(game.room);
  past = []; roll = queued = hint = null;
  refresh();
}

function showHint() {
  if (cheer || roll) return;
  const path = solve(game);
  hinted = true;
  hint = path[0];
  say(`Follow the arrow. ${path.length} to go.`);
}

// ---- Words around the board ----

const say = text => { $('say').textContent = text; };

function refresh() {
  $('score').textContent = run.score.toLocaleString();
  $('level').textContent = run.level;
  $('streak').textContent = run.streak;
  $('rolls').textContent = game.rolls;
  $('par').textContent = game.room.par;
  $('undo').disabled = !past.length || !!cheer;
  $('restart').disabled = !past.length || !!cheer;
  $('hint').disabled = !!cheer;
}

// ---- Drawing ----

const middleOf = block => {
  const { w, h } = dims(block.faces), [x, y] = project([block.x + w / 2, block.y + h / 2, 0]);
  return [origin.x + x, origin.y + y];
};

/** Fit the room to the stage in whole screen pixels per art pixel, then paint it. */
function layout() {
  const box = stage.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!box.width || !box.height) return;
  const [w, h] = project([game.room.size, game.room.size, 0]);
  const scale = Math.max(1, Math.floor(Math.min(box.width * dpr / (w + 8), box.height * dpr / (h + 60))));
  const W = Math.ceil(box.width * dpr / scale), H = Math.ceil(box.height * dpr / scale);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  canvas.style.width = `${W * scale / dpr}px`;
  canvas.style.height = `${H * scale / dpr}px`;
  origin = { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2 + 9) };
  scene = paintScene(W, H, origin, game.room, theme(), run.seed * 50 + run.level);
  document.documentElement.style.setProperty('--water', theme().water);
  document.documentElement.style.setProperty('--deep', theme().deep);
}

function drawMarks(now) {
  game.room.marks.forEach((m, i) => {
    const spot = floorPanel(m.x, m.y), { color } = FACES[m.face], done = game.done >> i & 1;
    // A mark counts when the block lands, not while it is still tipping.
    const lit = done && !(roll && !(past.at(-1)?.done >> i & 1));
    if (lit) {
      panel(ctx, { ...spot, inset: 0.07 }, shade(theme().side, -0.2));
      panel(ctx, { ...spot, inset: 0.13 }, shade(color, 0.6));
      symbol(ctx, spot, m.face, '#ffffff');
      return;
    }
    const pulse = calm.matches ? 0 : Math.sin(now / 420 + i * 1.7) * 0.5 + 0.5;
    panel(ctx, { ...spot, inset: 0.05 }, '#22183c');
    panel(ctx, { ...spot, inset: 0.09 }, shade(color, 0.25 + pulse * 0.4));
    panel(ctx, { ...spot, inset: 0.17 }, color);
    symbol(ctx, spot, m.face, shade(color, -0.7));
  });
}

/** Show where each roll would land, and which face would be underneath. */
function drawGhosts() {
  for (const dir of DIRS) {
    const next = play(game, dir);
    if (!next) continue;
    const { faces, x, y } = next.block, { w, h } = dims(faces);
    const color = FACES[faces.d].color, match = next.done !== game.done, t = match ? 0.13 : 0.08;
    for (const [grow, edge] of [[0.04, '#22183c'], [0, match ? '#ffffff' : color]]) {
      const wide = t + grow;
      for (const side of [
        floorPanel(x, y, w, wide), floorPanel(x, y + h - wide, w, wide),
        floorPanel(x, y, wide, h), floorPanel(x + w - wide, y, wide, h),
      ]) panel(ctx, side, edge);
    }
    if (dir === 'n') continue; // the block hides this one, so it gets a badge
    // Put the symbol on a tile without a waiting mark, so the two never overlap.
    const waiting = ([a, b]) => game.room.marks.some((m, i) => m.x === a && m.y === b && !(game.done >> i & 1));
    const tiles = footprint(next.block), clear = tiles.filter(tile => !waiting(tile));
    if (!clear.length) continue;
    const spot = clear.length === tiles.length ? floorPanel(x, y, w, h) : floorPanel(...clear[0]);
    const [sx, sy] = spot.corner;
    symbol(ctx, { ...spot, corner: [sx + 0.04, sy + 0.05, 0] }, faces.d, '#22183c');
    symbol(ctx, spot, faces.d, match ? '#ffffff' : color);
  }
}

/** The block hides most of the landing behind it, so show that face on a small badge in front. */
function drawBadge() {
  const next = play(game, 'n');
  if (!next) return;
  const face = next.block.faces.d, { color, symbol: rows } = FACES[face], match = next.done !== game.done;
  const [x, y] = project([next.block.x, next.block.y, 0]).map(Math.round);
  ctx.fillStyle = '#22183c';
  ctx.fillRect(x + 1, y, 13, 13);
  ctx.fillStyle = match ? '#ffffff' : color;
  ctx.fillRect(x + 2, y + 1, 11, 11);
  ctx.fillStyle = shade(color, -0.7);
  rows.forEach((row, j) => [...row].forEach((cell, i) => { if (cell === '#') ctx.fillRect(x + 4 + i, y + 3 + j, 1, 1); }));
}

/** A bouncing arrow over the landing the solver suggests. */
function drawHint(now) {
  const next = play(game, hint);
  if (!next) return;
  const [mx, my] = middleOf(next.block), x = Math.round(mx - origin.x), y = Math.round(my - origin.y - 24 + Math.sin(now / 130) * 2);
  for (const [grow, color] of [[1, '#22183c'], [0, '#ffffff']]) {
    ctx.fillStyle = color;
    ctx.fillRect(x - 2 - grow, y - 8 - grow, 5 + grow * 2, 8 + grow);
    for (let i = 0; i <= 5 + grow; i++) ctx.fillRect(x - 5 - grow + i, y + i, 11 + grow * 2 - i * 2, 1);
  }
}

let last = 0;
function draw(now) {
  requestAnimationFrame(draw);
  if (!scene) return;
  const ms = Math.min(50, now - last);
  last = now;

  const t = roll ? Math.max(0, Math.min(1, (now - roll.start) / (calm.matches ? 1 : ROLL_MS))) : 1;
  if (roll && t === 1) land();
  if (cheer && now - cheer.start > CHEER_MS) nextRoom();

  const [jx, jy] = fx.tick(ms);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const gone = slide ? Math.min(1, Math.max(0, (now - slide.start) / SLIDE_MS)) : 1;
  const shift = Math.round(canvas.width * (1 - gone) ** 3);
  ctx.translate(shift, 0);
  drawScene(ctx, scene, calm.matches ? 0 : now);
  ctx.translate(origin.x + jx, origin.y + jy);
  drawMarks(now);
  if (roll) {
    // Speed up as it falls, like something heavy.
    drawShadow(ctx, t < 0.5 ? roll.from : game.block);
    drawBlock(ctx, roll.from, roll.dir, t ** 1.7 * Math.PI / 2);
  } else {
    if (!cheer) drawGhosts();
    drawShadow(ctx, game.block);
    drawBlock(ctx, game.block);
    if (!cheer) drawBadge();
    if (hint) drawHint(now);
  }
  ctx.setTransform(1, 0, 0, 1, shift, 0);
  fx.draw(ctx);

  if (slide) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(slide.picture, shift - canvas.width, 0);
    if (gone === 1) slide = null;
  }
}

// ---- Input ----

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('menu').open) return;
  if (KEYS[e.code]) { e.preventDefault(); if (!(e.repeat && cheer)) move(KEYS[e.code]); }
  else if (e.code === 'KeyZ') undo();
  else if (e.code === 'KeyR') restart();
  else if (e.code === 'KeyH') showHint();
});

/** The roll that lands on the tile at this point of the screen, if there is one. */
function rollAt({ clientX, clientY }) {
  const box = canvas.getBoundingClientRect(), scale = canvas.width / box.width, [, row] = project([0, 1, 0]);
  const x = Math.floor(((clientX - box.left) * scale - origin.x) / TILE);
  const y = Math.floor(((clientY - box.top) * scale - origin.y) / row);
  return DIRS.find(dir => {
    const next = play(game, dir);
    return next && footprint(next.block).some(([a, b]) => a === x && b === y);
  });
}

let touch = null;
stage.addEventListener('pointerdown', e => {
  touch = { x: e.clientX, y: e.clientY, swiped: false };
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  if (!touch || touch.swiped) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
  touch.swiped = true;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n'));
});
stage.addEventListener('pointerup', e => {
  const tapped = touch && !touch.swiped;
  touch = null;
  if (!tapped) return;
  if (cheer) { nextRoom(); return; }
  const dir = !roll && rollAt(e);
  if (dir) move(dir);
});
stage.addEventListener('pointercancel', () => { touch = null; });

$('undo').onclick = undo;
$('restart').onclick = restart;
$('hint').onclick = showHint;
$('open').onclick = () => { $('best').textContent = run.best.toLocaleString(); $('menu').showModal(); };
$('close').onclick = () => $('menu').close();
$('skip').onclick = () => { $('menu').close(); goTo({ level: run.level + 1, streak: cheer ? run.streak : 0 }); };
$('fresh').onclick = () => { $('menu').close(); goTo({ seed: newSeed(), level: 1, score: 0, streak: 0 }); };

// ---- Start ----

const saved = loadSaved();
run = saved?.seed && saved.level ? { ...run, ...saved } : { ...run, seed: newSeed() };
openRoom();
save();
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(draw);
