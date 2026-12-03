// Facebook tab: posts (FB-2). Registers the "post" renderer and its local-only actions
// (See more, Like, video sound). Comments are opened by 'open-comments' (fb-blocks.js).
import { registerRenderer, registerAction, esc, mediaHtml, avatarHtml, itemOf } from './fb-feed.js';
import { fbCount, fbState, itemsPath } from './fb-state.js';
import { FBI, REACTION } from './fb-icons.js';

// Local visual state (not persisted): item ids.
const expanded = new Set();   // caption «See more» opened
const liked = new Set();      // Like pressed
const soundOff = new Set();   // demo videos: sound icon switched off
const soundOn = new Set();    // your videos start muted (autoplay rule); ids switched on

const CAPTION_MAX = 130, CAPTION_LINES = 3, CAPTION_CUT = 95;

// Filled thumbs-up for the pressed Like button (drawn here).
const LIKE_ON = '<svg class="fbi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.4 10.6c0-.8.6-1.4 1.4-1.4h2.6c.3 0 .6.3.6.6v10.4c0 .3-.3.6-.6.6H4.8c-.8 0-1.4-.6-1.4-1.4v-8.8Zm5.6 9.8V9.9l3-5.5c.5-.9 1.6-1.3 2.5-.8 1 .5 1.4 1.6 1.2 2.6l-.6 2.7h4.2c1.5 0 2.6 1.4 2.3 2.8l-1.4 6.9a2.6 2.6 0 0 1-2.6 2.1H9.4a.4.4 0 0 1-.4-.3Z"/></svg>';

const plural = (n, word) => `${fbCount(n)} ${word}${Number(n) === 1 ? '' : 's'}`;

// ---------- caption ----------
/** Escapes text, keeps line breaks, colours #hashtags. */
function richText(text) {
  return esc(text)
    .replace(/(^|[\s(])(#[\p{L}\p{N}_]+)/gu, '$1<span class="fbp-tag">$2</span>')
    .replace(/\n/g, '<br>');
}
function captionHtml(item, path) {
  const text = String(item.text || '');
  if (!text.trim()) return '';
  const lines = text.split('\n');
  const long = text.length > CAPTION_MAX || lines.length > CAPTION_LINES;
  let body;
  if (long && !expanded.has(item.id)) {
    let cut = lines.slice(0, CAPTION_LINES).join('\n');
    if (cut.length > CAPTION_CUT) {
      cut = cut.slice(0, CAPTION_CUT);
      const sp = cut.lastIndexOf(' ');
      if (sp > CAPTION_CUT * 0.6) cut = cut.slice(0, sp);
    }
    body = `${richText(cut.trimEnd())}<span class="fbp-more" data-act="fb-post-more">… See more</span>`;
  } else body = richText(text);
  return `<div class="fbp-text${item.media?.length ? '' : ' fbp-text-only'}" data-edit="${path}.text">${body}</div>`;
}

// ---------- header ----------
function headerHtml(item, path) {
  let a = item.author || {};
  const own = a.self && fbState.profile; // a post of the profile page: name and picture come from the profile
  if (own) a = { name: fbState.profile.name, avatar: fbState.profile.avatar, verified: fbState.profile.verified, follow: false };
  const ap = own ? 'profile' : `${path}.author`;
  // a feed post of the profile: in View mode (and while recording) the name and picture open the profile page (FB-15)
  const link = own && !path.startsWith('profile.') ? ' data-act="open-profile"' : '';
  const av = avatarHtml(a.avatar, 40, { edit: `${ap}.avatar` });
  const music = item.music?.show && (item.music.artist || item.music.title)
    ? `<span class="fbp-dot">·</span><span class="fbp-music" data-edit="${path}.music">${FBI.music}<span class="fbp-music-t">${esc([item.music.artist, item.music.title].filter(Boolean).join(' • '))}</span></span>`
    : '';
  const privacy = item.privacy === 'friends' ? FBI.friendsSmall : FBI.globe;
  return `<header class="fbp-head">
    ${link ? `<span class="fbp-plink"${link}>${av}</span>` : av}
    <div class="fbp-who">
      <div class="fbp-line1"><span class="fb-name fbp-name"${link} data-edit="${own ? 'profile.name' : `${path}.author.name`}">${esc(a.name || '')}</span>${a.verified ? `<span class="fbp-verified">${FBI.verified}</span>` : ''}${a.follow ? `<span class="fbp-follow" data-edit="${path}.author.follow"><span class="fbp-dot">·</span><span class="fb-link">Follow</span></span>` : ''}</div>
      <div class="fbp-line2 fb-sub"><span data-edit="${path}.time">${esc(item.time || '')}</span>${music}<span class="fbp-dot">·</span><span class="fbp-priv" data-edit="${path}.privacy">${privacy}</span></div>
    </div>
    <span class="fbp-head-r"><button type="button" aria-label="More">${FBI.dots}</button><button type="button" aria-label="Hide">${FBI.close}</button></span>
  </header>`;
}

// ---------- media ----------
const soundIsOn = (item, m) => (m?.kind === 'file' ? soundOn.has(item.id) : !soundOff.has(item.id));
const soundBtn = (item, m) => `<button type="button" class="fbp-sound" data-act="fb-post-sound" aria-label="Sound">${soundIsOn(item, m) ? FBI.sound : FBI.muted}</button>`;

function singleMedia(item, m, mpath) {
  const isFile = m.kind === 'file';
  const inner = mediaHtml(m, { cls: 'fbp-m', w: 1080, h: 1350, alt: '', mpath });
  return `<div class="fbp-single${isFile ? ' fbp-file' : ''}">${inner}${m.video ? soundBtn(item, m) : ''}</div>`;
}

// rows of [count, aspect] by number of media
function gridRows(n) {
  if (n === 2) return [[2, 4 / 5]];
  if (n === 3) return [[1, 3 / 2], [2, 1]];
  if (n === 4) return [[2, 1], [2, 1]];
  return [[2, 1], [3, 1]];
}
function gridMedia(item, media, path) {
  const rows = gridRows(media.length);
  const shown = rows.reduce((s, [c]) => s + c, 0);
  const extra = media.length - shown;
  let k = 0;
  const html = rows.map(([count, ar]) => {
    const tiles = Array.from({ length: count }, () => {
      const i = k++;
      const m = media[i];
      const h = Math.round(1080 / ar);
      const last = i === shown - 1 && extra > 0;
      return `<div class="fbp-tile" style="aspect-ratio:${ar}">${mediaHtml(m, { cls: 'fbp-m', w: 1080, h, alt: '', mpath: `${path}.media.${i}` })}${last ? `<span class="fbp-plus">+${extra}</span>` : ''}${m?.video ? soundBtn(item, m) : ''}</div>`;
    }).join('');
    return `<div class="fbp-row">${tiles}</div>`;
  }).join('');
  return `<div class="fbp-grid">${html}</div>`;
}
function mediaBlock(item, path) {
  const media = Array.isArray(item.media) ? item.media : [];
  if (!media.length) return '';
  const inner = media.length === 1 ? singleMedia(item, media[0], `${path}.media.0`) : gridMedia(item, media, path);
  return `<div class="fbp-media" data-edit="${path}.media">${inner}</div>`;
}

// ---------- reactions & actions ----------
function statsHtml(item, path) {
  const s = item.stats || {};
  const isLiked = liked.has(item.id);
  const reactions = (Number(s.reactions) || 0) + (isLiked ? 1 : 0);
  let kinds = (Array.isArray(s.reactionKinds) ? s.reactionKinds : []).filter((k) => REACTION[k]);
  if (isLiked && !kinds.includes('like')) kinds = ['like', ...kinds];
  kinds = kinds.slice(0, 3);
  const left = reactions > 0
    ? `<span class="fbp-react" data-edit="${path}.stats.reactions"><span class="fbp-badges">${kinds.map((k) => REACTION[k]).join('')}</span><span>${fbCount(reactions)}</span></span>`
    : '<span></span>';
  const parts = [];
  if (Number(s.comments) > 0) parts.push(`<span data-act="open-comments" data-edit="${path}.stats.comments">${plural(s.comments, 'comment')}</span>`);
  if (Number(s.shares) > 0) parts.push(`<span data-edit="${path}.stats.shares">${plural(s.shares, 'share')}</span>`);
  if (Number(s.views) > 0) parts.push(`<span data-edit="${path}.stats.views">${plural(s.views, 'view')}</span>`);
  if (!reactions && !parts.length) return '<div class="fbp-stats fbp-stats-empty"></div>';
  return `<div class="fbp-stats">${left}<span class="fbp-counts">${parts.join('')}</span></div>`;
}
function actionsHtml(item) {
  const on = liked.has(item.id);
  return `<div class="fbp-actions">
    <button type="button" class="fbp-act${on ? ' on' : ''}" data-act="fb-post-like">${on ? LIKE_ON : FBI.like}<span>Like</span></button>
    <button type="button" class="fbp-act" data-act="open-comments">${FBI.comment}<span>Comment</span></button>
    <button type="button" class="fbp-act">${FBI.share}<span>Share</span></button>
  </div>`;
}

registerRenderer('post', (item, index, ctx) => {
  const path = ctx.path;
  return `<article class="fbp">${headerHtml(item, path)}${captionHtml(item, path)}${mediaBlock(item, path)}${statsHtml(item, path)}${actionsHtml(item)}</article>`;
});

// ---------- actions (DOM patches only: no re-render, so playing videos keep running) ----------
function swap(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  el.replaceWith(t.content.firstChild);
}

registerAction('fb-post-more', (el) => {
  const hit = itemOf(el);
  if (!hit) return;
  expanded.add(hit.item.id);
  const cap = el.closest('.fbp-text');
  if (cap) swap(cap, captionHtml(hit.item, `${itemsPath()}.${hit.index}`));
});

registerAction('fb-post-like', (el) => {
  const hit = itemOf(el);
  if (!hit) return;
  const id = hit.item.id;
  if (liked.has(id)) liked.delete(id); else liked.add(id);
  const post = el.closest('.fbp');
  const stats = post?.querySelector('.fbp-stats');
  if (stats) swap(stats, statsHtml(hit.item, `${itemsPath()}.${hit.index}`));
  swap(el, actionsHtml(hit.item).match(/<button[^>]*data-act="fb-post-like"[\s\S]*?<\/button>/)[0]);
});

registerAction('fb-post-sound', (el) => {
  const hit = itemOf(el);
  if (!hit) return;
  const id = hit.item.id;
  const video = el.parentElement?.querySelector('video');
  const on = video ? video.muted : soundOff.has(id); // new state: sound on?
  if (video) { if (on) soundOn.add(id); else soundOn.delete(id); video.muted = !on; if (on) video.play?.().catch(() => {}); }
  else if (on) soundOff.delete(id); else soundOff.add(id);
  el.innerHTML = on ? FBI.sound : FBI.muted;
});
