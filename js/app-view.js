// Which builder is on screen: 'ig' (Reels / Stories, state.mode decides which) or 'fb' (Facebook feed).
// Kept apart from state.mode so the Reels/Stories timeline, presets and export never see the Facebook tab.
const KEY = 'overlay-studio:app';
export let appView = 'ig';
try { if (localStorage.getItem(KEY) === 'fb') appView = 'fb'; } catch (_) {}
if (typeof document !== 'undefined') document.documentElement.dataset.app = appView;

const listeners = new Set();
export function onAppViewChange(fn) { listeners.add(fn); }
export function setAppView(v) {
  if (v !== 'ig' && v !== 'fb') return;
  const changed = v !== appView;
  appView = v;
  document.documentElement.dataset.app = v;
  try { localStorage.setItem(KEY, v); } catch (_) {}
  if (changed) for (const fn of listeners) fn(v);
}

// Files dropped on the window while the Facebook tab is open go to the Facebook panel, not to Reels/Stories.
let fbDrop = null;
export function setFbFileDrop(fn) { fbDrop = fn; }
export function fbFileDrop(files, e) { if (fbDrop) fbDrop(files, e); }
