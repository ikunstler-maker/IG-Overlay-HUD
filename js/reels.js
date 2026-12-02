import { TAU, clamp } from './utils.js';
import { formatCount } from './locales.js';
import { drawText, fitText, fontStr, measure, visW } from './text.js';
import { ICON, rrect, strokeIcon } from './icons.js';
import { GLASSES, NOTE_LEFT, drawAvatar, drawGlassesLine } from './avatars.js';
import { BASE_W, LAYOUT, NAV, shadowOff, shadowOn } from './render.js';

// ------------------------------ Reels ------------------------------
export function drawTopBar(ctx, R) {
  const { st, fam, L } = R;
  const T = LAYOUT.top;
  const cy = (R.tall ? T.tall : T.short) + st.topBar.offset;
  const font = fontStr(fam, ...R.ty.top);
  const wR = visW(measure(font, L.s.reels)), wF = visW(measure(font, L.s.friends));
  const n = clamp(st.topBar.friends, 1, 3);
  const avW = T.avD + (n - 1) * T.avStep;
  const group = wR + T.wordGap + wF + T.avGap + avW;
  const x0 = Math.max(T.minX, T.groupCx - group / 2);
  const fx = x0 + wR + T.wordGap;
  shadowOn(ctx, R);
  strokeIcon(ctx, ICON.plus, R.X(T.plusX), cy, 2);
  drawText(ctx, L.s.reels, R.X(x0), cy, fam, R.ty.top, { rtl: R.rtl, dir: L.dir });
  drawText(ctx, L.s.friends, R.X(fx), cy, fam, R.ty.top, { rtl: R.rtl, dir: L.dir, color: 'rgba(255,255,255,0.5)' });
  shadowOff(ctx);
  const first = fx + wF + T.avGap + T.avD / 2;
  const order = n === 3 ? [0, 2, 1] : n === 2 ? [0, 1] : [0];
  for (const i of order) {
    const cx = R.X(first + i * T.avStep);
    ctx.beginPath();
    ctx.arc(cx, cy, T.avD / 2 + T.ring, 0, TAU);
    ctx.fillStyle = '#000';
    ctx.fill();
    drawAvatar(ctx, 'friend' + (i + 1), cx, cy, T.avD, st);
  }
}

export function drawRightPanel(ctx, R, Y, sh) {
  const P = LAYOUT.right, S = R.st.stats, code = R.st.locale;
  const cx = R.X(P.cx);
  const maxW = 2 * (BASE_W - P.cx - 2.5);
  const label = (txt, fb) => {
    let ty = R.ty.label;
    const w = visW(measure(fontStr(R.fam, ...ty), txt));
    if (w > maxW) {
      ty = [ty[0], ty[1] * Math.max(0.78, maxW / w)];
      txt = fitText(fontStr(R.fam, ...ty), txt, maxW, '…');
    }
    drawText(ctx, txt, cx, Y(fb - sh), R.fam, ty, { align: 'center', dir: R.L.dir });
  };
  const f = R.rtl;
  shadowOn(ctx, R);
  strokeIcon(ctx, ICON.heart, cx, Y(P.heart - sh), P.lw);
  label(S.hideLikes ? R.L.s.likes : formatCount(S.likes, code), P.likes);
  strokeIcon(ctx, ICON.comment, cx, Y(P.comment - sh), P.lw, 1, '#fff', f);
  label(formatCount(S.comments, code), P.comments);
  strokeIcon(ctx, ICON.repost, cx, Y(P.repost - sh), P.lw, 1, '#fff', f);
  label(formatCount(S.reposts, code), P.reposts);
  strokeIcon(ctx, ICON.share, cx, Y(P.share - sh), P.lw, 1, '#fff', f);
  strokeIcon(ctx, ICON.save, cx, Y(P.save - sh), P.lw);
  label(formatCount(S.saves, code), P.saves);
  strokeIcon(ctx, ICON.menu, cx, Y(P.menu - sh), 2, 1, '#fff', f);
  shadowOff(ctx);
}

function drawHeartBadge(ctx, R, cx, cy, w) {
  const k = w / 23.86;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  const g = ctx.createLinearGradient(0, -10.5, 0, 10.5);
  g.addColorStop(0, '#FF5A8A');
  g.addColorStop(1, '#FF2D55');
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 2 * R.s;
  ctx.fillStyle = g;
  ctx.fill(ICON.heartFill);
  shadowOff(ctx);
  const hl = ctx.createRadialGradient(-5.5, -6, 0.5, -5.5, -6, 6);
  hl.addColorStop(0, 'rgba(255,255,255,0.35)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl;
  ctx.fill(ICON.heartFill);
  ctx.restore();
}

export function drawFloating(ctx, R, Y, sh, t) {
  const F = LAYOUT.floating;
  // «Плавання на місці» — лише від t
  const dx = 1.5 * Math.sin(TAU * t / 4.3);
  const cy = Y(LAYOUT.author.fb + F.up - sh) + 3 * Math.sin(TAU * t / 3);
  drawAvatar(ctx, 'floating', R.X(F.cx + dx), cy, F.d, R.st);
  drawHeartBadge(ctx, R, R.X(F.cx + dx + F.heartDx), cy + F.heartDy, F.heartW);
}

export function drawVerified(ctx, cx, cy, d) {
  const N = 16, ro = d / 2, ri = ro * 0.84;
  const p = new Path2D();
  for (let i = 0; i < N * 2; i++) {
    const a = (i / (N * 2)) * TAU - Math.PI / 2;
    const r = i % 2 ? ri : ro;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i) p.lineTo(x, y); else p.moveTo(x, y);
  }
  p.closePath();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.lineWidth = d * 0.06;
  ctx.fill(p);
  ctx.stroke(p);
  const k = d / 12.2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.beginPath();
  ctx.moveTo(cx - 2.5 * k, cy + 0.1 * k);
  ctx.lineTo(cx - 0.85 * k, cy + 1.75 * k);
  ctx.lineTo(cx + 2.6 * k, cy - 1.7 * k);
  ctx.strokeStyle = 'rgba(0,0,0,0.92)';
  ctx.lineWidth = 1.3 * k;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

export function drawAuthor(ctx, R, Y, sh) {
  const A = LAYOUT.author, st = R.st, fam = R.fam, L = R.L;
  const cy = Y(A.fb - sh);
  drawAvatar(ctx, 'author', R.X(A.cx), cy, A.d, st);

  const trackOn = st.track.show;
  const nickCy = trackOn ? cy - A.nickUp : cy;
  const trackCy = cy + A.trackDown;
  const fontN = fontStr(fam, ...R.ty.nick);
  const fontT = fontStr(fam, ...R.ty.track);
  const fontF = fontStr(fam, ...R.ty.follow);
  const followOn = st.author.follow;
  const followTxt = L.s.follow;
  const followW = visW(measure(fontF, followTxt)) + 2 * A.followPad;
  const rowMax = followOn ? A.rowLimit - A.followGap - followW : A.rowLimit;

  const badgeW = st.author.verified ? A.badgeGap + A.badgeD : 0;
  const nick = fitText(fontN, st.author.nickname || 'username', rowMax - A.nickX - badgeW, '…');
  let rowRight = A.nickX + visW(measure(fontN, nick)) + badgeW;
  let track = '';
  const glasses = trackOn && st.track.kind === 'glasses';
  const glLeft = A.noteCx - NOTE_LEFT, glGap = A.trackX - A.noteCx - 5.4;   // той самий проміжок, що між нотою й текстом
  if (glasses) {
    const tx = glLeft + GLASSES.w + glGap;
    rowRight = Math.max(rowRight, tx + Math.min(visW(measure(fontT, GLASSES.text)), rowMax - tx));
  } else if (trackOn) {
    track = [st.track.artist, st.track.title].map((x) => (x || '').trim()).filter(Boolean).join(' · ') || L.s.originalAudio;
    track = fitText(fontT, track, rowMax - A.trackX, '…');
    rowRight = Math.max(rowRight, A.trackX + visW(measure(fontT, track)));
  }

  shadowOn(ctx, R);
  const nm = drawText(ctx, nick, R.X(A.nickX), nickCy, fam, R.ty.nick, { rtl: R.rtl });
  if (st.author.verified) drawVerified(ctx, R.X(A.nickX + visW(nm) + A.badgeGap + A.badgeD / 2), nickCy, A.badgeD);
  if (glasses) drawGlassesLine(ctx, R, glLeft, trackCy, glGap, fam, R.ty.track, rowMax, 0.92);
  else if (trackOn) {
    ctx.save();
    ctx.translate(R.X(A.noteCx), trackCy);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fill(ICON.note);
    ctx.restore();
    drawText(ctx, track, R.X(A.trackX), trackCy, fam, R.ty.track, { rtl: R.rtl, color: 'rgba(255,255,255,0.92)' });
  }
  if (followOn) {
    const fx = rowRight + A.followGap;
    const left = R.rtl ? BASE_W - fx - followW : fx;
    const p = new Path2D();
    rrect(p, left + 0.75, cy - A.followH / 2 + 0.75, followW - 1.5, A.followH - 1.5, A.followR);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke(p);
    drawText(ctx, followTxt, R.X(fx + A.followPad), cy, fam, R.ty.follow, { rtl: R.rtl, dir: L.dir });
  }
  shadowOff(ctx);
}

export function drawCaption(ctx, R, Y, sh) {
  const C = LAYOUT.caption, st = R.st;
  const font = fontStr(R.fam, ...R.ty.caption);
  const lines = (st.caption.text || '').split(/\r?\n/);
  const firstIdx = lines.findIndex((l) => l.trim());
  let text;
  if (firstIdx < 0) {
    text = fitText(font, (st.caption.placeholder || '').trim() || R.L.s.seeMore, C.maxW, '…');
  } else {
    const first = lines[firstIdx].trim();
    const more = lines.slice(firstIdx + 1).some((l) => l.trim());
    text = fitText(font, first, C.maxW, ' ...', more);
  }
  shadowOn(ctx, R);
  drawText(ctx, text, R.X(C.x), Y(C.fb - sh), R.fam, R.ty.caption, { rtl: R.rtl });
  shadowOff(ctx);
}

export function glassFill(ctx, R, snap, path, fills) {
  ctx.save();
  ctx.clip(path);
  ctx.drawImage(snap, 0, 0, snap.width, snap.height, 0, 0, BASE_W, R.Hp);
  for (const f of fills) { ctx.fillStyle = f; ctx.fill(path); }
  ctx.restore();
}

export function drawInterested(ctx, R, Y, snap) {
  const I = LAYOUT.interested, L = R.L;
  const cy = Y(I.fb);
  const font = fontStr(R.fam, ...R.ty.btn);
  for (const [x, w, kind] of [[...I.left, 'no'], [...I.right, 'yes']]) {
    const p = new Path2D();
    rrect(p, R.rtl ? BASE_W - x - w : x, cy - I.h / 2, w, I.h, I.r);
    glassFill(ctx, R, snap, p, ['rgba(255,255,255,0.17)']);
    const iconW = kind === 'no' ? 9.66 : 10.85;
    const label = fitText(font, kind === 'no' ? L.s.notInterested : L.s.interested, w - 24 - iconW - I.iconGap, '…');
    const group = iconW + I.iconGap + visW(measure(font, label));
    const gl = x + w / 2 - group / 2 + I.groupShift;
    shadowOn(ctx, R);
    strokeIcon(ctx, kind === 'no' ? ICON.x : ICON.check, R.X(gl + iconW / 2), cy, 1.7);
    drawText(ctx, label, R.X(gl + iconW + I.iconGap), cy, R.fam, R.ty.btn, { rtl: R.rtl, dir: L.dir });
    shadowOff(ctx);
  }
}

export function drawProgress(ctx, R, Y, t, media) {
  const P = LAYOUT.progress;
  const y = Y(P.fb) - P.h / 2;
  const total = media.total || 0;
  let p = R.st.progress.mode === 'clip' ? (media.clipProgress || 0) : (total > 0 ? t / total : 0);
  p = clamp(p, 0, 1);
  const track = new Path2D();
  rrect(track, P.x0, y, P.x1 - P.x0, P.h, P.h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.27)';
  ctx.fill(track);
  if (p > 0) {
    const fw = Math.max(P.h, (P.x1 - P.x0) * p);
    const fill = new Path2D();
    rrect(fill, R.rtl ? P.x1 - fw : P.x0, y, fw, P.h, P.h / 2);
    ctx.fillStyle = '#fff';
    ctx.fill(fill);
  }
}

export function drawNav(ctx, R, Y, snap) {
  const st = R.st;
  const v = NAV[st.nav.variant] || NAV.compact;
  const cx = LAYOUT.nav.cx, cy = Y(LAYOUT.nav.fb);
  const x = cx - v.w / 2, y = cy - v.h / 2;
  const cap = new Path2D();
  rrect(cap, x, y, v.w, v.h, v.h / 2);
  glassFill(ctx, R, snap, cap, ['rgba(30,30,30,0.6)', 'rgba(255,255,255,0.08)']);
  // Тонка світла обводка «скла» (яскравіша зверху)
  const rim = ctx.createLinearGradient(0, y, 0, y + v.h);
  rim.addColorStop(0, 'rgba(255,255,255,0.42)');
  rim.addColorStop(0.2, 'rgba(255,255,255,0.15)');
  rim.addColorStop(0.8, 'rgba(255,255,255,0.12)');
  rim.addColorStop(1, 'rgba(255,255,255,0.3)');
  const rimPath = new Path2D();
  rrect(rimPath, x + 0.45, y + 0.45, v.w - 0.9, v.h - 0.9, (v.h - 0.9) / 2);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = rim;
  ctx.stroke(rimPath);

  // У RTL порядок вкладок дзеркальний (дім праворуч)
  const xs = [-2, -1, 0, 1, 2].map((i) => R.X(cx + i * v.step));
  const pill = new Path2D();
  rrect(pill, xs[1] - v.pillW / 2, cy - v.pillH / 2, v.pillW, v.pillH, v.pillH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill(pill);

  shadowOn(ctx, R);
  strokeIcon(ctx, ICON.home, xs[0], cy, v.lw, v.k);
  ctx.save();
  ctx.translate(xs[1], cy);
  ctx.scale(v.k, v.k);
  ctx.fillStyle = '#fff';
  if (st.nav.reelsIcon === 'clapper') {
    ctx.save();
    ctx.clip(ICON.clapOuter);
    ctx.fill(ICON.clapFill, 'evenodd');
    ctx.restore();
  } else {
    ctx.fill(ICON.reelsSquare, 'evenodd');
  }
  ctx.restore();
  if (st.nav.slot3 === 'create') {
    strokeIcon(ctx, ICON.create, xs[2], cy, v.lw, v.k);
  } else {
    strokeIcon(ctx, ICON.plane, xs[2], cy, v.lw, v.k, '#fff', R.rtl);
    if (st.nav.dot) {
      shadowOff(ctx);
      ctx.beginPath();
      ctx.arc(xs[2] + (R.rtl ? -9 : 9) * v.k, cy + 7.5 * v.k, 3, 0, TAU);
      ctx.fillStyle = '#FF3040';
      ctx.fill();
      shadowOn(ctx, R);
    }
  }
  strokeIcon(ctx, ICON.search, xs[3], cy, v.lw, v.k);
  shadowOff(ctx);
  drawAvatar(ctx, 'user', xs[4], cy, v.av, st);
}

