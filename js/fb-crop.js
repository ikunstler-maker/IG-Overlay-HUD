// Facebook tab: how a photo / video / avatar sits in its frame (FB-8). The file itself never changes.
// A media ref may carry crop: { z: 1…5 zoom, x / y: 0…100 focus point in %, fit: 'cover' | 'width' | 'height' }.
// No crop = the old look (cover, centred), so feeds saved before FB-8 render exactly as before.
import { t, UI_STRINGS } from './ui-lang.js';

Object.assign(UI_STRINGS.en, {
  'fbc.btn': 'Framing: zoom and position', 'fbc.zoom': 'Zoom', 'fbc.x': 'Horizontal', 'fbc.y': 'Vertical',
  'fbc.cover': 'Fill', 'fbc.width': 'Fit width', 'fbc.height': 'Fit height', 'fbc.reset': 'Reset',
  'fbc.hint': 'In the phone (Edit mode): drag the selected picture to move it, turn the mouse wheel over it to zoom.',
});
Object.assign(UI_STRINGS.uk, {
  'fbc.btn': 'Кадр: наближення й зсув', 'fbc.zoom': 'Наблизити', 'fbc.x': 'По горизонталі', 'fbc.y': 'По вертикалі',
  'fbc.cover': 'Заповнити', 'fbc.width': 'По ширині', 'fbc.height': 'По висоті', 'fbc.reset': 'Скинути',
  'fbc.hint': 'На телефоні (режим «Редагування»): тягніть вибране медіа, щоб зсунути, крутіть коліщатко миші над ним, щоб наблизити.',
});

// function declarations only: fb-state may call normCrop while its saved feed loads, before this module's body ran
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function r2(v) { return Math.round(v * 100) / 100; }

/** Valid crop or null (null = default framing). */
export function normCrop(c) {
  if (!c || typeof c !== 'object') return null;
  const z = clamp(Number(c.z) || 1, 1, 5), x = clamp(Number.isFinite(+c.x) ? +c.x : 50, 0, 100), y = clamp(Number.isFinite(+c.y) ? +c.y : 50, 0, 100);
  const fit = c.fit === 'width' || c.fit === 'height' ? c.fit : 'cover';
  if (z === 1 && x === 50 && y === 50 && fit === 'cover') return null;
  return { z: r2(z), x: r2(x), y: r2(y), fit };
}
export const cropOf = (m) => ({ z: 1, x: 50, y: 50, fit: 'cover', ...(m?.crop || {}) });

/** Inline style for the crop (also used for live updates while dragging). */
export function cropCss(c) {
  if (!c) return '';
  return `object-position:${c.x}% ${c.y}%;transform:scale(${c.z});transform-origin:${c.x}% ${c.y}%`;
}
/** Attributes for an <img>/<video>: path of the media ref + crop. Empty crop → only the path. */
export function cropAttrs(m, mpath) {
  const c = normCrop(m?.crop);
  const p = mpath ? ` data-fbm="${String(mpath).replace(/"/g, '&quot;')}"` : '';
  return c ? `${p} data-fbfit="${c.fit}" style="${cropCss(c)}"` : p;
}

/** «Fit width» / «Fit height» depend on the picture's own proportions: contain on one side, cover on the other. */
export function applyFit(el) {
  const fit = el.dataset.fbfit;
  if (!fit) { el.style.objectFit = ''; return; }
  if (fit === 'cover') { el.style.objectFit = 'cover'; return; }
  const nw = el.naturalWidth || el.videoWidth, nh = el.naturalHeight || el.videoHeight;
  const bw = el.clientWidth, bh = el.clientHeight;
  if (!nw || !nh || !bw || !bh) return;
  const wide = nw / nh >= bw / bh;
  el.style.objectFit = (fit === 'width' ? wide : !wide) ? 'contain' : 'cover';
}
export function applyFitAll(root = document) {
  for (const el of root.querySelectorAll('[data-fbfit]')) applyFit(el);
}
/** Applies a crop to every element showing this media ref right now (no re-render). */
export function paintCrop(path, crop) {
  const c = normCrop(crop);
  for (const el of document.querySelectorAll(`[data-fbm="${CSS.escape(path)}"]`)) {
    el.style.cssText = cropCss(c);
    if (c) el.dataset.fbfit = c.fit; else delete el.dataset.fbfit;
    applyFit(el);
  }
}
let fitListeners = false;
export function initFitListeners() {
  if (fitListeners) return;
  fitListeners = true;
  const on = (e) => { if (e.target?.dataset?.fbfit) applyFit(e.target); };
  document.addEventListener('load', on, true);
  document.addEventListener('loadedmetadata', on, true);
  window.addEventListener('resize', () => applyFitAll());
}

// ---------- which media ref has its framing controls open in the editor ----------
export let cropOpen = null;
const openListeners = new Set();
export function onCropOpen(fn) { openListeners.add(fn); }
export function setCropOpen(path) {
  if (path === cropOpen) return;
  cropOpen = path || null;
  for (const fn of openListeners) fn(cropOpen);
}

/** Framing controls for one media ref (editor panel). Values are filled by syncCropPanels(). */
export function cropPanel(path) {
  const q = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const range = (key, label, min, max) => `<label class="fbc-row"><span>${q(label)}</span>`
    + `<input type="range" min="${min}" max="${max}" step="1" data-fbc="${key}" data-fbc-path="${q(path)}"><output data-fbc-out="${key}"></output></label>`;
  return `<div class="fbc" data-fbc-panel="${q(path)}">`
    + range('z', t('fbc.zoom'), 100, 500) + range('x', t('fbc.x'), 0, 100) + range('y', t('fbc.y'), 0, 100)
    + `<div class="fbc-btns">${['cover', 'width', 'height', 'reset'].map((f) => `<button type="button" class="btn small" data-fbc-fit="${f}" data-fbc-path="${q(path)}">${q(t('fbc.' + f))}</button>`).join('')}</div>`
    + `<p class="hint">${q(t('fbc.hint'))}</p></div>`;
}
