// Facebook tab: phone shell (top bar, bottom nav), the scrolling feed, overlays and shared helpers.
// Item renderers register themselves (fb-posts.js, fb-blocks.js) — this module never imports them.
import { applyFitAll, cropAttrs, initFitListeners } from './fb-crop.js';
//
// Contract for renderers:
//   registerRenderer(type, (item, index, ctx) => html)      one feed item → HTML string (escape user text with esc())
//   registerAction(name, (el, e) => void)                  click on [data-act="name"] inside the phone
//   ctx = { path: `items.${index}` }                       base path for data-edit attributes
//   Every editable element carries data-edit="<path inside fbState>" (FB-4 opens that field on click).
//   openOverlay(html, kind) / closeOverlay()               full-phone layer: 'sheet' (comments) or 'viewer' (reel)
import { $, $$, escapeHtml } from './utils.js';
import { curItems, fbState, fbView, onFbChange, setFbView, updateFb } from './fb-state.js';
import { t } from './ui-lang.js';
import { getMediaUrl, cachedMediaUrl } from './fb-store.js';
import { avatarSvg, isStaticScenes, sceneSvg } from './fb-fake.js';
import { FBI } from './fb-icons.js';
import { appView, onAppViewChange, setAppView } from './app-view.js';
import { NAV_ACTS, fbMode, itemIndexOf, onFbModeChange, onSelect, selectPath, selectedPath, setFbMode } from './fb-edit.js';

export const esc = escapeHtml;
export const PHONE_W = 390, PHONE_H = 844;

const renderers = new Map();
const actions = new Map();
export function registerRenderer(type, fn) { renderers.set(type, fn); }
export function registerAction(name, fn) { actions.set(name, fn); }
/** Other phone screens (the profile page): { top(), body(), afterRender(screen, phone), nav }. */
const screens = new Map();
export function registerScreen(name, def) { screens.set(name, def); }

// ---------- media helpers ----------
/** <img>/<video> for a Media ref. opts: { cls, w, h (aspect of generated pictures), alt, autoplay } */
export function mediaHtml(m, opts = {}) {
  const cls = esc(opts.cls || '');
  if (!m) return `<div class="fb-media-missing ${cls}"${opts.mpath ? ` data-fbm="${esc(opts.mpath)}"` : ''}></div>`;
  const ca = cropAttrs(m, opts.mpath);
  if (m.kind === 'file') {
    const url = cachedMediaUrl(m.id);
    if (m.video) {
      return `<video class="${cls}" data-fb-media="${esc(m.id)}"${ca}${url ? ` src="${esc(url)}"` : ''} muted loop playsinline ${opts.autoplay === false ? '' : 'autoplay'} preload="auto"></video>`;
    }
    return `<img class="${cls}" data-fb-media="${esc(m.id)}"${ca}${url ? ` src="${esc(url)}"` : ''} alt="${esc(opts.alt || '')}" draggable="false">`;
  }
  const src = sceneSvg(m.seed || 1, opts.w || 1080, opts.h || 1350, !!m.video);
  return `<img class="${cls}"${ca} src="${src}" alt="${esc(opts.alt || '')}" draggable="false">`;
}
export function avatarHtml(av, size = 40, opts = {}) {
  const ring = opts.ring ? ' fb-av-ring' : '';
  const style = `width:${size}px;height:${size}px`;
  const edit = opts.edit ? ` data-edit="${esc(opts.edit)}"` : '';
  const ca = cropAttrs(av, opts.mpath ?? opts.edit);
  if (av?.kind === 'file') {
    const url = cachedMediaUrl(av.id);
    return `<span class="fb-av${ring}" style="${style}"${edit}><img data-fb-media="${esc(av.id)}"${ca}${url ? ` src="${esc(url)}"` : ''} alt="" draggable="false"></span>`;
  }
  return `<span class="fb-av${ring}" style="${style}"${edit}><img${ca} src="${avatarSvg(av?.seed ?? 1)}" alt="" draggable="false"></span>`;
}
/** Fills src of stored media after a render (object URLs load asynchronously after a reload). */
export async function hydrateMedia(root) {
  for (const el of $$('[data-fb-media]:not([src])', root)) {
    const url = await getMediaUrl(el.dataset.fbMedia);
    if (url) el.src = url;
  }
}

// ---------- shell ----------
let screen, feedEl, overlayEl, phoneEl, mounted = false;
let shownView = null;
const scrollMemo = {};

function statusBar() {
  const sb = fbState.statusBar;
  if (!sb?.show) return '';
  const lvl = Math.max(0, Math.min(100, Number(sb.battery) || 0));
  return `<div class="fb-status" data-edit="statusBar">
    <span class="fb-status-time" data-edit="statusBar.time">${esc(sb.time)}</span>
    <span class="fb-status-r">
      <svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
      <svg viewBox="0 0 16 12" aria-hidden="true"><path d="M8 11.6 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.6Zm-4-4.3a5.7 5.7 0 0 1 8 0l1.4-1.5a7.8 7.8 0 0 0-10.8 0L4 7.3ZM1.2 4.3a9.9 9.9 0 0 1 13.6 0L16 3a11.6 11.6 0 0 0-16 0l1.2 1.3Z"/></svg>
      <span class="fb-batt" data-edit="statusBar.battery"><span class="fb-batt-lvl" style="width:${lvl}%"></span></span>
    </span>
  </div>`;
}

function topBar() {
  const c = fbState.chrome;
  return `<header class="fb-top">
    <button class="fb-ic" type="button" aria-label="Menu">${FBI.menu}</button>
    <span class="fb-logo" aria-label="facebook">facebook</span>
    <span class="fb-top-r">
      <button class="fb-ic" type="button" aria-label="Create">${FBI.plusSquare}</button>
      <button class="fb-ic" type="button" aria-label="Search">${FBI.search}</button>
      <button class="fb-ic" type="button" aria-label="Messenger" data-edit="chrome.messenger">${FBI.messenger}${badge(c.messenger)}</button>
    </span>
  </header>`;
}
const badge = (txt) => (txt ? `<span class="fb-badge">${esc(txt)}</span>` : '');

function bottomNav() {
  const c = fbState.chrome;
  return `<nav class="fb-nav" aria-label="Facebook navigation">
    <button type="button" class="on" aria-label="Home">${FBI.home}</button>
    <button type="button" aria-label="Video" data-edit="chrome.video">${FBI.video}${badge(c.video)}</button>
    <button type="button" aria-label="Friends">${FBI.friends}</button>
    <button type="button" aria-label="Marketplace">${FBI.marketplace}</button>
    <button type="button" aria-label="Notifications" data-edit="chrome.notifications">${FBI.bell}${badge(c.notifications)}</button>
    <button type="button" aria-label="Profile" data-edit="me.avatar" data-act="open-profile">${avatarHtml(fbState.me.avatar, 28, { mpath: 'me.avatar' })}</button>
  </nav>`;
}

/** Items → HTML. list: [{ it, i }] with the item's real index in its list (base 'items' or 'profile.items'). */
export function renderItems(list, base) {
  return list.map(({ it, i }) => {
    const fn = renderers.get(it.type);
    const body = fn ? fn(it, i, { path: `${base}.${i}` }) : `<div class="fb-card fb-unknown">${esc(it.type)}</div>`;
    return `<section class="fb-item fb-item-${esc(it.type)}" data-index="${i}" data-id="${esc(it.id)}">${body}</section>`;
  }).join('');
}
function renderFeed() {
  return renderItems(fbState.items.map((it, i) => ({ it, i })), 'items') + '<div class="fb-end"></div>';
}

export function renderFb() {
  if (!mounted || appView !== 'fb') return;
  phoneEl.dataset.theme = fbState.theme === 'dark' ? 'dark' : 'light';
  const view = fbView();
  const scr = view === 'profile' ? screens.get('profile') : null;
  // each screen keeps its own scroll position
  const switched = !!shownView && shownView !== view;
  if (switched) { scrollMemo[shownView] = screen.scrollTop; }
  const top = switched ? (scrollMemo[view] || 0) : screen.scrollTop;
  shownView = view;
  phoneEl.classList.toggle('fb-on-profile', !!scr);
  syncViewUi(view);
  // keep playing videos across re-renders (typing in the editor re-renders the feed)
  const vkey = (v, k) => `${v.closest('[data-id]')?.dataset.id}|${v.dataset.fbMedia}|${k}`;
  const keep = new Map();
  $$('video[data-fb-media]', feedEl).forEach((v, k) => keep.set(vkey(v, k), v));
  $('#fbTopSlot').innerHTML = statusBar() + (scr ? scr.top() : topBar());
  feedEl.innerHTML = scr ? scr.body() : renderFeed();
  $$('video[data-fb-media]', feedEl).forEach((v, k) => {
    const old = keep.get(vkey(v, k));
    if (old && old.src) {
      old.className = v.className;
      old.style.cssText = v.style.cssText;
      for (const k of ['fbm', 'fbfit']) { if (v.dataset[k] != null) old.dataset[k] = v.dataset[k]; else delete old.dataset[k]; }
      v.replaceWith(old);
    }
  });
  $('#fbNavSlot').innerHTML = scr && scr.nav === false ? '' : bottomNav();
  screen.scrollTop = top;
  scr?.afterRender?.(screen, phoneEl);
  hydrateMedia(phoneEl);
  applyFitAll(phoneEl);
  syncVideos();
  if (switched) slideIn(view === 'profile');
}

// screen change as in the app: the profile slides in from the right, the feed comes back from the left (FB-15).
// The status bar stays; tests (static scenes) and «reduce motion» get no animation.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function slideIn(forward) {
  if (isStaticScenes() || reduceMotion.matches) return;
  const els = [...$$('#fbTopSlot > :not(.fb-status)'), screen, $('#fbNavSlot')].filter(Boolean);
  const frames = forward
    ? [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]
    : [{ transform: 'translateX(-30%)', opacity: 0.6 }, { transform: 'translateX(0)', opacity: 1 }];
  for (const el of els) el.animate(frames, { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// ---------- overlays ----------
export function openOverlay(html, kind = 'sheet') {
  overlayEl.className = `fb-overlay fb-overlay-${kind}`;
  overlayEl.innerHTML = html;
  overlayEl.hidden = false;
  requestAnimationFrame(() => overlayEl.classList.add('open'));
  hydrateMedia(overlayEl);
  for (const v of $$('video', feedEl)) v.pause();
}
export function closeOverlay() {
  overlayEl.classList.remove('open');
  overlayEl.hidden = true;
  overlayEl.innerHTML = '';
  syncVideos();
}
export const overlayOpen = () => !overlayEl.hidden;
export function overlayRoot() { return overlayEl; }

// ---------- videos play only when visible (like the app) ----------
let io = null;
function syncVideos() {
  io?.disconnect();
  io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const v = en.target;
      if (en.isIntersecting && en.intersectionRatio > 0.5 && appView === 'fb' && !overlayOpen()) v.play?.().catch(() => {});
      else v.pause?.();
    }
  }, { root: screen, threshold: [0, 0.5, 1] });
  for (const v of $$('video', feedEl)) io.observe(v);
}

// ---------- drag-to-scroll with momentum (wheel and touch scroll natively) ----------
// After a drag the browser may fire a click on release; swallow only that one (time-limited, never a later real click).
let suppressUntil = 0;
export function suppressNextClick() { suppressUntil = performance.now() + 120; }
function setupDragScroll() {
  let down = null, moved = false, vel = 0, lastY = 0, lastT = 0, raf = 0;
  screen.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    cancelAnimationFrame(raf);
    down = { y: e.clientY, top: screen.scrollTop };
    moved = false; vel = 0; lastY = e.clientY; lastT = performance.now();
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dy = e.clientY - down.y;
    if (!moved && Math.abs(dy) > 4) { moved = true; phoneEl.classList.add('dragging'); }
    if (!moved) return;
    screen.scrollTop = down.top - dy / scale;
    const now = performance.now();
    vel = (e.clientY - lastY) / Math.max(1, now - lastT);
    lastY = e.clientY; lastT = now;
  });
  window.addEventListener('pointerup', () => {
    phoneEl.classList.remove('dragging');
    if (!down) return;
    down = null;
    if (!moved) return;
    suppressNextClick();
    let v = vel * 16 / scale;
    const step = () => {
      if (Math.abs(v) < 0.3) return;
      screen.scrollTop -= v;
      v *= 0.94;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
  // horizontal carousels: drag with the mouse as well
  phoneEl.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.fb-hscroll');
    if (!row || e.pointerType !== 'mouse') return;
    const x0 = e.clientX, left0 = row.scrollLeft;
    let hmoved = false;
    const mv = (ev) => {
      const dx = ev.clientX - x0;
      if (Math.abs(dx) > 4) hmoved = true;
      if (hmoved) { row.scrollLeft = left0 - dx / scale; down = null; phoneEl.classList.remove('dragging'); }
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (hmoved) suppressNextClick();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}

// ---------- edit mode: highlight the selected field, follow panel selection ----------
function markSelected() {
  const path = selectedPath();
  for (const el of $$('.fb-sel', phoneEl)) if (el.dataset.edit !== path || fbMode !== 'edit') el.classList.remove('fb-sel');
  if (!path || fbMode !== 'edit') return;
  for (const el of $$('[data-edit]', phoneEl)) if (el.dataset.edit === path) el.classList.add('fb-sel');
}
let lastViewUi = null;
function syncViewUi(view) {
  for (const b of $$('[data-fb-view]')) b.setAttribute('aria-pressed', String(b.dataset.fbView === view));
  const sum = $('#fbListSec > summary');
  const key = view === 'profile' ? 'sec.fbItemsProfile' : 'sec.fbItems';
  if (sum && sum.dataset.i18n !== key) { sum.dataset.i18n = key; sum.textContent = t(key); }
  const prSec = $('#fbProfileSec');
  if (prSec && view === 'profile' && lastViewUi !== 'profile') prSec.open = true;
  if (lastViewUi && lastViewUi !== view) selectPath(null, 'panel'); // the selection belonged to the other screen
  lastViewUi = view;
}
function applyMode() {
  phoneEl.dataset.fbmode = fbMode;
  for (const b of $$('[data-fb-mode]')) b.setAttribute('aria-pressed', String(b.dataset.fbMode === fbMode));
  markSelected();
}
function setupEditMode() {
  for (const b of $$('[data-fb-mode]')) b.addEventListener('click', () => setFbMode(b.dataset.fbMode));
  for (const b of $$('[data-fb-view]')) b.addEventListener('click', () => setFbView(b.dataset.fbView));
  onFbModeChange(applyMode);
  let raf = 0;
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(markSelected); }).observe(phoneEl, { childList: true, subtree: true });
  onSelect((path, source) => {
    markSelected();
    if (source === 'phone' || !path) return;
    // chosen in the panel: bring the item (or the field) into view in the feed
    const i = itemIndexOf(path);
    if (overlayOpen()) return;
    const target = $('[data-edit="' + CSS.escape(path) + '"]', feedEl) || (i != null ? $('.fb-item[data-index="' + i + '"]', feedEl) : null);
    if (!target) return;
    const tr = target.getBoundingClientRect(), sr = screen.getBoundingClientRect();
    if (tr.top >= sr.top && tr.bottom <= sr.bottom) return;
    screen.scrollTo({ top: screen.scrollTop + (tr.top - sr.top) / scale - 60, behavior: 'smooth' });
  });
  applyMode();
}

// ---------- phone scale to fit the stage ----------
let scale = 1;
function layoutPhone() {
  const stage = $('#fbStage');
  if (!stage || appView !== 'fb') return;
  const r = stage.getBoundingClientRect();
  const bar = $('#fbToolbar')?.getBoundingClientRect().height || 0;
  const k = Math.min(1, (r.width - 32) / (PHONE_W + 16), (r.height - 32 - (bar ? bar + 14 : 0)) / (PHONE_H + 16));
  scale = Math.max(0.3, k);
  const holder = $('#fbPhoneHolder');
  holder.style.width = `${PHONE_W * scale}px`;
  holder.style.height = `${PHONE_H * scale}px`;
  phoneEl.style.transform = `scale(${scale})`;
}
export const phoneScale = () => scale;

// ---------- tab ----------
function applyView() {
  document.documentElement.dataset.app = appView;
  const tab = $('#tabFb');
  tab?.setAttribute('aria-selected', String(appView === 'fb'));
  if (appView === 'fb') { layoutPhone(); renderFb(); }
  else for (const v of $$('video', phoneEl)) v.pause();
}

export function initFb() {
  phoneEl = $('#fbPhone');
  screen = $('#fbScreen');
  feedEl = $('#fbFeed');
  overlayEl = $('#fbOverlay');
  mounted = true;
  initFitListeners();
  $('#tabFb').addEventListener('click', () => setAppView('fb'));
  onAppViewChange(applyView);
  // many edits per second (typing) → one phone render per frame
  let raf = 0;
  onFbChange(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderFb); });
  phoneEl.addEventListener('click', (e) => {
    if (performance.now() < suppressUntil) { e.stopPropagation(); e.preventDefault(); suppressUntil = 0; }
  }, true);
  phoneEl.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    const editEl = fbMode === 'edit' ? e.target.closest('[data-edit]') : null;
    if (editEl && phoneEl.contains(editEl)) { e.preventDefault(); selectPath(editEl.dataset.edit, 'phone'); }
    if (!el || !phoneEl.contains(el)) return;
    if (fbMode === 'edit' && !NAV_ACTS.has(el.dataset.act)) return; // likes, See more, sound: only in view mode
    const fn = actions.get(el.dataset.act);
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  setupEditMode();
  registerAction('close-overlay', () => closeOverlay());
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || appView !== 'fb' || !overlayOpen()) return;
    // a comments sheet over the reel viewer closes first, the viewer stays
    const nestedClose = overlayEl.querySelector('.fbb-cwrap.nested [data-act="fbb-close-sheet"]');
    if (nestedClose) nestedClose.click(); else closeOverlay();
  });
  setupDragScroll();
  screen.addEventListener('scroll', () => { if (fbView() === 'profile') screens.get('profile')?.afterRender?.(screen, phoneEl); }, { passive: true });
  // desktop: the page never scrolls (the panel and the phone scroll on their own); focus/scroll side effects must not push the header up
  const wide = window.matchMedia('(min-width: 901px)');
  window.addEventListener('scroll', () => { if (appView === 'fb' && wide.matches && (window.scrollY || window.scrollX)) window.scrollTo(0, 0); });
  new ResizeObserver(layoutPhone).observe($('#fbStage'));
  window.addEventListener('resize', layoutPhone);
  applyView();
}

/** Item helpers for action handlers: index of the feed item that contains el. */
export function itemOf(el) {
  const sec = el.closest('[data-index]');
  return sec ? { index: +sec.dataset.index, item: curItems()[+sec.dataset.index] } : null;
}
export { updateFb, fbState };
