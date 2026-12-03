// Facebook tab: feed items list in the left panel (FB-4).
// One row per curItems() entry: thumbnail, type, subtitle, ↑ ↓ ⧉ ✕; drag ⋮⋮ to reorder (pointer events → mouse and touch).
// Clicking a row selects 'items.N' (source 'list'); selections from the phone or the editor highlight the row.
import { $, $$, escapeHtml } from './utils.js';
import { UI_STRINGS, onUiLangChange, t } from './ui-lang.js';
import { curItems, fbView, itemsPath, selfAuthor, fbId, fbState, newInterests, newPost, newReels, newStories, onFbChange, updateFb, usedMediaIds } from './fb-state.js';
import { itemIndexOf, onSelect, selectPath, selectedPath } from './fb-edit.js';
import { cachedMediaUrl, gcMedia, getMediaUrl } from './fb-store.js';
import { fakeCaption, randSeed, sceneSvg } from './fb-fake.js';

Object.assign(UI_STRINGS.en, {
  'fbl.addWhat': 'New item type', 'fbl.add': 'Add',
  'fbl.new.photo': 'Photo post', 'fbl.new.text': 'Text post', 'fbl.new.video': 'Video post', 'fbl.new.multi': 'Post with 5 photos',
  'fbl.new.stories': 'Stories row', 'fbl.new.reels': 'Reels row', 'fbl.new.interests': 'Interests question',
  'fbl.t.photo': 'Photo post', 'fbl.t.photos': 'Photos ({n})', 'fbl.t.video': 'Video post', 'fbl.t.text': 'Text post',
  'fbl.t.stories': 'Stories', 'fbl.t.reels': 'Reels', 'fbl.t.interests': 'Interests question',
  'fbl.nStories': '{n} stories', 'fbl.nReels': '{n} reels',
  'fbl.up': 'Move up', 'fbl.down': 'Move down', 'fbl.dup': 'Duplicate', 'fbl.del': 'Delete', 'fbl.drag': 'Drag to change the order',
  'fbl.delConfirm': 'Delete «{name}» from the feed?',
  'fbl.empty': 'The feed is empty. Choose a type above and press «Add».',
  'fbl.hint': 'Click an item to edit it. Drag ⋮⋮ to change the order. New items go after the selected one.',
});
Object.assign(UI_STRINGS.uk, {
  'fbl.addWhat': 'Що додати', 'fbl.add': 'Додати',
  'fbl.new.photo': 'Пост із фото', 'fbl.new.text': 'Текстовий пост', 'fbl.new.video': 'Пост із відео', 'fbl.new.multi': 'Пост із 5 фото',
  'fbl.new.stories': 'Рядок сторіз', 'fbl.new.reels': 'Рядок Reels', 'fbl.new.interests': 'Питання про інтереси',
  'fbl.t.photo': 'Пост із фото', 'fbl.t.photos': 'Фото ({n})', 'fbl.t.video': 'Пост із відео', 'fbl.t.text': 'Текстовий пост',
  'fbl.t.stories': 'Сторіз', 'fbl.t.reels': 'Reels', 'fbl.t.interests': 'Питання про інтереси',
  'fbl.nStories': 'Сторіз: {n}', 'fbl.nReels': 'Reels: {n}',
  'fbl.up': 'Вище', 'fbl.down': 'Нижче', 'fbl.dup': 'Дублювати', 'fbl.del': 'Видалити', 'fbl.drag': 'Перетягніть, щоб змінити порядок',
  'fbl.delConfirm': 'Видалити «{name}» зі стрічки?',
  'fbl.empty': 'Стрічка порожня. Виберіть тип вище й натисніть «Додати».',
  'fbl.hint': 'Натисніть на елемент, щоб редагувати його. Перетягніть ⋮⋮, щоб змінити порядок. Нові елементи з’являються після вибраного.',
});

const ADD_KINDS = ['photo', 'text', 'video', 'multi', 'stories', 'reels', 'interests'];
let addKind = 'photo';
let root = null; // #fbList
let ul = null;

// ---------- describing an item ----------
function itemKind(it) {
  if (it.type !== 'post') return it.type;
  const m = it.media || [];
  if (!m.length) return 'text';
  if (m.length > 1) return 'photos';
  return m[0].video ? 'video' : 'photo';
}
function itemLabel(it) {
  const k = itemKind(it);
  return t('fbl.t.' + k, { n: (it.media || []).length });
}
const short = (s, n = 60) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function itemSub(it) {
  if (it.type === 'post') return short(it.author?.self ? fbState.profile?.name : it.author?.name) + (it.text ? ' · ' + short(it.text, 40) : '');
  if (it.type === 'stories') return t('fbl.nStories', { n: (it.items || []).length }) + ' · ' + short((it.items || []).map((x) => x.author?.name).filter(Boolean).join(', '), 50);
  if (it.type === 'reels') return t('fbl.nReels', { n: (it.items || []).length }) + (it.items?.[0]?.caption ? ' · ' + short(it.items[0].caption, 40) : '');
  if (it.type === 'interests') return short(it.question);
  return '';
}
function firstMedia(it) {
  if (it.type === 'post') return it.media?.[0] || null;
  if (it.type === 'stories' || it.type === 'reels') return it.items?.[0]?.media || null;
  return null;
}
const GLYPH = { text: 'Aa', interests: '?', stories: '◎', reels: '▶' };
function thumbHtml(it) {
  const m = firstMedia(it);
  const play = m?.video ? '<span class="fbl-play" aria-hidden="true">▶</span>' : '';
  if (m && m.kind === 'gen') return `<span class="fbl-thumb"><img alt="" src="${escapeHtml(sceneSvg(m.seed, 108, 135, false))}">${play}</span>`;
  if (m && m.kind === 'file') {
    const url = cachedMediaUrl(m.id);
    const tag = m.video
      ? `<video muted playsinline preload="metadata" data-fbl-mid="${escapeHtml(m.id)}" ${url ? `src="${escapeHtml(url)}#t=0.1"` : ''}></video>`
      : `<img alt="" data-fbl-mid="${escapeHtml(m.id)}" ${url ? `src="${escapeHtml(url)}"` : ''}>`;
    return `<span class="fbl-thumb">${tag}${play}</span>`;
  }
  return `<span class="fbl-thumb fbl-glyph" aria-hidden="true">${escapeHtml(GLYPH[itemKind(it)] || '•')}</span>`;
}

// ---------- rendering ----------
function renderShell() {
  const opts = ADD_KINDS.map((k) => `<option value="${k}" ${k === addKind ? 'selected' : ''}>${escapeHtml(t('fbl.new.' + k))}</option>`).join('');
  root.innerHTML = `
    <div class="fbl-add">
      <select data-fbl-kind aria-label="${escapeHtml(t('fbl.addWhat'))}" title="${escapeHtml(t('fbl.addWhat'))}">${opts}</select>
      <button type="button" class="btn primary" data-fbl-add>＋ ${escapeHtml(t('fbl.add'))}</button>
    </div>
    <p class="note">${escapeHtml(t('fbl.hint'))}</p>
    <ul class="fbl-list" data-fbl-list></ul>
    <p class="note" data-fbl-empty hidden>${escapeHtml(t('fbl.empty'))}</p>`;
  ul = $('[data-fbl-list]', root);
}
function btn(act, glyph, key, disabled) {
  const l = escapeHtml(t(key));
  return `<button class="icon-btn" type="button" data-fbl-act="${act}" title="${l}" aria-label="${l}" ${disabled ? 'disabled' : ''}>${glyph}</button>`;
}
function renderRows() {
  if (!ul) return;
  const top = ul.scrollTop;
  const items = curItems();
  const sel = itemIndexOf(selectedPath());
  const html = items.map((it, i) => {
    const label = itemLabel(it), sub = itemSub(it);
    return `
    <li class="fbl-row${i === sel ? ' is-sel' : ''}" data-fbl-i="${i}" data-fbl-id="${escapeHtml(it.id)}">
      <span class="fbl-handle" data-fbl-handle title="${escapeHtml(t('fbl.drag'))}" aria-hidden="true">⋮⋮</span>
      <button type="button" class="fbl-pick" data-fbl-act="pick" aria-pressed="${i === sel}">
        ${thumbHtml(it)}
        <span class="fbl-meta">
          <span class="fbl-name">${i + 1}. ${escapeHtml(label)}</span>
          <span class="fbl-sub" dir="auto">${escapeHtml(sub)}</span>
        </span>
      </button>
      <span class="fbl-btns">
        ${btn('up', '↑', 'fbl.up', i === 0)}${btn('down', '↓', 'fbl.down', i === items.length - 1)}${btn('dup', '⧉', 'fbl.dup')}${btn('del', '✕', 'fbl.del')}
      </span>
    </li>`;
  }).join('');
  if (html === lastHtml) return; // nothing visible changed: keep the DOM (no thumbnail reloads, no focus loss)
  lastHtml = html;
  ul.innerHTML = html;
  ul.scrollTop = top;
  $('[data-fbl-empty]', root).hidden = items.length > 0;
  // stored files that are not in the URL cache yet
  for (const el of $$('[data-fbl-mid]', ul)) {
    if (el.getAttribute('src')) continue;
    getMediaUrl(el.dataset.fblMid).then((url) => { if (url && el.isConnected) el.src = el.tagName === 'VIDEO' ? url + '#t=0.1' : url; });
  }
}
let lastHtml = '';
function renderAll() { lastHtml = ''; renderShell(); renderRows(); }

// ---------- selection ----------
function markSelected(scroll) {
  if (!ul) return;
  const sel = itemIndexOf(selectedPath());
  let row = null;
  for (const li of $$('.fbl-row', ul)) {
    const on = +li.dataset.fblI === sel;
    li.classList.toggle('is-sel', on);
    $('.fbl-pick', li)?.setAttribute('aria-pressed', String(on));
    if (on) row = li;
  }
  if (row && scroll) revealRow(row, scroll === 'panel-too');
}
/** Brings the row into view inside the list and the settings panel (never scrolls the page itself). */
function revealRow(row, panelToo = true) {
  if ($('#fbListSec') && !$('#fbListSec').open) return;
  const fit = (box, r, pad = 6) => {
    const b = box.getBoundingClientRect();
    if (r.top < b.top + pad) box.scrollTop -= b.top + pad - r.top;
    else if (r.bottom > b.bottom - pad) box.scrollTop += r.bottom - (b.bottom - pad);
  };
  if (ul.scrollHeight > ul.clientHeight + 1) fit(ul, row.getBoundingClientRect());
  const panel = $('#fbSettings');
  if (panelToo && panel && panel.scrollHeight > panel.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(panel).overflowY)) fit(panel, row.getBoundingClientRect(), 12);
}

/** Runs a feed change and keeps the selection on the same item (by id) when its index moves. */
function changeKeepingSelection(fn) {
  const path = selectedPath();
  const si = itemIndexOf(path);
  const selId = si != null ? curItems()[si]?.id : null;
  const rest = si != null ? path.slice((itemsPath() + '.' + si).length) : '';
  updateFb(fn);
  if (selId == null) return;
  const ni = curItems().findIndex((x) => x.id === selId);
  if (ni < 0) selectPath(null, 'list');
  else if (ni !== si) selectPath(itemsPath() + '.' + ni + rest, 'reorder');
}

// ---------- actions ----------
function makeItem(kind) {
  const seed = randSeed();
  const gen = (s, video) => (video ? { kind: 'gen', seed: s, video: true } : { kind: 'gen', seed: s });
  switch (kind) {
    case 'photo': return newPost(seed, { time: 'Just now', media: [gen(seed + 1)] });
    case 'text': return newPost(seed, { time: 'Just now', text: fakeCaption(seed) });
    case 'video': {
      const p = newPost(seed, { time: 'Just now', media: [gen(seed + 1, true)] });
      p.stats.views = 12400;
      return p;
    }
    case 'multi': return newPost(seed, { time: 'Just now', media: Array.from({ length: 5 }, (_, k) => gen(seed + 1 + k * 7)) });
    case 'stories': return newStories(seed);
    case 'reels': return newReels(seed);
    case 'interests': return newInterests();
  }
  return null;
}
function addItem() {
  const item = makeItem(addKind);
  if (!item) return;
  if (fbView() === 'profile' && item.type === 'post') item.author = selfAuthor(); // your own post on your page
  const si = itemIndexOf(selectedPath());
  const at = si != null && si < curItems().length ? si + 1 : 0;
  updateFb((s) => { curItems(s).splice(at, 0, item); });
  selectPath(itemsPath() + '.' + at, 'list');
}
/** Deep copy with fresh ids for the item and everything nested (stored media keep their ids). */
function cloneWithNewIds(item) {
  const copy = structuredClone(item);
  const walk = (o) => {
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (!o || typeof o !== 'object') return;
    if (typeof o.id === 'string' && !('kind' in o)) o.id = fbId(o === copy ? item.id.charAt(0) : 'c');
    for (const v of Object.values(o)) walk(v);
  };
  walk(copy);
  return copy;
}
function moveItem(from, to) {
  if (from === to || from < 0 || to < 0 || from >= curItems().length || to >= curItems().length) return;
  changeKeepingSelection((s) => { const [it] = curItems(s).splice(from, 1); curItems(s).splice(to, 0, it); });
}
function onListClick(e) {
  const b = e.target.closest('[data-fbl-act]');
  const li = e.target.closest('.fbl-row');
  if (!b || !li || b.disabled) return;
  const i = +li.dataset.fblI;
  const it = curItems()[i];
  if (!it || it.id !== li.dataset.fblId) return; // stale row
  const act = b.dataset.fblAct;
  const refocus = (id, a) => {
    const row = $(`.fbl-row[data-fbl-id="${CSS.escape(id)}"]`, ul);
    if (!row) return;
    const target = $(`[data-fbl-act="${a}"]:not(:disabled)`, row) || $('[data-fbl-act="pick"]', row);
    target?.focus({ preventScroll: true });
    const r = row.getBoundingClientRect(), u = ul.getBoundingClientRect();
    if (r.top < u.top) ul.scrollTop -= u.top - r.top + 4;
    else if (r.bottom > u.bottom) ul.scrollTop += r.bottom - u.bottom + 4;
  };
  if (act === 'pick') selectPath(itemsPath() + '.' + i, 'list');
  else if (act === 'up') { moveItem(i, i - 1); refocus(it.id, 'up'); }
  else if (act === 'down') { moveItem(i, i + 1); refocus(it.id, 'down'); }
  else if (act === 'dup') {
    const copy = cloneWithNewIds(it);
    changeKeepingSelection((s) => { curItems(s).splice(i + 1, 0, copy); });
    selectPath(itemsPath() + '.' + (i + 1), 'reorder');
    refocus(it.id, 'dup');
  } else if (act === 'del') {
    if (!confirm(t('fbl.delConfirm', { name: itemLabel(it) + (itemSub(it) ? ' · ' + short(itemSub(it), 40) : '') }))) return;
    changeKeepingSelection((s) => { const k = curItems(s).findIndex((x) => x.id === it.id); if (k >= 0) curItems(s).splice(k, 1); });
    gcMedia(usedMediaIds());
  }
}

// ---------- drag-and-drop (pointer events: mouse, pen and touch) ----------
function setupDnD() {
  let drag = null; // { id, li, pointerId, target, after, raf, y }
  const clearMarks = () => $$('.fbl-row', ul).forEach((x) => x.classList.remove('drop-before', 'drop-after', 'dragging'));
  const mark = (y) => {
    $$('.fbl-row', ul).forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    drag.target = null;
    for (const li of $$('.fbl-row', ul)) {
      const r = li.getBoundingClientRect();
      if (y < r.top || y > r.bottom) continue;
      if (li === drag.li) return;
      drag.target = li;
      drag.after = y >= r.top + r.height / 2;
      li.classList.add(drag.after ? 'drop-after' : 'drop-before');
      return;
    }
  };
  // auto-scroll the list near its edges while dragging
  const tick = () => {
    if (!drag) return;
    const b = ul.getBoundingClientRect();
    const edge = 28;
    if (drag.y < b.top + edge) ul.scrollTop -= 8;
    else if (drag.y > b.bottom - edge) ul.scrollTop += 8;
    const panel = $('#fbSettings');
    const ownScroll = panel && /auto|scroll/.test(getComputedStyle(panel).overflowY) && panel.scrollHeight > panel.clientHeight + 1;
    const top = ownScroll ? panel.getBoundingClientRect().top : 0;
    const bottom = ownScroll ? panel.getBoundingClientRect().bottom : window.innerHeight;
    const step = drag.y < top + 48 ? -10 : drag.y > bottom - 48 ? 10 : 0;
    if (step) { if (ownScroll) panel.scrollTop += step; else window.scrollBy(0, step); }
    mark(drag.y);
    drag.raf = requestAnimationFrame(tick);
  };
  ul.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('[data-fbl-handle]');
    if (!h || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const li = h.closest('.fbl-row');
    drag = { id: li.dataset.fblId, li, pointerId: e.pointerId, target: null, after: false, y: e.clientY, raf: 0 };
    try { h.setPointerCapture(e.pointerId); } catch (_) {}
    li.classList.add('dragging');
    drag.raf = requestAnimationFrame(tick);
  });
  ul.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    drag.y = e.clientY;
  });
  const end = (e, drop) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    cancelAnimationFrame(drag.raf);
    const { id, target, after } = drag;
    drag = null;
    clearMarks();
    if (!drop || !target) return;
    const from = curItems().findIndex((x) => x.id === id);
    let to = curItems().findIndex((x) => x.id === target.dataset.fblId);
    if (from < 0 || to < 0) return;
    if (after) to++;
    if (from < to) to--;
    moveItem(from, to);
  };
  ul.addEventListener('pointerup', (e) => end(e, true));
  ul.addEventListener('pointercancel', (e) => end(e, false));
  ul.addEventListener('lostpointercapture', (e) => end(e, true));
}

export function initFbList() {
  root = $('#fbList');
  if (!root) return;
  renderAll();
  root.addEventListener('change', (e) => { if (e.target.matches('[data-fbl-kind]')) addKind = e.target.value; });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-fbl-add]')) { addKind = $('[data-fbl-kind]', root).value; addItem(); return; }
    onListClick(e);
  });
  setupDnD();
  onFbChange(renderRows);
  onUiLangChange(() => {
    const top = ul.scrollTop;
    renderAll();
    ul.scrollTop = top;
    setupDnD();
  });
  onSelect((path, source) => markSelected(source === 'list' ? 'panel-too' : source === 'phone' ? 'list-only' : false));
}
