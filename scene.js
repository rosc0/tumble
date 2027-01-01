// Everything that stands still behind the game: water, rocks, and the stone room.
// It is painted once per room onto its own canvas. Only the glints move.
import { TILE, floorPanel, panel, project, shade } from './art.js';
import { seededRandom } from './logic.js';

/** A look for every two rooms, so going deeper feels like travelling. */
export const THEMES = [
  { name: 'Lagoon', water: '#168f93', deep: '#0f757e', shoal: '#35b3a9', foam: '#c9fff0', stone: '#f3e3c3', alt: '#e9d3ab', side: '#b98f5f', rock: '#7d6b78', plant: '#4fa647', bloom: '#ff8fa3' },
  { name: 'Coral reef', water: '#d9586a', deep: '#bf4560', shoal: '#ee7f78', foam: '#ffe1c7', stone: '#ffe9d6', alt: '#f8d3c0', side: '#a85d72', rock: '#7b3f66', plant: '#e88b2d', bloom: '#fff2a8' },
  { name: 'Mangrove', water: '#3c7a4b', deep: '#2f663f', shoal: '#5c9a58', foam: '#e2f7b5', stone: '#dcd9b8', alt: '#cbc99f', side: '#7f7a52', rock: '#4b4a3c', plant: '#8ccf45', bloom: '#ffcf4a' },
  { name: 'Moonlit deep', water: '#2b3a86', deep: '#222e70', shoal: '#4258ae', foam: '#c5d6ff', stone: '#cfd3ee', alt: '#b9bee3', side: '#6a6aa8', rock: '#413c72', plant: '#43c7b4', bloom: '#f5a6ff' },
];

const CLIFF = 0.6; // how far the stone drops to the water, in tiles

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
    blob(c, origin.x + px, origin.y + py + 2, 19, 15, theme.shoal);
  }
}

function paintRocks(c, W, H, origin, room, theme, random) {
  const [right, bottom] = project([room.size, room.size, 0]);
  for (let i = 0; i < W * H / 1500; i++) {
    const x = Math.round(random() * W), y = Math.round(random() * H), size = 3 + Math.floor(random() * 7), plant = random();
    if (x > origin.x - 20 && x < origin.x + right + 20 && y > origin.y - 36 && y < origin.y + bottom + 36) continue;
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

function paintCliff(c, x, y, theme, random) {
  const wall = { corner: [x, y + 1, 0], u: [1, 0, 0], v: [0, 0, -1], w: 1, h: CLIFF };
  panel(c, wall, theme.side);
  const [px, py] = project([x, y + 1, 0]).map(Math.round);
  // Two courses of bricks, darker towards the water.
  c.fillStyle = shade(theme.side, -0.35);
  c.fillRect(px, py, TILE, 1);
  c.fillRect(px, py + 5, TILE, 1);
  c.fillRect(px + 8, py, 1, 5); c.fillRect(px + 20, py, 1, 5);
  c.fillRect(px + 2, py + 6, 1, 4); c.fillRect(px + 14, py + 6, 1, 4);
  c.fillRect(px, py + 8, TILE, 2);
  if (random() < 0.45) {
    const at = px + 3 + Math.floor(random() * 18), long = 3 + Math.floor(random() * 5);
    c.fillStyle = theme.plant;
    c.fillRect(at, py, 2, long); c.fillRect(at + 2, py, 2, long - 2); c.fillRect(at - 2, py, 2, 2);
  }
}

function paintSlab(c, x, y, theme, random) {
  const base = (x + y) % 2 ? theme.stone : theme.alt, slab = floorPanel(x, y);
  panel(c, slab, shade(theme.side, -0.1));
  panel(c, { ...slab, inset: 0.03 }, shade(base, 0.45));
  const [px, py] = project([x, y, 0]).map(Math.round);
  c.fillStyle = shade(base, -0.14);
  c.fillRect(px + 2, py + 2, TILE - 3, 19);
  c.fillStyle = base;
  c.fillRect(px + 2, py + 2, TILE - 5, 17);
  const dot = (dx, dy, w, h, color) => { c.fillStyle = color; c.fillRect(px + dx, py + dy, w, h); };
  const kind = random(), dark = shade(base, -0.2);
  for (let i = 0; i < 4; i++) dot(4 + Math.floor(random() * 18), 4 + Math.floor(random() * 13), 1, 1, dark);
  if (kind < 0.18) { dot(6, 3, 1, 4, dark); dot(7, 6, 3, 1, dark); dot(10, 6, 1, 4, dark); dot(11, 9, 3, 1, dark); }
  else if (kind < 0.34) { dot(2, 15, 6, 4, theme.plant); dot(2, 13, 3, 2, theme.plant); dot(4, 16, 2, 1, shade(theme.plant, 0.35)); }
  else if (kind < 0.42) { dot(18, 5, 1, 3, theme.plant); dot(20, 4, 1, 4, theme.plant); dot(22, 6, 1, 2, theme.plant); dot(19, 3, 2, 2, theme.bloom); }
}

/** Paint a room and its surroundings. Returns the picture and where to put glints. */
export function paintScene(W, H, origin, room, theme, seed) {
  const picture = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = picture.getContext('2d'), random = seededRandom(seed + 999);
  paintWater(c, W, H, origin, room, theme, random);
  paintRocks(c, W, H, origin, room, theme, random);
  c.translate(origin.x, origin.y);
  const solid = (x, y) => x >= 0 && y >= 0 && x < room.size && y < room.size && !room.holes.includes(y * room.size + x);
  const shores = [];
  for (let y = 0; y < room.size; y++) for (let x = 0; x < room.size; x++) {
    if (!solid(x, y)) continue;
    if (!solid(x, y + 1)) {
      paintCliff(c, x, y, theme, random);
      shores.push(project([x, y + 1, -CLIFF]).map(Math.round));
    }
    paintSlab(c, x, y, theme, random);
  }
  const glints = Array.from({ length: Math.round(W * H / 900) }, () =>
    ({ x: Math.floor(random() * W), y: Math.floor(random() * H), long: 3 + Math.floor(random() * 6), beat: random() * 6 }));
  // Keep glints on open water by checking what was painted there.
  const pixels = c.getImageData(0, 0, W, H).data, at = (x, y) => [0, 1, 2].map(i => pixels[(y * W + Math.min(W - 1, x)) * 4 + i]).join();
  const wet = [theme.water, theme.deep, theme.shoal].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join());
  return { picture, theme, origin, shores, glints: glints.filter(g => wet.includes(at(g.x, g.y)) && wet.includes(at(g.x + g.long + 2, g.y))) };
}

/** Draw the painted scene, with moving glints and foam. */
export function drawScene(ctx, { picture, theme, origin, shores, glints }, time) {
  ctx.drawImage(picture, 0, 0);
  ctx.fillStyle = theme.foam;
  for (const { x, y, long, beat } of glints) {
    const wave = Math.sin(time / 900 + beat);
    if (wave < 0.1) continue;
    ctx.globalAlpha = wave > 0.7 ? 0.7 : 0.35;
    const now = Math.round(long * wave);
    ctx.fillRect(x + Math.round(wave * 2), y, now, 1);
  }
  ctx.globalAlpha = 0.8;
  shores.forEach(([x, y], i) => {
    const lap = Math.round(Math.sin(time / 700 + i) + 1);
    ctx.fillRect(origin.x + x, origin.y + y - 1, TILE, 1);
    ctx.fillRect(origin.x + x + 3 + lap, origin.y + y + 1, 8, 1);
    ctx.fillRect(origin.x + x + 16 - lap, origin.y + y + 2, 6, 1);
  });
  ctx.globalAlpha = 1;
}
