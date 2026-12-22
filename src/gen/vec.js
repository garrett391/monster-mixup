// Small vector helpers on plain arrays. No three.js here: this folder also runs inside a worker.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const flipZ = (a) => [a[0], a[1], -a[2]];

// Rotate v by Euler angles in degrees: about x, then y, then z.
export function rot(v, rx = 0, ry = 0, rz = 0) {
  let [x, y, z] = v;
  const D = Math.PI / 180;
  let c = Math.cos(rx * D),
    s = Math.sin(rx * D);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry * D);
  s = Math.sin(ry * D);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rz * D);
  s = Math.sin(rz * D);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

// A repeatable random stream.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Point on a Catmull-Rom curve through pts, u in 0..1.
export function curve(pts, u) {
  const n = pts.length - 1;
  const f = clamp(u, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const t = f - i;
  const p0 = pts[Math.max(0, i - 1)],
    p1 = pts[i],
    p2 = pts[i + 1],
    p3 = pts[Math.min(n, i + 2)];
  const o = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    o[k] =
      0.5 *
      (2 * p1[k] +
        (p2[k] - p0[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
        (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
  }
  return o;
}
