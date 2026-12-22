// node tools/badge.mjs: photographs what the game looks like from outside, using the game itself.
//   assets/icon.png, icon-small.png   the picture on a home screen and on the tab of a browser
//   assets/card.jpg                   the picture a chat app shows under a link to the game
// Run it again when the first ready-made monster or the logo changes.
import { open, save } from '../test/booth.mjs';
import { play } from '../test/serve.mjs';
import fs from 'node:fs';

// ---- the icon: one roaring head in front of the evening sky ----
// Phones cut icons into circles and rounded squares, so everything that matters stays inside the middle four fifths.
const booth = await open('src/icons.js');
await booth.page.waitForFunction('window.ready');
const icons = await booth.page.evaluate(async () => {
  const head = new Image();
  head.src = window.face({ head: 'dragon', color: 'venom' });
  await head.decode();
  const draw = (size) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const sky = g.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#2a1454');
    sky.addColorStop(0.55, '#b0407a');
    sky.addColorStop(1, '#ff9a3d');
    g.fillStyle = sky;
    g.fillRect(0, 0, size, size);
    const sun = g.createRadialGradient(size * 0.5, size * 0.92, 0, size * 0.5, size * 0.92, size * 0.62);
    sun.addColorStop(0, '#ffe27acc');
    sun.addColorStop(1, '#ffe27a00');
    g.fillStyle = sun;
    g.fillRect(0, 0, size, size);
    g.drawImage(head, 0, 0, size, size);
    return c.toDataURL('image/png');
  };
  return { 'icon.png': draw(512), 'icon-small.png': draw(192) };
});
await booth.browser.close();
for (const [name, url] of Object.entries(icons)) save(`assets/${name}`, url);

// ---- the card: the title screen without its buttons, the monster in the middle of a roar ----
const W = 1200;
const H = 630;
const game = await play({ w: W, h: H, touch: false, scale: 2 });
const { page } = game;
await page.addStyleTag({
  content: `.menu{display:none!important}
    [data-shape='wide'] .logo{top:50%!important;left:5%!important;transform:translateY(-54%) rotate(-3deg) scale(1.12)!important}`,
});
await page.waitForFunction(() => !document.querySelector('#veil').classList.contains('on') && !window.game.room.busy);
await page.waitForTimeout(1500); // the finished sculpture has slipped into the place of the sketch
await page.evaluate(() => {
  // a step back and a step to the middle, so that no head roars its way out of the picture
  const { room } = window.game;
  const frame = room.frame.bind(room);
  room.frame = (dt, o) => frame(dt, { ...o, left: 0.15, near: 9.4 });
  room.demo('mons');
});
await page.waitForFunction(() => window.game.room.t > 1.15);
const shot = await page.screenshot({ type: 'png' });
const card = await page.evaluate(
  async ([png, w, h]) => {
    const i = new Image();
    i.src = `data:image/png;base64,${png}`;
    await i.decode();
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(i, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.86);
  },
  [shot.toString('base64'), W, H]
);
await game.close();
save('assets/card.jpg', card);
for (const f of ['icon.png', 'icon-small.png', 'card.jpg'])
  console.log(f, Math.round(fs.statSync(`assets/${f}`).size / 1024), 'KB');
