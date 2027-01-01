// Drawing, touch, keys and screens. The rules live in logic.js.
import { DIRS, dims, footprint, isWon, makeRoom, newGame, play } from './logic.js';
import { FACES, TILE, floorPanel, panel, project, shade, symbol } from './art.js';

const ROLL_MS = 170;
const SWIPE_PX = 22;
const KEYS = {
  ArrowUp: 'n', ArrowRight: 'e', ArrowDown: 's', ArrowLeft: 'w',
  KeyW: 'n', KeyD: 'e', KeyS: 's', KeyA: 'w',
};
const STONE = '#f3e3c3', STONE_ALT = '#e9d3ab', SIDE = '#b98f5f', WATER = '#168f93';

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- State ----

let game, past = [], queued = null;
let anim = null; // { from, dir, start } while the block is rolling

function load(seed) {
  game = newGame(makeRoom(seed));
  past = []; anim = queued = null;
  refresh();
}

function restart() {
  game = newGame(game.room);
  past = []; anim = queued = null;
  refresh();
}

function undo() {
  if (!past.length) return;
  game = past.pop();
  anim = queued = null;
  refresh();
}

function move(dir) {
  if (anim) { queued = dir; return; }
  if (isWon(game)) return;
  const next = play(game, dir);
  if (!next) return;
  past.push(game);
  anim = { from: game.block, dir, start: performance.now() };
  game = next;
  refresh();
}

// ---- Words around the board ----

function refresh() {
  const { room, rolls, block } = game;
  $('rolls').textContent = rolls;
  $('par').textContent = room.par;
  $('undo').disabled = !past.length;
  $('down').textContent = FACES[block.faces.d].name;
  const won = isWon(game);
  $('won').hidden = !won;
  $('hint').hidden = won;
  if (won) $('score').textContent = rolls === room.par ? 'The fewest rolls possible.' : `${rolls} rolls. It can be done in ${room.par}.`;
  requestDraw();
}

// ---- Drawing ----

const MARGIN = { x: 8, top: 36, bottom: 16 };

/** Size the canvas in whole screen pixels per art pixel, so it stays crisp. */
function resize() {
  const [w, h] = project([game.room.size, game.room.size, 0]);
  canvas.width = Math.ceil(w + MARGIN.x * 2);
  canvas.height = Math.ceil(h + MARGIN.top + MARGIN.bottom);
  const box = $('stage').getBoundingClientRect(), dpr = devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor(Math.min(box.width * dpr / canvas.width, box.height * dpr / canvas.height))) / dpr;
  canvas.style.width = `${canvas.width * scale}px`;
  canvas.style.height = `${canvas.height * scale}px`;
  requestDraw();
}

function drawFloor({ size, holes }) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < size && y < size && !holes.includes(y * size + x);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!solid(x, y)) continue;
    if (!solid(x, y + 1)) panel(ctx, { corner: [x, y + 1, 0], u: [1, 0, 0], v: [0, 0, -1], w: 1, h: 0.45 }, SIDE);
    panel(ctx, floorPanel(x, y), SIDE);
    panel(ctx, { ...floorPanel(x, y), inset: 0.025 }, (x + y) % 2 ? STONE : STONE_ALT);
  }
}

function drawMarks() {
  game.room.marks.forEach((m, i) => {
    const spot = floorPanel(m.x, m.y), done = game.done >> i & 1, { color } = FACES[m.face];
    panel(ctx, { ...spot, inset: 0.06 }, done ? shade(STONE_ALT, -0.12) : shade(color, -0.45));
    if (!done) panel(ctx, { ...spot, inset: 0.13 }, color);
    symbol(ctx, spot, m.face, done ? shade(STONE_ALT, -0.3) : shade(color, -0.65));
  });
}

/** Show where each roll would land, and which face would be underneath. */
function drawGhosts() {
  for (const dir of DIRS) {
    const next = play(game, dir);
    if (!next) continue;
    const { faces, x, y } = next.block, { w, h } = dims(faces), spot = floorPanel(x, y, w, h);
    const color = FACES[faces.d].color, match = next.done !== game.done;
    const edge = match ? '#ffffff' : color, t = match ? 0.14 : 0.08;
    for (const side of [
      floorPanel(x, y, w, t), floorPanel(x, y + h - t, w, t),
      floorPanel(x, y, t, h), floorPanel(x + w - t, y, t, h),
    ]) panel(ctx, side, edge);
    symbol(ctx, spot, faces.d, match ? '#ffffff' : shade(color, -0.25));
  }
}

/** The six sides of a block, each as a panel with the way it points. */
function sides({ x, y, faces }) {
  const { w, h, tall } = dims(faces);
  return [
    { id: faces.u, normal: [0, 0, 1], corner: [x, y, tall], u: [1, 0, 0], v: [0, 1, 0], w, h },
    { id: faces.d, normal: [0, 0, -1], corner: [x, y + h, 0], u: [1, 0, 0], v: [0, -1, 0], w, h },
    { id: faces.s, normal: [0, 1, 0], corner: [x, y + h, tall], u: [1, 0, 0], v: [0, 0, -1], w, h: tall },
    { id: faces.n, normal: [0, -1, 0], corner: [x + w, y, tall], u: [-1, 0, 0], v: [0, 0, -1], w, h: tall },
    { id: faces.e, normal: [1, 0, 0], corner: [x + w, y + h, tall], u: [0, -1, 0], v: [0, 0, -1], w: h, h: tall },
    { id: faces.w, normal: [-1, 0, 0], corner: [x, y, tall], u: [0, 1, 0], v: [0, 0, -1], w: h, h: tall },
  ];
}

/** Turn a direction by `angle` as the block tips towards `dir`. */
function tip([x, y, z], dir, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), sign = dir === 'e' || dir === 's' ? 1 : -1;
  return dir === 'e' || dir === 'w'
    ? [x * c + sign * z * s, y, -sign * x * s + z * c]
    : [x, y * c + sign * z * s, -sign * y * s + z * c];
}

function drawBlock(block, dir = 'e', angle = 0) {
  const { w, h } = dims(block.faces);
  // The edge the block tips over.
  const pivot = [block.x + (dir === 'e' ? w : 0), block.y + (dir === 's' ? h : 0), 0];
  const bend = p => tip(p.map((n, i) => n - pivot[i]), dir, angle).map((n, i) => n + pivot[i]);

  for (const side of sides(block)) {
    const [, ny, nz] = tip(side.normal, dir, angle);
    if (ny * 0.6 + nz * 0.8 <= 0.01) continue; // facing away from the camera
    const { color } = FACES[side.id], light = -0.3 * (1 - Math.max(0, nz));
    panel(ctx, side, shade(color, -0.6), bend);
    panel(ctx, { ...side, inset: 0.05 }, shade(color, 0.35 + light), bend);
    panel(ctx, { ...side, inset: 0.1 }, shade(color, light), bend);
    symbol(ctx, side, side.id, shade(color, -0.65), bend);
  }
}

let waiting = false;
function requestDraw() {
  if (!waiting) { waiting = true; requestAnimationFrame(draw); }
}

function draw(now) {
  waiting = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = WATER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(MARGIN.x, MARGIN.top);
  drawFloor(game.room);
  drawMarks();

  const t = anim ? Math.min(1, (now - anim.start) / (calm.matches ? 1 : ROLL_MS)) : 1;
  if (t < 1) {
    // Speed up as it falls, like something heavy.
    drawBlock(anim.from, anim.dir, Math.max(0, t) ** 1.7 * Math.PI / 2);
    return requestDraw();
  }
  if (!isWon(game)) drawGhosts();
  drawBlock(game.block);
  if (anim) {
    anim = null;
    const dir = queued;
    queued = null;
    if (dir) move(dir);
  }
}

// ---- Input ----

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (KEYS[e.code]) { e.preventDefault(); move(KEYS[e.code]); }
  else if (e.code === 'KeyZ') undo();
  else if (e.code === 'KeyR') restart();
});

/** The roll that lands on the tile at this point of the screen, if there is one. */
function rollAt({ clientX, clientY }) {
  const box = canvas.getBoundingClientRect(), scale = canvas.width / box.width, [, row] = project([0, 1, 0]);
  const x = Math.floor(((clientX - box.left) * scale - MARGIN.x) / TILE);
  const y = Math.floor(((clientY - box.top) * scale - MARGIN.top) / row);
  return DIRS.find(dir => {
    const next = play(game, dir);
    return next && footprint(next.block).some(([a, b]) => a === x && b === y);
  });
}

let touch = null;
const stage = $('stage');
stage.addEventListener('pointerdown', e => { touch = { x: e.clientX, y: e.clientY, swiped: false }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => {
  if (!touch) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX || touch.swiped) return;
  touch.swiped = true;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n'));
});
stage.addEventListener('pointerup', e => {
  const dir = touch && !touch.swiped && !anim && rollAt(e);
  touch = null;
  if (dir) move(dir);
});
stage.addEventListener('pointercancel', () => { touch = null; });

const nextRoom = () => load(game.room.seed + 1);
$('undo').onclick = undo;
$('restart').onclick = restart;
$('skip').onclick = $('next').onclick = nextRoom;

// ---- Start ----

// Keep the game going if the page reloads for a new version while it is open.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ game, past }));
const begin = saved => {
  if (saved?.game) { ({ game, past } = saved); refresh(); } else load(1);
  new ResizeObserver(resize).observe(stage);
  resize();
};
if (hot?.ready) hot.ready(begin); else begin(hot?.data);
