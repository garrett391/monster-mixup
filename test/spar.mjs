// node test/spar.mjs [fights] [level]: random monsters fight each other; prints anything that goes wrong.
import { open } from './booth.mjs';
const { page, browser, log } = await open('src/spar.js');
await page.waitForFunction('window.ready');
const n = Number(process.argv[2] ?? 4);
let bad = 0;
for (let i = 0; i < n; i++) {
  const names = await page.evaluate(
    ([k, lv]) =>
      window.begin(k < 5 ? window.presets[k * 2] : null, k < 5 ? window.presets[k * 2 + 1] : null, { skip: k > 0, level: lv }),
    [i, process.argv[3] ?? 'medium']
  );
  const t0 = Date.now();
  const o = await page.evaluate(() => window.fightOut());
  if (o.bad || !o.over || o.quiet > 14) bad++;
  console.log(
    `${names.join('  vs  ')}  -> ${o.score.join(' : ')}  rounds ${o.rounds}  ${o.time}s (ran in ${((Date.now() - t0) / 1000).toFixed(1)}s) quiet ${o.quiet} ${o.over ? '' : 'NOT FINISHED'} ${o.bad ?? ''}`
  );
  if (i === 0) console.log('  ', o.told, JSON.stringify(o.seen));
}
console.log(
  'sounds asked for:',
  Object.keys(await page.evaluate(() => window.heard))
    .sort()
    .join(' ')
);
console.log(bad ? `${bad} PROBLEM FIGHTS` : 'all fights finished', '| page errors', log.length);
await browser.close();
process.exit(bad || log.length ? 1 : 0);
