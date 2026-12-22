// Shared by the picture tests: bundle an entry, open it in headless Chrome, hand back the page.
import { chromium } from 'playwright-core';
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
export async function open(
  entry,
  { w = 900, h = 700, html = '<!doctype html><body style="margin:0;background:#222"></body>', touch = false, scale = 1 } = {}
) {
  const out = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    loader: { '.html': 'text' },
    define: { DEV: 'true' },
    logLevel: 'error',
  });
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
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch });
  const p = await c.newPage();
  const log = [];
  p.on('console', (m) => {
    const t = m.text();
    if (/GPU stall/.test(t)) return;
    if (m.type() === 'error' || /THREE|WebGL|shader/i.test(t)) {
      log.push(t);
      console.log('[page]', t.slice(0, 1500));
    }
  });
  p.on('pageerror', (e) => {
    log.push(String(e));
    console.log('[error]', String(e.stack || e).slice(0, 1500));
  });
  await p.setContent(html);
  await p.addScriptTag({ content: out.outputFiles[0].text });
  return { page: p, browser: b, log };
}
export const save = (name, url) => {
  fs.mkdirSync(path.dirname(name), { recursive: true });
  fs.writeFileSync(name, Buffer.from(url.split(',')[1], 'base64'));
};
