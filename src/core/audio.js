// Plays the recorded sounds. One file holds them all; a click at the very start marks where counting begins, so
// it does not matter how much silence each browser adds when it opens an mp3.
import table from './sounds.json';

const LOOPS = new Set(['fire', 'ice', 'beam']);
const groups = {};
for (const name of Object.keys(table.at)) (groups[name.replace(/\d+$/, '')] ??= []).push(name);

// The address of a sound file, ending in the stamp build.mjs gave it (the test pages have none).
const stamped = (f) => (typeof STAMPS === 'undefined' ? f : `${f}?v=${STAMPS[f]}`);

export const CREDITS = table.credits;

export class Sound {
  constructor() {
    this.ctx = null;
    this.sfx = null;
    this.muted = false;
    this.last = {};
    this.playing = new Map();
    this.voices = new WeakMap();
    this.tracks = {};
    this.wanted = null;
    // The game talks to this as a function: say('step', volume, where)
    this.say = (name, vol, x) => this.play(name, vol, x);
    this.say.voice = (v, what, vol, x) => this.voice(v, what, vol, x);
    this.say.stop = (name) => this.stop(name);
  }

  // Get everything ready before the first tap, so the first roar is on time.
  async load(base = '') {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    try {
      const c = (this.ctx = new AC());
      this.base = base;
      this.master = c.createGain();
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.ratio.value = 8;
      limit.attack.value = 0.003;
      limit.release.value = 0.18;
      this.master.connect(limit).connect(c.destination);
      this.dry = c.createGain();
      this.dry.connect(this.master);
      // the street: a short, dark echo off the buildings
      const n = Math.floor(c.sampleRate * 1.5);
      const ir = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let soft = 0;
        for (let i = 0; i < n; i++) {
          const t = i / n;
          soft += ((Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) - soft) * (0.5 - 0.42 * t);
          d[i] = i < c.sampleRate * 0.02 ? 0 : soft;
        }
      }
      this.echo = c.createConvolver();
      this.echo.buffer = ir;
      const wet = c.createGain();
      wet.gain.value = 0.34;
      this.echo.connect(wet).connect(this.master);
      this.band = c.createGain();
      this.band.gain.value = 1;
      this.band.connect(this.master);
      const raw = await (await fetch(base + stamped('sfx.mp3'))).arrayBuffer();
      const buf = await this.decode(raw);
      const x = buf.getChannelData(0);
      let at = 0;
      let top = 0;
      const end = Math.floor(0.28 * buf.sampleRate);
      for (let i = 0; i < end; i++) {
        const v = Math.abs(x[i]);
        if (v > top) {
          top = v;
          at = i;
        }
      }
      this.shift = top > 0.1 ? at / buf.sampleRate - table.mark : 0;
      this.sfx = buf;
    } catch (e) {
      console.warn('No sound:', e);
    }
  }

  decode(raw) {
    return new Promise((ok, no) => {
      const p = this.ctx.decodeAudioData(raw, ok, no);
      p?.catch?.(no);
    });
  }

  // Browsers only allow sound after a tap or a key.
  wake() {
    if (!this.ctx) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {
      /* older phones follow the ring switch */
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.wanted && !this.tracks[this.wanted]) this.music(this.wanted);
  }

  mute(on) {
    this.muted = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  find(name) {
    if (table.at[name]) return name;
    const g = groups[name];
    if (!g) return null;
    if (g.length === 1) return g[0];
    let pick = g[Math.floor(Math.random() * g.length)];
    if (pick === this.last[`~${name}`]) pick = g[(g.indexOf(pick) + 1) % g.length];
    this.last[`~${name}`] = pick;
    return pick;
  }

  play(name, vol = 1, x = 0, o = {}) {
    const c = this.ctx;
    if (!this.sfx || !c || c.state !== 'running' || this.muted) return null;
    const id = this.find(name);
    if (!id) return null;
    const now = c.currentTime;
    if (!o.free && now - (this.last[name] ?? -1) < 0.035) return null; // two feet, one thud
    this.last[name] = now;
    const [at, len] = table.at[id];
    const src = c.createBufferSource();
    src.buffer = this.sfx;
    const g = c.createGain();
    g.gain.value = vol;
    const spoken = name.startsWith('say_') || o.flat;
    src.playbackRate.value = o.rate ?? (spoken ? 1 : 0.95 + Math.random() * 0.1);
    let out = src.connect(g);
    if (c.createStereoPanner && !spoken) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-0.65, Math.min(0.65, x / 9));
      out = out.connect(p);
    }
    out.connect(this.dry);
    if (!spoken) out.connect(this.echo);
    const start = at + this.shift;
    const when = now + (o.delay ?? 0);
    const loop = LOOPS.has(name);
    if (loop) {
      src.loop = true;
      src.loopStart = start;
      src.loopEnd = start + len;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(vol, when + 0.06);
      src.start(when, start);
      if (!this.playing.has(name)) this.playing.set(name, []);
      this.playing.get(name).push({ src, g });
    } else src.start(when, start, len);
    if (name.startsWith('say_')) this.duck(0.4, len);
    return { src, g };
  }

  // Going back is the same click as going on, only lower.
  back() {
    this.play('click', 1, 0, { rate: 0.72 });
  }

  stop(name) {
    const q = this.playing.get(name)?.shift();
    if (q) this.fade(q, 0.12);
  }

  fade({ src, g }, t) {
    const now = this.ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setTargetAtTime(0, now, t);
    try {
      src.stop(now + t * 6);
    } catch {
      /* already over */
    }
  }

  hush() {
    for (const list of this.playing.values()) for (const q of list.splice(0)) this.fade(q, 0.08);
  }

  // A monster's own voice. Several heads answer each other, each a little higher or lower.
  voice(v, what, vol = 1, x = 0) {
    if (!this.sfx) return;
    const old = this.voices.get(v);
    const now = this.ctx.currentTime;
    if (old && now < old.until && what !== 'roar') {
      if (what === 'attack') return;
      for (const q of old.list) this.fade(q, 0.03);
    }
    const heads = Math.min(3, v.n);
    const list = [];
    for (let i = 0; i < heads; i++) {
      const rate = v.pitch * [1, 1.13, 0.9][i] * (0.96 + Math.random() * 0.08);
      const q = this.play(`${v.from?.[what] ?? v.kind}_${what}`, (vol * [1, 0.62, 0.55][i]) / (1 + (heads - 1) * 0.16), x, {
        rate,
        delay: i * (what === 'roar' ? 0.16 : 0.05),
        free: true,
      });
      if (q) list.push(q);
    }
    this.voices.set(v, { list, until: now + (what === 'roar' ? 2 : 0.55) });
    if (what === 'roar') this.duck(0.45, 1.6);
  }

  // Music steps back while something important is heard.
  duck(to, t) {
    const g = this.band.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(to, now, 0.05);
    g.setTargetAtTime(1, now + t, 0.35);
  }

  async music(name) {
    this.wanted = name;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [k, t] of Object.entries(this.tracks))
      if (k !== name && t.src) {
        t.g.gain.setTargetAtTime(0, now, 0.35);
        t.src.stop(now + 2);
        t.src = null;
      }
    if (!name) return;
    let t = this.tracks[name];
    if (t?.src || t?.busy) return;
    if (!t) {
      t = this.tracks[name] = { busy: true };
      try {
        t.buf = await this.decode(await (await fetch(this.base + stamped(`${name}.mp3`))).arrayBuffer());
      } catch {
        delete this.tracks[name];
        return;
      }
      t.busy = false;
      if (this.wanted !== name) return;
    }
    const src = (t.src = this.ctx.createBufferSource());
    src.buffer = t.buf;
    src.loop = true;
    src.loopStart = 0.06;
    src.loopEnd = t.buf.duration - 0.06;
    t.g = this.ctx.createGain();
    t.g.gain.setValueAtTime(0, this.ctx.currentTime);
    t.g.gain.setTargetAtTime(name === 'fight' ? 0.42 : 0.3, this.ctx.currentTime, 0.5);
    src.connect(t.g).connect(this.band);
    src.start();
  }
}
