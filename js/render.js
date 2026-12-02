import { clamp } from './utils.js';
import { loc } from './locales.js';
import { TYPO } from './text.js';
import { drawEmptyBackdrop, drawMediaLayer, drawShades, makeSnapshot } from './media.js';
import { storyAt } from './timeline.js';
import { drawAuthor, drawCaption, drawFloating, drawInterested, drawNav, drawProgress, drawRightPanel, drawTopBar } from './reels.js';
import { drawStoriesUI } from './stories.js';
import { drawSticker } from './stickers.js';

// ============================ 11. Рендерер кадру ============================
export const BASE_W = 375;      // дизайн-ширина кадру в pt
const SHIFT = 50;        // зсув без панелі Interested
// Положення (pt). Нижні елементи — відстань від низу кадру (fb), верхні — від верху.
export const LAYOUT = {
  right: { cx: 344.6, lw: 2.15, heart: 514.6, likes: 484.6, comment: 444, comments: 414.4, repost: 371, reposts: 337.4, share: 296, save: 248.5, saves: 219.5, menu: 178.9 },
  author: { cx: 34.1, fb: 210, d: 36.5, nickX: 60.9, nickUp: 10.2, trackDown: 8.4, noteCx: 66.9, trackX: 77.1, badgeGap: 6.6, badgeD: 10.85, followGap: 14.5, followPad: 9.6, followH: 25.2, followR: 7.5, rowLimit: 318 },
  floating: { cx: 37.8, up: 56, d: 44, heartDx: 18, heartDy: 17.2, heartW: 16.2 },
  caption: { x: 16.6, fb: 172.3, maxW: 280 },
  interested: { fb: 130, h: 32, r: 8, left: [16, 165.5], right: [193.5, 165.5], iconGap: 8.1, groupShift: -3 },
  progress: { fb: 94, x0: 16, x1: 359.4, h: 2 },
  nav: { fb: 47, cx: 187.5 },
  // Група «Reels Friends ●●●» центрована, як в Instagram
  top: { tall: 78, short: 44, plusX: 28, groupCx: 188.2, wordGap: 19.6, minX: 52, avGap: 4.9, avD: 19.9, avStep: 15.65, ring: 1.5 },
};
export const NAV = {
  compact: { w: 279, h: 50.5, step: 52.2, k: 0.836, lw: 1.6, pillW: 60, pillH: 41, av: 20.3 },
  wide: { w: 331.5, h: 59.5, step: 62.2, k: 1, lw: 2.15, pillW: 71, pillH: 40.5, av: 24.8 },
};
// Stories (pt від верху / низу кадру)
export const STORY = {
  barX0: 8, barX1: 367, barH: 2, barGap: 4, topTall: 52, topShort: 9,
  avD: 32, avCx: 26, rowDy: 25, nameX: 49, nameGap: 6, audioUp: 8, audioDown: 8.6, noteCx: 54.6, audioX: 63.5,
  menuCx: 316, closeCx: 351,
  replyX: 12, replyH: 44, replyBottomTall: 30, replyBottomShort: 12,
  heartCx: 309, planeCx: 350,
  bubbleX: 12, bubbleMaxW: 262, bubbleGap: 6, bubbleAbove: 14, bubblePadX: 13, bubblePadY: 8, bubbleLineH: 17.5, bubbleLife: 3.5,
};

export function shadowOn(ctx, R) {
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 2 * R.s;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}
export function shadowOff(ctx) {
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.shadowBlur = 0;
}
export function makeR(st, W, H) {
  const s = W / BASE_W;
  const fam = st.look.font === 'system' ? 'system' : 'inter';
  const L = loc(st.locale);
  const rtl = L.dir === 'rtl' && !!st.rtlMirror;
  return { s, Hp: H / s, W, H, fam, ty: TYPO[fam], st, L, rtl, X: (x) => (rtl ? BASE_W - x : x), tall: H / W >= 2.0 };
}

/**
 * Малює повний кадр (медіа + інтерфейс Reels або Stories).
 * @param ctx  2D-контекст (HTMLCanvas або OffscreenCanvas)
 * @param t    час на таймлайні, с
 * @param st   стан налаштувань
 * @param W,H  розмір кадру в пікселях
 * @param media {layers:[{src,sw,sh,fit,alpha}], total, clipProgress, tl}
 */
export function renderFrame(ctx, t, st, W, H, media = {}) {
  const R = makeR(st, W, H);
  const sh = st.interested.show ? 0 : SHIFT;
  const Y = (fb) => R.Hp - fb;
  const stories = st.mode === 'stories';
  const story = stories ? storyAt(media.tl, t) : null;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if ('filter' in ctx) ctx.filter = 'none';
  shadowOff(ctx);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const layers = media.layers || [];
  if (!layers.length) drawEmptyBackdrop(ctx, W, H);
  for (const L of layers) drawMediaLayer(ctx, L, W, H);
  if (story && story.slide.story?.stickers?.length) {
    ctx.setTransform(R.s, 0, 0, R.s, 0, 0);
    for (const s of story.slide.story.stickers) drawSticker(ctx, R, s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  drawShades(ctx, W, H, clamp(st.look.gradient, 0, 100) / 100, st.mode);
  const snap = makeSnapshot(ctx, W, H, R.s);

  ctx.setTransform(R.s, 0, 0, R.s, 0, 0);
  if (stories) {
    drawStoriesUI(ctx, R, t, media, story, snap);
  } else {
    if (st.topBar.show) drawTopBar(ctx, R);
    drawRightPanel(ctx, R, Y, sh);
    if (st.floating.show) drawFloating(ctx, R, Y, sh, t);
    drawAuthor(ctx, R, Y, sh);
    drawCaption(ctx, R, Y, sh);
    if (st.interested.show) drawInterested(ctx, R, Y, snap);
    drawProgress(ctx, R, Y, t, media);
    drawNav(ctx, R, Y, snap);
  }
  ctx.restore();
}

