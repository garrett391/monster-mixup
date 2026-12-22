// Who wins? A button-mashing child against each level, and every ready-made monster against every other.
import { open } from './booth.mjs';
const { page, browser } = await open('src/spar.js');
await page.waitForFunction('window.ready');
page.setDefaultTimeout(0);
await page.evaluate(() => {
  // presses something about three times a second, mostly walks forward, never blocks
  window.masher = () => {
    let t = 0;
    let walk = 1;
    let w = 0;
    return (dt, me, foe) => {
      const inp = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };
      t -= dt;
      w -= dt;
      if (w < 0) {
        w = 0.3 + Math.random();
        walk = Math.random() < 0.72 ? 1 : Math.random() < 0.5 ? -1 : 0;
      }
      const to = Math.sign(foe.x - me.x) * walk;
      if (to > 0) inp.right = 1;
      if (to < 0) inp.left = 1;
      if (t < 0) {
        t = 0.18 + Math.random() * 0.4;
        const k = ['arm', 'arm', 'head', 'tail', 'power', 'up'][Math.floor(Math.random() * 6)];
        if (k === 'up') inp.up = inp.upNow = true;
        else inp[k] = true;
      }
      return inp;
    };
  };
  window.bout = (a, b, level, mash) => {
    window.begin(a, b, { skip: true, level, players: mash ? 1 : 0, grain: 9 });
    const m = window.match;
    const hand = mash ? window.masher() : null;
    let t = 0;
    for (; t < 260 && !m.over; t += 1 / 60) m.tick(1 / 60, [hand ? hand(1 / 60, m.f[0], m.f[1]) : null, null]);
    return { win: m.winner?.id ?? -1, t, rounds: m.round, won: [m.f[0].wins, m.f[1].wins] };
  };
});
const N = Number(process.argv[2] ?? 30);
for (const level of ['easy', 'medium', 'hard']) {
  const r = await page.evaluate(
    ([level, N]) => {
      let w = 0;
      let t = 0;
      let rounds = 0;
      let got = 0;
      for (let i = 0; i < N; i++) {
        const o = window.bout(window.presets[i % 10], null, level, true);
        if (o.win === 0) w++;
        t += o.t;
        rounds += o.rounds;
        got += o.won[0];
      }
      return { w, sec: t / rounds, got: got / rounds };
    },
    [level, N]
  );
  console.log(
    `button masher on ${level}: wins ${Math.round((r.w / N) * 100)}% of matches, ${Math.round(r.got * 100)}% of rounds, ${r.sec.toFixed(0)} s a round`
  );
}
const table = await page.evaluate(() => {
  const wins = Array(10).fill(0);
  const n = Array(10).fill(0);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        if (i === j) continue;
        const o = window.bout(window.presets[i], window.presets[j], 'medium', false);
        n[i]++;
        n[j]++;
        if (o.win === 0) wins[i]++;
        if (o.win === 1) wins[j]++;
      }
  return wins.map((w, i) => Math.round((w / n[i]) * 100));
});
const names = await page.evaluate(() => window.presets.map((p) => `${p.head} x${p.heads} ${p.body}`));
console.log('ready-made monsters, share of matches won:');
names.forEach((k, i) => console.log(`  ${String(table[i]).padStart(3)}%  ${k}`));
await browser.close();
