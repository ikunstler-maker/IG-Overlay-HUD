// Facebook tab: data model, defaults, persistence, number format.
// Structure lives in localStorage; media blobs live in IndexedDB (fb-store.js).
//
// fbState = {
//   version, theme: 'light' | 'dark',
//   me: { name, avatar },                              // «Comment as …», bottom-nav avatar
//   chrome: { messenger, video, notifications },       // badge texts, '' hides a badge
//   items: [Item]                                      // the feed, top to bottom
// }
// Media  = { kind: 'gen', seed, video? } | { kind: 'file', id, video }
// Author = { name, avatar: Media, verified?, follow? }
// Comment = { id, author, time, text, sticker: Media | null, likes }
// Item types:
//   post      { id, type, author, time, privacy: 'public'|'friends', music: { show, artist, title }, text,
//               media: [Media], stats: { reactions, reactionKinds: ['like','love',…], comments, shares, views }, comments: [Comment] }
//   stories   { id, type, items: [{ id, author, media }] }
//   reels     { id, type, items: [Reel] }
//             Reel = { id, author, media, caption, music: { artist, title }, stats: { likes, comments, shares, saves }, comments: [Comment] }
//   interests { id, type, question, sub, options: [string] }
import { debounce } from './utils.js';
import { fakeAuthor, fakeCaption, fakeComments, fakeTrack } from './fb-fake.js';

const KEY = 'overlay-studio:fb';
export const FB_TYPES = ['post', 'stories', 'reels', 'interests'];

let uid = 0;
export const fbId = (p = 'i') => p + Date.now().toString(36) + (uid++).toString(36);

const author = (seed, extra = {}) => ({ ...fakeAuthor(seed), verified: false, follow: true, ...extra });

export function newPost(seed, patch = {}) {
  return {
    id: fbId('p'), type: 'post', author: author(seed), time: '2d', privacy: 'public',
    music: { show: false, ...fakeTrack(seed) }, text: '', media: [],
    stats: { reactions: 486, reactionKinds: ['like', 'love'], comments: 7, shares: 2, views: 0 },
    comments: fakeComments(7, seed + 50),
    ...patch,
  };
}
export function newStories(seed) {
  return { id: fbId('s'), type: 'stories', items: Array.from({ length: 5 }, (_, i) => ({ id: fbId('st'), author: author(seed + i * 13), media: { kind: 'gen', seed: seed + i * 31 } })) };
}
export function newReel(seed) {
  return {
    id: fbId('r'), author: author(seed), media: { kind: 'gen', seed: seed + 3, video: true }, caption: fakeCaption(seed),
    music: fakeTrack(seed), stats: { likes: 486, comments: 15, shares: 7, saves: 36 }, comments: fakeComments(6, seed + 70),
  };
}
export function newReels(seed) { return { id: fbId('rs'), type: 'reels', items: Array.from({ length: 4 }, (_, i) => newReel(seed + i * 17)) }; }
export function newInterests() {
  return {
    id: fbId('q'), type: 'interests', question: 'How much does the post above match your interests?',
    sub: 'This helps us personalize your experience.', options: ['Not at all', 'A little', 'A moderate amount', 'A lot', 'A great deal'],
  };
}

export function demoFeed() {
  const feed = [
    newPost(11, { time: '2d', media: [{ kind: 'gen', seed: 101 }], stats: { reactions: 4200, reactionKinds: ['like', 'love'], comments: 70, shares: 14, views: 0 } }),
    newInterests(),
    newStories(200),
    newPost(23, { author: author(23, { verified: true }), time: '4d', text: 'Spicy campfire noodles on the beach! 😱 #CampCooking #Seafood #Weekend',
      media: [{ kind: 'gen', seed: 303, video: true }], stats: { reactions: 47000, reactionKinds: ['like'], comments: 2300, shares: 893, views: 11300000 } }),
    newReels(400),
    newPost(37, { time: '20h', text: 'December 1st and my holiday photos are already here 🫶😍 Can\'t wait for the snow, the lights and all the cozy evenings with my favourite people.',
      music: { show: true, artist: 'Velvet Avenue', title: 'Winter Glow' },
      media: [501, 502, 503, 504, 505, 506, 507].map((s) => ({ kind: 'gen', seed: s })), stats: { reactions: 39, reactionKinds: ['like', 'love'], comments: 4, shares: 0, views: 0 } }),
    newPost(41, { author: author(41, { verified: true }), time: '20h', text: 'We waited 13 years for this 🐟', stats: { reactions: 1250, reactionKinds: ['like', 'haha'], comments: 312, shares: 40, views: 0 } }),
  ];
  // one comment is a sticker, as in the reference
  Object.assign(feed[0].comments[0], { text: '', sticker: { kind: 'gen', seed: 4242 } });
  return feed;
}

export const DEFAULT_FB = () => ({
  version: 1,
  theme: 'light',
  me: { name: 'Alex Rivera', avatar: { kind: 'gen', seed: 999 } },
  chrome: { messenger: '9+', video: '9+', notifications: '7' },
  items: demoFeed(),
});

export let fbState = load();
export function replaceFbState(next) { fbState = next; save(); emit(); }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.version === 1 && Array.isArray(s.items)) return { ...DEFAULT_FB(), ...s, items: s.items.filter((it) => FB_TYPES.includes(it?.type)) };
    }
  } catch (_) {}
  return DEFAULT_FB();
}
const saveNow = () => { try { localStorage.setItem(KEY, JSON.stringify(fbState)); } catch (_) {} };
const save = debounce(saveNow, 250);
if (typeof window !== 'undefined') window.addEventListener('pagehide', saveNow);

const listeners = new Set();
export function onFbChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { for (const fn of listeners) fn(fbState); }

/** The only way other modules change the feed: mutate inside `fn`, then save and re-render. */
export function updateFb(fn) { fn(fbState); save(); emit(); }

/** Every stored media id still referenced by the feed (for garbage collection). */
export function usedMediaIds(s = fbState) {
  const ids = new Set();
  JSON.stringify(s, (k, v) => { if (v && v.kind === 'file' && v.id) ids.add(v.id); return v; });
  return ids;
}

/** Facebook-style short numbers: 486, 4.2K, 47K, 123K, 11.3M. */
export function fbCount(n) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  const fmt = (v, unit) => {
    const s = v < 100 ? (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.floor(v));
    return s + unit;
  };
  if (n < 1000) return String(n);
  if (n < 1e6) return fmt(n / 1e3, 'K');
  if (n < 1e9) return fmt(n / 1e6, 'M');
  return fmt(n / 1e9, 'B');
}
