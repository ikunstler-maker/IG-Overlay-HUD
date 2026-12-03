// Facebook tab: fictional people, texts, avatars and demo pictures.
// Everything here is invented; avatars and photos are generated SVG, no real images.

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randSeed = () => Math.floor(Math.random() * 1e9);
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

const FIRST = ['Mila', 'Oliver', 'Sofia', 'Daniel', 'Ava', 'Lucas', 'Nora', 'Leo', 'Iris', 'Mateo', 'Zara', 'Ethan', 'Lena', 'Kai', 'Maya', 'Adrian',
  'Clara', 'Ruben', 'Elif', 'Theo', 'Amara', 'Felix', 'Yara', 'Jonas', 'Selena', 'Omar', 'Hana', 'Victor', 'Leila', 'Marco', 'Ines', 'Arjun'];
const LAST = ['Hartwell', 'Brookes', 'Varga', 'Linden', 'Okafor', 'Moreau', 'Castell', 'Winters', 'Navarro', 'Kowal', 'Sato', 'Ferreira',
  'Holm', 'Reyes', 'Albright', 'Duval', 'Petrov', 'Ellison', 'Marsh', 'Quinn', 'Ashby', 'Rinaldi', 'Kerr', 'Fontaine'];
const PAGES = ['Wild Kitchen TV', 'Coastline Daily', 'Urban Sketch Club', 'Pixel Road Gaming', 'Morning Brew Stories', 'Trail & Tent'];

export function fakeName(seed = randSeed()) {
  const r = rng(seed);
  return `${pick(r, FIRST)} ${pick(r, LAST)}`;
}
export function fakePage(seed = randSeed()) { return pick(rng(seed), PAGES); }

const CAPTIONS = [
  'Golden hour never misses ✨',
  'December 1st and my holiday photos are already here 🫶😍',
  'We waited so long for this weekend 🏕️',
  'Tried the new recipe today — 10/10 would cook again 🍲 #HomeCooking #Weekend',
  'Some days are just made for the sea 🌊',
  'New chapter starts now. Thank you all for the support ❤️',
  'Can you guess where this is? 👀',
];
export function fakeCaption(seed = randSeed()) { return pick(rng(seed), CAPTIONS); }

const COMMENTS = ['Lovely', 'So beautiful 😍', '😍😍😍😍😍😍😍😍', 'Where is this?', 'It won\'t take much to convince me of that.',
  'Wow!', 'Stunning shot 🔥', 'Need this energy today', 'Haha 😂', 'Amazing as always', '❤️❤️❤️', 'Take me there 🙏', 'Great vibes'];
export function fakeCommentText(seed = randSeed()) { return pick(rng(seed), COMMENTS); }

const TIMES = ['6h', '11h', '14h', '7h', '18h', '16h', '15h', '2d', '1d', '3h', '45m'];
export function fakeTime(seed = randSeed()) { return pick(rng(seed), TIMES); }

const TRACKS = [['Northern Lights', 'Slow Motion'], ['Velvet Avenue', 'Winter Glow'], ['The Paper Kites', 'Midnight Drive'], ['Luma', 'Ocean Eyes (Remix)']];
export function fakeTrack(seed = randSeed()) { const [artist, title] = pick(rng(seed), TRACKS); return { artist, title }; }

export function fakeAuthor(seed = randSeed()) { return { name: fakeName(seed), avatar: { kind: 'gen', seed: seed + 7 } }; }
export function fakeComment(seed = randSeed()) {
  const r = rng(seed);
  return { id: 'c' + seed.toString(36), author: fakeAuthor(seed + 1), time: fakeTime(seed + 2), text: fakeCommentText(seed + 3), sticker: null, likes: r() < 0.4 ? Math.floor(r() * 40) : 0 };
}
export function fakeComments(n, seed = randSeed()) { return Array.from({ length: n }, (_, i) => fakeComment(seed + i * 101)); }

// ---------- generated SVG pictures ----------
const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const cache = new Map();

/** Round-safe avatar: gradient background with a head-and-shoulders silhouette. */
export function avatarSvg(seed) {
  const key = 'a' + seed;
  if (cache.has(key)) return cache.get(key);
  const r = rng(seed);
  const h = Math.floor(r() * 360), h2 = (h + 40 + r() * 80) % 360;
  const skin = pick(r, ['#f1c7a5', '#d9a27e', '#a8714f', '#7a4b33', '#f5d6c0']);
  const hair = pick(r, ['#2b1d16', '#5a3825', '#c99a5b', '#1b1b1b', '#8c4a2f', '#d7c3a0']);
  const top = `hsl(${h2} 45% 38%)`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 55% 72%)"/><stop offset="1" stop-color="hsl(${h2} 50% 52%)"/></linearGradient></defs>`
    + `<rect width="100" height="100" fill="url(#g)"/>`
    + `<ellipse cx="50" cy="104" rx="38" ry="30" fill="${top}"/>`
    + `<rect x="43" y="58" width="14" height="16" rx="5" fill="${skin}"/>`
    + `<ellipse cx="50" cy="43" rx="17" ry="20" fill="${hair}"/>`
    + `<ellipse cx="50" cy="47" rx="14" ry="16" fill="${skin}"/>`
    + `<path d="M35 42c2-14 26-18 31-1-6-6-21-9-31 1z" fill="${hair}"/></svg>`;
  const url = svgUrl(svg);
  cache.set(key, url);
  return url;
}

/** Landscape-like demo picture. `animated` adds slow motion (used as a stand-in for a video). */
// The smoke test freezes the demo "videos" so its screenshots are repeatable.
let staticScenes = false;
export function setStaticScenes(v) { staticScenes = !!v; }
export const isStaticScenes = () => staticScenes;

export function sceneSvg(seed, w = 1080, h = 1350, animated = false) {
  animated = animated && !staticScenes;
  const key = `s${seed}:${w}x${h}:${animated ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const r = rng(seed);
  const hue = Math.floor(r() * 360);
  const sky1 = `hsl(${hue} 70% ${55 + r() * 20}%)`, sky2 = `hsl(${(hue + 30) % 360} 75% ${78 + r() * 10}%)`;
  const sunX = w * (0.2 + r() * 0.6), sunY = h * (0.22 + r() * 0.2), sunR = Math.min(w, h) * (0.07 + r() * 0.06);
  const hills = [];
  for (let k = 0; k < 3; k++) {
    const base = h * (0.55 + k * 0.13);
    const amp = h * (0.06 + r() * 0.08);
    let d = `M0 ${h} L0 ${base}`;
    const steps = 6;
    for (let i = 1; i <= steps; i++) d += ` Q${(w / steps) * (i - 0.5)} ${base - amp * (r() * 2 - 0.3)} ${(w / steps) * i} ${base - amp * (r() - 0.5)}`;
    d += ` L${w} ${h} Z`;
    hills.push(`<path d="${d}" fill="hsl(${(hue + 160 + k * 15) % 360} ${30 + k * 10}% ${42 - k * 11}%)"/>`);
  }
  const clouds = Array.from({ length: 3 }, () => {
    const cx = r() * w, cy = h * (0.08 + r() * 0.25), s = w * (0.08 + r() * 0.08);
    const g = `<g opacity=".85" fill="#fff"><ellipse cx="${cx}" cy="${cy}" rx="${s}" ry="${s * 0.35}"/><ellipse cx="${cx + s * 0.5}" cy="${cy - s * 0.2}" rx="${s * 0.6}" ry="${s * 0.35}"/></g>`;
    return animated ? `<g>${g}<animateTransform attributeName="transform" type="translate" values="${-w * 0.3} 0;${w * 0.3} 0;${-w * 0.3} 0" dur="${14 + r() * 10}s" repeatCount="indefinite"/></g>` : g;
  }).join('');
  const sun = animated
    ? `<circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="#fff6d5"><animate attributeName="cy" values="${sunY};${sunY + h * 0.12};${sunY}" dur="10s" repeatCount="indefinite"/></circle>`
    : `<circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="#fff6d5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>`
    + `<rect width="${w}" height="${h}" fill="url(#k)"/>${sun}${clouds}${hills.join('')}</svg>`;
  const url = svgUrl(svg);
  cache.set(key, url);
  return url;
}
