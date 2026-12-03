// Facebook tab: item editor and profile/badges in the left panel (FB-4).
//
//   #fbEditor  form for the item of itemIndexOf(selectedPath()) — post / stories / reels / interests.
//   #fbGlobal  your name and avatar (me.*) and the top-bar badge texts (chrome.*).
//   Every control and group carries data-fbe-path="<same path as data-edit in the phone>"; a selection from the
//   phone or the items list opens, scrolls to, focuses and flashes the exact control (or its nearest group).
//   Typing updates fbState through updateFb(); the form is rebuilt only when the item's structure changes,
//   otherwise values of non-focused controls are synced in place (focus and caret survive).
import { $, $$, escapeHtml, getPath, setPath, toast } from './utils.js';
import { t, UI_STRINGS, onUiLangChange } from './ui-lang.js';
import { PROFILE_BUTTONS, PROFILE_ICONS, curItems, fbCount, fbId, fbState, itemsPath, newReel, onFbChange, updateFb, usedMediaIds } from './fb-state.js';
import { cachedMediaUrl, gcMedia, getMediaUrl, putMedia } from './fb-store.js';
import { avatarSvg, fakeAuthor, fakeComment, fakeName, randSeed, sceneSvg } from './fb-fake.js';
import { itemIndexOf, onSelect, selectPath, selectedPath } from './fb-edit.js';
import { cropAttrs, cropOpen, cropPanel, onCropOpen, setCropOpen, applyFitAll } from './fb-crop.js';

Object.assign(UI_STRINGS.en, {
  'fbe.hint': 'Click anything in the phone or pick an item in the list.',
  'fbe.type.post': 'Post', 'fbe.type.stories': 'Stories', 'fbe.type.reels': 'Reels', 'fbe.type.interests': 'Interests question',
  'fbe.itemN': 'item {n} of {total}',
  'fbe.author': 'Author', 'fbe.name': 'Name', 'fbe.avatar': 'Avatar', 'fbe.upload': 'Upload…', 'fbe.randAvatar': 'Random avatar',
  'fbe.randName': 'Random name', 'fbe.verified': 'Verified badge', 'fbe.follow': 'Follow button',
  'fbe.post': 'Post', 'fbe.time': 'Time', 'fbe.timePh': '2d, 20h, Just now', 'fbe.privacy': 'Audience',
  'fbe.public': 'Public', 'fbe.friends': 'Friends',
  'fbe.music': 'Music', 'fbe.musicShow': 'Show the track', 'fbe.artist': 'Artist', 'fbe.title': 'Title', 'fbe.text': 'Text',
  'fbe.media': 'Photos and videos', 'fbe.addFiles': 'Add from device…', 'fbe.addDemo': 'Demo picture', 'fbe.asVideo': 'Video',
  'fbe.isVideo': 'Your video', 'fbe.left': 'Move left', 'fbe.right': 'Move right', 'fbe.remove': 'Remove',
  'fbe.noMedia': 'No photos yet: the post shows only the text.',
  'fbe.picture': 'Picture', 'fbe.replace': 'Replace…', 'fbe.randPic': 'Random demo picture',
  'fbe.stats': 'Numbers', 'fbe.reactions': 'Reactions', 'fbe.kinds': 'Reaction icons', 'fbe.comments': 'Comments',
  'fbe.shares': 'Shares', 'fbe.views': 'Views', 'fbe.likes': 'Likes', 'fbe.saves': 'Saves',
  'fbe.randStats': '🎲 Random numbers', 'fbe.numHint': 'Type 4200 or 4.2K, 11.3M.',
  'fbe.k.like': '👍 Like', 'fbe.k.love': '❤️ Love', 'fbe.k.haha': '😆 Haha', 'fbe.k.wow': '😮 Wow', 'fbe.k.care': '🥰 Care',
  'fbe.cmList': 'Comments ({n})', 'fbe.cmAdd': 'Add comment', 'fbe.cmRand': '🎲 Random comment', 'fbe.cmNone': 'No comments yet.',
  'fbe.sticker': 'Sticker', 'fbe.stNone': 'None', 'fbe.stGen': 'Generated', 'fbe.stUp': 'Upload…',
  'fbe.stickerNote': 'A comment with a sticker shows the picture instead of the text.',
  'fbe.up': 'Move up', 'fbe.down': 'Move down',
  'fbe.cards': 'Story cards', 'fbe.cardN': 'Card {n}', 'fbe.addCard': 'Add card',
  'fbe.reelN': 'Reel {n}', 'fbe.addReel': 'Add reel', 'fbe.caption': 'Caption',
  'fbe.question': 'Question', 'fbe.sub': 'Subline', 'fbe.options': 'Answers', 'fbe.optN': 'Answer {n}', 'fbe.addOpt': 'Add answer',
  'fbe.meName': 'Your name («Comment as …»)', 'fbe.meAvatar': 'Your avatar', 'fbe.badges': 'Badges in the top bar',
  'fbe.bMessenger': 'Messenger', 'fbe.bVideo': 'Video', 'fbe.bNotif': 'Notifications',
  'fbe.badgeHint': 'Empty field hides the badge.',
  'fbe.prName': 'Page name', 'fbe.prAvatar': 'Profile picture', 'fbe.prRing': 'Blue story ring around the picture', 'fbe.prCover': 'Cover photo',
  'fbe.prVerified': 'Verified badge', 'fbe.prFollowers': 'Followers', 'fbe.prFollowing': 'Following', 'fbe.prPosts': 'Posts',
  'fbe.prCategory': 'Category', 'fbe.prCatShow': 'Show the category', 'fbe.prButtons': 'Buttons',
  'fbe.prBtn.follow': 'Follow + Message (a page)', 'fbe.prBtn.friend': 'Add friend + Message (a person)', 'fbe.prBtn.own': 'Add to story + Edit profile (your own)',
  'fbe.prDetails': 'Details', 'fbe.prContact': 'Contact info', 'fbe.prRowAdd': '+ Add a line', 'fbe.prIcon': 'Icon', 'fbe.prText': 'Text',
  'fbe.ic.star': 'Star', 'fbe.ic.messenger': 'Messenger', 'fbe.ic.info': 'Info', 'fbe.ic.work': 'Work', 'fbe.ic.home': 'Home', 'fbe.ic.link': 'Link',
  'fbe.ic.phone': 'Phone', 'fbe.ic.mail': 'Email', 'fbe.ic.clock': 'Hours', 'fbe.ic.pin': 'Place',
  'fbe.selfAuthor': 'Posted by this page (name and picture come from the profile)', 'fbe.selfNote': 'Turn it off for a post by someone else: it appears in «Mentions».',
  'fbe.selfFeed': 'Author is the profile page (name and picture come from the profile)', 'fbe.selfFeedNote': 'In View mode and while recording, a tap on the name or picture opens the profile page; ‹ brings you back here.',
  'fbe.status': 'Phone status bar', 'fbe.statusShow': 'Show time and battery above the app', 'fbe.statusTime': 'Time', 'fbe.statusBattery': 'Battery, %',
  'fbe.uploadFail': 'Could not save the file: {err}', 'fbe.notImage': 'Choose a picture file.',
});
Object.assign(UI_STRINGS.uk, {
  'fbe.hint': 'Натисніть будь-що в телефоні або виберіть пункт у списку.',
  'fbe.type.post': 'Пост', 'fbe.type.stories': 'Сторіз', 'fbe.type.reels': 'Reels', 'fbe.type.interests': 'Питання про інтереси',
  'fbe.itemN': 'пункт {n} з {total}',
  'fbe.author': 'Автор', 'fbe.name': "Ім'я", 'fbe.avatar': 'Аватарка', 'fbe.upload': 'Завантажити…', 'fbe.randAvatar': 'Випадкова аватарка',
  'fbe.randName': "Випадкове ім'я", 'fbe.verified': 'Позначка верифікації', 'fbe.follow': 'Кнопка «Follow»',
  'fbe.post': 'Пост', 'fbe.time': 'Час', 'fbe.timePh': '2d, 20h, Just now', 'fbe.privacy': 'Хто бачить',
  'fbe.public': 'Усі', 'fbe.friends': 'Друзі',
  'fbe.music': 'Музика', 'fbe.musicShow': 'Показувати трек', 'fbe.artist': 'Виконавець', 'fbe.title': 'Назва', 'fbe.text': 'Текст',
  'fbe.media': 'Фото й відео', 'fbe.addFiles': 'Додати з пристрою…', 'fbe.addDemo': 'Демо-картинка', 'fbe.asVideo': 'Відео',
  'fbe.isVideo': 'Ваше відео', 'fbe.left': 'Ліворуч', 'fbe.right': 'Праворуч', 'fbe.remove': 'Видалити',
  'fbe.noMedia': 'Фото ще немає: пост показує лише текст.',
  'fbe.picture': 'Картинка', 'fbe.replace': 'Замінити…', 'fbe.randPic': 'Випадкова демо-картинка',
  'fbe.stats': 'Лічильники', 'fbe.reactions': 'Реакції', 'fbe.kinds': 'Значки реакцій', 'fbe.comments': 'Коментарі',
  'fbe.shares': 'Поширення', 'fbe.views': 'Перегляди', 'fbe.likes': 'Вподобання', 'fbe.saves': 'Збереження',
  'fbe.randStats': '🎲 Випадкові числа', 'fbe.numHint': 'Можна ввести 4200 або 4.2K, 11.3M.',
  'fbe.k.like': '👍 Подобається', 'fbe.k.love': '❤️ Супер', 'fbe.k.haha': '😆 Ха-ха', 'fbe.k.wow': '😮 Овва', 'fbe.k.care': '🥰 Обіймаю',
  'fbe.cmList': 'Коментарі ({n})', 'fbe.cmAdd': 'Додати коментар', 'fbe.cmRand': '🎲 Випадковий коментар', 'fbe.cmNone': 'Коментарів ще немає.',
  'fbe.sticker': 'Стікер', 'fbe.stNone': 'Немає', 'fbe.stGen': 'Згенерований', 'fbe.stUp': 'Завантажити…',
  'fbe.stickerNote': 'Коментар зі стікером показує картинку замість тексту.',
  'fbe.up': 'Вище', 'fbe.down': 'Нижче',
  'fbe.cards': 'Картки сторіз', 'fbe.cardN': 'Картка {n}', 'fbe.addCard': 'Додати картку',
  'fbe.reelN': 'Reel {n}', 'fbe.addReel': 'Додати Reel', 'fbe.caption': 'Підпис',
  'fbe.question': 'Питання', 'fbe.sub': 'Підрядок', 'fbe.options': 'Відповіді', 'fbe.optN': 'Відповідь {n}', 'fbe.addOpt': 'Додати відповідь',
  'fbe.meName': "Ваше ім'я («Comment as …»)", 'fbe.meAvatar': 'Ваша аватарка', 'fbe.badges': 'Значки на верхній панелі',
  'fbe.bMessenger': 'Messenger', 'fbe.bVideo': 'Відео', 'fbe.bNotif': 'Сповіщення',
  'fbe.badgeHint': 'Порожнє поле — значка не буде.',
  'fbe.prName': 'Назва сторінки', 'fbe.prAvatar': 'Фото профілю', 'fbe.prRing': 'Синє кільце історії навколо фото', 'fbe.prCover': 'Обкладинка',
  'fbe.prVerified': 'Позначка верифікації', 'fbe.prFollowers': 'Підписники', 'fbe.prFollowing': 'Стежить', 'fbe.prPosts': 'Дописи',
  'fbe.prCategory': 'Категорія', 'fbe.prCatShow': 'Показувати категорію', 'fbe.prButtons': 'Кнопки',
  'fbe.prBtn.follow': 'Follow + Message (сторінка)', 'fbe.prBtn.friend': 'Add friend + Message (людина)', 'fbe.prBtn.own': 'Add to story + Edit profile (ваша)',
  'fbe.prDetails': 'Details', 'fbe.prContact': 'Contact info', 'fbe.prRowAdd': '+ Додати рядок', 'fbe.prIcon': 'Значок', 'fbe.prText': 'Текст',
  'fbe.ic.star': 'Зірка', 'fbe.ic.messenger': 'Messenger', 'fbe.ic.info': 'Інформація', 'fbe.ic.work': 'Робота', 'fbe.ic.home': 'Дім', 'fbe.ic.link': 'Посилання',
  'fbe.ic.phone': 'Телефон', 'fbe.ic.mail': 'Пошта', 'fbe.ic.clock': 'Години роботи', 'fbe.ic.pin': 'Місце',
  'fbe.selfAuthor': 'Допис цієї сторінки (ім\'я та фото — з профілю)', 'fbe.selfNote': 'Вимкніть для допису іншої людини: він з\'явиться у «Mentions».',
  'fbe.selfFeed': 'Автор — сторінка профілю (ім\'я та фото — з профілю)', 'fbe.selfFeedNote': 'У «Перегляді» й під час запису натискання на ім\'я чи фото відкриває сторінку профілю; «‹» повертає сюди.',
  'fbe.status': 'Рядок стану телефона', 'fbe.statusShow': 'Показувати час і батарею над застосунком', 'fbe.statusTime': 'Час', 'fbe.statusBattery': 'Батарея, %',
  'fbe.uploadFail': 'Не вдалося зберегти файл: {err}', 'fbe.notImage': 'Виберіть файл із картинкою.',
});

const KINDS = ['like', 'love', 'haha', 'wow', 'care'];
const E = escapeHtml;
const P = (p) => ` data-fbe-path="${E(p)}"`;
// ids are numbered per panel part and restart on each render: stable between runs (smoke UI snapshot)
let nidN = 0, nidP = '';
const nid = () => `fbe${nidP}${++nidN}`;
const idScope = (p) => { nidP = p; nidN = 0; };

let edRoot, glRoot, prRoot, prKey = '', fileInput, fileCb = null;
let curIdx = null, curKey = '', glKey = '';
let programmatic = false, pendingFocus = null;
const openState = new Map(); // data-fbe-key → open?
const isOpen = (key, def) => (openState.has(key) ? openState.get(key) : def);
const gc = () => gcMedia(usedMediaIds()).catch(() => {});

// ---------- small HTML builders ----------
function actBtn(label, act, target, { cls = 'btn small', title = '', k = null, v = null, pressed = null } = {}) {
  return `<button type="button" class="${cls}" data-fbe-act="${act}" data-fbe-target="${E(target)}"`
    + (k != null ? ` data-fbe-k="${k}"` : '') + (v != null ? ` data-fbe-v="${E(v)}"` : '')
    + (pressed != null ? ` aria-pressed="${pressed}"` : '')
    + (title ? ` title="${E(title)}" aria-label="${E(title)}"` : '') + `>${label}</button>`;
}
const iconBtn = (icon, act, target, title, k = null) => actBtn(icon, act, target, { cls: 'icon-btn', title, k });

function textField(label, path, { area = false, ph = '', rows = 2, rand = false, max = 0 } = {}) {
  const id = nid();
  const extra = (ph ? ` placeholder="${E(ph)}"` : '') + (max ? ` maxlength="${max}"` : '');
  if (area) {
    return `<div class="row col fbe-field"><label for="${id}">${E(label)}</label>`
      + `<textarea id="${id}" dir="auto" rows="${rows}" data-fbe-kind="text"${P(path)}${extra}></textarea></div>`;
  }
  return `<div class="row fbe-field"><label for="${id}">${E(label)}</label><div class="ctl">`
    + `<input type="text" id="${id}" dir="auto" autocomplete="off" data-fbe-kind="text"${P(path)}${extra}>`
    + (rand ? iconBtn('🎲', 'name-rand', path, t('fbe.randName')) : '') + `</div></div>`;
}
function numField(label, path) {
  const id = nid();
  return `<div class="row fbe-field"><label for="${id}">${E(label)}</label><div class="ctl">`
    + `<input type="text" id="${id}" class="fbe-num" inputmode="decimal" autocomplete="off" spellcheck="false" data-fbe-kind="num"${P(path)}>`
    + `<span class="fbe-fmt" data-fbe-fmt="${E(path)}" aria-hidden="true"></span></div></div>`;
}
const checkField = (label, path, defOn = false) => `<label class="toggle fbe-field"><input type="checkbox" data-fbe-kind="check"${P(path)}${defOn ? ' data-fbe-def="1"' : ''}>`
  + `<span class="track"></span><span>${E(label)}</span></label>`;
function selectField(label, path, opts) {
  const id = nid();
  return `<div class="row fbe-field"><label for="${id}">${E(label)}</label><div class="ctl"><select id="${id}" data-fbe-kind="select"${P(path)}>`
    + opts.map(([v, l]) => `<option value="${E(v)}">${E(l)}</option>`).join('') + `</select></div></div>`;
}

function avatarSrc(av) {
  if (av?.kind === 'file') { const u = cachedMediaUrl(av.id); return u ? ` src="${E(u)}"` : ` data-fbe-media="${E(av.id)}"`; }
  return ` src="${avatarSvg(av?.seed ?? 1)}"`;
}
// framing (FB-8): a ⤢ button per media slot; its controls open under the slot
const cropBtn = (path) => actBtn('⤢', 'crop', path, { cls: 'icon-btn', title: t('fbc.btn'), pressed: cropOpen === path });
const cropUnder = (path) => (cropOpen === path ? cropPanel(path) : '');
function avatarField(label, path) {
  const av = getPath(fbState, path);
  return `<div class="fbe-field fbe-avrow fbe-drop"${P(path)}><span class="fbe-av"><img alt=""${cropAttrs(av, path)}${avatarSrc(av)}></span>`
    + `<span class="fbe-lbl">${E(label)}</span><span class="fbe-btns">`
    + cropBtn(path) + iconBtn('🎲', 'av-rand', path, t('fbe.randAvatar')) + actBtn(E(t('fbe.upload')), 'av-up', path) + `</span></div>` + cropUnder(path);
}
function thumb(m, mpath) {
  if (!m) return '<span class="fbe-thumb fbe-thumb-empty"></span>';
  const ca = mpath ? cropAttrs(m, mpath) : '';
  if (m.kind === 'file') {
    const u = cachedMediaUrl(m.id);
    const src = u ? ` src="${E(u)}${m.video ? '#t=0.1' : ''}"` : ` data-fbe-media="${E(m.id)}"${m.video ? ' data-fbe-vid="1"' : ''}`;
    return m.video ? `<video class="fbe-thumb" muted playsinline preload="metadata"${ca}${src}></video>` : `<img class="fbe-thumb" alt=""${ca}${src}>`;
  }
  return `<img class="fbe-thumb" alt=""${ca} src="${sceneSvg(m.seed || 1, 240, 240)}">`;
}
/** One media slot (story card, reel): preview + replace / random + video toggle for generated media. */
function mediaOne(label, path) {
  const m = getPath(fbState, path);
  return `<div class="fbe-field fbe-m1 fbe-drop"${P(path)}><div class="fbe-tile-img">${thumb(m, path)}</div><div class="fbe-m1-ctl">`
    + `<span class="fbe-lbl">${E(label)}</span><span class="fbe-btns">`
    + actBtn(E(t('fbe.replace')), 'm1-up', path) + iconBtn('🎲', 'm1-rand', path, t('fbe.randPic')) + cropBtn(path) + `</span>`
    + (m?.kind === 'gen' ? checkField(t('fbe.asVideo'), `${path}.video`) : (m?.video ? `<span class="hint">${E(t('fbe.isVideo'))}</span>` : ''))
    + `</div></div>` + cropUnder(path);
}
function sub(key, path, title, body, def = true, cls = '') {
  return `<details class="fbe-sub${cls}" data-fbe-key="${E(key)}"${path ? P(path) : ''}${isOpen(key, def) ? ' open' : ''}>`
    + `<summary>${title}</summary><div class="fbe-sub-body">${body}</div></details>`;
}
const tools = (arr, k, n) => `<span class="fbe-tools">`
  + (k > 0 ? iconBtn('↑', 'up', arr, t('fbe.up'), k) : '') + (k < n - 1 ? iconBtn('↓', 'down', arr, t('fbe.down'), k) : '')
  + iconBtn('✕', 'del', arr, t('fbe.remove'), k) + `</span>`;

// ---------- per-type forms ----------
function authorBlock(base, { verified = true, follow = true, followDef = false } = {}) {
  return textField(t('fbe.name'), `${base}.name`, { rand: true }) + avatarField(t('fbe.avatar'), `${base}.avatar`)
    + (verified ? checkField(t('fbe.verified'), `${base}.verified`) : '')
    + (follow ? checkField(t('fbe.follow'), `${base}.follow`, followDef) : '');
}
function statsBlock(base, keys, kindsPath, type) {
  let h = '';
  for (const k of keys) {
    h += numField(t('fbe.' + k), `${base}.${k}`);
    if (k === 'reactions' && kindsPath) {
      const kinds = getPath(fbState, kindsPath) || [];
      h += `<div class="fbe-field fbe-kinds"${P(kindsPath)}><span class="fbe-lbl">${E(t('fbe.kinds'))}</span><span class="chips">`
        + KINDS.map((kd) => actBtn(E(t('fbe.k.' + kd)), 'kind', kindsPath, { cls: 'chip', v: kd, pressed: kinds.includes(kd) })).join('') + `</span></div>`;
    }
  }
  return h + `<p class="hint">${E(t('fbe.numHint'))}</p>` + actBtn(E(t('fbe.randStats')), 'stats-rand', base, { v: type });
}
function commentsBlock(cp, list, ownerKey) {
  const n = list.length;
  const rows = list.map((c, k) => {
    const p = `${cp}.${k}`;
    const key = `${cp}|${c.id || k}`;
    const st = c.sticker;
    const stVal = !st ? 'none' : (st.kind === 'file' ? 'up' : 'gen');
    const body = textField(t('fbe.name'), `${p}.author.name`, { rand: true })
      + avatarField(t('fbe.avatar'), `${p}.author.avatar`)
      + textField(t('fbe.time'), `${p}.time`, { ph: t('fbe.timePh') })
      + textField(t('fbe.text'), `${p}.text`, { area: true })
      + numField(t('fbe.likes'), `${p}.likes`)
      + `<div class="fbe-field fbe-sticker"${P(`${p}.sticker`)}><span class="fbe-lbl">${E(t('fbe.sticker'))}</span><span class="fbe-btns fb-seg">`
      + [['none', 'fbe.stNone'], ['gen', 'fbe.stGen'], ['up', 'fbe.stUp']].map(([v, s]) => actBtn(E(t(s)), 'sticker', `${p}.sticker`, { v, pressed: stVal === v })).join('')
      + `</span>${st ? `<span class="fbe-tile-img fbe-st-prev fbe-drop"${P(`${p}.sticker`)}>${thumb(st, `${p}.sticker`)}</span>${cropBtn(`${p}.sticker`)}<span class="hint">${E(t('fbe.stickerNote'))}</span>` : ''}</div>`
      + (st ? cropUnder(`${p}.sticker`) : '')
      + `<div class="fbe-row-end">${tools(cp, k, n)}</div>`;
    return `<details class="fbe-card" data-fbe-key="${E(key)}"${P(p)}${isOpen(key, false) ? ' open' : ''}>`
      + `<summary><span class="fbe-sum-n">${k + 1}</span><span class="fbe-sum-t" data-fbe-label="${E(`${p}.author.name`)}"></span>`
      + `<span class="fbe-sum-x" data-fbe-label="${E(`${p}.text`)}"></span></summary><div class="fbe-sub-body">${body}</div></details>`;
  }).join('');
  const body = (n ? rows : `<p class="note">${E(t('fbe.cmNone'))}</p>`)
    + `<div class="fb-row-btns">${actBtn(E(t('fbe.cmAdd')), 'cm-add', cp)}${actBtn(E(t('fbe.cmRand')), 'cm-rand', cp)}</div>`;
  return sub(`cms|${ownerKey}`, cp, E(t('fbe.cmList', { n })), body, false);
}

function postForm(it, b) {
  const media = it.media || [];
  const tiles = media.map((m, k) => `<div class="fbe-tile fbe-drop"${P(`${b}.media.${k}`)}><div class="fbe-tile-img">${thumb(m, `${b}.media.${k}`)}</div><div class="fbe-tools">`
    + cropBtn(`${b}.media.${k}`) + (k > 0 ? iconBtn('←', 'up', `${b}.media`, t('fbe.left'), k) : '')
    + (k < media.length - 1 ? iconBtn('→', 'down', `${b}.media`, t('fbe.right'), k) : '')
    + iconBtn('✕', 'del', `${b}.media`, t('fbe.remove'), k) + `</div>`
    + (m.kind === 'gen' ? checkField(t('fbe.asVideo'), `${b}.media.${k}.video`) : (m.video ? `<span class="hint">${E(t('fbe.isVideo'))}</span>` : ''))
    + `</div>`).join('');
  const onPr = b.startsWith('profile.');
  const own = checkField(t(onPr ? 'fbe.selfAuthor' : 'fbe.selfFeed'), `${b}.author.self`) + `<p class="hint">${E(t(onPr ? 'fbe.selfNote' : 'fbe.selfFeedNote'))}</p>`;
  return sub(`au|${it.id}`, `${b}.author`, E(t('fbe.author')), own + (it.author?.self ? '' : authorBlock(`${b}.author`)))
    + sub(`tx|${it.id}`, '', E(t('fbe.post')),
      textField(t('fbe.time'), `${b}.time`, { ph: t('fbe.timePh') })
      + selectField(t('fbe.privacy'), `${b}.privacy`, [['public', t('fbe.public')], ['friends', t('fbe.friends')]])
      + textField(t('fbe.text'), `${b}.text`, { area: true, rows: 4 }))
    + sub(`mu|${it.id}`, `${b}.music`, E(t('fbe.music')),
      checkField(t('fbe.musicShow'), `${b}.music.show`) + textField(t('fbe.artist'), `${b}.music.artist`) + textField(t('fbe.title'), `${b}.music.title`), false)
    + sub(`me|${it.id}`, `${b}.media`, E(t('fbe.media')),
      (media.length ? `<div class="fbe-media-grid">${tiles}</div>` : `<p class="note">${E(t('fbe.noMedia'))}</p>`)
      + media.map((_, k) => cropUnder(`${b}.media.${k}`)).join('')
      + `<div class="fb-row-btns">${actBtn(E(t('fbe.addFiles')), 'm-add', `${b}.media`)}${actBtn('🎲 ' + E(t('fbe.addDemo')), 'm-demo', `${b}.media`)}</div>`)
    + sub(`st|${it.id}`, `${b}.stats`, E(t('fbe.stats')),
      statsBlock(`${b}.stats`, ['reactions', 'comments', 'shares', 'views'], `${b}.stats.reactionKinds`, 'post'))
    + commentsBlock(`${b}.comments`, it.comments || [], it.id);
}
function storiesForm(it, b) {
  const list = it.items || [];
  return `<div class="fbe-group"${P(`${b}.items`)}>` + list.map((st, k) => {
    const p = `${b}.items.${k}`;
    return `<div class="fbe-card fbe-plain"${P(p)}><div class="fbe-card-head"><b>${E(t('fbe.cardN', { n: k + 1 }))}</b>${tools(`${b}.items`, k, list.length)}</div>`
      + `<div class="fbe-sub-body">${textField(t('fbe.name'), `${p}.author.name`, { rand: true })}${avatarField(t('fbe.avatar'), `${p}.author.avatar`)}${mediaOne(t('fbe.picture'), `${p}.media`)}</div></div>`;
  }).join('') + `</div><div class="fb-row-btns">${actBtn(E(t('fbe.addCard')), 'add-card', `${b}.items`)}</div>`;
}
function reelsForm(it, b) {
  const list = it.items || [];
  return `<div class="fbe-group"${P(`${b}.items`)}>` + list.map((r, k) => {
    const p = `${b}.items.${k}`;
    const key = `reel|${r.id || k}`;
    const body = authorBlock(`${p}.author`, { followDef: true }) + mediaOne(t('fbe.picture'), `${p}.media`)
      + textField(t('fbe.caption'), `${p}.caption`, { area: true })
      + `<div class="fbe-group"${P(`${p}.music`)}>${textField(t('fbe.artist'), `${p}.music.artist`)}${textField(t('fbe.title'), `${p}.music.title`)}</div>`
      + `<div class="fbe-group"${P(`${p}.stats`)}>${statsBlock(`${p}.stats`, ['likes', 'comments', 'shares', 'saves'], null, 'reel')}</div>`
      + commentsBlock(`${p}.comments`, r.comments || [], r.id || `${b}.${k}`)
      + `<div class="fbe-row-end">${tools(`${b}.items`, k, list.length)}</div>`;
    return `<details class="fbe-card" data-fbe-key="${E(key)}"${P(p)}${isOpen(key, false) ? ' open' : ''}>`
      + `<summary><span class="fbe-sum-n">${E(t('fbe.reelN', { n: k + 1 }))}</span><span class="fbe-sum-t" data-fbe-label="${E(`${p}.author.name`)}"></span></summary>`
      + `<div class="fbe-sub-body">${body}</div></details>`;
  }).join('') + `</div><div class="fb-row-btns">${actBtn(E(t('fbe.addReel')), 'add-reel', `${b}.items`)}</div>`;
}
function interestsForm(it, b) {
  const opts = it.options || [];
  return textField(t('fbe.question'), `${b}.question`, { area: true }) + textField(t('fbe.sub'), `${b}.sub`)
    + `<div class="fbe-group fbe-opts"${P(`${b}.options`)}><span class="fbe-lbl">${E(t('fbe.options'))}</span>`
    + opts.map((o, k) => `<div class="fbe-field fbe-opt"><input type="text" dir="auto" autocomplete="off" aria-label="${E(t('fbe.optN', { n: k + 1 }))}" data-fbe-kind="text"${P(`${b}.options.${k}`)}>${tools(`${b}.options`, k, opts.length)}</div>`).join('')
    + `<div class="fb-row-btns">${actBtn(E(t('fbe.addOpt')), 'add-opt', `${b}.options`)}</div></div>`;
}
const FORMS = { post: postForm, stories: storiesForm, reels: reelsForm, interests: interestsForm };

/** Shape of an item: ids, types, list lengths, media refs — text and numbers are left out. */
function structSig(v) {
  return JSON.stringify(v, (k, x) => {
    if (x && typeof x === 'object' && !Array.isArray(x) && (x.kind === 'gen' || x.kind === 'file')) return `M${x.kind}${x.id || x.seed}${x.video ? 'v' : ''}`;
    if (typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean') return k === 'id' || k === 'type' || k === 'self' || k === 'icon' ? x : 0;
    return x;
  });
}
const itemKey = (i) => (i == null || !curItems()[i] ? 'none' : `${itemsPath()}:${i}:${curItems().length}:${structSig(curItems()[i])}:${cropOpen}`);
const profileKey = () => { const { items, tab, ...rest } = fbState.profile || {}; return structSig(rest) + cropOpen; };
const globalKey = () => structSig(fbState.me?.avatar) + cropOpen;

// ---------- render / sync ----------
function focusSelector(a) {
  if (a.dataset.fbeKind) return `[data-fbe-kind][data-fbe-path="${CSS.escape(a.dataset.fbePath)}"]`;
  if (a.dataset.fbeAct) {
    let s = `[data-fbe-act="${a.dataset.fbeAct}"][data-fbe-target="${CSS.escape(a.dataset.fbeTarget)}"]`;
    if (a.dataset.fbeK != null) s += `[data-fbe-k="${a.dataset.fbeK}"]`;
    if (a.dataset.fbeV != null) s += `[data-fbe-v="${CSS.escape(a.dataset.fbeV)}"]`;
    return s;
  }
  return null;
}
function rebuild(root, html) {
  const a = document.activeElement;
  const sel = a && root.contains(a) ? focusSelector(a) : null;
  const caret = sel && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  root.innerHTML = html;
  syncValues(root);
  hydrate(root);
  applyFitAll(root);
  const pending = pendingFocus
    ? (pendingFocus.startsWith('[') ? pendingFocus : `[data-fbe-kind][data-fbe-path="${CSS.escape(pendingFocus)}"]`) : null;
  pendingFocus = null;
  const el = (pending && root.querySelector(pending)) || (sel && root.querySelector(sel));
  if (el) {
    programmatic = true;
    el.focus({ preventScroll: true });
    programmatic = false;
    if (!pending && caret && el.setSelectionRange) try { el.setSelectionRange(...caret); } catch (_) {}
    if (pending) scrollToField(el.closest('.fbe-field') || el, 'nearest', 'auto');
  }
}
function renderEditor() {
  curKey = itemKey(curIdx);
  idScope('i');
  const it = curIdx != null ? curItems()[curIdx] : null;
  if (!it || !FORMS[it.type]) { rebuild(edRoot, `<p class="note fbe-empty">${E(t('fbe.hint'))}</p>`); return; }
  const b = `${itemsPath()}.${curIdx}`;
  const head = `<div class="fbe-head"><b>${E(t('fbe.type.' + it.type))}</b><span class="note">${E(t('fbe.itemN', { n: curIdx + 1, total: curItems().length }))}</span></div>`;
  rebuild(edRoot, `<div class="fbe-item"${P(b)} tabindex="-1">${head}${FORMS[it.type](it, b)}</div>`);
}
function renderGlobal() {
  glKey = globalKey();
  idScope('g');
  rebuild(glRoot, `<div class="fbe-group"${P('me')}>${textField(t('fbe.meName'), 'me.name', { rand: true })}${avatarField(t('fbe.meAvatar'), 'me.avatar')}</div>`
    + `<div class="fbe-group"${P('chrome')}><div class="subhead">${E(t('fbe.badges'))}</div>`
    + textField(t('fbe.bMessenger'), 'chrome.messenger', { max: 5 }) + textField(t('fbe.bVideo'), 'chrome.video', { max: 5 })
    + textField(t('fbe.bNotif'), 'chrome.notifications', { max: 5 }) + `<p class="hint">${E(t('fbe.badgeHint'))}</p></div>`
    + `<div class="fbe-group"${P('statusBar')}><div class="subhead">${E(t('fbe.status'))}</div>`
    + checkField(t('fbe.statusShow'), 'statusBar.show') + textField(t('fbe.statusTime'), 'statusBar.time', { max: 8 }) + numField(t('fbe.statusBattery'), 'statusBar.battery') + '</div>');
}
function renderProfile() {
  if (!prRoot) return;
  prKey = profileKey();
  idScope('p');
  const pr = fbState.profile || {};
  const rows = (key) => {
    const list = pr[key] || [];
    return `<div class="fbe-group"${P(`profile.${key}`)}><div class="subhead">${E(t(key === 'details' ? 'fbe.prDetails' : 'fbe.prContact'))}</div>`
      + list.map((r, k) => `<div class="fbe-prrow"${P(`profile.${key}.${k}`)}>`
        + `<select data-fbe-kind="select"${P(`profile.${key}.${k}.icon`)} aria-label="${E(t('fbe.prIcon'))}">${PROFILE_ICONS.map((ic) => `<option value="${ic}">${E(t('fbe.ic.' + ic))}</option>`).join('')}</select>`
        + `<input type="text" dir="auto" autocomplete="off" data-fbe-kind="text"${P(`profile.${key}.${k}.text`)} aria-label="${E(t('fbe.prText'))}">`
        + iconBtn('✕', 'del', `profile.${key}`, t('fbe.remove'), k) + `</div>`).join('')
      + `<div class="fb-row-btns">${actBtn(E(t('fbe.prRowAdd')), 'row-add', `profile.${key}`)}</div></div>`;
  };
  rebuild(prRoot, `<div class="fbe-group"${P('profile')}>`
    + textField(t('fbe.prName'), 'profile.name') + checkField(t('fbe.prVerified'), 'profile.verified')
    + avatarField(t('fbe.prAvatar'), 'profile.avatar') + checkField(t('fbe.prRing'), 'profile.ring', true)
    + mediaOne(t('fbe.prCover'), 'profile.cover') + `</div>`
    + `<div class="fbe-group">` + numField(t('fbe.prFollowers'), 'profile.followers') + numField(t('fbe.prFollowing'), 'profile.following') + numField(t('fbe.prPosts'), 'profile.posts')
    + textField(t('fbe.prCategory'), 'profile.category') + checkField(t('fbe.prCatShow'), 'profile.showCategory', true)
    + selectField(t('fbe.prButtons'), 'profile.buttons', PROFILE_BUTTONS.map((b) => [b, t('fbe.prBtn.' + b)])) + `</div>`
    + rows('details') + rows('contact'));
}
const toInt = (v) => Math.max(0, Math.floor(Number(v) || 0));
function syncValues(root) {
  const active = document.activeElement;
  for (const el of $$('[data-fbe-kind]', root)) {
    const v = getPath(fbState, el.dataset.fbePath);
    const kind = el.dataset.fbeKind;
    if (kind === 'check') { el.checked = v === undefined && el.dataset.fbeDef === '1' ? true : !!v; continue; }
    if (el === active) continue;
    if (kind === 'num') { const s = String(toInt(v)); if (el.value !== s) el.value = s; el.classList.remove('invalid'); }
    else if (kind === 'select') { el.value = v ?? el.options[0]?.value; }
    else { const s = v == null ? '' : String(v); if (el.value !== s) el.value = s; }
  }
  for (const el of $$('[data-fbe-fmt]', root)) el.textContent = fbCount(getPath(fbState, el.dataset.fbeFmt));
  for (const el of $$('[data-fbe-label]', root)) el.textContent = String(getPath(fbState, el.dataset.fbeLabel) ?? '');
}
async function hydrate(root) {
  for (const el of $$('[data-fbe-media]', root)) {
    const url = await getMediaUrl(el.dataset.fbeMedia);
    if (url && el.isConnected) { el.src = url + (el.dataset.fbeVid ? '#t=0.1' : ''); el.removeAttribute('data-fbe-media'); }
  }
}

// ---------- numbers ----------
const MULT = { k: 1e3, 'к': 1e3, 'тис': 1e3, m: 1e6, 'м': 1e6, 'млн': 1e6, b: 1e9 };
/** "4200", "4 200", "4,200", "4.2K", "11.3M" → integer ≥ 0; null when it is not a number. */
export function parseCount(s) {
  s = String(s).trim().replace(/[\s '’_]/g, '').toLowerCase();
  if (s === '') return 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 4.200 / 1.234.567
  const m = /^(\d+(?:[.,]\d+)*)(k|m|b|к|м|тис|млн)?\.?$/.exec(s);
  if (!m) return null;
  const num = m[2] ? parseFloat(m[1].replace(/,/g, '.')) * MULT[m[2]] : parseFloat(m[1].replace(/,/g, ''));
  return Number.isFinite(num) ? Math.min(1e12, Math.round(num)) : null;
}

// ---------- events ----------
function onInput(e) {
  const el = e.target;
  const kind = el.dataset?.fbeKind;
  if (!kind) return;
  const path = el.dataset.fbePath;
  let v;
  if (kind === 'check') v = el.checked;
  else if (kind === 'num') { v = parseCount(el.value); el.classList.toggle('invalid', v == null); if (v == null) return; }
  else v = el.value;
  updateFb((s) => setPath(s, path, v));
}
function onFocusOut(e) {
  const el = e.target;
  if (el.dataset?.fbeKind === 'num') {
    el.classList.remove('invalid');
    el.value = String(toInt(getPath(fbState, el.dataset.fbePath)));
  }
}
/** Panel focus → highlight the matching element in the phone (nearest path that exists there). */
function onFocusIn(e) {
  if (programmatic) return;
  const path = e.target.closest?.('[data-fbe-path]')?.dataset.fbePath;
  if (!path) return;
  const parts = path.split('.');
  let best = path;
  for (let n = parts.length; n >= 2; n--) {
    const p = parts.slice(0, n).join('.');
    if (document.querySelector(`#fbPhone [data-edit="${CSS.escape(p)}"]`)) { best = p; break; }
  }
  if (best === selectedPath()) return;
  // other listeners may scroll the panel to their own rows; keep the field under the pointer where it is
  const panel = $('#fbSettings');
  const top = panel ? panel.scrollTop : 0;
  const pageY = window.scrollY;
  selectPath(best, 'panel');
  if (panel && panel.scrollTop !== top) panel.scrollTop = top;
  if (window.scrollY !== pageY) window.scrollTo(window.scrollX, pageY);
}
function onToggle(e) {
  const d = e.target;
  if (d.tagName === 'DETAILS' && d.dataset.fbeKey) openState.set(d.dataset.fbeKey, d.open);
}

function pickFiles(accept, multiple, cb) {
  fileInput.accept = accept;
  fileInput.multiple = multiple;
  fileInput.value = '';
  fileCb = cb;
  fileInput.click();
}
async function store(files, imagesOnly) {
  const out = [];
  try {
    for (const f of files) {
      if (imagesOnly && !/^image\//.test(f.type)) { toast(t('fbe.notImage'), 'warn'); continue; }
      out.push(await putMedia(f));
    }
  } catch (err) { toast(t('fbe.uploadFail', { err: err?.message || err }), 'err'); }
  return out;
}
const setAt = (path, v) => updateFb((s) => setPath(s, path, v));
const arr = (path) => { const a = getPath(fbState, path); return Array.isArray(a) ? a : null; };
const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const logRand = (a, b) => Math.round(Math.exp(Math.log(a) + Math.random() * (Math.log(b) - Math.log(a))));

const ACTS = {
  'name-rand': (tg) => setAt(tg, fakeName(randSeed())),
  'av-rand': (tg) => { setAt(tg, { kind: 'gen', seed: randSeed() }); gc(); },
  'av-up': (tg) => pickFiles('image/*', false, async (files) => {
    const [m] = await store(files, true);
    if (m) { pendingFocus = `[data-fbe-act="av-up"][data-fbe-target="${CSS.escape(tg)}"]`; setAt(tg, { kind: 'file', id: m.id, video: false }); gc(); }
  }),
  'm-add': (tg) => pickFiles('image/*,video/*', true, async (files) => {
    const ms = await store(files, false);
    if (ms.length) updateFb((s) => { const a = getPath(s, tg); if (Array.isArray(a)) a.push(...ms); else setPath(s, tg, ms); });
  }),
  'm-demo': (tg) => updateFb((s) => { const a = getPath(s, tg); if (Array.isArray(a)) a.push({ kind: 'gen', seed: randSeed() }); else setPath(s, tg, [{ kind: 'gen', seed: randSeed() }]); }),
  'm1-up': (tg) => pickFiles('image/*,video/*', false, async (files) => {
    const [m] = await store(files, false);
    if (m) { setAt(tg, m); gc(); }
  }),
  crop: (tg) => setCropOpen(cropOpen === tg ? null : tg),
  'm1-rand': (tg) => { const old = getPath(fbState, tg); setAt(tg, { kind: 'gen', seed: randSeed(), ...(old?.video ? { video: true } : {}) }); gc(); },
  'row-add': (tg) => updateFb((s) => { const a = getPath(s, tg); if (Array.isArray(a) && a.length < 20) a.push({ icon: 'info', text: '' }); }),
  del: (tg, k) => { if (!arr(tg)) return; updateFb((s) => getPath(s, tg).splice(k, 1)); gc(); },
  up: (tg, k) => move(tg, k, -1, 'up'),
  down: (tg, k) => move(tg, k, 1, 'down'),
  kind: (tg, _k, v) => updateFb((s) => {
    const cur = getPath(s, tg) || [];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (next.length) setPath(s, tg, KINDS.filter((x) => next.includes(x)));
  }),
  'stats-rand': (tg, _k, type) => updateFb((s) => {
    const st = getPath(s, tg) || {};
    if (type === 'reel') {
      const likes = logRand(80, 250000);
      Object.assign(st, { likes, comments: Math.round(likes * (0.01 + Math.random() * 0.06)), shares: Math.round(likes * (0.005 + Math.random() * 0.05)), saves: Math.round(likes * (0.01 + Math.random() * 0.08)) });
    } else {
      const reactions = logRand(5, 60000);
      const item = getPath(s, tg.replace(/\.stats$/, ''));
      const video = (item?.media || []).some((m) => m.video);
      Object.assign(st, { reactions, comments: Math.round(reactions * (0.01 + Math.random() * 0.08)), shares: Math.round(reactions * (0.003 + Math.random() * 0.04)), views: video ? reactions * randInt(20, 240) : 0 });
    }
    setPath(s, tg, st);
  }),
  'cm-add': (tg) => addComment(tg, false),
  'cm-rand': (tg) => addComment(tg, true),
  sticker: (tg, _k, v) => {
    if (v === 'none') { setAt(tg, null); gc(); }
    else if (v === 'gen') { setAt(tg, { kind: 'gen', seed: randSeed() }); gc(); }
    else pickFiles('image/*', false, async (files) => { const [m] = await store(files, true); if (m) { setAt(tg, { kind: 'file', id: m.id, video: false }); gc(); } });
  },
  'add-card': (tg) => {
    const seed = randSeed();
    const n = arr(tg)?.length || 0;
    pendingFocus = `${tg}.${n}.author.name`;
    updateFb((s) => getPath(s, tg).push({ id: fbId('st'), author: { ...fakeAuthor(seed), verified: false, follow: true }, media: { kind: 'gen', seed: seed + 31 } }));
  },
  'add-reel': (tg) => {
    const r = newReel(randSeed());
    openState.set(`reel|${r.id}`, true);
    pendingFocus = `${tg}.${arr(tg)?.length || 0}.author.name`;
    updateFb((s) => getPath(s, tg).push(r));
  },
  'add-opt': (tg) => {
    pendingFocus = `${tg}.${arr(tg)?.length || 0}`;
    updateFb((s) => getPath(s, tg).push(''));
  },
};
function move(tg, k, d, act) {
  const a = arr(tg);
  const j = k + d;
  if (!a || j < 0 || j >= a.length) return;
  const n = a.length;
  // keep the focus on the same arrow of the moved row (or the other arrow at the list edge)
  const nextAct = (act === 'up' && j === 0) ? 'down' : (act === 'down' && j === n - 1) ? 'up' : act;
  pendingFocus = `[data-fbe-act="${nextAct}"][data-fbe-target="${CSS.escape(tg)}"][data-fbe-k="${j}"]`;
  updateFb((s) => { const b = getPath(s, tg); [b[k], b[j]] = [b[j], b[k]]; });
}
function addComment(tg, random) {
  const c = fakeComment(randSeed());
  if (!random) c.text = '';
  const n = arr(tg)?.length || 0;
  openState.set(`${tg}|${c.id}`, true);
  const owner = tg.replace(/\.comments$/, '');
  const ownerId = getPath(fbState, owner)?.id;
  if (ownerId) openState.set(`cms|${ownerId}`, true);
  pendingFocus = `${tg}.${n}.text`;
  updateFb((s) => { const a = getPath(s, tg); if (Array.isArray(a)) a.push(c); else setPath(s, tg, [c]); });
}
function onClick(e) {
  const b = e.target.closest('[data-fbe-act]');
  if (!b) return;
  e.preventDefault();
  const fn = ACTS[b.dataset.fbeAct];
  if (fn) fn(b.dataset.fbeTarget, b.dataset.fbeK != null ? +b.dataset.fbeK : null, b.dataset.fbeV);
}

// ---------- click-to-field ----------
/** Element with the exact path, else the one with the longest path prefix; controls win over groups. */
function findTarget(root, path) {
  const all = $$('[data-fbe-path]', root);
  const parts = path.split('.');
  for (let n = parts.length; n >= 1; n--) {
    const p = parts.slice(0, n).join('.');
    const cands = all.filter((el) => el.dataset.fbePath === p);
    if (cands.length) return { el: cands.find((el) => el.dataset.fbeKind) || cands[0], matched: p };
  }
  return { el: null, matched: null };
}
const FOCUSABLE = 'input:not([type=hidden]), select, textarea, button';
/** Scrolls only the settings panel (desktop) or the page (≤900px, panel below the phone) — never both. */
function scrollToField(el, block, behavior) {
  const r = el.getBoundingClientRect();
  const panel = el.closest('.settings');
  const own = panel && /auto|scroll/.test(getComputedStyle(panel).overflowY) && panel.scrollHeight > panel.clientHeight + 1;
  const top = own ? panel.getBoundingClientRect().top : 0;
  const h = own ? panel.clientHeight : window.innerHeight;
  const rel = r.top - top;
  let d;
  if (block === 'nearest') d = rel < 8 ? rel - 8 : (rel + r.height > h - 8 ? rel + Math.min(r.height, h - 16) - h + 8 : 0);
  else if (block === 'start' || r.height > h - 24) d = rel - 12;
  else d = rel - (h - r.height) / 2;
  if (Math.abs(d) < 1) return;
  if (own) panel.scrollTo({ top: panel.scrollTop + d, behavior });
  else if (window.matchMedia('(max-width: 900px)').matches) window.scrollTo({ top: window.scrollY + d, behavior });
  // desktop: the page itself never scrolls (the header must stay in place)
}
function flash(el) {
  el.classList.remove('fbe-flash');
  void el.offsetWidth;
  el.classList.add('fbe-flash');
  el.addEventListener('animationend', () => el.classList.remove('fbe-flash'), { once: true });
}
function reveal(path, source) {
  const global = /^(me|chrome|statusBar)(\.|$)/.test(path);
  const prof = isProfilePath(path);
  const sec = $(global ? '#fbGlobalSec' : prof ? '#fbProfileSec' : '#fbEditorSec');
  if (sec && !sec.open) sec.open = true;
  const root = global ? glRoot : prof ? prRoot : edRoot;
  const { el, matched } = findTarget(root, path);
  if (!el) return;
  for (let d = el.tagName === 'DETAILS' ? el : el.closest('details'); d && root.contains(d); d = d.parentElement?.closest('details')) {
    if (!d.open) d.open = true;
    if (d.dataset.fbeKey) openState.set(d.dataset.fbeKey, true);
  }
  const isCtl = !!el.dataset.fbeKind;
  const box = isCtl ? (el.closest('.fbe-field') || el) : el;
  const itemRoot = /^(profile\.)?items\.\d+$/.test(matched);
  let focusEl = isCtl ? el : null;
  // a group (media, avatar, music, sticker…) is only flashed: focusing its first control could make
  // Enter/Space delete or replace something by accident
  if (focusEl) { programmatic = true; focusEl.focus({ preventScroll: true }); programmatic = false; }
  scrollToField(box, itemRoot ? 'start' : 'center', 'smooth');
  flash(box);
}

const isProfilePath = (p) => /^profile(\.|$)/.test(p || '') && !/^profile\.items(\.|$)/.test(p);
function handleSelect(path, source) {
  if (path && (/^(me|chrome|statusBar)(\.|$)/.test(path) || isProfilePath(path))) {
    if (source === 'phone' || source === 'list') reveal(path, source);
    return;
  }
  const i = itemIndexOf(path);
  if (i !== curIdx || itemKey(i) !== curKey) { curIdx = i; renderEditor(); }
  if (path && i != null && (source === 'phone' || source === 'list')) reveal(path, source); // 'reorder': no scroll
}

export function initFbEditor() {
  edRoot = $('#fbEditor');
  glRoot = $('#fbGlobal');
  prRoot = $('#fbProfile');
  if (!edRoot || !glRoot) return;
  fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.hidden = true;
  fileInput.className = 'fbe-file';
  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    const cb = fileCb;
    fileCb = null;
    fileInput.value = '';
    if (files.length && cb) cb(files);
  });
  ($('#fbEditorSec') || edRoot).append(fileInput);
  for (const root of [edRoot, glRoot, prRoot].filter(Boolean)) {
    root.addEventListener('input', onInput);
    root.addEventListener('click', onClick);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    root.addEventListener('toggle', onToggle, true);
  }
  curIdx = itemIndexOf(selectedPath());
  renderEditor();
  renderGlobal();
  renderProfile();
  onSelect(handleSelect);
  onCropOpen(() => {
    if (itemKey(curIdx) !== curKey) renderEditor();
    if (globalKey() !== glKey) renderGlobal();
    if (profileKey() !== prKey) renderProfile();
    const panel = document.querySelector(`[data-fbc-panel="${CSS.escape(cropOpen || '')}"]`);
    if (panel) scrollToField(panel, 'nearest', 'smooth');
  });
  onFbChange(() => {
    if (itemKey(curIdx) !== curKey) renderEditor(); else syncValues(edRoot);
    if (globalKey() !== glKey) renderGlobal(); else syncValues(glRoot);
    if (prRoot) { if (profileKey() !== prKey) renderProfile(); else syncValues(prRoot); }
    // the open screen changed (feed ↔ profile): the selected item belongs to the other list
    const i = itemIndexOf(selectedPath());
    if (i !== curIdx) { curIdx = i; renderEditor(); }
  });
  onUiLangChange(() => { renderEditor(); renderGlobal(); renderProfile(); });
}
