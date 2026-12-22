// node test/film.mjs '<json {recipe, script, time, every...}>' out.jpg [cols]
import { open, save } from './booth.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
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
const arg = process.argv[2];
const list = [].concat(JSON.parse(fs.existsSync(arg) ? fs.readFileSync(arg, 'utf8') : arg));
const out = process.argv[3] ?? 'shots/film.jpg';
const cols = Number(process.argv[4] ?? 8);
const { page, browser } = await open('src/film.js');
await page.waitForFunction('window.ready');
const files = [];
fs.mkdirSync('shots/tmp', { recursive: true });
let n = 0;
for (const o of list) {
  o.recipe = { ...base, ...o.recipe };
  for (const u of await page.evaluate((a) => window.film(a), o)) {
    const f = `shots/tmp/f${n++}.jpg`;
    save(f, u);
    files.push(f);
  }
  while (files.length % cols) files.push('-');
}
await browser.close();
execFileSync(
  'python3',
  [
    '-c',
    `
import sys
from PIL import Image
fs=sys.argv[3:];n=int(sys.argv[2]);im=[Image.open(f) if f!='-' else None for f in fs];w,h=next(i for i in im if i).size;r=(len(im)+n-1)//n;S=Image.new('RGB',(w*n,h*r),(30,30,30))
for i,m in enumerate(im):
    if m: S.paste(m,((i%n)*w,(i//n)*h))
S.save(sys.argv[1],quality=86);print(S.size,len(im))`,
    out,
    String(cols),
    ...files,
  ],
  { stdio: 'inherit' }
);
