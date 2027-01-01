// The block in 3D: its six sides, tipped over an edge as it rolls.
import { FACES, panel, shade, symbol } from './art.js';
import { dims } from './logic.js';

/** The six sides of a block, each as a panel with the way it points. */
function sides({ x, y, faces }) {
  const { w, h, tall } = dims(faces);
  return [
    { id: faces.u, normal: [0, 0, 1], corner: [x, y, tall], u: [1, 0, 0], v: [0, 1, 0], w, h },
    { id: faces.d, normal: [0, 0, -1], corner: [x, y + h, 0], u: [1, 0, 0], v: [0, -1, 0], w, h },
    { id: faces.s, normal: [0, 1, 0], corner: [x, y + h, tall], u: [1, 0, 0], v: [0, 0, -1], w, h: tall },
    { id: faces.n, normal: [0, -1, 0], corner: [x + w, y, tall], u: [-1, 0, 0], v: [0, 0, -1], w, h: tall },
    { id: faces.e, normal: [1, 0, 0], corner: [x + w, y + h, tall], u: [0, -1, 0], v: [0, 0, -1], w: h, h: tall },
    { id: faces.w, normal: [-1, 0, 0], corner: [x, y, tall], u: [0, 1, 0], v: [0, 0, -1], w: h, h: tall },
  ];
}

/** Turn a direction by `angle` as the block tips towards `dir`. */
function tip([x, y, z], dir, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), sign = dir === 'e' || dir === 's' ? 1 : -1;
  return dir === 'e' || dir === 'w'
    ? [x * c + sign * z * s, y, -sign * x * s + z * c]
    : [x, y * c + sign * z * s, -sign * y * s + z * c];
}

/** Draw the block, part way through tipping towards `dir` if given an angle. */
export function drawBlock(ctx, block, dir = 'e', angle = 0) {
  const { w, h } = dims(block.faces);
  // The edge the block tips over.
  const pivot = [block.x + (dir === 'e' ? w : 0), block.y + (dir === 's' ? h : 0), 0];
  const bend = p => tip(p.map((n, i) => n - pivot[i]), dir, angle).map((n, i) => n + pivot[i]);

  for (const side of sides(block)) {
    const [, ny, nz] = tip(side.normal, dir, angle);
    if (ny * 0.6 + nz * 0.8 <= 0.01) continue; // facing away from the camera
    const { color } = FACES[side.id], light = -0.3 * (1 - Math.max(0, nz));
    // Dark rim, pale bevel, shaded body, then a raised symbol.
    panel(ctx, side, shade(color, -0.7), bend);
    panel(ctx, { ...side, inset: 0.04 }, shade(color, Math.max(-0.2, 0.45 + light)), bend);
    panel(ctx, { ...side, inset: 0.09 }, shade(color, light - 0.18), bend);
    panel(ctx, { ...side, w: side.w - 0.04, h: side.h - 0.05, inset: 0.09 }, shade(color, light), bend);
    symbol(ctx, side, side.id, shade(color, -0.65), bend);
  }
}

/** A soft shadow on the floor, spread a little to the right and below. */
export function drawShadow(ctx, block) {
  const { w, h } = dims(block.faces);
  ctx.globalAlpha = 0.28;
  panel(ctx, { corner: [block.x + 0.1, block.y + 0.1, 0], u: [1, 0, 0], v: [0, 1, 0], w: w + 0.06, h: h + 0.1 }, '#22183c');
  ctx.globalAlpha = 1;
}
