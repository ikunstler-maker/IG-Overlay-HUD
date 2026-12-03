// Facebook tab: edit/view mode and the selection bus that links the phone and the left panel (FB-4).
//
//   fbMode            'edit' — a click in the phone selects the field (and still opens comments / reels / closes overlays);
//                     'view' — the phone behaves like the app (likes, See more, sound…), for screen recording.
//   selectPath(path, source)   path inside fbState, e.g. 'items.3.author.name', 'items.4.items.1.stats.likes', 'me.avatar';
//                     source: 'phone' | 'panel' | 'list'. Listeners decide what to show / scroll / focus.
//   onSelect(fn)      fn(path, source)
//   itemIndexOf(path) → N for 'items.N…' (or 'profile.items.N…' while the profile is open), else null.
import { itemsPath } from './fb-state.js';

const KEY = 'overlay-studio:fbMode';
export let fbMode = 'edit';
try { if (localStorage.getItem(KEY) === 'view') fbMode = 'view'; } catch (_) {}

const modeListeners = new Set();
export function onFbModeChange(fn) { modeListeners.add(fn); }
export function setFbMode(m) {
  if (m !== 'edit' && m !== 'view') return;
  fbMode = m;
  try { localStorage.setItem(KEY, m); } catch (_) {}
  for (const fn of modeListeners) fn(m);
}

/** Actions that still run in edit mode (navigation); everything else is suppressed there. */
export const NAV_ACTS = new Set(['open-comments', 'open-reel', 'close-overlay', 'fbb-close-sheet', 'fbpr-back', 'fbpr-tab']);

let selected = null;
const selListeners = new Set();
export const selectedPath = () => selected;
export function onSelect(fn) { selListeners.add(fn); return () => selListeners.delete(fn); }
export function selectPath(path, source = 'panel') {
  selected = path || null;
  for (const fn of selListeners) fn(selected, source);
}

export function itemIndexOf(path) {
  const base = itemsPath(); // 'items' (feed) or 'profile.items' (profile page)
  const p = path || '';
  if (!p.startsWith(base + '.')) return null;
  const m = /^(\d+)(?:\.|$)/.exec(p.slice(base.length + 1));
  return m ? +m[1] : null;
}
