// node tools/icons.mjs: photographs the parts into assets/parts.webp and writes where each one sits.
// node tools/icons.mjs skin:lava: photographs just that one into shots/part.webp, to try it out.
import { open, save } from '../test/booth.mjs';
import fs from 'node:fs';
const { page, browser, log } = await open('src/icons.js');
await page.waitForFunction('window.ready');
page.setDefaultTimeout(0);
const only = process.argv[2];
const o = await page.evaluate((q) => window.make(q), only);
await browser.close();
if (only) {
  save('shots/part.webp', o.url);
  process.exit(0);
}
save('assets/parts.webp', o.url);
fs.mkdirSync('src/ui', { recursive: true });
fs.writeFileSync('src/ui/parts.json', JSON.stringify({ cols: o.cols, rows: o.rows, at: o.at }));
console.log(
  Object.keys(o.at).length,
  'pictures',
  Math.round(fs.statSync('assets/parts.webp').size / 1024),
  'KB',
  log.length ? log : ''
);
