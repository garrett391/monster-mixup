// node test/screens.mjs phone|side|desk : walks through every screen and photographs it.
import { play } from './serve.mjs';
const kind = process.argv[2] ?? 'phone';
const S = {
  phone: { w: 390, h: 720, touch: true },
  small: { w: 360, h: 600, touch: true },
  side: { w: 844, h: 390, touch: true },
  desk: { w: 1280, h: 760, touch: false },
  tablet: { w: 1024, h: 768, touch: true },
}[kind];
const { page, log, close } = await play(S);
const shot = (n) => page.screenshot({ path: `shots/${kind}-${n}.jpg`, type: 'jpeg', quality: 82 });
const t0 = Date.now();
await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on'));
console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
await page.waitForTimeout(1500);
await shot('1title');
await page.click(process.argv[3] === '2' ? '#two' : '#one');
if (process.argv[3] === '2') {
  await page.waitForTimeout(300);
  await shot('1two');
  await page.click('.big:has-text("THIS SCREEN")');
}
await page.waitForTimeout(1500);
await shot('2build');
await page.click('.tab[data-k="head"]');
await page.waitForTimeout(400);
await page.click('.card:has-text("Lion")');
await page.waitForFunction(() => !window.game.room.busy);
await page.waitForTimeout(2500);
await shot('3head');
await page.click('.tab[data-k="stars"]');
await page.waitForTimeout(700);
await shot('4stars');
await page.click('.tab[data-k="power"]');
await page.waitForTimeout(700);
await page.click('.go');
await page.waitForFunction(() => !window.game.room.busy);
await page.waitForTimeout(2500);
await shot('5enemy');
await page.click('.go');
await page.waitForTimeout(900);
await shot('6versus');
await page.waitForFunction(() => window.game.state.mode === 'fight' && !document.querySelector('#veil').classList.contains('on'));
await page.waitForTimeout(1800);
await shot('7meet');
await page.evaluate(() => window.game.state.match.skip());
await page.waitForFunction(() => window.game.state.match.phase === 'fight');
await page.waitForTimeout(1500);
await shot('8fight');
console.log(
  log.length ? `${log.length} messages` : 'no errors',
  'frame',
  await page.evaluate(() => `${window.game.quality.k.toFixed(2)}`)
);
await close();
