// Remembers monsters and choices on this device. If the browser will not keep them, the game still works.
import { tidy } from '../fight/catalog.js';
import { pack } from '../net/gift.js';

const KEY = 'monster-mixup';
export const ROOM = 40; // favorites, each with its picture
let data = { mine: [], last: null, enemy: null, level: 'easy', arena: 'sunset', mute: false };
let works = true;

// The game may be open twice: a link opens beside the one that is already there. So this looks again every time,
// or the older one would write over what the newer one kept.
const read = () => {
  try {
    if (works) data = { ...data, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    works = false; // private window: remember until the page is closed
  }
  return data;
};
const write = (k, v) => {
  read()[k] = v;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    works = true;
  } catch {
    works = false; // full or blocked
  }
};

export const save = {
  get: (k) => read()[k],
  set: write,
  recipe(k) {
    const r = read()[k];
    return r ? { ...tidy(r), called: r.called } : null;
  },
  mine() {
    const { mine } = read();
    return (Array.isArray(mine) ? mine : []).map((m) => ({ ...tidy(m), called: m.called, pic: m.pic, id: m.id }));
  },
  find: (r) => save.mine().find((m) => pack(m) === pack(r)),
  // The same monster is never there twice. False when there is no room: nothing is thrown out without asking.
  keep(r, pic) {
    const others = save.mine().filter((m) => pack(m) !== pack(r));
    if (others.length >= ROOM) return false;
    write('mine', [{ ...tidy(r), called: r.called, pic: pic ?? save.find(r)?.pic, id: Date.now() }, ...others]);
    return true;
  },
  drop: (id) =>
    write(
      'mine',
      save.mine().filter((m) => m.id !== id)
    ),
};
