import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, fits, footprint, standingBlock } from './logic.js';
import { DROP, FLAME, HEART, LEAF, MOON, ROOMS, SUN, isCleared, isLost, newRun, nextRoom, playTurn, rewards, threat } from './battle.js';

const foe = (type, x, y, more = {}) => ({ id: x * 10 + y, type, x, y, hp: type === 'urchin' ? 2 : 1, frozen: 0, holding: false, beat: false, dir: 's', ...more });

/** A game where rolling east from 0, 3 lands `face` on 1,3 and 2,3. */
function lying(face, foes, more = {}) {
  const block = standingBlock(0, 3);
  const sides = [2, 3, 4, 5].filter(f => f !== face);
  block.faces = { d: 0, u: 1, e: face, w: sides[0], n: sides[1], s: sides[2] };
  return { room: { size: 7, holes: [] }, block, foes, hearts: 3, shield: 0, upgrades: [], rolls: 0, ...more };
}

/** A game where rolling east from 1,3 and 2,3 stands the block on 3,3. */
function standing(face, foes, more = {}) {
  const block = { x: 1, y: 3, faces: { d: 2, u: 3, n: 4, s: 5, e: face, w: 1 - face } };
  return { room: { size: 7, holes: [] }, block, foes, hearts: 3, shield: 0, upgrades: [], rolls: 0, ...more };
}

test('landing on a crab crushes it; landing on an urchin costs a heart', () => {
  const crab = playTurn(lying(HEART, [foe('crab', 1, 3)]), 'e');
  assert.ok(isCleared(crab.next));
  assert.equal(crab.next.hearts, 3);
  const urchin = playTurn(lying(LEAF, [foe('urchin', 1, 3)]), 'e');
  assert.ok(isCleared(urchin.next) && urchin.spiked);
  assert.equal(urchin.next.hearts, 2);
});

test('marked tiles hurt, unless their owner is dead first', () => {
  const near = () => foe('crab', 1, 2);
  assert.equal(playTurn(lying(LEAF, [foe('crab', 3, 3)]), 'e').next.hearts, 2);
  assert.equal(playTurn(lying(DROP, [near()]), 'e').next.hearts, 3, 'pushed out of reach');
  assert.equal(playTurn(standing(SUN, [foe('crab', 3, 2)]), 'e').next.hearts, 3, 'burst first');
});

test('heart blocks one hit', () => {
  const { next, hit } = playTurn(lying(HEART, [foe('crab', 3, 3)]), 'e');
  assert.ok(hit);
  assert.deepEqual([next.hearts, next.shield], [3, 0]);
});

test('moon stops every attack and all movement', () => {
  const { next } = playTurn(standing(MOON, [foe('crab', 3, 2)]), 'e');
  assert.equal(next.hearts, 3);
  assert.deepEqual([next.foes[0].x, next.foes[0].y], [3, 2]);
});

test('drop pushes into holes, and into other enemies', () => {
  const game = lying(DROP, [foe('urchin', 1, 2)]);
  game.room.holes = [1 * 7 + 1];
  assert.equal(playTurn(game, 'e').after[0].gone, 'drown');
  const pile = playTurn(lying(DROP, [foe('crab', 1, 2), foe('urchin', 1, 1)]), 'e');
  assert.deepEqual(pile.after.map(f => f.hp), [0, 1]);
});

test('leaf pulls along rows and columns, stopping beside the block', () => {
  const { after } = playTurn(lying(LEAF, [foe('urchin', 6, 3), foe('crab', 2, 2), foe('squid', 5, 5)]), 'e');
  const at = type => after.filter(f => f.type === type).map(f => [f.x, f.y])[0];
  assert.deepEqual([at('urchin'), at('crab'), at('squid')], [[5, 3], [2, 2], [5, 5]]);
});

test('flame burns the first enemy in line, or all of them once upgraded', () => {
  const foes = () => [foe('crab', 4, 3), foe('squid', 6, 3)];
  assert.equal(playTurn(lying(FLAME, foes()), 'e').kills, 1);
  assert.equal(playTurn(lying(FLAME, foes(), { upgrades: [FLAME] }), 'e').kills, 2);
});

test('squid mark a whole line and marks travel with a pushed enemy', () => {
  const room = { size: 7, holes: [] };
  assert.equal(threat(room, foe('squid', 2, 1)).length, 5);
  assert.deepEqual(threat(room, foe('crab', 0, 0)), [[1, 0], [0, 1]]);
});

test('long random runs keep the rules', () => {
  let s = 7;
  const pick = n => (s = (s * 48271) % 2147483647) % n;
  for (let seed = 1; seed <= 40; seed++) {
    let game = newRun(seed);
    for (let i = 0; i < 400 && !isLost(game); i++) {
      if (isCleared(game)) {
        if (game.level === ROOMS.length - 1) break;
        game = nextRoom(game, rewards(game)[0]);
      }
      const rolls = DIRS.map(d => playTurn(game, d)).filter(Boolean);
      game = rolls[pick(rolls.length)].next;
      const mine = footprint(game.block), seen = new Set();
      assert.ok(fits(game.room, game.block));
      for (const f of game.foes) {
        assert.ok(!mine.some(([x, y]) => x === f.x && y === f.y), 'never inside the block');
        assert.ok(!game.room.holes.includes(f.y * 7 + f.x));
        seen.add(f.x * 7 + f.y);
      }
      assert.equal(seen.size, game.foes.length, 'one enemy to a tile');
    }
  }
});

test('playing a turn leaves the old game alone', () => {
  const game = newRun(3), copy = structuredClone(game);
  for (const d of DIRS) playTurn(game, d);
  assert.deepEqual(game, copy);
});
