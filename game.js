// The run: rooms, score, touch, keys and what gets drawn when.
// The rules live in logic.js, the look in art.js, block.js, scene.js and fx.js.
import { DIRS, dims, footprint, isWon, makeRoom, newGame, play, PRACTICE, RULES, scoreAfter, solve } from './logic.js';
import { FACES, faceIcon, floorPanel, panel, project, shade, symbol, unproject } from './art.js';
import { drawBlock, drawShadow } from './block.js';
import { THEMES, drawScene, paintScene } from './scene.js';
import * as fx from './fx.js';

const ROLL_MS = 190, CHEER_MS = 1800, SLIDE_MS = 650;
const SWIPE_PX = 22;
const LEVELS_PER_THEME = 4;
const SAVE_KEY = 'tumble-run-3', OLD_KEY = 'tumble-run-2';
const KEYS = {
  ArrowUp: 'n', ArrowRight: 'e', ArrowDown: 's', ArrowLeft: 'w',
  KeyW: 'n', KeyD: 'e', KeyS: 's', KeyA: 'w',
};

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- State ----

/** The run is all that needs saving: rooms are rebuilt from the seed and level. */
let run = { seed: 1, level: 1, score: 0, best: 0 }; // score is what you entered this room with
let game, past = [], hint = null, queued = null;
let roll = null;  // { from, dir, start } while the block tips
let cheer = null; // { start } after a win, until the next room slides in
let slide = null; // { start, picture } while the old room leaves
let scene = null, origin = { x: 0, y: 0 };

/** In the practice rooms a hand shows every roll. */
const guided = () => run.level <= PRACTICE.length;
const LESSONS = ['Swipe right to tip the block over, blue side down.', 'Now collect both. Land each side on its own colour.'];

const theme = () => THEMES[Math.floor((run.level - 1) / LEVELS_PER_THEME) % THEMES.length];
const newSeed = () => Math.floor(Math.random() * 1e6) + 1;

function save(what = run) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(what)); } catch { /* private window: the run just isn't kept */ }
}

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved) return saved;
    // Runs from before the practice rooms keep their score, but go through those rooms first.
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    return old && { ...old, level: 1 };
  } catch { return null; }
}

// ---- Moving through rooms ----

function openRoom() {
  game = newGame(makeRoom(run.seed, run.level), run.score);
  past = []; hint = roll = cheer = queued = null;
  layout();
  say(LESSONS[run.level - 1] ?? (run.level === PRACTICE.length + 1
    ? 'Your turn. Faint shapes show which side lands where.' : `${theme().name}, room ${run.level}`));
  if (guided()) hint = solve(game)[0];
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
  const score = scoreAfter(game), earned = score - run.score;
  run = { ...run, score, best: Math.max(run.best, score) };
  cheer = { start: performance.now() };
  const least = game.rolls <= game.room.par ? ', the fewest possible' : '';
  say(`Cleared in ${game.rolls} ${game.rolls === 1 ? 'roll' : 'rolls'}${least}. +${earned}`);
  // Save as if already in the next room, so closing the page now loses nothing.
  save({ ...run, level: run.level + 1 });
  const [x, y] = middleOf(game.block);
  fx.burst(x, y, FACES.map(f => f.color), { count: calm.matches ? 0 : 60, speed: 2.4, lift: 4, life: 1200 });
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
    if (pressed) fx.note(x, y - 34, `+${RULES.spotPays}`);
    fx.burst(x, y + 6, [theme().stone, theme().alt, '#ffffff'], { count: 9, speed: 1.3, life: 260 });
    if (pressed) fx.shake(1.5);
    if (pressed) fx.burst(x, y, [color, '#ffffff', shade(color, 0.4)], { count: 26, speed: 1.7, lift: 2.5, life: 620 });
  }
  if (isWon(game)) { queued = null; win(); return; }
  if (guided()) hint = solve(game)[0];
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
  game = newGame(game.room, run.score);
  past = []; roll = queued = hint = null;
  refresh();
}

function showHint() {
  if (cheer || roll) return;
  const path = solve(game);
  hint = path[0];
  say(`Follow the hand. ${path.length} to go.`);
}

// ---- Words around the board ----

const say = text => { $('say').textContent = text; };

function refresh() {
  $('score').textContent = (cheer ? run.score : game.score).toLocaleString();
  $('level').textContent = run.level;
  $('tray').replaceChildren(...game.room.marks.map((m, i) => {
    const got = !!(game.done >> i & 1);
    return Object.assign(new Image(), { src: faceIcon(m.face, got), alt: `${FACES[m.face].name}${got ? ', collected' : ''}` });
  }));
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
  // The turned room is a diamond on screen, so measure it from its corners.
  const { size } = game.room, corners = [[0, 0], [size, 0], [0, size], [size, size]].map(([x, y]) => project([x, y, 0]));
  const [left, right] = [0, 1].map(i => Math[i ? 'max' : 'min'](...corners.map(c => c[0]))), h = corners[3][1], w = right - left;
  const scale = Math.max(1, Math.floor(Math.min(box.width * dpr / (w + 14), box.height * dpr / (h + 74))));
  const W = Math.ceil(box.width * dpr / scale), H = Math.ceil(box.height * dpr / scale);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  canvas.style.width = `${W * scale / dpr}px`;
  canvas.style.height = `${H * scale / dpr}px`;
  origin = { x: Math.round((W - w) / 2 - left), y: Math.round((H - h) / 2 + 6) };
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
      panel(ctx, { ...spot, inset: 0.1 }, shade(theme().side, 0.1));
      symbol(ctx, spot, m.face, shade(theme().stone, 0.5));
      return;
    }
    const pulse = calm.matches ? 0.5 : Math.sin(now / 420 + i * 1.7) * 0.5 + 0.5;
    panel(ctx, { ...spot, inset: 0.02 }, '#22183c');
    panel(ctx, { ...spot, inset: 0.07 }, shade(color, 0.3 + pulse * 0.5));
    panel(ctx, { ...spot, inset: 0.15 }, color);
    symbol(ctx, spot, m.face, shade(color, -0.7));
  });
}

/**
 * Show where each roll would land, and which side would be underneath. These
 * stay faint so the tiles to collect stand out, unless the landing collects one.
 */
function drawGhosts(now) {
  for (const dir of guided() ? [hint].filter(Boolean) : DIRS) {
    const next = play(game, dir);
    if (!next) continue;
    const { faces, x, y } = next.block, { w, h } = dims(faces), { color } = FACES[faces.d];
    const match = next.done !== game.done, spot = floorPanel(x, y, w, h);
    if (match) {
      const t = 0.09 + (calm.matches ? 0 : 0.03 * Math.sin(now / 200));
      for (const side of [
        floorPanel(x, y, w, t), floorPanel(x, y + h - t, w, t),
        floorPanel(x, y, t, h), floorPanel(x + w - t, y, t, h),
      ]) panel(ctx, side, '#ffffff');
      continue;
    }
    // Keep off tiles with a waiting mark, so its colour stays true.
    const waiting = ([a, b]) => game.room.marks.some((m, i) => m.x === a && m.y === b && !(game.done >> i & 1));
    const tiles = footprint(next.block), clear = tiles.filter(tile => !waiting(tile));
    ctx.globalAlpha = 0.3;
    for (const tile of clear) panel(ctx, floorPanel(...tile), color);
    ctx.globalAlpha = 0.75;
    if (clear.length && dir !== 'n') symbol(ctx, clear.length === tiles.length ? spot : floorPanel(...clear[0]), faces.d, shade(color, -0.25));
    ctx.globalAlpha = 1;
  }
}

/** The block hides most of the landing behind it, so show that side on a small badge in front. */
function drawBadge() {
  const next = play(game, 'n');
  if (!next) return;
  const face = next.block.faces.d, { color, symbol: rows } = FACES[face], match = next.done !== game.done;
  const [x, y] = project([next.block.x + dims(next.block.faces).w / 2, next.block.y, 0]).map(Math.round);
  ctx.fillStyle = '#22183c';
  ctx.fillRect(x - 7, y - 2, 13, 13);
  ctx.fillStyle = match ? '#ffffff' : color;
  ctx.fillRect(x - 6, y - 1, 11, 11);
  ctx.fillStyle = shade(color, -0.7);
  rows.forEach((row, j) => [...row].forEach((cell, i) => { if (cell === '#') ctx.fillRect(x - 4 + i, y + 1 + j, 1, 1); }));
}

const HAND = [
  '...kk......', '..kwwk.....', '..kwwk.....', '..kwwk.....', '..kwwkkk...', '..kwwkwwkk.', '.kkwwkwwkwk', 'kwkwwwwwwwk',
  'kwwwwwwwwwk', '.kwwwwwwwwk', '.kwwwwwwwwk', '..kwwwwwwk.', '..kssssssk.', '...kkkkkk..',
];

/** A hand that swipes from the block to where it should roll, over and over. */
function drawHand(now) {
  const next = play(game, hint);
  if (!next) return;
  const t = calm.matches ? 0.6 : (now % 1500) / 1500, slide = Math.min(1, Math.max(0, (t - 0.15) / 0.5));
  const ease = slide * slide * (3 - 2 * slide), [ax, ay] = middleOf(game.block), [bx, by] = middleOf(next.block);
  const x = Math.round(ax + (bx - ax) * ease - origin.x - 4), y = Math.round(ay + (by - ay) * ease - origin.y - 8);
  const ink = { k: '#22183c', w: '#ffffff', s: '#d9cfee' };
  ctx.globalAlpha = Math.min(1, t / 0.1, (1 - t) / 0.2);
  HAND.forEach((row, j) => [...row].forEach((cell, i) => {
    if (ink[cell]) { ctx.fillStyle = ink[cell]; ctx.fillRect(x + i * 2, y + j * 2, 2, 2); }
  }));
  ctx.globalAlpha = 1;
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
    if (!cheer) drawGhosts(now);
    drawShadow(ctx, game.block);
    drawBlock(ctx, game.block);
    if (!cheer && !guided()) drawBadge();
    if (hint && !cheer) drawHand(now);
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
  const box = canvas.getBoundingClientRect(), scale = canvas.width / box.width;
  const [x, y] = unproject((clientX - box.left) * scale - origin.x, (clientY - box.top) * scale - origin.y).map(Math.floor);
  return DIRS.find(dir => {
    const next = play(game, dir);
    return next && footprint(next.block).some(([a, b]) => a === x && b === y);
  });
}

const SCREEN_WAY = { e: project([1, 0, 0]), s: project([0, 1, 0]), w: project([-1, 0, 0]), n: project([0, -1, 0]) };

/** The roll whose direction on screen is closest to this swipe. */
function swipeDir(dx, dy) {
  const match = ([x, y]) => (x * dx + y * dy) / Math.hypot(x, y);
  return DIRS.reduce((a, b) => (match(SCREEN_WAY[b]) > match(SCREEN_WAY[a]) ? b : a));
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
  move(swipeDir(dx, dy));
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
$('skip').onclick = () => { $('menu').close(); goTo({ level: run.level + 1 }); };
$('fresh').onclick = () => { $('menu').close(); goTo({ seed: newSeed(), level: 1, score: 0 }); };

// ---- Start ----

const saved = loadSaved();
run = saved?.seed && saved.level ? { ...run, ...saved } : { ...run, seed: newSeed() };
openRoom();
save();
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(draw);
