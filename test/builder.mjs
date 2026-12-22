// Tap every choice in the builder once, give out stars, rename, save, reload, fight with it, forget it.
import { play } from './serve.mjs';
const { page, log, close } = await play({ w: 390, h: 720, touch: true, fresh: process.argv[2] !== 'keep' });
const awake = () => page.waitForFunction(() => window.game && !document.querySelector('#veil').classList.contains('on'));
const settle = () => page.waitForFunction(() => window.game.room.f && !window.game.room.busy && !window.game.room.want);
let bad = 0;
const check = (what, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok ' : '!! ', what, more);
};
await awake();
await page.click('#one');
await settle();
let taps = 0;
for (const tab of ['head', 'heads', 'body', 'arms', 'tail', 'back', 'skin', 'color', 'power', 'secret']) {
  await page.evaluate((t) => document.querySelector(`.tab[data-k="${t}"]`).click(), tab);
  const n = await page.locator('.card').count();
  const wrong = [];
  for (let i = 0; i < n; i++) {
    await page.evaluate((i) => document.querySelectorAll('.card')[i].click(), i);
    await settle();
    taps++;
    const r = await page.evaluate((t) => {
      const g = window.game;
      const on = document.querySelectorAll('.card[aria-pressed="true"]');
      return {
        same: String(g.room.f.recipe[t]) === String(g.builder.r[t]),
        one: on.length === 1,
        name: document.querySelector('.name').value,
      };
    }, tab);
    if (!r.same || !r.one || !r.name) wrong.push(i);
  }
  check(`${tab}: ${n} choices`, !wrong.length, wrong.length ? `wrong at ${wrong}` : '');
}
// three stars, never more
await page.evaluate(() => document.querySelector('.tab[data-k="stars"]').click());
const stars = await page.evaluate(() => {
  const press = (s) => [...document.querySelectorAll(s)].forEach((b) => !b.disabled && b.click());
  for (let i = 0; i < 8; i++) press('.less');
  const none = Object.values(window.game.builder.r.stars).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 9; i++) document.querySelector('.give.power .more')?.click();
  return [none, { ...window.game.builder.r.stars }];
});
check(
  'stars: can take all back, can give three at most',
  stars[0] === 0 && Object.values(stars[1]).reduce((a, b) => a + b, 0) === 3,
  JSON.stringify(stars[1])
);
// its own name, kept through a reload
await page.fill('.name', 'Chompy');
await page.keyboard.press('Enter');
await page.click('.round.heart');
await page.click('.go');
await page.waitForTimeout(500);
await page.reload();
await awake();
await page.click('#one');
await settle();
const kept = await page.evaluate(() => ({
  name: document.querySelector('.name').value,
  first: document.querySelector('.card span:last-child').textContent,
  art: document.querySelector('.card .mine')?.style.backgroundImage.length > 500,
}));
check('name and monster survive a reload', kept.name === 'Chompy' && kept.first === 'Chompy' && kept.art, JSON.stringify(kept));
await page.screenshot({ path: 'shots/kept.jpg', type: 'jpeg', quality: 80 });
await page.click('.bin');
check('a saved monster can be forgotten', (await page.locator('.bin').count()) === 0);
for (let i = 0; i < 6; i++) {
  await page.click('.dice');
  await settle();
}
check('six surprises in a row', true);
console.log(`${taps} taps,`, log.length ? `${log.length} errors` : 'no errors');
await close();
process.exit(bad || log.length ? 1 : 0);
