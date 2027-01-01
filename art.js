// Pixel drawing: a tiny 3D projection, flat-filled quads, and the face symbols.
//
// The camera looks from the south, tilted down, so the grid stays square to the
// screen and a swipe always matches the way the block rolls.

export const TILE = 27;
const TILT = { y: 0.8, z: 0.6 };

/** Each face: a name, a colour and a 7x7 symbol, so colour is never the only clue. */
export const FACES = [
  { name: 'Sun', color: '#ffc531', symbol: ['#..#..#', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '#..#..#'] },
  { name: 'Moon', color: '#8f7be8', symbol: ['..###..', '.###...', '###....', '###....', '###...#', '.#####.', '..###..'] },
  { name: 'Heart', color: '#f2557a', symbol: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'] },
  { name: 'Leaf', color: '#63b944', symbol: ['....###', '..#####', '.###.##', '.##.###', '##.###.', '#.###..', '#......'] },
  { name: 'Drop', color: '#3f8fe8', symbol: ['...#...', '..###..', '..###..', '.#####.', '#######', '#######', '.#####.'] },
  { name: 'Flame', color: '#f08a3c', symbol: ['...#...', '..##...', '..###..', '.####.#', '.######', '.#####.', '..###..'] },
];

/** Floor position x, y and height z, in tiles, to screen pixels. */
export const project = ([x, y, z]) => [x * TILE, y * TILE * TILT.y - z * TILE * TILT.z];

/** Fill a polygon one pixel row at a time, for hard edges at any angle. */
export function fillPoly(ctx, points, color) {
  ctx.fillStyle = color;
  const ys = points.map(p => p[1]);
  for (let y = Math.round(Math.min(...ys)); y < Math.round(Math.max(...ys)); y++) {
    const mid = y + 0.5, hits = [];
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= mid) !== (by <= mid)) hits.push(ax + (bx - ax) * (mid - ay) / (by - ay));
    });
    if (hits.length < 2) continue;
    const left = Math.round(Math.min(...hits)), right = Math.round(Math.max(...hits));
    ctx.fillRect(left, y, right - left, 1);
  }
}

/** Mix a #rrggbb colour towards dark (amount below 0) or light (above 0). */
export function shade(hex, amount) {
  const target = amount < 0 ? [34, 24, 60] : [255, 255, 255], t = Math.abs(amount);
  const mixed = target.map((to, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - t) + to * t));
  return `rgb(${mixed.join()})`;
}

const add = (p, u, a, v, b) => p.map((n, i) => n + u[i] * a + v[i] * b);

/**
 * Draw a flat panel in 3D: corner, two unit directions, its size in tiles, and
 * an inset from each edge. `move` bends points while the block is rolling.
 */
export function panel(ctx, { corner, u, v, w, h, inset = 0 }, color, move = p => p) {
  const spots = [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]];
  fillPoly(ctx, spots.map(([a, b]) => project(move(add(corner, u, a, v, b)))), color);
}

/** Draw a face symbol in the middle of a panel. */
export function symbol(ctx, { corner, u, v, w, h }, face, color, move) {
  const px = 1 / 11;
  const origin = add(corner, u, w / 2 - px * 3.5, v, h / 2 - px * 3.5);
  FACES[face].symbol.forEach((line, row) => {
    for (const run of line.matchAll(/#+/g)) {
      panel(ctx, { corner: add(origin, u, run.index * px, v, row * px), u, v, w: run[0].length * px, h: px }, color, move);
    }
  });
}

/** A flat panel lying on the floor. */
export const floorPanel = (x, y, w = 1, h = 1) => ({ corner: [x, y, 0], u: [1, 0, 0], v: [0, 1, 0], w, h });

// ---- Sprites ----

const ART = {
  crab: {
    colors: { r: '#ee5340', d: '#b02c36', h: '#ff9a78', w: '#ffffff', k: '#22183c' },
    rows: [
      '.rr...........rr.', 'rr.r..w...w..r.rr', 'rrrr..k...k..rrrr', '.rr...r...r...rr.', '..rr.rrrrrrr.rr..',
      '...rrhhhhrrrrr...', '...rhrrrrrrrrr...', '...drrrrrrrrrd...', '..d.ddddddddd.d..', '..d..d.....d..d..',
    ],
  },
  squid: {
    colors: { p: '#b45fd6', d: '#7a3aa6', l: '#e6a6f5', w: '#ffffff', k: '#22183c' },
    rows: [
      '......p......', '.....ppp.....', '....plppp....', '...pllpppp...', '..pplpppppp..', '..ppppppppp..', '..pwwpppwwp..',
      '..pwkpppwkp..', '..ppppppppp..', '...ddpppdd...', '..pp.dpd.pp..', '.pp..p.p..pp.', '.p...p.p...p.', '..p.pp.pp.p..',
    ],
  },
  urchin: {
    colors: { s: '#f6e08a', u: '#4a4f9c', d: '#323670', l: '#8d93e0', w: '#ffffff', k: '#22183c' },
    rows: [
      '.......s.......', '..s....s....s..', '...s..uuu..s...', '....uuluuuu....', '...ulluuuuuu...', '...uluuuuuuu...', 'sssuwwuuuwwusss',
      '...uwkuuuwku...', '...uuuuuuuuu...', '....duuuuud....', '...s.ddddd.s...', '..s....s....s..', '.......s.......',
    ],
  },
  heart: { colors: { r: '#f2405f', h: '#ffb3bf' }, rows: ['.rr...rr.', 'rhhr.rrrr', 'rhrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'] },
  empty: { colors: { r: '#22183c' }, rows: ['.rr...rr.', 'r..r.r..r', 'r...r...r', 'r.......r', '.r.....r.', '..r...r..', '...r.r...', '....r....'] },
  shield: { colors: { b: '#9fe8ff', w: '#ffffff', d: '#3f8fe8' }, rows: ['bbbbbbbbb', 'bwwbbbbdb', 'bwbbbbbdb', 'bbbbbbbdb', '.bbbbbdb.', '..bbbdb..', '...bbb...', '....b....'] },
};

/** Turn rows of characters into a small canvas with a dark outline. `tint` recolours it all. */
function paint({ rows, colors }, tint) {
  const w = Math.max(...rows.map(r => r.length)) + 2, h = rows.length + 2;
  const sheet = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = sheet.getContext('2d');
  const at = (x, y) => colors[rows[y - 1]?.[x - 1]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const own = at(x, y);
    if (own) c.fillStyle = tint ? tint(own) : own;
    else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) c.fillStyle = '#22183c';
    else continue;
    c.fillRect(x, y, 1, 1);
  }
  return sheet;
}

const TINTS = { plain: null, white: () => '#ffffff', frozen: c => shade(c, 0.55) };
const sheets = new Map();

/** A sprite as a canvas, painted once and kept. */
export function sprite(name, tint = 'plain') {
  const key = `${name} ${tint}`;
  if (!sheets.has(key)) sheets.set(key, paint(ART[name], TINTS[tint]));
  return sheets.get(key);
}

/** A face symbol or a sprite as an <img> address, for buttons and menus. */
export function icon(what) {
  if (typeof what === 'string') return sprite(what).toDataURL();
  const { symbol: rows, color } = FACES[what];
  return paint({ rows, colors: { '#': color } }).toDataURL();
}
