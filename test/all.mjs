// npm test: runs every automatic check and says plainly whether the game is all right.
import { spawnSync } from 'node:child_process';
const jobs = [
  ['every body and head can be sculpted', ['test/gen.mjs']],
  ['feet stay planted and nothing jumps', ['test/motion.mjs']],
  ['random monsters can finish a fight', ['test/spar.mjs', '6']],
  ['every sound exists and starts on time', ['test/sounds.mjs']],
  ['no phone mixes files of two releases', ['test/fresh.mjs']],
  ['every choice in the builder works', ['test/builder.mjs']],
  ['a monster can be sent in a link', ['test/gift.mjs']],
  ['a copied link works from the home screen', ['test/paste.mjs']],
  ['picture quality adapts to the device', ['test/quality.mjs']],
  ['the title does not flicker', ['test/flicker.mjs']],
  ['the lights of the city do not flicker', ['test/windows.mjs']],
  ['a whole match works on a phone', ['test/after.mjs', 'phone']],
  ['two players can share a screen', ['test/two.mjs']],
  ['two devices see the same fight', ['test/twin.mjs']],
  ['two devices can play together', ['test/apart.mjs', 'fight']],
  ['a friend can leave, vanish or come by link', ['test/apart.mjs', 'leave']],
];
let bad = 0;
for (const [what, args] of jobs) {
  const r = spawnSync('node', args, { encoding: 'utf8' });
  const text = r.stdout + r.stderr;
  const ok = r.status === 0 && !/NaN|\[error\]|PROBLEM|MISSING|!!|OFF SCREEN/.test(text);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) console.log(text.split('\n').slice(-14).join('\n'));
}
console.log(bad ? `\n${bad} thing(s) to fix` : '\nAll good.');
process.exit(bad ? 1 : 0);
