import { clamp, uid } from './utils.js';
import { randomComment } from './locales.js';
import { state } from './state.js';

// ============================== 10. Таймлайн ==============================
// Окремий список медіа для кожного конструктора. Кліпи живуть лише в пам'яті сесії.
export const lists = { reels: [], stories: [] };
export const curList = () => lists[state.mode];
export const allClips = () => [...lists.reels, ...lists.stories];
export let music = null;        // {file, url, name, duration}
export function setMusicTrack(m) { music = m; }
let tlCache = null;
const EMPTY_DURATION = 10;

export function newStoryProps(code = state.locale) {
  return {
    timeValue: 9, timeUnit: 'h', showAudio: false, lineKind: 'audio', audioText: '',
    reactions: true, comments: [{ id: uid(), text: '🔥' }, { id: uid(), text: randomComment(code) }],
    stickers: [],
  };
}
export function clipLen(c, mode = state.mode) {
  if (c.type === 'image') {
    const d = mode === 'stories' ? (c.photoDur ?? state.stories.photoDur) : c.photoDur;
    return Math.max(0.1, d ?? 3);
  }
  return Math.max(0.1, c.trimOut - c.trimIn);
}
export function invalidateTimeline() { tlCache = null; }
export function getTimeline() {
  if (tlCache && tlCache.mode === state.mode) return tlCache;
  const mode = state.mode;
  const list = lists[mode];
  const lens = list.map((c) => clipLen(c, mode));
  let xf = mode === 'reels' && state.seq.transition === 'crossfade' && list.length > 1 ? state.seq.xfade : 0;
  if (xf > 0) xf = Math.min(xf, ...lens.map((l) => l / 2));
  const items = [];
  let t = 0;
  list.forEach((clip, i) => {
    const start = i === 0 ? 0 : t - xf;
    items.push({ clip, index: i, start, len: lens[i], end: start + lens[i] });
    t = start + lens[i];
  });
  tlCache = { mode, items, xf, total: t };
  return tlCache;
}
/** Активні кліпи в момент t (знизу догори) з прозорістю і гучністю кросфейду. */
export function activeItems(tl, t) {
  const out = [];
  if (!tl || !tl.items.length) return out;
  const tt = clamp(t, 0, Math.max(0, tl.total - 1e-6));
  const n = tl.items.length;
  for (const it of tl.items) {
    if (tt < it.start || tt >= it.end) continue;
    const local = tt - it.start;
    let fadeIn = 1, fadeOut = 1;
    if (tl.xf > 0) {
      if (it.index > 0) fadeIn = clamp(local / tl.xf, 0, 1);
      if (it.index < n - 1) fadeOut = clamp((it.end - tt) / tl.xf, 0, 1);
    }
    out.push({ item: it, local, alpha: fadeIn, gain: fadeIn * fadeOut });
  }
  return out;
}
export function clipProgressAt(tl, t) {
  const act = activeItems(tl, t);
  if (!act.length) return 0;
  const a = act[act.length - 1];
  return clamp(a.local / a.item.len, 0, 1);
}
/** Поточний слайд сторіз у момент t. */
export function storyAt(tl, t) {
  const act = activeItems(tl, t);
  if (!act.length) return null;
  const a = act[act.length - 1];
  return { item: a.item, slide: a.item.clip, index: a.item.index, local: a.local, len: a.item.len, count: tl.items.length };
}
export function displayTotal() { return getTimeline().total || EMPTY_DURATION; }

