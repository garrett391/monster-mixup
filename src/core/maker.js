// Hands out sculpted monsters. Remembers the last few, so going back and forth between two heads is instant.
import code from 'worker:../gen/worker.js';
import { buildMonster } from '../gen/build.js';

const KEEP = 8;

export class Maker {
  constructor(grain = 1) {
    this.grain = grain;
    this.cache = new Map();
    this.waiting = new Map();
    this.id = 0;
    try {
      this.worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      this.worker.onmessage = (e) => this.done(e.data);
      this.worker.onerror = () => this.fallback();
    } catch {
      this.worker = null;
    }
  }

  // Color, power and stars change no shape, so they never need a new sculpture.
  key(r) {
    return [r.body, r.head, r.heads, r.arms, r.tail, r.back, r.skin === 'fur' ? 'fur' : 'bare'].join('.');
  }

  has(r) {
    return this.cache.has(this.key(r));
  }

  get(r) {
    const key = this.key(r);
    if (this.cache.has(key)) {
      const p = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, p);
      return p;
    }
    const p = new Promise((ok, no) => {
      if (!this.worker) {
        setTimeout(() => {
          try {
            ok(buildMonster({ ...r }, this.grain));
          } catch (e) {
            no(e);
          }
        }, 20);
        return;
      }
      const id = ++this.id;
      this.waiting.set(id, { ok, no, recipe: { ...r } });
      this.worker.postMessage({ id, recipe: { ...r }, grain: this.grain });
    });
    p.catch(() => this.cache.delete(key));
    this.cache.set(key, p);
    while (this.cache.size > KEEP) this.cache.delete(this.cache.keys().next().value);
    return p;
  }

  done({ id, data, error }) {
    const w = this.waiting.get(id);
    this.waiting.delete(id);
    if (!w) return;
    if (error) w.no(new Error(error));
    else w.ok(data);
  }

  // If the browser will not allow a helper, do the work here instead.
  fallback() {
    this.worker = null;
    for (const w of this.waiting.values()) {
      try {
        w.ok(buildMonster(w.recipe, this.grain));
      } catch (e) {
        w.no(e);
      }
    }
    this.waiting.clear();
  }
}
