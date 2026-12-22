// Opens the packed sound file in the browser and checks that every sound starts where the table says it does,
// and that the game never asks for one that is not there.
import { play } from './serve.mjs';
import fs from 'node:fs';
import { PARTS, BORROW } from '../src/fight/catalog.js';
const { page, log, close } = await play({ touch: false, w: 640, h: 400, fresh: process.argv[2] !== 'keep' });
await page.waitForFunction(() => window.game?.sound.sfx, null, { timeout: 60000 });
const table = JSON.parse(fs.readFileSync('src/core/sounds.json', 'utf8'));
const r = await page.evaluate((at) => {
  const s = window.game.sound;
  const x = s.sfx.getChannelData(0);
  const sr = s.sfx.sampleRate;
  const rms = (a, b) => {
    let e = 0;
    const i0 = Math.max(0, Math.floor(a * sr));
    const i1 = Math.min(x.length, Math.floor(b * sr));
    for (let i = i0; i < i1; i++) e += x[i] * x[i];
    return Math.sqrt(e / Math.max(1, i1 - i0));
  };
  const bad = [];
  for (const [k, [t, len]] of Object.entries(at)) {
    const a = t + s.shift;
    const before = rms(a - 0.05, a - 0.004);
    const body = rms(a, a + len);
    if (before > 0.004 || body < 0.02) bad.push([k, +before.toFixed(4), +body.toFixed(4)]);
  }
  return { shift: s.shift, rate: sr, length: s.sfx.duration, bad };
}, table.at);
console.log(
  'decoder adds',
  (r.shift * 1000).toFixed(1),
  'ms;',
  r.length.toFixed(1),
  's at',
  r.rate,
  'Hz;',
  r.bad.length ? r.bad : 'all sounds start clean'
);
// every name used anywhere in the code
const src = [
  'src/fight/fighter.js',
  'src/fight/powers.js',
  'src/fight/match.js',
  'src/anim/moves.js',
  'src/stage/city.js',
  'src/ui/showroom.js',
  'src/ui/builder.js',
  'src/main.js',
]
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');
const names = new Set();
for (const m of src.matchAll(/(?:say|play)(?:\?\.)?\(\s*'([a-z_0-9]+)'/g)) names.add(m[1]);
for (const m of src.matchAll(/\{ t: [0-9.]+, s: '([a-z_]+)'/g)) names.add(m[1]);
for (const m of src.matchAll(/\? '([a-z_]+)' : '([a-z_]+)'/g))
  for (const k of [m[1], m[2]]) if (/^say_|^(hit|flap|jump|step)/.test(k)) names.add(k);
for (const k of ['fire', 'ice', 'beam', 'lightning', 'venom', 'quake', 'bite', 'slash', 'zapped', 'tail', 'punch']) names.add(k);
for (const h of ['dragon', 'serpent', 'lion', 'wolf', 'shark', 'bull', 'eagle', 'kraken'])
  for (const w of ['roar', 'attack', 'hurt']) names.add(`${h}_${w}`);
for (const v of Object.values(BORROW)) for (const w of ['roar', 'attack', 'hurt']) names.add(`${v[w]}_${w}`);
for (const h of Object.keys(PARTS.head))
  if (!BORROW[h] && !Object.keys(table.at).some((k) => k.startsWith(`${h}_roar`))) names.add(`${h}_roar`); // a head with no voice
for (const k of ['thud', 'snarl', 'roar']) names.delete(k); // these two are cues that turn into stomp and voice
const missing = await page.evaluate((n) => n.filter((k) => !window.game.sound.find(k)), [...names]);
const unused = Object.keys(table.at)
  .map((k) => k.replace(/\d+$/, ''))
  .filter((k, i, a) => a.indexOf(k) === i && ![...names].some((n) => n === k || n.replace(/\d+$/, '') === k));
console.log(
  names.size,
  'names used;',
  missing.length ? `MISSING ${missing}` : 'none missing',
  '; not used:',
  unused.join(' ') || 'none'
);
await page.click('#one');
await page.waitForTimeout(1200);
console.log('context', await page.evaluate(() => window.game.sound.ctx.state), '| messages', log.length);
await close();
