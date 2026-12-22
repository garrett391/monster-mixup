// Flesh as blended volumes, turned into a smooth mesh.
// A body is a list of limbs (tapered, bulging capsules) and balls (ellipsoids) that melt into each other.
// The mesher walks only the blocks the surface passes through, so a whole monster takes a fraction of a second.
import { add, sub, mul, dot, norm, cross, clamp, smooth, len } from './vec.js';

const LIMB = 0,
  BALL = 1,
  SLAB = 2;
let B = 8; // cells along the side of a block: big cells want small blocks
export const blocks = (n) => {
  B = n;
};

function basis(dir, up) {
  const d = norm(dir);
  let u = up ? up.slice() : [0, 0, 1];
  u = sub(u, mul(d, dot(u, d)));
  if (len(u) < 1e-4) {
    u = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    u = sub(u, mul(d, dot(u, d)));
  }
  u = norm(u);
  return [d, u, cross(d, u)];
}

function blank() {
  return {
    t: 0,
    ax: 0,
    ay: 0,
    az: 0,
    bx: 0,
    by: 0,
    bz: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    il2: 0,
    ra: 0,
    rb: 0,
    bulge: 0,
    bpos: 0.5,
    lx: 0,
    ly: 0,
    lz: 0,
    ux: 0,
    uy: 0,
    uz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    su: 1,
    sv: 1,
    iu: 1,
    iv: 1,
    round: 1,
    k: 0.05,
    cut: 0,
    part: 0,
    prev: -1,
    bone: 0,
    next: -1,
    jr: 0.34,
    tau: 0.05,
    s0: -1,
    s1: -1,
    nx: 0,
    ny: 0,
    nz: 0,
    vent: 0,
    vw: 0.55,
    accent: 0,
    dark: 0,
    mouth: 0,
    stiff: 0,
    cx: 0,
    cy: 0,
    cz: 0,
    cr: 0,
    amp: 0,
    freq: 0,
    i: 0,
  };
}

// Options shared by limbs and balls:
//   k blend width; bone, prev, next bones it follows (prev/next take over near its ends); part mesh region;
//   su, sv squash across (su along `up`, sv across it); s0..s1 distance along the animal; vent the belly side;
//   accent, dark, mouth paint masks; tau how softly it hands over to its neighbours.
export class Flesh {
  constructor() {
    this.list = [];
    this.part = 0;
    this.defs = {};
  }

  put(o, p) {
    const q = blank();
    Object.assign(q, p);
    const d = { ...this.defs, ...o };
    q.part = d.part ?? this.part;
    q.k = d.k ?? 0.06;
    q.cut = d.cut ? 1 : 0;
    q.bone = d.bone ?? 0;
    q.prev = d.prev ?? -1;
    q.next = d.next ?? -1;
    q.jr = d.jr ?? 0.34;
    q.tau = d.tau ?? 0.05;
    q.s0 = d.s0 ?? -1;
    q.s1 = d.s1 ?? q.s0;
    if (d.vent) {
      const v = norm(d.vent);
      q.nx = v[0];
      q.ny = v[1];
      q.nz = v[2];
      q.vent = 1;
      q.vw = d.vw ?? 0.55;
    }
    q.accent = d.accent ?? 0;
    q.dark = d.dark ?? 0;
    q.mouth = d.mouth ?? 0;
    q.i = this.list.length;
    this.list.push(q);
    return q;
  }

  limb(a, b, ra, rb, o = {}) {
    const [d, u, v] = basis(sub(b, a), o.up);
    const L = len(sub(b, a));
    const su = o.su ?? 1,
      sv = o.sv ?? 1;
    const bulge = o.bulge ?? 0;
    const R = (Math.max(ra, rb) + Math.max(0, bulge)) * Math.max(1, su, sv);
    return this.put(o, {
      t: LIMB,
      ax: a[0],
      ay: a[1],
      az: a[2],
      bx: b[0],
      by: b[1],
      bz: b[2],
      dx: b[0] - a[0],
      dy: b[1] - a[1],
      dz: b[2] - a[2],
      il2: 1 / Math.max(1e-9, L * L),
      ra,
      rb,
      bulge,
      bpos: o.bpos ?? 0.5,
      lx: d[0],
      ly: d[1],
      lz: d[2],
      ux: u[0],
      uy: u[1],
      uz: u[2],
      vx: v[0],
      vy: v[1],
      vz: v[2],
      su,
      sv,
      iu: 1 / su,
      iv: 1 / sv,
      round: su === 1 && sv === 1 ? 1 : 0,
      cx: (a[0] + b[0]) / 2,
      cy: (a[1] + b[1]) / 2,
      cz: (a[2] + b[2]) / 2,
      cr: L / 2 + R,
    });
  }

  // r = [along dir, along up, across]. dir and up orient it.
  ball(c, r, o = {}) {
    const rr = Array.isArray(r) ? r : [r, r, r];
    const [d, u, v] = basis(o.dir ?? [1, 0, 0], o.up ?? [0, 1, 0]);
    return this.put(o, {
      t: BALL,
      ax: c[0],
      ay: c[1],
      az: c[2],
      lx: d[0],
      ly: d[1],
      lz: d[2],
      ux: u[0],
      uy: u[1],
      uz: u[2],
      vx: v[0],
      vy: v[1],
      vz: v[2],
      ra: rr[0],
      rb: rr[1],
      su: rr[2],
      round: rr[0] === rr[1] && rr[1] === rr[2] ? 1 : 0,
      cx: c[0],
      cy: c[1],
      cz: c[2],
      cr: Math.max(...rr),
    });
  }

  // Cuts away everything on the `up` side of a wavy sheet, inside a ball round `at`. Used to split mouths open.
  slab(o0, dir, up, o = {}) {
    const [d, u, v] = basis(dir, up);
    return this.put(
      { ...o, cut: true },
      {
        t: SLAB,
        ax: o0[0],
        ay: o0[1],
        az: o0[2],
        lx: d[0],
        ly: d[1],
        lz: d[2],
        ux: u[0],
        uy: u[1],
        uz: u[2],
        vx: v[0],
        vy: v[1],
        vz: v[2],
        amp: o.amp ?? 0,
        freq: o.freq ?? 0,
        bpos: o.phase ?? 0,
        ra: o.start ?? 0,
        rb: o.arch ?? 0,
        cx: o.at[0],
        cy: o.at[1],
        cz: o.at[2],
        cr: o.reach,
      }
    );
  }
}

function dist(q, x, y, z) {
  if (q.t === LIMB) {
    const px = x - q.ax,
      py = y - q.ay,
      pz = z - q.az;
    let t = (px * q.dx + py * q.dy + pz * q.dz) * q.il2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    let r = q.ra + (q.rb - q.ra) * t;
    if (q.bulge !== 0) {
      const m = q.bpos;
      const w = t < m ? t / m : (1 - t) / (1 - m);
      r += q.bulge * w * w * (3 - 2 * w);
    }
    const wx = px - q.dx * t,
      wy = py - q.dy * t,
      wz = pz - q.dz * t;
    if (q.round) return Math.sqrt(wx * wx + wy * wy + wz * wz) - r;
    const l = wx * q.lx + wy * q.ly + wz * q.lz,
      u = wx * q.ux + wy * q.uy + wz * q.uz,
      v = wx * q.vx + wy * q.vy + wz * q.vz;
    const uu = u * q.iu,
      vv = v * q.iv;
    const s = Math.sqrt(l * l + uu * uu + vv * vv);
    if (s < 1e-6) return -r * Math.min(q.su, q.sv);
    return ((s - r) * Math.sqrt(l * l + u * u + v * v)) / s;
  }
  if (q.t === BALL) {
    const px = x - q.ax,
      py = y - q.ay,
      pz = z - q.az;
    if (q.round) return Math.sqrt(px * px + py * py + pz * pz) - q.ra;
    const l = (px * q.lx + py * q.ly + pz * q.lz) / q.ra,
      u = (px * q.ux + py * q.uy + pz * q.uz) / q.rb,
      v = (px * q.vx + py * q.vy + pz * q.vz) / q.su;
    const k0 = Math.sqrt(l * l + u * u + v * v);
    if (k0 < 1e-5) return -Math.min(q.ra, q.rb, q.su);
    const a = l / q.ra,
      b = u / q.rb,
      c = v / q.su;
    return (k0 * (k0 - 1)) / Math.sqrt(a * a + b * b + c * c);
  }
  const px = x - q.ax,
    py = y - q.ay,
    pz = z - q.az;
  const l = px * q.lx + py * q.ly + pz * q.lz,
    u = px * q.ux + py * q.uy + pz * q.uz,
    v = px * q.vx + py * q.vy + pz * q.vz;
  const lip = q.amp * Math.sin(l * q.freq + q.bpos) + q.rb * v * v;
  const a = lip - u,
    b = q.ra - l;
  const h = 0.02 - Math.abs(a - b);
  let m = a > b ? a : b;
  if (h > 0) m += (h * h) / 0.08;
  const r = Math.sqrt((x - q.cx) ** 2 + (y - q.cy) ** 2 + (z - q.cz) ** 2) - q.cr;
  return r > m ? r : m;
}

// The blended field from a set of volumes.
function field(L, x, y, z) {
  let d = 1e3;
  const n = L.length;
  for (let i = 0; i < n; i++) {
    const q = L[i],
      k = q.k;
    const X = x - q.cx,
      Y = y - q.cy,
      Z = z - q.cz; // too far away to change anything? then do not measure it
    const reach = q.cr + (q.cut ? k - d : d + k) * 1.3;
    if (reach <= 0 || X * X + Y * Y + Z * Z > reach * reach) continue;
    const e = dist(q, x, y, z);
    if (q.cut) {
      // d = max(d, -e), softly
      const m = -e;
      const h = k - Math.abs(d - m);
      d = d > m ? d : m;
      if (h > 0) d += (h * h) / (4 * k);
    } else {
      const h = k - Math.abs(d - e);
      d = d < e ? d : e;
      if (h > 0) d -= (h * h) / (4 * k);
    }
  }
  return d;
}

const near = (L, x, y, z, r) => L.filter((q) => Math.hypot(x - q.cx, y - q.cy, z - q.cz) - q.cr < r);

export class Solid {
  // prims: everything that melts together. Several mesh regions (`part`) can share one field at different finenesses.
  constructor(prims) {
    this.all = prims;
  }

  at(p) {
    return field(this.all, p[0], p[1], p[2]);
  }

  normal(p, e = 0.01, L = this.all) {
    const [x, y, z] = p;
    const a = field(L, x + e, y - e, z - e),
      b = field(L, x - e, y - e, z + e),
      c = field(L, x - e, y + e, z - e),
      d = field(L, x + e, y + e, z + e);
    return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }

  // First place a ray from o along dir meets the skin.
  hit(o, dir, max = 6) {
    const d = norm(dir);
    let t = 0;
    for (let i = 0; i < 90 && t < max; i++) {
      const e = this.at(add(o, mul(d, t)));
      if (e < 0.0015) {
        const p = add(o, mul(d, t));
        return { p, n: this.normal(p) };
      }
      t += Math.max(0.002, e * 0.75);
    }
    return null;
  }

  // Bones and shares for a point on or near the skin.
  weights(p, L = this.all) {
    const [x, y, z] = p;
    let best = 1e9;
    const D = [];
    for (const q of L) {
      if (q.cut) continue;
      const e = dist(q, x, y, z);
      D.push(e);
      if (e < best) best = e;
    }
    const w = new Map();
    let i = 0;
    for (const q of L) {
      if (q.cut) continue;
      const e = D[i++] - best;
      if (e > q.tau * 6) continue;
      const g = Math.exp(-e / q.tau);
      let a = 0,
        c = 0;
      if (q.t === LIMB && (q.prev >= 0 || q.next >= 0)) {
        const t = clamp(((x - q.ax) * q.dx + (y - q.ay) * q.dy + (z - q.az) * q.dz) * q.il2, 0, 1);
        if (q.prev >= 0) a = 0.5 * (1 - smooth(0, q.jr, t));
        if (q.next >= 0) c = 0.5 * smooth(1 - q.jr, 1, t);
      }
      w.set(q.bone, (w.get(q.bone) || 0) + g * (1 - a - c));
      if (a > 0) w.set(q.prev, (w.get(q.prev) || 0) + g * a);
      if (c > 0) w.set(q.next, (w.get(q.next) || 0) + g * c);
    }
    const s = [...w.entries()].sort((m, n) => n[1] - m[1]).slice(0, 4);
    const T = s.reduce((m, e) => m + e[1], 0) || 1;
    while (s.length < 4) s.push([0, 0]);
    return { b: s.map((e) => e[0]), w: s.map((e) => e[1] / T) };
  }

  // Mesh one region at cell size h. Regions overlap by a sliver so no seam shows.
  mesh(part, h, o = {}) {
    const mine = this.all.filter((q) => q.part === part && !q.cut);
    if (!mine.length) return null;
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const q of mine)
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? q.cx : a === 1 ? q.cy : q.cz;
        lo[a] = Math.min(lo[a], c - q.cr);
        hi[a] = Math.max(hi[a], c + q.cr);
      }
    const pad = h * 3,
      ov = o.overlap ?? h * 2.2,
      S = B * h,
      hd = S * 0.8661;
    const N = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a] + pad * 2) / S));
    const O = lo.map((v) => v - pad);
    const [nx, ny, nz] = N;
    const table = new Int32Array(nx * ny * nz).fill(-1);
    const blocks = [];
    const single = this.all.every((q) => q.part === part);
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const x = O[0] + (i + 0.5) * S,
            y = O[1] + (j + 0.5) * S,
            z = O[2] + (k + 0.5) * S;
          let close = 1e9;
          for (const q of mine) {
            const e = Math.hypot(x - q.cx, y - q.cy, z - q.cz) - q.cr;
            if (e < close) close = e;
          }
          if (close > hd + pad) continue;
          const wide = near(this.all, x, y, z, hd * 2 + 0.75);
          const d = field(wide, x, y, z);
          if (Math.abs(d) > hd * 1.7 + 0.03) continue;
          const L = wide.filter((q) => dist(q, x, y, z) < Math.max(d, 0) + hd * 2.6 + q.k);
          if (!L.length) continue;
          table[i + nx * (j + ny * k)] = blocks.length;
          blocks.push({ i, j, k, L, wide, v: null, c: null });
        }
    const M = B + 1;
    const pos = [],
      nor = [],
      info = [];
    const edge = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
    for (const b of blocks) {
      const v = (b.v = new Float32Array(M * M * M));
      const x0 = O[0] + b.i * S,
        y0 = O[1] + b.j * S,
        z0 = O[2] + b.k * S;
      const L = b.L;
      let neg = 0,
        posi = 0;
      for (let k = 0, n = 0; k < M; k++)
        for (let j = 0; j < M; j++)
          for (let i = 0; i < M; i++, n++) {
            const e = field(L, x0 + i * h, y0 + j * h, z0 + k * h);
            v[n] = e;
            if (e < 0) neg++;
            else posi++;
          }
      const c = (b.c = new Int32Array(B * B * B).fill(-1));
      if (!neg || !posi) continue;
      for (let k = 0; k < B; k++)
        for (let j = 0; j < B; j++)
          for (let i = 0; i < B; i++) {
            const n = i + M * (j + M * k);
            const q = [
              v[n],
              v[n + 1],
              v[n + M],
              v[n + M + 1],
              v[n + M * M],
              v[n + M * M + 1],
              v[n + M * M + M],
              v[n + M * M + M + 1],
            ];
            let s = 0;
            for (let a = 0; a < 8; a++) if (q[a] < 0) s |= 1 << a;
            if (s === 0 || s === 255) continue;
            let x = 0,
              y = 0,
              z = 0,
              m = 0;
            for (const [e, f] of edge)
              if (q[e] < 0 !== q[f] < 0) {
                const t = q[e] / (q[e] - q[f]);
                x += (e & 1) + ((f & 1) - (e & 1)) * t;
                y += ((e >> 1) & 1) + (((f >> 1) & 1) - ((e >> 1) & 1)) * t;
                z += (e >> 2) + ((f >> 2) - (e >> 2)) * t;
                m++;
              }
            let px = x0 + (i + x / m) * h,
              py = y0 + (j + y / m) * h,
              pz = z0 + (k + z / m) * h;
            const e = h * 0.6;
            let gx = 0,
              gy = 0,
              gz = 0;
            for (let pass = 0; pass < 2; pass++) {
              const A = field(L, px + e, py - e, pz - e),
                C = field(L, px - e, py - e, pz + e),
                D = field(L, px - e, py + e, pz - e),
                E = field(L, px + e, py + e, pz + e);
              gx = A - C - D + E;
              gy = -A - C + D + E;
              gz = -A + C - D + E;
              const g = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
              gx /= g;
              gy /= g;
              gz /= g;
              if (pass === 0) {
                const s2 = clamp(field(L, px, py, pz), -h * 0.7, h * 0.7);
                px -= gx * s2;
                py -= gy * s2;
                pz -= gz * s2;
              }
            }
            let ok = 1;
            if (!single) {
              let a = 1e9,
                c2 = 1e9;
              for (const w of L) {
                if (w.cut) continue;
                const f = dist(w, px, py, pz);
                if (w.part === part) {
                  if (f < a) a = f;
                } else if (f < c2) c2 = f;
              }
              if (a > c2 + ov) ok = 0;
            }
            c[i + B * (j + B * k)] = pos.length / 3;
            pos.push(px, py, pz);
            nor.push(gx, gy, gz);
            info.push(ok ? b : null);
          }
    }
    const idx = [];
    const cell = (i, j, k) => {
      if (i < 0 || j < 0 || k < 0) return -1;
      const bi = (i / B) | 0,
        bj = (j / B) | 0,
        bk = (k / B) | 0;
      if (bi >= nx || bj >= ny || bk >= nz) return -1;
      const t = table[bi + nx * (bj + ny * bk)];
      if (t < 0 || !blocks[t].c) return -1;
      return blocks[t].c[i - bi * B + B * (j - bj * B + B * (k - bk * B))];
    };
    const quad = (a, b, c, d, f) => {
      if (a < 0 || b < 0 || c < 0 || d < 0 || !info[a] || !info[b] || !info[c] || !info[d]) return;
      const dd = (p, q) =>
        (pos[p * 3] - pos[q * 3]) ** 2 + (pos[p * 3 + 1] - pos[q * 3 + 1]) ** 2 + (pos[p * 3 + 2] - pos[q * 3 + 2]) ** 2;
      const s = dd(a, c) <= dd(b, d);
      if (f) {
        if (s) idx.push(a, b, c, a, c, d);
        else idx.push(a, b, d, b, c, d);
      } else if (s) idx.push(a, c, b, a, d, c);
      else idx.push(a, d, b, b, d, c);
    };
    for (const b of blocks) {
      if (!b.v) continue;
      const v = b.v;
      for (let k = 0; k < B; k++)
        for (let j = 0; j < B; j++)
          for (let i = 0; i < B; i++) {
            const n = i + M * (j + M * k);
            const s = v[n] < 0;
            const I = b.i * B + i,
              J = b.j * B + j,
              K = b.k * B + k;
            if (s !== v[n + 1] < 0) quad(cell(I, J - 1, K - 1), cell(I, J, K - 1), cell(I, J, K), cell(I, J - 1, K), s);
            if (s !== v[n + M] < 0) quad(cell(I - 1, J, K - 1), cell(I - 1, J, K), cell(I, J, K), cell(I, J, K - 1), s);
            if (s !== v[n + M * M] < 0) quad(cell(I - 1, J - 1, K), cell(I, J - 1, K), cell(I, J, K), cell(I - 1, J, K), s);
          }
    }
    return this.finish(pos, nor, info, idx, o);
  }

  // Drop unused points; add bone shares, paint masks and baked shade.
  finish(pos, nor, info, idx, o) {
    const map = new Int32Array(pos.length / 3).fill(-1);
    let n = 0;
    for (const i of idx) if (map[i] < 0) map[i] = n++;
    const G = {
      pos: new Float32Array(n * 3),
      nor: new Float32Array(n * 3),
      si: new Uint8Array(n * 4),
      sw: new Float32Array(n * 4),
      mask: new Float32Array(n * 4),
      info: new Float32Array(n * 4),
      idx: new Uint32Array(idx.length),
    };
    for (let i = 0; i < idx.length; i++) G.idx[i] = map[idx[i]];
    const reach = [0.05, 0.12, 0.26, 0.5],
      share = [0.34, 0.28, 0.22, 0.16];
    for (let i = 0; i < map.length; i++) {
      const m = map[i];
      if (m < 0) continue;
      const x = pos[i * 3],
        y = pos[i * 3 + 1],
        z = pos[i * 3 + 2],
        nx = nor[i * 3],
        ny = nor[i * 3 + 1],
        nz = nor[i * 3 + 2];
      const b = info[i];
      G.pos.set([x, y, z], m * 3);
      G.nor.set([nx, ny, nz], m * 3);
      const w = this.weights([x, y, z], b.L);
      G.si.set(w.b, m * 4);
      G.sw.set(w.w, m * 4);
      let occ = 0;
      for (let a = 0; a < 4; a++) {
        const r = reach[a];
        occ += share[a] * clamp(1 - field(b.wide, x + nx * r, y + ny * r, z + nz * r) / r, 0, 1);
      }
      let best = 1e9;
      for (const q of b.L)
        if (!q.cut) {
          const e = dist(q, x, y, z);
          if (e < best) best = e;
        }
      let W = 0,
        belly = 0,
        acc = 0,
        dark = 0,
        mouth = 0,
        along = 0,
        aw = 0;
      for (const q of b.L) {
        const e = dist(q, x, y, z);
        if (q.cut) {
          if (q.mouth && Math.abs(e) < 0.022) mouth = Math.max(mouth, q.mouth * (1 - smooth(0.012, 0.022, Math.abs(e))));
          continue;
        }
        if (e - best > q.tau * 6) continue;
        const g = Math.exp(-(e - best) / q.tau);
        W += g;
        if (q.vent) belly += g * smooth(q.vw - 0.16, q.vw + 0.16, nx * q.nx + ny * q.ny + nz * q.nz);
        acc += g * q.accent;
        dark += g * q.dark;
        mouth = Math.max(mouth, q.mouth * g);
        if (q.s0 >= 0) {
          let t = 0.5;
          if (q.t === LIMB) t = clamp(((x - q.ax) * q.dx + (y - q.ay) * q.dy + (z - q.az) * q.dz) * q.il2, 0, 1);
          along += g * (q.s0 + (q.s1 - q.s0) * t);
          aw += g;
        }
      }
      W = W || 1;
      G.mask.set([belly / W, acc / W, dark / W, clamp(mouth, 0, 1)], m * 4);
      G.info.set([aw > 0 ? along / aw : 0, 1 - occ * 0.92, aw / W, 0], m * 4);
    }
    return G;
  }
}
