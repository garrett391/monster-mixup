// node test/bout.mjs '{"a":0,"b":3,"from":5,"every":0.2,"n":12,"w":640,"h":360,"level":"hard","seed":1}' out.jpg cols
// Plays a fight and lays frames side by side, to see how it reads.
import { open, save } from './booth.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const o = {
  a: 0,
  b: 3,
  from: 5,
  every: 0.2,
  n: 12,
  w: 640,
  h: 360,
  level: 'hard',
  grain: 1.4,
  seed: 1,
  time: 'sunset',
  ...JSON.parse(process.argv[2] ?? '{}'),
};
const out = process.argv[3] ?? 'bout.jpg';
const cols = process.argv[4] ?? '4';
const { page, browser } = await open('src/spar.js');
await page.waitForFunction('window.ready');
await page.evaluate((o) => {
  let s = o.seed * 7919;
  Math.random = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  window.stage.setTime(o.time, 5);
  const pick = (q) => (typeof q === 'number' ? window.presets[q] : q);
  window.begin(pick(o.a), pick(o.b), { grain: o.grain, level: o.level, skip: o.skip ?? false, players: o.dummy ? 2 : 0 });
  window.dummy = o.dummy;
}, o);
await page.evaluate((o) => {
  if (o.dummy) {
    // a practice dummy: get the fight going, stand them apart, press the buttons in the script
    window.step(130);
    const m = window.match;
    m.f[0].x = -(o.gap ?? 3.4) / 2;
    m.f[1].x = (o.gap ?? 3.4) / 2;
    window.step(40);
    for (const f of m.f) f.meter = 100;
    window.T = 0;
    const rest = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };
    const raw = window.step;
    const S = o.dummy.map((q) => ({ ...q }));
    window.step = (n) => {
      for (let i = 0; i < n; i++) {
        const inp = [{ ...rest }, { ...rest }];
        for (const q of S)
          if (window.T >= q.t && window.T < q.t + (q.d ?? 1 / 60) && !(q.done && !q.d)) {
            q.done = true;
            Object.assign(inp[q.who ?? 0], q.set);
          }
        raw(1, inp);
        window.T += 1 / 60;
      }
    };
    window.step(Math.round((o.from ?? 0) * 60));
  } else if (o.until) {
    // run on until something happens, then back up is impossible, so stop just as it starts
    for (let i = 0; i < 60 * 90; i++) {
      window.step(1);
      const m = window.match;
      if (
        o.until === 'power'
          ? m.f[0].state === 'attack' && m.f[0].moveName === 'power' && m.f[0].cast
          : o.until === 'ko'
            ? m.phase === 'end'
            : o.until === 'thrown'
              ? m.f.some((f) => f.state === 'thrown')
              : m.phase === o.until
      )
        break;
    }
    window.step(Math.round((o.plus ?? 0) * 60));
  } else window.step(Math.round(o.from * 60));
}, o);
fs.mkdirSync('shots/tmp', { recursive: true });
for (const f of fs.readdirSync('shots/tmp')) fs.unlinkSync(`shots/tmp/${f}`);
for (let i = 0; i < o.n; i++) {
  save(`shots/tmp/f${String(i).padStart(3, '0')}.jpg`, await page.evaluate(([w, h]) => window.shot(w, h), [o.w, o.h]));
  await page.evaluate((k) => window.step(k), Math.round(o.every * 60));
}
await browser.close();
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-framerate',
  '1',
  '-i',
  'shots/tmp/f%03d.jpg',
  '-vf',
  `tile=${cols}x${Math.ceil(o.n / Number(cols))}:padding=4`,
  '-frames:v',
  '1',
  '-q:v',
  '3',
  `shots/${out}`,
]);
