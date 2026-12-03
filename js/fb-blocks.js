// Facebook tab: stories, reels, interests card, reel viewer, comments sheet (FB-3).
// Labels are English on purpose (owner's decision: the Facebook mock-up is shown in English).
import {
  registerRenderer, registerAction, esc, mediaHtml, avatarHtml, openOverlay, closeOverlay,
  overlayOpen, overlayRoot, itemOf, hydrateMedia, phoneScale, fbState, suppressNextClick,
} from './fb-feed.js';
import { curItems, fbCount, itemsPath, onFbChange } from './fb-state.js';
import { FBI, REACTION } from './fb-icons.js';
import { onFbModeChange } from './fb-edit.js';
import { renderFb } from './fb-feed.js';

// ---------- small helpers ----------
const ed = (path) => ` data-edit="${esc(path)}"`;
const headerRow = (icon, title) => `<div class="fbb-head">
    <span class="fbb-head-ic">${icon}</span><span class="fbb-head-title">${esc(title)}</span>
    <span class="fbb-head-r">
      <button type="button" class="fbb-head-btn" aria-label="More">${FBI.dots}</button>
      <button type="button" class="fbb-head-btn" aria-label="Hide">${FBI.close}</button>
    </span>
  </div>`;
const CHECK = '<svg class="fbi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.4 12.3 3 3 6.2-6.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ---------- interests question ----------
const answered = new Set(); // item ids answered in this session (not persisted)
// back in edit mode the options must be clickable again
onFbModeChange((m) => { if (m === 'edit' && answered.size) { answered.clear(); renderFb(); } });

const interestsThanks = () => `<div class="fbb-int-thanks">${CHECK}<span>Thanks for your feedback</span></div>`;

registerRenderer('interests', (item, index, ctx) => {
  const opts = (item.options || []).map((o, k) =>
    `<button type="button" class="fbb-int-opt" data-act="fbb-answer"${ed(`${ctx.path}.options.${k}`)}>${esc(o)}</button>`).join('');
  return `<div class="fbb-int">
    <div class="fbb-int-q"${ed(`${ctx.path}.question`)}>${esc(item.question)}</div>
    <div class="fbb-int-sub"${ed(`${ctx.path}.sub`)}>${esc(item.sub)}</div>
    <div class="fbb-int-opts">${answered.has(item.id) ? interestsThanks() : opts}</div>
  </div>`;
});
registerAction('fbb-answer', (el) => {
  const it = itemOf(el);
  if (!it) return;
  answered.add(it.item.id);
  const box = el.closest('.fbb-int-opts');
  if (box) box.innerHTML = interestsThanks();
});

// ---------- stories row ----------
registerRenderer('stories', (item, index, ctx) => {
  const cards = (item.items || []).map((st, k) => {
    const p = `${ctx.path}.items.${k}`;
    return `<div class="fbb-story">
      <div class="fbb-story-media"${ed(`${p}.media`)}>${mediaHtml(st.media, { cls: 'fbb-cover', w: 540, h: 960, mpath: `${p}.media` })}</div>
      <span class="fbb-story-av">${avatarHtml(st.author?.avatar, 36, { ring: true, edit: `${p}.author.avatar` })}</span>
      <span class="fbb-story-name"${ed(`${p}.author.name`)}>${esc(st.author?.name)}</span>
    </div>`;
  }).join('');
  return `${headerRow(FBI.book, 'Stories')}<div class="fb-hscroll fbb-row fbb-stories">${cards}</div>`;
});

// ---------- reels row ----------
registerRenderer('reels', (item, index, ctx) => {
  const cards = (item.items || []).map((r, k) => `<button type="button" class="fbb-reel" data-act="open-reel" data-reel="${k}" data-edit="${ctx.path}.items.${k}.media" aria-label="Open reel">
      ${mediaHtml(r.media, { cls: 'fbb-cover', w: 540, h: 960, mpath: `${ctx.path}.items.${k}.media` })}
    </button>`).join('');
  return `${headerRow(FBI.reels, 'Reels')}<div class="fb-hscroll fbb-row fbb-reels">${cards}</div>`;
});

// ---------- overlay state (kept so edits re-render the open overlay) ----------
// ov = { kind: 'reel' | 'comments', index, reel (number|null), comments: bool (sheet open over the reel) }
let ov = null;
const ovRoot = () => overlayRoot()?.querySelector('[data-fbb]');
const reelOf = (index, k) => curItems()[index]?.items?.[k];

// ---------- reel viewer ----------
function viewerHtml(index, k) {
  const r = reelOf(index, k);
  if (!r) return '';
  const p = `${itemsPath()}.${index}.items.${k}`;
  const st = r.stats || {};
  const rail = (icon, key, label, act = '') => `<button type="button" class="fbb-rv-act"${act} aria-label="${label}">${icon}<span${ed(`${p}.stats.${key}`)}>${esc(fbCount(st[key]))}</span></button>`;
  const music = r.music && (r.music.artist || r.music.title)
    ? `<div class="fbb-rv-music"${ed(`${p}.music`)}>${FBI.music}<span>${esc([r.music.artist, r.music.title].filter(Boolean).join(' · '))}</span></div>` : '';
  const caption = r.caption ? `<div class="fbb-rv-cap"${ed(`${p}.caption`)}>${esc(r.caption)}</div>` : '';
  return `<div class="fbb-rv" data-fbb="reel" data-index="${index}" data-reel="${k}">
    <div class="fbb-rv-media"${ed(`${p}.media`)}>${mediaHtml(r.media, { cls: 'fbb-cover', w: 1080, h: 1920, mpath: `${p}.media` })}</div>
    <div class="fbb-rv-shade"></div>
    <div class="fbb-rv-top">
      <button type="button" class="fbb-rv-ic" data-act="close-overlay" aria-label="Back">${FBI.back}</button>
      <span class="fbb-rv-top-r">
        <button type="button" class="fbb-rv-ic" aria-label="Search">${FBI.search}</button>
        <button type="button" class="fbb-rv-ic fbb-rv-circle" aria-label="More">${FBI.dots}</button>
      </span>
    </div>
    <div class="fbb-rv-rail">
      ${rail(FBI.like, 'likes', 'Like')}
      ${rail(FBI.comment, 'comments', 'Comment', ` data-act="open-comments" data-reel="${k}"`)}
      ${rail(FBI.share, 'shares', 'Share')}
      ${rail(FBI.bookmark, 'saves', 'Save')}
      <button type="button" class="fbb-rv-act fbb-rv-more" aria-label="More">${FBI.dots}</button>
    </div>
    <div class="fbb-rv-info">
      ${caption}
      <div class="fbb-rv-author">
        ${avatarHtml(r.author?.avatar, 36, { edit: `${p}.author.avatar` })}
        <div class="fbb-rv-who">
          <div class="fbb-rv-name"><span${ed(`${p}.author.name`)}>${esc(r.author?.name)}</span>${r.author?.verified ? `<span${ed(`${p}.author.verified`)}>${FBI.verified}</span>` : ''}${FBI.globe}</div>
          ${music}
        </div>
        ${r.author?.follow === false ? '' : `<button type="button" class="fbb-rv-follow"${ed(`${p}.author.follow`)}>Follow</button>`}
      </div>
    </div>
    <div class="fbb-rv-bottom">
      <div class="fbb-rv-input"><span>Add a comment</span>${FBI.at}${FBI.smile}${FBI.gif}</div>
    </div>
  </div>`;
}

function openReel(index, k) {
  if (!reelOf(index, k)) return;
  wireOverlay();
  ov = { kind: 'reel', index, id: curItems()[index]?.id, reel: k, comments: false };
  openOverlay(viewerHtml(index, k), 'viewer');
}
registerAction('open-reel', (el) => {
  const it = itemOf(el);
  if (it) openReel(it.index, +el.dataset.reel || 0);
});

/** Next / previous reel of the same row (wheel or vertical drag in the viewer). */
function stepReel(dir) {
  if (!ov || ov.kind !== 'reel' || ov.comments || !ovRoot()) return;
  const k = ov.reel + dir;
  if (!reelOf(ov.index, k)) return;
  ov.reel = k;
  const root = overlayRoot();
  root.innerHTML = viewerHtml(ov.index, k);
  const rv = ovRoot();
  rv?.classList.add(dir > 0 ? 'fbb-from-below' : 'fbb-from-above');
  hydrateMedia(root);
}

// ---------- comments sheet ----------
function commentsData(index, k) {
  const item = curItems()[index];
  if (!item) return null;
  if (k != null) {
    const r = item.items?.[k];
    if (!r) return null;
    const p = `${itemsPath()}.${index}.items.${k}`;
    return { p, comments: r.comments || [], total: r.stats?.likes, totalPath: `${p}.stats.likes`, kinds: ['like'],
      shares: r.stats?.shares, sharesPath: `${p}.stats.shares` };
  }
  const p = `${itemsPath()}.${index}`;
  const s = item.stats || {};
  return { p, comments: item.comments || [], total: s.reactions, totalPath: `${p}.stats.reactions`,
    kinds: s.reactionKinds?.length ? s.reactionKinds : ['like'], shares: s.shares, sharesPath: `${p}.stats.shares` };
}

function commentHtml(c, path) {
  const body = c.sticker
    ? `<div class="fbb-cm-sticker"${ed(`${path}.sticker`)}>${mediaHtml(c.sticker, { cls: 'fbb-cover', w: 400, h: 400, mpath: `${path}.sticker` })}</div>`
    : `<div class="fbb-cm-text"${ed(`${path}.text`)}>${esc(c.text)}</div>`;
  const likes = +c.likes > 0 ? `<span${ed(`${path}.likes`)}>${esc(fbCount(c.likes))}</span>` : `<span class="fbb-cm-nolikes"${ed(`${path}.likes`)}></span>`;
  return `<div class="fbb-cm">
    ${avatarHtml(c.author?.avatar, 40, { edit: `${path}.author.avatar` })}
    <div class="fbb-cm-main">
      <div class="fbb-cm-head"><span class="fbb-cm-name"${ed(`${path}.author.name`)}>${esc(c.author?.name)}</span><span class="fbb-cm-time"> · <span${ed(`${path}.time`)}>${esc(c.time)}</span></span></div>
      ${body}
      <div class="fbb-cm-foot">
        <button type="button" class="fbb-cm-reply">Reply</button>
        <span class="fbb-cm-votes">
          <button type="button" class="fbb-cm-vote" aria-label="Like">${FBI.like}${likes}</button>
          <button type="button" class="fbb-cm-vote" aria-label="Dislike">${FBI.dislike}</button>
        </span>
      </div>
    </div>
  </div>`;
}

function sheetHtml(index, k, nested) {
  const d = commentsData(index, k);
  if (!d) return '';
  const badges = d.kinds.slice(0, 3).map((kind) => REACTION[kind] || '').join('');
  const shares = +d.shares > 0 ? `<span class="fbb-sh-shares"${ed(d.sharesPath)}>${esc(fbCount(d.shares))} ${+d.shares === 1 ? 'share' : 'shares'}</span>` : '';
  const list = d.comments.map((c, i) => commentHtml(c, `${d.p}.comments.${i}`)).join('')
    || '<div class="fbb-sh-empty">No comments yet</div>';
  return `<div class="fbb-cwrap${nested ? ' nested' : ''}" data-fbb="comments" data-index="${index}"${k != null ? ` data-reel="${k}"` : ''}>
    <div class="fbb-dim" data-act="fbb-close-sheet"></div>
    <div class="fbb-sheet" role="dialog" aria-label="Comments">
      <div class="fbb-grab"><span></span></div>
      <div class="fbb-sh-top">
        <span class="fbb-sh-reacts"><span class="fbb-sh-badges">${badges}</span><span${ed(d.totalPath)}>${esc(fbCount(d.total))}</span></span>
        ${shares}
      </div>
      <div class="fbb-sh-sort">Most relevant ${FBI.chevronDown}</div>
      <div class="fbb-sh-list">${list}</div>
      <div class="fbb-sh-bottom"><div class="fbb-sh-input"${ed('me.name')}>Comment as ${esc(fbState.me?.name)}</div></div>
    </div>
  </div>`;
}

const slideIn = (wrap) => requestAnimationFrame(() => requestAnimationFrame(() => wrap?.classList.add('in')));

registerAction('open-comments', (el) => {
  const it = itemOf(el);
  if (!it) return;
  const rk = el.closest('[data-reel]')?.dataset.reel;
  const k = rk == null ? null : +rk;
  if (!commentsData(it.index, k)) return;
  wireOverlay();
  const inViewer = ov?.kind === 'reel' && overlayOpen() && ovRoot() && el.closest('#fbOverlay');
  if (inViewer) {
    // the sheet slides up over the open reel; closing it returns to the reel
    ov.comments = true;
    overlayRoot().insertAdjacentHTML('beforeend', sheetHtml(it.index, k, true));
    const wrap = overlayRoot().querySelector('.fbb-cwrap');
    hydrateMedia(wrap);
    slideIn(wrap);
    return;
  }
  ov = { kind: 'comments', index: it.index, id: it.item?.id, reel: k, comments: true };
  openOverlay(sheetHtml(it.index, k, false), 'sheet');
  slideIn(overlayRoot().querySelector('.fbb-cwrap'));
});

registerAction('fbb-close-sheet', (el) => {
  const wrap = el.closest('.fbb-cwrap');
  if (wrap?.classList.contains('nested')) {
    if (ov) ov.comments = false;
    wrap.classList.remove('in');
    setTimeout(() => wrap.remove(), 220);
  } else {
    closeOverlay();
  }
});

// ---------- keep an open overlay in sync with edits ----------
onFbChange(() => {
  if (!ov || !overlayOpen() || !ovRoot()) { ov = null; return; }
  // the item may have moved in the list: follow it by id, close when it is gone
  const at = curItems().findIndex((x) => x.id === ov.id);
  if (at < 0) { closeOverlay(); ov = null; return; }
  ov.index = at;
  const root = overlayRoot();
  const list = root.querySelector('.fbb-sh-list');
  const top = list ? list.scrollTop : 0;
  let html = '';
  if (ov.kind === 'reel') {
    if (!reelOf(ov.index, ov.reel)) { closeOverlay(); ov = null; return; }
    html = viewerHtml(ov.index, ov.reel) + (ov.comments ? sheetHtml(ov.index, ov.reel, true) : '');
  } else {
    html = sheetHtml(ov.index, ov.reel, false);
    if (!html) { closeOverlay(); ov = null; return; }
  }
  root.innerHTML = html;
  root.querySelector('.fbb-cwrap')?.classList.add('in');
  const nl = root.querySelector('.fbb-sh-list');
  if (nl) nl.scrollTop = top;
  hydrateMedia(root);
});

// ---------- pointer / wheel inside the overlay ----------
let wired = false;
function wireOverlay() {
  const root = overlayRoot();
  if (wired || !root) return;
  wired = true;
  let lastWheel = 0, glide = 0;
  root.addEventListener('wheel', (e) => {
    if (e.target.closest('.fbb-sheet')) return; // the list scrolls natively
    if (!ov || ov.kind !== 'reel' || ov.comments) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel < 450 || Math.abs(e.deltaY) < 8) return;
    lastWheel = now;
    stepReel(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const list = e.target.closest('.fbb-sh-list');
    const sheet = e.target.closest('.fbb-sheet');
    const viewer = !sheet && e.target.closest('.fbb-rv');
    if (!list && !viewer) return;
    if (list && e.pointerType !== 'mouse') return; // touch scrolls natively
    cancelAnimationFrame(glide);
    const y0 = e.clientY, top0 = list ? list.scrollTop : 0;
    let moved = false, vel = 0, lastY = y0, lastT = performance.now();
    const k = () => phoneScale() || 1;
    const mv = (ev) => {
      const dy = ev.clientY - y0;
      if (!moved && Math.abs(dy) > 5) moved = true;
      if (!moved || !list) return;
      list.scrollTop = top0 - dy / k();
      const now = performance.now();
      vel = (ev.clientY - lastY) / Math.max(1, now - lastT);
      lastY = ev.clientY; lastT = now;
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!moved) return;
      suppressNextClick();
      if (list) {
        let v = vel * 16 / k();
        const step = () => { if (Math.abs(v) < 0.3) return; list.scrollTop -= v; v *= 0.94; glide = requestAnimationFrame(step); };
        glide = requestAnimationFrame(step);
      } else {
        const dy = ev.clientY - y0;
        if (Math.abs(dy) / k() > 60) stepReel(dy < 0 ? 1 : -1);
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}
