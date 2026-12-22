// The city at night while the camera creeps along, a third of a dot at a time: does any light go on and straight off again?
import { play } from './serve.mjs';
const { page, log, close } = await play({ w: 640, h: 360, touch: false, fresh: process.argv[2] !== 'keep' });
await page.waitForFunction(() => window.game && !document.querySelector('#veil').classList.contains('on'));
const blinks = await page.evaluate(() => {
  const { stage, post, renderer } = window.game;
  window.requestAnimationFrame = () => 0; // the game stands still, only the camera moves
  renderer.shadowMap.autoUpdate = false;
  stage.setTime('night', 14);
  const { width, height } = renderer.domElement;
  const c = Object.assign(document.createElement('canvas'), { width, height });
  const g = c.getContext('2d', { willReadFrequently: true });
  const seen = [];
  let n = 0;
  for (let i = 0; i < 10; i++) {
    Object.assign(stage.view, { x: 0.3 + i * 0.0045, y: 1.7, d: 9.2, yaw: 0, sx: 0, sy: 0 });
    stage.aim();
    post.render(stage.scene, stage.cam);
    g.drawImage(renderer.domElement, 0, 0);
    seen.push(g.getImageData(0, 0, width, height).data);
    if (i < 2) continue;
    const [a, b, d] = seen.slice(-3);
    for (let j = 1; j < a.length; j += 4) {
      const up = b[j] - a[j];
      const down = b[j] - d[j];
      if (up * down > 0 && Math.min(Math.abs(up), Math.abs(down)) > 20) n++;
    }
  }
  return (n / (width * height * 8)) * 1e6;
});
const bad = blinks > 5000 || log.length;
console.log(`${blinks.toFixed(0)} of a million dots blink`);
console.log(bad ? 'PROBLEM: the lights of the city flicker' : 'steady lights');
await close();
process.exit(bad ? 1 : 0);
