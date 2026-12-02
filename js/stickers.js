import { TAU } from './utils.js';
import { drawText, fitText, fontStr, measure, visW, wrapLines } from './text.js';
import { SICON, rrect } from './icons.js';
import { drawAvatar } from './avatars.js';
import { BASE_W, shadowOff } from './render.js';

// ------------------------------ Стікери ------------------------------
const STK = {
  link: { font: [700, 16.5], padX: 11, icon: 17, gap: 6, h: 36, r: 8 },
  question: { w: 224, padX: 14, padTop: 30, padBottom: 14, avD: 42, prompt: [600, 15.5], lh: 19.5, gap: 11, inputH: 34, input: [500, 13], r: 15 },
  answer: { w: 224, padX: 14, padY: 11, prompt: [600, 12.5], plh: 16, answer: [600, 14.5], alh: 18.5, padB: 14, r: 15 },
  text: { font: [800, 25], lh: 30, maxW: 250, padX: 12, padY: 8, r: 8 },
};
export const ANSWER_THEMES = {
  cyan: ['#00d2ff', '#3a7bd5', '#0072ff'],
  pink: ['#ff0844', '#ffb199', '#ff0844'],
  dark: ['#434343', '#000000', '#434343'],
  green: ['#11998e', '#38ef7d', '#11998e'],
};
function hexA(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(0,0,0,${a})`;
  const v = parseInt(m[1], 16);
  return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
}
/** Розміри стікера (локальні pt при масштабі 1): w, h, top (верх обвідки) і розкладені рядки. */
function stickerLayout(R, s) {
  const fam = R.fam;
  if (s.type === 'link') {
    const K = STK.link;
    const txt = (s.text || '').trim() || 'LINK';
    const tw = visW(measure(fontStr(fam, ...K.font), txt));
    const w = 2 * K.padX + K.icon + K.gap + tw;
    return { w, h: K.h, top: -K.h / 2, txt };
  }
  if (s.type === 'question') {
    const K = STK.question;
    const lines = wrapLines(fontStr(fam, ...K.prompt), (s.prompt || '').trim() || R.L.s.askQuestion, K.w - 2 * K.padX, 5);
    const h = K.padTop + lines.length * K.lh + K.gap + K.inputH + K.padBottom;
    return { w: K.w, h, top: -h / 2 - K.avD / 2, lines };
  }
  if (s.type === 'answer') {
    const K = STK.answer;
    const pl = wrapLines(fontStr(fam, ...K.prompt), (s.prompt || '').trim() || ' ', K.w - 2 * K.padX, 4);
    const al = wrapLines(fontStr(fam, ...K.answer), (s.answer || '').trim() || ' ', K.w - 2 * K.padX, 6);
    const topH = 2 * K.padY + pl.length * K.plh;
    const h = topH + 2 * K.padB + al.length * K.alh;
    return { w: K.w, h, top: -h / 2, pl, al, topH };
  }
  const K = STK.text;
  const font = fontStr(fam, ...K.font);
  const lines = wrapLines(font, (s.text || '').trim() || ' ', K.maxW, 10);
  const tw = Math.max(...lines.map((l) => visW(measure(font, l))), 10);
  const bg = s.textBgStyle && s.textBgStyle !== 'none';
  const w = tw + (bg ? 2 * K.padX : 0), h = lines.length * K.lh + (bg ? 2 * K.padY : 0);
  return { w, h, top: -h / 2, lines, bg };
}
export function stickerCenter(R, s) { return { x: s.x * BASE_W, y: s.y * R.Hp }; }

export function drawSticker(ctx, R, s) {
  const fam = R.fam;
  const lay = stickerLayout(R, s);
  const c = stickerCenter(R, s);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate((s.rotation || 0) * Math.PI / 180);
  ctx.scale(s.scale || 1, s.scale || 1);
  const w = lay.w, h = lay.h;
  ctx.shadowColor = 'rgba(0,0,0,0.18)';
  ctx.shadowBlur = 6 * R.s;
  ctx.shadowOffsetY = 2 * R.s;
  if (s.type === 'link') {
    const K = STK.link;
    const p = new Path2D();
    rrect(p, -w / 2, -h / 2, w, h, K.r);
    ctx.fillStyle = s.bgColor || '#ffffff';
    ctx.fill(p);
    shadowOff(ctx);
    ctx.save();
    const ix = -w / 2 + K.padX + K.icon / 2;
    ctx.translate(ix, 0);
    ctx.scale(K.icon / 24, K.icon / 24);
    ctx.translate(-12, -12);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color || '#0072ff';
    ctx.stroke(SICON.link);
    ctx.restore();
    drawText(ctx, lay.txt, -w / 2 + K.padX + K.icon + K.gap, 0, fam, K.font, { color: s.color || '#0072ff' });
  } else if (s.type === 'question') {
    const K = STK.question;
    const p = new Path2D();
    rrect(p, -w / 2, -h / 2, w, h, K.r);
    ctx.fillStyle = '#fff';
    ctx.fill(p);
    shadowOff(ctx);
    const top = -h / 2;
    ctx.beginPath();
    ctx.arc(0, top, K.avD / 2 + 3, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
    drawAvatar(ctx, 'author', 0, top, K.avD, R.st);
    let y = top + K.padTop;
    lay.lines.forEach((ln, i) => { drawText(ctx, ln, 0, y + K.lh / 2, fam, K.prompt, { align: 'center', color: '#000', dir: lay.lines.dirs[i] }); y += K.lh; });
    y += K.gap;
    const ip = new Path2D();
    rrect(ip, -w / 2 + K.padX, y, w - 2 * K.padX, K.inputH, 9);
    ctx.fillStyle = '#e5e5ea';
    ctx.fill(ip);
    drawText(ctx, fitText(fontStr(fam, ...K.input), R.L.s.typeSomething, w - 2 * K.padX - 16, '…'), 0, y + K.inputH / 2, fam, K.input, { align: 'center', color: '#8e8e93', dir: R.L.dir });
  } else if (s.type === 'answer') {
    const K = STK.answer;
    const th = ANSWER_THEMES[s.theme] || ANSWER_THEMES.cyan;
    const card = new Path2D();
    rrect(card, -w / 2, -h / 2, w, h, K.r);
    ctx.fillStyle = '#fff';
    ctx.fill(card);
    shadowOff(ctx);
    ctx.save();
    ctx.clip(card);
    const gr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    gr.addColorStop(0, th[0]);
    gr.addColorStop(1, th[1]);
    ctx.fillStyle = gr;
    ctx.fillRect(-w / 2, -h / 2, w, lay.topH);
    ctx.restore();
    let y = -h / 2 + K.padY;
    lay.pl.forEach((ln, i) => { drawText(ctx, ln, 0, y + K.plh / 2, fam, K.prompt, { align: 'center', dir: lay.pl.dirs[i] }); y += K.plh; });
    y = -h / 2 + lay.topH + K.padB;
    lay.al.forEach((ln, i) => { drawText(ctx, ln, 0, y + K.alh / 2, fam, K.answer, { align: 'center', color: th[2], dir: lay.al.dirs[i] }); y += K.alh; });
  } else {
    const K = STK.text;
    if (lay.bg) {
      const p = new Path2D();
      rrect(p, -w / 2, -h / 2, w, h, K.r);
      ctx.fillStyle = s.textBgStyle === 'translucent' ? hexA(s.bgColor, 0.5) : (s.bgColor || '#000');
      ctx.fill(p);
    }
    if (!lay.bg) { ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 3 * R.s; ctx.shadowOffsetY = 0; }
    else shadowOff(ctx);
    let y = -h / 2 + (lay.bg ? K.padY : 0);
    lay.lines.forEach((ln, i) => { drawText(ctx, ln, 0, y + K.lh / 2, fam, K.font, { align: 'center', color: s.color || '#fff', dir: lay.lines.dirs[i] }); y += K.lh; });
  }
  ctx.restore();
}

/** Координати ручки обертання/масштабу (pt кадру). */
export function stickerHandle(R, s, lay = stickerLayout(R, s)) {
  const c = stickerCenter(R, s);
  const a = (s.rotation || 0) * Math.PI / 180, k = s.scale || 1;
  const lx = (lay.w / 2 + 6) * k, ly = (lay.top + (lay.h + (s.type === 'question' ? STK.question.avD / 2 : 0)) + 6) * k;
  return { x: c.x + lx * Math.cos(a) - ly * Math.sin(a), y: c.y + lx * Math.sin(a) + ly * Math.cos(a) };
}
/** Чи потрапляє точка (pt кадру) у стікер. */
export function stickerHit(R, s, px, py, lay = stickerLayout(R, s)) {
  const c = stickerCenter(R, s);
  const a = -(s.rotation || 0) * Math.PI / 180, k = s.scale || 1;
  const dx = px - c.x, dy = py - c.y;
  const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / k, ly = (dx * Math.sin(a) + dy * Math.cos(a)) / k;
  const bottom = lay.top + lay.h + (s.type === 'question' ? STK.question.avD / 2 : 0);
  return lx >= -lay.w / 2 - 6 && lx <= lay.w / 2 + 6 && ly >= lay.top - 6 && ly <= bottom + 6;
}
/** Рамка вибраного стікера — малюється лише в прев'ю, у кадр не потрапляє. */
export function drawStickerSelection(ctx, R, s) {
  const lay = stickerLayout(R, s);
  const c = stickerCenter(R, s);
  const k = s.scale || 1;
  const bottom = lay.top + lay.h + (s.type === 'question' ? STK.question.avD / 2 : 0);
  ctx.save();
  ctx.setTransform(R.s, 0, 0, R.s, 0, 0);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate((s.rotation || 0) * Math.PI / 180);
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 2 * R.s;
  ctx.strokeRect((-lay.w / 2 - 6) * k, (lay.top - 6) * k, (lay.w + 12) * k, (bottom - lay.top + 12) * k);
  ctx.restore();
  const hnd = stickerHandle(R, s, lay);
  ctx.beginPath();
  ctx.arc(hnd.x, hnd.y, 11, 0, TAU);
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 3 * R.s;
  ctx.fill();
  shadowOff(ctx);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e1306c';
  ctx.stroke();
  ctx.translate(hnd.x, hnd.y);
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(SICON.rotate);
  ctx.restore();
}

