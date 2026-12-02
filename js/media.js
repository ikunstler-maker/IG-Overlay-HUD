import { clamp, makeCanvas } from './utils.js';

// ======================= 9. Розмиття та медіа-шари =======================
const FILTER_OK = (() => {
  const test = (c) => {
    try {
      const x = c.getContext('2d');
      if (!('filter' in x)) return false;
      x.filter = 'blur(2px)';
      x.fillStyle = '#fff';
      x.fillRect(3, 3, 2, 2);
      x.filter = 'none';
      return x.getImageData(0, 0, 1, 1).data[3] > 0 || x.getImageData(1, 1, 1, 1).data[3] > 0;
    } catch (e) { return false; }
  };
  const a = document.createElement('canvas');
  a.width = a.height = 8;
  const okDom = test(a);
  const okOff = typeof OffscreenCanvas === 'undefined' ? okDom : test(new OffscreenCanvas(8, 8));
  return okDom && okOff;
})();
const SCRATCH = {};
function scratch(name, w, h) {
  let c = SCRATCH[name];
  if (!c) c = SCRATCH[name] = makeCanvas(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

export function drawMediaLayer(ctx, L, W, H) {
  if (!L.src || !L.sw || !L.sh) return;
  ctx.save();
  ctx.globalAlpha = clamp(L.alpha ?? 1, 0, 1);
  if (L.fit === 'contain') {
    // Розмитий фон із того ж кадру
    const f = FILTER_OK ? 10 : 24;
    const bw = Math.max(2, Math.round(W / f)), bh = Math.max(2, Math.round(H / f));
    const b = scratch('contain', bw, bh);
    const bx = b.getContext('2d');
    bx.setTransform(1, 0, 0, 1, 0, 0);
    bx.globalCompositeOperation = 'copy';
    bx.filter = FILTER_OK ? `blur(${(14 * (W / 375) / f).toFixed(2)}px)` : 'none';
    const kc = Math.max(bw / L.sw, bh / L.sh) * 1.15;
    bx.drawImage(L.src, (bw - L.sw * kc) / 2, (bh - L.sh * kc) / 2, L.sw * kc, L.sh * kc);
    bx.filter = 'none';
    bx.globalCompositeOperation = 'source-over';
    ctx.drawImage(b, 0, 0, bw, bh, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, W, H);
    const k = Math.min(W / L.sw, H / L.sh);
    ctx.drawImage(L.src, (W - L.sw * k) / 2, (H - L.sh * k) / 2, L.sw * k, L.sh * k);
  } else {
    const k = Math.max(W / L.sw, H / L.sh);
    ctx.drawImage(L.src, (W - L.sw * k) / 2, (H - L.sh * k) / 2, L.sw * k, L.sh * k);
  }
  ctx.restore();
}
export function drawEmptyBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d1d1f');
  g.addColorStop(1, '#141414');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// Зменшена розмита копія кадру — фон для «скляних» елементів (навігація, кнопки Interested).
export function makeSnapshot(ctx, W, H, s) {
  const f = FILTER_OK ? 8 : 20;
  const w = Math.max(2, Math.round(W / f)), h = Math.max(2, Math.round(H / f));
  const c = scratch('snap', w, h);
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'copy';
  x.filter = FILTER_OK ? `blur(${(7 * s / f).toFixed(2)}px)` : 'none';
  x.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w, h);
  x.filter = 'none';
  x.globalCompositeOperation = 'source-over';
  return c;
}

export function drawShades(ctx, W, H, k, mode) {
  if (k <= 0) return;
  const c = mode === 'stories'
    ? { top: 0.17, topA: 0.38, bot: 0.26, botA: 0.5 }
    : { top: 0.15, topA: 0.25, bot: 0.35, botA: 0.4 };
  const y0 = H * (1 - c.bot);
  let g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, `rgba(0,0,0,${(c.botA * k * 0.55).toFixed(4)})`);
  g.addColorStop(1, `rgba(0,0,0,${(c.botA * k).toFixed(4)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, H - y0);
  const y1 = H * c.top;
  g = ctx.createLinearGradient(0, 0, 0, y1);
  g.addColorStop(0, `rgba(0,0,0,${(c.topA * k).toFixed(4)})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, y1);
}

