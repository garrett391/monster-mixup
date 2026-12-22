// The recorder: plays the real game on a virtual clock and saves
//   out/<shot>/00000.jpg ...   one picture per 1/60 s of game time
//   out/<shot>/sound.wav       the game's own sounds over the same time, without the music
//   out/<shot>/log.json        how long it is, its marks (moments a shot names) and what the announcer says when
//
// The clock: performance.now, Date.now, requestAnimationFrame and the timers are replaced, and the page only moves when
// it is stepped. However long a picture takes, the game sees exactly 1/60 s. CSS animations are put on the same clock.
//
// The sound: the game's AudioContext becomes an OfflineAudioContext that reads the virtual clock, so every roar and
// thud is planned at the moment it happens and then rendered in one go, in step with the pictures.
import fs from 'node:fs';
import { FPS, OUT, SPOKEN, SR, launch, serve } from './common.mjs';

const DT = 1000 / FPS;

const CLOCK = `(() => {
  let now = 0; const t0 = Date.now();
  let queue = [], n = 0;
  const timers = new Map(); let tid = 1;
  const real = window.setTimeout.bind(window);
  window.__rest = (ms) => new Promise((ok) => real(ok, ms));
  performance.now = () => now;
  Date.now = () => t0 + now;
  window.requestAnimationFrame = (cb) => (queue.push([++n, cb]), n);
  window.cancelAnimationFrame = (id) => { queue = queue.filter((q) => q[0] !== id); };
  window.setTimeout = (cb, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: now + Math.max(0, +ms || 0), cb, a }); return id; };
  window.setInterval = (cb, ms = 0, ...a) => { const id = tid++; const every = Math.max(1, +ms || 1); timers.set(id, { at: now + every, cb, a, every }); return id; };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  // the same dice every take
  let s = 1;
  window.__seed = (v) => { s = v >>> 0; };
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const css = new WeakMap();
  const style = () => {
    for (const a of document.getAnimations()) {
      if (!css.has(a)) { css.set(a, now); a.pause(); }
      const t = now - css.get(a), end = a.effect.getComputedTiming().endTime;
      if (t >= end) a.finish(); else a.currentTime = t;
    }
  };
  window.__step = (ms) => {
    const end = now + ms;
    for (;;) {
      let next = null;
      for (const e of timers) if (e[1].at <= end && (!next || e[1].at < next[1].at)) next = e;
      if (!next) break;
      const [id, t] = next;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      try { t.cb(...t.a); } catch (e) { console.error(e); }
    }
    now = end;
    for (const [, cb] of queue.splice(0)) { try { cb(now); } catch (e) { console.error(e); } }
    style();
  };
})();`;

// The game makes its volume knobs in this order: everything, plain, echo, music. The fourth is left unplugged.
const AUDIO = (seconds) => `(() => {
  class Clocked extends OfflineAudioContext {
    constructor() { super(2, ${SR * seconds}, ${SR}); this.knobs = 0; window.__audio = this; }
    get currentTime() { return performance.now() / 1000; }
    get state() { return 'running'; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createGain() { const g = super.createGain(); if (++this.knobs === 4) g.connect = (to) => to; return g; }
  }
  window.AudioContext = window.webkitAudioContext = Clocked;
  // a list of every sound: when, and which piece of the sound file
  window.__played = [];
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (when = 0, from = 0, len = 0) {
    window.__played.push([when, from, len]);
    return start.apply(this, arguments);
  };
})();`;

// Smooth scrolling runs on the browser's own clock, which stands still here. The same glide, on the game's clock.
const SCROLL = `Element.prototype.scrollIntoView = function () {
  const box = this.parentElement;
  const from = box.scrollLeft;
  const to = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, this.offsetLeft - box.offsetLeft + (this.offsetWidth - box.clientWidth) / 2));
  const t0 = performance.now();
  const glide = (t) => {
    const k = Math.min(1, (t - t0) / 300);
    box.scrollLeft = from + (to - from) * k * k * (3 - 2 * k);
    if (k < 1) requestAnimationFrame(glide);
  };
  requestAnimationFrame(glide);
};`;

// A finger or a mouse pointer, as a screen recording shows it.
const HAND = `(() => {
  addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = '.hand{position:fixed;z-index:99999;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #fff;background:#ffffff59;box-shadow:0 0 12px #0008}.hand.on{background:#ffffffb3;transform:scale(.8)}';
    document.head.append(s);
  });
  window.__hand = (id, x, y, on) => {
    let d = document.getElementById('hand' + id);
    if (x == null) return void d?.remove();
    if (!d) { d = document.createElement('div'); d.id = 'hand' + id; document.body.append(d); }
    d.className = 'hand' + (on ? ' on' : '');
    d.style.left = x + 'px'; d.style.top = y + 'px';
  };
})();`;

// Browsers and pages for one shot. Several devices can share one clock (see step).
export async function studio({ setup } = {}) {
  const site = await serve();
  const browser = await launch();
  return {
    async device(name, { width = 1280, height = 720, scale = 1.5, touch = false, seconds = 120 } = {}) {
      const dir = `${OUT}/${name}`;
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: scale,
        hasTouch: touch,
        isMobile: touch,
      });
      for (const code of [CLOCK, AUDIO(seconds), SCROLL, HAND]) await context.addInitScript(code);
      if (setup) await context.addInitScript(...setup);
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      const note = (t) => (errors.push(t), console.log(`  [${name}]`, t.slice(0, 400)));
      page.on('pageerror', (e) => note(String(e.stack ?? e)));
      page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && note(m.text()));
      await page.goto(site.url);
      const cdp = await context.newCDPSession(page);
      return new Device({ name, dir, page, cdp, errors, clip: { x: 0, y: 0, width, height, scale } });
    },
    async close() {
      await browser.close();
      site.close();
    },
  };
}

class Device {
  constructor(o) {
    Object.assign(this, o);
    this.frame = 0;
    this.time = 0; // of the game, in ms
    this.runs = []; // the filmed stretches of game time
    this.marks = {};
    this.film = false;
    this.held = new Set();
  }

  run(fn, ...a) {
    return this.page.evaluate(fn, ...a);
  }

  async step() {
    await this.run((ms) => window.__step(ms), DT);
    this.time += DT;
    if (!this.film) return;
    const { data } = await this.cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 95,
      optimizeForSpeed: true,
      clip: this.clip, // without it the picture comes back at the size of the window, not of the screen
    });
    fs.writeFileSync(`${this.dir}/${String(this.frame++).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
    const last = this.runs.at(-1);
    if (last && Math.abs(last[1] - (this.time - DT)) < 0.01) last[1] = this.time;
    else this.runs.push([this.time - DT, this.time]);
  }

  // Let game time pass. each(i) may press things, and may say 'stop'.
  async play(seconds, each) {
    for (let i = 0; i < Math.round(seconds * FPS); i++) {
      if (each && (await each(i)) === 'stop') return;
      await this.step();
    }
  }

  // The same, without filming.
  async skip(seconds, each) {
    const was = this.film;
    this.film = false;
    await this.play(seconds, each);
    this.film = was;
  }

  // Step, unfilmed, until something is true. Rests between steps, for the things that take real time (sculpting, files).
  async until(fn, arg, { rest = 15, most = 4000 } = {}) {
    const was = this.film;
    this.film = false;
    for (let i = 0; ; i++) {
      if (await this.run(fn, arg)) break;
      if (i > most) throw new Error(`${this.name}: waited in vain for ${fn}`);
      await this.step();
      await this.run((ms) => window.__rest(ms), rest);
    }
    this.film = was;
  }

  mark(label) {
    this.marks[label] = this.frame;
    console.log(`  ${this.name}: ${label} @ ${this.frame} (${(this.frame / FPS).toFixed(2)} s)`);
  }

  async down(k) {
    if (this.held.has(k)) return;
    this.held.add(k);
    await this.page.keyboard.down(k);
  }

  async up(k) {
    if (this.held.delete(k)) await this.page.keyboard.up(k);
  }

  async tap(k) {
    await this.page.keyboard.down(k);
    await this.page.keyboard.up(k);
  }

  async save() {
    const size = await this.run(
      async ([runs, sr]) => {
        const buf = await OfflineAudioContext.prototype.startRendering.call(window.__audio);
        const [L, R] = [buf.getChannelData(0), buf.getChannelData(1)];
        const out = [];
        for (const [a, b] of runs)
          for (let i = Math.round((a * sr) / 1000); i < Math.round((b * sr) / 1000); i++) out.push(L[i] || 0, R[i] || 0);
        const pcm = Int16Array.from(out, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
        window.__pcm = new Uint8Array(pcm.buffer);
        return window.__pcm.length;
      },
      [this.runs, SR]
    );
    const parts = [];
    for (let i = 0; i < size; i += 1 << 21)
      parts.push(
        Buffer.from(
          await this.run((i) => {
            let s = '';
            const u = window.__pcm.subarray(i, i + (1 << 21));
            for (let j = 0; j < u.length; j += 0x8000) s += String.fromCharCode(...u.subarray(j, j + 0x8000));
            return btoa(s);
          }, i),
          'base64'
        )
      );
    fs.writeFileSync(`${this.dir}/sound.wav`, wav(Buffer.concat(parts)));
    const { frame: frames, marks, errors } = this;
    // the announcer's lines, in seconds of film: [line, from, to]. One that began before the film did starts below zero.
    const said = [];
    for (const [when, from, len] of await this.run(() => window.__played)) {
      const line = SPOKEN.find((s) => Math.abs(s.len - len) < 1e-6 && Math.abs(s.at - from) < 0.2);
      let film = 0;
      for (const [a, b] of line ? this.runs : []) {
        const t = film + when - a / 1000;
        if (when * 1000 < b && (when + len) * 1000 > a) said.push([line.name, +t.toFixed(3), +(t + len).toFixed(3)]);
        film += (b - a) / 1000;
      }
    }
    fs.writeFileSync(`${this.dir}/log.json`, JSON.stringify({ frames, marks, said, errors }, null, 1));
    console.log(
      `${this.name}: ${frames} pictures, ${(frames / FPS).toFixed(1)} s${errors.length ? `, ${errors.length} ERRORS` : ''}`
    );
  }
}

export function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
