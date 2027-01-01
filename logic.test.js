import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, PRACTICE, RULES, dims, fits, footprint, isWon, makeRoom, newGame, play, recipe, roll, scoreAfter, solve, standingBlock } from './logic.js';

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

test('every made room can be finished in exactly the rolls it claims', () => {
  for (let seed = 1; seed <= 12; seed++) for (const level of [1, 2, 3, 5, 8, 12, 20, 40]) {
    const room = makeRoom(seed, level);
    const end = solve(newGame(room)).reduce(play, newGame(room));
    assert.ok(isWon(end), `seed ${seed} level ${level}`);
    assert.equal(end.rolls, room.par);
    assert.deepEqual(makeRoom(seed, level), room, 'same seed, same room');
  }
});

test('a hint works from the middle of a room', () => {
  let game = newGame(makeRoom(5, 12));
  for (const dir of 'nesw') game = play(game, dir) ?? game;
  assert.ok(isWon(solve(game).reduce(play, game)));
});

test('a room with no way through is spotted', () => {
  const start = standingBlock(0, 0);
  assert.equal(solve(newGame({ size: 2, holes: [], marks: [{ x: 1, y: 1, face: 0 }], start })), null);
});

test('every room has at least three different sides to collect, and later all six', () => {
  for (const level of [3, 6, 11, 17, 32]) {
    const faces = makeRoom(3, level).marks.map(m => m.face);
    assert.ok(faces.length >= 3);
    assert.equal(new Set(faces).size, faces.length);
  }
  assert.equal(recipe(30).marks, 6);
});

test('you can never get stuck, however much you wander', () => {
  let s = 11;
  for (const level of [1, 6, 14, 30]) {
    let game = newGame(makeRoom(2, level));
    for (let i = 0; i < 60 && !isWon(game); i++) game = play(game, DIRS[(s = (s * 48271) % 2147483647) % 4]) ?? game;
    assert.ok(isWon(solve(game).reduce(play, game)));
  }
});

test('a roll costs a point, a spot pays, and the score stops at zero', () => {
  const east = standingBlock(0, 0).faces.e;
  const room = { size: 4, holes: [], marks: [{ x: 2, y: 0, face: east }], start: standingBlock(0, 0) };
  assert.equal(play(newGame(room, 20), 's').score, 20 - RULES.rollCost);
  assert.equal(play(newGame(room, 20), 'e').score, 20 - RULES.rollCost + RULES.spotPays);
  assert.equal(play(newGame(room, 0), 's').score, 0);
});

test('a cleared room never costs points overall', () => {
  assert.equal(scoreAfter({ score: 12, cameWith: 30 }), 30);
  assert.equal(scoreAfter({ score: 45, cameWith: 30 }), 45);
});

test('even at twice the fewest rolls, a room usually still pays', () => {
  let paid = 0, rooms = 0;
  for (let seed = 1; seed <= 10; seed++) for (const level of [3, 7, 12, 18, 32]) {
    const room = makeRoom(seed, level);
    rooms++;
    if (room.marks.length * RULES.spotPays > room.par * 2 * RULES.rollCost) paid++;
  }
  assert.ok(paid / rooms > 0.9, `${paid} of ${rooms}`);
});

test('practice rooms are short, and the first is a single roll east', () => {
  const rooms = PRACTICE.map((_, i) => makeRoom(1, i + 1));
  assert.deepEqual(solve(newGame(rooms[0])), ['e']);
  assert.ok(rooms[1].par >= 3 && rooms[1].par <= 6, `second takes ${rooms[1].par}`);
});
