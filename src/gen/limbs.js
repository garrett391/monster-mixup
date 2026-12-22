// Arms, tails and backs: the parts that plug into any build.
import { add, sub, mul, mix, norm, len, lerp, curve, cross, dot, clamp, rng } from './vec.js';
import { rigid } from './geo.js';
import { buildHead } from './heads.js';

const z3 = (p, s) => [p[0], p[1], p[2] * s];

// ---- arms -------------------------------------------------------------------------------------------------------
function twoBone(C, side, S, s, o) {
  const F = C.F;
  const chest = C.rig.spine[3];
  const n = 'arm' + (side > 0 ? 'R' : 'L');
  const up = o.upper ?? 0.44,
    fo = o.fore ?? 0.42;
  const E = add(S, mul(norm(z3([-0.22, -0.86, 0.46], side)), up * s)),
    W = add(E, mul(norm(z3([0.8, -0.55, -0.06], side)), fo * s)),
    H = add(W, mul(norm(z3([0.86, -0.46, -0.1], side)), (o.hand ?? 0.12) * s));
  const a0 = C.bone(n + '0', chest, S),
    a1 = C.bone(n + '1', a0, E),
    a2 = C.bone(n + '2', a1, W),
    a3 = C.bone(n + '3', a2, H);
  const T = (o.thick ?? 1) * s;
  F.ball(add(S, z3([-0.01, 0.01, 0.015 * s], side)), [0.165 * T, 0.175 * T, 0.13 * T], {
    dir: norm(sub(S, E)),
    up: [1, 0, 0],
    bone: a0,
    prev: chest,
    k: 0.1,
    tau: 0.09,
  });
  F.limb(S, E, 0.115 * T, 0.088 * T, { bulge: 0.028 * T, bpos: 0.45, prev: chest, bone: a0, next: a1, k: 0.07, jr: 0.4 });
  F.limb(E, W, 0.094 * T, 0.058 * T, { bulge: 0.034 * T, bpos: 0.28, prev: a0, bone: a1, next: a2, k: 0.045 });
  F.ball(add(E, [-0.025 * T, 0, 0]), 0.072 * T, { bone: a1, prev: a0, k: 0.04 });
  C.rig.arms.push({ kind: o.kind, type: 'two', bones: [a0, a1, a2, a3], side, J: [S, E, W, H] });
  return { a0, a1, a2, a3, S, E, W, H, T, dir: norm(sub(H, W)), out: [0, 0, side] };
}

function fingers(C, A, side, o) {
  const F = C.F,
    T = A.T;
  const f = A.dir,
    dn = norm([f[1], -f[0], 0]);
  const w = [0, 0, 1];
  const at = (x, y, z) => add(A.H, add(add(mul(f, x * T), mul(dn, y * T)), mul(w, z * T)));
  F.ball(add(A.W, mul(f, 0.07 * T)), [0.105 * T, 0.05 * T, 0.082 * T], { dir: f, up: dn, bone: A.a2, k: 0.035, part: 2 });
  for (let i = 0; i < o.n; i++) {
    const q = o.n === 1 ? 0 : i / (o.n - 1) - 0.5;
    const sp = q * 2;
    const a = at(0.0, 0.0, sp * 0.066),
      b = at(0.12 * o.long, -0.012 + 0.02 * Math.abs(sp), sp * 0.115),
      c = at(0.21 * o.long, 0.05 * o.long, sp * 0.135);
    const r = o.r * T;
    F.limb(a, b, r * 1.08, r * 0.95, { bone: A.a3, prev: A.a2, k: 0.022, part: 2 });
    F.limb(b, c, r * 0.98, r * 0.72, { bone: A.a3, k: 0.014, part: 2 });
    C.after.push(() =>
      C.hard.spike(c, add(mul(f, 0.7), mul(dn, 0.75)), o.claw * T, r * 0.82, {
        w: rigid(A.a3),
        bend: mul(dn, 0.35),
        thin: 1.15,
        wide: 0.75,
        segs: 7,
      })
    );
  }
  const t0 = at(-0.06, 0.02, -side * 0.055),
    t1 = at(0.02, 0.1, -side * 0.075),
    t2 = at(0.07, 0.16, -side * 0.05);
  F.limb(t0, t1, o.r * 1.1 * T, o.r * 0.95 * T, { bone: A.a2, k: 0.03, part: 2 });
  F.limb(t1, t2, o.r * 0.95 * T, o.r * 0.7 * T, { bone: A.a3, prev: A.a2, k: 0.014, part: 2 });
  C.after.push(() =>
    C.hard.spike(t2, add(mul(f, 0.8), mul(dn, 0.5)), o.claw * 0.7 * T, o.r * 0.75 * T, {
      w: rigid(A.a3),
      bend: mul(dn, 0.25),
      segs: 6,
    })
  );
}

const ARMS = {
  claws(C, side, S, s) {
    const A = twoBone(C, side, S, s, { kind: 'claws', hand: 0.13 });
    fingers(C, A, side, { n: 3, long: 1.0, r: 0.032, claw: 0.16 });
  },

  fists(C, side, S, s) {
    const A = twoBone(C, side, S, s, { kind: 'fists', thick: 1.32, fore: 0.44, hand: 0.13 });
    const F = C.F,
      T = A.T;
    const f = A.dir,
      dn = norm([f[1], -f[0], 0]);
    const at = (x, y, z) => add(A.W, add(add(mul(f, x * T), mul(dn, y * T)), [0, 0, z * T]));
    F.limb(mix(A.E, A.W, 0.2), A.W, 0.09 * T, 0.086 * T, { bulge: 0.03 * T, prev: A.a0, bone: A.a1, next: A.a2, k: 0.05 });
    F.ball(at(0.12, 0.01, 0), [0.115 * T, 0.1 * T, 0.125 * T], { dir: f, up: dn, bone: A.a2, k: 0.05, part: 2 });
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.066;
      F.ball(at(0.205, -0.045 + 0.006 * Math.abs(i - 1.5), z), [0.05 * T, 0.045 * T, 0.036 * T], {
        dir: f,
        up: dn,
        bone: A.a3,
        prev: A.a2,
        k: 0.016,
        part: 2,
      });
      F.limb(at(0.225, -0.02, z), at(0.215, 0.075, z), 0.036 * T, 0.033 * T, { bone: A.a3, k: 0.012, part: 2 });
      F.limb(at(0.215, 0.075, z), at(0.12, 0.1, z), 0.033 * T, 0.03 * T, { bone: A.a3, k: 0.012, part: 2 });
    }
    F.limb(at(0.08, 0.05, -side * 0.12), at(0.2, 0.105, -side * 0.06), 0.044 * T, 0.036 * T, { bone: A.a3, k: 0.02, part: 2 });
  },

  // Crab claws: a swollen palm, one fixed finger, one that snaps.
  pincers(C, side, S, s) {
    const A = twoBone(C, side, S, s, { kind: 'pincers', thick: 1.06, fore: 0.36, hand: 0.24 });
    const F = C.F,
      T = A.T;
    const f = A.dir,
      up = norm([-f[1], f[0], 0]);
    const at = (x, y, z = 0) => add(A.W, add(add(mul(f, x * T), mul(up, y * T)), [0, 0, z * T]));
    const o = { part: 2, accent: 0.86 };
    F.ball(at(0.03, 0), [0.1 * T, 0.09 * T, 0.085 * T], { dir: f, up, bone: A.a2, k: 0.02, ...o });
    F.ball(at(0.2, 0.0), [0.22 * T, 0.185 * T, 0.125 * T], { dir: f, up, bone: A.a2, k: 0.015, ...o });
    F.ball(at(0.24, -0.09), [0.17 * T, 0.12 * T, 0.105 * T], { dir: f, up, bone: A.a2, k: 0.03, ...o });
    const finger = (q, r, bone, k) => {
      for (let i = 0; i < 3; i++)
        F.limb(q[i], q[i + 1], r[i] * T, r[i + 1] * T, {
          up: [0, 0, 1],
          su: 0.7,
          sv: 1,
          bone,
          k: i ? 0.012 : k,
          ...o,
          dark: [0, 0.25, 1.35][i],
        });
    };
    finger([at(0.3, -0.1), at(0.47, -0.165), at(0.62, -0.115), at(0.73, 0.0)], [0.105, 0.085, 0.055, 0.012], A.a2, 0.03);
    finger([at(0.29, 0.1), at(0.46, 0.205), at(0.63, 0.175), at(0.755, 0.05)], [0.092, 0.082, 0.055, 0.012], A.a3, 0.012);
    C.bones[A.a3].p = at(0.29, 0.11);
    C.rig.arms.at(-1).J[3] = at(0.29, 0.11);
    C.rig.arms.at(-1).grip = at(0.66, 0.0);
    C.after.push(() => {
      for (let i = 0; i < 5; i++) {
        const x = 0.38 + i * 0.062;
        const big = i % 2 ? 0.7 : 1;
        C.hard.spike(at(x, -0.088 + i * 0.014), up, 0.05 * T * big, 0.034 * T, { w: rigid(A.a2), segs: 3, sides: 7, pow: 0.5 });
        C.hard.spike(at(x + 0.02, 0.135 - i * 0.012), mul(up, -1), 0.05 * T * big, 0.034 * T, {
          w: rigid(A.a3),
          segs: 3,
          sides: 7,
          pow: 0.5,
        });
      }
      for (let i = 0; i < 4; i++)
        C.hard.spike(
          at(0.05 + i * 0.09, 0.115 + 0.075 * Math.sin(0.5 + i * 0.75)),
          add(up, mul(f, -0.25)),
          (0.085 - i * 0.008) * T,
          0.034 * T,
          { w: rigid(A.a2), segs: 4, pow: 0.7 }
        );
    });
  },

  // Long arms with a saw edge underneath, the way he drew them.
  saws(C, side, S, s) {
    const A = twoBone(C, side, S, s, { kind: 'saws', thick: 0.98, upper: 0.5, fore: 0.6, hand: 0.12 });
    fingers(C, A, side, { n: 3, long: 0.8, r: 0.028, claw: 0.13 });
    C.after.push(() => {
      const row = (P, Q, b0, b1, n, a, b) => {
        const d = norm(sub(Q, P));
        let dn = [0, -1, 0];
        dn = norm(sub(dn, mul(d, dot(dn, d))));
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          const c = mix(P, Q, u);
          const L = lerp(a, b, u) * A.T * (0.9 + (0.2 * ((i * 7) % 3)) / 2);
          const w = { b: [b0, b1, 0, 0], w: [1, 0, 0, 0] };
          const root = add(c, mul(dn, 0.045 * A.T));
          C.hard.leaf(
            [root, add(root, add(mul(dn, L * 0.55), mul(d, L * 0.1))), add(root, add(mul(dn, L), mul(d, L * 0.32)))],
            (len(sub(Q, P)) / n) * 0.6,
            { w, up: [0, 0, 1], thick: 0.2, root: 1.0, peak: 0.12, tip: 0.02, segs: 5, sides: 6, tint: 0.15 }
          );
        }
      };
      row(mix(A.S, A.E, 0.25), A.E, A.a0, A.a0, 4, 0.2, 0.25);
      row(mix(A.E, A.W, 0.04), mix(A.E, A.W, 1.0), A.a1, A.a1, 7, 0.3, 0.17);
    });
  },

  tentacles(C, side, S, s) {
    const F = C.F;
    const chest = C.rig.spine[3];
    const N = 8,
      L = 0.185 * s;
    const J = [S];
    let d = norm(z3([0.25, -0.35, 0.9], side));
    const bend = z3([0.35, -0.22, -0.2], side);
    for (let i = 0; i < N; i++) {
      J.push(add(J[i], mul(d, L)));
      d = norm(add(d, mul(bend, i < 5 ? 0.42 : 0.2)));
    }
    const B = [];
    for (let i = 0; i < N; i++) B.push(C.bone('ten' + (side > 0 ? 'R' : 'L') + i, i ? B[i - 1] : chest, J[i]));
    const r = (u) => (0.115 * Math.pow(1 - u, 0.85) + 0.014) * s;
    F.ball(S, 0.135 * s, { bone: B[0], prev: chest, k: 0.1, tau: 0.09 });
    for (let i = 0; i < N; i++)
      F.limb(J[i], J[i + 1], r(i / N), r((i + 1) / N), {
        prev: i ? B[i - 1] : chest,
        bone: B[i],
        next: i < N - 1 ? B[i + 1] : -1,
        k: i ? 0.012 : 0.05,
        jr: 0.5,
        part: i > 4 ? 2 : 0,
        vent: [-0.6, -0.6, -0.4 * side],
        vw: 0.45,
        s0: 0.4,
      });
    C.rig.arms.push({ kind: 'tentacles', type: 'chain', bones: B, side, J });
    C.after.push(() => {
      for (let k = 0; k < 17; k++) {
        const u = 0.16 + (k / 17) * 0.78;
        const f = u * N,
          i = Math.min(N - 1, Math.floor(f));
        const p = mix(J[i], J[i + 1], f - i);
        const t = norm(sub(J[i + 1], J[i]));
        for (const g of [-1, 1]) {
          let q = norm(z3([-0.75, -0.6, -0.5], side));
          q = norm(sub(q, mul(t, dot(q, t))));
          const sd = cross(t, q);
          q = norm(add(q, mul(sd, 0.45 * g)));
          const h = C.solid.hit(add(p, mul(q, 0.3 * s)), mul(q, -1), 0.4 * s);
          if (!h) continue;
          const R = r(u) * 0.3;
          C.flesh.sweep(
            [sub(h.p, mul(h.n, R * 0.4)), add(h.p, mul(h.n, R * 0.35)), add(h.p, mul(h.n, R * 0.5))],
            (v) => R * (v < 0.6 ? 1 : 1 - (v - 0.6) * 1.6),
            { w: rigid(B[i]), segs: 4, sides: 8, tint: 0.55 }
          );
        }
      }
    });
  },
};
export const ARM_KINDS = Object.keys(ARMS);
export function buildArms(C, kind, at, s) {
  for (const side of [1, -1]) ARMS[kind](C, side, z3(at, side), s);
}

// ---- tails ------------------------------------------------------------------------------------------------------
export function buildTail(C, kind, B) {
  const F = C.F,
    R = C.recipe;
  const hips = C.rig.spine[0];
  const N = B.ground ? 13 : 9;
  const L =
    B.tailLen *
    (kind === 'club' ? 0.92 : kind === 'stinger' && !B.ground ? 1.12 : 1) *
    (kind !== 'whip' && B.tailLen < 2 ? 1.3 : 1);
  const seg = L / N;
  const P = [B.tailAt];
  for (let i = 0; i < N; i++) {
    const u = i / N;
    let d;
    if (B.ground) d = i === 0 ? [-1, -0.16, 0] : [-1, 0, 0];
    else if (B.name === 'beast') d = [-1, -0.25 - 0.1 * u, 0];
    else if (B.name === 'brute') d = [-1, -0.55, 0];
    else d = [-1, -0.42 + 0.3 * u, 0];
    P.push(add(P[i], mul(norm(d), seg)));
  }
  let r0 = B.tailR;
  if ((kind === 'club' || kind === 'stinger' || kind === 'snake') && r0 < 0.18) r0 = 0.18;
  const tip = kind === 'snake' ? 0.085 : kind === 'club' ? 0.085 : kind === 'fluke' ? 0.05 : 0.018;
  const r = (u) => (r0 - tip) * Math.pow(1 - u, kind === 'snake' ? 1.25 : B.ground ? 0.85 : 1.1) + tip;
  const b = [];
  for (let i = 0; i < N; i++) b.push(C.bone('tail' + i, i ? b[i - 1] : hips, P[i]));
  const s0 = B.ground ? 3.3 : 2.9;
  for (let i = 0; i < N; i++) {
    const o = {
      up: [0, 0, 1],
      prev: i ? b[i - 1] : hips,
      bone: b[i],
      next: i < N - 1 ? b[i + 1] : -1,
      k: i ? 0.012 : 0.12,
      tau: i ? 0.07 : 0.17,
      jr: 0.5,
      s0: s0 + i * seg,
      s1: s0 + (i + 1) * seg,
      vent: [0, -1, 0],
      part: i > N - 4 ? 3 : 0,
    };
    if (kind === 'stinger') {
      const q = r(i / N) * 0.86;
      F.limb(P[i], P[i + 1], q * 0.8, r((i + 1) / N) * 0.7, { ...o, k: 0.03 });
      F.ball(mix(P[i], P[i + 1], 0.52), [seg * 0.56, q * 1.06, q * 1.1], {
        dir: sub(P[i + 1], P[i]),
        bone: b[i],
        k: i ? 0.018 : 0.08,
        tau: 0.03,
        part: o.part,
        accent: 0.85,
        s0: o.s0,
        s1: o.s1,
      });
    } else F.limb(P[i], P[i + 1], r(i / N), r((i + 1) / N), o);
  }
  const E = P[N],
    last = b[N - 1],
    w = rigid(last),
    dr = norm(sub(P[N], P[N - 1]));
  const G = (x, y, z = 0) => add(E, [x, y, z]);
  if (kind === 'club') {
    F.ball(G(-0.1, 0), [0.24, 0.155, 0.2], { bone: last, k: 0.05, accent: 0.9, part: 3 });
    for (const z of [-1, 1]) F.ball(G(-0.06, 0, 0.15 * z), [0.17, 0.12, 0.12], { bone: last, k: 0.03, accent: 0.9, part: 3 });
    C.after.push(() => {
      for (const [x, y, z, l] of [
        [-0.05, 0.13, 0, 0.17],
        [-0.24, 0.1, 0, 0.15],
        [-0.02, 0.05, 0.24, 0.19],
        [-0.02, 0.05, -0.24, 0.19],
        [-0.2, 0.03, 0.2, 0.15],
        [-0.2, 0.03, -0.2, 0.15],
        [-0.05, -0.11, 0.1, 0.13],
        [-0.05, -0.11, -0.1, 0.13],
        [-0.32, 0, 0, 0.17],
      ])
        C.hard.spike(G(x, y, z), [x < -0.15 ? -0.9 : 0.1, y * 5, z * 4], l, 0.05, { w, sink: 1.0, pow: 0.75 });
    });
  } else if (kind === 'stinger') {
    F.ball(G(-0.09, 0.02), [0.15, 0.115, 0.11], { bone: last, k: 0.02, accent: 0.6, part: 3 });
    C.after.push(() =>
      C.hard.sweep(
        [G(-0.16, 0.03), G(-0.34, 0.09), G(-0.46, 0.0), G(-0.47, -0.16)],
        (u) => 0.062 * Math.pow(1 - u, 0.75) + 0.001,
        { w, segs: 12, sides: 9, glow: 0.8 }
      )
    );
    C.rig.tailTip = G(-0.46, -0.1);
  } else if (kind === 'fluke') {
    for (const g of [-1, 1]) {
      F.limb(G(0.06, 0), G(-0.3, 0.4 * g), 0.085, 0.012, {
        up: [0, 0, 1],
        su: 0.24,
        sv: 1.25,
        bulge: 0.02,
        bpos: 0.4,
        bone: last,
        k: 0.03,
        accent: 0.5,
        part: 3,
      });
    }
    F.ball(G(-0.05, 0), [0.14, 0.09, 0.05], { bone: last, k: 0.04, part: 3 });
  } else if (kind === 'snake') {
    const h = buildHead(C, 'serpent', G(0.01, 0), 0.52, last, { small: true, face: -1, id: 9 });
    C.rig.heads.pop();
    C.rig.tailHead = h;
  } else if (kind === 'whip') {
    C.after.push(() => {
      if (R.skin === 'fur') {
        const q = rng(9);
        for (let k = 0; k < 22; k++) {
          const a = q() * 6.28,
            y = Math.cos(a),
            z = Math.sin(a),
            x = q() * 0.18;
          C.soft.leaf(
            [G(0.05 + x, y * 0.012, z * 0.012), G(-0.1 + x, y * 0.07, z * 0.07), G(-0.25 + x * 0.4, y * 0.03 - 0.02, z * 0.03)],
            0.034,
            { w, up: [0, y, z], thick: 0.45, sway: 0.12, tint: 0.7, seed: q() }
          );
        }
      } else
        C.hard.leaf([G(0.03, 0), G(-0.1, 0.0), G(-0.28, 0.0)], 0.085, {
          w,
          up: [0, 0, 1],
          thick: 0.26,
          root: 0.3,
          peak: 0.42,
          segs: 9,
          sides: 8,
          tint: 0.3,
        });
    });
  }
  C.rig.tail = { kind, bones: b, J: P, seg, ground: !!B.ground, r: Array.from({ length: N + 1 }, (_, i) => r(i / N)), dir: dr };
  C.rig.tailTip ??= E;
}

// ---- backs ------------------------------------------------------------------------------------------------------
// Points along the ridge of the animal, from shoulders to partway down the tail, each found on the skin.
function ridge(C, B, n, tailTo = 0.6, zs = [0]) {
  const J = C.rig.tail.J;
  const k = Math.max(1, Math.round((J.length - 1) * tailTo));
  const path = [...B.back.map((p) => [p[0], p[1], 0]).reverse(), ...J.slice(1, k + 1).map((p) => [p[0], p[1] + 0.3, 0])];
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const c = curve(path, u);
    const t = norm(sub(curve(path, Math.min(1, u + 0.03)), curve(path, Math.max(0, u - 0.03))));
    let o = [t[1], -t[0], 0];
    if (B.name === 'beast' || t[0] < -0.9) o = [t[1] * 1, Math.abs(t[0]), 0];
    if (o[1] < 0 && o[0] > 0) o = mul(o, -1);
    o = norm(o);
    const row = zs.map((z) => {
      const h = C.solid.hit(add(c, add(mul(o, 0.8), [0, 0, z])), mul(o, -1), 1.8);
      return h ? { ...h, w: C.solid.weights(h.p) } : null;
    });
    out.push({ u, t, o, row });
  }
  return out;
}

const BACKS = {
  none() {},
  spikes(C, B) {
    C.after.push(() => {
      const n = 17;
      for (const { u, t, o, row } of ridge(C, B, n, 0.72)) {
        const h = row[0];
        if (!h) continue;
        const L = 0.1 + 0.27 * Math.sin(Math.min(1, u * 1.35 + 0.12) * 3.14159) ** 1.1;
        if (L < 0.07) continue;
        C.hard.spike(h.p, add(mul(o, 0.9), mul(t, 0.32)), L, 0.05 + L * 0.13, {
          w: h.w,
          bend: mul(t, 0.42),
          thin: 1.25,
          wide: 0.72,
          segs: 8,
          sides: 8,
          ridges: 0.04,
          rings: 6,
        });
      }
    });
  },
  plates(C, B) {
    C.after.push(() => {
      const n = 15;
      ridge(C, B, n, 0.66, [0.065, -0.065]).forEach(({ u, t, o, row }, i) => {
        const g = i % 2;
        const h = row[g];
        if (!h) return;
        const L = 0.12 + 0.36 * Math.sin(Math.min(1, u * 1.25 + 0.12) * 3.14159);
        if (L < 0.1) return;
        const d = norm(add(o, [0, 0, (g ? -1 : 1) * 0.28]));
        C.hard.leaf([sub(h.p, mul(d, 0.05)), add(h.p, mul(d, L * 0.5)), add(h.p, add(mul(d, L), mul(t, L * 0.18)))], L * 0.44, {
          w: h.w,
          up: [0, 0, 1],
          thick: 0.15,
          root: 0.55,
          peak: 0.36,
          tip: 0.05,
          segs: 9,
          sides: 8,
          tint: 0.55,
        });
      });
    });
  },
  // A domed shell in one hard piece: raised scutes with dark seams, a keel down the middle and a turned-out rim.
  shell(C, B) {
    const F = C.F;
    const c = C.rig.spine[3],
      b = C.rig.spine[2];
    const [a0, , , a3] = B.back;
    const m =
      B.name === 'beast'
        ? [-0.18, 1.32, 0]
        : B.name === 'brute'
          ? [-0.15, 1.66, 0]
          : B.name === 'serpent'
            ? [-0.22, 1.42, 0]
            : [0.07, 1.68, 0];
    const ax = norm(sub([a3[0], a3[1], 0], [a0[0], a0[1], 0]));
    const o = norm(B.name === 'beast' ? [0, 1, 0] : [-ax[1], ax[0], 0]);
    const L = B.name === 'beast' ? 0.86 : 0.8,
      H = B.name === 'beast' ? 0.46 : 0.5,
      W = B.name === 'brute' ? 0.66 : 0.56;
    const at = (x, y, z) => add(m, add(add(mul(ax, x), mul(o, y)), [0, 0, z]));
    F.ball(at(0, 0, 0), [L * 0.84, H * 0.7, W * 0.82], { dir: ax, up: o, bone: c, prev: b, k: 0.08, tau: 0.16 });
    C.after.push(() => {
      const G = C.shell;
      const nr = 30,
        na = 72;
      const cells = [];
      for (let i = -2; i <= 2; i++) cells.push([i * 0.33, 0, 1]);
      for (let i = 0; i < 4; i++) for (const z of [-1, 1]) cells.push([(i - 1.5) * 0.37, 0.47 * z, 0.45]);
      for (let i = 0; i < 18; i++) {
        const a = ((i + 0.5) / 18) * 6.2832;
        cells.push([Math.cos(a) * 0.97, Math.sin(a) * 0.97, 0.1]);
      }
      const share = (x) => {
        const k = clamp((x / L + 0.8) / 1.3, 0, 1);
        return { b: [c, b, 0, 0], w: [k, 1 - k, 0, 0] };
      };
      const rows = [];
      for (let i = 0; i <= nr + 2; i++) {
        const row = [];
        const under = Math.max(0, i - nr);
        const rho = under ? 1 : Math.pow(i / nr, 0.85);
        for (let j = 0; j <= na; j++) {
          const th = (j / na) * 6.2832;
          const X = rho * Math.cos(th),
            Z = rho * Math.sin(th);
          let d1 = 9,
            d2 = 9,
            q = null;
          for (const e of cells) {
            const d = Math.hypot(X - e[0], Z - e[1]);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              q = e;
            } else if (d < d2) d2 = d;
          }
          const seam = clamp((d2 - d1) / 0.13, 0, 1),
            g = seam * seam * (3 - 2 * seam);
          const peak = Math.pow(Math.max(0, 1 - d1 / 0.25), 1.25);
          const lift = 0.055 * g + 0.3 * q[2] * peak;
          const flare = Math.max(0, (rho - 0.84) / 0.16);
          const dome = Math.pow(Math.max(0, 1 - rho * rho), 0.6);
          const k = 1 + lift * 0.35 + flare * 0.07 - under * 0.1;
          row.push({
            p: at(X * L * k, H * (dome + lift * (0.35 + dome) - flare * 0.05) - under * 0.035, Z * W * k),
            g: under ? 0.5 : g,
            d: d1,
            t: (cells.indexOf(q) * 0.37) % 1,
            x: X * L,
          });
        }
        rows.push(row);
      }
      const base = G.n;
      const R = rows.length;
      for (let i = 0; i < R; i++)
        for (let j = 0; j <= na; j++) {
          const jp = j === na ? 1 : j + 1,
            jm = j === 0 ? na - 1 : j - 1;
          const U = sub(rows[Math.min(R - 1, i + 1)][j].p, rows[Math.max(0, i - 1)][j].p),
            V = sub(rows[i][jp].p, rows[i][jm].p);
          let n = cross(V, U);
          n = len(n) < 1e-9 || i === 0 ? o : norm(n);
          if (i < 4 && dot(n, o) < 0) n = mul(n, -1);
          const v = rows[i][j];
          G.vert(v.p, n, share(v.x), [v.g, v.t, v.d, 0], [0, i / R, j / na, 0]);
        }
      for (let i = 0; i < R - 1; i++)
        for (let j = 0; j < na; j++) {
          const a = base + i * (na + 1) + j,
            d = a + na + 1;
          G.tri(a, a + 1, d + 1);
          G.tri(a, d + 1, d);
        }
    });
  },
  dragonwings(C, B) {
    wings(C, B, false);
  },
  featherwings(C, B) {
    wings(C, B, true);
  },
  // Eight waving spikes round the neck, from the drawing.
  collar(C, B) {
    const F = C.F,
      c = C.rig.spine[3];
    const N = C.rig.neck0;
    const n = 9;
    const R = B.name === 'brute' ? 0.42 : 0.29;
    for (let i = 0; i < n; i++) {
      const a = lerp(-2.55, 2.55, i / (n - 1));
      const out = [-Math.cos(a), 0, Math.sin(a)];
      const L = 0.86 + 0.16 * Math.cos(i * 2.1) - 0.08 * Math.abs(i / (n - 1) - 0.5);
      const p0 = add(N, add(mul(out, R * 0.75), [-0.12, -0.1 - 0.05 * Math.cos(a), 0])),
        p1 = add(p0, add(mul(out, L * 0.34), [0, L * 0.22, 0])),
        p2 = add(p1, add(mul(out, L * 0.12), [0, L * 0.36, 0])),
        p3 = add(p2, add(mul(out, L * (i % 2 ? 0.2 : -0.02)), [0, L * 0.34, 0]));
      const P = [p0, p1, p2, p3];
      const m = 6;
      const b = C.bone('col' + i, c, p0),
        b2 = C.bone('colb' + i, b, curve(P, 0.5));
      C.rig.collar = C.rig.collar || [];
      C.rig.collar.push([b, b2]);
      const r = (u) => 0.098 * Math.pow(1 - u, 0.72) + 0.007;
      for (let k = 0; k < m; k++)
        F.limb(curve(P, k / m), curve(P, (k + 1) / m), r(k / m), r((k + 1) / m), {
          prev: k === 0 ? c : k === 3 ? b : -1,
          bone: k < 3 ? b : b2,
          next: k === 2 ? b2 : -1,
          k: k ? 0.03 : 0.09,
          tau: 0.05,
          accent: 0.25 + 0.75 * (k / m),
          part: 2,
        });
    }
  },
  crystals(C, B) {
    C.after.push(() => {
      const q = rng(31);
      for (const { u, t, o, row } of ridge(C, B, 9, 0.5, [0, 0.11, -0.11]))
        for (const h of row) {
          if (!h) continue;
          const big = 0.16 + 0.34 * Math.sin(Math.min(1, u * 1.3 + 0.15) * 3.14159);
          if (big < 0.1) continue;
          for (let k = 0; k < 2; k++) {
            const d = norm(add(add(o, mul(h.n, 0.6)), [(q() - 0.5) * 0.7, (q() - 0.5) * 0.4, (q() - 0.5) * 0.9]));
            const L = big * (0.55 + q() * 0.6) * (k ? 0.6 : 1);
            const p = add(h.p, [(q() - 0.5) * 0.07, 0, (q() - 0.5) * 0.07]);
            const r = L * 0.16 + 0.018;
            C.gem.sweep(
              [sub(p, mul(d, 0.04)), add(p, mul(d, L * 0.76)), add(p, mul(d, L))],
              (v) => (v < 0.74 ? r * (0.82 + v * 0.24) : r * (1 - (v - 0.74) / 0.26) + 0.001),
              { raw: false, w: h.w, segs: 8, sides: 6, turn: q() * 6, seed: q(), glow: 0.6 }
            );
          }
        }
      void 0;
    });
  },
};
export const BACK_KINDS = Object.keys(BACKS);
export function buildBack(C, kind, B) {
  BACKS[kind](C, B);
}

// Wings are bones, thin fingers and a stretched skin (or rows of feathers), bound half open.
function wings(C, B, feather) {
  const F = C.F,
    c = C.rig.spine[3];
  const at = { drake: [0.26, 2.1, 0.2], brute: [-0.16, 2.06, 0.26], beast: [0.36, 1.46, 0.15], serpent: [-0.06, 1.98, 0.2] }[
    B.name
  ];
  const S = B.name === 'beast' ? 1.12 : 1.16;
  C.rig.wings = [];
  for (const side of [1, -1]) {
    const n = 'wing' + (side > 0 ? 'R' : 'L');
    const O = z3(at, side);
    const sp = norm([-0.3, 0.8, 0.52 * side]),
      ch0 = [-1, -0.3, 0.1 * side];
    const ch = norm(sub(ch0, mul(sp, dot(ch0, sp))));
    const q = (a, b) => add(O, add(mul(sp, a * S), mul(ch, b * S)));
    const E = q(0.4, 0.24),
      W = q(0.84, -0.02);
    const T = feather ? [q(1.62, 0.22), q(1.52, 0.6), q(1.28, 0.92)] : [q(1.62, 0.3), q(1.34, 0.86), q(0.9, 1.16), q(0.42, 1.16)];
    const b0 = C.bone(n + '0', c, O),
      b1 = C.bone(n + '1', b0, E),
      b2 = C.bone(n + '2', b1, W);
    const f = T.map((_, i) => C.bone(n + 'f' + i, b2, W));
    F.ball(O, [0.13, 0.12, 0.1], { bone: b0, prev: c, k: 0.09, tau: 0.08 });
    F.limb(O, E, 0.075, 0.05, { bulge: 0.02, bpos: 0.35, prev: c, bone: b0, next: b1, k: 0.05 });
    F.limb(E, W, 0.052, 0.036, { bulge: 0.012, bpos: 0.3, prev: b0, bone: b1, next: b2, k: 0.03, part: 3 });
    if (!feather) {
      const M = T.map((t, i) => add(mix(W, t, 0.5), mul(ch, [-0.05, -0.02, 0.02, 0][i] * S)));
      T.forEach((t, i) => {
        const P = [W, M[i], t];
        for (let k = 0; k < 5; k++)
          F.limb(curve(P, k / 5), curve(P, (k + 1) / 5), lerp(0.03, 0.008, k / 5), lerp(0.03, 0.008, (k + 1) / 5), {
            bone: f[i],
            prev: k ? -1 : b2,
            k: 0.015,
            tau: 0.02,
            part: 3,
          });
      });
      C.after.push(() =>
        C.hard.spike(add(W, mul(sp, 0.02)), add(mul(sp, 1), mul(ch, -0.7)), 0.15, 0.03, { w: rigid(b2), bend: mul(ch, 0.25) })
      );
      // skin between the fingers, then one big panel from the last finger back to the flank
      const root = q(0.0, 0.95);
      C.after.push(() => {
        const nu = 10,
          nv = 8;
        const scallop = (h, g) => 1 - 0.2 * h * Math.sin(g * Math.PI);
        const sway = (h, g) => 0.12 * Math.sin(g * Math.PI) * h;
        for (let i = 0; i < T.length - 1; i++) {
          const rows = [];
          for (let v = 0; v <= nv; v++) {
            const g = v / nv,
              row = [];
            for (let u = 0; u <= nu; u++) {
              const h = u / nu;
              const p = mix(curve([W, M[i], T[i]], h), curve([W, M[i + 1], T[i + 1]], h), g);
              row.push({
                p: add(W, mul(sub(p, W), scallop(h, g))),
                w: { b: [f[i], f[i + 1], 0, 0], w: [1 - g, g, 0, 0] },
                u: h,
                sway: sway(h, g),
              });
            }
            rows.push(row);
          }
          C.web.sheet(rows, { seed: i / 5 });
        }
        const last = T.length - 1,
          rows = [];
        for (let v = 0; v <= nv; v++) {
          const g = v / nv,
            row = [];
          const top = curve([W, E, O], g),
            low = mix(T[last], root, g);
          const arm = g < 0.5 ? b1 : b0;
          for (let u = 0; u <= nu; u++) {
            const h = u / nu;
            const wf = (1 - g) * h,
              wc = g * h,
              wa = 1 - h;
            row.push({
              p: add(top, mul(sub(low, top), h * scallop(h, g))),
              w: { b: [arm, f[last], c, 0], w: [wa, wf, wc, 0] },
              u: h,
              sway: sway(h, g),
            });
          }
          rows.push(row);
        }
        C.web.sheet(rows, { seed: 0.9 });
      });
    } else {
      C.after.push(() => {
        const G = C.soft;
        const nrm = norm(cross(sp, ch));
        const row = (n2, from, to, dir, L, wd, w, tint, lift) => {
          for (let i = 0; i < n2; i++) {
            const u = n2 === 1 ? 0 : i / (n2 - 1);
            const p = add(from(u), mul(nrm, lift * side));
            const d = norm(dir(u));
            const l = L(u);
            G.leaf([p, add(p, add(mul(d, l * 0.5), mul(nrm, 0.015 * side))), add(p, mul(d, l))], wd(u), {
              w: w(u),
              up: nrm,
              thick: 0.1,
              root: 0.42,
              peak: 0.55,
              tip: 0.18,
              segs: 6,
              sides: 4,
              sway: 0.05,
              tint: clamp(tint + (i % 2) * 0.1, 0, 1),
              seed: (i * 0.37) % 1,
            });
          }
          void to;
        };
        // long flight feathers off the hand, shorter ones off the forearm, then two rows of coverts to hide the roots
        row(
          10,
          (u) => add(mix(W, q(1.16, 0.06), 1 - u), [0, 0, 0]),
          null,
          (u) => add(mul(sp, lerp(0.95, -0.15, u)), mul(ch, lerp(0.35, 1, u))),
          (u) => lerp(0.98, 0.92, u) * S * (1 - 0.15 * Math.abs(u - 0.4)),
          () => 0.072 * S,
          (u) => ({ b: [f[Math.min(2, Math.floor(u * 3))], b2, 0, 0], w: [0.85, 0.15, 0, 0] }),
          0.62,
          0.0
        );
        row(
          10,
          (u) => mix(W, E, u),
          null,
          (u) => add(mul(sp, lerp(-0.12, -0.32, u)), ch),
          (u) => lerp(0.86, 0.72, u) * S,
          () => 0.07 * S,
          () => rigid(b1),
          0.45,
          0.012
        );
        row(
          6,
          (u) => mix(E, O, u * 0.9),
          null,
          (u) => add(mul(sp, -0.3 - 0.1 * u), ch),
          () => 0.62 * S,
          () => 0.07 * S,
          () => rigid(b0),
          0.35,
          0.018
        );
        for (const [off, L, tn, li] of [
          [0.03, 0.42, 0.28, 0.03],
          [-0.01, 0.26, 0.12, 0.045],
        ]) {
          row(
            9,
            (u) => add(mix(W, q(1.12, 0.05), 1 - u), mul(ch, off)),
            null,
            (u) => add(mul(sp, lerp(0.9, 0.0, u)), mul(ch, lerp(0.4, 1, u))),
            () => L * S,
            () => 0.056 * S,
            () => rigid(b2),
            tn,
            li
          );
          row(
            11,
            (u) => add(mix(W, E, u), mul(ch, off)),
            null,
            () => add(mul(sp, -0.2), ch),
            () => L * S,
            () => 0.056 * S,
            () => rigid(b1),
            tn,
            li
          );
          row(
            8,
            (u) => add(mix(E, O, u), mul(ch, off)),
            null,
            () => add(mul(sp, -0.3), ch),
            () => L * S * 0.95,
            () => 0.056 * S,
            () => rigid(b0),
            tn,
            li
          );
        }
      });
    }
    C.rig.wings.push({ side, bones: [b0, b1, b2], fing: f, J: [O, E, W], sp, ch, feather });
  }
}
