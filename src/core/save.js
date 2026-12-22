// Remembers monsters and choices on this device. If the browser will not keep them, the game still works.
import { tidy } from '../fight/catalog.js';

const KEY = 'monster-mixup';
let data = { mine: [], last: null, enemy: null, level: 'easy', arena: 'sunset', mute: false };
try {
  data = { ...data, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
} catch {
  /* private window: start fresh */
}

const write = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* full or blocked */
  }
};

export const save = {
  get: (k) => data[k],
  set(k, v) {
    data[k] = v;
    write();
  },
  recipe: (k) => (data[k] ? { ...tidy(data[k]), called: data[k].called } : null),
  mine: () => (Array.isArray(data.mine) ? data.mine : []).map((m) => ({ ...tidy(m), called: m.called, pic: m.pic, id: m.id })),
  keep(r, pic) {
    const m = { ...r, pic, id: Date.now() };
    data.mine = [m, ...data.mine].slice(0, 12);
    write();
  },
  drop(id) {
    data.mine = data.mine.filter((m) => m.id !== id);
    write();
  },
};
