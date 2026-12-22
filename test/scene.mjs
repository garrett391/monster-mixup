import { open, save } from './booth.mjs';
const base = {
  body: 'drake',
  head: 'dragon',
  heads: 1,
  arms: 'claws',
  tail: 'whip',
  back: 'spikes',
  skin: 'scales',
  color: 'venom',
  power: 'fire',
};
const { page, browser } = await open('src/scene-test.js');
await page.waitForFunction('window.ready');
for (const [i, time] of (process.argv[2] ?? 'sunset').split(',').entries()) {
  await page.evaluate(
    ([t, b]) => {
      window.setup({
        time: t,
        mons: [
          { x: -1.7, dir: 1, recipe: { ...b, head: 'serpent', heads: 3, arms: 'saws', back: 'collar' } },
          {
            x: 1.8,
            dir: -1,
            recipe: { ...b, body: 'brute', head: 'bull', arms: 'fists', back: 'none', skin: 'fur', color: 'ember' },
          },
        ],
      });
      window.run(0.6);
    },
    [time, base]
  );
  save(`shots/scene-${time}.jpg`, await page.evaluate(() => window.shot(1280, 720)));
  void i;
}
await browser.close();
