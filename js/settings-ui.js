import { $, $$, clamp, deepMerge, escapeHtml, getPath, rand, setPath, toast } from './utils.js';
import { UI_LANG_KEY, UI_STRINGS, applyStaticI18n, setUiLangValue, t, uiLang } from './ui-lang.js';
import { formatCount } from './locales.js';
import { Nick, nickError } from './nicknames.js';
import { AVATAR_MODES, AVATAR_SLOTS, DEFAULT_STATE, replaceState, sanitizeState, saveState, state } from './state.js';
import { clearTextCaches, ensureFonts } from './text.js';
import { avatarImages, blobToAvatarData, defaultAvatarCache, drawAvatar, loadAllAvatars, loadAvatarImage } from './avatars.js';
import { curList, invalidateTimeline } from './timeline.js';
import { edit, layoutPreview, pause, play, player, pv, requestRender, seek, setSeekDragging, updatePlayButton, updateTransport } from './preview.js';
import { addFiles, addFromUrl, removeMusic, renderMusic, setMusic } from './media-input.js';
import { clipSub, onClipClick, onClipInput, renderClipList, updateTotals } from './clips-ui.js';
import { buildStickerUI } from './stickers-ui.js';
import { appView, onAppViewChange, setAppView } from './app-view.js';
import { checkExportSupport, exportJob, openExportDialog, syncExportForm, updateExportSummary } from './export.js';

// ============================== 17. UI: налаштування ==============================
function fmtOut(v, kind) {
  if (kind === 'sec') return t('fmt.sec', { v: (+v).toFixed(2) });
  if (kind === 'pct') return `${Math.round(v * 100)}%`;
  if (kind === 'int%') return `${Math.round(v)}%`;
  if (kind === 'pt') return `${v > 0 ? '+' : ''}${Math.round(v)} pt`;
  return String(v);
}
export function refreshControls() {
  for (const el of $$('[data-bind]')) {
    const v = getPath(state, el.dataset.bind);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = v ?? '';
  }
  for (const o of $$('[data-out]')) o.textContent = fmtOut(getPath(state, o.dataset.out), o.dataset.fmt);
  for (const f of $$('[data-fmt-count]')) f.textContent = formatCount(getPath(state, f.dataset.fmtCount), state.locale);
  for (const b of $$('[data-lock]')) {
    const on = !!state.stats.lock[b.dataset.lock];
    b.textContent = on ? '🔒' : '🔓';
    b.title = t('stats.lock');
    b.setAttribute('aria-label', t('stats.lock'));
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
  // Видимість: режим (data-mode) і умова (data-show-if)
  for (const el of $$('[data-mode], [data-show-if]')) {
    let show = !el.dataset.mode || el.dataset.mode === state.mode;
    // умови через «&»: «track.show&track.kind=audio»
    if (show && el.dataset.showIf) {
      show = el.dataset.showIf.split('&').every((cond) => {
        const [p, val] = cond.split('=');
        const v = getPath(state, p);
        return val === undefined ? !!v : String(v) === val;
      });
    }
    el.hidden = !show;
  }
  for (const b of $$('[data-mode-tab]')) b.setAttribute('aria-selected', String(appView === 'ig' && b.dataset.modeTab === state.mode));
  for (const b of $$('[data-ui-lang]')) b.setAttribute('aria-pressed', String(b.dataset.uiLang === uiLang));
  $('#mediaTitle').textContent = t(state.mode === 'stories' ? 'sec.slides' : 'sec.media');
  const nick = $('#nickInput');
  if (document.activeElement !== nick) { nick.value = state.author.nickname; nick.classList.remove('invalid'); $('#nickErr').textContent = ''; }
  $('#loopToggle').checked = !!state.loop;
  syncFramePresetUI();
  const calib = $('#calibImg');
  calib.hidden = !state.look.calib || state.mode !== 'reels';
  calib.style.opacity = String(state.look.calibOpacity / 100);
  const ref = `reference/${state.look.calibRef}.png`;
  if (calib.getAttribute('src') !== ref) calib.setAttribute('src', ref);
  pv.canvas.setAttribute('aria-label', t(state.mode === 'stories' ? 'preview.ariaStories' : 'preview.aria'));
  updateExportSummary();
}
export function onStateChange() {
  saveState();
  invalidateTimeline();
  refreshControls();
  requestRender();
}
/** Оновлює тривалості в списку кліпів без повного перебудування (повзунки тривалості фото / кросфейду) */
function refreshClipTimes() {
  invalidateTimeline();
  for (const li of $$('#clipList li.clip')) {
    const c = curList().find((x) => x.id === li.dataset.id);
    if (!c) continue;
    const sub = $('[data-sub]', li);
    if (sub) sub.textContent = clipSub(c);
    if (state.mode === 'stories') for (const inp of $$('input[data-clip="photoDur"]', li)) inp.placeholder = state.stories.photoDur;
  }
  updateTotals();
}
export function setMode(mode) {
  if (mode === state.mode || exportJob) return;
  pause();
  player.pauseAll();
  state.mode = mode;
  edit.selected = null;
  edit.slideId = null;
  invalidateTimeline();
  pv.t = 0;
  renderClipList();
  buildAvatarUI();
  buildStickerUI();
  onStateChange();
  updateTransport(true);
}
export function setUiLang(lang) {
  if (!UI_STRINGS[lang]) return;
  setUiLangValue(lang);
  try { localStorage.setItem(UI_LANG_KEY, lang); } catch (_) {}
  applyUi();
}
export function applyUi() {
  document.documentElement.lang = uiLang;
  applyStaticI18n();
  renderClipList();
  buildAvatarUI();
  buildStickerUI();
  renderMusic();
  updatePlayButton();
  refreshControls();
  if ($('#exportDlg').open && !exportJob) { syncExportForm(); checkExportSupport(); }
}
export function bindControls() {
  for (const el of $$('[data-bind]')) {
    const evt = (el.type === 'checkbox' || el.tagName === 'SELECT') ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const path = el.dataset.bind;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'range' || el.type === 'number' || el.dataset.type === 'int') {
        v = parseFloat(el.value);
        if (!Number.isFinite(v)) return;
        if (el.dataset.type === 'int') v = Math.max(0, Math.round(v));
        // max/min обмежують лише стрілки поля — введене вручну значення обмежуємо самі
        if (el.max !== '' && el.max != null) v = Math.min(v, +el.max);
        if (el.min !== '' && el.min != null) v = Math.max(v, +el.min);
      } else v = el.value;
      setPath(state, path, v);
      if (path === 'locale') { clearTextCaches(); renderClipList(); buildStickerUI(); }
      else if (path === 'stories.photoDur' || path.startsWith('seq.')) refreshClipTimes();
      if (['locale', 'caption.text', 'caption.placeholder', 'track.artist', 'track.title', 'stories.replyText'].includes(path)) ensureFonts().then(requestRender);
      onStateChange();
    });
  }
  for (const b of $$('[data-lock]')) b.addEventListener('click', () => {
    const k = b.dataset.lock;
    state.stats.lock[k] = !state.stats.lock[k];
    onStateChange();
  });
  for (const b of $$('[data-mode-tab]')) b.addEventListener('click', () => { setAppView('ig'); setMode(b.dataset.modeTab); });
  onAppViewChange(() => { if (appView === 'fb') pause(); refreshControls(); layoutPreview(); requestRender(); });
  $('.mode-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tabs = $$('[role="tab"]', $('.mode-tabs'));
    const cur = tabs.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const next = tabs[(cur + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.click();
    next.focus();
  });
  for (const b of $$('[data-ui-lang]')) b.addEventListener('click', () => setUiLang(b.dataset.uiLang));
  // Нікнейм: лише a–z 0–9 . _ ; у кадр потрапляє тільки валідне значення
  const nick = $('#nickInput');
  nick.addEventListener('input', () => {
    const raw = nick.value;
    const clean = raw.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30);
    if (clean !== raw) {
      const pos = Math.max(0, nick.selectionStart - (raw.length - clean.length));
      nick.value = clean;
      try { nick.setSelectionRange(pos, pos); } catch (_) {}
    }
    const err = nickErrorText(clean);
    $('#nickErr').textContent = err || (clean !== raw.toLowerCase() ? t('nick.stripped') : '');
    nick.classList.toggle('invalid', !!err);
    if (!err) {
      state.author.nickname = clean;
      saveState();
      clearAuthorAvatarCache();
      requestRender();
    }
  });
  nick.addEventListener('blur', () => {
    if (nickError(nick.value)) { nick.value = state.author.nickname; nick.classList.remove('invalid'); $('#nickErr').textContent = ''; }
  });
  $('#btnNick').addEventListener('click', () => {
    state.author.nickname = Nick.generate();
    clearAuthorAvatarCache();
    $('#nickInput').value = state.author.nickname;
    $('#nickErr').textContent = '';
    $('#nickInput').classList.remove('invalid');
    onStateChange();
  });
  $('#btnStats').addEventListener('click', () => { randomizeStats(); onStateChange(); });
  $('#loopToggle').addEventListener('change', (e) => { state.loop = e.target.checked; saveState(); });

  $('#framePreset').addEventListener('change', (e) => {
    const v = e.target.value;
    if (v === 'custom') { $('#customFrameRow').hidden = false; return; }
    const [w, h] = v.split('x').map(Number);
    setFrame(w, h);
  });
  for (const id of ['#frameW', '#frameH']) $(id).addEventListener('change', () => setFrame(+$('#frameW').value, +$('#frameH').value));

  $('#btnApplyRef').addEventListener('click', () => applyReferencePreset(state.look.calibRef));
  $('#btnPresetSave').addEventListener('click', savePresetFile);
  $('#btnPresetLoad').addEventListener('click', () => $('#presetInput').click());
  $('#presetInput').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) await loadPresetFile(f);
  });
  $('#btnReset').addEventListener('click', async () => {
    if (!confirm(t('reset.confirm'))) return;
    const mode = state.mode;
    replaceState(structuredClone(DEFAULT_STATE));
    state.mode = mode;
    invalidateTimeline();
    await loadAllAvatars();
    buildAvatarUI();
    afterFrameChange();
    renderClipList();
    buildStickerUI();
    onStateChange();
  });

  // Медіа
  $('#btnAddFiles').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  $('#btnAddUrl').addEventListener('click', () => addFromUrl($('#mediaUrl').value));
  $('#mediaUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addFromUrl($('#mediaUrl').value); } });
  const dz = $('#dropzone');
  dz.addEventListener('dragover', (e) => { if (Array.from(e.dataTransfer.types).includes('Files')) dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', () => dz.classList.remove('over'));
  $('#clipList').addEventListener('input', onClipInput);
  $('#clipList').addEventListener('change', (e) => { if (e.target.matches('select, input[type=checkbox]')) onClipInput(e); });
  $('#clipList').addEventListener('click', onClipClick);
  $('#btnMusicAdd').addEventListener('click', () => $('#musicInput').click());
  $('#musicInput').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) { try { await setMusic(f); } catch (err) { toast(t('music.error', { err: err.message }), 'err'); } }
  });
  $('#btnMusicRemove').addEventListener('click', removeMusic);

  // Транспорт
  $('#btnPlay').addEventListener('click', () => (pv.playing ? pause() : play()));
  const seekEl = $('#seek');
  seekEl.addEventListener('pointerdown', () => { setSeekDragging(true); });
  window.addEventListener('pointerup', () => { setSeekDragging(false); });
  seekEl.addEventListener('input', () => seek(parseFloat(seekEl.value)));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || appView === 'fb') return;
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select', 'button'].includes(tag) || $('#exportDlg').open) return;
    e.preventDefault();
    pv.playing ? pause() : play();
  });

  // Експорт
  $('#btnExportTop').addEventListener('click', openExportDialog);
  $('#btnExportSide').addEventListener('click', openExportDialog);
}
function nickErrorText(n) {
  const code = nickError(n);
  return code ? t('nick.' + code) : '';
}
function clearAuthorAvatarCache() {
  for (const k of [...defaultAvatarCache.keys()]) if (k.startsWith('author|')) defaultAvatarCache.delete(k);
  refreshAvatarPreviews();
}

export function randomizeStats() {
  const S = state.stats, Lk = S.lock;
  const noise = () => 1 + (Math.random() * 2 - 1) * 0.04;
  const views = Math.exp(rand(Math.log(5e4), Math.log(2e7)));
  const likes = Lk.likes ? S.likes : Math.max(1, Math.round(views * rand(0.03, 0.10) * noise()));
  if (!Lk.likes) S.likes = likes;
  if (!Lk.comments) S.comments = Math.max(0, Math.round(likes * rand(0.005, 0.04) * noise()));
  if (!Lk.reposts) S.reposts = Math.max(0, Math.round(likes * rand(0.05, 0.4) * noise()));
  if (!Lk.saves) S.saves = Math.max(0, Math.round(likes * rand(0.05, 0.6) * noise()));
}

// ----- Кадр / пресет макета -----
function syncFramePresetUI() {
  const key = `${state.frame.w}x${state.frame.h}`;
  const sel = $('#framePreset');
  const known = [...sel.options].some((o) => o.value === key);
  if (document.activeElement !== sel) sel.value = known ? key : 'custom';
  $('#customFrameRow').hidden = known && sel.value !== 'custom';
  if (document.activeElement !== $('#frameW')) $('#frameW').value = state.frame.w;
  if (document.activeElement !== $('#frameH')) $('#frameH').value = state.frame.h;
}
function setFrame(w, h) {
  if (!Number.isFinite(w) || !Number.isFinite(h)) return;
  state.frame.w = clamp(Math.round(w / 2) * 2, 240, 4096);
  state.frame.h = clamp(Math.round(h / 2) * 2, 240, 4096);
  afterFrameChange();
  onStateChange();
}
export function afterFrameChange() { layoutPreview(); }

// ----- Аватарки -----
function buildAvatarUI() {
  const box = $('#avatarList');
  box.innerHTML = '';
  for (const slot of AVATAR_SLOTS) {
    if (!AVATAR_MODES[slot].includes(state.mode)) continue;
    const a = state.avatars[slot];
    const row = document.createElement('div');
    row.className = 'av-row';
    row.dataset.slot = slot;
    row.innerHTML = `
      <canvas width="92" height="92"></canvas>
      <div class="av-ctl">
        <div class="av-name">${escapeHtml(t('av.' + slot))}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn small" type="button" data-av="upload">${escapeHtml(t('av.upload'))}</button>
          <button class="btn small" type="button" data-av="url">${escapeHtml(t('av.url'))}</button>
          <button class="btn small" type="button" data-av="random" title="${escapeHtml(t('av.random'))}" aria-label="${escapeHtml(t('av.random'))}">🎲</button>
          <button class="btn small ghost" type="button" data-av="reset">${escapeHtml(t('av.reset'))}</button>
          <input type="file" accept="image/*" hidden data-av="file">
        </div>
        <label class="mini">${escapeHtml(t('av.zoom'))}<input type="range" min="1" max="4" step="0.01" value="${a.zoom}" data-av="zoom"></label>
        <label class="mini">${escapeHtml(t('av.x'))}<input type="range" min="-1" max="1" step="0.01" value="${a.x}" data-av="x"></label>
        <label class="mini">${escapeHtml(t('av.y'))}<input type="range" min="-1" max="1" step="0.01" value="${a.y}" data-av="y"></label>
      </div>`;
    box.append(row);
  }
  const resetSliders = (row, slot) => { for (const k of ['zoom', 'x', 'y']) $(`[data-av=${k}]`, row).value = state.avatars[slot][k]; };
  const applyBlob = async (row, slot, blob) => {
    state.avatars[slot] = { ...state.avatars[slot], data: await blobToAvatarData(blob), zoom: 1, x: 0, y: 0 };
    resetSliders(row, slot);
    await loadAvatarImage(slot);
    saveState();
    refreshAvatarPreviews();
    requestRender();
  };
  box.oninput = (e) => {
    const el = e.target.closest('[data-av]');
    if (!el || !['zoom', 'x', 'y'].includes(el.dataset.av)) return;
    const slot = el.closest('.av-row').dataset.slot;
    state.avatars[slot][el.dataset.av] = parseFloat(el.value);
    saveState();
    refreshAvatarPreviews();
    requestRender();
  };
  box.onclick = async (e) => {
    const el = e.target.closest('[data-av]');
    if (!el) return;
    const row = el.closest('.av-row');
    const slot = row.dataset.slot;
    const act = el.dataset.av;
    if (act === 'upload') $('[data-av=file]', row).click();
    if (act === 'reset' || act === 'random') {
      state.avatars[slot] = { data: null, zoom: 1, x: 0, y: 0, seed: act === 'random' ? 1 + Math.floor(Math.random() * 1e6) : 0 };
      delete avatarImages[slot];
      resetSliders(row, slot);
      saveState();
      refreshAvatarPreviews();
      requestRender();
    }
    if (act === 'url') {
      const raw = prompt(t('av.urlPrompt'));
      if (!raw) return;
      try {
        const u = new URL(raw.trim());
        if (!/^https?:$/.test(u.protocol)) throw new Error('protocol');
        const res = await fetch(u.href, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await applyBlob(row, slot, await res.blob());
      } catch (err) {
        console.warn(err);
        toast(t('av.urlFail'), 'err', 7000);
      }
    }
  };
  box.onchange = async (e) => {
    const el = e.target.closest('[data-av=file]');
    if (!el || !el.files[0]) return;
    const row = el.closest('.av-row');
    try { await applyBlob(row, row.dataset.slot, el.files[0]); }
    catch (err) { toast(t('av.loadFail'), 'err'); }
    el.value = '';
  };
  refreshAvatarPreviews();
}
export function refreshAvatarPreviews() {
  for (const row of $$('#avatarList .av-row')) {
    const c = $('canvas', row);
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    drawAvatar(x, row.dataset.slot, c.width / 2, c.height / 2, c.width);
  }
}

// ----- Пресети JSON -----
function savePresetFile() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'overlay-studio-preset.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
/** Applies saved settings (JSON preset or a saved preset). Opens `mode` (default: the tab that is open now). */
export async function applySettingsObject(obj, mode = state.mode) {
  pause();
  const modeChanged = mode !== state.mode;
  replaceState(sanitizeState(deepMerge(DEFAULT_STATE, obj)));
  state.mode = mode;
  edit.slideId = modeChanged ? null : edit.slideId;
  if (modeChanged) pv.t = 0;
  edit.selected = null;
  invalidateTimeline();
  await loadAllAvatars();
  buildAvatarUI();
  await ensureFonts();
  afterFrameChange();
  renderClipList();
  buildStickerUI();
  onStateChange();
  updateTransport(true);
}
async function loadPresetFile(file) {
  try {
    // Пресет — це вигляд інтерфейсу; відкрита вкладка (Reels / Stories) лишається, як і після «Скинути все»
    await applySettingsObject(JSON.parse(await file.text()));
    toast(t('preset.loaded'), 'ok');
  } catch (e) {
    toast(t('preset.bad'), 'err');
  }
}

// ----- Калібрування: налаштування як на скріншотах -----
export function applyReferencePreset(ref) {
  const common = {
    mode: 'reels',
    locale: 'en',
    frame: { w: 1080, h: 2340 },
    progress: { mode: 'sequence' },
    look: { ...state.look, gradient: 100, font: 'inter' },
  };
  if (ref === 'reels-2') {
    Object.assign(state, common, {
      topBar: { show: true, friends: 3, offset: 0 },
      interested: { show: false },
      author: { nickname: 'lilyvandang', verified: true, follow: true },
      floating: { show: false },
      track: { ...state.track, show: false },
      caption: { text: '', placeholder: '' },
      stats: { ...state.stats, likes: 12000, comments: 1740, reposts: 9233, saves: 19200, hideLikes: true },
      nav: { variant: 'wide', slot3: 'messages', reelsIcon: 'square', dot: false },
    });
  } else {
    Object.assign(state, common, {
      topBar: { ...state.topBar, show: false },
      interested: { show: true },
      author: { nickname: 'nyra.mia2026', verified: false, follow: true },
      floating: { show: true },
      track: { show: true, kind: 'audio', artist: 'Portiz Music', title: 'Oops!' },
      caption: { text: 'Jugando un rato 😋\n#fyp', placeholder: '' },
      stats: { ...state.stats, likes: 12000, comments: 5201, reposts: 64000, saves: 123000, hideLikes: true },
      nav: { variant: 'compact', slot3: 'create', reelsIcon: 'clapper', dot: false },
    });
  }
  pv.t = 0;
  invalidateTimeline();
  clearAuthorAvatarCache();
  ensureFonts().then(requestRender);
  afterFrameChange();
  renderClipList();
  buildAvatarUI();
  onStateChange();
}

