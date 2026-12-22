// node build.mjs [--dev]: packs everything into dist/ (one page, one script, one picture sheet, three sound files).
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const dev = process.argv.includes('--dev');
// `import code from 'worker:./x.js'` gives the finished helper script as text, so it can start from inside the page.
export const worker = {
  name: 'worker',
  setup(b) {
    b.onResolve({ filter: /^worker:/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.slice(7)), namespace: 'worker' }));
    b.onLoad({ filter: /.*/, namespace: 'worker' }, async (a) => {
      const r = await esbuild.build({
        entryPoints: [a.path],
        bundle: true,
        write: false,
        format: 'iife',
        minify: !dev,
        target: 'es2021',
      });
      return { contents: r.outputFiles[0].text, loader: 'text' };
    });
  },
};

// Phones keep files they have seen. So every address ends in a stamp made from the file's contents: a changed file gets
// a new address and is fetched again, and pictures, sounds and script always belong to the same release.
const ASSETS = ['parts.webp', 'sfx.mp3', 'fight.mp3', 'menu.mp3'];
export const stamp = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);

export async function build() {
  const stamps = Object.fromEntries(ASSETS.map((f) => [f, stamp(fs.readFileSync(`assets/${f}`))]));
  fs.rmSync('dist', { recursive: true, force: true });
  fs.mkdirSync('dist');
  await esbuild.build({
    entryPoints: ['src/main.js'],
    bundle: true,
    outfile: 'dist/game.js',
    format: 'iife',
    minify: !dev,
    sourcemap: false,
    target: ['es2021', 'safari15.4'],
    plugins: [worker],
    define: { STAMPS: JSON.stringify(stamps) },
    legalComments: 'none',
    logLevel: 'warning',
  });
  // the two typefaces travel inside the page, so it needs nothing from anywhere else
  const face = (family, weight, file) =>
    `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${file}`).toString('base64')}) format('woff2')}`;
  const fonts = [
    face('Bungee', 400, 'bungee/files/bungee-latin-400-normal.woff2'),
    face('Baloo 2', 600, 'baloo-2/files/baloo-2-latin-600-normal.woff2'),
    face('Baloo 2', 800, 'baloo-2/files/baloo-2-latin-800-normal.woff2'),
  ].join('');
  const css = await esbuild.transform(fs.readFileSync('src/ui/style.css', 'utf8'), {
    loader: 'css',
    minify: !dev,
    target: ['safari15.4'],
  });
  fs.writeFileSync(
    'dist/index.html',
    fs
      .readFileSync('src/index.html', 'utf8')
      .replace('/*STYLE*/', () => fonts + css.code.trim().replaceAll('parts.webp', `parts.webp?v=${stamps['parts.webp']}`))
      .replace('"game.js"', `"game.js?v=${stamp(fs.readFileSync('dist/game.js'))}"`)
  );
  for (const f of ASSETS) fs.copyFileSync(`assets/${f}`, `dist/${f}`);
  return fs.readdirSync('dist').map((f) => `${f} ${Math.round(fs.statSync(`dist/${f}`).size / 1024)} KB`);
}
if (process.argv[1].endsWith('build.mjs')) console.log((await build()).join('\n'));
