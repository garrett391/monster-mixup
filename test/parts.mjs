// Which parts are too good? Hundreds of random monsters fight; then each part gets the credit it earned.
import { open } from './booth.mjs';
import fs from 'node:fs';
const { page, browser } = await open('src/spar.js');
await page.waitForFunction('window.ready');
page.setDefaultTimeout(0);
const N = Number(process.argv[2] ?? 300);
const rows = [];
for (let k = 0; k < N; k += 25)
  rows.push(
    ...(await page.evaluate(() => {
      const out = [];
      for (let i = 0; i < 25; i++) {
        window.begin(null, null, { skip: true, level: 'medium', grain: 9 });
        const m = window.match;
        let t = 0;
        for (; t < 260 && !m.over; t += 1 / 60) m.tick(1 / 60, []);
        out.push({ a: m.f[0].recipe, b: m.f[1].recipe, y: m.f[0].wins - m.f[1].wins, t: t / m.round });
      }
      return out;
    }))
  );
await browser.close();
fs.writeFileSync('/tmp/parts.json', JSON.stringify(rows));
console.log(rows.length, 'matches,', (rows.reduce((a, r) => a + r.t, 0) / rows.length).toFixed(1), 's a round');
