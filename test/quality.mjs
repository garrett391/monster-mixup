// The picture-quality governor: slow phones soften, fast ones stay sharp, battery-saver phones are left alone.
import { Quality } from '../src/core/quality.js';
const run = (name, frame, want) => {
  let k = 0.85;
  const q = new Quality((v) => (k = v), 0.85);
  for (let i = 0; i < 6000; i++) q.sample(frame(k) / 1000);
  const ok = want(k, q);
  console.log(ok ? 'ok' : '!!', name.padEnd(34), 'settles at', k.toFixed(2), q.capped ? '(speed limit noticed)' : '');
  return ok;
};
const all = [
  run(
    'fast phone, 60 a second',
    () => 16.7,
    (k) => k > 0.95
  ),
  run(
    '120 a second',
    () => 8.3,
    (k) => k > 0.95
  ),
  run(
    'slow phone, cost follows sharpness',
    (k) => 6 + 26 * k * k,
    (k) => k >= 0.5 && k < 0.85
  ),
  run(
    'battery saver, 30 a second',
    () => 33.3,
    (k, q) => k === 0.85 && q.capped
  ),
  run(
    'very slow',
    () => 60,
    (k) => k === 0.5
  ),
];
process.exit(all.every(Boolean) ? 0 : 1);
