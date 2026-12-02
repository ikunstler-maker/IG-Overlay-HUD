import { clamp } from './utils.js';
import { state } from './state.js';
import { activeItems, allClips, getTimeline, music } from './timeline.js';

// ============================== 12. Плеєр ==============================
// Відтворює послідовність через <video>/<audio>; звук іде через WebAudio (гучність, кросфейд).
export class Player {
  constructor({ getAudio }) {
    this.getAudio = getAudio;   // () => {ctx, out} | null
    this.els = new Map();       // clipId -> {v, url, node, gain}
    this.musicEl = null;
    this.onFrame = () => {};
  }
  audio() { return this.getAudio(); }
  el(clip) {
    let e = this.els.get(clip.id);
    if (e && e.url !== clip.url) { this.dropEl(clip.id); e = null; }
    if (!e) {
      const v = document.createElement('video');
      v.playsInline = true;
      v.preload = 'auto';
      v.muted = true;
      v.src = clip.url;
      e = { v, url: clip.url, node: null, gain: null };
      v.addEventListener('seeked', () => this.onFrame());
      v.addEventListener('loadeddata', () => this.onFrame());
      this.els.set(clip.id, e);
    }
    this.connect(e, e.v);
    return e;
  }
  connect(e, mediaEl) {
    const A = this.audio();
    if (!A || e.node) return;
    try {
      e.node = A.ctx.createMediaElementSource(mediaEl);
      e.gain = A.ctx.createGain();
      e.gain.gain.value = 0;
      e.node.connect(e.gain).connect(A.out);
      mediaEl.muted = false;
    } catch (err) { console.warn('WebAudio is unavailable for this element', err); }
  }
  dropEl(id) {
    const e = this.els.get(id);
    if (!e) return;
    try { e.v.pause(); } catch (_) {}
    try { e.node?.disconnect(); e.gain?.disconnect(); } catch (_) {}
    e.v.removeAttribute('src');
    e.v.load();
    this.els.delete(id);
  }
  prune() {
    const ids = new Set(allClips().map((c) => c.id));
    for (const id of [...this.els.keys()]) if (!ids.has(id)) this.dropEl(id);
    if (this.musicEl && (!music || this.musicEl.url !== music.url)) {
      const m = this.musicEl;
      try { m.a.pause(); m.node?.disconnect(); m.gain?.disconnect(); } catch (_) {}
      m.a.removeAttribute('src');
      m.a.load();
      this.musicEl = null;
    }
  }
  music() {
    if (!music) return null;
    if (!this.musicEl) {
      const a = document.createElement('audio');
      a.preload = 'auto';
      a.muted = true;
      a.src = music.url;
      this.musicEl = { a, url: music.url, node: null, gain: null };
    }
    this.connect(this.musicEl, this.musicEl.a);
    return this.musicEl;
  }
  /** Розблоковує відтворення зі звуком (викликати в обробнику кліку). */
  unlock() {
    for (const { clip: c } of getTimeline().items) if (c.type === 'video') {
      const e = this.el(c);
      if (e.v.paused) e.v.play().then(() => { if (!e.active) e.v.pause(); }).catch(() => {});
    }
    const m = this.music();
    if (m && m.a.paused) m.a.play().then(() => { if (!m.active) m.a.pause(); }).catch(() => {});
  }
  setGain(e, g) {
    const A = this.audio();
    if (!e.gain || !A || Math.abs((e.lastGain ?? -1) - g) < 1e-4) return;
    e.lastGain = g;
    e.gain.gain.setTargetAtTime(g, A.ctx.currentTime, 0.012);
  }
  seekEl(m, target) {
    if (Math.abs(m.currentTime - target) < 0.004) return;
    try { m.currentTime = target; } catch (_) {}
  }
  update(tl, t, playing) {
    const act = activeItems(tl, t);
    for (const it of tl.items) {
      const c = it.clip;
      if (c.type !== 'video') continue;
      const e = this.el(c);
      const v = e.v;
      const a = act.find((x) => x.item === it);
      e.active = !!a;
      if (a) {
        const target = clamp(c.trimIn + a.local, 0, Math.max(0, c.trimOut - 0.001));
        if (playing) {
          if (v.paused) { this.seekEl(v, target); v.play().catch(() => {}); }
          else if (Math.abs(v.currentTime - target) > 0.15) this.seekEl(v, target);
        } else {
          if (!v.paused) v.pause();
          if (!v.seeking && Math.abs(v.currentTime - target) > 0.01) this.seekEl(v, target);
        }
        this.setGain(e, c.muted ? 0 : c.volume * a.gain);
      } else {
        if (!v.paused) v.pause();
        if (!v.seeking && it.start > t && it.start - t < 0.8 && Math.abs(v.currentTime - c.trimIn) > 0.05) this.seekEl(v, c.trimIn);
        this.setGain(e, 0);
      }
    }
    const m = this.music();
    if (m) {
      const target = state.music.offset + t;
      const dur = music.duration || Infinity;
      m.active = playing && target < dur;
      if (m.active) {
        if (m.a.paused) { this.seekEl(m.a, target); m.a.play().catch(() => {}); }
        else if (Math.abs(m.a.currentTime - target) > 0.2) this.seekEl(m.a, target);
      } else if (!m.a.paused) m.a.pause();
      this.setGain(m, state.music.volume);
    }
  }
  pauseAll() {
    for (const e of this.els.values()) { e.active = false; if (!e.v.paused) e.v.pause(); }
    if (this.musicEl) { this.musicEl.active = false; if (!this.musicEl.a.paused) this.musicEl.a.pause(); }
  }
  layers(tl, t) {
    const out = [];
    for (const a of activeItems(tl, t)) {
      const c = a.item.clip;
      if (c.type === 'image') {
        out.push({ src: c.bitmap, sw: c.w, sh: c.h, fit: c.fit, alpha: a.alpha });
      } else {
        const e = this.els.get(c.id);
        if (e && e.v.readyState >= 2 && e.v.videoWidth) out.push({ src: e.v, sw: e.v.videoWidth, sh: e.v.videoHeight, fit: c.fit, alpha: a.alpha });
      }
    }
    return out;
  }
  destroy() {
    for (const id of [...this.els.keys()]) this.dropEl(id);
    if (this.musicEl) { try { this.musicEl.a.pause(); } catch (_) {} this.musicEl.a.removeAttribute('src'); this.musicEl = null; }
  }
}

