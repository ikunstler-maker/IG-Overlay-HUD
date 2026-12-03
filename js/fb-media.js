// Facebook tab: put media exactly where you point (FB-8 … FB-10).
// - Framing: in Edit mode drag the selected picture to move it, mouse wheel to zoom; sliders and fit buttons in the panel.
// - Drop a file on a picture/avatar in the phone (Edit mode) or on a media field in the panel → it replaces that one;
//   on a post → added to its photos; anywhere else → a new post (as before).
// - Ctrl+C over media copies it, Ctrl+V pastes the copied media or a picture from the clipboard where the mouse is.
import { $, getPath, setPath, toast } from './utils.js';
import { t, UI_STRINGS } from './ui-lang.js';
import { appView, setFbFileDrop } from './app-view.js';
import { curItems, fbState, fbView, itemsPath, newPost, onFbChange, selfAuthor, updateFb, usedMediaIds } from './fb-state.js';
import { gcMedia, getMediaUrl, putMedia } from './fb-store.js';
import { randSeed } from './fb-fake.js';
import { fbMode, onSelect, selectedPath } from './fb-edit.js';
import { suppressNextClick } from './fb-feed.js';
import { addPostFromFiles } from './fb-panel.js';
import { isRecording } from './fb-record.js';
import { cropOf, normCrop, onCropOpen, paintCrop, setCropOpen } from './fb-crop.js';

Object.assign(UI_STRINGS.en, {
  'fbm.replaced': 'Replaced', 'fbm.added': 'Added to the post: {n}', 'fbm.copied': 'Copied. Point at another picture and press Ctrl+V.',
  'fbm.missing': 'This picture is not saved in this browser any more.', 'fbm.noMedia': 'Only photos and videos can go here.',
  'fbm.dropNew': 'New post',
});
Object.assign(UI_STRINGS.uk, {
  'fbm.replaced': 'Замінено', 'fbm.added': 'Додано до допису: {n}', 'fbm.copied': 'Скопійовано. Наведіть на інше медіа й натисніть Ctrl+V.',
  'fbm.missing': 'Цього медіа вже немає в цьому браузері.', 'fbm.noMedia': 'Сюди можна лише фото й відео.',
  'fbm.dropNew': 'Новий допис',
});

const MARK = 'overlay-studio-fb-media:';
const isRef = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && (v.kind === 'file' || v.kind === 'gen');
const isMediaFile = (f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|gif|mp4|m4v|mov|webm)$/i.test(f.name || '');
const isImageFile = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif)$/i.test(f.name || '');
let phoneEl = null, settingsEl = null;
const pointer = { x: -1, y: -1 };

// ---------- what is under a point ----------
/** Slot for a state path: 'replace' (one media ref), 'append' (a post's media list) or null. imagesOnly for avatars/stickers. */
function slotOf(path) {
  if (!path) return null;
  const v = getPath(fbState, path);
  if (/\.avatar$/.test(path) || /\.sticker$/.test(path)) return { path, mode: 'replace', imagesOnly: true };
  if (Array.isArray(v) && /^(profile\.)?items\.\d+\.media$/.test(path)) return { path, mode: 'append' };
  if (isRef(v)) return { path, mode: 'replace' };
  return null;
}
const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width > 0 && r.height > 0;
/** Media element in the phone at a point (smallest one wins: an avatar on top of a story card). */
function phoneMediaAt(x, y) {
  const ov = $('#fbOverlay');
  const root = ov && !ov.hidden ? ov : phoneEl;
  let best = null, area = Infinity;
  for (const el of root.querySelectorAll('[data-fbm]')) {
    const box = (el.closest('.fb-av') || el.parentElement || el).getBoundingClientRect();
    if (!inside(box, x, y)) continue;
    const a = box.width * box.height;
    if (a < area) { area = a; best = el; }
  }
  return best ? { path: best.dataset.fbm, el: best } : null;
}
/** Drop / paste target at a point: { path, mode, imagesOnly, mark } or null (= a new post). */
function targetAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  if (phoneEl.contains(el) || inside(phoneEl.getBoundingClientRect(), x, y)) {
    if (fbMode !== 'edit' || isRecording()) return null;
    const hit = phoneMediaAt(x, y);
    const slot = hit && slotOf(hit.path);
    if (slot) return { ...slot, mark: hit.el.closest('.fb-av') || hit.el.closest('[data-edit]') || hit.el.parentElement };
    const sec = el.closest('.fb-item-post[data-index]');
    if (sec) { const s = slotOf(`${itemsPath()}.${sec.dataset.index}.media`); if (s) return { ...s, mark: sec }; }
    return null;
  }
  if (settingsEl.contains(el)) {
    for (let n = el.closest('[data-fbe-path]'); n && settingsEl.contains(n); n = n.parentElement?.closest('[data-fbe-path]')) {
      const s = slotOf(n.dataset.fbePath);
      if (s) return { ...s, mark: n };
    }
  }
  return null;
}

// ---------- putting media into a slot ----------
const gc = () => gcMedia(usedMediaIds()).catch(() => {});
function newPostWith(media) {
  const video = media.length === 1 && media[0].video;
  updateFb((s) => {
    curItems(s).unshift(newPost(randSeed(), { time: 'Just now', media, stats: { reactions: 486, reactionKinds: ['like', 'love'], comments: 7, shares: 2, views: video ? 12400 : 0 }, ...(fbView() === 'profile' ? { author: selfAuthor() } : {}) }));
  });
  const scr = $('#fbScreen'); if (scr) scr.scrollTop = 0;
}
function place(slot, refs) {
  if (slot.mode === 'append') {
    updateFb((s) => getPath(s, slot.path).push(...refs));
    toast(t('fbm.added', { n: refs.length }), 'ok');
  } else {
    updateFb((s) => setPath(s, slot.path, refs[0]));
    toast(t('fbm.replaced'), 'ok');
  }
  gc();
}
async function putFiles(files, slot) {
  files = Array.from(files || []);
  if (!slot) { await addPostFromFiles(files); return; }
  const ok = files.filter(slot.imagesOnly ? isImageFile : isMediaFile);
  if (!ok.length) { toast(t(slot.imagesOnly ? 'fbe.notImage' : 'fbm.noMedia'), 'warn'); return; }
  try {
    const refs = [];
    for (const f of slot.mode === 'append' ? ok : ok.slice(0, 1)) refs.push(await putMedia(f));
    place(slot, refs);
  } catch (err) { toast(t('fbe.uploadFail', { err: err?.message || err }), 'err'); }
}
function putRef(ref, slot) {
  if (!slot) { newPostWith([ref]); return; }
  if (slot.imagesOnly && ref.video) { toast(t('fbe.notImage'), 'warn'); return; }
  place(slot, [ref]);
}

// ---------- drag and drop ----------
let marked = null;
function mark(el, isNew) {
  if (marked !== el) { marked?.classList.remove('fb-drop-hit'); marked = el; el?.classList.add('fb-drop-hit'); }
  if (isNew) phoneEl.dataset.dropNew = t('fbm.dropNew');
  phoneEl.classList.toggle('fb-drop-new', !!isNew);
}
function clearMark() { mark(null, false); }
function setupDrop() {
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragover', (e) => {
    if (appView !== 'fb' || !hasFiles(e)) return;
    const tg = targetAt(e.clientX, e.clientY);
    mark(tg?.mark || null, !tg);
  });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) clearMark(); });
  window.addEventListener('dragend', clearMark);
  setFbFileDrop((files, e) => {
    const tg = e ? targetAt(e.clientX, e.clientY) : null;
    clearMark();
    putFiles(files, tg);
  });
}

// ---------- copy / paste where the mouse is ----------
const typing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(button|checkbox|radio|range|file)$/.test(a.type)); };
function setupClipboard() {
  document.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  document.addEventListener('copy', (e) => {
    if (appView !== 'fb' || isRecording() || typing() || String(window.getSelection?.() || '')) return;
    const tg = targetAt(pointer.x, pointer.y);
    const ref = tg?.mode === 'replace' ? getPath(fbState, tg.path) : null;
    if (!isRef(ref)) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', MARK + JSON.stringify(ref));
    toast(t('fbm.copied'), 'ok');
  });
  document.addEventListener('paste', async (e) => {
    if (appView !== 'fb' || isRecording() || typing()) return;
    const files = Array.from(e.clipboardData?.files || []).filter(isMediaFile);
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!files.length && !text.startsWith(MARK)) return;
    e.preventDefault();
    const tg = targetAt(pointer.x, pointer.y);
    if (files.length) { await putFiles(files, tg); return; }
    let ref = null;
    try { ref = JSON.parse(text.slice(MARK.length)); } catch (_) {}
    if (!isRef(ref)) return;
    ref = ref.kind === 'file'
      ? { kind: 'file', id: String(ref.id), video: !!ref.video, ...(normCrop(ref.crop) ? { crop: normCrop(ref.crop) } : {}) }
      : { kind: 'gen', seed: Math.max(1, Math.floor(+ref.seed) || 1), ...(ref.video ? { video: true } : {}), ...(normCrop(ref.crop) ? { crop: normCrop(ref.crop) } : {}) };
    if (ref.kind === 'file' && !(await getMediaUrl(ref.id))) { toast(t('fbm.missing'), 'warn'); return; }
    putRef(ref, tg);
  });
}

// ---------- framing: drag / wheel on the phone, sliders and buttons in the panel ----------
const editable = (path) => { const sel = selectedPath(); return !!sel && (path === sel || path.startsWith(sel + '.')) && isRef(getPath(fbState, path)); };
function commitCrop(path, crop) {
  updateFb((s) => {
    const ref = getPath(s, path);
    if (!isRef(ref)) return;
    const c = normCrop(crop);
    if (c) ref.crop = c; else delete ref.crop;
  });
}
/** How much the picture moves per 1 % of focus point, as a share of the box (cover overflow + zoom). */
function panGain(el, c, axis) {
  const nw = el.naturalWidth || el.videoWidth, nh = el.naturalHeight || el.videoHeight;
  const bw = el.clientWidth, bh = el.clientHeight;
  let over = 0;
  if (nw && nh && bw && bh) {
    const fit = getComputedStyle(el).objectFit;
    const s = fit === 'contain' ? Math.min(bw / nw, bh / nh) : Math.max(bw / nw, bh / nh);
    over = axis === 'x' ? nw * s / bw - 1 : nh * s / bh - 1;
  }
  return Math.max(0, over) * c.z + (c.z - 1);
}
function setupFraming() {
  let drag = null;
  phoneEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || fbMode !== 'edit' || isRecording()) return;
    const hit = phoneMediaAt(e.clientX, e.clientY);
    if (!hit || !editable(hit.path)) return;
    e.stopPropagation(); // no feed scrolling while moving the picture
    e.preventDefault();
    const box = hit.el.getBoundingClientRect();
    drag = { path: hit.path, el: hit.el, x0: e.clientX, y0: e.clientY, c0: cropOf(getPath(fbState, hit.path)), w: box.width, h: box.height, moved: false, c: null };
    drag.gx = panGain(hit.el, drag.c0, 'x');
    drag.gy = panGain(hit.el, drag.c0, 'y');
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    phoneEl.classList.add('fb-panning');
    const c = { ...drag.c0 };
    if (drag.gx > 0.01) c.x = Math.min(100, Math.max(0, drag.c0.x - dx / drag.w / drag.gx * 100));
    if (drag.gy > 0.01) c.y = Math.min(100, Math.max(0, drag.c0.y - dy / drag.h / drag.gy * 100));
    drag.c = c;
    paintCrop(drag.path, c);
  });
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    phoneEl.classList.remove('fb-panning');
    if (!d.moved) return;
    suppressNextClick();
    if (d.c) commitCrop(d.path, d.c);
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  let wheelT = 0, wheel = null;
  phoneEl.addEventListener('wheel', (e) => {
    if (fbMode !== 'edit' || isRecording()) return;
    const hit = phoneMediaAt(e.clientX, e.clientY);
    if (!hit || !editable(hit.path)) return;
    e.preventDefault();
    if (!wheel || wheel.path !== hit.path) wheel = { path: hit.path, c: cropOf(getPath(fbState, hit.path)) };
    wheel.c = { ...wheel.c, z: Math.min(5, Math.max(1, wheel.c.z * Math.exp(-e.deltaY * 0.0015))) };
    paintCrop(wheel.path, wheel.c);
    syncPanels(wheel.path, wheel.c);
    clearTimeout(wheelT);
    wheelT = setTimeout(() => { const w = wheel; wheel = null; if (w) commitCrop(w.path, w.c); }, 250);
  }, { passive: false });

  // a click on a picture in the phone opens its framing controls in the panel
  let clickHit = null;
  phoneEl.addEventListener('click', (e) => { clickHit = fbMode === 'edit' ? phoneMediaAt(e.clientX, e.clientY)?.path || null : null; }, true);
  onSelect((path, source) => {
    if (source !== 'phone') return;
    setCropOpen(clickHit && path && (clickHit === path || clickHit.startsWith(path + '.')) ? clickHit : null);
    clickHit = null;
  });

  // panel controls
  let slideT = 0;
  settingsEl.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-fbc]');
    if (!inp) return;
    const path = inp.dataset.fbcPath;
    const c = cropOf(getPath(fbState, path));
    const v = +inp.value;
    c[inp.dataset.fbc] = inp.dataset.fbc === 'z' ? v / 100 : v;
    paintCrop(path, c);
    syncPanels(path, c);
    pendingSlide = { path, c };
    clearTimeout(slideT);
    slideT = setTimeout(flushSlide, 150);
  });
  settingsEl.addEventListener('change', (e) => { if (e.target.closest('[data-fbc]')) { clearTimeout(slideT); flushSlide(); } });
  settingsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fbc-fit]');
    if (!b) return;
    const path = b.dataset.fbcPath, f = b.dataset.fbcFit;
    commitCrop(path, f === 'reset' ? null : { z: 1, x: 50, y: 50, fit: f });
  });
}
let pendingSlide = null;
function flushSlide() { const p = pendingSlide; pendingSlide = null; if (p) commitCrop(p.path, p.c); }

/** Puts the current values into the framing sliders (from the state, or a live value while dragging). */
function syncPanels(onlyPath = null, live = null) {
  for (const panel of document.querySelectorAll('[data-fbc-panel]')) {
    const path = panel.dataset.fbcPanel;
    if (onlyPath && path !== onlyPath) continue;
    const c = live && path === onlyPath ? live : cropOf(getPath(fbState, path));
    for (const inp of panel.querySelectorAll('[data-fbc]')) {
      const k = inp.dataset.fbc;
      const v = k === 'z' ? Math.round(c.z * 100) : Math.round(c[k]);
      if (document.activeElement !== inp || live) inp.value = String(v);
      const out = panel.querySelector(`[data-fbc-out="${k}"]`);
      if (out) out.textContent = `${v}%`;
    }
    const n = normCrop(c);
    for (const b of panel.querySelectorAll('[data-fbc-fit]')) b.setAttribute('aria-pressed', String(b.dataset.fbcFit !== 'reset' && (n?.fit || 'cover') === b.dataset.fbcFit));
  }
}

export function initFbMedia() {
  phoneEl = $('#fbPhone');
  settingsEl = $('#fbSettings');
  if (!phoneEl || !settingsEl) return;
  setupDrop();
  setupClipboard();
  setupFraming();
  const later = () => requestAnimationFrame(() => syncPanels());
  onFbChange(later);
  onCropOpen(later);
  onSelect(later);
  later();
}
