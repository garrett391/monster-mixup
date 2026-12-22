// Two players on one touch screen: do both sets of buttons fit, and do they drive the right monster?
import { play } from './serve.mjs';
for (const [name, S] of Object.entries({ tablet: { w: 1024, h: 768 }, side: { w: 844, h: 390 }, phone: { w: 390, h: 720 } })) {
  const { page, log, close } = await play({ ...S, touch: true, fresh: name === 'tablet' && process.argv[2] !== 'keep' });
  await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on'));
  await page.click('#two');
  await page.click('.big:has-text("THIS SCREEN")');
  await page.waitForTimeout(700);
  await page.click('.go');
  await page.waitForFunction(() => window.game.room.f && !window.game.room.busy);
  await page.waitForTimeout(400);
  if (name === 'tablet') await page.screenshot({ path: 'shots/two-build.jpg', type: 'jpeg', quality: 80 });
  await page.click('.go');
  await page.waitForFunction(
    () => window.game.state.mode === 'fight' && !document.querySelector('#veil').classList.contains('on')
  );
  await page.evaluate(() => window.game.state.match.skip());
  await page.waitForFunction(() => window.game.state.match.phase === 'fight');
  const got = [];
  for (const p of [0, 1]) {
    for (const k of ['arm', 'head', 'tail']) {
      await page.waitForFunction((p) => window.game.state.match.f[p].state === 'free', p);
      await page.evaluate((p) => {
        const m = window.game.state.match;
        m.f[1 - p].hp = 100;
        m.f[0].x = -3;
        m.f[1].x = 3;
      }, p);
      const b = await page.locator(`.pad.p${p} .hit.${k}`).boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForFunction((p) => window.game.state.match.f[p].state === 'attack', p, { timeout: 5000 }).catch(() => {});
      got.push(await page.evaluate((p) => `${p + 1}:${window.game.state.match.f[p].moveName}`, p));
    }
  }
  const small = await page.evaluate(() =>
    Math.min(...[...document.querySelectorAll('.hit')].map((b) => b.getBoundingClientRect().width))
  );
  const out = await page.evaluate(
    () =>
      [...document.querySelectorAll('.hit, .stick')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
      }).length
  );
  await page.screenshot({ path: `shots/two-${name}.jpg`, type: 'jpeg', quality: 82 });
  console.log(
    name,
    got.join(' '),
    `smallest button ${Math.round(small)}px`,
    out ? `${out} OFF SCREEN` : 'all on screen',
    log.length ? log : ''
  );
  await close();
}
