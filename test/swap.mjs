// How long from tapping a part to seeing it, and does the rough version look all right?
import { play } from './serve.mjs';
const { page, log, close } = await play({ w: 390, h: 720, touch: true });
await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on'));
await page.click('#one');
await page.waitForTimeout(600);
for (const [tab, name] of [
  ['head', 'Lion'],
  ['heads', 'Five heads'],
  ['body', 'Beast'],
  ['back', 'Bird wings'],
  ['head', 'Cobra'],
  ['color', 'Candy'],
]) {
  await page.click(`.tab[data-k="${tab}"]`);
  await page.waitForTimeout(150);
  const t = await page.evaluate(
    async ([tab, name]) => {
      const g = window.game;
      const b = [...document.querySelectorAll('.card')].find((c) => c.textContent.trim() === name);
      const before = g.room.f;
      const t0 = performance.now();
      let refined = null;
      b.click();
      const key = g.maker.key(g.builder.r);
      const fine = g.maker.get(g.builder.r).then(() => (refined = performance.now() - t0));
      while (g.room.busy) await new Promise((ok) => setTimeout(ok, 10));
      const seen = performance.now() - t0;
      await fine;
      void before;
      void key;
      void tab;
      return [seen, refined];
    },
    [tab, name]
  );
  console.log(`${name.padEnd(11)} on screen after ${(t[0] / 1000).toFixed(2)} s, finished after ${(t[1] / 1000).toFixed(2)} s`);
}
console.log(log.length ? log : 'no errors');
await close();
