// Saved presets (PRESET): settings + the files they use (videos, photos, music) in IndexedDB of this browser,
// plus a one-file export format (.ospreset) to move a preset to another computer or keep a backup.
// Two stores: 'meta' (small: name, kind, date, size, thumbnail) for the list, 'data' (settings + blobs) read only on open.

const DB_NAME = 'overlay-studio-presets';
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB is not available')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('meta', { keyPath: 'id' });
        req.result.createObjectStore('data', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
}

function run(stores, mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(stores, mode);
    const out = fn(...[].concat(stores).map((n) => t.objectStore(n)));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
  }));
}

export const newPresetId = () => 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** All presets (meta only), newest first. */
export async function listPresets() {
  const all = await run('meta', 'readonly', (m) => m.getAll());
  return (all || []).sort((a, b) => (b.updated || 0) - (a.updated || 0));
}

/** Writes meta + data in one transaction. data.files: [{ name, type, blob }]. */
export function putPreset(meta, data) {
  return run(['meta', 'data'], 'readwrite', (m, d) => { m.put(meta); d.put({ ...data, id: meta.id }); });
}
export function getPresetData(id) { return run('data', 'readonly', (d) => d.get(id)); }
export function getPresetMeta(id) { return run('meta', 'readonly', (m) => m.get(id)); }
export function putPresetMeta(meta) { return run('meta', 'readwrite', (m) => m.put(meta)); }
export function deletePreset(id) {
  return run(['meta', 'data'], 'readwrite', (m, d) => { m.delete(id); d.delete(id); });
}

/** Asks the browser not to clear the site's storage on its own (best effort, silent). */
let persistAsked = false;
export function askPersist() {
  if (persistAsked) return;
  persistAsked = true;
  navigator.storage?.persist?.().catch(() => {});
}
export async function storageEstimate() {
  try { return await navigator.storage?.estimate?.() || null; } catch (_) { return null; }
}

// ---------- .ospreset file: MAGIC · uint32 LE header length · header JSON (UTF-8) · file bytes back to back ----------
const MAGIC = 'OSPRESET1\n';

export function packPreset(meta, data) {
  const files = data.files || [];
  const header = {
    format: 'ospreset', v: 1,
    meta: { name: meta.name, kind: meta.kind, created: meta.created, updated: meta.updated, thumb: meta.thumb || null, count: meta.count || 0 },
    data: { ...data, id: undefined, files: undefined },
    files: files.map((f) => ({ name: f.name || '', type: f.type || f.blob?.type || '', size: f.blob.size })),
  };
  const head = new TextEncoder().encode(JSON.stringify(header));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length, true);
  return new Blob([MAGIC, len, head, ...files.map((f) => f.blob)], { type: 'application/octet-stream' });
}

/** Reads a .ospreset file. Throws on anything malformed. Returns { meta, data } with data.files filled. */
export async function unpackPreset(file) {
  const m = MAGIC.length;
  if (file.size < m + 4) throw new Error('too small');
  const start = new Uint8Array(await file.slice(0, m + 4).arrayBuffer());
  if (new TextDecoder().decode(start.slice(0, m)) !== MAGIC) throw new Error('not a preset');
  const hlen = new DataView(start.buffer).getUint32(m, true);
  if (!hlen || m + 4 + hlen > file.size) throw new Error('bad header');
  const header = JSON.parse(await file.slice(m + 4, m + 4 + hlen).text());
  if (header?.format !== 'ospreset' || !header.meta || !header.data || !Array.isArray(header.files)) throw new Error('bad header');
  let pos = m + 4 + hlen;
  const files = header.files.map((f) => {
    const size = Number(f?.size);
    if (!Number.isFinite(size) || size < 0 || pos + size > file.size) throw new Error('truncated');
    const blob = file.slice(pos, pos + size, String(f.type || ''));
    pos += size;
    return { name: String(f.name || 'media'), type: String(f.type || ''), blob };
  });
  return { meta: header.meta, data: { ...header.data, files } };
}
