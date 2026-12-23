// Do planted feet stay planted, and does anything pop? Every body walks, backs up, hits, gets hit, falls and gets up.
import { open } from './booth.mjs';
const { page, browser } = await open('src/film.js');
await page.waitForFunction('window.ready');
page.setDefaultTimeout(0);
const base = {
  head: 'dragon',
  heads: 1,
  arms: 'claws',
  tail: 'whip',
  back: 'none',
  skin: 'scales',
  color: 'venom',
  power: 'fire',
};
const jobs = [
  ['walk', [{ at: 0.3, vx: 2.2 }], 3],
  ['back up', [{ at: 0.3, vx: -1.6 }], 3],
  ['turn round', [{ at: 0.3, face: -1 }], 1.6],
  [
    'arms',
    [
      { at: 0.2, play: 'arm1' },
      { at: 0.6, play: 'arm2' },
      { at: 1.0, play: 'arm3' },
    ],
    2.4,
  ],
  ['bite', [{ at: 0.2, play: 'head' }], 1.4],
  ['tail', [{ at: 0.2, play: 'tail' }], 1.8],
  ['power', [{ at: 0.2, play: 'power' }], 2.4],
  [
    'hit',
    [
      { at: 0.2, play: 'hurtBig' },
      { at: 0.2, jolt: { lean: 250, twist: 120, hx: -2 } },
    ],
    1.2,
  ],
  [
    'fall, rise',
    [
      { at: 0.2, play: 'thrown' },
      { at: 0.2, vy: 6 },
      { at: 0.95, play: 'down' },
      { at: 1.6, play: 'rise' },
    ],
    3,
  ],
  ['win', [{ at: 0.2, play: 'win' }], 4],
];
let bad = 0;
for (const body of ['drake', 'brute', 'beast', 'serpent'])
  for (const [name, script, time] of jobs) {
    const r = await page.evaluate((o) => window.probe(o), {
      recipe: { ...base, body, heads: body === 'drake' ? 3 : 1, arms: body === 'brute' ? 'fists' : 'claws' },
      script,
      time,
    });
    const flag =
      r.nan ||
      (r.slide > 0.02 && !(body === 'beast' && name === 'arms')) ||
      r.jump > (/arms|tail|fall|hit|bite/.test(name) ? 1.25 : 0.7) ||
      r.sunk < -0.45 ||
      (name === 'win' && r.tip > 30); // a winner stands on its feet, not on its knuckles
    if (flag) bad++;
    console.log(
      `${flag ? '!!' : 'ok'} ${body.padEnd(8)} ${name.padEnd(11)} foot drift ${(r.slide * 1000).toFixed(1)} mm/tick  fastest joint ${r.jump.toFixed(2)} (${r.where})  lowest ${r.sunk.toFixed(2)}  foot leans ${r.tip.toFixed(0)} ${r.nan ? 'NaN' : ''}`
    );
  }
await browser.close();
console.log(bad ? `${bad} to look at` : 'all smooth');
