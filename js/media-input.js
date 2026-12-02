import { $, once, toast, uid } from './utils.js';
import { t } from './ui-lang.js';
import { state } from './state.js';
import { ensureFonts } from './text.js';
import { allClips, curList, invalidateTimeline, lists, music, newStoryProps, setMusicTrack } from './timeline.js';
import { player, requestRender } from './preview.js';
import { renderClipList } from './clips-ui.js';

// ============================== 14. Медіа: додавання ==============================
export async function addFiles(fileList, mode = state.mode) {
  const files = Array.from(fileList || []);
  let added = 0, music = 0;
  for (const f of files) {
    const name = f.name || '';
    try {
      if (f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm)$/i.test(name)) { await addVideo(f, mode); added++; }
      else if (f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(name)) { await addImage(f, mode); added++; }
      else if (f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(name)) { await setMusic(f); music++; }
      else toast(t('media.unsupported', { name }), 'warn');
    } catch (e) {
      console.error(e);
      toast(t('media.openFail', { name, err: e.message || e }), 'err', 6000);
    }
  }
  if (added) {
    invalidateTimeline();
    renderClipList();
    ensureFonts().then(requestRender);
    requestRender();
  }
  return added + music;
}
let urlBusy = false;
export async function addFromUrl(raw) {
  if (urlBusy) return;
  let u;
  try {
    u = new URL(String(raw).trim());
    if (!/^https?:$/.test(u.protocol)) throw new Error('protocol');
  } catch (_) { toast(t('url.bad'), 'warn'); return; }
  const btn = $('#btnAddUrl');
  // Список, у який додаємо, — той, з якого натиснули «Додати», навіть якщо за час завантаження перемкнули вкладку
  const mode = state.mode;
  urlBusy = true;
  btn.disabled = true;
  try {
    // Завантажуємо файл повністю: так кадр ніколи не стане «tainted», а Mediabunny зможе його декодувати.
    const res = await fetch(u.href, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const last = u.pathname.split('/').pop() || '';
    let name;
    try { name = decodeURIComponent(last); } catch (_) { name = last; }
    name = name || 'media';
    const type = blob.type && blob.type !== 'application/octet-stream' ? blob.type : '';
    if (!/\.[a-z0-9]{2,4}$/i.test(name) && type) name += '.' + type.split('/')[1].split(';')[0];
    if (await addFiles([new File([blob], name, { type })], mode)) $('#mediaUrl').value = '';
  } catch (e) {
    console.warn(e);
    toast(t('url.fail'), 'err', 7000);
  } finally {
    urlBusy = false;
    btn.disabled = false;
  }
}

async function probeVideo(url) {
  const v = document.createElement('video');
  v.preload = 'auto';
  v.muted = true;
  v.playsInline = true;
  v.src = url;
  await once(v, 'loadedmetadata');
  if (!Number.isFinite(v.duration)) {
    // WebM з MediaRecorder часто не має тривалості в заголовку
    v.currentTime = 1e9;
    await once(v, 'seeked').catch(() => {});
    v.currentTime = 0;
  }
  const duration = v.duration;
  const w = v.videoWidth, h = v.videoHeight;
  if (!w || !h || !Number.isFinite(duration) || duration <= 0) throw new Error(t('media.noVideo'));
  v.currentTime = Math.min(0.25, duration / 3);
  await once(v, 'seeked').catch(() => {});
  const thumb = makeThumb(v, w, h);
  v.removeAttribute('src');
  v.load();
  return { duration, w, h, thumb };
}
function makeThumb(src, w, h) {
  const tw = 96, th = 152;
  const c = document.createElement('canvas');
  c.width = tw; c.height = th;
  const x = c.getContext('2d');
  const k = Math.max(tw / w, th / h);
  x.fillStyle = '#000';
  x.fillRect(0, 0, tw, th);
  try { x.drawImage(src, (tw - w * k) / 2, (th - h * k) / 2, w * k, h * k); } catch (_) {}
  return c.toDataURL('image/jpeg', 0.7);
}
function decorate(clip, mode) {
  if (mode === 'stories') {
    clip.story = newStoryProps();
    if (clip.type === 'image') clip.photoDur = null;   // null = тривалість фото-слайдів за замовчуванням
  }
  return clip;
}
async function addVideo(file, mode) {
  const url = URL.createObjectURL(file);
  try {
    const p = await probeVideo(url);
    lists[mode].push(decorate({
      id: uid(), type: 'video', file, url, name: file.name, w: p.w, h: p.h, srcDur: p.duration,
      trimIn: 0, trimOut: p.duration, photoDur: 3, fit: 'cover', volume: 1, muted: false, thumb: p.thumb, _open: false,
    }, mode));
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
async function addImage(file, mode) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (_) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      bmp = await createImageBitmap(img);
    } finally { URL.revokeObjectURL(url); }
  }
  const maxSide = 2600;
  if (Math.max(bmp.width, bmp.height) > maxSide) {
    const k = maxSide / Math.max(bmp.width, bmp.height);
    const small = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' });
    bmp.close?.();
    bmp = small;
  }
  lists[mode].push(decorate({
    id: uid(), type: 'image', file, url: null, name: file.name, w: bmp.width, h: bmp.height, bitmap: bmp, srcDur: 0,
    trimIn: 0, trimOut: 0, photoDur: 3, fit: 'cover', volume: 1, muted: true, thumb: makeThumb(bmp, bmp.width, bmp.height), _open: false,
  }, mode));
}
export async function setMusic(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('audio');
  a.preload = 'metadata';
  a.src = url;
  try {
    await once(a, 'loadedmetadata');
  } catch (e) {
    URL.revokeObjectURL(url);
    throw new Error(t('music.cantPlay'));
  }
  if (music) URL.revokeObjectURL(music.url);
  setMusicTrack({ file, url, name: file.name, duration: Number.isFinite(a.duration) ? a.duration : Infinity });
  a.removeAttribute('src');
  player.prune();
  renderMusic();
  toast(t('music.added', { name: file.name }), 'ok');
}
export function removeMusic() {
  if (!music) return;
  const url = music.url;
  setMusicTrack(null);
  player.prune();
  URL.revokeObjectURL(url);
  renderMusic();
}
export function renderMusic() {
  $('#musicPill').hidden = !music;
  $('#btnMusicAdd').textContent = t(music ? 'music.replace' : 'music.add');
  if (music) $('#musicName').textContent = music.name;
}
function releaseClip(c) {
  const others = allClips();
  if (c.url && !others.some((x) => x.url === c.url)) setTimeout(() => URL.revokeObjectURL(c.url), 1000);
  if (c.bitmap && !others.some((x) => x.bitmap === c.bitmap)) c.bitmap.close?.();
}
export function removeClip(id) {
  const list = curList();
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) return;
  const [c] = list.splice(i, 1);
  releaseClip(c);
  player.prune();
}
/** Removes every clip of one tab (opening a saved preset). */
export function clearClips(mode) {
  const list = lists[mode];
  const gone = list.splice(0, list.length);
  for (const c of gone) releaseClip(c);
  player.prune();
  invalidateTimeline();
}
export function copyClipTo(c, mode) {
  const copy = { ...c, id: uid(), _open: false };
  delete copy.story;
  if (mode === 'reels' && copy.type === 'image' && copy.photoDur == null) copy.photoDur = state.stories.photoDur;
  lists[mode].push(decorate(copy, mode));
  if (mode === 'stories' && c.type === 'image') copy.photoDur = c.photoDur;
  toast(t('clip.copied', { mode: mode === 'stories' ? 'Stories' : 'Reels' }), 'ok');
}

