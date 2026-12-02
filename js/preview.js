import { $, clamp, fmtTime } from './utils.js';
import { t } from './ui-lang.js';
import { state } from './state.js';
import { clipProgressAt, displayTotal, getTimeline, storyAt } from './timeline.js';
import { BASE_W, STORY, makeR, renderFrame } from './render.js';
import { storyGeom, storySegments } from './stories.js';
import { drawStickerSelection, stickerCenter, stickerHandle, stickerHit } from './stickers.js';
import { Player } from './player.js';
import { buildStickerUI, deleteSticker, syncStickerSliders } from './stickers-ui.js';
import { exportJob } from './export.js';

// ============================== 13. Прев'ю ==============================
export const pv = {
  canvas: $('#preview'),
  ctx: null,
  t: 0,
  playing: false,
  t0: 0,
  wall0: 0,
  dirty: true,
};
pv.ctx = pv.canvas.getContext('2d');
let audioRig = null;  // {ctx, out}
function getAudioRig(create = false) {
  if (!audioRig && create) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const ctx = new AC();
      audioRig = { ctx, out: ctx.destination };
    }
  }
  return audioRig;
}
export const player = new Player({ getAudio: () => getAudioRig(false) });
player.onFrame = () => { pv.dirty = true; };

// Редагування стікерів у прев'ю (лише сторіз). Рамка вибору малюється поверх кадру й не експортується.
export const edit = { selected: null, drag: null, slideId: null };

export function requestRender() { pv.dirty = true; }
function previewMedia(t) {
  const tl = getTimeline();
  return { layers: player.layers(tl, t), total: displayTotal(), clipProgress: clipProgressAt(tl, t), tl };
}
function renderPreview() {
  const { width: W, height: H } = pv.canvas;
  renderFrame(pv.ctx, pv.t, state, W, H, previewMedia(pv.t));
  if (state.mode === 'stories' && edit.selected) {
    const s = selectedSticker();
    if (s) drawStickerSelection(pv.ctx, makeR(state, W, H), s);
  }
}
export function play() {
  const rig = getAudioRig(true);
  rig?.ctx.resume?.();
  player.unlock();
  if (pv.t >= displayTotal() - 1e-3) pv.t = 0;
  pv.playing = true;
  pv.t0 = pv.t;
  pv.wall0 = performance.now();
  updatePlayButton();
}
export function pause() {
  pv.playing = false;
  player.pauseAll();
  pv.dirty = true;
  updatePlayButton();
}
export function seek(t) {
  pv.t = clamp(t, 0, displayTotal());
  if (pv.playing) { pv.t0 = pv.t; pv.wall0 = performance.now(); }
  pv.dirty = true;
}
export function updatePlayButton() {
  $('#icPlay').hidden = pv.playing;
  $('#icPause').hidden = !pv.playing;
  $('#btnPlay').setAttribute('aria-label', t(pv.playing ? 'transport.pause' : 'transport.playAria'));
}
let lastUiUpdate = 0;
export let seekDragging = false;
export function setSeekDragging(v) { seekDragging = v; }
export function updateTransport(force = false) {
  const now = performance.now();
  if (!force && now - lastUiUpdate < 60) return;
  lastUiUpdate = now;
  const total = displayTotal();
  const seekEl = $('#seek');
  seekEl.max = String(total);
  if (!seekDragging) seekEl.value = String(pv.t);
  $('#timeLabel').textContent = `${fmtTime(pv.t)} / ${fmtTime(total)}`;
}
// Помилка в одному кадрі не повинна зупиняти цикл прев'ю назавжди
export let loopErr = '';
export function loop(now) {
  try { loopStep(now); } catch (e) {
    const msg = String(e?.stack || e);
    if (msg !== loopErr) { loopErr = msg; console.error(e); }
    if (pv.ctx.reset) pv.ctx.reset(); else pv.ctx.setTransform(1, 0, 0, 1, 0, 0);   // незбалансований save()
  }
  requestAnimationFrame(loop);
}
function loopStep(now) {
  if (pv.playing) {
    const total = displayTotal();
    let tt = pv.t0 + (now - pv.wall0) / 1000;
    if (tt >= total) {
      if (state.loop) {
        tt = total > 0 ? tt % total : 0;
        pv.t0 = tt;
        pv.wall0 = now;
        player.pauseAll();
      } else {
        tt = total;
        pv.t = tt;
        pause();
      }
    }
    pv.t = tt;
  }
  const tl = getTimeline();
  if (!exportJob?.realtimeBusy) player.update(tl, pv.t, pv.playing);
  if (pv.playing || pv.dirty) {
    pv.dirty = false;
    renderPreview();
    updateTransport();
  }
  // Зміна поточного слайда → оновити список стікерів
  if (state.mode === 'stories') {
    const sid = storyAt(tl, pv.t)?.slide.id || null;
    if (sid !== edit.slideId) {
      edit.slideId = sid;
      if (edit.selected && !selectedSticker()) edit.selected = null;
      buildStickerUI();
    }
  }
}

export function layoutPreview() {
  const inner = $('#stageInner');
  const phone = $('#phone');
  const r = inner.getBoundingClientRect();
  const ar = state.frame.w / state.frame.h;
  let h = Math.max(220, r.height - 8), w = h * ar;
  const maxW = Math.max(160, r.width - 24);
  if (w > maxW) { w = maxW; h = w / ar; }
  phone.style.width = Math.round(w) + 'px';
  phone.style.height = Math.round(w / ar) + 'px';
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const cw = Math.max(2, Math.round(w * dpr / 2) * 2);
  const ch = Math.max(2, Math.round(cw / ar));
  if (pv.canvas.width !== cw || pv.canvas.height !== ch) {
    pv.canvas.width = cw;
    pv.canvas.height = ch;
  }
  pv.dirty = true;
}

// ----- Взаємодія з прев'ю: стікери й перемотування по сегментах -----
function currentStory() { return state.mode === 'stories' ? storyAt(getTimeline(), pv.t) : null; }
export function currentSlide() { return currentStory()?.slide || null; }
export function selectedSticker() {
  const sl = currentSlide();
  return sl?.story?.stickers.find((s) => s.id === edit.selected) || null;
}
function canvasPoint(e) {
  const r = pv.canvas.getBoundingClientRect();
  const s = pv.canvas.width / BASE_W;
  return {
    x: ((e.clientX - r.left) / r.width) * pv.canvas.width / s,
    y: ((e.clientY - r.top) / r.height) * pv.canvas.height / s,
  };
}
export function previewR() { return makeR(state, pv.canvas.width, pv.canvas.height); }
function stickerUnder(R, p) {
  const st = currentSlide()?.story?.stickers || [];
  for (let i = st.length - 1; i >= 0; i--) if (stickerHit(R, st[i], p.x, p.y)) return st[i];
  return null;
}
function segmentUnder(R, p) {
  const g = storyGeom(R);
  if (p.y < g.barsTop - 12 || p.y > g.barsTop + STORY.barH + 14) return null;
  const tl = getTimeline();
  const x = R.rtl ? BASE_W - p.x : p.x;
  for (const seg of storySegments(R, tl, currentStory())) {
    if (seg.media >= 0 && x >= seg.x - STORY.barGap / 2 && x <= seg.x + seg.w + STORY.barGap / 2) {
      return { item: tl.items[seg.media], frac: clamp((x - seg.x) / seg.w, 0, 0.999) };
    }
  }
  return null;
}
export function setupCanvasInteraction() {
  const cv = pv.canvas;
  cv.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'stories' || exportJob || e.button !== 0) return;
    const R = previewR();
    const p = canvasPoint(e);
    const sel = selectedSticker();
    if (sel) {
      const h = stickerHandle(R, sel);
      if (Math.hypot(p.x - h.x, p.y - h.y) <= 15) return startDrag(e, R, sel, 'transform', p);
    }
    const s = stickerUnder(R, p);
    if (s) {
      if (edit.selected !== s.id) { edit.selected = s.id; buildStickerUI(); }
      return startDrag(e, R, s, 'move', p);
    }
    const seg = segmentUnder(R, p);
    if (seg?.item) { seek(seg.item.start + seg.frac * seg.item.len); return; }
    if (edit.selected) { edit.selected = null; buildStickerUI(); requestRender(); }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e);
    if (edit.drag) {
      // кнопку відпустили поза полотном (контекстне меню, втрачене захоплення) — завершуємо перетягування
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { end(); return; }
      const d = edit.drag, s = d.sticker;
      if (d.kind === 'move') {
        s.x = clamp(d.x0 + (p.x - d.px) / BASE_W, -0.2, 1.2);
        s.y = clamp(d.y0 + (p.y - d.py) / d.Hp, -0.2, 1.2);
      } else {
        // Кут накопичуємо приростами, щоб перехід atan2 через ±180° не давав стрибка на 360°
        const a1 = Math.atan2(p.y - d.cy, p.x - d.cx);
        let da = a1 - d.aPrev;
        if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
        d.aPrev = a1;
        d.rot += da * 180 / Math.PI;
        const r = ((d.rot + 180) % 360 + 360) % 360 - 180;   // −180…180, як у повзунка
        s.rotation = Math.round(r * 10) / 10;
        const r0 = Math.hypot(d.px - d.cx, d.py - d.cy), r1 = Math.hypot(p.x - d.cx, p.y - d.cy);
        if (r0 > 1) s.scale = clamp(d.sc0 * r1 / r0, 0.3, 4);
      }
      syncStickerSliders(s);
      requestRender();
      return;
    }
    if (state.mode !== 'stories') { cv.className = ''; return; }
    const R = previewR();
    const sel = selectedSticker();
    const onHandle = sel && Math.hypot(p.x - stickerHandle(R, sel).x, p.y - stickerHandle(R, sel).y) <= 15;
    cv.className = onHandle || stickerUnder(R, p) ? 'can-grab' : segmentUnder(R, p) ? 'can-seek' : '';
  });
  const end = () => { if (edit.drag) { edit.drag = null; cv.classList.remove('grabbing'); } };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', end);
  cv.addEventListener('keydown', (e) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && edit.selected) { e.preventDefault(); deleteSticker(edit.selected); }
  });
}
function startDrag(e, R, s, kind, p) {
  pause();  // робота зі стікером ставить відео на паузу
  const c = stickerCenter(R, s);
  edit.drag = { kind, sticker: s, px: p.x, py: p.y, x0: s.x, y0: s.y, rot: s.rotation || 0, aPrev: Math.atan2(p.y - c.y, p.x - c.x), sc0: s.scale || 1, cx: c.x, cy: c.y, Hp: R.Hp };
  pv.canvas.setPointerCapture?.(e.pointerId);
  pv.canvas.classList.add('grabbing');
  pv.canvas.focus({ preventScroll: true });
  requestRender();
  e.preventDefault();
}

