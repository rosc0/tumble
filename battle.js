// The fight: enemies, what each face does, and a run of rooms.
//
// Like logic.js this is plain functions on plain data. Nothing is random once a
// room is made, so the screen can play a roll ahead of time to show its outcome.
//
// A turn goes: the block rolls and crushes what it lands on, the face
// underneath acts, enemies hit the tiles they marked, then they move and mark again.
import { DIRS, dims, fits, footprint, roll, seededRandom, standingBlock } from './logic.js';

export const SUN = 0, MOON = 1, HEART = 2, LEAF = 3, DROP = 4, FLAME = 5;

export const BATTLE = { size: 7, hearts: 3, rewinds: 1, hp: { crab: 1, squid: 1, urchin: 2 } };

/** Who is waiting in each room of a run, and how many holes it has. */
export const ROOMS = [
  { foes: ['crab'], holes: 4 },
  { foes: ['crab', 'crab'], holes: 5 },
  { foes: ['squid', 'crab'], holes: 6 },
  { foes: ['urchin', 'crab', 'crab'], holes: 5 },
  { foes: ['squid', 'squid', 'crab'], holes: 7 },
  { foes: ['urchin', 'squid', 'crab', 'crab'], holes: 6 },
  { foes: ['squid', 'squid', 'crab', 'crab', 'crab'], holes: 7 },
  { foes: ['urchin', 'urchin', 'squid', 'squid', 'crab'], holes: 6 },
];

const STEP = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const DIAGONALS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

const inside = (room, x, y) => x >= 0 && y >= 0 && x < room.size && y < room.size;
const solid = (room, x, y) => inside(room, x, y) && !room.holes.includes(y * room.size + x);
const has = (tiles, x, y) => tiles.some(([a, b]) => a === x && b === y);
const gap = (tiles, x, y) => Math.min(...tiles.map(([a, b]) => Math.abs(a - x) + Math.abs(b - y)));
const alive = foe => !foe.gone;

// ---- What enemies threaten ----

/** The tiles an enemy will hit at the end of this turn. Its marks move with it. */
export function threat(room, foe) {
  if (foe.gone || foe.frozen || foe.holding) return [];
  const { x, y } = foe;
  if (foe.type === 'squid') {
    const [dx, dy] = STEP[foe.dir], tiles = [];
    for (let i = 1; inside(room, x + dx * i, y + dy * i); i++) tiles.push([x + dx * i, y + dy * i]);
    return tiles.filter(t => solid(room, ...t));
  }
  const around = foe.type === 'crab' ? Object.values(STEP) : DIAGONALS;
  return around.map(([dx, dy]) => [x + dx, y + dy]).filter(t => solid(room, ...t));
}

export const threats = (room, foes) => foes.flatMap(f => threat(room, f));

// ---- What faces do ----

/** The tiles a face reaches from where the block lies, nearest first. */
export function reach(room, block, strong = false) {
  const face = block.faces.d, mine = footprint(block), tiles = [];
  const { w } = dims(block.faces);
  for (let y = 0; y < room.size; y++) for (let x = 0; x < room.size; x++) {
    if (has(mine, x, y)) continue;
    const away = gap(mine, x, y);
    const round = Math.min(...mine.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y))));
    const inLine = mine.some(([a, b]) => a === x || b === y);
    const onAxis = w === 2 ? y === block.y : x === block.x;
    if ({
      [SUN]: round <= (strong ? 2 : 1), [MOON]: true, [HEART]: false,
      [LEAF]: inLine, [DROP]: away === 1, [FLAME]: onAxis,
    }[face]) tiles.push([x, y, away]);
  }
  return tiles.sort((a, b) => a[2] - b[2]);
}

function hurtFoe(foe) {
  foe.hp--;
  foe.struck = true;
  if (foe.hp <= 0) foe.gone = 'hit';
}

/** Slide an enemy one tile at a time. Water drowns it; bumping another hurts both. */
function shove(room, foes, foe, [dx, dy], times, mine) {
  for (; times > 0 && alive(foe); times--) {
    const x = foe.x + dx, y = foe.y + dy;
    if (has(mine, x, y)) return;
    const other = foes.find(f => alive(f) && f !== foe && f.x === x && f.y === y);
    if (other) { hurtFoe(foe); hurtFoe(other); return; }
    foe.x = x; foe.y = y;
    if (!solid(room, x, y)) foe.gone = 'drown';
  }
}

/** Which way an enemy lies from the block, along its row or column. */
function wayFrom(mine, foe) {
  const [a, b] = mine.find(([a, b]) => a === foe.x || b === foe.y);
  return [Math.sign(foe.x - a), Math.sign(foe.y - b)];
}

/** Use the face underneath. Changes `next`, which play() has already copied. */
function act(next) {
  const { room, block, foes } = next, face = block.faces.d, strong = next.upgrades.includes(face);
  const mine = footprint(block), spots = reach(room, block, strong);
  const reached = spots.flatMap(([x, y]) => foes.filter(f => alive(f) && f.x === x && f.y === y));
  if (face === SUN) reached.forEach(hurtFoe);
  if (face === MOON) reached.forEach(f => { f.frozen = strong ? 2 : 1; });
  if (face === HEART) next.shield = Math.min(strong ? 2 : 1, next.shield + 1);
  if (face === DROP) reached.forEach(f => alive(f) && shove(room, foes, f, wayFrom(mine, f), strong ? 2 : 1, mine));
  if (face === LEAF) reached.forEach(f => alive(f) && shove(room, foes, f, wayFrom(mine, f).map(n => -n), strong ? 2 : 1, mine));
  if (face === FLAME) {
    const struck = new Set();
    for (const f of reached) {
      const side = wayFrom(mine, f).join();
      if (struck.has(side) && !strong) continue;
      struck.add(side);
      hurtFoe(f);
    }
  }
}

// ---- What enemies do ----

/** Every place the block could land next. */
const landings = ({ room, block }) => DIRS.map(d => roll(block, d)).filter(b => fits(room, b));

/** True if some roll next turn avoids every marked tile and every set of spikes. */
export function hasSafeRoll(game) {
  const marked = threats(game.room, game.foes);
  const spikes = game.foes.filter(f => alive(f) && f.type === 'urchin').map(f => [f.x, f.y]);
  return landings(game).some(b => footprint(b).every(([x, y]) => !has(marked, x, y) && !has(spikes, x, y)));
}

/** Move one enemy and choose what it marks. */
function takeTurn(next, foe) {
  const { room, foes, block } = next, mine = footprint(block);
  foe.holding = false;
  if (foe.frozen) { foe.frozen--; } else {
    const free = (x, y) => solid(room, x, y) && !has(mine, x, y) && !foes.some(f => alive(f) && f !== foe && f.x === x && f.y === y);
    const spots = [[foe.x, foe.y], ...Object.values(STEP).map(([dx, dy]) => [foe.x + dx, foe.y + dy]).filter(t => free(...t))];
    if (foe.type === 'squid') {
      // Find the spot and direction that covers most of where the block could land.
      const targets = landings(next).flatMap(footprint);
      let best = -1;
      for (const [x, y] of spots) for (const dir of DIRS) {
        const line = threat(room, { ...foe, x, y, dir });
        const score = targets.filter(t => has(line, ...t)).length * 10 + Math.min(3, gap(mine, x, y));
        if (score > best) { best = score; Object.assign(foe, { x, y, dir }); }
      }
    } else {
      foe.beat = !foe.beat;
      if (foe.type === 'crab' || foe.beat) {
        const [x, y] = spots.reduce((a, b) => (gap(mine, ...b) < gap(mine, ...a) ? b : a));
        foe.x = x; foe.y = y;
      }
    }
  }
  // Fair play: an enemy waits if its marks would leave nowhere safe to roll.
  if (!hasSafeRoll(next)) foe.holding = true;
}

// ---- Turns ----

export const isCleared = game => game.foes.length === 0;
export const isLost = game => game.hearts <= 0;

function hurtBlock(next) {
  if (next.shield) next.shield--; else next.hearts--;
}

/**
 * Play one roll. Returns null if the block can't go that way, otherwise
 * `next` (the new game) and the steps in between, for the screen to act out:
 * who was crushed, where everyone stood after the face acted, and what hurt.
 */
export function playTurn(game, dir) {
  const block = roll(game.block, dir);
  if (!fits(game.room, block)) return null;
  const next = { ...game, block, rolls: game.rolls + 1, foes: game.foes.map(f => ({ ...f, struck: false })) };
  const mine = footprint(block);

  const crushed = next.foes.filter(f => has(mine, f.x, f.y));
  const spiked = crushed.some(f => f.type === 'urchin');
  if (spiked) hurtBlock(next);
  next.foes = next.foes.filter(f => !crushed.includes(f));
  act(next);
  const after = next.foes.map(f => ({ ...f }));
  next.foes = next.foes.filter(alive);

  const marked = threats(next.room, next.foes);
  const hit = mine.some(t => has(marked, ...t));
  if (hit) hurtBlock(next);
  if (!isLost(next)) for (const foe of next.foes) takeTurn(next, foe);
  return { next, crushed, after, spiked, hit, kills: game.foes.length - next.foes.length };
}

// ---- Rooms and runs ----

function makeArena(seed, level) {
  const random = seededRandom(seed * 101 + level), { size } = BATTLE, plan = ROOMS[level];
  const shuffled = list => list.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  for (;;) {
    const tiles = shuffled([...Array(size * size).keys()]);
    const room = { size, holes: tiles.slice(0, plan.holes) };
    const floor = tiles.slice(plan.holes).map(i => [i % size, Math.floor(i / size)]);
    const block = standingBlock(...floor[0]);
    if (landings({ room, block }).length < 3) continue;

    // All the floor must join up, so nobody is stranded.
    const seen = [floor[0]];
    for (const [x, y] of seen) for (const [dx, dy] of Object.values(STEP)) {
      if (solid(room, x + dx, y + dy) && !has(seen, x + dx, y + dy)) seen.push([x + dx, y + dy]);
    }
    const spots = floor.filter(([x, y]) => gap([floor[0]], x, y) >= 4);
    if (seen.length < floor.length || spots.length < plan.foes.length) continue;

    const foes = plan.foes.map((type, id) => ({
      id, type, x: spots[id][0], y: spots[id][1], hp: BATTLE.hp[type], frozen: 0, holding: false, beat: false, dir: 's',
    }));
    return { room, block, foes };
  }
}

/** Put the run into a room, with enemies already showing their marks. */
function enter(run, level) {
  const game = { ...run, ...makeArena(run.seed, level), level, shield: 0, rewinds: BATTLE.rewinds };
  for (const foe of game.foes) if (foe.type === 'squid') takeTurn(game, foe);
  return game;
}

export const newRun = seed => enter({ kind: 'battle', seed, hearts: BATTLE.hearts, upgrades: [], rolls: 0 }, 0);
export const isLastRoom = game => game.level === ROOMS.length - 1;

/** Three rewards to pick from: faces to upgrade, or 'mend' when hurt. */
export function rewards(game) {
  const random = seededRandom(game.seed * 31 + game.level);
  const faces = [0, 1, 2, 3, 4, 5].filter(f => !game.upgrades.includes(f))
    .map(f => [random(), f]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  return game.hearts < BATTLE.hearts ? ['mend', ...faces.slice(0, 2)] : faces.slice(0, 3);
}

/** Take a reward and go on to the next room. */
export function nextRoom(game, reward) {
  const run = { ...game };
  if (reward === 'mend') run.hearts = Math.min(BATTLE.hearts, run.hearts + 1);
  else if (reward !== undefined) run.upgrades = [...run.upgrades, reward];
  return enter(run, game.level + 1);
}
