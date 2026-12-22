// Cuts the trailer together: the shots with their own sound, the word cards, and the game's fight music under all of it.
// node tools/trailer/compose.mjs    ->  out/trailer.mp4 (1080p, 60 pictures a second) and out/trailer-mobile.mp4 (720p)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { FPS, OUT, ROOT, SR, readLog } from './common.mjs';
import { CUTS, DESK, LENGTH, PHONE } from './edit.mjs';

const ffmpeg = (...args) =>
  new Promise((ok, no) => {
    const p = spawn('ffmpeg', ['-y', '-hide_banner', '-nostats', ...args.map(String)], { cwd: OUT });
    let told = '';
    p.stderr.on('data', (d) => (told += d));
    p.on('close', (code) => (code ? no(new Error(told.slice(-1500))) : ok(told)));
  });
fs.mkdirSync(`${OUT}/cut`, { recursive: true });

// ---- each cut by itself: a picture file and a sound file of exactly the same length ----
// pictures (JPEG) to plain RGB, and everything from there to the colors of HD video
const rgb = (w, h) => `scale=${w}:${h}:flags=lanczos:in_range=pc:in_color_matrix=bt601,format=rgb24,setsar=1`;
const hd = 'scale=1920:1080:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1';
const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const quick = [...tags, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', 8];

async function cut(i) {
  const [at, what, first = 0] = CUTS[i];
  const a = Math.round(at * FPS);
  const count = Math.round((CUTS[i + 1]?.[0] ?? LENGTH) * FPS) - a;
  const secs = count / FPS;
  const shot = (dir) => {
    const { frames } = readLog(dir);
    if (first + count > frames) throw new Error(`${dir} has ${frames} pictures, the cut wants ${first + count}`);
    return ['-framerate', FPS, '-start_number', first, '-i', `${dir}/%05d.jpg`];
  };
  const picture = (inputs, filter) =>
    ffmpeg(
      ...inputs,
      '-filter_complex',
      `${filter},${hd}[v]`,
      '-map',
      '[v]',
      '-frames:v',
      count,
      '-r',
      FPS,
      ...quick,
      `cut/${i}.mp4`
    );
  const samples = Math.round((count * SR) / FPS);
  const sound = (dir) =>
    ffmpeg(
      ...(dir ? ['-ss', first / FPS, '-i', `${dir}/sound.wav`] : ['-f', 'lavfi', '-i', `anullsrc=r=${SR}:cl=stereo`]),
      '-af',
      `afade=t=in:d=0.01,afade=t=out:st=${secs - 0.05}:d=0.05,apad,atrim=end_sample=${samples}`,
      `cut/${i}.wav`
    );
  if (what.startsWith('card-')) {
    await picture(['-framerate', FPS, '-i', `${what}/%04d.png`], '[0]tpad=stop=-1:stop_mode=clone,format=rgb24');
    await sound();
  } else if (what === 'devices') {
    await picture(
      [...shot('desk'), ...shot('phone'), '-loop', 1, '-framerate', FPS, '-i', 'frame.png'],
      `[0]${rgb(DESK.w, DESK.h)},pad=1920:1080:${DESK.x}:${DESK.y}[d];[1]${rgb(PHONE.w, PHONE.h)}[p];` +
        `[d][p]overlay=${PHONE.x}:${PHONE.y}:format=rgb[q];[q][2]overlay=0:0:format=rgb`
    );
    await sound('desk');
  } else {
    const fade = i === CUTS.length - 1 ? `,fade=t=out:st=${secs - 0.5}:d=0.5` : '';
    await picture(shot(what), `[0]${rgb(1920, 1080)}${fade}`);
    await sound(what);
  }
  console.log(`${at.toFixed(2).padStart(6)} s  ${what.padEnd(11)} ${secs.toFixed(2)} s`);
}
const todo = CUTS.map((_, i) => i);
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (todo.length) await cut(todo.shift());
  })
);
for (const k of ['mp4', 'wav']) fs.writeFileSync(`${OUT}/cut/${k}.txt`, CUTS.map((_, i) => `file '${i}.${k}'`).join('\n'));

// ---- sound: the music steps back a little when a monster roars ----
await ffmpeg(
  ...['-f', 'concat', '-i', 'cut/wav.txt', '-i', `${ROOT}/assets/fight.mp3`, '-filter_complex'],
  `[0]asplit[fx][key];[1]aresample=${SR},volume=0.62[m];` +
    '[m][key]sidechaincompress=threshold=0.12:ratio=3:attack=15:release=260[mu];' +
    `[mu][fx]amix=inputs=2:normalize=0,afade=t=out:st=${LENGTH - 0.9}:d=0.9[a]`,
  ...['-map', '[a]', '-t', LENGTH, '-c:a', 'pcm_f32le', 'mix.wav']
);
// as loud as videos usually are (-14 LUFS), by one fixed amount, so the quiet opening stays quiet
const loud = Number(
  (await ffmpeg('-i', 'mix.wav', '-af', 'ebur128', '-f', 'null', '-')).match(/I:\s+(-?[\d.]+) LUFS\s+Threshold/)[1]
);
console.log(`sound ${loud} LUFS, ${(-14 - loud).toFixed(1)} dB`);

const x264 = [...tags, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
await ffmpeg(
  ...['-f', 'concat', '-i', 'cut/mp4.txt', '-i', 'mix.wav', '-map', '0:v', '-map', '1:a', '-r', FPS, ...x264],
  ...['-preset', 'medium', '-crf', 20, '-maxrate', '24M', '-bufsize', '48M'],
  ...['-af', `volume=${-14 - loud}dB,alimiter=limit=0.8:level=0:attack=2:release=60`],
  ...['-c:a', 'aac', '-b:a', '256k', '-ar', SR, '-t', LENGTH, 'trailer.mp4']
);
await ffmpeg(
  ...['-i', 'trailer.mp4', '-vf', 'scale=1280:720:flags=lanczos,fps=30', ...x264, '-preset', 'slow', '-crf', 27],
  ...['-c:a', 'aac', '-b:a', '160k', 'trailer-mobile.mp4']
);
console.log('wrote out/trailer.mp4 and out/trailer-mobile.mp4');
