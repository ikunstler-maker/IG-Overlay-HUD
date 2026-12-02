import { TAU } from './utils.js';

// ============================== 7. Іконки (Path2D) ==============================
export function rrect(p, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r);
  p.lineTo(x + w, y + h - r); p.arcTo(x + w, y + h, x + w - r, y + h, r);
  p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
  p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r);
  p.closePath();
}
function rpoly(p, pts, radii) {
  const n = pts.length;
  const r = (i) => (Array.isArray(radii) ? radii[i] : radii);
  p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const c = pts[i], nx = pts[(i + 1) % n];
    p.arcTo(c[0], c[1], nx[0], nx[1], r(i));
  }
  p.closePath();
}
function poly(p, pts) {
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
}

export const ICON = (() => {
  const D = (d, cx = 0, cy = 0, k = 1) => ({ path: typeof d === 'string' ? new Path2D(d) : d, cx, cy, k });
  const HEART = 'M0 10.48C-1.6 9.3-11.93 2.6-11.93-3.7C-11.93-7.9-9.1-10.48-6-10.48C-3.3-10.48-1.3-8.6 0-6.2C1.3-8.6 3.3-10.48 6-10.48C9.1-10.48 11.93-7.9 11.93-3.7C11.93 2.6 1.6 9.3 0 10.48Z';
  const share = new Path2D();
  rpoly(share, [[-12.6, -9.8], [12.1, -9.8], [0.3, 11.6], [-4.3, -0.5]], [1.6, 1.6, 1.4, 0.6]);
  share.moveTo(-4.3, -0.5); share.lineTo(5.8, -5.8);

  const create = new Path2D();
  rrect(create, -10.1, -10.1, 20.2, 20.2, 5.4);
  create.moveTo(-5, 0); create.lineTo(5, 0); create.moveTo(0, -5); create.lineTo(0, 5);

  // Reels: заповнений заокруглений квадрат із «вирізаним» Play (evenodd)
  const reelsSquare = new Path2D();
  rrect(reelsSquare, -10.95, -10.95, 21.9, 21.9, 6.3);
  rpoly(reelsSquare, [[-3.7, -4.9], [5.3, 0], [-3.7, 4.9]], 1.15);

  // Reels: хлопавка (як на reels-1). Задано в «широкому» масштабі.
  const c = 1 / 0.836;
  const sc = (pts) => pts.map(([x, y]) => [x * c, y * c]);
  const clapOuter = new Path2D();
  rrect(clapOuter, -9.2 * c, -9.3 * c, 18.4 * c, 18.9 * c, 4.2 * c);
  const clapFill = new Path2D();
  for (const pts of [
    [[-9.2, -9.3], [-4.85, -9.3], [-2.85, -5.0], [-9.2, -5.0]],
    [[-3.6, -9.3], [1.15, -9.3], [3.15, -5.0], [-1.6, -5.0]],
    [[2.4, -9.3], [9.2, -9.3], [9.2, -5.0], [4.4, -5.0]],
  ]) poly(clapFill, sc(pts));
  clapFill.rect(-9.2 * c, -3.6 * c, 18.4 * c, 13.3 * c);
  rpoly(clapFill, sc([[-2.1, -0.6], [4.3, 2.55], [-2.1, 5.7]]), 0.8 * c);

  // Нотка (♫) для рядка треку
  const note = new Path2D();
  poly(note, [[-3.0, -3.95], [5.2, -5.6], [5.2, -3.7], [-3.0, -2.05]]);
  note.rect(-3.0, -3.9, 1.1, 7.4);
  note.rect(4.1, -5.2, 1.1, 7.6);
  note.ellipse(-3.75, 3.55, 2.05, 1.65, -0.35, 0, TAU);
  note.ellipse(3.35, 2.3, 2.05, 1.65, -0.35, 0, TAU);

  return {
    heart: D(HEART),
    heartFill: new Path2D(HEART),
    comment: D('M20.656 17.008a9.993 9.993 0 1 0-3.59 3.615L22 22Z', 12, 12, 1.0925),
    repost: D('M-9.875 2V-5.75Q-9.875-9.25-6.375-9.25H4.95M0.65-13.3L4.95-9.25L0.65-5.2M9.875-2V5.75Q9.875 9.25 6.375 9.25H-4.95M-0.65 13.3L-4.95 9.25L-0.65 5.2'),
    share: D(share),
    save: D('M20 21L12 13.44L4 21V3H20Z', 12, 12, 1.137),
    menu: D('M-8.75-4.05H8.75M-8.75 4.05H2.65'),
    home: D('M22 23h-6.001a1 1 0 0 1-1-1v-5.455a2.997 2.997 0 1 0-5.993 0V22a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V11.543a1.002 1.002 0 0 1 .31-.724l10-9.543a1.001 1.001 0 0 1 1.38 0l10 9.543a1.002 1.002 0 0 1 .31.724V22a1 1 0 0 1-1 1Z', 12, 12, 0.898),
    search: D('M19 10.5A8.5 8.5 0 1 1 10.5 2a8.5 8.5 0 0 1 8.5 8.5ZM16.511 16.511L22 22', 12, 12, 0.9875),
    plane: D('M11.698 20.334L22 3.001H2L9.218 10.084ZM22 3.001L9.218 10.084', 12, 11.667, 1.015),
    create: D(create),
    x: D('M-3.98-3.98L3.98 3.98M-3.98 3.98L3.98-3.98'),
    check: D('M-4.57-0.15L-1.52 3L4.58-3.05'),
    plus: D('M-9.15 0H9.15M0-9.15V9.15'),
    reelsSquare, clapOuter, clapFill, note,
  };
})();

// Іконки Stories (лінк, хрестик, ручка обертання)
export const SICON = {
  link: new Path2D('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'),
  close: { path: new Path2D('M-7.2-7.2L7.2 7.2M-7.2 7.2L7.2-7.2'), cx: 0, cy: 0, k: 1 },
  rotate: new Path2D('M4.6-2.2A5 5 0 1 0 5 1.8M5.2-5.4V-1.9H1.7'),
};

/** flip — дзеркально по горизонталі (напрямні іконки в RTL-макеті). */
export function strokeIcon(ctx, def, x, y, lw, scale = 1, color = '#fff', flip = false) {
  const k = def.k * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -k : k, k);
  if (def.cx || def.cy) ctx.translate(-def.cx, -def.cy);
  ctx.lineWidth = lw / k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke(def.path);
  ctx.restore();
}

