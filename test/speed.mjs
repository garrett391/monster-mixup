// What one frame costs: thinking and animation in milliseconds (on a slowed-down processor), and how much is drawn.
import { play } from './serve.mjs';
const slow = Number(process.argv[2] ?? 4);
const { page, context, close } = await play({ w: 390, h: 720, touch: true });
await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on'));
const cdp = await context.newCDPSession(page);
const r = await page.evaluate(async () => {
  const g = window.game;
  g.state.picks = [
    {
      body: 'drake',
      head: 'serpent',
      heads: 3,
      arms: 'saws',
      tail: 'whip',
      back: 'collar',
      skin: 'scales',
      color: 'venom',
      power: 'venom',
      secret: 'regrow',
      stars: { s: 0, f: 1, t: 0, p: 2 },
    },
    {
      body: 'beast',
      head: 'lion',
      heads: 5,
      arms: 'tentacles',
      tail: 'snake',
      back: 'featherwings',
      skin: 'fur',
      color: 'sun',
      power: 'fire',
      secret: 'rage',
      stars: { s: 1, f: 1, t: 1, p: 0 },
    },
  ];
  g.state.pics = ['', ''];
  g.state.players = 1;
  const t = performance.now();
  await g.fight();
  return performance.now() - t;
});
console.log(`fight ready in ${(r / 1000).toFixed(1)} s with the two most complicated monsters`);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
const o = await page.evaluate(() => {
  const g = window.game;
  const m = g.state.match;
  m.skip();
  const none = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };
  g.state.hold = true; // stop the page's own clock
  let a = 0;
  let b = 0;
  let n = 0;
  let worst = 0;
  for (let i = 0; i < 1500; i++) {
    const inp = {
      ...none,
      right: i % 90 < 50 ? 1 : 0,
      arm: i % 37 === 0,
      head: i % 151 === 0,
      tail: i % 233 === 0,
      power: i % 60 === 0,
    };
    const t0 = performance.now();
    m.tick(1 / 60, [inp, none]);
    const t1 = performance.now();
    m.flush();
    const t2 = performance.now();
    if (i > 120) {
      a += t1 - t0;
      b += t2 - t1;
      worst = Math.max(worst, t2 - t0);
      n++;
    }
    if (m.over) break;
  }
  const info = g.renderer.info;
  info.autoReset = false;
  info.reset();
  g.post.render(g.stage.scene, g.stage.cam);
  const out = {
    tick: a / n,
    flush: b / n,
    worst,
    calls: info.render.calls,
    tris: info.render.triangles,
    programs: info.programs.length,
    geometries: info.memory.geometries,
    textures: info.memory.textures,
  };
  info.autoReset = true;
  return out;
});
console.log(
  `processor slowed ${slow}x: thinking and moving ${o.tick.toFixed(2)} ms, bones ${o.flush.toFixed(2)} ms, worst ${o.worst.toFixed(1)} ms of the 16.7 available`
);
console.log(
  `${o.calls} draw calls, ${(o.tris / 1000).toFixed(0)}k triangles (shadows included), ${o.programs} shaders, ${o.geometries} shapes, ${o.textures} textures`
);
await close();
