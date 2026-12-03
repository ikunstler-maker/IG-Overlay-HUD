// Facebook tab: the profile page screen (FB-11 … FB-13).
// Cover, profile picture with a story ring, name, followers / following / posts, category, two buttons,
// tabs All / Photos / Reels / Mentions, Details, Contact info and the profile's own posts (same renderers as the feed).
// Every part carries data-edit, so a click in Edit mode opens its field in the panel.
import { registerScreen, registerAction, renderItems, esc, mediaHtml, avatarHtml } from './fb-feed.js';
import { fbCount, fbState, setFbView, updateFb } from './fb-state.js';
import { FBI } from './fb-icons.js';

const TABS = [['all', 'All'], ['photos', 'Photos'], ['reels', 'Reels'], ['mentions', 'Mentions']];
const ROW_ICON = {
  star: FBI.star, messenger: FBI.messengerOutline, info: FBI.info, work: FBI.work, home: FBI.homeOutline,
  link: FBI.link, phone: FBI.phone, mail: FBI.mail, clock: FBI.clock, pin: FBI.pin,
};
const BUTTONS = {
  follow: [['primary', FBI.followPlus, 'Follow'], ['', FBI.messenger, 'Message']],
  friend: [['primary', FBI.personPlus, 'Add friend'], ['', FBI.messenger, 'Message']],
  own: [['primary', FBI.plus, 'Add to story'], ['', FBI.pencil, 'Edit profile']],
};

function topBar() {
  const p = fbState.profile;
  return `<header class="fbpr-top">
    <button type="button" class="fb-ic" data-act="fbpr-back" aria-label="Back">${FBI.back}</button>
    <span class="fbpr-top-name" data-edit="profile.name">${esc(p.name)}</span>
    <span class="fb-top-r">
      <button type="button" class="fb-ic" aria-label="Search">${FBI.search}</button>
      <button type="button" class="fb-ic" aria-label="More">${FBI.dotsCircle}</button>
      <button type="button" class="fb-ic" aria-label="Share">${FBI.share}</button>
    </span>
  </header>`;
}

function rowsHtml(key, title) {
  const rows = fbState.profile[key] || [];
  if (!rows.length) return '';
  return `<section class="fbpr-sec" data-edit="profile.${key}"><h2 class="fbpr-h">${title}</h2>`
    + rows.map((r, k) => `<div class="fbpr-row" data-edit="profile.${key}.${k}">${ROW_ICON[r.icon] || FBI.info}<span dir="auto">${esc(r.text)}</span></div>`).join('')
    + `</section>`;
}

/** Posts of the profile with their real index (paths stay 'profile.items.N'). */
const indexed = () => (fbState.profile.items || []).map((it, i) => ({ it, i }));
function postsHtml(filter, title) {
  const list = indexed().filter(filter);
  const head = title ? `<h2 class="fbpr-h fbpr-h-posts">${title}</h2>` : '';
  if (!list.length) return `${head}<p class="fbpr-empty">No posts yet</p>`;
  return `${head}<div class="fb-feed fbpr-posts">${renderItems(list, 'profile.items')}</div>`;
}
function gridHtml(kind) {
  const cells = [];
  for (const { it, i } of indexed()) {
    const base = `profile.items.${i}`;
    if (it.type === 'post') {
      (it.media || []).forEach((m, k) => {
        if (!!m?.video !== (kind === 'reels')) return;
        cells.push({ m, path: `${base}.media.${k}`, edit: `${base}.media`, count: kind === 'reels' ? it.stats?.views : null });
      });
    } else if (it.type === 'reels' && kind === 'reels') {
      (it.items || []).forEach((r, k) => cells.push({ m: r.media, path: `${base}.items.${k}.media`, edit: `${base}.items.${k}.media`, count: r.stats?.likes }));
    }
  }
  if (!cells.length) return `<p class="fbpr-empty">${kind === 'reels' ? 'No reels yet' : 'No photos yet'}</p>`;
  return `<div class="fbpr-grid fbpr-grid-${kind}">` + cells.map((c) => `<div class="fbpr-cell" data-edit="${esc(c.edit)}">`
    + mediaHtml(c.m, { cls: 'fbpr-cell-m', w: 540, h: kind === 'reels' ? 960 : 540, mpath: c.path, autoplay: false })
    + (c.count != null ? `<span class="fbpr-cell-n">${FBI.play}${esc(fbCount(c.count || 0))}</span>` : '') + `</div>`).join('') + `</div>`;
}

function body() {
  const p = fbState.profile;
  const tab = p.tab || 'all';
  const buttons = (BUTTONS[p.buttons] || BUTTONS.follow).map(([cls, icon, label]) => `<span class="fbpr-btn ${cls}">${icon}<span>${label}</span></span>`).join('');
  let content;
  if (tab === 'photos') content = gridHtml('photos');
  else if (tab === 'reels') content = gridHtml('reels');
  else if (tab === 'mentions') content = postsHtml(({ it }) => it.type === 'post' && !it.author?.self, '');
  else content = rowsHtml('details', 'Details') + rowsHtml('contact', 'Contact info') + postsHtml(() => true, 'All posts');
  return `<div class="fbpr">
    <div class="fbpr-cover" data-edit="profile.cover">${mediaHtml(p.cover, { cls: 'fbpr-cover-m', w: 1080, h: 680, mpath: 'profile.cover' })}</div>
    <div class="fbpr-card">
      <div class="fbpr-av">${avatarHtml(p.avatar, 160, { edit: 'profile.avatar', ring: p.ring })}</div>
      <h1 class="fbpr-name"><span data-edit="profile.name" dir="auto">${esc(p.name)}</span>${p.verified ? `<span class="fbpr-verified" data-edit="profile.verified">${FBI.verified}</span>` : ''}</h1>
      <div class="fbpr-stats"><span data-edit="profile.followers"><b>${esc(fbCount(p.followers))}</b> followers</span><span class="fbpr-dot">·</span><span data-edit="profile.following"><b>${esc(fbCount(p.following))}</b> following</span><span class="fbpr-dot">·</span><span data-edit="profile.posts"><b>${esc(fbCount(p.posts))}</b> posts</span></div>
      ${p.showCategory && p.category ? `<div class="fbpr-cat" data-edit="profile.category">${FBI.clapper}<span dir="auto">${esc(p.category)}</span></div>` : ''}
      <div class="fbpr-btns" data-edit="profile.buttons">${buttons}</div>
      <div class="fbpr-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" class="fbpr-tab${k === tab ? ' on' : ''}" aria-selected="${k === tab}" data-act="fbpr-tab" data-tab="${k}">${l}</button>`).join('')}</div>
      ${content}
    </div>
  </div><div class="fb-end"></div>`;
}

// compact bar with the name once the big name has scrolled away (as in the app)
function afterRender(screenEl, phoneEl) {
  const name = screenEl.querySelector('.fbpr-name');
  const on = !!name && screenEl.scrollTop > name.offsetTop - 40;
  phoneEl.classList.toggle('fbpr-scrolled', on);
}

registerScreen('profile', { top: topBar, body, afterRender, nav: false });
registerAction('fbpr-back', () => setFbView('feed'));
registerAction('open-profile', () => setFbView('profile'));
registerAction('fbpr-tab', (el) => {
  const tab = el.dataset.tab;
  if (tab && tab !== fbState.profile.tab) updateFb((s) => { s.profile.tab = tab; });
});
