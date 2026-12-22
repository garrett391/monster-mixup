// A phone keeps files it has seen, so a new release must never reuse the address of a changed file.
// Checks that every file the game asks for carries the stamp of its own contents, and that the buttons fit the picture sheet.
// The icons and the picture for links are fetched by phones and chat apps, not by the game: this asks for them the way
// the page tells those to, and checks that each is as large as the page says.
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
const outside = await page.evaluate(async () => {
  const size = async (src) => {
    const i = new Image();
    i.src = src;
    await i.decode();
    return `${i.naturalWidth}x${i.naturalHeight}`;
  };
  const at = (q) => document.querySelector(q)?.[q.startsWith('meta') ? 'content' : 'href'];
  const out = [];
  for (const q of ['link[rel="icon"]', 'link[rel="apple-touch-icon"]']) out.push([q, 'square', await size(at(q))]);
  const list = at('link[rel="manifest"]');
  const { icons, start_url } = await (await fetch(list)).json();
  for (const i of icons) out.push([`home screen icon, ${i.purpose}`, i.sizes, await size(new URL(i.src, list))]);
  out.push(['home screen opens the game', location.href, new URL(start_url, list).href]);
  // a chat app is not on this page, so it needs the whole address; here the same file comes from this computer
  const card = new URL(at('meta[property="og:image"]'));
  const says = ['width', 'height'].map((k) => at(`meta[property="og:image:${k}"]`)).join('x');
  out.push(['picture for links', says, await size(card.pathname.split('/').pop() + card.search)]);
  out.push(['picture for links has a whole address', 'https:', card.protocol]);
  return out;
});
await close();
let bad = 0;
for (const [what, want, got] of outside) {
  const ok = want === 'square' ? got.split('x')[0] === got.split('x')[1] : want === got;
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'PROBLEM', what, got, ok ? '' : `instead of ${want}`);
}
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
