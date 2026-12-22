// Hands out sculpted monsters. Remembers the last few, so going back and forth between two heads is instant.
import code from 'worker:../gen/worker.js';
import { buildMonster } from '../gen/build.js';

const KEEP = 8;

export class Maker {
  // grain: how fine the finished sculpture is. rough: the quick sketch shown while it is being made.
  constructor(grain = 1, rough = 2.6) {
    this.grain = grain;
    this.rough = rough;
    this.cache = new Map();
    this.waiting = new Map();
    this.id = 0;
    this.fine = this.helper();
    this.quick = this.helper();
  }

  helper() {
    try {
      const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      w.onmessage = (e) => this.done(e.data);
      w.onerror = () => this.fallback();
      return w;
    } catch {
      return null;
    }
  }

  // Color, power and stars change no shape, so they never need a new sculpture.
  key(r) {
    return [r.body, r.head, r.heads, r.arms, r.tail, r.back, r.skin === 'fur' ? 'fur' : 'bare'].join('.');
  }

  has(r) {
    return this.cache.get(this.key(r))?.ready === true;
  }

  // The finished monster.
  get(r) {
    const key = this.key(r);
    let p = this.cache.get(key);
    if (p) {
      this.cache.delete(key);
      this.cache.set(key, p);
      return p;
    }
    p = this.ask(this.fine, r, this.grain);
    p.then(
      () => (p.ready = true),
      () => this.cache.delete(key)
    );
    this.cache.set(key, p);
    while (this.cache.size > KEEP) this.cache.delete(this.cache.keys().next().value);
    return p;
  }

  // A rough one, fast.
  sketch(r) {
    return this.ask(this.quick, r, this.rough);
  }

  ask(worker, r, grain) {
    const recipe = { ...r };
    return new Promise((ok, no) => {
      if (!worker) {
        setTimeout(() => {
          try {
            ok(buildMonster(recipe, grain));
          } catch (e) {
            no(e);
          }
        }, 20);
        return;
      }
      const id = ++this.id;
      this.waiting.set(id, { ok, no, recipe, grain });
      worker.postMessage({ id, recipe, grain });
    });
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
    this.fine = this.quick = null;
    for (const w of this.waiting.values()) {
      try {
        w.ok(buildMonster(w.recipe, w.grain));
      } catch (e) {
        w.no(e);
      }
    }
    this.waiting.clear();
  }
}
