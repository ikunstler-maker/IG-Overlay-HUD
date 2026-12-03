// Smoke test for Overlay Studio: renders a fixed set of frames (Reels/Stories canvas + Facebook phone screenshots),
// checks the console and runs a short export.
// Usage:
//   node scripts/smoke.mjs --save <dir>      record reference frames
//   node scripts/smoke.mjs --compare <dir>   compare current frames with the reference
//   add --deps <node_modules dir> to serve Mediabunny locally when jsDelivr is unreachable
//   add --no-export to skip the export check
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const saveDir = arg('--save');
const compareDir = arg('--compare');
const depsDir = arg('--deps');
const doExport = !args.includes('--no-export');
if (!saveDir && !compareDir) { console.error('Pass --save <dir> or --compare <dir>'); process.exit(2); }

const PORT = 8765 + Math.floor(Math.random() * 200);
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch {} };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 800));

const MB_FILES = {
  'mediabunny.min.mjs': 'mediabunny/dist/bundles/mediabunny.min.mjs',
  'mediabunny-aac-encoder.min.mjs': '@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.min.mjs',
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  if (/fonts\.(googleapis|gstatic)\.com/.test(m.location()?.url || '')) return; // blocked on purpose
  errors.push(`console: ${m.text()} ${m.location()?.url || ''}`);
});

// Deterministic run: no web fonts (system fallback), seeded Math.random and ids, fixed clock.
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
if (depsDir) {
  await page.route(/cdn\.jsdelivr\.net/, (r) => {
    const file = Object.keys(MB_FILES).find((f) => r.request().url().endsWith(f));
    if (!file) return r.abort();
    r.fulfill({ path: path.join(depsDir, MB_FILES[file]), contentType: 'text/javascript' });
  });
}
await page.addInitScript(() => {
  let a = 1234567;
  Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let n = 0; // slide ids seed the bubble schedule, so make them repeatable too
  crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  try { localStorage.clear(); } catch {}
  // Warm up system fallback fonts (emoji, Arabic, Devanagari) so the app's text-width cache is stable.
  const g = document.createElement('canvas').getContext('2d');
  for (const f of ['400 30px system-ui', '600 30px system-ui', '400 30px sans-serif', '700 30px sans-serif']) {
    g.font = f; g.measureText('Aa Яя ñ हिन्दी العربية 🔥👀😂😍❤️🙌✨😭🎶'); g.fillText('Aa Яя हिन्दी العربية 🔥👀😂', 0, 30);
  }
});
await page.clock.setFixedTime(new Date('2026-06-01T12:00:00Z'));

await page.goto(`http://127.0.0.1:${PORT}/index.html`);
await page.waitForFunction(() => window.ReelsStudio && window.ReelsStudio.state, null, { timeout: 20000 });

const frames = await page.evaluate(async () => {
  const S = window.ReelsStudio;
  const out = {};
  const makeImage = async (hue) => {
    const c = document.createElement('canvas'); c.width = 360; c.height = 640;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 360, 640);
    gr.addColorStop(0, `hsl(${hue} 70% 55%)`); gr.addColorStop(1, `hsl(${hue + 120} 70% 35%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 360, 640);
    g.fillStyle = '#fff'; g.fillRect(120, 260, 120, 120);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return new File([blob], `img${hue}.png`, { type: 'image/png' });
  };
  const snap = (name, tt = 0.8) => {
    const c = document.createElement('canvas'); c.width = 540; c.height = 960;
    S.renderTo(c, tt);
    out[name] = c.toDataURL('image/png');
  };
  const locales = Object.keys(S.LOCALES);
  for (const mode of ['reels', 'stories']) {
    S.setMode(mode);
    await S.addFiles([await makeImage(mode === 'reels' ? 20 : 200)], mode);
    S.invalidate();
    for (const locale of locales) {
      S.setState({ locale });
      await S.ensureFonts();
      snap(`${mode}-${locale}`);
      snap(`${mode}-${locale}-t3`, 3.1);
    }
    S.setState({ locale: 'en' });
  }
  S.setMode('reels'); S.invalidate();
  S.setState({ topBar: { show: true }, track: { kind: 'glasses' }, nav: { variant: 'wide', reelsIcon: 'clapper' } });
  snap('reels-variant-a');
  S.setState({ stats: { hideLikes: true }, author: { verified: true, follow: false }, interested: { show: false } });
  snap('reels-variant-b', 2.4);
  S.setMode('stories'); S.invalidate();
  for (const type of ['text', 'link', 'question', 'answer']) S.addSticker(type);
  await S.ensureFonts();
  snap('stories-stickers');
  S.setState({ locale: 'ar' }); await S.ensureFonts();
  snap('stories-stickers-ar');
  // UI fingerprint: visible text and control values of the whole page per mode and settings language
  const fp = () => [document.body.innerText, ...[...document.querySelectorAll('input,select,textarea')].map((e) => `${e.id}|${e.type}|${e.type === 'checkbox' ? e.checked : e.value}|${e.disabled}`)].join('\n');
  for (const lang of ['en', 'uk']) {
    S.setUiLang(lang);
    for (const mode of ['reels', 'stories']) { S.setMode(mode); S.invalidate(); await new Promise((r) => setTimeout(r, 50)); out[`ui-${lang}-${mode}`] = fp(); }
  }
  S.setUiLang('en');
  return out;
});

// Facebook tab: DOM feed in a phone. Screenshots of the phone (demo videos frozen, CSS animations off),
// light/dark, scrolled, comments sheet, reel viewer, edit selection; plus the panel's UI text.
{
  const phone = page.locator('#fbPhone');
  const shot = async (name) => {
    await page.waitForTimeout(350);
    frames[name] = 'data:image/png;base64,' + (await phone.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css' })).toString('base64');
  };
  // a tall window keeps the phone at scale 1: no fractional anti-aliasing between runs
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.evaluate(() => {
    const F = window.OverlayFb;
    F.setStaticScenes(true);
    F.replaceFbState(F.DEFAULT_FB());
    F.setFbMode('edit');
    F.setAppView('fb');
  });
  await page.waitForTimeout(300);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((th) => window.OverlayFb.updateFb((s) => { s.theme = th; }), theme);
    await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 0; });
    await shot(`fb-${theme}-top`);
    await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 1250; });
    await shot(`fb-${theme}-scrolled`);
    await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 2600; });
    await shot(`fb-${theme}-bottom`);
  }
  await page.evaluate(() => { window.OverlayFb.updateFb((s) => { s.theme = 'light'; }); document.querySelector('#fbScreen').scrollTop = 0; });
  await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelector('#fbFeed [data-act="open-comments"]').click());
  await shot('fb-comments');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 1250; });
  await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelector('#fbFeed [data-act="open-reel"]').click());
  await shot('fb-reel');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 0; window.OverlayFb.selectPath('items.0.stats.reactions', 'phone'); });
  await shot('fb-edit-selected');
  // framing (FB-8): zoomed and moved photo + avatar
  await page.evaluate(() => {
    const F = window.OverlayFb;
    F.updateFb((s) => { s.items[0].media[0].crop = { z: 2, x: 30, y: 70, fit: 'cover' }; s.items[0].author.avatar.crop = { z: 1.8, x: 50, y: 30, fit: 'cover' }; });
    F.selectPath(null, 'panel');
  });
  await shot('fb-framing');
  // profile page (FB-11): top, compact bar after scrolling, Photos tab, dark theme
  await page.evaluate(() => { const F = window.OverlayFb; F.replaceFbState(F.DEFAULT_FB()); F.updateFb((s) => { s.view = 'profile'; }); });
  await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 0; });
  await shot('fb-profile-top');
  // photos before scrolling: after a scroll the phone's rounded corner anti-aliasing varied between runs
  await page.evaluate(() => { window.OverlayFb.updateFb((s) => { s.profile.tab = 'photos'; }); document.querySelector('#fbScreen').scrollTop = 0; });
  await shot('fb-profile-photos');
  await page.evaluate(() => { window.OverlayFb.updateFb((s) => { s.profile.tab = 'all'; }); });
  await page.waitForTimeout(100);
  await page.evaluate(() => { document.querySelector('#fbScreen').scrollTop = 700; });
  await shot('fb-profile-scrolled');
  await page.evaluate(() => { window.OverlayFb.updateFb((s) => { s.theme = 'dark'; }); document.querySelector('#fbScreen').scrollTop = 0; });
  await shot('fb-profile-dark');
  // FB-15: a feed post of the profile (name and picture from the profile; opens it in View mode)
  await page.evaluate(() => { const F = window.OverlayFb; F.replaceFbState(F.DEFAULT_FB()); F.updateFb((s) => { s.items[0].author.self = true; }); document.querySelector('#fbScreen').scrollTop = 0; });
  await shot('fb-feed-self');
  await page.evaluate(() => { window.OverlayFb.setFbMode('view'); document.querySelector('#fbPhone .fb-item[data-index="0"] .fbp-name').click(); });
  await shot('fb-feed-self-opened');
  await page.evaluate(() => window.OverlayFb.setFbMode('edit'));
  await page.evaluate(() => { const F = window.OverlayFb; F.replaceFbState(F.DEFAULT_FB()); document.querySelector('#fbScreen').scrollTop = 0; F.selectPath('items.0.stats.reactions', 'phone'); });
  const fbFp = await page.evaluate(async () => {
    const out = {};
    const fp = () => [document.body.innerText, ...[...document.querySelectorAll('#fbLayout input, #fbLayout select, #fbLayout textarea')].map((e) => `${e.id}|${e.type}|${e.type === 'checkbox' ? e.checked : e.value}|${e.disabled}`)].join('\n');
    for (const lang of ['en', 'uk']) { window.ReelsStudio.setUiLang(lang); await new Promise((r) => setTimeout(r, 100)); out[`ui-${lang}-fb`] = fp(); }
    window.ReelsStudio.setUiLang('en');
    window.OverlayFb.selectPath(null, 'panel');
    window.OverlayFb.setAppView('ig');
    return out;
  });
  Object.assign(frames, fbFp);
  await page.setViewportSize({ width: 1280, height: 800 });
}

let failed = false;
const names = Object.keys(frames);
const file = (n) => (n.startsWith('ui-') ? `${n}.txt` : `${n}.png`);
const data = (n) => (n.startsWith('ui-') ? Buffer.from(frames[n]) : Buffer.from(frames[n].split(',')[1], 'base64'));
if (saveDir) {
  fs.mkdirSync(saveDir, { recursive: true });
  for (const n of names) fs.writeFileSync(path.join(saveDir, file(n)), data(n));
  console.log(`Saved ${names.length} reference frames/UI snapshots to ${saveDir}`);
} else {
  const diffDir = path.join(compareDir, '_diff');
  let same = 0;
  for (const n of names) {
    const ref = path.join(compareDir, file(n));
    const cur = data(n);
    if (!fs.existsSync(ref)) { console.log(`MISSING reference: ${n}`); failed = true; continue; }
    if (Buffer.compare(fs.readFileSync(ref), cur) === 0) { same++; continue; }
    fs.mkdirSync(diffDir, { recursive: true });
    fs.writeFileSync(path.join(diffDir, file(n)), cur);
    console.log(`DIFF: ${n} (current frame saved to ${diffDir})`);
    failed = true;
  }
  console.log(`Frames/UI snapshots identical: ${same}/${names.length}`);
}

// saved presets: save → change → open → same settings and clips; .ospreset file round trip; damaged file is refused
{
  const res = await page.evaluate(async () => {
    const S = window.ReelsStudio, P = window.OverlayPresets;
    S.setMode('reels');
    const nick = S.state.author.nickname, clips = S.clips.length;
    await P.save('ig', 'smoke');
    const [p] = await P.list();
    S.setState({ author: { nickname: 'changed.nick' } });
    await P.open(p.id);
    const ok1 = S.state.author.nickname === nick && S.clips.length === clips;
    const blob = await P.pack(p.id);
    await P.importFile(new File([blob], 'smoke.ospreset'), 'ig');
    await P.importFile(new File(['not a preset'], 'bad.ospreset'), 'ig');
    const list = await P.list();
    for (const x of list) await P.remove(x.id);
    return { ok1, n: list.length, left: (await P.list()).length };
  });
  if (res.ok1 && res.n === 2 && res.left === 0) console.log('Presets OK: save, open, file round trip');
  else { console.log('Presets FAILED', res); failed = true; }
}

if (doExport) {
  const res = await page.evaluate(async () => {
    const S = window.ReelsStudio;
    S.setMode('stories'); S.invalidate();
    S.setState({ frame: { w: 360, h: 640 }, stories: { photoDur: 1 }, export: { format: 'webm', fps: 30, audio: false } });
    await S.runExport();
    const e = S.lastExport;
    return e ? { name: e.name, size: e.blob.size } : null;
  });
  if (res && res.size > 1000) console.log(`Export OK: ${res.name}, ${res.size} bytes`);
  else { console.log('Export FAILED', res); failed = true; }
}

if (errors.length) { console.log(`Console errors (${errors.length}):\n  ${errors.slice(0, 10).join('\n  ')}`); failed = true; }
else console.log('Console: no errors');

await browser.close();
stop();
console.log(failed ? 'SMOKE: FAIL' : 'SMOKE: PASS');
process.exit(failed ? 1 : 0);
