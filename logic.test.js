import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, dims, fits, footprint, isWon, makeRoom, newGame, play, recipe, roll, scoreRoom, solve, standingBlock } from './logic.js';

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

test('levels get longer and busier, then level off', () => {
  assert.ok(recipe(1).par < recipe(10).par && recipe(10).par < recipe(20).par);
  assert.ok(recipe(1).marks < recipe(12).marks);
  assert.deepEqual(recipe(60), recipe(600));
});

test('fewer rolls score more, and hints and streaks count', () => {
  const room = { par: 10 }, calm = { streak: 0, hinted: false };
  const points = (rolls, more) => scoreRoom({ room, rolls }, { ...calm, ...more }).points;
  assert.ok(points(10) > points(12) && points(12) > points(30));
  assert.equal(points(30), points(99), 'always worth finishing');
  assert.ok(points(10, { streak: 3 }) > points(10));
  assert.equal(scoreRoom({ room, rolls: 10 }, { streak: 3, hinted: true }).streak, 0);
});
