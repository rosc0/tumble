// Everything that stands still behind the game: water, rocks, and the stone room.
// It is painted once per room onto its own canvas. Only the glints move.
import { TILE, fillPoly, panel, project, shade, sunlight } from './art.js';
import { seededRandom } from './logic.js';

/** Places the run travels through, a few rooms each. */
export const THEMES = [
  { name: 'Lagoon', water: '#168f93', deep: '#0f757e', shoal: '#35b3a9', foam: '#c9fff0', stone: '#f3e3c3', alt: '#e9d3ab', side: '#b98f5f', rock: '#7d6b78', plant: '#4fa647', bloom: '#ff8fa3' },
  { name: 'Coral reef', water: '#d9586a', deep: '#bf4560', shoal: '#ee7f78', foam: '#ffe1c7', stone: '#ffe9d6', alt: '#f8d3c0', side: '#a85d72', rock: '#7b3f66', plant: '#e88b2d', bloom: '#fff2a8' },
  { name: 'Mangrove', water: '#3c7a4b', deep: '#2f663f', shoal: '#5c9a58', foam: '#e2f7b5', stone: '#dcd9b8', alt: '#cbc99f', side: '#7f7a52', rock: '#4b4a3c', plant: '#8ccf45', bloom: '#ffcf4a' },
  { name: 'Moonlit deep', water: '#2b3a86', deep: '#222e70', shoal: '#4258ae', foam: '#c5d6ff', stone: '#cfd3ee', alt: '#b9bee3', side: '#6a6aa8', rock: '#413c72', plant: '#43c7b4', bloom: '#f5a6ff' },
];

const CLIFF = 0.95; // how far the stone drops to the water, in tiles
const SOUTH = [0, 1, 0], EAST = [1, 0, 0], DOWN = [0, 0, -1];
const DOT = 1 / 24; // the grain of stone details, in tiles

/** A rough ellipse made of pixel rows. */
function blob(c, x, y, w, h, color) {
  c.fillStyle = color;
  for (let row = -h; row <= h; row++) {
    const half = Math.round(w * Math.sqrt(1 - (row / (h + 0.5)) ** 2));
    c.fillRect(Math.round(x - half), Math.round(y + row), half * 2, 1);
  }
}

function paintWater(c, W, H, origin, room, theme, random) {
  c.fillStyle = theme.water;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 2600; i++) blob(c, random() * W, random() * H, 12 + random() * 26, 3 + random() * 7, theme.deep);
  // Pale shallows that follow the outline of the room.
  const solid = (x, y) => x >= 0 && y >= 0 && x < room.size && y < room.size && !room.holes.includes(y * room.size + x);
  for (let y = 0; y < room.size; y++) for (let x = 0; x < room.size; x++) {
    if (!solid(x, y)) continue;
    const [px, py] = project([x + 0.5, y + 0.5, -CLIFF]);
    blob(c, origin.x + px, origin.y + py, Math.round(TILE * 0.98), Math.round(TILE * 0.72), theme.shoal);
  }
}

function paintRocks(c, W, H, origin, room, theme, random) {
  const mid = project([room.size / 2, room.size / 2, -CLIFF / 2]), reach = room.size * TILE;
  for (let i = 0; i < W * H / 1500; i++) {
    const x = Math.round(random() * W), y = Math.round(random() * H), size = 3 + Math.floor(random() * 7), plant = random();
    // Stay clear of the room.
    if (Math.abs(x - origin.x - mid[0]) / (reach * 0.95) + Math.abs(y - origin.y - mid[1]) / (reach * 0.8) < 1) continue;
    blob(c, x, y + 2, size + 4, 2, theme.shoal);
    blob(c, x, y, size, Math.ceil(size / 2), shade(theme.rock, -0.3));
    blob(c, x, y - 2, size, Math.ceil(size / 2), theme.rock);
    blob(c, x - 1, y - 2 - Math.ceil(size / 4), Math.ceil(size / 2), 1, shade(theme.rock, 0.3));
    if (plant < 0.5) {
      for (let blade = -2; blade <= 2; blade++) {
        const tall = 7 - Math.abs(blade) * 2;
        c.fillStyle = blade % 2 ? theme.plant : shade(theme.plant, -0.25);
        c.fillRect(x + blade * 2, y - 2 - tall, 1, tall);
        c.fillRect(x + blade * 2 + Math.sign(blade), y - 3 - tall, 1, 2);
      }
      if (plant < 0.25) { c.fillStyle = theme.bloom; c.fillRect(x - 1, y - 12, 3, 3); c.fillStyle = '#ffffff'; c.fillRect(x, y - 11, 1, 1); }
    }
  }
}

/** One wall of a stone block: bricks that darken towards the water, and a bit of ivy. */
function paintWall(c, corner, along, facing, theme, random, height = CLIFF, long = 1) {
  const base = sunlight(facing), at = (a, drop) => corner.map((n, i) => n + along[i] * a + DOWN[i] * drop);
  const patch = (a, drop, w, h, color) => panel(c, { corner: at(a, drop), u: along, v: DOWN, w, h }, color);
  const courses = Math.max(1, Math.round(height / 0.32)), tall = height / courses;
  for (let row = 0; row < courses; row++) {
    const dark = base - row * 0.08;
    patch(0, row * tall, long, tall, shade(theme.side, dark));
    patch(0, row * tall, long, 0.05, shade(theme.side, dark - 0.25));
    for (let a = row % 2 ? 0.25 : 0.55; a < long; a += 0.6) patch(a, row * tall, 0.05, tall, shade(theme.side, dark - 0.25));
    if (random() < 0.5) patch(0.08 + random() * 0.5, row * tall + 0.09, 0.2, 0.08, shade(theme.side, dark + 0.18));
  }
  if (random() < 0.4) {
    const a = 0.1 + random() * 0.6, drop = 0.2 + random() * 0.35, leaf = shade(theme.plant, base);
    patch(a, 0, 0.1, drop, leaf); patch(a + 0.1, 0, 0.09, drop * 0.6, shade(theme.plant, base - 0.15)); patch(a - 0.08, 0, 0.08, drop * 0.4, leaf);
  }
}

function paintSlab(c, x, y, theme, random) {
  const base = (x + y) % 2 ? theme.stone : theme.alt;
  const patch = (a, b, w, h, color) => panel(c, { corner: [x + a, y + b, 0], u: EAST, v: SOUTH, w, h }, color);
  patch(0, 0, 1, 1, shade(theme.side, -0.1));
  patch(0.03, 0.03, 0.94, 0.94, shade(base, 0.5));
  patch(0.09, 0.09, 0.88, 0.88, shade(base, -0.16));
  patch(0.09, 0.09, 0.82, 0.82, base);
  const dark = shade(base, -0.2), kind = random();
  for (let i = 0; i < 4; i++) patch(0.15 + random() * 0.65, 0.15 + random() * 0.65, DOT, DOT * 1.4, dark);
  if (kind < 0.18) { patch(0.25, 0.1, 0.05, 0.2, dark); patch(0.25, 0.3, 0.2, 0.05, dark); patch(0.45, 0.3, 0.05, 0.2, dark); }
  else if (kind < 0.34) { patch(0.03, 0.72, 0.25, 0.25, theme.plant); patch(0.03, 0.6, 0.12, 0.12, theme.plant); patch(0.1, 0.8, 0.08, 0.06, shade(theme.plant, 0.35)); }
  else if (kind < 0.44) {
    // A tuft that stands up from the stone.
    const [px, py] = project([x + 0.78, y + 0.25, 0]).map(Math.round);
    for (const [dx, tall] of [[-3, 3], [-1, 6], [1, 5], [3, 3]]) { c.fillStyle = dx % 3 ? theme.plant : shade(theme.plant, -0.25); c.fillRect(px + dx, py - tall, 1, tall); }
    c.fillStyle = theme.bloom; c.fillRect(px - 2, py - 8, 3, 3);
    c.fillStyle = '#ffffff'; c.fillRect(px - 1, py - 7, 1, 1);
  }
}

/** A broken pillar standing in the water. */
function paintPillar(c, water, origin, x, y, top, wide, theme, random) {
  const [px, py] = project([x + wide / 2, y + wide / 2, -CLIFF]);
  blob(water, origin.x + px, origin.y + py, Math.round(wide * TILE * 1.05), Math.round(wide * TILE * 0.75), theme.shoal);
  const height = top + CLIFF;
  paintWall(c, [x, y + wide, top], EAST, SOUTH, theme, random, height, wide);
  paintWall(c, [x + wide, y + wide, top], [0, -1, 0], EAST, theme, random, height, wide);
  const lid = { corner: [x, y, top], u: EAST, v: SOUTH, w: wide, h: wide };
  panel(c, lid, shade(theme.stone, 0.4));
  panel(c, { ...lid, inset: 0.07 }, theme.alt);
}

/** Paint a room and its surroundings as two layers, water then stone, so foam can move between them. */
export function paintScene(W, H, origin, room, theme, seed) {
  const layer = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
  const sea = layer(), ruins = layer(), water = sea.getContext('2d'), c = ruins.getContext('2d'), random = seededRandom(seed + 999);
  paintWater(water, W, H, origin, room, theme, random);
  paintRocks(water, W, H, origin, room, theme, random);
  c.translate(origin.x, origin.y);
  const solid = (x, y) => x >= 0 && y >= 0 && x < room.size && y < room.size && !room.holes.includes(y * room.size + x);
  const { size } = room, shores = [];

  // Ruins behind the room stand tall; in front they stay low, out of the way.
  const behind = [[-1.9, 0.4], [-1.7, size - 1.6], [0.8, -1.9], [size - 1.4, -1.8]], front = [[size + 0.9, size - 1.4], [1.2, size + 1]];
  for (const [x, y] of behind) if (random() < 0.7) paintPillar(c, water, origin, x + random() * 0.4, y + random() * 0.4, random() * 1.3 - 0.3, 0.75, theme, random);

  // Back to front, so nearer stone covers the walls behind it.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!solid(x, y)) continue;
    if (!solid(x, y + 1)) {
      paintWall(c, [x, y + 1, 0], EAST, SOUTH, theme, random);
      shores.push({ from: [x, y + 1, -CLIFF], along: EAST, out: SOUTH });
    }
    if (!solid(x + 1, y)) {
      paintWall(c, [x + 1, y + 1, 0], [0, -1, 0], EAST, theme, random);
      shores.push({ from: [x + 1, y + 1, -CLIFF], along: [0, -1, 0], out: EAST });
    }
    paintSlab(c, x, y, theme, random);
  }
  for (const [x, y] of front) if (random() < 0.6) paintPillar(c, water, origin, x, y, -0.45 - random() * 0.3, 0.7, theme, random);
  const glints = Array.from({ length: Math.round(W * H / 900) }, () =>
    ({ x: Math.floor(random() * W), y: Math.floor(random() * H), long: 3 + Math.floor(random() * 6), beat: random() * 6 }));
  // Keep glints on open water by checking what was painted there.
  const pixels = water.getImageData(0, 0, W, H).data, at = (x, y) => [0, 1, 2].map(i => pixels[(y * W + Math.min(W - 1, x)) * 4 + i]).join();
  const wet = [theme.water, theme.deep, theme.shoal].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join());
  return { sea, ruins, theme, origin, shores, glints: glints.filter(g => wet.includes(at(g.x, g.y)) && wet.includes(at(g.x + g.long + 2, g.y))) };
}

/** Draw the painted scene, with moving glints and foam. */
export function drawScene(ctx, { sea, ruins, theme, origin, shores, glints }, time) {
  ctx.drawImage(sea, 0, 0);
  ctx.fillStyle = theme.foam;
  for (const { x, y, long, beat } of glints) {
    const wave = Math.sin(time / 900 + beat);
    if (wave < 0.1) continue;
    ctx.globalAlpha = wave > 0.7 ? 0.7 : 0.35;
    const now = Math.round(long * wave);
    ctx.fillRect(x + Math.round(wave * 2), y, now, 1);
  }
  // Foam lapping along the foot of the walls.
  ctx.save();
  ctx.translate(origin.x, origin.y);
  shores.forEach(({ from, along, out }, i) => {
    const lap = 0.1 + 0.05 * Math.sin(time / 700 + i);
    const line = (a, b, off, wide) => {
      const spot = (along1, out1) => project(from.map((n, k) => n + along[k] * along1 + out[k] * out1));
      fillPoly(ctx, [spot(a, off), spot(b, off), spot(b, off + wide), spot(a, off + wide)], theme.foam);
    };
    ctx.globalAlpha = 0.85; line(0, 1, 0, 0.06);
    ctx.globalAlpha = 0.5; line(0.15 + lap, 0.55 + lap, lap + 0.04, 0.05);
  });
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.drawImage(ruins, 0, 0);
  ctx.globalAlpha = 1;
}
