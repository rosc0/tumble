// Short-lived sparkle: flying pixels and screen shake. Positions are in art pixels.

let bits = [], jolt = 0;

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

export const shake = amount => { jolt = Math.max(jolt, amount); };
export const busy = () => bits.length > 0 || jolt > 0.2;
export const clear = () => { bits = []; jolt = 0; };

/** Move everything on by `ms` and return how far to nudge the screen. */
export function tick(ms) {
  for (const b of bits) { b.age += ms; b.x += b.vx * ms; b.y += b.vy * ms; b.vy += 0.00022 * ms; }
  bits = bits.filter(b => b.age < b.life);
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
}
