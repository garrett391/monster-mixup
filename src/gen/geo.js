// Shapes that sit on the skin: horns, claws, teeth, spikes, plates, fur, feathers, wing skin.
// Everything is one builder that grows in place, so a monster ends up as a handful of draw calls.
import { add, sub, mul, dot, norm, cross, len, mix, clamp, curve } from './vec.js';

export class Geo {
  constructor(kind = 0) {
    this.kind = kind;
    this.pos = [];
    this.nor = [];
    this.idx = [];
    this.si = [];
    this.sw = [];
    this.col = [];
    this.info = [];
  }

  get n() {
    return this.pos.length / 3;
  }

  // c: [shade root..tip, tint, glow, 0]; info: [sway, u, v, seed]
  vert(p, n, w, c = [0, 0, 0, 0], info = [0, 0, 0, 0]) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.si.push(...w.b);
    this.sw.push(...w.w);
    this.col.push(c[0], c[1], c[2], this.eye ? c[3] : this.kind);
    this.info.push(...info);
    return this.n - 1;
  }

  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  // A tube along a path that swells and tapers. radius(u) and flat(u) give its half-widths.
  //   up: which way its broad side faces; wide, thin: squash; w: bone shares (one, or a function of u);
  //   ridges: rings of growth, like a real horn; spiral: the ridges wind round it instead; tint, glow, sway pass through to the material.
  sweep(path, radius, o = {}) {
    const S = o.segs ?? 7,
      R = o.sides ?? 7;
    const P = [];
    for (let i = 0; i <= S; i++) P.push(o.raw ? path[i] : curve(path, i / S));
    let T = norm(sub(P[1], P[0]));
    let U = o.up ?? [0, 1, 0];
    U = sub(U, mul(T, dot(U, T)));
    if (len(U) < 1e-3) {
      U = Math.abs(T[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
      U = sub(U, mul(T, dot(U, T)));
    }
    U = norm(U);
    const base = this.n;
    const wide = o.wide ?? 1,
      thin = o.thin ?? 1;
    const seed = o.seed ?? 0;
    const tint = o.tint ?? 0,
      glow = o.glow ?? 0;
    for (let i = 0; i <= S; i++) {
      const u = i / S;
      const t = norm(sub(P[Math.min(S, i + 1)], P[Math.max(0, i - 1)]));
      U = norm(sub(U, mul(t, dot(U, t))));
      const V = cross(t, U);
      let r = radius(u);
      const r2 = radius(Math.min(1, u + 0.02)),
        r1 = radius(Math.max(0, u - 0.02));
      const L = len(sub(P[S], P[0])) || 1;
      const slope = (r1 - r2) / (0.04 * L);
      if (o.ridges && !o.spiral) r *= 1 + o.ridges * Math.sin(u * (o.rings ?? 9) * 6.283) * (1 - u * 0.7);
      const w = typeof o.w === 'function' ? o.w(u, P[i]) : o.w;
      const sway = (o.sway ?? 0) * u * u;
      for (let j = 0; j < R; j++) {
        const a = (j / R) * 6.2832 + (o.turn ?? 0);
        const c = Math.cos(a),
          s = Math.sin(a);
        let q = r,
          n = add(add(mul(U, c / thin), mul(V, s / wide)), mul(t, clamp(slope, -2, 2)));
        if (o.spiral) {
          const f = u * o.rings * 6.2832 + a * o.spiral;
          q *= 1 + o.ridges * Math.sin(f);
          const g = o.ridges * Math.cos(f);
          n = sub(sub(n, mul(t, (g * r * o.rings * 6.2832) / L)), mul(sub(mul(V, c), mul(U, s)), g * o.spiral));
        }
        const off = add(mul(U, c * q * thin), mul(V, s * q * wide));
        n = norm(n);
        if (o.soft) n = norm(add(mul(n, 1 - o.softK), mul(o.soft, o.softK)));
        this.vert(add(P[i], off), n, w, [u, tint, glow, 0], [sway, u, j / R, seed]);
      }
    }
    for (let i = 0; i < S; i++)
      for (let j = 0; j < R; j++) {
        const a = base + i * R + j,
          b = base + i * R + ((j + 1) % R),
          c = a + R,
          d = b + R;
        this.tri(a, b, d);
        this.tri(a, d, c);
      }
    return P[S];
  }

  // A cone-like horn, claw or tooth. bend curls it.
  spike(p, dir, length, r, o = {}) {
    const d = norm(dir);
    const b = o.bend ?? [0, 0, 0];
    const m = add(p, add(mul(d, length * 0.5), mul(b, length * 0.32))),
      e = add(p, add(mul(d, length), mul(b, length)));
    const root = sub(p, mul(d, r * (o.sink ?? 0.5)));
    const pw = o.pow ?? 0.85;
    return this.sweep([root, m, e], (u) => r * Math.pow(Math.max(0, 1 - u), pw) + 0.0008, {
      segs: o.segs ?? 6,
      sides: o.sides ?? 7,
      ...o,
    });
  }

  // Leaf shape: thin across, broad along. For plates, fins, tufts and feathers.
  leaf(path, width, o = {}) {
    const at = o.peak ?? 0.4,
      tip = o.tip ?? 0.02;
    const shape = (u) =>
      u < at
        ? (o.root ?? 0.45) + (1 - (o.root ?? 0.45)) * Math.sin((u / at) * 1.5708)
        : Math.cos(((u - at) / (1 - at)) * 1.5708) * (1 - tip) + tip;
    return this.sweep(path, (u) => width * shape(u), { segs: 5, sides: 6, thin: o.thick ?? 0.22, wide: 1, ...o });
  }

  // A plain ball (eyeballs). dir is where it looks; the shader paints the iris from col.xyz.
  orb(c, r, dir, w, o = {}) {
    const A = 14,
      C = 10;
    const base = this.n;
    const f = norm(dir);
    const up = norm(sub(o.up ?? [0, 1, 0], mul(f, dot(o.up ?? [0, 1, 0], f))));
    const sd = cross(up, f);
    for (let i = 0; i <= C; i++)
      for (let j = 0; j <= A; j++) {
        const th = (i / C) * Math.PI,
          ph = (j / A) * 6.2832;
        const l = [Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)];
        const n = add(add(mul(f, l[0]), mul(up, l[1])), mul(sd, l[2]));
        this.vert(add(c, mul(n, r)), n, w, [l[0], l[1], l[2], o.kind ?? 0], [o.side ?? 1, r, 0, 0]);
      }
    for (let i = 0; i < C; i++)
      for (let j = 0; j < A; j++) {
        const a = base + i * (A + 1) + j;
        this.tri(a, a + 1, a + A + 2);
        this.tri(a, a + A + 2, a + A + 1);
      }
  }

  // Skin stretched over a grid of points (wing membranes). rows[i][j] = { p, w }.
  sheet(rows, o = {}) {
    const base = this.n;
    const m = rows.length,
      k = rows[0].length;
    for (let i = 0; i < m; i++)
      for (let j = 0; j < k; j++) {
        const a = rows[Math.min(m - 1, i + 1)][j].p,
          b = rows[Math.max(0, i - 1)][j].p,
          c = rows[i][Math.min(k - 1, j + 1)].p,
          d = rows[i][Math.max(0, j - 1)].p;
        let n = cross(sub(a, b), sub(c, d));
        n = len(n) < 1e-9 ? [0, 0, 1] : norm(n);
        const q = rows[i][j];
        this.vert(
          q.p,
          n,
          q.w,
          [q.u ?? i / (m - 1), o.tint ?? 0, o.glow ?? 0, 0],
          [q.sway ?? 0, i / (m - 1), j / (k - 1), o.seed ?? 0]
        );
      }
    for (let i = 0; i < m - 1; i++)
      for (let j = 0; j < k - 1; j++) {
        const a = base + i * k + j;
        this.tri(a, a + k, a + k + 1);
        this.tri(a, a + k + 1, a + 1);
      }
  }

  // Fold another builder's shapes into this one.
  merge(g) {
    const n = this.n;
    for (const k of ['pos', 'nor', 'si', 'sw', 'col', 'info']) for (const v of g[k]) this[k].push(v);
    for (const i of g.idx) this.idx.push(i + n);
    return this;
  }

  done() {
    return {
      pos: new Float32Array(this.pos),
      nor: new Float32Array(this.nor),
      idx: new Uint32Array(this.idx),
      si: new Uint8Array(this.si),
      sw: new Float32Array(this.sw),
      col: new Float32Array(this.col),
      info: new Float32Array(this.info),
    };
  }
}

export const rigid = (b) => ({ b: [b, 0, 0, 0], w: [1, 0, 0, 0] });
export { mix };
