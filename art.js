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

/** A face as an image address, for the tray of sides to collect. */
export function faceIcon(face, got) {
  const { color, symbol: rows } = FACES[face];
  const c = Object.assign(document.createElement('canvas'), { width: 11, height: 11 }), pen = c.getContext('2d');
  pen.fillStyle = got ? color : '#4a3d6b';
  pen.fillRect(0, 0, 11, 11);
  pen.fillStyle = got ? shade(color, -0.7) : '#8d7fb3';
  rows.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === '#') pen.fillRect(x + 2, y + 2, 1, 1); }));
  return c.toDataURL();
}
