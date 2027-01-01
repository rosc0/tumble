// The rules, as plain functions on plain data. Nothing here touches the screen.
//
// The block is 1x1x2. Its `faces` say which face id currently points each way:
// d(own), u(p), n(orth), s(outh), e(ast), w(est). Ids 0 and 1 are the two small
// ends; 2 to 5 are the four long sides.

export const RULES = { size: 7, holes: 6, marks: 3, minPar: 7, maxPar: 16 };
export const DIRS = ['n', 'e', 's', 'w'];

const isEnd = id => id < 2;

/** A block standing on end at x, y. */
export const standingBlock = (x, y) => ({ x, y, faces: { d: 0, u: 1, n: 2, s: 3, e: 4, w: 5 } });

/** How many tiles the block covers along x, y and z. */
export function dims({ d, e, n }) {
  return { w: isEnd(e) ? 2 : 1, h: isEnd(n) ? 2 : 1, tall: isEnd(d) ? 2 : 1 };
}

/** The floor tiles under the block, as [x, y] pairs. */
export function footprint(block) {
  const { w, h } = dims(block.faces);
  const tiles = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push([block.x + x, block.y + y]);
  return tiles;
}

/** The block after tipping over one edge. Ignores walls and holes. */
export function roll(block, dir) {
  const { d, u, n, s, e, w } = block.faces;
  const faces = {
    e: { d: e, e: u, u: w, w: d, n, s },
    w: { d: w, w: u, u: e, e: d, n, s },
    s: { d: s, s: u, u: n, n: d, e, w },
    n: { d: n, n: u, u: s, s: d, e, w },
  }[dir];
  const before = dims(block.faces), after = dims(faces);
  const dx = { e: before.w, w: -after.w }[dir] ?? 0;
  const dy = { s: before.h, n: -after.h }[dir] ?? 0;
  return { x: block.x + dx, y: block.y + dy, faces };
}

/** True if every tile under the block is solid floor. */
export function fits(room, block) {
  return footprint(block).every(([x, y]) =>
    x >= 0 && y >= 0 && x < room.size && y < room.size && !room.holes.includes(y * room.size + x));
}

/** Which marks are done after the block lands, as a bitmask. */
function press(room, block, done) {
  const tiles = footprint(block);
  room.marks.forEach((m, i) => {
    if (m.face === block.faces.d && tiles.some(([x, y]) => x === m.x && y === m.y)) done |= 1 << i;
  });
  return done;
}

export const newGame = room => ({ room, block: room.start, done: 0, rolls: 0 });
export const isWon = game => game.done === (1 << game.room.marks.length) - 1;

/** Play one roll. Returns the new game, or null if the block can't go that way. */
export function play(game, dir) {
  const block = roll(game.block, dir);
  if (!fits(game.room, block)) return null;
  return { ...game, block, done: press(game.room, block, game.done), rolls: game.rolls + 1 };
}

/** The shortest list of rolls that wins, or null. Breadth-first over every position. */
export function solve(room) {
  // Two faces at right angles are enough to pin down all six.
  const keyOf = ({ block: b, done }) => [b.x, b.y, b.faces.d, b.faces.n, done].join();
  const first = newGame(room);
  const seen = new Set([keyOf(first)]);
  let edge = [{ game: first, path: [] }];
  while (edge.length) {
    const next = [];
    for (const { game, path } of edge) {
      if (isWon(game)) return path;
      for (const dir of DIRS) {
        const after = play(game, dir);
        if (!after || seen.has(keyOf(after))) continue;
        seen.add(keyOf(after));
        next.push({ game: after, path: [...path, dir] });
      }
    }
    edge = next;
  }
  return null;
}

/** A small seeded random number generator, so a room can be rebuilt from its seed. */
export function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build a room that can always be solved in a fair number of rolls. */
export function makeRoom(seed) {
  const random = seededRandom(seed);
  const shuffled = list => list.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const { size, holes, marks, minPar, maxPar } = RULES;
  for (;;) {
    const tiles = shuffled([...Array(size * size).keys()]);
    const at = i => ({ x: i % size, y: Math.floor(i / size) });
    const faces = shuffled([0, 1, 2, 3, 4, 5]);
    const start = at(tiles[0]);
    const room = {
      seed, size,
      start: standingBlock(start.x, start.y),
      marks: tiles.slice(1, 1 + marks).map((t, i) => ({ ...at(t), face: faces[i] })),
      holes: tiles.slice(1 + marks, 1 + marks + holes),
    };
    const answer = solve(room);
    if (answer && answer.length >= minPar && answer.length <= maxPar) return { ...room, par: answer.length };
  }
}
