// Skin surfaces painted at start-up: reptile scales, fur, stone, wet hide. Each holds a normal (r, g), height (b) and a per-scale shade (a).
import * as THREE from 'three';

function noise(seed) {
  const P = new Float32Array(65536);
  let a = seed;
  for (let i = 0; i < 65536; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) | 0;
    P[i] = (a >>> 8) / 16777216;
  }
  // value noise that repeats every `per` units
  return (x, y, per) => {
    const xi = Math.floor(x),
      yi = Math.floor(y);
    const f = x - xi,
      g = y - yi;
    const u = f * f * (3 - 2 * f),
      v = g * g * (3 - 2 * g);
    const m = (n) => ((n % per) + per) % per;
    const h = (i, j) => P[(m(i) * 251 + m(j) * 977 + per * 13) & 65535];
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
}
const N = noise(7);
const fbm = (x, y, per, oct = 4) => {
  let s = 0,
    a = 0.5,
    t = 0;
  for (let o = 0; o < oct; o++) {
    s += a * N(x, y, per);
    t += a;
    a *= 0.5;
    x *= 2;
    y *= 2;
    per *= 2;
  }
  return s / t;
};

// Nearest and second-nearest points of a jittered grid that wraps.
function cells(n, jitter, seed, stagger = false) {
  const R = noise(seed);
  const px = [],
    py = [],
    id = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      px.push(i + 0.5 + (stagger && j % 2 ? 0.5 : 0) + (R(i * 3.7 + 1, j * 5.3 + 2, 997) - 0.5) * jitter);
      py.push(j + 0.5 + (R(i * 4.1 + 7, j * 2.9 + 9, 991) - 0.5) * jitter);
      id.push(R(i * 7.3 + 3, j * 6.1 + 5, 983));
    }
  return (u, v) => {
    const x = u * n,
      y = v * n;
    const ci = Math.floor(x),
      cj = Math.floor(y);
    let a = 9,
      b = 9,
      k = 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = stagger ? -2 : -1; di <= 1; di++) {
        const i = (ci + di + n) % n,
          j = (cj + dj + n) % n;
        const q = j * n + i;
        const dx = px[q] + (ci + di - i) - x,
          dy = py[q] + (cj + dj - j) - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < a) {
          b = a;
          a = d;
          k = q;
        } else if (d < b) b = d;
      }
    return [a, b, id[k]];
  };
}
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function bake(size, strength, f) {
  const H = new Float32Array(size * size),
    A = new Float32Array(size * size);
  for (let j = 0, n = 0; j < size; j++)
    for (let i = 0; i < size; i++, n++) {
      const q = f(i / size, j / size);
      H[n] = q[0];
      A[n] = q[1];
    }
  const D = new Uint8Array(size * size * 4);
  const w = (n) => (n + size) % size;
  for (let j = 0, n = 0; j < size; j++)
    for (let i = 0; i < size; i++, n++) {
      const dx = (H[j * size + w(i + 1)] - H[j * size + w(i - 1)]) * strength,
        dy = (H[w(j + 1) * size + i] - H[w(j - 1) * size + i]) * strength;
      const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      D[n * 4] = (-dx * l * 0.5 + 0.5) * 255;
      D[n * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255;
      D[n * 4 + 2] = Math.min(255, Math.max(0, H[n] * 255));
      D[n * 4 + 3] = Math.min(255, Math.max(0, A[n] * 255));
    }
  const t = new THREE.DataTexture(D, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const make = {
  scales: () => {
    const big = cells(20, 0.62, 11, true),
      small = cells(46, 0.6, 12, true);
    return bake(512, 5, (u, v) => {
      const m = step(0.42, 0.62, fbm(u * 4, v * 4, 4, 3));
      const [a, b, id] = big(u, v),
        [c, d, id2] = small(u, v);
      const h1 = step(0.02, 0.3, b - a) * (0.72 + 0.28 * Math.max(0, 1 - a * 1.3)),
        h2 = step(0.02, 0.32, d - c) * 0.8;
      return [(h1 * (1 - m) + h2 * m) * 0.92 + fbm(u * 32, v * 32, 32, 2) * 0.08, id * (1 - m) + id2 * m];
    });
  },
  // short overlapping hairs: many fine strands, each broken along its length
  fur: () =>
    bake(512, 2.6, (u, v) => {
      const w = (fbm(u * 5, v * 3, 5, 3) - 0.5) * 0.05;
      const x = u + w;
      const row = (f, l, o) => {
        const c = Math.floor((((x % 1) + 1) % 1) * f);
        const s = v * l + N(c * 3.1 + o, 7.7, 997) * l;
        return N(x * f + o, s, f) * (0.55 + 0.45 * Math.abs((((s % 1) + 1) % 1) - 0.5) * 2);
      };
      const a = row(128, 14, 0),
        b = row(200, 22, 50),
        c = fbm(u * 9, v * 6, 9, 3);
      return [a * 0.4 + b * 0.3 + c * 0.3, c];
    }),
  stone: () => {
    const A = cells(7, 0.95, 21),
      B = cells(17, 0.9, 22);
    return bake(512, 7, (u, v) => {
      const q = fbm(u * 6, v * 6, 6, 3) * 0.05;
      const [a, b, id] = A((u + q + 1) % 1, (v + q + 1) % 1),
        [c, d] = B((u - q + 1) % 1, (v + q + 1) % 1);
      const e = step(0.0, 0.16, b - a),
        f = step(0.0, 0.2, d - c);
      return [e * (0.62 + 0.18 * f + 0.2 * fbm(u * 12, v * 12, 12, 4)), id * 0.7 + 0.3 * fbm(u * 24, v * 24, 24, 2)];
    });
  },
  hide: () => {
    const A = cells(34, 0.9, 31);
    return bake(512, 2.2, (u, v) => {
      const [a, b, id] = A(u, v);
      return [0.55 + 0.25 * fbm(u * 9, v * 9, 9, 4) + 0.2 * step(0, 0.5, b - a), id * 0.5 + fbm(u * 5, v * 5, 5, 3) * 0.5];
    });
  },
};
const made = {};
export const skinTexture = (k) => (made[k] ??= make[k]());
export { N as valueNoise, fbm };
