// The words, in the look of the game's own logo. They have the screen to themselves, between the clips.
// node tools/trailer/cards.mjs    ->  out/card-<name>/0000.png ... (they slam in, then stand still), out/frame-<name>.png
// and the cover, out/cover.jpg
import fs from 'node:fs';
import { OUT, ROOT, launch } from './common.mjs';
import { DESK, PAIR, PHONE } from './edit.mjs';
import { PARTS } from '../../src/fight/catalog.js';

const mixes = Object.values(PARTS).reduce((n, p) => n * Object.keys(p).length, 1);
if (mixes < 50e6) throw new Error(`the card says over 50 million, the game has ${mixes}`);

// small line, big line in the colors of MIX-UP, small line
const CARDS = {
  build: ['BUILD A', 'MONSTER'],
  mixes: ['OVER', '50 MILLION', 'MONSTERS TO MIX'],
  fight: ['NOW LET THEM', 'FIGHT!'],
  devices: ['ONE FIGHT', 'TWO DEVICES'],
};
export const SLAM = 14; // pictures

const COLORS = ['#8dff2e', '#ff8a5a', '#5fd8ff', '#ffd23f', '#ff7ac0'];
const fonts = fs
  .readFileSync(`${ROOT}/dist/index.html`, 'utf8')
  .match(/@font-face\{[^}]*\}/g)
  .join('');
const css = `${fonts}
*{margin:0;box-sizing:border-box}
body{width:1920px;height:1080px;overflow:hidden;font-family:Bungee;color:#ffd23f;text-align:center}
.card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(#4b2f86,#24163f 55%,#140b26)}
.words{transform:rotate(-3deg)}
p{font-size:112px;line-height:1.1;text-shadow:0 5px 0 #ff6a2b,0 10px 0 #b53409,0 16px 0 #140b26,0 24px 30px #0009;white-space:nowrap}
p.big{line-height:1.12;letter-spacing:-.02em}
p.big i{display:inline-block;font-style:normal}
.frame{position:absolute;inset:0}
.frame h2{position:absolute;left:0;right:0;font-weight:400}`;
const letters = (t) =>
  [...t]
    .map((c, i) =>
      c === ' '
        ? '&nbsp;'
        : `<i style="color:${COLORS[i % 5]};transform:translateY(${[0, 5, -4, 3, -3][i % 5]}%) rotate(${[-6, 4, -3, 5, -4][i % 5]}deg)">${c}</i>`
    )
    .join('');

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const show = async (html) => {
  await page.setContent(`<!DOCTYPE html><meta charset="utf-8"><style>${css}</style>${html}`);
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
};
for (const [name, [a, big, b]] of Object.entries(CARDS)) {
  const size = Math.min(400, 2350 / big.length);
  await show(
    `<div class="card"><div class="words"><p>${a}</p><p class="big" style="font-size:${size}px">${letters(big)}</p>${b ? `<p>${b}</p>` : ''}</div></div>`
  );
  fs.mkdirSync(`${OUT}/card-${name}`, { recursive: true });
  for (let i = 0; i < SLAM; i++) {
    const u = i / (SLAM - 1) - 1;
    const k = 1 + 2.7 * u ** 3 + 1.7 * u ** 2; // the game's own way of popping a monster in: a little past full size
    await page.evaluate(
      (k) => (document.querySelector('.words').style.transform = `rotate(-3deg) scale(${k})`),
      Math.max(0.35, k)
    );
    await page.screenshot({ path: `${OUT}/card-${name}/${String(i).padStart(4, '0')}.png` });
  }
}
// Two windows for the clips to play behind.
const hole = (b, more = '') => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" ${more}/>`;
for (const [name, [big, small]] of Object.entries(PAIR)) {
  await show(`<svg class="frame" width="1920" height="1080"><defs>
  <radialGradient id="g"><stop stop-color="#4b2f86"/><stop offset=".6" stop-color="#24163f"/><stop offset="1" stop-color="#140b26"/></radialGradient>
  <mask id="m"><rect width="1920" height="1080" fill="#fff"/>${hole(DESK)}${hole(PHONE)}</mask></defs>
  <rect width="1920" height="1080" fill="url(#g)" mask="url(#m)"/>
  ${hole(DESK, 'fill="none" stroke="#ff6a2b" stroke-width="10"')}${hole(PHONE, 'fill="none" stroke="#2fb7ff" stroke-width="10"')}</svg>
  <div class="frame"><h2 style="left:${DESK.x}px;width:${DESK.w}px;top:62px"><p style="font-size:92px">${big}</p>
  <p style="font-size:42px;color:#fff4dc;text-shadow:0 4px 0 #140b26;margin-top:14px">${small}</p></h2></div>`);
  await page.screenshot({ path: `${OUT}/frame-${name}.png`, omitBackground: true });
}
// The cover: one picture of the shot "cover" and the logo. The bottom right corner stays free: video sites put the length
// of the video there.
const COVER = `${OUT}/cover/00042.jpg`;
if (fs.existsSync(COVER)) {
  await show(`<style>.cover{position:absolute;inset:0;background:linear-gradient(#140b2600 52%,#140b26d9),url(data:image/jpeg;base64,${fs.readFileSync(COVER).toString('base64')})}
    .cover .words{position:absolute;left:0;right:0;bottom:38px}
    .cover p{text-shadow:0 7px 0 #ff6a2b,0 14px 0 #b53409,0 24px 0 #140b26,0 0 40px #140b26,0 0 40px #140b26}</style>
    <div class="cover"><div class="words"><p style="font-size:190px;line-height:.9">MONSTER</p>
    <p class="big" style="font-size:262px;line-height:.92">${letters('MIX-UP')}</p></div></div>`);
  await page.screenshot({ path: `${OUT}/cover.jpg`, quality: 92 });
  console.log('wrote out/cover.jpg');
}
await browser.close();
console.log(`cards: ${Object.keys(CARDS).join(' ')} (${mixes.toLocaleString('en')} mixes)`);
