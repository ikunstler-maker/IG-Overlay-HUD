import { $, $$, clamp, escapeHtml, fmtTime, pick, uid } from './utils.js';
import { appView, fbFileDrop } from './app-view.js';
import { t } from './ui-lang.js';
import { RANDOM_TRACKS, formatAgo, loc, randomComment } from './locales.js';
import { state } from './state.js';
import { ensureFonts } from './text.js';
import { clipLen, curList, displayTotal, getTimeline, invalidateTimeline } from './timeline.js';
import { pv, requestRender, seek, updateTransport } from './preview.js';
import { addFiles, copyClipTo, removeClip } from './media-input.js';
import { updateExportSummary } from './export.js';

// ============================== 15. UI: кліпи / слайди ==============================
const TIME_UNITS = ['s', 'm', 'h', 'd', 'w', 'y'];
export function clipSub(c) {
  return `${t(c.type === 'video' ? 'clip.video' : 'clip.photo')} · ${clipLen(c).toFixed(2)} ${t('unit.s')}${c.type === 'video' && c.muted ? ' · ' + t('clip.muted') : ''}`;
}
/** Завжди видима панель слайда сторіз: час публікації й коментарі */
function storyPanelHtml(c) {
  const ss = c.story;
  const units = TIME_UNITS.map((u) => `<option value="${u}" ${ss.timeUnit === u ? 'selected' : ''}>${escapeHtml(t('unit.' + u + 'Long'))}</option>`).join('');
  const cmts = ss.comments.map((x) => `
      <div class="comment-row" data-cmt="${escapeHtml(x.id)}">
        <input type="text" dir="auto" value="${escapeHtml(x.text)}" data-cmt-text placeholder="${escapeHtml(t('slide.cmtPh'))}" aria-label="${escapeHtml(t('slide.comment'))}">
        <button class="icon-btn" type="button" data-act="cmt-rand" title="${escapeHtml(t('slide.cmtRand'))}" aria-label="${escapeHtml(t('slide.cmtRand'))}">🎲</button>
        <button class="icon-btn" type="button" data-act="cmt-del" title="${escapeHtml(t('slide.cmtDel'))}" aria-label="${escapeHtml(t('slide.cmtDel'))}">✕</button>
      </div>`).join('');
  return `
    <div class="story-panel">
      <div class="posted-row">
        <span class="lbl">${escapeHtml(t('slide.posted'))}</span>
        <input type="number" class="num" min="0" max="999" step="1" value="${ss.timeValue}" data-story="timeValue" aria-label="${escapeHtml(t('slide.postedValue'))}">
        <select data-story="timeUnit" aria-label="${escapeHtml(t('slide.postedUnit'))}">${units}</select>
        <span class="ago-preview" data-ago title="${escapeHtml(t('slide.agoPreview'))}">${escapeHtml(formatAgo(ss.timeValue, ss.timeUnit, state.locale))}</span>
      </div>
      <div class="cmt-head">
        <label class="toggle"><input type="checkbox" data-story="reactions" ${ss.reactions ? 'checked' : ''}><span class="track"></span><span>${escapeHtml(t('slide.showComments'))}</span></label>
        <button class="icon-btn" type="button" data-act="cmt-rand-all" title="${escapeHtml(t('slide.cmtRandAll'))}" aria-label="${escapeHtml(t('slide.cmtRandAll'))}">🎲</button>
      </div>
      <div class="comments-list ${ss.reactions ? '' : 'is-disabled'}" data-cmt-list>
        ${cmts || `<span class="hint">${escapeHtml(t('slide.cmtEmpty'))}</span>`}
      </div>
      <button class="btn small cmt-add" type="button" data-act="cmt-add">${escapeHtml(t('slide.cmtAdd'))}</button>
    </div>`;
}
/** Додаткові налаштування слайда (у розгорнутому ⚙): рядок треку в шапці */
function storyBodyHtml(c) {
  const ss = c.story;
  const L = loc(state.locale);
  return `
    <div class="slide-group">
      <label class="toggle"><input type="checkbox" data-story="showAudio" ${ss.showAudio ? 'checked' : ''}><span class="track"></span><span>${escapeHtml(t('slide.audio'))}</span></label>
      <div class="row ${ss.showAudio ? '' : 'is-disabled'}" data-line-row><label>${escapeHtml(t('line.kind'))}</label><div class="ctl"><select data-story="lineKind">
        <option value="audio" ${ss.lineKind !== 'glasses' ? 'selected' : ''}>${escapeHtml(t('line.audio'))}</option>
        <option value="glasses" ${ss.lineKind === 'glasses' ? 'selected' : ''}>${escapeHtml(t('line.glasses'))}</option>
      </select></div></div>
      <div class="url-row ${ss.showAudio ? '' : 'is-disabled'}" data-audio-row ${ss.lineKind === 'glasses' ? 'hidden' : ''}>
        <input type="text" dir="auto" value="${escapeHtml(ss.audioText)}" data-story="audioText" placeholder="${escapeHtml(L.s.originalAudio)}">
        <button class="icon-btn" type="button" data-act="audio-rand" title="${escapeHtml(t('slide.audioRand'))}" aria-label="${escapeHtml(t('slide.audioRand'))}" style="width:32px;height:32px">🎲</button>
      </div>
    </div>`;
}
export function renderClipList() {
  const ul = $('#clipList');
  const list = curList();
  const stories = state.mode === 'stories';
  const other = stories ? 'Reels' : 'Stories';
  ul.innerHTML = '';
  list.forEach((c, i) => {
    const li = document.createElement('li');
    li.className = 'clip' + (c._open ? ' open' : '');
    li.dataset.id = c.id;
    const isVid = c.type === 'video';
    const durField = isVid ? `
          <div class="row"><label>${escapeHtml(t('clip.start'))}</label><div class="ctl">
            <input type="range" min="0" max="${c.srcDur}" step="0.01" value="${c.trimIn}" data-clip="trimIn">
            <input type="number" class="num" min="0" max="${c.srcDur}" step="0.01" value="${c.trimIn.toFixed(2)}" data-clip="trimIn"></div></div>
          <div class="row"><label>${escapeHtml(t('clip.end'))}</label><div class="ctl">
            <input type="range" min="0" max="${c.srcDur}" step="0.01" value="${c.trimOut}" data-clip="trimOut">
            <input type="number" class="num" min="0" max="${c.srcDur}" step="0.01" value="${c.trimOut.toFixed(2)}" data-clip="trimOut"></div></div>
          <div class="row"><label>${escapeHtml(t('clip.volume'))}</label><div class="ctl">
            <input type="range" min="0" max="1" step="0.01" value="${c.volume}" data-clip="volume"><output data-clip-out="volume">${Math.round(c.volume * 100)}%</output></div></div>
          <label class="toggle"><input type="checkbox" data-clip="muted" ${c.muted ? 'checked' : ''}><span class="track"></span><span>${escapeHtml(t('clip.mute'))}</span></label>`
      : stories ? `
          <div class="row"><label>${escapeHtml(t('clip.duration'))}</label><div class="ctl">
            <input type="number" class="num" min="0.5" max="120" step="0.1" value="${c.photoDur ?? ''}" placeholder="${state.stories.photoDur}" data-clip="photoDur">
            <span class="unit">${escapeHtml(t('slide.durHint'))}</span></div></div>`
      : `
          <div class="row"><label>${escapeHtml(t('clip.duration'))}</label><div class="ctl">
            <input type="range" min="0.5" max="15" step="0.1" value="${c.photoDur}" data-clip="photoDur">
            <input type="number" class="num" min="0.5" max="120" step="0.1" value="${c.photoDur}" data-clip="photoDur"></div></div>`;
    li.innerHTML = `
      <div class="clip-head">
        <span class="handle" title="${escapeHtml(t('clip.drag'))}">⋮⋮</span>
        <img class="thumb" alt="" src="${c.thumb}" data-act="goto">
        <div class="meta" data-act="toggle">
          <div class="name" title="${escapeHtml(c.name)}">${i + 1}. ${escapeHtml(c.name)}</div>
          <div class="sub" data-sub>${escapeHtml(clipSub(c))}</div>
        </div>
        <div class="btns">
          <button class="icon-btn" type="button" data-act="up" title="${escapeHtml(t('clip.up'))}" aria-label="${escapeHtml(t('clip.up'))}" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="icon-btn" type="button" data-act="down" title="${escapeHtml(t('clip.down'))}" aria-label="${escapeHtml(t('clip.down'))}" ${i === list.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="icon-btn" type="button" data-act="dup" title="${escapeHtml(t('clip.dup'))}" aria-label="${escapeHtml(t('clip.dup'))}">⧉</button>
          <button class="icon-btn" type="button" data-act="copy" title="${escapeHtml(t('clip.copyTo', { mode: other }))}" aria-label="${escapeHtml(t('clip.copyTo', { mode: other }))}">⇄</button>
          <button class="icon-btn" type="button" data-act="toggle" title="${escapeHtml(t('clip.settings'))}" aria-label="${escapeHtml(t('clip.settings'))}">⚙</button>
          <button class="icon-btn" type="button" data-act="del" title="${escapeHtml(t('clip.del'))}" aria-label="${escapeHtml(t('clip.del'))}">✕</button>
        </div>
      </div>
      ${stories && c.story ? storyPanelHtml(c) : ''}
      <div class="clip-body">
        ${durField}
        <div class="row"><label>${escapeHtml(t('clip.fit'))}</label><div class="ctl"><select data-clip="fit">
          <option value="cover" ${c.fit === 'cover' ? 'selected' : ''}>${escapeHtml(t('clip.cover'))}</option>
          <option value="contain" ${c.fit === 'contain' ? 'selected' : ''}>${escapeHtml(t('clip.contain'))}</option>
        </select></div></div>
        ${stories && c.story ? storyBodyHtml(c) : ''}
      </div>`;
    ul.append(li);
  });
  $('#clipCount').textContent = String(list.length);
  $('#emptyHint').hidden = list.length > 0;
  updateTotals();
}
export function updateTotals() {
  const tl = getTimeline();
  $('#totalDur').textContent = t('media.totalFmt', { mmss: fmtTime(tl.total), sec: tl.total.toFixed(2) });
  updateExportSummary();
  updateTransport(true);
}
function clipFromEvent(e) {
  const li = e.target.closest('li.clip');
  if (!li) return {};
  return { li, c: curList().find((x) => x.id === li.dataset.id) };
}
export function onClipInput(e) {
  const { li, c } = clipFromEvent(e);
  if (!c) return;
  const el = e.target;
  // Налаштування слайда сторіз
  if (el.dataset.story && c.story) {
    const key = el.dataset.story;
    if (key === 'showAudio' || key === 'reactions') {
      c.story[key] = el.checked;
      for (const sel of key === 'showAudio' ? ['[data-audio-row]', '[data-line-row]'] : ['[data-cmt-list]']) $(sel, li)?.classList.toggle('is-disabled', !el.checked);
    } else if (key === 'timeValue') {
      const v = parseInt(el.value, 10);
      if (Number.isFinite(v)) c.story.timeValue = clamp(v, 0, 999);
    } else c.story[key] = el.value;
    if (key === 'lineKind') { const ar = $('[data-audio-row]', li); if (ar) ar.hidden = el.value === 'glasses'; }
    if (key === 'timeValue' || key === 'timeUnit') {
      const pv2 = $('[data-ago]', li);
      if (pv2) pv2.textContent = formatAgo(c.story.timeValue, c.story.timeUnit, state.locale);
    }
    if (key === 'audioText') ensureFonts().then(requestRender);
    requestRender();
    return;
  }
  if (el.matches('[data-cmt-text]')) {
    const row = el.closest('[data-cmt]');
    const cm = c.story?.comments.find((x) => x.id === row.dataset.cmt);
    if (cm) { cm.text = el.value; ensureFonts().then(requestRender); }
    requestRender();
    return;
  }
  const clipEl = el.closest('[data-clip]');
  if (!clipEl) return;
  const key = clipEl.dataset.clip;
  if (key === 'muted') c.muted = clipEl.checked;
  else if (key === 'fit') c.fit = clipEl.value;
  else if (key === 'photoDur' && state.mode === 'stories' && c.type === 'image' && clipEl.value.trim() === '') c.photoDur = null;
  else {
    let v = parseFloat(clipEl.value);
    if (!Number.isFinite(v)) return;
    if (key === 'trimIn') v = clamp(v, 0, Math.max(0, c.trimOut - 0.1));
    if (key === 'trimOut') v = clamp(v, Math.min(c.srcDur, c.trimIn + 0.1), c.srcDur);
    if (key === 'photoDur') v = clamp(v, 0.5, 120);
    if (key === 'volume') v = clamp(v, 0, 1);
    c[key] = v;
    for (const other of $$(`[data-clip="${key}"]`, li)) if (other !== clipEl) other.value = key === 'volume' ? v : v.toFixed(2);
    const out = $(`[data-clip-out="${key}"]`, li);
    if (out) out.textContent = Math.round(v * 100) + '%';
  }
  const sub = $('[data-sub]', li);
  if (sub) sub.textContent = clipSub(c);
  invalidateTimeline();
  updateTotals();
  if (key === 'trimIn' && !pv.playing) {
    const it = getTimeline().items.find((x) => x.clip === c);
    if (it) seek(it.start);
  }
  requestRender();
}
export function onClipClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const { li, c } = clipFromEvent(e);
  if (!c) return;
  const list = curList();
  const i = list.indexOf(c);
  const act = btn.dataset.act;
  // Коментарі й трек слайда
  if (act.startsWith('cmt-') || act === 'audio-rand') {
    const ss = c.story;
    if (!ss) return;
    const row = btn.closest('[data-cmt]');
    const fresh = (old) => { let x; do x = randomComment(state.locale); while (x === old); return x; };
    if (act === 'cmt-rand' || act === 'cmt-rand-all') {
      // Лише оновлюємо значення полів — без перебудови списку (фокус і прокрутка лишаються)
      const targets = act === 'cmt-rand' ? ss.comments.filter((x) => row && x.id === row.dataset.cmt) : ss.comments;
      for (const cm of targets) {
        cm.text = fresh(cm.text);
        const inp = $(`[data-cmt="${CSS.escape(cm.id)}"] [data-cmt-text]`, li);
        if (inp) inp.value = cm.text;
      }
    } else {
      let focusId = null;
      if (act === 'cmt-add') { focusId = uid(); ss.comments.push({ id: focusId, text: randomComment(state.locale) }); ss.reactions = true; }
      if (act === 'cmt-del' && row) ss.comments = ss.comments.filter((x) => x.id !== row.dataset.cmt);
      if (act === 'audio-rand') { ss.audioText = pick(RANDOM_TRACKS.filter((x) => x !== (ss.audioText || '').trim())); ss.showAudio = true; ss.lineKind = 'audio'; }
      renderClipList();
      if (focusId) $(`#clipList [data-cmt="${CSS.escape(focusId)}"] [data-cmt-text]`)?.focus();
    }
    ensureFonts().then(requestRender);
    requestRender();
    return;
  }
  if (act === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
  else if (act === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
  else if (act === 'dup') {
    const copy = { ...c, id: uid(), _open: false };
    if (c.story) copy.story = { ...structuredClone({ ...c.story }), comments: c.story.comments.map((x) => ({ ...x, id: uid() })), stickers: c.story.stickers.map((s) => ({ ...s, id: uid() })) };
    list.splice(i + 1, 0, copy);
  }
  else if (act === 'copy') { copyClipTo(c, state.mode === 'stories' ? 'reels' : 'stories'); return; }
  else if (act === 'del') removeClip(c.id);
  else if (act === 'toggle') { c._open = !c._open; li.classList.toggle('open', c._open); return; }
  else if (act === 'goto') {
    const it = getTimeline().items[i];
    if (it) seek(it.start + 0.001);
    return;
  }
  invalidateTimeline();
  renderClipList();
  seek(Math.min(pv.t, displayTotal()));
}
export function setupClipDnD() {
  const ul = $('#clipList');
  let dragId = null;
  ul.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.handle');
    if (h) h.closest('li.clip').draggable = true;
  });
  ul.addEventListener('dragstart', (e) => {
    const li = e.target.closest('li.clip');
    if (!li || !li.draggable) return;
    dragId = li.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/x-reels-clip', dragId);
    li.classList.add('dragging');
  });
  const clearMarks = () => $$('.clip', ul).forEach((x) => x.classList.remove('drop-before', 'drop-after', 'dragging'));
  ul.addEventListener('dragover', (e) => {
    if (!dragId) return;
    e.preventDefault();
    const li = e.target.closest('li.clip');
    $$('.clip', ul).forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    if (!li || li.dataset.id === dragId) return;
    const r = li.getBoundingClientRect();
    li.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  ul.addEventListener('drop', (e) => {
    if (!dragId) return;
    e.preventDefault();
    e.stopPropagation();
    const list = curList();
    const li = e.target.closest('li.clip');
    const from = list.findIndex((c) => c.id === dragId);
    if (li && li.dataset.id !== dragId && from >= 0) {
      const r = li.getBoundingClientRect();
      const after = e.clientY >= r.top + r.height / 2;
      const [c] = list.splice(from, 1);
      let to = list.findIndex((x) => x.id === li.dataset.id);
      if (after) to++;
      list.splice(to, 0, c);
      invalidateTimeline();
      renderClipList();
      requestRender();
    }
    dragId = null;
    clearMarks();
  });
  ul.addEventListener('dragend', () => {
    dragId = null;
    clearMarks();
    $$('.clip', ul).forEach((x) => { x.draggable = false; });
  });
}
export function setupFileDrop() {
  const overlay = $('#dropOverlay');
  let depth = 0;
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; overlay.hidden = false; } });
  window.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; overlay.hidden = true; } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    overlay.hidden = true;
    if (appView === 'fb') fbFileDrop(e.dataTransfer.files, e);
    else addFiles(e.dataTransfer.files);
  });
}

