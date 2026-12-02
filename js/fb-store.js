// Facebook tab: media blobs (photos, videos) in IndexedDB, so the feed survives a page reload.
// Nothing leaves the browser. Items in fb-state reference media by id: { kind: 'file', id, video }.

const DB_NAME = 'overlay-studio-fb';
const STORE = 'media';
let dbPromise = null;
const urlCache = new Map(); // id -> object URL

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB is not available')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const out = fn(store);
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
  }));
}

export function newMediaId() {
  return 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Stores a File/Blob and returns a media ref for fb-state. */
const pending = new Set(); // ids stored but maybe not yet referenced by the feed
export async function putMedia(blob) {
  const id = newMediaId();
  pending.add(id);
  setTimeout(() => pending.delete(id), 60000);
  await tx('readwrite', (s) => s.put(blob, id));
  urlCache.set(id, URL.createObjectURL(blob));
  return { kind: 'file', id, video: (blob.type || '').startsWith('video/') };
}

/** Stores a blob under a known id (restoring a saved preset). The id stays protected from GC for a minute. */
export async function putMediaAs(blob, id) {
  pending.add(id);
  setTimeout(() => pending.delete(id), 60000);
  await tx('readwrite', (s) => s.put(blob, id));
}
/** The stored Blob for a media id, or null. */
export function getMediaBlob(id) {
  return tx('readonly', (s) => s.get(id)).then((b) => b || null).catch(() => null);
}

/** Object URL for a stored media id, or null when it is missing. */
const inflight = new Map(); // id -> Promise<url|null>, so parallel calls share one object URL
export function getMediaUrl(id) {
  if (urlCache.has(id)) return Promise.resolve(urlCache.get(id));
  if (inflight.has(id)) return inflight.get(id);
  const p = tx('readonly', (s) => s.get(id)).then((blob) => {
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    urlCache.set(id, url);
    return url;
  }).catch(() => null).finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}
export function cachedMediaUrl(id) { return urlCache.get(id) || null; }

export async function deleteMedia(id) {
  const url = urlCache.get(id);
  if (url) { URL.revokeObjectURL(url); urlCache.delete(id); }
  try { await tx('readwrite', (s) => s.delete(id)); } catch (_) {}
}

/** Removes every stored blob whose id is not in `keep` (a Set). */
export async function gcMedia(keep) {
  let keys = [];
  try { keys = await tx('readonly', (s) => s.getAllKeys()); } catch (_) { return 0; }
  const drop = keys.filter((k) => !keep.has(k) && !pending.has(k));
  for (const k of drop) await deleteMedia(k);
  return drop.length;
}

export async function clearAllMedia() {
  for (const url of urlCache.values()) URL.revokeObjectURL(url);
  urlCache.clear();
  try { await tx('readwrite', (s) => s.clear()); } catch (_) {}
}
