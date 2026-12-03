// Facebook tab: data model, defaults, persistence, number format.
// Structure lives in localStorage; media blobs live in IndexedDB (fb-store.js).
//
// fbState = {
//   version, theme: 'light' | 'dark',
//   me: { name, avatar },                              // «Comment as …», bottom-nav avatar
//   chrome: { messenger, video, notifications },       // badge texts, '' hides a badge
//   statusBar: { show, time, battery },                // optional phone status bar above the app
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
import { normCrop } from './fb-crop.js';
import { fakeAuthor, fakeCaption, fakeComments, fakeName, fakeTrack } from './fb-fake.js';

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

// ---------- profile page (FB-11) ----------
export const PROFILE_ICONS = ['star', 'messenger', 'info', 'work', 'home', 'link', 'phone', 'mail', 'clock', 'pin'];
export const PROFILE_BUTTONS = ['follow', 'friend', 'own'];
export const PROFILE_TABS = ['all', 'photos', 'reels', 'mentions'];
// own post of the profile page; the fake name and picture show up only when "posted by this page" is turned off
export const selfAuthor = (seed = Math.floor(Math.random() * 1e6)) => ({ ...fakeAuthor(seed), verified: false, follow: false, self: true });
export function demoProfile() {
  const name = 'Mira Solberg';
  const items = [
    newPost(61, { author: selfAuthor(81), time: '13h', text: 'Golden hour never gets old ✨', media: [{ kind: 'gen', seed: 611 }],
      stats: { reactions: 1840, reactionKinds: ['like', 'love'], comments: 96, shares: 12, views: 0 } }),
    newPost(62, { author: selfAuthor(82), time: '2d', text: 'Watch me fix a rocky start 🎬 #behindthescenes #creator', media: [{ kind: 'gen', seed: 622, video: true }],
      stats: { reactions: 52, reactionKinds: ['like', 'love'], comments: 0, shares: 1, views: 5000 } }),
    newPost(63, { time: '3d', text: 'Tagging the best creator in town 🙌', media: [{ kind: 'gen', seed: 633 }, { kind: 'gen', seed: 634 }],
      stats: { reactions: 310, reactionKinds: ['like'], comments: 18, shares: 3, views: 0 } }),
    newPost(64, { author: selfAuthor(84), time: '5d', text: 'New week, new ideas. What should I film next?', stats: { reactions: 230, reactionKinds: ['like', 'haha'], comments: 41, shares: 2, views: 0 } }),
  ];
  return {
    name, avatar: { kind: 'gen', seed: 777 }, cover: { kind: 'gen', seed: 778 }, ring: true, verified: false,
    followers: 43000, following: 0, posts: 137, category: 'Digital creator', showCategory: true, buttons: 'follow', tab: 'all',
    details: [{ icon: 'star', text: '4 reviews' }],
    contact: [{ icon: 'messenger', text: name }],
    items,
  };
}

export const DEFAULT_FB = () => ({
  version: 1,
  theme: 'light',
  me: { name: 'Alex Rivera', avatar: { kind: 'gen', seed: 999 } },
  chrome: { messenger: '9+', video: '9+', notifications: '7' },
  statusBar: { show: false, time: '12:30', battery: 80 },
  items: demoFeed(),
  view: 'feed',
  profile: demoProfile(),
});

/** Which phone screen is open: 'feed' or 'profile'. The items list and the editor work on that screen's items. */
export const fbView = () => (fbState.view === 'profile' ? 'profile' : 'feed');
export const itemsPath = () => (fbView() === 'profile' ? 'profile.items' : 'items');
export const curItems = (s = fbState) => (s.view === 'profile' ? s.profile.items : s.items);
export function setFbView(v) { if (v !== fbView()) updateFb((s) => { s.view = v === 'profile' ? 'profile' : 'feed'; }); }

export function replaceFbState(next) { fbState = next; save(); emit(); }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalizeFb(JSON.parse(raw)) || DEFAULT_FB();
  } catch (_) {}
  return DEFAULT_FB();
}

// ---------- normalisation: any stored or loaded JSON becomes a complete, well-typed state ----------
const REACTION_KINDS = ['like', 'love', 'haha', 'wow', 'care'];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v, d = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d);
const num = (v) => Math.max(0, Math.min(1e12, Math.floor(Number(v) || 0)));
const list = (v) => (Array.isArray(v) ? v : []);
function normMedia(m) {
  if (!isObj(m)) return null;
  const crop = normCrop(m.crop);
  const c = crop ? { crop } : {};
  if (m.kind === 'file' && typeof m.id === 'string' && m.id) return { kind: 'file', id: m.id, video: !!m.video, ...c };
  if (m.kind === 'gen') return { kind: 'gen', seed: num(m.seed) || 1, ...(m.video ? { video: true } : {}), ...c };
  return null;
}
function normAuthor(a, seed) {
  a = isObj(a) ? a : {};
  return { name: str(a.name, fakeName(seed)), avatar: normMedia(a.avatar) || { kind: 'gen', seed }, verified: !!a.verified, follow: a.follow !== false, ...(a.self ? { self: true } : {}) };
}
const normComment = (c, k) => (isObj(c) ? {
  id: str(c.id) || fbId('c'), author: normAuthor(c.author, 700 + k), time: str(c.time), text: str(c.text),
  sticker: normMedia(c.sticker), likes: num(c.likes),
} : null);
const normComments = (v) => list(v).map(normComment).filter(Boolean);
function normItem(it, i) {
  if (!isObj(it)) return null;
  const id = str(it.id) || fbId('x');
  if (it.type === 'post') {
    const st = isObj(it.stats) ? it.stats : {};
    const mu = isObj(it.music) ? it.music : {};
    const kinds = list(st.reactionKinds).filter((k) => REACTION_KINDS.includes(k));
    return {
      id, type: 'post', author: normAuthor(it.author, i + 1), time: str(it.time), privacy: it.privacy === 'friends' ? 'friends' : 'public',
      music: { show: !!mu.show, artist: str(mu.artist), title: str(mu.title) }, text: str(it.text),
      media: list(it.media).map(normMedia).filter(Boolean),
      stats: { reactions: num(st.reactions), reactionKinds: kinds.length ? kinds : ['like'], comments: num(st.comments), shares: num(st.shares), views: num(st.views) },
      comments: normComments(it.comments),
    };
  }
  if (it.type === 'stories') {
    return { id, type: 'stories', items: list(it.items).filter(isObj).map((s, k) => ({
      id: str(s.id) || fbId('st'), author: normAuthor(s.author, i * 10 + k + 1), media: normMedia(s.media) || { kind: 'gen', seed: i * 10 + k + 1 },
    })) };
  }
  if (it.type === 'reels') {
    return { id, type: 'reels', items: list(it.items).filter(isObj).map((r, k) => {
      const st = isObj(r.stats) ? r.stats : {};
      const mu = isObj(r.music) ? r.music : {};
      return {
        id: str(r.id) || fbId('r'), author: normAuthor(r.author, i * 10 + k + 1), media: normMedia(r.media) || { kind: 'gen', seed: i * 10 + k + 1, video: true },
        caption: str(r.caption), music: { artist: str(mu.artist), title: str(mu.title) },
        stats: { likes: num(st.likes), comments: num(st.comments), shares: num(st.shares), saves: num(st.saves) },
        comments: normComments(r.comments),
      };
    }) };
  }
  if (it.type === 'interests') {
    return { id, type: 'interests', question: str(it.question), sub: str(it.sub), options: list(it.options).map((o) => str(o)) };
  }
  return null;
}
function normProfile(p) {
  const d = demoProfile();
  if (!isObj(p)) return d;
  const rows = (v, def) => (Array.isArray(v) ? v : def).filter(isObj).slice(0, 20)
    .map((r) => ({ icon: PROFILE_ICONS.includes(r.icon) ? r.icon : 'info', text: str(r.text) }));
  return {
    name: str(p.name, d.name), avatar: normMedia(p.avatar) || d.avatar, cover: normMedia(p.cover) || d.cover,
    ring: p.ring !== false, verified: !!p.verified,
    followers: num(p.followers ?? d.followers), following: num(p.following ?? d.following), posts: num(p.posts ?? d.posts),
    category: str(p.category, d.category), showCategory: p.showCategory !== false,
    buttons: PROFILE_BUTTONS.includes(p.buttons) ? p.buttons : 'follow', tab: PROFILE_TABS.includes(p.tab) ? p.tab : 'all',
    details: rows(p.details, d.details), contact: rows(p.contact, d.contact),
    items: Array.isArray(p.items) ? p.items.map(normItem).filter(Boolean) : d.items,
  };
}
/** Returns a complete state built from untrusted JSON, or null when it is not a saved Facebook feed. */
export function normalizeFb(s) {
  if (!isObj(s) || s.version !== 1 || !Array.isArray(s.items)) return null;
  const d = DEFAULT_FB();
  const me = isObj(s.me) ? s.me : {};
  const ch = isObj(s.chrome) ? s.chrome : {};
  return {
    version: 1,
    theme: s.theme === 'dark' ? 'dark' : 'light',
    me: { name: str(me.name, d.me.name), avatar: normMedia(me.avatar) || d.me.avatar },
    chrome: { messenger: str(ch.messenger, d.chrome.messenger), video: str(ch.video, d.chrome.video), notifications: str(ch.notifications, d.chrome.notifications) },
    statusBar: (() => { const sb = isObj(s.statusBar) ? s.statusBar : {}; return { show: !!sb.show, time: str(sb.time, d.statusBar.time), battery: Math.min(100, num(sb.battery ?? d.statusBar.battery)) }; })(),
    items: s.items.map(normItem).filter(Boolean),
    view: s.view === 'profile' ? 'profile' : 'feed',
    profile: normProfile(s.profile),
  };
}
// after the normalisation helpers above: load() needs them (const functions are not hoisted)
export let fbState = load();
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
