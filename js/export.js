import { $, $$, clamp, escapeHtml, fmtTime, once, toast } from './utils.js';
import { t } from './ui-lang.js';
import { saveState, state } from './state.js';
import { ensureFonts } from './text.js';
import { loadAllAvatars } from './avatars.js';
import { activeItems, clipProgressAt, curList, getTimeline, music } from './timeline.js';
import { renderFrame } from './render.js';
import { Player } from './player.js';
import { edit, pause, requestRender } from './preview.js';
import { afterFrameChange, onStateChange, refreshControls } from './settings-ui.js';

// ============================== 18. Експорт ==============================
let mbPromise = null;
export function loadMediabunny() {
  if (!mbPromise) mbPromise = import('mediabunny').catch((e) => { mbPromise = null; throw e; });
  return mbPromise;
}
export let exportJob = null;  // {ac, realtimeBusy}
export let lastExport = null; // {blob, url, name}
let lastFailedOpts = null;

function defaultFileName() { return state.export.filename || (state.mode === 'stories' ? 'story' : 'reels'); }
export function updateExportSummary() {
  const el = $('#exportSummary');
  if (!el) return;
  const e = state.export;
  el.textContent = t('export.summary', {
    mode: state.mode === 'stories' ? 'Stories' : 'Reels', w: state.frame.w, h: state.frame.h, fps: e.fps,
    fmt: e.format.toUpperCase(), audio: t(e.audio ? 'export.withAudio' : 'export.noAudio'), dur: fmtTime(getTimeline().total),
  });
}
function videoBitrate(e, W, H) {
  if (e.quality === 'custom') return Math.round(clamp(e.bitrate, 4, 20) * 1e6);
  const base = { low: 4, medium: 8, high: 12 }[e.quality] || 8; // Мбіт/с для 1080×1920@30
  const px = (W * H) / (1080 * 1920);
  return Math.round(clamp(base * px * Math.sqrt(e.fps / 30), 1.5, 40) * 1e6);
}
// Для покадрового шляху достатньо VideoEncoder: звук може кодувати програмний AAC-кодер (WASM).
export function hasWebCodecs() {
  return typeof VideoEncoder === 'function' && typeof VideoFrame === 'function' && typeof OffscreenCanvas === 'function';
}

export function openExportDialog() {
  const d = $('#exportDlg');
  const e = state.export;
  for (const r of $$('input[name=exFormat]')) r.checked = r.value === e.format;
  for (const r of $$('input[name=exFps]')) r.checked = +r.value === e.fps;
  const key = `${state.frame.w}x${state.frame.h}`;
  $('#exRes').value = [...$('#exRes').options].some((o) => o.value === key) ? key : 'custom';
  $('#exW').value = state.frame.w;
  $('#exH').value = state.frame.h;
  $('#exQuality').value = e.quality;
  $('#exBitrate').value = e.bitrate;
  $('#exAudio').checked = e.audio;
  $('#exAudioBr').value = String(e.audioBitrate);
  $('#exName').value = defaultFileName();
  exportView('settings');
  syncExportForm();
  if (!d.open) d.showModal();
  checkExportSupport();
}
export function syncExportForm() {
  const fmt = $('input[name=exFormat]:checked')?.value || 'mp4';
  $('#exExt').textContent = '.' + fmt;
  $('#exCustomRow').hidden = $('#exRes').value !== 'custom';
  $('#exBitrateRow').hidden = $('#exQuality').value !== 'custom';
  $('#exBitrateOut').textContent = t('ex.mbps', { v: $('#exBitrate').value });
  $('#exAudioBr').disabled = !$('#exAudio').checked;
}
function readExportForm() {
  const e = state.export;
  e.format = $('input[name=exFormat]:checked')?.value || 'mp4';
  e.fps = +($('input[name=exFps]:checked')?.value || 30);
  e.quality = $('#exQuality').value;
  e.bitrate = +$('#exBitrate').value;
  e.audio = $('#exAudio').checked;
  e.audioBitrate = +$('#exAudioBr').value;
  const name = ($('#exName').value || '').trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\.(mp4|webm)$/i, '');
  // Порожньо = стандартна назва поточного режиму (reels / story)
  e.filename = name === (state.mode === 'stories' ? 'story' : 'reels') ? '' : name;
  const res = $('#exRes').value;
  let w, h;
  if (res === 'custom') { w = +$('#exW').value; h = +$('#exH').value; }
  else [w, h] = res.split('x').map(Number);
  if (!(w >= 240 && h >= 240 && w <= 4096 && h <= 4096)) throw new Error(t('ex.errRes'));
  if (w % 2 || h % 2) throw new Error(t('ex.errEven'));
  if (w !== state.frame.w || h !== state.frame.h) { state.frame.w = w; state.frame.h = h; afterFrameChange(); }
  saveState();
  refreshControls();
}
function exportView(which) {
  $('#exSettings').hidden = which !== 'settings';
  $('#exProgress').hidden = which !== 'progress';
  $('#exResult').hidden = which !== 'result';
  $('#exError').hidden = which !== 'error';
  $('#exStart').hidden = which !== 'settings';
  $('#exCancel').hidden = which !== 'progress';
  $('#exClose').hidden = which === 'progress';
  $('#exX').hidden = which === 'progress';
  $('#exDownload').hidden = which !== 'result';
  $('#exFallback').hidden = which !== 'error' || !lastFailedOpts;
  $('#exClose').textContent = t(which === 'settings' ? 'btn.cancel' : 'btn.close');
}
export async function checkExportSupport() {
  const el = $('#exSupport');
  el.className = 'note';
  if (!hasWebCodecs()) {
    el.className = 'note warn';
    el.textContent = t('sup.noWC');
    return;
  }
  el.textContent = t('sup.checking');
  try {
    const MB = await loadMediabunny();
    const fmt = $('input[name=exFormat]:checked')?.value || 'mp4';
    const W = state.frame.w, H = state.frame.h;
    const vc = fmt === 'mp4' ? 'avc' : 'vp9';
    const okV = await MB.canEncodeVideo(vc, { width: W, height: H, bitrate: 8e6 });
    const ac = fmt === 'mp4' ? 'aac' : 'opus';
    const okA = await MB.canEncodeAudio(ac, { numberOfChannels: 2, sampleRate: 48000, bitrate: 128e3 });
    const parts = [t('sup.method')];
    if (!okV && fmt === 'mp4') parts.push(t('sup.noH264'));
    else if (!okV) parts.push(t('sup.noVp9'));
    else if (!okA && fmt === 'mp4') parts.push(t('sup.noAac'));
    else if (!okA) parts.push(t('sup.noOpus'));
    el.className = okV ? 'note' : 'note warn';
    el.textContent = parts.join(' ');
  } catch (e) {
    el.className = 'note warn';
    el.textContent = t('sup.noMB');
  }
}
export function setupExportDialog() {
  const d = $('#exportDlg');
  for (const el of $$('#exSettings input, #exSettings select')) el.addEventListener('input', syncExportForm);
  for (const el of $$('#exSettings input, #exSettings select')) el.addEventListener('change', () => { syncExportForm(); if (el.name === 'exFormat') checkExportSupport(); });
  $('#exRes').addEventListener('change', () => {
    if ($('#exRes').value !== 'custom') {
      const [w, h] = $('#exRes').value.split('x').map(Number);
      $('#exW').value = w; $('#exH').value = h;
      state.frame.w = w; state.frame.h = h;
      afterFrameChange();
      onStateChange();
    }
  });
  const close = () => { if (!exportJob) d.close(); };
  $('#exClose').addEventListener('click', close);
  $('#exX').addEventListener('click', close);
  d.addEventListener('cancel', (e) => { if (exportJob) e.preventDefault(); });
  $('#exCancel').addEventListener('click', () => exportJob?.ac.abort());
  $('#exStart').addEventListener('click', () => runExport(false));
  $('#exFallback').addEventListener('click', () => runExport(true));
  $('#exDownload').addEventListener('click', () => { if (lastExport) downloadBlob(lastExport.blob, lastExport.name); });
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function progressUI(phase, frac, extra = {}) {
  $('#exPhase').textContent = phase;
  const pct = clamp(frac, 0, 1) * 100;
  $('#exPct').textContent = `${pct.toFixed(pct < 10 ? 1 : 0)}%`;
  $('#exBar').style.width = `${pct}%`;
  if (extra.frames !== undefined) $('#exFrames').textContent = extra.frames;
  if (extra.eta !== undefined) $('#exEta').textContent = extra.eta;
}

export async function runExport(forceFallback) {
  if (exportJob) return;
  let opts;
  try {
    if (!forceFallback) readExportForm();
    opts = { W: state.frame.w, H: state.frame.h, ...structuredClone(state.export), filename: defaultFileName(), st: structuredClone(state) };
  } catch (e) {
    toast(e.message, 'err');
    return;
  }
  if (!curList().length) { toast(t(state.mode === 'stories' ? 'ex.needSlide' : 'ex.needClip'), 'warn'); return; }
  pause();
  edit.drag = null;
  const ac = new AbortController();
  exportJob = { ac, realtimeBusy: false };
  lastFailedOpts = null;
  exportView('progress');
  $('#exRealtimeNote').hidden = true;
  progressUI(t('ph.prep'), 0, { frames: '', eta: '' });
  const notes = [];
  const started = performance.now();
  try {
    await ensureFonts(opts.st);
    await loadAllAvatars();
    let result = null;
    let useFallback = forceFallback || !hasWebCodecs();
    if (!useFallback) {
      try { await loadMediabunny(); } catch (e) { useFallback = true; notes.push(t('n.noMB')); }
    }
    if (!useFallback) result = await exportOffline(opts, ac.signal, notes);
    else {
      if (!forceFallback && !hasWebCodecs()) notes.push(t('n.noWC'));
      result = await exportRealtime(opts, ac.signal, notes);
    }
    const name = `${opts.filename}.${result.ext}`;
    if (lastExport?.url) URL.revokeObjectURL(lastExport.url);
    const url = URL.createObjectURL(result.blob);
    lastExport = { blob: result.blob, url, name };
    downloadBlob(result.blob, name);
    $('#exVideo').src = url;
    const secs = (performance.now() - started) / 1000;
    $('#exResultInfo').textContent = t('ex.done', { name, mb: (result.blob.size / 1048576).toFixed(1), w: opts.W, h: opts.H, codecs: result.codecs, secs: secs.toFixed(1) });
    $('#exNotes').innerHTML = notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('');
    exportView('result');
  } catch (e) {
    if (ac.signal.aborted) {
      toast(t('ex.cancelled'), 'warn');
      exportView('settings');
    } else {
      console.error(e);
      lastFailedOpts = !forceFallback && hasWebCodecs() ? opts : null;
      $('#exErrorText').textContent = t('ex.error', { err: e.message || e });
      exportView('error');
    }
  } finally {
    exportJob = null;
    requestRender();
  }
}

/** Мікшування звуку за таймлайном в OfflineAudioContext. */
async function mixAudio(MB, tl, total, signal, notes, onStep) {
  const SR = 48000;
  const length = Math.max(1, Math.ceil(total * SR));
  const off = new OfflineAudioContext(2, length, SR);
  let any = false;
  const n = tl.items.length;
  let i = 0;
  for (const it of tl.items) {
    onStep?.(i++ / Math.max(1, n));
    const c = it.clip;
    if (c.type !== 'video' || c.muted || c.volume <= 0) continue;
    if (signal.aborted) throw new DOMException('aborted', 'AbortError');
    const dec = await decodeClipAudio(MB, c, notes);
    if (!dec) continue;
    const src = off.createBufferSource();
    src.buffer = dec.buffer;
    const g = off.createGain();
    const v = c.volume;
    const fadeIn = tl.xf > 0 && it.index > 0 ? tl.xf : 0;
    const fadeOut = tl.xf > 0 && it.index < n - 1 ? tl.xf : 0;
    g.gain.setValueAtTime(fadeIn ? 0 : v, it.start);
    if (fadeIn) g.gain.linearRampToValueAtTime(v, it.start + fadeIn);
    if (fadeOut) {
      g.gain.setValueAtTime(v, it.end - fadeOut);
      g.gain.linearRampToValueAtTime(0, it.end);
    }
    src.connect(g).connect(off.destination);
    // dec.offset — де в буфері починається trimIn
    src.start(it.start, dec.offset, it.len);
    any = true;
  }
  if (music && state.music.volume > 0) {
    try {
      const buf = await off.decodeAudioData(await music.file.arrayBuffer());
      const offset = clamp(state.music.offset, 0, Math.max(0, buf.duration - 0.01));
      const src = off.createBufferSource();
      src.buffer = buf;
      const g = off.createGain();
      g.gain.value = state.music.volume;
      src.connect(g).connect(off.destination);
      src.start(0, offset, Math.max(0, Math.min(total, buf.duration - offset)));
      any = true;
    } catch (e) {
      notes.push(t('n.music', { name: music.name }));
    }
  }
  if (!any) return null;
  return await off.startRendering();
}
async function decodeClipAudio(MB, clip, notes) {
  const input = new MB.Input({ source: new MB.BlobSource(clip.file), formats: MB.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    if (!(await track.canDecode())) {
      notes.push(t('n.clipAudio', { name: clip.name, codec: track.codec || '?' }));
      return null;
    }
    const sink = new MB.AudioBufferSink(track);
    const chunks = [];
    for await (const wb of sink.buffers(clip.trimIn, clip.trimOut)) chunks.push(wb);
    if (!chunks.length) return null;
    const sr = chunks[0].buffer.sampleRate;
    const t0 = chunks[0].timestamp;
    const last = chunks[chunks.length - 1];
    const length = Math.max(1, Math.ceil((last.timestamp + last.duration - t0) * sr) + 1);
    const chans = Math.max(...chunks.map((c) => c.buffer.numberOfChannels));
    const out = new AudioBuffer({ length, numberOfChannels: chans, sampleRate: sr });
    for (const wb of chunks) {
      const at = Math.round((wb.timestamp - t0) * sr);
      if (at < 0 || at >= length) continue;
      for (let ch = 0; ch < chans; ch++) {
        const data = wb.buffer.getChannelData(Math.min(ch, wb.buffer.numberOfChannels - 1));
        out.copyToChannel(data.subarray(0, Math.min(data.length, length - at)), ch, at);
      }
    }
    return { buffer: out, offset: Math.max(0, clip.trimIn - t0) };
  } finally {
    input.dispose?.();
  }
}
function sliceAudio(ab, s0, s1) {
  const len = Math.max(1, s1 - s0);
  const out = new AudioBuffer({ length: len, numberOfChannels: ab.numberOfChannels, sampleRate: ab.sampleRate });
  for (let c = 0; c < ab.numberOfChannels; c++) out.copyToChannel(ab.getChannelData(c).subarray(s0, s0 + len), c);
  return out;
}

/** Джерело кадрів для експорту: точні кадри відео через Mediabunny (CanvasSink). */
class ExportFrames {
  constructor(MB, tl, fps, W, H) {
    Object.assign(this, { MB, tl, fps, W, H });
    this.dec = new Map(); // item -> decoder state
  }
  async open(item, frameIndex) {
    const { MB } = this;
    const c = item.clip;
    const input = new MB.Input({ source: new MB.BlobSource(c.file), formats: MB.ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error(t('e.noVideoTrack', { name: c.name }));
    if (!(await track.canDecode())) throw new Error(t('e.decode', { name: c.name, codec: track.codec || '?' }));
    let first = 0;
    try { first = await track.getFirstTimestamp(); } catch (_) {}
    const dw = track.displayWidth, dh = track.displayHeight;
    const k = Math.min(1, Math.max(this.W / dw, this.H / dh));
    const opts = { poolSize: 3 };
    if (k < 0.999) { opts.width = Math.max(2, Math.round(dw * k)); opts.height = Math.max(2, Math.round(dh * k)); opts.fit = 'fill'; }
    const sink = new MB.CanvasSink(track, opts);
    const ts = [];
    for (let i = frameIndex; ; i++) {
      const t = i / this.fps;
      if (t >= item.end || i > frameIndex + 1e6) break;
      ts.push(Math.max(first, clamp(c.trimIn + (t - item.start), 0, Math.max(0, c.trimOut - 1e-4))));
    }
    const it = sink.canvasesAtTimestamps(ts)[Symbol.asyncIterator]();
    const d = { input, it, last: null };
    this.dec.set(item, d);
    return d;
  }
  async layersAt(i, t) {
    const layers = [];
    for (const a of activeItems(this.tl, t)) {
      const c = a.item.clip;
      if (c.type === 'image') { layers.push({ src: c.bitmap, sw: c.w, sh: c.h, fit: c.fit, alpha: a.alpha }); continue; }
      const d = this.dec.get(a.item) || await this.open(a.item, i);
      const r = await d.it.next();
      if (!r.done && r.value) d.last = r.value.canvas;
      if (d.last) layers.push({ src: d.last, sw: d.last.width, sh: d.last.height, fit: c.fit, alpha: a.alpha });
    }
    for (const [item, d] of this.dec) if (t >= item.end) this.close(item, d);
    return layers;
  }
  close(item, d) {
    this.dec.delete(item);
    d.it.return?.().catch(() => {});
    try { d.input.dispose?.(); } catch (_) {}
  }
  closeAll() { for (const [item, d] of [...this.dec]) this.close(item, d); }
}

// canEncodeVideo/canEncodeAudio у Mediabunny перевіряють VideoEncoder/AudioEncoder.isConfigSupported.
async function pickCodecs(MB, opts, notes) {
  const { W, H, fps } = opts;
  const vb = videoBitrate(opts, W, H);
  const quality = new MB.Quality({ bitrate: vb });
  const order = opts.format === 'mp4'
    ? [['mp4', 'avc'], ['webm', 'vp9'], ['mp4', 'hevc'], ['webm', 'vp8'], ['webm', 'av1']]
    : [['webm', 'vp9'], ['webm', 'vp8'], ['webm', 'av1'], ['mp4', 'avc']];
  let fmt = null, vCodec = null;
  for (const [f, c] of order) {
    let ok = false;
    try { ok = await MB.canEncodeVideo(c, { width: W, height: H, quality, frameRate: fps }); } catch (_) {}
    if (ok) { fmt = f; vCodec = c; break; }
  }
  if (!vCodec) throw new Error(t('e.noCodec'));
  const names = { avc: 'H.264', hevc: 'HEVC', vp9: 'VP9', vp8: 'VP8', av1: 'AV1', aac: 'AAC', opus: 'Opus', vorbis: 'Vorbis' };
  if (vCodec !== order[0][1]) notes.push(t('n.codecFallback', { a: names[order[0][1]], b: names[vCodec], fmt: fmt.toUpperCase() }));

  let aCodec = null;
  const aQuality = new MB.Quality({ bitrate: opts.audioBitrate * 1000 });
  const canA = async (c) => { try { return await MB.canEncodeAudio(c, { numberOfChannels: 2, sampleRate: 48000, quality: aQuality }); } catch (_) { return false; } };
  if (opts.audio) {
    if (fmt === 'mp4') {
      if (await canA('aac')) aCodec = 'aac';
      else {
        try {
          const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
          registerAacEncoder();
          if (await canA('aac')) { aCodec = 'aac'; notes.push(t('n.aacWasm')); }
        } catch (e) { console.warn('AAC encoder extension', e); }
        if (!aCodec && await canA('opus')) { aCodec = 'opus'; notes.push(t('n.opusInMp4')); }
      }
    } else {
      if (await canA('opus')) aCodec = 'opus';
      else if (await canA('vorbis')) aCodec = 'vorbis';
    }
    if (!aCodec) notes.push(t('n.noAudioCodec'));
  }
  return { fmt, vCodec, aCodec, quality, aQuality, label: `${names[vCodec]}${aCodec ? ' + ' + names[aCodec] : ''}` };
}

async function exportOffline(opts, signal, notes) {
  const MB = await loadMediabunny();
  const { W, H, fps, st } = opts;
  const tl = getTimeline();
  const total = tl.total;
  const N = Math.max(1, Math.round(total * fps));
  const codecs = await pickCodecs(MB, opts, notes);
  const abortErr = () => new DOMException('aborted', 'AbortError');

  // 1) Звук
  let mixed = null;
  if (codecs.aCodec) {
    progressUI(t('ph.mix'), 0.01);
    mixed = await mixAudio(MB, tl, total, signal, notes, (f) => progressUI(t('ph.mix'), 0.01 + f * 0.03));
    if (!mixed) notes.push(t('n.noAudio'));
  }
  if (signal.aborted) throw abortErr();

  // 2) Вихідний файл
  const output = new MB.Output({
    format: codecs.fmt === 'mp4' ? new MB.Mp4OutputFormat({ fastStart: 'in-memory' }) : new MB.WebMOutputFormat(),
    target: new MB.BufferTarget(),
  });
  const vSrc = new MB.VideoSampleSource({ codec: codecs.vCodec, quality: codecs.quality, keyFrameInterval: 2, sizeChangeBehavior: 'deny' });
  output.addVideoTrack(vSrc, { frameRate: fps });
  let aSrc = null;
  if (mixed) {
    aSrc = new MB.AudioBufferSource({ codec: codecs.aCodec, quality: codecs.aQuality });
    output.addAudioTrack(aSrc);
  }
  await output.start();

  // 3) Кадр за кадром
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d', { alpha: false });
  const frames = new ExportFrames(MB, tl, fps, W, H);
  const SR = mixed ? mixed.sampleRate : 48000;
  let audioPos = 0;  // у семплах
  const pushAudioUntil = async (sec) => {
    if (!mixed) return;
    const target = Math.min(mixed.length, Math.round(sec * SR));
    while (audioPos < target) {
      const end = Math.min(target, audioPos + SR);
      await aSrc.add(sliceAudio(mixed, audioPos, end));
      audioPos = end;
    }
  };
  const t0 = performance.now();
  try {
    for (let i = 0; i < N; i++) {
      if (signal.aborted) throw abortErr();
      const tt = i / fps;
      const layers = await frames.layersAt(i, tt);
      renderFrame(ctx, tt, st, W, H, { layers, total, clipProgress: clipProgressAt(tl, tt), tl });
      const frame = new VideoFrame(canvas, { timestamp: Math.round(tt * 1e6), duration: Math.round(1e6 / fps), alpha: 'discard' });
      const sample = new MB.VideoSample(frame, { timestamp: tt, duration: 1 / fps });
      try { await vSrc.add(sample); } finally { sample.close(); frame.close(); }
      await pushAudioUntil(tt + 1 / fps + 0.5);
      if (i % 3 === 0 || i === N - 1) {
        const el = (performance.now() - t0) / 1000;
        const done = (i + 1) / N;
        const eta = done > 0.02 ? el / done * (1 - done) : NaN;
        progressUI(t('ph.render'), 0.04 + done * 0.94, {
          frames: t('ph.frame', { i: i + 1, n: N }),
          eta: Number.isFinite(eta) ? t('ph.eta', { t: fmtTime(eta) }) : '',
        });
      }
    }
    await pushAudioUntil(total + 1);
    vSrc.close();
    aSrc?.close();
    progressUI(t('ph.final'), 0.99, { eta: '' });
    await output.finalize();
  } catch (e) {
    frames.closeAll();
    try { await output.cancel(); } catch (_) {}
    throw e;
  }
  frames.closeAll();
  const mime = codecs.fmt === 'mp4' ? 'video/mp4' : 'video/webm';
  progressUI(t('ph.done'), 1);
  return { blob: new Blob([output.target.buffer], { type: mime }), ext: codecs.fmt, codecs: codecs.label };
}

/** WebM від MediaRecorder не має тривалості й індексу — перепаковуємо без перекодування. */
async function remuxWebm(blob) {
  try {
    const MB = await loadMediabunny();
    const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
    const output = new MB.Output({ format: new MB.WebMOutputFormat(), target: new MB.BufferTarget() });
    const conv = await MB.Conversion.init({ input, output });
    if (!conv.isValid) return blob;
    await conv.execute();
    return new Blob([output.target.buffer], { type: 'video/webm' });
  } catch (e) {
    console.warn('WebM remux failed', e);
    return blob;
  }
}

/** Запасний шлях: запис у реальному часі через captureStream + MediaRecorder. */
async function exportRealtime(opts, signal, notes) {
  if (typeof MediaRecorder === 'undefined') throw new Error(t('e.noRecorder'));
  const { W, H, fps, st } = opts;
  $('#exRealtimeNote').hidden = false;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  canvas.style.cssText = 'position:fixed;left:-99999px;top:0;width:2px;height:2px;';
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const AC = window.AudioContext || window.webkitAudioContext;
  const actx = new AC({ sampleRate: 48000 });
  await actx.resume();
  const dest = actx.createMediaStreamDestination();
  const rig = { ctx: actx, out: dest };
  const rp = new Player({ getAudio: () => rig });
  const tl = getTimeline();
  const total = tl.total;
  exportJob.realtimeBusy = true;
  try {
    progressUI(t('ph.prepMedia'), 0);
    for (const it of tl.items) if (it.clip.type === 'video') {
      const e = rp.el(it.clip);
      if (e.v.readyState < 3) await once(e.v, 'canplay').catch(() => {});
    }
    rp.update(tl, 0, false);
    await new Promise((r) => setTimeout(r, 300));
    const tracks = [...canvas.captureStream(fps).getVideoTracks()];
    if (opts.audio) tracks.push(...dest.stream.getAudioTracks());
    const stream = new MediaStream(tracks);
    const prefs = opts.format === 'mp4'
      ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mime = prefs.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    if (mime && !mime.startsWith(opts.format === 'mp4' ? 'video/mp4' : 'video/webm')) notes.push(t('n.recFormat', { fmt: opts.format.toUpperCase(), mime: mime.split(';')[0] }));
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: videoBitrate(opts, W, H), audioBitsPerSecond: opts.audioBitrate * 1000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((r) => { rec.onstop = r; });
    renderFrame(ctx, 0, st, W, H, { layers: rp.layers(tl, 0), total, clipProgress: 0, tl });
    rec.start(500);
    const wall0 = performance.now();
    await new Promise((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) { reject(new DOMException('aborted', 'AbortError')); return; }
        const tt = Math.min(total, (performance.now() - wall0) / 1000);
        rp.update(tl, tt, tt < total);
        renderFrame(ctx, tt, st, W, H, { layers: rp.layers(tl, tt), total, clipProgress: clipProgressAt(tl, tt), tl });
        progressUI(t('ph.realtime'), tt / total, { frames: `${fmtTime(tt)} / ${fmtTime(total)}`, eta: t('ph.eta', { t: fmtTime(total - tt) }) });
        if (tt >= total) resolve(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }).finally(() => { if (rec.state !== 'inactive') rec.stop(); });
    await stopped;
    const type = (mime || 'video/webm').split(';')[0];
    let blob = new Blob(chunks, { type });
    if (type === 'video/webm') blob = await remuxWebm(blob);
    return { blob, ext: type.includes('mp4') ? 'mp4' : 'webm', codecs: mime || 'MediaRecorder' };
  } finally {
    rp.destroy();
    canvas.remove();
    actx.close().catch(() => {});
    if (exportJob) exportJob.realtimeBusy = false;
  }
}

