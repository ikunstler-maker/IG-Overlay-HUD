// Facebook tab: screen recording of the phone only (FB-5).
// getDisplayMedia (this tab) → Region Capture crops the stream to the phone (Chrome/Edge) → MediaRecorder → file.
// Nothing is uploaded: the file is saved on the computer. While recording the phone is in View mode,
// the mouse cursor is hidden over the phone and optional tap circles show where you press, like a phone recording.
import { $, toast } from './utils.js';
import { onUiLangChange, t, UI_STRINGS } from './ui-lang.js';
import { fbMode, setFbMode } from './fb-edit.js';
import { phoneScale } from './fb-feed.js';

Object.assign(UI_STRINGS.en, {
  'fbr.record': '⏺ Record', 'fbr.stop': '⏹ Stop', 'fbr.taps': 'Show taps', 'fbr.sound': 'Video sound',
  'fbr.countdown': 'Recording starts in {n}…', 'fbr.recording': 'Recording {time}',
  'fbr.noApi': 'This browser cannot record a tab. Open the site in Chrome or Edge on a computer.',
  'fbr.noCrop': 'This browser cannot record only the phone, so the whole tab is recorded. For the phone only, use Chrome or Edge.',
  'fbr.denied': 'Recording was not allowed. To record, click «Record» again and choose «Share» for this tab.',
  'fbr.wrongTab': 'Choose this tab («{title}») in the browser window, otherwise the phone cannot be cut out.',
  'fbr.saved': 'Saved: {name} · {mb} MB · {time}', 'fbr.fail': 'Recording failed: {err}',
  'fbr.small': 'The phone is shown smaller than real size, so the video is {w}×{h} px. For a sharper video stop, press F11 (full screen) and record again.',
  'fbr.hint': 'The browser asks once to share this tab. Only the phone gets into the video; scroll and tap as usual, then press «Stop».',
});
Object.assign(UI_STRINGS.uk, {
  'fbr.record': '⏺ Записати', 'fbr.stop': '⏹ Зупинити', 'fbr.taps': 'Показувати дотики', 'fbr.sound': 'Звук відео',
  'fbr.countdown': 'Запис почнеться через {n}…', 'fbr.recording': 'Запис {time}',
  'fbr.noApi': 'Цей браузер не вміє записувати вкладку. Відкрийте сайт у Chrome або Edge на комп\'ютері.',
  'fbr.noCrop': 'Цей браузер не вміє записувати лише телефон, тому запишеться вся вкладка. Щоб записати лише телефон, відкрийте сайт у Chrome або Edge.',
  'fbr.denied': 'Запис не дозволено. Щоб записати, натисніть «Записати» ще раз і оберіть «Поділитися» для цієї вкладки.',
  'fbr.wrongTab': 'Оберіть у вікні браузера саме цю вкладку («{title}»), інакше телефон не вирізати.',
  'fbr.saved': 'Збережено: {name} · {mb} МБ · {time}', 'fbr.fail': 'Запис не вдався: {err}',
  'fbr.small': 'Телефон зараз менший за справжній розмір, тому відео буде {w}×{h} px. Для чіткішого відео зупиніть запис, натисніть F11 (повний екран) і запишіть знову.',
  'fbr.hint': 'Браузер один раз попросить дозволу поділитися цією вкладкою. У відео потрапляє лише телефон: гортайте й натискайте як завжди, потім натисніть «Зупинити».',
});

let rec = null; // { stream, recorder, chunks, mime, started, timer, prevMode }
const TAPS_KEY = 'overlay-studio:fbTaps2'; // new key: tap circles are off by default (owner 2026-12-03: no circles in the video)
const SOUND_KEY = 'overlay-studio:fbRecSound';
const readFlag = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v === '1'; } catch (_) { return d; } };
const writeFlag = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (_) {} };

export const canRecord = () => !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder);

function pickMime(withAudio) {
  const list = withAudio
    ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  // MP4 only with H.264 (opens in every editor); otherwise WebM, never VP9 inside MP4
  return list.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
}
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function setUi() {
  const btn = $('#fbRecBtn');
  if (!btn) return;
  btn.textContent = t(rec ? 'fbr.stop' : 'fbr.record');
  btn.classList.toggle('danger', !!rec);
  btn.setAttribute('aria-pressed', String(!!rec));
  btn.disabled = !canRecord();
  btn.title = canRecord() ? t('fbr.hint') : t('fbr.noApi');
  $('#fbPhone')?.classList.toggle('fb-recording', !!rec);
  const was = document.documentElement.classList.contains('fb-rec');
  document.documentElement.classList.toggle('fb-rec', !!rec);
  if (was !== !!rec) window.dispatchEvent(new Event('resize'));
  for (const b of document.querySelectorAll('[data-fb-mode]')) b.disabled = !!rec;
  if (!rec) $('#fbRecStatus').textContent = '';
}

async function start() {
  if (!canRecord()) { toast(t('fbr.noApi'), 'warn'); return; }
  const phone = $('#fbPhone');
  const withAudio = $('#fbRecSound').checked;
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 60 }, displaySurface: 'browser', cursor: 'never' },
      audio: withAudio ? { suppressLocalAudioPlayback: false } : false,
      preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', systemAudio: 'exclude',
    });
  } catch (err) {
    if (err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') console.error(err);
    toast(t('fbr.denied'), 'warn');
    return;
  }
  const [track] = stream.getVideoTracks();
  document.documentElement.classList.add('fb-rec'); // messages move away from the phone before the first frame
  window.dispatchEvent(new Event('resize')); // hints are hidden while recording: the phone grows into the freed space
  await sleep(50);
  // only the phone: Region Capture works when the shared surface is this very tab
  let cropped = false;
  if (window.CropTarget?.fromElement && track?.cropTo) {
    try {
      const target = await CropTarget.fromElement(phone);
      await track.cropTo(target);
      cropped = true;
    } catch (_) {
      toast(t('fbr.wrongTab', { title: document.title }), 'warn');
    }
  } else {
    toast(t('fbr.noCrop'), 'warn');
  }
  if (phoneScale() < 0.85) {
    const r = phone.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    toast(t('fbr.small', { w: Math.round(r.width * k), h: Math.round(r.height * k) }), 'warn', 7000);
  }
  const prevMode = fbMode;
  setFbMode('view'); // no edit outlines in the video
  rec = { stream, recorder: null, chunks: [], mime: '', started: 0, timer: 0, prevMode, cropped };
  setUi();
  for (let n = 3; n > 0; n--) {
    if (!rec) return;
    $('#fbRecStatus').textContent = t('fbr.countdown', { n });
    await sleep(1000);
  }
  if (!rec) return;
  const hasAudio = stream.getAudioTracks().length > 0;
  const mime = pickMime(hasAudio);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 12_000_000, ...(hasAudio ? { audioBitsPerSecond: 160_000 } : {}) });
  } catch (err) {
    cleanup();
    toast(t('fbr.fail', { err: err?.message || err }), 'err');
    return;
  }
  rec.recorder = recorder;
  rec.mime = recorder.mimeType || mime || 'video/webm';
  recorder.ondataavailable = (e) => { if (e.data?.size) rec?.chunks.push(e.data); };
  recorder.onstop = finish;
  track.addEventListener('ended', () => stop()); // «Stop sharing» in the browser bar
  recorder.start(1000);
  rec.started = performance.now();
  const tick = () => { if (rec?.recorder) $('#fbRecStatus').textContent = t('fbr.recording', { time: mmss((performance.now() - rec.started) / 1000) }); };
  tick();
  rec.timer = setInterval(tick, 500);
}

function stop() {
  if (!rec) return;
  if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop(); // → finish()
  else cleanup();
}

function finish() {
  const r = rec;
  if (!r) return;
  const secs = (performance.now() - r.started) / 1000;
  const blob = new Blob(r.chunks, { type: r.mime.split(';')[0] });
  cleanup();
  if (!blob.size) { toast(t('fbr.fail', { err: 'empty' }), 'err'); return; }
  const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm';
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const name = `facebook-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.${ext}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  lastRecording = { name, size: blob.size, type: blob.type, secs, cropped: r.cropped };
  toast(t('fbr.saved', { name, mb: (blob.size / 1048576).toFixed(1), time: mmss(secs) }), 'ok', 8000);
}
export let lastRecording = null;

function cleanup() {
  if (!rec) return;
  clearInterval(rec.timer);
  for (const tr of rec.stream.getTracks()) tr.stop();
  const prev = rec.prevMode;
  rec = null;
  setFbMode(prev);
  setUi();
}

// ---------- tap circles (also visible while not recording, when the option is on) ----------
function setupTaps() {
  const phone = $('#fbPhone');
  let dot = null;
  const place = (e) => {
    const r = phone.getBoundingClientRect();
    const k = r.width / phone.offsetWidth || 1;
    dot.style.left = `${(e.clientX - r.left) / k}px`;
    dot.style.top = `${(e.clientY - r.top) / k}px`;
  };
  phone.addEventListener('pointerdown', (e) => {
    if (!$('#fbRecTaps').checked || !(rec || fbMode === 'view')) return;
    dot?.remove();
    dot = document.createElement('span');
    dot.className = 'fb-tap';
    phone.append(dot);
    place(e);
    const mv = (ev) => { if (dot) place(ev); };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dot;
      dot = null;
      if (!d) return;
      d.classList.add('up');
      setTimeout(() => d.remove(), 350);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}

export function initFbRecord() {
  const taps = $('#fbRecTaps');
  const sound = $('#fbRecSound');
  taps.checked = readFlag(TAPS_KEY, false);
  sound.checked = readFlag(SOUND_KEY, true);
  taps.addEventListener('change', () => writeFlag(TAPS_KEY, taps.checked));
  sound.addEventListener('change', () => writeFlag(SOUND_KEY, sound.checked));
  $('#fbRecBtn').addEventListener('click', () => (rec ? stop() : start()));
  setupTaps();
  onUiLangChange(() => setTimeout(setUi));
  setUi();
}
export function refreshFbRecordUi() { setUi(); }
export const isRecording = () => !!rec;
