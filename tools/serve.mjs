// npm start: builds the game and serves it at http://localhost:8080 (and to phones on the same wifi).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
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
await build();
const port = Number(process.env.PORT ?? 8080);
http
  .createServer((q, a) => {
    const name = q.url === '/' ? 'index.html' : q.url.slice(1).split('?')[0];
    if (!/^[\w.-]+$/.test(name) || !fs.existsSync(`dist/${name}`)) {
      a.writeHead(404);
      a.end();
      return;
    }
    a.writeHead(200, { 'content-type': TYPE[name.split('.').pop()] ?? 'application/octet-stream' });
    fs.createReadStream(`dist/${name}`).pipe(a);
  })
  .listen(port, () => {
    console.log(`On this computer: http://localhost:${port}`);
    for (const list of Object.values(os.networkInterfaces()))
      for (const n of list)
        if (n.family === 'IPv4' && !n.internal) console.log(`On a phone or tablet: http://${n.address}:${port}`);
  });
