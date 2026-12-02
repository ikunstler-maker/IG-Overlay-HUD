import { TAU, clamp, hash01, makeCanvas } from './utils.js';
import { AVATAR_META, AVATAR_SLOTS, state } from './state.js';
import { FONT_FAMILIES, drawText, fitText, fontStr } from './text.js';
import { BASE_W } from './render.js';

// ============================== 8. Аватарки ==============================
export const avatarImages = {};              // slot -> {img, w, h}
export const defaultAvatarCache = new Map(); // key -> canvas

function authorInitials(st = state) {
  const tk = (st.author.nickname || 'u').split(/[._0-9]+/).filter(Boolean);
  const a = (tk[0] || 'u')[0] || 'u';
  const b = tk[1] ? tk[1][0] : (tk[0] || '').slice(1, 2);
  return (a + (b || '')).toUpperCase();
}
function avatarColors(slot, st = state) {
  const seed = st.avatars[slot]?.seed || 0;
  if (!seed) return AVATAR_META[slot].colors;
  const h1 = Math.floor(hash01(seed) * 360);
  const h2 = (h1 + 35 + Math.floor(hash01(seed + 7) * 90)) % 360;
  return [`hsl(${h1} 85% 70%)`, `hsl(${h2} 72% 50%)`];
}
function defaultAvatar(slot, st = state) {
  const meta = AVATAR_META[slot];
  const ini = slot === 'author' ? authorInitials(st) : meta.initials;
  const colors = avatarColors(slot, st);
  const key = slot + '|' + ini + '|' + colors.join();
  let c = defaultAvatarCache.get(key);
  if (!c) {
    c = makeCanvas(256, 256);
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, colors[0]);
    g.addColorStop(1, colors[1]);
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    const hl = x.createRadialGradient(80, 60, 10, 80, 60, 200);
    hl.addColorStop(0, 'rgba(255,255,255,.28)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hl;
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#fff';
    x.font = `600 ${ini.length > 1 ? 98 : 120}px ${FONT_FAMILIES.inter}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,.18)';
    x.shadowBlur = 8;
    x.fillText(ini, 128, 136);
    if (defaultAvatarCache.size > 60) defaultAvatarCache.clear();
    defaultAvatarCache.set(key, c);
  }
  return { img: c, w: 256, h: 256 };
}
function avatarSource(slot, st = state) { return avatarImages[slot] || defaultAvatar(slot, st); }

export function drawAvatar(ctx, slot, cx, cy, d, st = state) {
  const a = st.avatars[slot] || {};
  const src = avatarSource(slot, st);
  const r = d / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  const base = Math.max(d / src.w, d / src.h) * clamp(a.zoom || 1, 1, 4);
  const dw = src.w * base, dh = src.h * base;
  const x = cx - dw / 2 - clamp(a.x || 0, -1, 1) * (dw - d) / 2;
  const y = cy - dh / 2 - clamp(a.y || 0, -1, 1) * (dh - d) / 2;
  ctx.drawImage(src.img, x, y, dw, dh);
  ctx.restore();
}

export async function loadAvatarImage(slot) {
  const data = state.avatars[slot]?.data;
  if (!data) { delete avatarImages[slot]; return; }
  const img = new Image();
  img.src = data;
  try {
    await img.decode();
    avatarImages[slot] = { img, w: img.naturalWidth, h: img.naturalHeight };
  } catch (e) {
    delete avatarImages[slot];
  }
}
export async function loadAllAvatars() { await Promise.all([...AVATAR_SLOTS.map(loadAvatarImage), glassesReady]); }

// ----- Рядок «Made with Ray-Ban | Meta» з іконкою окулярів -----
// Іконка — reference/RayBan-Meta_Glasses-icon.png, обрізана до видимої області (134×52) і вбудована,
// щоб експорт не залежав від мережі.
export const GLASSES = { img: null, ratio: 52 / 134, w: 15.5, text: 'Made with Ray-Ban | Meta' };
const glassesReady = (() => {
  const img = new Image();
  img.src = 'data:image/png;base64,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';
  return img.decode().then(() => { GLASSES.img = img; }).catch(() => {});
})();
export const NOTE_LEFT = 5.8;   // від центру ноти до її лівого краю, pt
/**
 * Малює окуляри й підпис замість ноти й назви треку. left — лівий край іконки в LTR-координатах
 * (у дзеркальному RTL-макеті — правий). Повертає x початку тексту.
 */
export function drawGlassesLine(ctx, R, left, cy, gap, fam, ty, maxRight, alpha) {
  const w = GLASSES.w, h = w * GLASSES.ratio;
  if (GLASSES.img) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(GLASSES.img, R.rtl ? BASE_W - left - w : left, cy - h / 2, w, h);
    ctx.restore();
  }
  const tx = left + w + gap;
  const txt = fitText(fontStr(fam, ...ty), GLASSES.text, maxRight - tx, '…');
  drawText(ctx, txt, R.X(tx), cy, fam, ty, { rtl: R.rtl, color: `rgba(255,255,255,${alpha})` });
}

/** Будь-яке зображення (Blob) → зменшений JPEG data URL (не «псує» canvas). */
export async function blobToAvatarData(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const max = 512;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

