import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, RULES, dims, fits, footprint, isWon, makeRoom, newGame, play, roll, solve, standingBlock } from './logic.js';

const back = { n: 's', s: 'n', e: 'w', w: 'e' };

test('a standing block falls onto two tiles, then stands up again', () => {
  const lying = roll(standingBlock(2, 2), 'e');
  assert.deepEqual(footprint(lying), [[3, 2], [4, 2]]);
  const standing = roll(lying, 'e');
  assert.deepEqual(footprint(standing), [[5, 2]]);
  assert.equal(standing.faces.d, 1, 'now on its other end');
});

test('the face that lands is the one that pointed that way', () => {
  const block = standingBlock(3, 3);
  for (const dir of DIRS) assert.equal(roll(block, dir).faces.d, block.faces[dir]);
});

test('rolling back always undoes a roll, from any way up', () => {
  let block = standingBlock(3, 3);
  for (const step of 'nesswwneenwsesnw') {
    for (const dir of DIRS) assert.deepEqual(roll(roll(block, dir), back[dir]), block);
    block = roll(block, step);
  }
});

test('four rolls the same way bring the same face down', () => {
  for (const dir of DIRS) {
    let block = standingBlock(0, 0);
    for (let i = 0; i < 4; i++) block = roll(block, dir);
    assert.deepEqual(block.faces, standingBlock(0, 0).faces);
  }
});

test('a lying block rolls sideways without standing up', () => {
  const lying = roll(standingBlock(2, 2), 'e');
  assert.deepEqual(dims(roll(lying, 's').faces), { w: 2, h: 1, tall: 1 });
});

test('walls and holes stop a roll', () => {
  const room = { size: 4, holes: [2], marks: [], start: standingBlock(0, 0) };
  assert.equal(fits(room, roll(room.start, 'w')), false);
  assert.equal(play(newGame(room), 'e'), null, 'half over the hole');
  assert.ok(play(newGame(room), 's'));
});

test('a mark only counts with its own face down', () => {
  const room = face => ({ size: 4, holes: [], marks: [{ x: 2, y: 0, face }], start: standingBlock(0, 0) });
  const east = standingBlock(0, 0).faces.e;
  assert.ok(isWon(play(newGame(room(east)), 'e')));
  assert.ok(!isWon(play(newGame(room(east + 1)), 'e')));
});

test('made rooms can be solved in the number of rolls they claim', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const room = makeRoom(seed);
    assert.ok(room.par >= RULES.minPar && room.par <= RULES.maxPar);
    const end = solve(room).reduce(play, newGame(room));
    assert.ok(isWon(end));
    assert.equal(end.rolls, room.par);
    assert.deepEqual(makeRoom(seed), room, 'same seed, same room');
  }
});
