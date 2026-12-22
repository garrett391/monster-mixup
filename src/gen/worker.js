// Sculpts monsters off to one side, so the game never freezes while a new one is made.
import { buildMonster } from './build.js';

self.onmessage = (e) => {
  const { id, recipe, grain } = e.data;
  try {
    const data = buildMonster(recipe, grain);
    const share = [];
    for (const k of ['skin', 'hard', 'soft', 'web', 'eyes'])
      for (const a of Object.values(data[k] ?? {})) if (ArrayBuffer.isView(a) && !share.includes(a.buffer)) share.push(a.buffer);
    self.postMessage({ id, data }, share);
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack ?? err) });
  }
};
