// Tiles a shot's pictures to check it at a glance: out/sheet-<shot>.jpg
// node tools/trailer/sheet.mjs <shot> [every=12 pictures] [columns=6] [from=0] [to]
import { execFileSync } from 'node:child_process';
import { OUT, readLog } from './common.mjs';

const [shot, every = 12, cols = 6, from = 0, to] = process.argv.slice(2);
const last = Number(to ?? readLog(shot).frames);
const rows = Math.ceil((last - from) / every / cols);
const pick = `select='between(n\\,${from}\\,${last - 1})*not(mod(n-${from}\\,${every}))'`;
const out = `${OUT}/sheet-${shot}.jpg`;
const label = `drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{n}':x=8:y=8:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.6`;
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-i',
    `${OUT}/${shot}/%05d.jpg`,
    '-vf',
    `${label},${pick},scale=480:-1,tile=${cols}x${rows}`,
    '-fps_mode',
    'vfr',
    '-frames:v',
    '1',
    out,
  ],
  { stdio: 'inherit' }
);
console.log(out);
