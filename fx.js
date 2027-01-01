// Short-lived sparkle: flying pixels and screen shake. Positions are in art pixels.

let bits = [], notes = [], jolt = 0;

/** Throw pixels out from a spot. */
export function burst(x, y, colors, { count = 12, speed = 1, lift = 1, life = 420 } = {}) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, push = (0.3 + Math.random() * 0.7) * speed;
    bits.push({
      x, y, vx: Math.cos(angle) * push * 0.06, vy: Math.sin(angle) * push * 0.035 - lift * 0.05 * Math.random(),
      size: 1 + Math.floor(Math.random() * 3), color: colors[i % colors.length], life: life * (0.5 + Math.random() * 0.5), age: 0,
    });
  }
}

const GLYPHS = {
  '+': ['...', '.#.', '###', '.#.', '...'], 0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['##.', '.#.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
};

/** Float a number up from a spot, in chunky digits. */
export function note(x, y, text) { notes.push({ x: Math.round(x - text.length * 4), y, text, age: 0 }); }

export const shake = amount => { jolt = Math.max(jolt, amount); };
export const clear = () => { bits = []; notes = []; jolt = 0; };

/** Move everything on by `ms` and return how far to nudge the screen. */
export function tick(ms) {
  for (const b of bits) { b.age += ms; b.x += b.vx * ms; b.y += b.vy * ms; b.vy += 0.00022 * ms; }
  bits = bits.filter(b => b.age < b.life);
  for (const n of notes) n.age += ms;
  notes = notes.filter(n => n.age < 1100);
  jolt *= 0.985 ** ms;
  if (jolt < 0.2) jolt = 0;
  return [Math.round((Math.random() * 2 - 1) * jolt), Math.round((Math.random() * 2 - 1) * jolt)];
}

export function draw(ctx) {
  for (const b of bits) {
    const size = b.age > b.life * 0.6 ? 1 : b.size;
    ctx.fillStyle = b.color;
    ctx.fillRect(Math.round(b.x), Math.round(b.y), size, size);
  }
  for (const { x, y, text, age } of notes) {
    const rise = Math.round(y - 16 * (1 - (1 - age / 1100) ** 2));
    ctx.globalAlpha = Math.min(1, (1100 - age) / 300);
    // A dark copy on every side first, for an outline.
    for (const [dx, dy, color] of [[-1, 0, '#22183c'], [1, 0, '#22183c'], [0, -1, '#22183c'], [0, 1, '#22183c'], [0, 0, '#ffffff']]) {
      ctx.fillStyle = color;
      [...text].forEach((ch, i) => GLYPHS[ch].forEach((row, j) => [...row].forEach((cell, k) => {
        if (cell === '#') ctx.fillRect(x + i * 8 + k * 2 + dx, rise + j * 2 + dy, 2, 2);
      })));
    }
  }
  ctx.globalAlpha = 1;
}
