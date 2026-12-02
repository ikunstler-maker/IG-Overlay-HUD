import { makeCanvas } from './utils.js';
import { loc } from './locales.js';
import { state } from './state.js';
import { defaultAvatarCache } from './avatars.js';
import { lists } from './timeline.js';

// ============================== 6. Шрифти й текст ==============================
const SCRIPT_FONTS = '"Noto Sans Arabic", "Noto Sans Devanagari"';
const EMOJI_FONTS = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';
export const FONT_FAMILIES = {
  inter: `Inter, ${SCRIPT_FONTS}, ${EMOJI_FONTS}, sans-serif`,
  system: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, ${SCRIPT_FONTS}, ${EMOJI_FONTS}, sans-serif`,
};
// [вага, розмір у pt]. Розміри Inter підібрано за шириною тексту на референсах (SF Pro трохи вужчий).
export const TYPO = {
  inter: {
    nick: [700, 13.5], track: [400, 12], follow: [600, 13], caption: [400, 13.5], btn: [600, 12], label: [600, 11.5], top: [700, 22.75],
    sName: [600, 13], sTime: [400, 13], sAudio: [400, 11.5], sReply: [400, 14], sBubble: [500, 13.5],
  },
  system: {
    nick: [600, 15], track: [400, 13.5], follow: [600, 14], caption: [400, 15], btn: [600, 13.5], label: [600, 13], top: [700, 23.5],
    sName: [600, 14], sTime: [400, 14], sAudio: [400, 12.5], sReply: [400, 15], sBubble: [500, 15],
  },
};
// Текст малюється у K разів більшим кеглем зі зворотним масштабом: верстка тексту не залежить
// від роздільної здатності, тож прев'ю і експорт мають однакові переноси/ширини.
const TK = 8;
const MCTX = makeCanvas(8, 8).getContext('2d');
const metricCache = new Map();
const capCache = new Map();
const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function fontStr(fam, weight, size) { return `${weight} ${(size * TK).toFixed(2)}px ${FONT_FAMILIES[fam]}`; }
export function measure(font, text) {
  const key = font + '\u0001' + text;
  let m = metricCache.get(key);
  if (!m) {
    MCTX.font = font;
    MCTX.direction = 'ltr';
    const r = MCTX.measureText(text);
    m = { w: r.width / TK, l: (r.actualBoundingBoxLeft || 0) / TK, r: (r.actualBoundingBoxRight ?? r.width) / TK };
    if (metricCache.size > 6000) metricCache.clear();
    metricCache.set(key, m);
  }
  return m;
}
const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
export const DEVA_RE = /[ऀ-ॿ]/;
export function scriptOf(text) { return RTL_RE.test(text) ? 'arab' : DEVA_RE.test(text) ? 'deva' : 'latn'; }
/** Напрям за першим «сильним» символом — як природне вирівнювання тексту в iOS. */
function naturalDir(text) {
  for (const ch of text) {
    if (RTL_RE.test(ch)) return 'rtl';
    if (/\p{L}/u.test(ch)) return 'ltr';
  }
  return 'ltr';
}
// Опорний гліф для вертикального центрування: велика H для латиниці/кирилиці, аліф для арабської,
// «क» для деванагарі (верх лінії-шіро-рекхи).
const CAP_REF = { latn: 'H', arab: 'ا', deva: 'क' };
function capRatio(fam, weight, script = 'latn') {
  const key = fam + weight + script;
  let v = capCache.get(key);
  if (v == null) {
    MCTX.font = `${weight} 200px ${FONT_FAMILIES[fam]}`;
    const a = MCTX.measureText(CAP_REF[script] || 'H').actualBoundingBoxAscent;
    v = a > 0 ? a / 200 : 0.72;
    capCache.set(key, v);
  }
  return v;
}
export const visW = (m) => m.l + m.r;
export function graphemes(s) { return segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s); }
// Обрізає текст під ширину (по видимих межах гліфів) із суфіксом; force — суфікс додається завжди.
export function fitText(font, text, maxW, suffix, force = false) {
  if (!force && visW(measure(font, text)) <= maxW) return text;
  const g = graphemes(text);
  let lo = 0, hi = g.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const cand = g.slice(0, mid).join('').trimEnd() + suffix;
    if (visW(measure(font, cand)) <= maxW) lo = mid; else hi = mid - 1;
  }
  return g.slice(0, lo).join('').trimEnd() + suffix;
}
/** Перенесення слів у рядки заданої ширини (довгі слова ріжуться по графемах). */
/**
 * Переносить текст за шириною. Повертає масив рядків із властивістю dirs — напрям абзацу,
 * з якого походить кожен рядок (двонапрямний текст має однаковий порядок слів у всіх рядках абзацу).
 */
export function wrapLines(font, text, maxW, maxLines = 12) {
  const out = [], dirs = [];
  for (const para of String(text).split(/\r?\n/)) {
    const pdir = naturalDir(para);
    const push = (str) => { out.push(str); dirs.push(pdir); };
    // Переносимо лише на пробілах: розділові знаки (!, ?, …, ؟, ।) лишаються біля свого слова
    let line = '';
    for (const w of para.split(/(\s+)/)) {
      if (!w) continue;
      const cand = line + w;
      if (!line.trim() || visW(measure(font, cand.trimEnd())) <= maxW) line = cand;
      else { push(line.trimEnd()); line = w.trimStart(); }
      // слово довше за рядок — ріжемо по графемах (завжди хоча б одна графема, інакше цикл не скінчиться)
      while (line && visW(measure(font, line.trimEnd())) > maxW && out.length <= maxLines) {
        const g = graphemes(line);
        if (g.length < 2) break;
        let k = g.length - 1;
        while (k > 1 && visW(measure(font, g.slice(0, k).join(''))) > maxW) k--;
        push(g.slice(0, k).join(''));
        line = g.slice(k).join('');
      }
      if (out.length > maxLines) break;
    }
    push(line.trimEnd());
    if (out.length >= maxLines) break;
  }
  const res = out.slice(0, maxLines);
  res.dirs = dirs.slice(0, maxLines);
  return res;
}
/**
 * Малює текст. cy — центр великих літер.
 * align 'start': x — видимий початок рядка (лівий край; у дзеркальному RTL-макеті — правий).
 * align 'center' / 'end' аналогічно. dir — напрям тексту для двонапрямного алгоритму.
 */
export function drawText(ctx, text, x, cy, fam, [weight, size], opt = {}) {
  const font = fontStr(fam, weight, size);
  const m = measure(font, text);
  const mirror = !!opt.rtl;
  let align = opt.align || 'start';
  let canvasAlign, ox;
  if (align === 'center') { canvasAlign = 'center'; ox = x; }
  else {
    const leftAnchored = (align === 'start') !== mirror;   // start у LTR або end у RTL → лівий край
    if (leftAnchored) { canvasAlign = 'left'; ox = x + m.l; }
    else { canvasAlign = 'right'; ox = x + (m.w - m.r); }
  }
  ctx.save();
  // script — чий еталон висоти брати (для рядків, що стоять на одній базовій лінії з іншим текстом)
  ctx.translate(ox, cy + (capRatio(fam, weight, opt.script || scriptOf(text)) * size) / 2);
  ctx.scale(1 / TK, 1 / TK);
  ctx.font = font;
  ctx.textAlign = canvasAlign;
  ctx.direction = opt.dir || naturalDir(text);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = opt.color || '#fff';
  ctx.fillText(text, 0, 0);
  ctx.restore();
  return m;
}
export function clearTextCaches() { metricCache.clear(); capCache.clear(); defaultAvatarCache.clear(); }

export async function ensureFonts(st = state) {
  if (!document.fonts) return;
  const L = loc(st.locale);
  const sample = [st.author.nickname, st.caption.text, st.caption.placeholder, st.track.artist, st.track.title, st.stories.replyText,
    ...Object.values(L.s), ...Object.values(L.time), 'Reels Friends Follow 0123456789,.KMB·…',
    ...lists.stories.flatMap((c) => [c.story?.audioText, ...(c.story?.comments || []).map((x) => x.text), ...(c.story?.stickers || []).flatMap((s) => [s.text, s.prompt, s.answer])]),
  ].filter(Boolean).join(' ');
  try {
    const fams = ['Inter', 'Noto Sans Arabic', 'Noto Sans Devanagari'];
    await Promise.all(fams.flatMap((f) => ['400', '500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 16px "${f}"`, sample).catch(() => {}))));
    await document.fonts.ready;
  } catch (e) { /* офлайн — буде запасний шрифт */ }
  clearTextCaches();
}

