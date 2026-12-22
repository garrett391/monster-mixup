// Shared settings for the trailer scripts. Everything they write goes in out/.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '../..');
export const OUT = path.resolve(here, 'out');
export const FPS = 60;
export const SR = 48000;
// a Chromium browser; Edge on Windows by default
const BROWSER = process.env.TRAILER_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

fs.mkdirSync(OUT, { recursive: true });

// The finished game (npm run build), served from this computer only.
const TYPE = {
  html: 'text/html',
  js: 'text/javascript',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  png: 'image/png',
  jpg: 'image/jpeg',
  webmanifest: 'application/manifest+json',
};
export async function serve() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(`${dist}/index.html`)) throw new Error('build the game first: npm run build');
  const server = http.createServer((q, a) => {
    const f = q.url.split('?')[0].slice(1) || 'index.html';
    if (!/^[\w.-]+$/.test(f) || !fs.existsSync(`${dist}/${f}`)) return a.writeHead(404).end();
    a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] ?? 'application/octet-stream' });
    a.end(fs.readFileSync(`${dist}/${f}`));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export const launch = () =>
  chromium.launch({
    executablePath: BROWSER,
    args: [
      '--hide-scrollbars',
      '--mute-audio',
      '--ignore-gpu-blocklist',
      '--use-angle=d3d11',
      '--disable-features=msSmartScreenProtection',
    ],
  });

// The announcer's lines: where each is in assets/sfx.mp3.
export const SOUNDS = JSON.parse(fs.readFileSync(`${ROOT}/src/core/sounds.json`, 'utf8'));
export const SPOKEN = Object.entries(SOUNDS.at)
  .filter(([name]) => name.startsWith('say_'))
  .map(([name, [at, len]]) => ({ name, at, len }));

export const readLog = (shot) => JSON.parse(fs.readFileSync(`${OUT}/${shot}/log.json`, 'utf8'));
