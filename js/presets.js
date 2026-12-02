// «My presets» (PRESET): save everything of a tab — settings, nicknames, avatars, comments, stickers,
// clips with their files and music (Reels / Stories) or the whole Facebook feed with its photos and videos —
// under a name in this browser, open it again with one click, move it to another computer as one .ospreset file.
import { $, escapeHtml, toast } from './utils.js';
import { onUiLangChange, t, uiLang, UI_STRINGS } from './ui-lang.js';
import { state } from './state.js';
import { invalidateTimeline, lists, music } from './timeline.js';
import { addFiles, clearClips, removeMusic, setMusic } from './media-input.js';
import { renderClipList } from './clips-ui.js';
import { buildStickerUI } from './stickers-ui.js';
import { applySettingsObject, onStateChange } from './settings-ui.js';
import { requestRender, updateTransport } from './preview.js';
import { exportJob } from './export.js';
import { appView, setAppView } from './app-view.js';
import { fbState, normalizeFb, replaceFbState, usedMediaIds } from './fb-state.js';
import { getMediaBlob, putMediaAs } from './fb-store.js';
import {
  askPersist, deletePreset, getPresetData, getPresetMeta, listPresets, newPresetId, packPreset, putPreset, putPresetMeta, storageEstimate, unpackPreset,
} from './presets-store.js';

Object.assign(UI_STRINGS.en, {
  'ps.title': 'My presets', 'ps.namePh': 'Preset name', 'ps.save': 'Save preset',
  'ps.hintIg': 'Saves everything of the open tab: settings, nicknames, avatars, comments, stickers, clips with their files and music. Presets stay in this browser.',
  'ps.hintFb': 'Saves the whole feed: posts, names, comments, numbers, theme and your photos and videos. Presets stay in this browser.',
  'ps.empty': 'No presets yet.', 'ps.open': 'Open', 'ps.update': 'Update', 'ps.file': 'To file', 'ps.rename': 'Rename', 'ps.delete': 'Delete',
  'ps.import': 'Open a preset file…', 'ps.items': 'Clips: {n}', 'ps.posts': 'Items: {n}',
  'ps.saved': 'Preset «{name}» saved', 'ps.updated': 'Preset «{name}» updated', 'ps.opened': 'Preset «{name}» opened', 'ps.deleted': 'Preset «{name}» deleted',
  'ps.openConfirm': 'Open «{name}»? The clips and settings of the {tab} tab will be replaced.',
  'ps.openConfirmFb': 'Open «{name}»? The current Facebook feed will be replaced.',
  'ps.updateConfirm': 'Replace «{name}» with what is on the screen now?', 'ps.deleteConfirm': 'Delete «{name}»? This cannot be undone.',
  'ps.renamePrompt': 'New name', 'ps.busyExport': 'Wait until the video export finishes.',
  'ps.noSpace': 'Not enough space in the browser. Delete old presets or save this one to a file.',
  'ps.fail': 'Preset error: {err}', 'ps.bad': 'This is not a preset file, or the file is damaged.',
  'ps.imported': 'Preset «{name}» added to the list', 'ps.importedOther': 'Preset «{name}» added. It is a {tab} preset: open it in the {tab} tab.',
  'ps.space': 'Used: {used} · free: {free}', 'ps.working': 'Working…', 'ps.missing': '{n} files could not be opened and were skipped.',
});
Object.assign(UI_STRINGS.uk, {
  'ps.title': 'Мої пресети', 'ps.namePh': 'Назва пресету', 'ps.save': 'Зберегти пресет',
  'ps.hintIg': 'Зберігає все з відкритої вкладки: налаштування, нікнейми, аватарки, коментарі, стікери, кліпи з файлами й музику. Пресети лишаються в цьому браузері.',
  'ps.hintFb': 'Зберігає всю стрічку: дописи, імена, коментарі, лічильники, тему, ваші фото й відео. Пресети лишаються в цьому браузері.',
  'ps.empty': 'Пресетів ще немає.', 'ps.open': 'Відкрити', 'ps.update': 'Оновити', 'ps.file': 'У файл', 'ps.rename': 'Перейменувати', 'ps.delete': 'Видалити',
  'ps.import': 'Відкрити файл пресету…', 'ps.items': 'Кліпів: {n}', 'ps.posts': 'Елементів: {n}',
  'ps.saved': 'Пресет «{name}» збережено', 'ps.updated': 'Пресет «{name}» оновлено', 'ps.opened': 'Пресет «{name}» відкрито', 'ps.deleted': 'Пресет «{name}» видалено',
  'ps.openConfirm': 'Відкрити «{name}»? Кліпи й налаштування вкладки {tab} буде замінено.',
  'ps.openConfirmFb': 'Відкрити «{name}»? Поточну стрічку Facebook буде замінено.',
  'ps.updateConfirm': 'Замінити «{name}» тим, що зараз на екрані?', 'ps.deleteConfirm': 'Видалити «{name}»? Повернути не вийде.',
  'ps.renamePrompt': 'Нова назва', 'ps.busyExport': 'Зачекайте, доки закінчиться експорт відео.',
  'ps.noSpace': 'У браузері забракло місця. Видаліть старі пресети або збережіть цей у файл.',
  'ps.fail': 'Помилка пресету: {err}', 'ps.bad': 'Це не файл пресету, або файл пошкоджений.',
  'ps.imported': 'Пресет «{name}» додано до списку', 'ps.importedOther': 'Пресет «{name}» додано. Це пресет {tab}: відкрийте його у вкладці {tab}.',
  'ps.space': 'Зайнято: {used} · вільно: {free}', 'ps.working': 'Зачекайте…', 'ps.missing': 'Не вдалося відкрити файлів: {n}, їх пропущено.',
});

const KINDS = ['reels', 'stories', 'fb'];
const TAB = { reels: 'Reels', stories: 'Stories', fb: 'Facebook' };
const PANELS = { ig: '#igPresets', fb: '#fbPresets' };
const panelOf = (kind) => (kind === 'fb' ? 'fb' : 'ig');
const SKIP = new Set(['id', 'file', 'url', 'bitmap', 'thumb', '_open', 'w', 'h', 'srcDur', 'type', 'name']);
const json = (o) => JSON.parse(JSON.stringify(o));
const toFile = (f) => (f.blob instanceof File ? f.blob : new File([f.blob], f.name || 'media', { type: f.type || f.blob.type || '' }));
const safeThumb = (s) => (typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s) && s.length < 200000 ? s : null);
let busy = false;
let all = [];

function fmtBytes(b) {
  const uk = uiLang === 'uk';
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} ${uk ? 'ГБ' : 'GB'}`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} ${uk ? 'МБ' : 'MB'}`;
  return `${Math.max(1, Math.round(b / 1e3))} ${uk ? 'КБ' : 'KB'}`;
}
const fmtDate = (ms) => new Date(ms).toLocaleString(uiLang === 'uk' ? 'uk-UA' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const isQuota = (e) => e?.name === 'QuotaExceededError' || /quota/i.test(String(e?.message || ''));
function fail(e) {
  console.error(e);
  toast(isQuota(e) ? t('ps.noSpace') : t('ps.fail', { err: e?.message || e }), 'err', 7000);
}

// ---------- capture: what is on the screen now → { meta parts, data } ----------
async function thumbFromBlob(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = 96; c.height = 152;
    const x = c.getContext('2d');
    const k = Math.max(96 / bmp.width, 152 / bmp.height);
    x.drawImage(bmp, (96 - bmp.width * k) / 2, (152 - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.7);
  } catch (_) { return null; }
}

async function capture(panel) {
  const files = [];
  if (panel === 'fb') {
    const media = {};
    for (const id of usedMediaIds()) {
      const b = await getMediaBlob(id);
      if (!b) continue;
      media[id] = files.length;
      files.push({ name: b.name || id, type: b.type || '', blob: b });
    }
    const img = files.find((f) => f.type.startsWith('image/'));
    return { kind: 'fb', count: fbState.items.length, thumb: img ? await thumbFromBlob(img.blob) : null, data: { v: 1, settings: json(fbState), media, files } };
  }
  const mode = state.mode;
  const clips = [];
  for (const c of lists[mode]) {
    if (!c.file) continue;
    const props = {};
    for (const k of Object.keys(c)) if (!SKIP.has(k)) props[k] = c[k];
    clips.push({ props: json(props), file: files.length });
    files.push({ name: c.file.name || c.name || 'media', type: c.file.type || '', blob: c.file });
  }
  let musicIdx = null;
  if (music?.file) { musicIdx = files.length; files.push({ name: music.file.name || music.name || 'music', type: music.file.type || '', blob: music.file }); }
  return { kind: mode, count: clips.length, thumb: safeThumb(lists[mode][0]?.thumb), data: { v: 1, settings: json(state), clips, music: musicIdx, files } };
}
const sizeOf = (data) => (data.files || []).reduce((s, f) => s + (f.blob?.size || 0), 0) + JSON.stringify(data.settings || {}).length;

// ---------- apply: a saved preset → the screen ----------
async function applyIg(kind, d) {
  if (!d?.settings || typeof d.settings !== 'object' || !Array.isArray(d.clips)) throw new Error('bad data');
  if (appView !== 'ig') setAppView('ig');
  clearClips(kind);
  await applySettingsObject(d.settings, kind);
  const files = d.files || [];
  let missing = 0;
  for (const c of d.clips) {
    const f = files[c?.file];
    if (!f?.blob) { missing++; continue; }
    const before = lists[kind].length;
    await addFiles([toFile(f)], kind);
    if (lists[kind].length > before) Object.assign(lists[kind][lists[kind].length - 1], c.props || {}, { _open: false });
    else missing++;
  }
  const m = files[d.music];
  if (d.music != null && m?.blob) { try { await setMusic(toFile(m)); } catch (_) { missing++; } } else removeMusic();
  invalidateTimeline();
  renderClipList();
  buildStickerUI();
  onStateChange();
  updateTransport(true);
  requestRender();
  if (missing) toast(t('ps.missing', { n: missing }), 'warn', 6000);
}

async function applyFb(d) {
  const next = d?.settings && typeof d.settings === 'object' ? normalizeFb(json(d.settings)) : null;
  if (!next) throw new Error('bad data');
  if (appView !== 'fb') setAppView('fb');
  const files = d.files || [];
  for (const [id, idx] of Object.entries(d.media || {})) {
    const f = files[idx];
    if (f?.blob && /^m_[a-z0-9]+$/i.test(id)) await putMediaAs(f.blob, id);
  }
  const prev = fbState;
  try { replaceFbState(next); } catch (e) { replaceFbState(prev); throw e; }
  const scr = $('#fbScreen'); if (scr) scr.scrollTop = 0;
}

// ---------- actions ----------
async function save(panel) {
  const input = $(`${PANELS[panel]} .ps-name`);
  const cap = await capture(panel);
  const now = Date.now();
  const name = (input?.value || '').trim().slice(0, 80) || `${TAB[cap.kind]} · ${fmtDate(now)}`;
  const meta = { id: newPresetId(), name, kind: cap.kind, created: now, updated: now, count: cap.count, thumb: cap.thumb, size: sizeOf(cap.data) };
  await putPreset(meta, cap.data);
  askPersist();
  if (input) input.value = '';
  toast(t('ps.saved', { name }), 'ok');
}

async function update(id, panel) {
  const old = await getPresetMeta(id);
  if (!old || !confirm(t('ps.updateConfirm', { name: old.name }))) return;
  const cap = await capture(panel);
  await putPreset({ ...old, kind: cap.kind, updated: Date.now(), count: cap.count, thumb: cap.thumb, size: sizeOf(cap.data) }, cap.data);
  toast(t('ps.updated', { name: old.name }), 'ok');
}

async function open(id) {
  const meta = await getPresetMeta(id);
  if (!meta) return;
  if (meta.kind !== 'fb' && exportJob) { toast(t('ps.busyExport'), 'warn'); return; }
  const q = meta.kind === 'fb' ? t('ps.openConfirmFb', { name: meta.name }) : t('ps.openConfirm', { name: meta.name, tab: TAB[meta.kind] });
  if (!confirm(q)) return;
  const d = await getPresetData(id);
  if (meta.kind === 'fb') await applyFb(d); else await applyIg(meta.kind, d);
  toast(t('ps.opened', { name: meta.name }), 'ok');
}

async function rename(id) {
  const meta = await getPresetMeta(id);
  if (!meta) return;
  const name = (prompt(t('ps.renamePrompt'), meta.name) || '').trim().slice(0, 80);
  if (!name || name === meta.name) return;
  await putPresetMeta({ ...meta, name });
}

async function remove(id) {
  const meta = await getPresetMeta(id);
  if (!meta || !confirm(t('ps.deleteConfirm', { name: meta.name }))) return;
  await deletePreset(id);
  toast(t('ps.deleted', { name: meta.name }), 'ok');
}

async function toFileDownload(id) {
  const meta = await getPresetMeta(id);
  const data = await getPresetData(id);
  if (!meta || !data) return;
  const blob = packPreset(meta, data);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${meta.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60) || 'preset'}.ospreset`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

async function importFile(file, panel) {
  let parsed;
  try { parsed = await unpackPreset(file); } catch (_) { toast(t('ps.bad'), 'err', 6000); return; }
  const { meta: m, data } = parsed;
  const kind = KINDS.includes(m.kind) ? m.kind : null;
  const okData = data.settings && typeof data.settings === 'object' && (kind === 'fb' ? true : Array.isArray(data.clips));
  if (!kind || !okData) { toast(t('ps.bad'), 'err', 6000); return; }
  const now = Date.now();
  const name = String(m.name || file.name.replace(/\.ospreset$/i, '') || TAB[kind]).slice(0, 80);
  const created = Number.isFinite(m.created) ? m.created : now;
  await putPreset({ id: newPresetId(), name, kind, created, updated: now, count: Math.max(0, Number(m.count) || 0), thumb: safeThumb(m.thumb), size: sizeOf(data) }, data);
  askPersist();
  toast(panelOf(kind) === panel ? t('ps.imported', { name }) : t('ps.importedOther', { name, tab: TAB[kind] }), 'ok', 6000);
}

// ---------- panel ----------
function cardHtml(p) {
  const th = safeThumb(p.thumb);
  const sub = [
    panelOf(p.kind) === 'ig' ? TAB[p.kind] : '',
    t(p.kind === 'fb' ? 'ps.posts' : 'ps.items', { n: p.count || 0 }),
    fmtBytes(p.size || 0),
    fmtDate(p.updated || p.created || 0),
  ].filter(Boolean).join(' · ');
  return `<div class="ps-card" data-ps-id="${escapeHtml(p.id)}">
    <div class="ps-thumb">${th ? `<img src="${th}" alt="">` : ''}</div>
    <div class="ps-info">
      <div class="ps-title">${escapeHtml(p.name)}</div>
      <div class="ps-sub">${escapeHtml(sub)}</div>
      <div class="ps-btns">
        <button type="button" class="btn small primary" data-ps-act="open">${t('ps.open')}</button>
        <button type="button" class="btn small" data-ps-act="update">${t('ps.update')}</button>
        <button type="button" class="btn small" data-ps-act="file">${t('ps.file')}</button>
        <button type="button" class="btn small" data-ps-act="rename">${t('ps.rename')}</button>
        <button type="button" class="btn small danger" data-ps-act="delete">${t('ps.delete')}</button>
      </div>
    </div>
  </div>`;
}

function renderPanel(panel) {
  const box = $(PANELS[panel]);
  if (!box) return;
  const name = box.querySelector('.ps-name')?.value || '';
  const mine = all.filter((p) => panelOf(p.kind) === panel);
  box.innerHTML = `
    <div class="ps-save">
      <input type="text" class="ps-name" maxlength="80" placeholder="${escapeHtml(t('ps.namePh'))}" aria-label="${escapeHtml(t('ps.namePh'))}">
      <button type="button" class="btn primary" data-ps-act="save">${t('ps.save')}</button>
    </div>
    <p class="note">${t(panel === 'fb' ? 'ps.hintFb' : 'ps.hintIg')}</p>
    <div class="ps-list">${mine.length ? mine.map(cardHtml).join('') : `<p class="note">${t('ps.empty')}</p>`}</div>
    <div class="fb-row-btns"><button type="button" class="btn" data-ps-act="import">${t('ps.import')}</button></div>
    <input type="file" class="ps-file" accept=".ospreset" hidden>
    <p class="note ps-space"></p>`;
  box.querySelector('.ps-name').value = name;
  box.classList.toggle('busy', busy);
  for (const b of box.querySelectorAll('button')) b.disabled = busy;
}

async function refresh() {
  try { all = await listPresets(); } catch (_) { all = []; }
  renderPanel('ig');
  renderPanel('fb');
  const est = await storageEstimate();
  for (const box of [$(PANELS.ig), $(PANELS.fb)]) {
    const el = box?.querySelector('.ps-space');
    if (el && est?.quota && all.length) el.textContent = t('ps.space', { used: fmtBytes(est.usage || 0), free: fmtBytes(Math.max(0, est.quota - (est.usage || 0))) });
  }
}

async function guarded(fn) {
  if (busy) return;
  busy = true;
  renderPanel('ig'); renderPanel('fb');
  try { await fn(); } catch (e) { fail(e); } finally { busy = false; await refresh(); }
}

function bind(panel) {
  const box = $(PANELS[panel]);
  if (!box) return;
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ps-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.psAct;
    const id = b.closest('[data-ps-id]')?.dataset.psId;
    if (act === 'import') { box.querySelector('.ps-file').click(); return; }
    const run = { save: () => save(panel), open: () => open(id), update: () => update(id, panel), file: () => toFileDownload(id), rename: () => rename(id), delete: () => remove(id) }[act];
    if (run) guarded(run);
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('ps-name')) { e.preventDefault(); guarded(() => save(panel)); }
  });
  box.addEventListener('change', (e) => {
    if (!e.target.classList.contains('ps-file')) return;
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) guarded(() => importFile(f, panel));
  });
}

export function initPresets() {
  bind('ig');
  bind('fb');
  onUiLangChange(() => setTimeout(refresh));
  refresh();
}

// test hooks (smoke): save/open without confirm dialogs
export const presetsApi = {
  list: listPresets,
  save: (panel = appView === 'fb' ? 'fb' : 'ig', name = '') => { const box = $(`${PANELS[panel]} .ps-name`); if (box) box.value = name; return guarded(() => save(panel)); },
  open: async (id) => { const meta = await getPresetMeta(id); const d = await getPresetData(id); if (meta.kind === 'fb') await applyFb(d); else await applyIg(meta.kind, d); },
  pack: async (id) => packPreset(await getPresetMeta(id), await getPresetData(id)),
  importFile: (file, panel = 'ig') => guarded(() => importFile(file, panel)),
  remove: (id) => deletePreset(id).then(refresh),
  refresh,
};
