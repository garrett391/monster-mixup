// The rest of a match as a player sees it: power banner, knockout, winner, results, pause, credits.
import { play } from './serve.mjs';
const kind = process.argv[2] ?? 'phone';
const S = {
  phone: { w: 390, h: 720, touch: true },
  side: { w: 844, h: 390, touch: true },
  desk: { w: 1280, h: 760, touch: false },
}[kind];
const { page, log, close } = await play({ ...S, fresh: process.argv[3] !== 'keep' });
const shot = (n) => page.screenshot({ path: `shots/${kind}-${n}.jpg`, type: 'jpeg', quality: 82 });
await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on'));
await page.click('#about');
await page.waitForTimeout(500);
await shot('a1credits');
await page.click('.read .big');
await page.click('#one');
await page.waitForTimeout(600);
await page.click('.go');
await page.waitForFunction(() => window.game.room.f && !window.game.room.busy);
await page.waitForTimeout(500);
await page.click('.go');
await page.waitForFunction(() => window.game.state.mode === 'fight' && !document.querySelector('#veil').classList.contains('on'));
await page.waitForTimeout(700);
await shot('a2meet');
await page.evaluate(() => window.game.state.match.skip());
await page.waitForTimeout(700);
await shot('a3round');
await page.waitForFunction(() => window.game.state.match.phase === 'fight');
await page.evaluate(() => {
  const m = window.game.state.match;
  m.f[0].meter = 100;
});
await page.waitForTimeout(300);
if (S.touch) {
  const b = await page.locator('.hit.power').boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
} else await page.keyboard.press('KeyT');
await page.waitForTimeout(1200);
await shot('a4power');
await page.click('.pause');
await page.waitForTimeout(500);
await shot('a5pause');
await page.click('.big:has-text("KEEP")');
await page.evaluate(() => {
  const m = window.game.state.match;
  m.f[0].wins = 1;
  m.f[1].hp = 1;
  m.f[1].inv = 0;
  m.f[0].x = m.f[1].x - 2.3 * Math.sign(m.f[1].x - m.f[0].x);
});
for (let i = 0; i < 40; i++) {
  if (S.touch) {
    const b = await page.locator('.hit.arm').boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  } else await page.keyboard.press('KeyF');
  await page.waitForTimeout(120);
  if (await page.evaluate(() => window.game.state.match.phase !== 'fight')) break;
}
await page.waitForTimeout(500);
await shot('a6ko');
await page.waitForFunction(() => window.game.state.match?.over, null, { timeout: 90000 });
await page.waitForTimeout(700);
await shot('a7over');
await page.click('.big:has-text("AGAIN")');
await page.waitForFunction(
  () =>
    window.game.state.mode === 'fight' &&
    !document.querySelector('#veil').classList.contains('on') &&
    window.game.state.match &&
    !window.game.state.match.over
);
console.log('rematch ok;', log.length, 'messages');
await close();
