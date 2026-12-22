// Contact sheets of monsters. node test/look.mjs '<json list of shots>' out.jpg [cols]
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
};
const shots = JSON.parse(process.argv[2]);
const out = process.argv[3] ?? 'shots/look.jpg';
const cols = Number(process.argv[4] ?? 3);
const { page, browser } = await open('src/viewer.js');
await page.waitForFunction('window.ready');
const files = [];
fs.mkdirSync('shots/tmp', { recursive: true });
let prev = base;
for (const [i, s] of shots.entries()) {
  const { recipe, ...o } = s;
  if (recipe) prev = { ...base, ...recipe };
  const u = await page.evaluate((a) => window.shoot(a), { recipe: prev, ...o });
  const f = `shots/tmp/l${i}.jpg`;
  save(f, u);
  files.push(f);
}
await browser.close();
execFileSync(
  'python3',
  [
    '-c',
    `
import sys
from PIL import Image
fs=sys.argv[3:];n=int(sys.argv[2]);im=[Image.open(f) for f in fs];w,h=im[0].size;r=(len(im)+n-1)//n;S=Image.new('RGB',(w*n,h*r),(30,30,30))
for i,m in enumerate(im): S.paste(m,((i%n)*w,(i//n)*h))
S.save(sys.argv[1],quality=88);print(S.size)`,
    out,
    String(cols),
    ...files,
  ],
  { stdio: 'inherit' }
);
