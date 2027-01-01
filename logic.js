// The rules, as plain functions on plain data. Nothing here touches the screen.
//
// The block is 1x1x2. Its `faces` say which face id currently points each way:
// d(own), u(p), n(orth), s(outh), e(ast), w(est). Ids 0 and 1 are the two small
// ends; 2 to 5 are the four long sides.

export const RULES = { pointsPerRoll: 10, streakBonus: 25 };

/** What level `n` (from 1) is made of. Everything grows, then levels off. */
export function recipe(n) {
  const size = n < 4 ? 5 : n < 10 ? 6 : 7;
  return {
    size,
    holes: Math.min(Math.floor(size * size * 0.2), 2 + Math.floor(n / 2)),
    marks: Math.min(5, 1 + Math.floor(n / 3)),
    par: Math.min(24, 3 + Math.round(n * 0.8)),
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

export const newGame = room => ({ room, block: room.start, done: 0, rolls: 0 });
export const isWon = game => game.done === (1 << game.room.marks.length) - 1;

/** Play one roll. Returns the new game, or null if the block can't go that way. */
export function play(game, dir) {
  const block = roll(game.block, dir);
  if (!fits(game.room, block)) return null;
  return { ...game, block, done: press(game.room, block, game.done), rolls: game.rolls + 1 };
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
  const random = seededRandom(seed * 1009 + n), { size, holes, marks, par } = recipe(n);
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

/**
 * Points for a finished room. Every room pays for its length; each roll you
 * save against twice the best adds more, and a run of perfect rooms adds a streak.
 */
export function scoreRoom({ room, rolls }, { streak, hinted }) {
  const perfect = rolls <= room.par && !hinted;
  const saved = hinted ? 0 : Math.max(0, room.par * 2 - rolls);
  const newStreak = perfect ? streak + 1 : 0;
  return {
    perfect, streak: newStreak,
    points: (room.par + saved) * RULES.pointsPerRoll + newStreak * RULES.streakBonus,
  };
}
