// The first twenty seconds on the title, as a quick phone sees them: is any picture blank, or suddenly brighter or darker?
import { play } from './serve.mjs';
const setup = [
  () => {
    // time runs at 60 pictures a second however slow this computer is, and every picture is looked at once it is drawn
    const seen = (window.seen = []);
    const port = new MessageChannel(); // no waiting for the screen, only for the drawing
    const line = [];
    port.port1.onmessage = () => line.shift()?.();
    const raw = (fn) => (line.push(fn), port.port2.postMessage(0));
    const small = document.createElement('canvas');
    small.width = small.height = 12;
    const g = small.getContext('2d', { willReadFrequently: true });
    let now = 0;
    window.requestAnimationFrame = (fn) =>
      raw(() => {
        fn((now += 1000 / 60));
        const c = document.querySelector('#c');
        // shadows cost most of the time and have nothing to do with it
        if (window.game) window.game.renderer.shadowMap.autoUpdate = false;
        if (!c || !window.game || document.querySelector('#veil').classList.contains('on')) return;
        g.clearRect(0, 0, 12, 12);
        g.drawImage(c, 0, 0, 12, 12);
        const d = g.getImageData(0, 0, 12, 12).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        seen.push([sum / (d.length / 4) / 3, c.width]);
      });
  },
];
const { page, close } = await play({ setup, w: 300, h: 520, scale: 0.25, fresh: process.argv[2] !== 'keep' });
await page.waitForFunction(() => window.seen.length >= 1200, null, { timeout: 110000, polling: 500 }).catch(() => {});
const seen = await page.evaluate(() => window.seen);
let sizes = 0;
let jumps = 0;
let blank = 0;
seen.forEach(([light, wide], i) => {
  if (!i) return;
  const [was, before] = seen[i - 1];
  if (wide !== before) sizes++;
  if (light < 2) blank++;
  if (Math.abs(light - was) > 6) {
    jumps++;
    console.log(
      `  picture ${i} (${(i / 60).toFixed(1)}s): brightness ${was.toFixed(0)} to ${light.toFixed(0)}, ${before} to ${wide} dots wide`
    );
  }
});
console.log(`${seen.length} pictures, sharpness changed ${sizes} times, ${blank} blank, ${jumps} jumps`);
console.log(
  blank || jumps || !sizes ? 'PROBLEM: the title flickers (or sharpness never changed, so nothing was tested)' : 'no flicker'
);
await close();
process.exit(blank || jumps || !sizes ? 1 : 0);
