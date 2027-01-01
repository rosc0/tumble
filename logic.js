// The rules, as plain functions on plain data. Nothing here touches the screen.
//
// The block is 1x1x2. Its `faces` say which face id currently points each way:
// d(own), u(p), n(orth), s(outh), e(ast), w(est). Ids 0 and 1 are the two small
// ends; 2 to 5 are the four long sides.

/** A roll costs a little and a spot pays well, so wandering is fine. */
export const RULES = { rollCost: 1, spotPays: 10 };

/** Two short rooms to learn in, before the random ones start. */
export const PRACTICE = [
  { size: 4, holes: [0, 3, 12, 15], start: [0, 1], marks: [{ x: 2, y: 1, face: 4 }] },
  { size: 5, holes: [0, 4, 20], start: [0, 1], marks: [{ x: 2, y: 2, face: 3 }, { x: 3, y: 4, face: 5 }] },
];

/** What random room `n` (from 1) is made of: three sides to collect at first, all six later on. */
export function recipe(n) {
  const size = n < 4 ? 5 : n < 12 ? 6 : 7;
  return {
    size,
    holes: Math.min(7, 2 + Math.floor(n / 3)),
    marks: n < 5 ? 3 : n < 10 ? 4 : n < 16 ? 5 : 6,
    par: Math.min(26, 7 + Math.round(n * 0.8)),
  };
}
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

/** Start a room, bringing in the score so far. */
export const newGame = (room, score = 0) => ({ room, block: room.start, done: 0, rolls: 0, score, cameWith: score });
export const isWon = game => game.done === (1 << game.room.marks.length) - 1;

/** Play one roll. Returns the new game, or null if the block can't go that way. */
export function play(game, dir) {
  const block = roll(game.block, dir);
  if (!fits(game.room, block)) return null;
  const done = press(game.room, block, game.done);
  // The score never drops below zero.
  const score = Math.max(0, game.score - RULES.rollCost) + (done !== game.done ? RULES.spotPays : 0);
  return { ...game, block, done, score, rolls: game.rolls + 1 };
}

/**
 * The shortest list of rolls that wins from here, or null if there is none.
 * Breadth-first over every position. Block positions are numbered as they are
 * found and their rolls remembered, which keeps big rooms quick.
 */
export function solve(game) {
  const { room } = game, all = 1 << room.marks.length;
  const blocks = [], ids = new Map(), rolls = [];
  const idOf = block => {
    // Two faces at right angles are enough to pin down all six.
    const key = (block.y * room.size + block.x) * 36 + block.faces.d * 6 + block.faces.n;
    if (!ids.has(key)) { ids.set(key, blocks.length); blocks.push(block); }
    return ids.get(key);
  };
  const rollsFrom = id => rolls[id] ??= DIRS.map(dir => {
    const block = roll(blocks[id], dir);
    return fits(room, block) ? { id: idOf(block), marks: press(room, block, 0) } : null;
  });

  const first = idOf(game.block) * all + game.done;
  const cameFrom = new Map([[first, null]]), queue = [first];
  for (const state of queue) {
    const done = state % all;
    if (done === all - 1) {
      const path = [];
      for (let at = state; cameFrom.get(at); at = cameFrom.get(at).state) path.push(cameFrom.get(at).dir);
      return path.reverse();
    }
    rollsFrom((state - done) / all).forEach((to, i) => {
      if (!to) return;
      const next = to.id * all + (done | to.marks);
      if (!cameFrom.has(next)) { cameFrom.set(next, { state, dir: DIRS[i] }); queue.push(next); }
    });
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

/**
 * Make level `n` of a run. Rooms are random, but one is only used once the
 * solver has found a way through it in about the right number of rolls.
 */
export function makeRoom(seed, n) {
  if (n <= PRACTICE.length) {
    const plan = PRACTICE[n - 1], room = { ...plan, start: standingBlock(...plan.start) };
    return { ...room, par: solve(newGame(room)).length };
  }
  const random = seededRandom(seed * 1009 + n), { size, holes, marks, par } = recipe(n - PRACTICE.length);
  const shuffled = list => list.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const at = i => ({ x: i % size, y: Math.floor(i / size) });
  // Be a little less fussy about the length after each miss.
  for (let slack = 1; ; slack += 0.25) {
    const tiles = shuffled([...Array(size * size).keys()]), faces = shuffled([0, 1, 2, 3, 4, 5]);
    const start = at(tiles[0]);
    const room = {
      size,
      start: standingBlock(start.x, start.y),
      marks: tiles.slice(1, 1 + marks).map((t, i) => ({ ...at(t), face: faces[i] })),
      holes: tiles.slice(1 + marks, 1 + marks + holes),
    };
    const answer = solve(newGame(room));
    if (answer && Math.abs(answer.length - par) <= slack) return { ...room, par: answer.length };
  }
}

/** The score to leave a cleared room with. However long it took, a room never costs you points. */
export const scoreAfter = game => Math.max(game.score, game.cameWith);
