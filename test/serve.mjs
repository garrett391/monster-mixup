// Opens the finished game (dist/) in headless Chrome the way a phone or a laptop would.
import http from 'node:http';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { build } from '../build.mjs';

const TYPE = {
  html: 'text/html',
  js: 'text/javascript',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  png: 'image/png',
  jpg: 'image/jpeg',
  webmanifest: 'application/manifest+json',
};
// setup: something to run in every page before the game starts. The answer's `another` opens a second device.
export async function play({ w = 390, h = 720, touch = true, scale = 1, fresh = true, setup } = {}) {
  if (fresh) await build();
  const server = http.createServer((q, a) => {
    const f = `dist/${q.url === '/' ? 'index.html' : q.url.slice(1).split('?')[0]}`;
    if (!fs.existsSync(f)) {
      a.writeHead(404);
      a.end();
      return;
    }
    a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] ?? 'application/octet-stream' });
    a.end(fs.readFileSync(f));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--no-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
    ],
  });
  const log = [];
  const open = async (o = {}) => {
    const S = { w, h, touch, hash: '', ...o };
    const c = await b.newContext({
      viewport: { width: S.w, height: S.h },
      deviceScaleFactor: scale,
      hasTouch: S.touch,
      isMobile: S.touch,
    });
    if (setup) await c.addInitScript(...setup);
    const page = await c.newPage();
    page.setDefaultTimeout(120000);
    page.on('console', (m) => {
      if (/GPU stall|AudioContext|parallel_shader|404/.test(m.text())) return;
      if (m.type() === 'error' || m.type() === 'warning') {
        log.push(m.text());
        console.log('[page]', m.text().slice(0, 600));
      }
    });
    page.on('pageerror', (e) => {
      log.push(String(e));
      console.log('[error]', String(e.stack || e).slice(0, 900));
    });
    page.on('response', (r) => r.status() >= 400 && console.log('[404]', r.url()));
    page.on('requestfailed', (r) => console.log('[missing]', r.url().slice(0, 120)));
    await page.goto(url + S.hash);
    return { page, context: c };
  };
  const { page, context } = await open();
  return { page, log, context, another: open, close: async () => (await b.close(), server.close()) };
}
