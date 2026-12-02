import { clamp, debounce, deepMerge } from './utils.js';
import { LOCALES } from './locales.js';
import { nickError } from './nicknames.js';

// ============================== 5. Стан ==============================
const STORAGE_KEY = 'reels-overlay-studio:v1';
export const AVATAR_SLOTS = ['author', 'friend1', 'friend2', 'friend3', 'floating', 'user'];
export const AVATAR_MODES = { author: ['reels', 'stories'], friend1: ['reels'], friend2: ['reels'], friend3: ['reels'], floating: ['reels'], user: ['reels'] };
export const AVATAR_META = {
  author: { colors: ['#ffb36b', '#ff4f8b'] },
  friend1: { colors: ['#f6d365', '#f0743e'], initials: 'JS' },
  friend2: { colors: ['#a1c4fd', '#5b6ff0'], initials: 'MK' },
  friend3: { colors: ['#84fab0', '#1f9e95'], initials: 'AL' },
  floating: { colors: ['#fbc2eb', '#9d63ff'], initials: 'RV' },
  user: { colors: ['#ffd36e', '#3d8bff'], initials: 'ME' },
};
const avatarDefaults = () => Object.fromEntries(AVATAR_SLOTS.map((k) => [k, { data: null, zoom: 1, x: 0, y: 0, seed: 0 }]));

export const DEFAULT_STATE = {
  version: 2,
  mode: 'reels',
  locale: 'en',
  rtlMirror: true,
  frame: { w: 1080, h: 1920 },
  topBar: { show: false, friends: 3, offset: 0 },
  interested: { show: true },
  author: { nickname: 'kiwi.cloud', verified: false, follow: true },
  floating: { show: true },
  // kind: 'audio' — нота й трек; 'glasses' — окуляри й «Made with Ray-Ban | Meta»
  track: { show: true, kind: 'audio', artist: 'Portiz Music', title: 'Oops!' },
  caption: { text: 'Just vibing 😋\nmore below', placeholder: '' },
  stats: {
    likes: 48213, comments: 1740, reposts: 9233, saves: 19200, hideLikes: false,
    lock: { likes: false, comments: false, reposts: false, saves: false },
  },
  nav: { variant: 'compact', slot3: 'messages', reelsIcon: 'square', dot: true },
  progress: { mode: 'sequence' },
  stories: {
    photoDur: 5, dummyBefore: 0, dummyAfter: 0,
    reply: true, replyText: '', heart: true, share: true, menu: true,
    every: 2, topOffset: 0,
  },
  look: { gradient: 100, font: 'inter', calib: false, calibRef: 'reels-1', calibOpacity: 50 },
  seq: { transition: 'cut', xfade: 0.5 },
  music: { volume: 0.8, offset: 0 },
  avatars: avatarDefaults(),
  export: { format: 'mp4', fps: 30, quality: 'high', bitrate: 12, audio: true, audioBitrate: 128, filename: '' },
  loop: true,
};

export let state = structuredClone(DEFAULT_STATE);
export function replaceState(next) { state = next; } // modules cannot reassign an imported binding

export function sanitizeState(s) {
  s.frame.w = clamp(Math.round(s.frame.w / 2) * 2, 240, 4096);
  s.frame.h = clamp(Math.round(s.frame.h / 2) * 2, 240, 4096);
  s.topBar.friends = clamp(Math.round(s.topBar.friends), 1, 3);
  if (nickError(s.author.nickname)) s.author.nickname = DEFAULT_STATE.author.nickname;
  for (const k of ['likes', 'comments', 'reposts', 'saves']) s.stats[k] = Math.max(0, Math.round(s.stats[k]));
  if (!['reels', 'stories'].includes(s.mode)) s.mode = 'reels';
  if (!Object.hasOwn(LOCALES, s.locale)) s.locale = 'en';
  if (!['compact', 'wide'].includes(s.nav.variant)) s.nav.variant = 'compact';
  if (!['messages', 'create'].includes(s.nav.slot3)) s.nav.slot3 = 'messages';
  if (!['square', 'clapper'].includes(s.nav.reelsIcon)) s.nav.reelsIcon = 'square';
  if (!['inter', 'system'].includes(s.look.font)) s.look.font = 'inter';
  if (!['cut', 'crossfade'].includes(s.seq.transition)) s.seq.transition = 'cut';
  if (!['audio', 'glasses'].includes(s.track.kind)) s.track.kind = 'audio';
  s.seq.xfade = clamp(s.seq.xfade, 0.1, 2);
  s.stories.photoDur = clamp(s.stories.photoDur, 1, 60);
  s.stories.dummyBefore = clamp(Math.round(s.stories.dummyBefore), 0, 20);
  s.stories.dummyAfter = clamp(Math.round(s.stories.dummyAfter), 0, 20);
  s.stories.every = clamp(s.stories.every, 0.8, 5);
  if (![30, 60].includes(s.export.fps)) s.export.fps = 30;
  if (!['mp4', 'webm'].includes(s.export.format)) s.export.format = 'mp4';
  s.music.offset = Math.max(0, s.music.offset);
  s.music.volume = clamp(s.music.volume, 0, 1);
  // Аватарки зберігаються лише як data:-зображення; зовнішнє посилання «забруднило» б полотно експорту
  for (const k of AVATAR_SLOTS) {
    const a = s.avatars[k];
    if (a && a.data != null && !/^data:image\/(png|jpeg|webp|gif);base64,/i.test(a.data)) a.data = null;
  }
  if ((s.version | 0) < 2) {
    // v1: стара стандартна заглушка англійською (тепер «порожньо = з мови кадру») і стандартна назва файлу
    if (s.caption.placeholder === 'See more') s.caption.placeholder = '';
    if (s.export.filename === 'reels') s.export.filename = '';
  }
  s.version = DEFAULT_STATE.version;
  return s;
}
export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = sanitizeState(deepMerge(DEFAULT_STATE, JSON.parse(raw)));
  } catch (e) {
    console.warn('Saved settings could not be read', e);
  }
}
export const saveState = debounce(() => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Перевищено квоту: зберігаємо без зображень аватарок.
    try {
      const lite = structuredClone(state);
      for (const k of AVATAR_SLOTS) lite.avatars[k].data = null;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lite));
    } catch (e2) { console.warn('Autosave unavailable', e2); }
  }
}, 400);

