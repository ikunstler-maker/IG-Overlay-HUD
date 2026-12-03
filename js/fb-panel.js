// Facebook tab: left panel (waves 1–2: theme, add a post from your files, reset demo, clear media).
// The full item editor with click-to-edit arrives in FB-4.
import { $, $$, toast } from './utils.js';
import { t } from './ui-lang.js';
import { DEFAULT_FB, curItems, fbView, selfAuthor, fbState, newPost, normalizeFb, onFbChange, replaceFbState, updateFb, usedMediaIds } from './fb-state.js';
import { clearAllMedia, gcMedia, putMedia } from './fb-store.js';
import { randSeed } from './fb-fake.js';
import { setFbFileDrop } from './app-view.js';

const isMedia = (f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|gif|mp4|m4v|mov|webm)$/i.test(f.name);

/** Creates one post at the top of the feed from the given photos/videos. */
export async function addPostFromFiles(fileList) {
  const files = Array.from(fileList || []).filter(isMedia);
  if (!files.length) { toast(t('fb.noMedia'), 'warn'); return; }
  try {
    const media = [];
    for (const f of files) media.push(await putMedia(f));
    const video = media.length === 1 && media[0].video;
    updateFb((s) => {
      curItems(s).unshift(newPost(randSeed(), {
        time: 'Just now', media,
        stats: { reactions: 486, reactionKinds: ['like', 'love'], comments: 7, shares: 2, views: video ? 12400 : 0 },
        ...(fbView() === 'profile' ? { author: selfAuthor() } : {}),
      }));
    });
    const scr = $('#fbScreen'); if (scr) scr.scrollTop = 0;
    toast(t('fb.added', { n: media.length }), 'ok');
  } catch (err) {
    toast(t('fb.storeFail', { err: err?.message || err }), 'err');
  }
}

function refresh() {
  for (const b of $$('[data-fb-theme]')) b.setAttribute('aria-pressed', String(b.dataset.fbTheme === fbState.theme));
}

export function initFbPanel() {
  for (const b of $$('[data-fb-theme]')) b.addEventListener('click', () => updateFb((s) => { s.theme = b.dataset.fbTheme; }));
  const input = $('#fbFiles');
  $('#fbAddFiles').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => { await addPostFromFiles(input.files); input.value = ''; });
  setFbFileDrop(addPostFromFiles);
  // JSON: structure only; your photos/videos stay in IndexedDB of this browser
  $('#fbSaveJson').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(fbState, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'facebook-feed.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(t('fb.jsonNote'), '');
  });
  const jsonIn = $('#fbJsonFile');
  $('#fbLoadJson').addEventListener('click', () => jsonIn.click());
  jsonIn.addEventListener('change', async () => {
    const f = jsonIn.files?.[0];
    jsonIn.value = '';
    if (!f) return;
    const prev = fbState;
    let next = null;
    try { next = normalizeFb(JSON.parse(await f.text())); } catch (_) {}
    if (!next) { toast(t('fb.jsonBad'), 'err'); return; }
    try {
      replaceFbState(next);
      toast(t('fb.jsonLoaded'), 'ok');
    } catch (err) {
      console.error(err);
      replaceFbState(prev); // never keep a state the phone cannot show
      toast(t('fb.jsonBad'), 'err');
    }
  });
  $('#fbReset').addEventListener('click', async () => {
    if (!confirm(t('fb.resetConfirm'))) return;
    replaceFbState(DEFAULT_FB());
    const scr = $('#fbScreen'); if (scr) scr.scrollTop = 0;
    await gcMedia(usedMediaIds());
    toast(t('fb.resetDone'), 'ok');
  });
  $('#fbClearMedia').addEventListener('click', async () => {
    if (!confirm(t('fb.clearConfirm'))) return;
    await clearAllMedia();
    updateFb((s) => {
      // posts that only showed your files fall back to demo pictures
      JSON.stringify(s, (k, v) => { if (v && v.kind === 'file') { v.kind = 'gen'; v.seed = randSeed(); delete v.id; } return v; });
    });
    toast(t('fb.cleared'), 'ok');
  });
  refresh();
  onFbChange(refresh);
  // drop media that is no longer used by any item (e.g. after edits in another tab)
  gcMedia(usedMediaIds()).catch(() => {});
}
