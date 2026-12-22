// A phone keeps files it has seen, so a new release must never reuse the address of a changed file.
// Checks that every file the game asks for carries the stamp of its own contents, and that the buttons fit the picture sheet.
import { play } from './serve.mjs';
import { stamp } from '../build.mjs';
import fs from 'node:fs';
const asked = new Set();
const { page, close, context } = await play({ fresh: process.argv[2] !== 'keep' });
context.on('request', (r) => asked.add(r.url()));
await page.reload();
await page.waitForFunction(() => window.game?.sound && !document.querySelector('#veil').classList.contains('on'));
await page.click('#one');
await page.waitForFunction(() => window.game.sound.sfx, null, { timeout: 60000 });
await page.evaluate(() => window.game.sound.music?.('fight'));
await page.waitForTimeout(1500);
const table = JSON.parse(fs.readFileSync('src/ui/parts.json', 'utf8'));
const sheet = await page.evaluate(async () => {
  const i = new Image();
  i.src = getComputedStyle(document.querySelector('.pic:not(.drawn)')).backgroundImage.slice(5, -2);
  await i.decode();
  return [i.naturalWidth, i.naturalHeight];
});
await close();
let bad = 0;
const seen = new Set();
for (const u of [...asked].map((q) => new URL(q)).filter((q) => q.protocol === 'http:' && q.pathname !== '/')) {
  const f = u.pathname.slice(1);
  const ok = fs.existsSync(`dist/${f}`) && u.searchParams.get('v') === stamp(fs.readFileSync(`dist/${f}`));
  seen.add(f);
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'PROBLEM', f, u.search);
}
for (const f of fs.readdirSync('dist'))
  if (f !== 'index.html' && !seen.has(f)) (bad++, console.log('PROBLEM never asked for', f));
const square = sheet[0] / table.cols === sheet[1] / table.rows;
if (!square) bad++;
console.log(square ? 'ok  ' : 'PROBLEM', 'picture sheet', sheet.join('x'), 'for', table.cols, 'x', table.rows, 'pictures');
process.exit(bad ? 1 : 0);
