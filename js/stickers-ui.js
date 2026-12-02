import { $, $$, clamp, escapeHtml, toast, uid } from './utils.js';
import { t } from './ui-lang.js';
import { loc } from './locales.js';
import { state } from './state.js';
import { ensureFonts, graphemes } from './text.js';
import { ANSWER_THEMES } from './stickers.js';
import { currentSlide, edit, pause, pv, requestRender, selectedSticker } from './preview.js';

// ============================== 16. UI: стікери ==============================
function stickerLabel(s) {
  const L = loc(state.locale);
  const base = t('stk.' + s.type);
  const txt = (s.type === 'link' || s.type === 'text') ? s.text : (s.prompt || (s.type === 'question' ? L.s.askQuestion : ''));
  const short = graphemes((txt || '').replace(/\s+/g, ' ').trim()).slice(0, 18).join('');
  return short ? `${base}: ${short}` : base;
}
export function addSticker(type) {
  const slide = currentSlide();
  if (!slide) { toast(t('stk.noSlide'), 'warn'); return; }
  pause();
  const L = loc(state.locale);
  const s = {
    id: uid(), type, x: 0.5, y: clamp(0.36 + (slide.story.stickers.length % 5) * 0.09, 0.2, 0.8), scale: 1, rotation: 0,
    text: type === 'link' ? 'LINK.COM' : type === 'text' ? L.s.textSticker : '',
    color: type === 'link' ? '#0072ff' : '#ffffff',
    bgColor: type === 'link' ? '#ffffff' : '#000000',
    prompt: type === 'answer' ? L.s.answerPrompt : '',   // порожнє питання = текст з мови кадру
    answer: type === 'answer' ? L.s.answer : '',
    theme: 'cyan', textBgStyle: type === 'text' ? 'solid' : 'none',
  };
  slide.story.stickers.push(s);
  edit.selected = s.id;
  buildStickerUI();
  ensureFonts().then(requestRender);
  requestRender();
}
export function deleteSticker(id) {
  const slide = currentSlide();
  if (!slide) return;
  slide.story.stickers = slide.story.stickers.filter((s) => s.id !== id);
  if (edit.selected === id) edit.selected = null;
  buildStickerUI();
  requestRender();
}
export function syncStickerSliders(s) {
  const ed = $('#stickerEditor');
  for (const k of ['scale', 'rotation']) {
    const el = $(`[data-stk="${k}"]`, ed);
    if (el && document.activeElement !== el) el.value = s[k];
    const out = $(`[data-stk-out="${k}"]`, ed);
    if (out) out.textContent = k === 'scale' ? `${Math.round(s.scale * 100)}%` : `${Math.round(s.rotation)}°`;
  }
}
export function buildStickerUI() {
  const chips = $('#stickerChips'), ed = $('#stickerEditor');
  if (!chips) return;
  const slide = currentSlide();
  const st = slide?.story?.stickers || [];
  // На сенсорних екранах жест над стікером інакше став би прокручуванням сторінки (pointercancel).
  // Без стікерів прев'ю лишається звичайною областю для прокручування.
  pv.canvas.style.touchAction = state.mode === 'stories' && st.length ? 'none' : '';
  chips.innerHTML = st.length ? '' : `<span class="hint">${escapeHtml(t(slide ? 'stk.empty' : 'stk.noSlide'))}</span>`;
  for (const s of st) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.stkId = s.id;
    b.setAttribute('aria-pressed', String(s.id === edit.selected));
    b.textContent = stickerLabel(s);
    chips.append(b);
  }
  const s = st.find((x) => x.id === edit.selected);
  ed.hidden = !s;
  if (!s) { ed.innerHTML = ''; return; }
  const L = loc(state.locale);
  const field = (label, html) => `<div class="row col"><label>${escapeHtml(label)}</label>${html}</div>`;
  const color = (label, prop) => `<div class="row"><label>${escapeHtml(label)}</label><div class="ctl"><input type="color" value="${escapeHtml(s[prop])}" data-stk="${prop}"></div></div>`;
  let html = '';
  if (s.type === 'link') {
    html += field(t('stk.f.text'), `<input type="text" dir="auto" value="${escapeHtml(s.text)}" data-stk="text" maxlength="60">`);
    html += color(t('stk.f.textColor'), 'color') + color(t('stk.f.bg'), 'bgColor');
  } else if (s.type === 'question') {
    html += field(t('stk.f.prompt'), `<input type="text" dir="auto" value="${escapeHtml(s.prompt)}" data-stk="prompt" placeholder="${escapeHtml(L.s.askQuestion)}" maxlength="120">`);
  } else if (s.type === 'answer') {
    html += field(t('stk.f.prompt'), `<input type="text" dir="auto" value="${escapeHtml(s.prompt)}" data-stk="prompt" maxlength="120">`);
    html += field(t('stk.f.answer'), `<textarea dir="auto" rows="2" data-stk="answer" maxlength="240">${escapeHtml(s.answer)}</textarea>`);
    html += `<div class="row"><label>${escapeHtml(t('stk.f.theme'))}</label><div class="ctl"><select data-stk="theme">${
      Object.keys(ANSWER_THEMES).map((k) => `<option value="${k}" ${s.theme === k ? 'selected' : ''}>${escapeHtml(t('theme.' + k))}</option>`).join('')}</select></div></div>`;
  } else {
    html += field(t('stk.f.text'), `<textarea dir="auto" rows="2" data-stk="text" maxlength="200">${escapeHtml(s.text)}</textarea>`);
    html += color(t('stk.f.textColor'), 'color');
    html += `<div class="row"><label>${escapeHtml(t('stk.f.bgStyle'))}</label><div class="ctl"><select data-stk="textBgStyle">${
      ['none', 'solid', 'translucent'].map((k) => `<option value="${k}" ${s.textBgStyle === k ? 'selected' : ''}>${escapeHtml(t('bg.' + k))}</option>`).join('')}</select></div></div>`;
    if (s.textBgStyle !== 'none') html += color(t('stk.f.bg'), 'bgColor');
  }
  html += `<div class="row"><label>${escapeHtml(t('stk.f.scale'))}</label><div class="ctl"><input type="range" min="0.3" max="4" step="0.01" value="${s.scale}" data-stk="scale"><output data-stk-out="scale"></output></div></div>`;
  html += `<div class="row"><label>${escapeHtml(t('stk.f.rotation'))}</label><div class="ctl"><input type="range" min="-180" max="180" step="1" value="${s.rotation}" data-stk="rotation"><output data-stk-out="rotation"></output></div></div>`;
  ed.innerHTML = `
    <div class="head"><span>${escapeHtml(t('stk.settings'))}</span><span class="tools">
      <button class="icon-btn" type="button" data-stk-act="center" title="${escapeHtml(t('stk.center'))}" aria-label="${escapeHtml(t('stk.center'))}">⌖</button>
      <button class="icon-btn" type="button" data-stk-act="front" title="${escapeHtml(t('stk.front'))}" aria-label="${escapeHtml(t('stk.front'))}">⇡</button>
      <button class="icon-btn" type="button" data-stk-act="dup" title="${escapeHtml(t('stk.dup'))}" aria-label="${escapeHtml(t('stk.dup'))}">⧉</button>
      <button class="icon-btn" type="button" data-stk-act="del" title="${escapeHtml(t('stk.del'))}" aria-label="${escapeHtml(t('stk.del'))}">🗑</button>
    </span></div>${html}`;
  syncStickerSliders(s);
}
export function setupStickerUI() {
  for (const b of $$('[data-add-sticker]')) b.addEventListener('click', () => addSticker(b.dataset.addSticker));
  $('#stickerChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stk-id]');
    if (!b) return;
    edit.selected = b.dataset.stkId;
    pause();
    buildStickerUI();
    requestRender();
  });
  const ed = $('#stickerEditor');
  const onEdit = (e) => {
    const el = e.target.closest('[data-stk]');
    const s = selectedSticker();
    if (!el || !s) return;
    const k = el.dataset.stk;
    s[k] = (k === 'scale' || k === 'rotation') ? parseFloat(el.value) : el.value;
    if (k === 'scale' || k === 'rotation') syncStickerSliders(s);
    const chip = $(`[data-stk-id="${CSS.escape(s.id)}"]`);
    if (chip) chip.textContent = stickerLabel(s);
    if (k === 'textBgStyle' && e.type === 'change') buildStickerUI();
    if (k === 'text' || k === 'prompt' || k === 'answer') ensureFonts().then(requestRender);
    requestRender();
  };
  ed.addEventListener('input', onEdit);
  ed.addEventListener('change', onEdit);
  // Редагування ставить відтворення на паузу: інакше на межі слайда редактор перебудувався б посеред введення
  ed.addEventListener('focusin', () => { if (pv.playing) pause(); });
  ed.addEventListener('click', (e) => {
    const b = e.target.closest('[data-stk-act]');
    const s = selectedSticker();
    const slide = currentSlide();
    if (!b || !s || !slide) return;
    const act = b.dataset.stkAct;
    if (act === 'del') return deleteSticker(s.id);
    if (act === 'center') { s.x = 0.5; s.y = 0.5; s.rotation = 0; }
    if (act === 'front') { slide.story.stickers = slide.story.stickers.filter((x) => x !== s).concat(s); }
    if (act === 'dup') {
      const c = { ...s, id: uid(), x: clamp(s.x + 0.04, 0, 1), y: clamp(s.y + 0.04, 0, 1) };
      slide.story.stickers.push(c);
      edit.selected = c.id;
    }
    buildStickerUI();
    requestRender();
  });
}

