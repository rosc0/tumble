// What the game says: what each face and enemy does, and what just happened.
import { DROP, FLAME, HEART, LEAF, MOON, SUN } from './battle.js';
import { FACES } from './art.js';

export const ABILITY = {
  [SUN]: ['Hits everything around you.', 'Hits everything within two tiles.'],
  [MOON]: ['Freezes every enemy for a turn.', 'Freezes every enemy for two turns.'],
  [HEART]: ['Gives a shield that blocks one hit.', 'Shields stack up to two.'],
  [LEAF]: ['Pulls enemies in your rows and columns one tile closer.', 'Pulls them two tiles.'],
  [DROP]: ['Pushes enemies beside you one tile away.', 'Pushes them two tiles.'],
  [FLAME]: ['Burns the first enemy past each end of the block.', 'Burns everything in line with the block.'],
};

export const FOE = {
  crab: 'Crab: walks towards you and pinches the four tiles around it.',
  squid: 'Squid: squirts ink along a whole line.',
  urchin: 'Urchin: stings on the diagonals. Takes two hits, or one squash that costs you a heart.',
};

export const HELP = [
  'Roll onto enemies to squash them.',
  'The face that lands underneath acts. Tap the faces below to see what each one does.',
  'Red tiles get hit after you land.',
  'An outline shows each landing: white means a kill, red means you get hurt.',
  'Push and pull enemies into the water.',
];

/** One line on how a turn went. */
export function report({ crushed, after, spiked, hit, next }, game) {
  const drowned = after.filter(f => f.gone === 'drown').length, struck = after.filter(f => f.gone === 'hit').length;
  const parts = [];
  if (crushed.length) parts.push(crushed.length > 1 ? `Squashed ${crushed.length}!` : `Squashed the ${crushed[0].type}.`);
  if (drowned) parts.push(drowned > 1 ? `Splash! ${drowned} overboard.` : 'Splash! One overboard.');
  if (struck) parts.push(struck > 1 ? `${struck} taken out.` : 'One taken out.');
  if (spiked) parts.push('Ouch, spikes.');
  if (hit) parts.push(next.hearts < game.hearts && !spiked ? 'You got hit.' : 'The shield took a hit.');
  const face = next.block.faces.d;
  return parts.join(' ') || `${FACES[face].name}: ${ABILITY[face][next.upgrades.includes(face) ? 1 : 0]}`;
}
