import { TAU, clamp, easeOut, hash01, hashStr } from './utils.js';
import { formatAgo } from './locales.js';
import { drawText, fitText, fontStr, measure, scriptOf, visW, wrapLines } from './text.js';
import { ICON, SICON, rrect, strokeIcon } from './icons.js';
import { NOTE_LEFT, drawAvatar, drawGlassesLine } from './avatars.js';
import { BASE_W, STORY, shadowOff, shadowOn } from './render.js';
import { drawVerified, glassFill } from './reels.js';

// ------------------------------ Stories ------------------------------
export function storyGeom(R) {
  const S = STORY, sb = R.st.stories;
  const barsTop = (R.tall ? S.topTall : S.topShort) + sb.topOffset;
  const bottom = R.tall ? S.replyBottomTall : S.replyBottomShort;
  const replyCy = R.Hp - bottom - S.replyH / 2;
  const stackBottom = (sb.reply ? replyCy - S.replyH / 2 : R.Hp - bottom) - S.bubbleAbove;
  return { barsTop, rowCy: barsTop + S.barH + S.rowDy, replyCy, stackBottom };
}
/** Сегменти прогресу (LTR-координати) з урахуванням «пустих» сегментів. */
export function storySegments(R, tl, story) {
  const S = STORY, sb = R.st.stories;
  const nMedia = Math.max(1, tl?.items.length || 0);
  const n = sb.dummyBefore + nMedia + sb.dummyAfter;
  // Проміжки займають не більше 30 % ширини — навіть із багатьма сегментами ширина лишається додатною
  const gap = n > 1 ? Math.min(S.barGap, (S.barX1 - S.barX0) * 0.3 / (n - 1)) : 0;
  const w = (S.barX1 - S.barX0 - gap * (n - 1)) / n;
  const cur = story ? story.index : -1;
  const frac = story ? clamp(story.local / story.len, 0, 1) : 0;
  const segs = [];
  for (let i = 0; i < n; i++) {
    const j = i - sb.dummyBefore;
    let fill = 0, media = -1;
    if (i < sb.dummyBefore) fill = 1;
    else if (j < nMedia) { media = j; fill = j < cur ? 1 : j === cur ? frac : 0; }
    segs.push({ x: S.barX0 + i * (w + gap), w, fill, media });
  }
  return segs;
}
function storyBubbles(R, story) {
  if (!story) return [];
  const ss = story.slide.story;
  if (!ss || !ss.reactions) return [];
  const list = ss.comments.filter((c) => (c.text || '').trim());
  if (!list.length) return [];
  const every = R.st.stories.every, life = STORY.bubbleLife;
  const seed = hashStr(story.slide.id);
  const out = [];
  let t0 = 0.5;
  for (let k = 0; t0 <= story.local && t0 < story.len && k < 1000; k++) {
    const age = story.local - t0;
    if (age < life) out.push({ text: list[k % list.length].text, age });
    t0 += every * (0.8 + 0.4 * hash01(seed + k));
  }
  return out;
}

export function drawStoriesUI(ctx, R, t, media, story, snap) {
  const S = STORY, st = R.st, sb = st.stories, L = R.L, fam = R.fam;
  const g = storyGeom(R);

  // Сегменти прогресу
  for (const seg of storySegments(R, media.tl, story)) {
    const left = R.rtl ? BASE_W - seg.x - seg.w : seg.x;
    const p = new Path2D();
    rrect(p, left, g.barsTop, seg.w, S.barH, S.barH / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill(p);
    if (seg.fill > 0) {
      const fw = Math.max(S.barH, seg.w * seg.fill);
      const f = new Path2D();
      rrect(f, R.rtl ? left + seg.w - fw : left, g.barsTop, fw, S.barH, S.barH / 2);
      ctx.fillStyle = '#fff';
      ctx.fill(f);
    }
  }

  // Шапка: аватарка, нікнейм, час, трек, «⋯» і «✕»
  const ss = story?.slide.story;
  const cy = g.rowCy;
  drawAvatar(ctx, 'author', R.X(S.avCx), cy, S.avD, st);
  const lineOn = !!(ss && ss.showAudio);
  const glasses = lineOn && ss.lineKind === 'glasses';
  const audioTxt = lineOn && !glasses ? ((ss.audioText || '').trim() || L.s.originalAudio) : '';
  const nameCy = lineOn ? cy - S.audioUp : cy;
  const fontN = fontStr(fam, ...R.ty.sName), fontTm = fontStr(fam, ...R.ty.sTime), fontA = fontStr(fam, ...R.ty.sAudio);
  const timeTxt = formatAgo(ss ? ss.timeValue : 9, ss ? ss.timeUnit : 'h', st.locale);
  const rightLimit = sb.menu ? S.menuCx - 20 : 362;
  const badge = st.author.verified ? 4 + 10.85 : 0;
  const nick = fitText(fontN, st.author.nickname || 'username', rightLimit - S.nameX - S.nameGap - visW(measure(fontTm, timeTxt)) - badge, '…');
  shadowOn(ctx, R);
  const nm = drawText(ctx, nick, R.X(S.nameX), nameCy, fam, R.ty.sName, { rtl: R.rtl });
  let xx = S.nameX + visW(nm);
  if (st.author.verified) { drawVerified(ctx, R.X(xx + 4 + 5.4), nameCy, 10.85); xx += badge; }
  drawText(ctx, timeTxt, R.X(xx + S.nameGap), nameCy, fam, R.ty.sTime, { rtl: R.rtl, dir: L.dir, script: scriptOf(nick), color: 'rgba(255,255,255,0.72)' });
  if (glasses) drawGlassesLine(ctx, R, S.noteCx - NOTE_LEFT * 0.92, cy + S.audioDown, S.audioX - S.noteCx - 5.4 * 0.92, fam, R.ty.sAudio, rightLimit, 0.95);
  else if (audioTxt) {
    ctx.save();
    ctx.translate(R.X(S.noteCx), cy + S.audioDown);
    ctx.scale(0.92, 0.92);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill(ICON.note);
    ctx.restore();
    drawText(ctx, fitText(fontA, audioTxt, rightLimit - S.audioX, '…'), R.X(S.audioX), cy + S.audioDown, fam, R.ty.sAudio, { rtl: R.rtl, color: 'rgba(255,255,255,0.95)' });
  }
  if (sb.menu) {
    ctx.fillStyle = '#fff';
    for (const dx of [-6.2, 0, 6.2]) { ctx.beginPath(); ctx.arc(R.X(S.menuCx) + dx, cy, 1.9, 0, TAU); ctx.fill(); }
    strokeIcon(ctx, SICON.close, R.X(S.closeCx), cy, 2.1);
  }
  shadowOff(ctx);

  // Коментарі-бульбашки (розклад і анімація залежать лише від t)
  const bubbles = storyBubbles(R, story);
  if (bubbles.length) {
    const font = fontStr(fam, ...R.ty.sBubble);
    let cursor = g.stackBottom;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      const lines = wrapLines(font, b.text, S.bubbleMaxW - 2 * S.bubblePadX, 4);
      const tw = Math.max(...lines.map((l) => visW(measure(font, l))), 4);
      const w = tw + 2 * S.bubblePadX, h = lines.length * S.bubbleLineH + 2 * S.bubblePadY;
      const p = b.age / S.bubbleLife;
      let alpha = 1, ty = 0, sc = 1;
      if (p < 0.1) { const k = p / 0.1; alpha = k; ty = 16 * (1 - k); sc = 0.9 + 0.1 * k; }
      else if (p < 0.8) ty = -8 * ((p - 0.1) / 0.7);
      else { const k = (p - 0.8) / 0.2; alpha = 1 - k; ty = -8 - 16 * k; }
      const enter = easeOut(p / 0.1);
      const top = cursor - h + ty;
      const left = R.rtl ? BASE_W - S.bubbleX - w : S.bubbleX;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(left + w / 2, top + h / 2);
      ctx.scale(sc, sc);
      ctx.translate(-(left + w / 2), -(top + h / 2));
      const path = new Path2D();
      rrect(path, left, top, w, h, Math.min(h / 2, 18));
      glassFill(ctx, R, snap, path, ['rgba(30,30,30,0.7)']);
      // Кожен рядок вирівнюється за напрямом свого абзацу (природне вирівнювання iOS)
      lines.forEach((ln, li) => {
        const dir = lines.dirs[li], rtlLine = dir === 'rtl';
        drawText(ctx, ln, rtlLine ? left + w - S.bubblePadX : left + S.bubblePadX,
          top + S.bubblePadY + S.bubbleLineH * (li + 0.5), fam, R.ty.sBubble, { rtl: rtlLine, dir });
      });
      ctx.restore();
      cursor -= (h + S.bubbleGap) * enter;
    }
  }

  // Поле відповіді
  if (sb.reply) {
    const icons = (sb.heart ? 1 : 0) + (sb.share ? 1 : 0);
    const right = icons === 2 ? 284 : icons === 1 ? 325 : 363;
    const x = S.replyX, w = right - x, y = g.replyCy - S.replyH / 2;
    const left = R.rtl ? BASE_W - x - w : x;
    const p = new Path2D();
    rrect(p, left + 0.5, y + 0.5, w - 1, S.replyH - 1, (S.replyH - 1) / 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke(p);
    const fontR = fontStr(fam, ...R.ty.sReply);
    const txt = fitText(fontR, (sb.replyText || '').trim() || L.s.sendMessage, w - 32, '…');
    shadowOn(ctx, R);
    drawText(ctx, txt, R.X(x + 16), g.replyCy, fam, R.ty.sReply, { rtl: R.rtl, color: 'rgba(255,255,255,0.9)' });
    const slots = [];
    if (sb.share) slots.push(['share', S.planeCx]);
    if (sb.heart) slots.push(['heart', sb.share ? S.heartCx : S.planeCx]);
    for (const [kind, ix] of slots) {
      if (kind === 'heart') strokeIcon(ctx, ICON.heart, R.X(ix), g.replyCy, 2, 0.95);
      else strokeIcon(ctx, ICON.plane, R.X(ix), g.replyCy, 2, 1.04, '#fff', R.rtl);
    }
    shadowOff(ctx);
  }
}

