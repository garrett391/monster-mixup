// node test/twin.mjs [fights]: the same fight on two devices with a wire in between. Do both see the same thing?
import { open } from './booth.mjs';
const { page, browser, log } = await open('src/twin-test.js');
await page.waitForFunction('window.ready');
const LINES = [
  ['same wifi', { slow: 0, rough: 1 }],
  ['next town', { slow: 2, rough: 3 }],
  ['bad line', { slow: 6, rough: 14 }],
];
let bad = 0;
for (let i = 0; i < Number(process.argv[2] ?? 9); i++) {
  const [name, line] = LINES[i % LINES.length];
  const o = await page.evaluate(
    ([i, line]) => window.twins(window.presets[i % window.presets.length], i % 2 ? null : window.presets[(i * 3 + 1) % 10], line),
    [i, line]
  );
  const drift = Math.max(o.off.x, o.off.hp, o.off.meter);
  const ok = o.over && o.same && o.wins[0] === o.wins[1] && !o.bad && !o.deaf.length && drift < 0.001;
  if (!ok) bad++;
  console.log(
    `${name}: ${o.names} -> ${o.wins[0]} in ${o.seconds}s, second device ${o.behind} ticks behind, ${o.kbps} kbit/s`,
    ok ? '' : `NOT THE SAME ${JSON.stringify(o)}`
  );
}
console.log(bad ? `${bad} PROBLEM FIGHTS` : 'both devices always saw the same fight');
await browser.close();
process.exit(bad || log.length ? 1 : 0);
