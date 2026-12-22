// The four builds. Each lays out bones and sculpts torso and legs; everything else plugs into the joints they leave.
import { add, sub, mul, mix, norm, len, lerp, curve } from './vec.js';

const UP = [0, 1, 0],
  SIDE = [0, 0, 1];

// ---- legs -------------------------------------------------------------------------------------------------------
// Every leg is the same four joints: hip, knee, ankle, ball of the foot. What differs is where they sit and how thick.
function leg(C, name, parent, side, J, o) {
  const F = C.F;
  const z = (p) => [p[0], p[1], p[2] * side];
  const [hip, knee, ankle, ball] = J.map(z);
  const T = o.thick ?? 1;
  const n = name + (side > 0 ? 'R' : 'L');
  const b0 = C.bone(n + '0', parent, hip),
    b1 = C.bone(n + '1', b0, knee),
    b2 = C.bone(n + '2', b1, ankle),
    b3 = C.bone(n + '3', b2, ball);
  const lod = { part: 0 },
    foot = { part: 2 };
  if (o.fore) {
    F.ball(add(mix(hip, knee, 0.12), [0.02, 0.05, -0.03 * side]), [0.27 * T, 0.2 * T, 0.13 * T], {
      dir: sub(hip, knee),
      up: [1, 0, 0],
      bone: b0,
      k: 0.12,
      tau: 0.13,
      ...lod,
    });
    F.limb(hip, knee, 0.165 * T, 0.105 * T, { bulge: 0.03 * T, bpos: 0.4, prev: parent, bone: b0, next: b1, k: 0.09, ...lod });
    F.limb(add(knee, [0.01, 0, 0]), ankle, 0.108 * T, 0.068 * T, {
      bulge: 0.032 * T,
      bpos: 0.25,
      prev: b0,
      bone: b1,
      next: b2,
      k: 0.05,
      ...lod,
    });
  } else {
    const d = sub(knee, hip);
    F.ball(add(mix(hip, knee, 0.36), [-0.02, 0.01, 0]), [len(d) * 0.72, 0.265 * T, 0.18 * T], {
      dir: d,
      up: [1, 0, 0],
      bone: b0,
      k: 0.12,
      tau: 0.13,
      ...lod,
    });
    F.ball(add(hip, [-0.11 * T, 0.04, -0.02 * side]), [0.25 * T, 0.25 * T, 0.16 * T], {
      bone: b0,
      prev: parent,
      k: 0.13,
      tau: 0.18,
      ...lod,
    });
    F.limb(hip, knee, 0.2 * T, 0.115 * T, { prev: parent, bone: b0, next: b1, k: 0.08, ...lod });
    F.ball(add(knee, [0.035 * T, 0.01, 0]), [0.085 * T, 0.1 * T, 0.09 * T], { bone: b1, prev: b0, k: 0.05, ...lod });
    F.limb(knee, ankle, 0.118 * T, 0.068 * T, { bulge: 0.05 * T, bpos: 0.28, prev: b0, bone: b1, next: b2, k: 0.05, ...lod });
    F.ball(add(mix(knee, ankle, 0.3), [-0.05 * T, 0, 0]), [0.17 * T, 0.075 * T, 0.085 * T], {
      dir: sub(ankle, knee),
      up: [1, 0, 0],
      bone: b1,
      k: 0.05,
      ...lod,
    });
  }
  F.ball(ankle, [0.074 * T, 0.082 * T, 0.072 * T], { bone: b2, prev: b1, k: 0.04, ...lod });
  F.limb(ankle, add(ball, [0, 0.015, 0]), 0.068 * T, 0.082 * T, { prev: b1, bone: b2, next: b3, k: 0.045, su: 1.12, ...foot });
  const w = o.foot === 'hoof' ? 0 : 3;
  const tl = (o.toe ?? 0.25) * T;
  if (o.foot === 'hoof') {
    F.limb(add(ball, [-0.02, 0.05, 0]), add(ball, [0.05, 0.03, 0]), 0.1 * T, 0.105 * T, {
      bone: b3,
      k: 0.03,
      dark: 0.7,
      ...foot,
    });
    C.after.push(() => {
      for (const s of [-1, 1])
        C.hard.leaf(
          [
            add(ball, [-0.06, 0.055, 0.05 * s * T]),
            add(ball, [0.07 * T, 0.05, 0.06 * s * T]),
            add(ball, [0.17 * T, 0.0, 0.04 * s * T]),
          ],
          0.075 * T,
          { w: C.on(b3), thick: 0.95, root: 0.9, peak: 0.55, tip: 0.35, sides: 8 }
        );
    });
  } else {
    const paw = o.foot === 'paw',
      pad = o.foot === 'pad';
    F.ball(add(ball, [0.0, paw ? 0.03 : 0.01, 0]), pad ? [0.17 * T, 0.1 * T, 0.16 * T] : [0.12 * T, 0.075 * T, 0.125 * T], {
      bone: b3,
      prev: b2,
      k: 0.05,
      ...foot,
    });
    for (let i = 0; i < w; i++) {
      const a = (i - 1) * (paw ? 0.32 : 0.5);
      const dir = [Math.cos(a), 0, Math.sin(a) * 1];
      const root = add(ball, mul(dir, 0.05 * T)),
        L = tl * (i === 1 ? 1.08 : 0.94) * (paw ? 0.62 : pad ? 0.5 : 1);
      const tip = add(root, [dir[0] * L, paw ? 0.0 : -0.018 * T, dir[2] * L]);
      const mid = add(mix(root, tip, 0.5), [0, (paw ? 0.035 : 0.045) * T, 0]);
      const r = (paw ? 0.062 : pad ? 0.075 : 0.05) * T;
      F.limb(root, mid, r, r * 0.95, { bone: b3, k: 0.028, ...foot });
      F.limb(mid, tip, r * 0.95, r * (paw ? 0.92 : 0.7), { bone: b3, k: 0.02, ...foot });
      C.after.push(() =>
        C.hard.spike(
          add(tip, [0.01, 0.012 * T, 0]),
          [dir[0], paw ? -0.35 : -0.18, dir[2]],
          (paw ? 0.1 : pad ? 0.09 : 0.17) * T,
          (paw ? 0.026 : pad ? 0.05 : 0.036) * T,
          { w: C.on(b3), bend: [0, -0.25, 0], thin: 1.2, wide: 0.8 }
        )
      );
    }
    if (!paw && !pad) {
      const h0 = add(mix(ankle, ball, 0.55), [-0.03, 0, -0.03 * side]),
        h1 = add(ball, [-0.15 * T, 0.0, -0.03 * side]);
      F.limb(h0, h1, 0.045 * T, 0.032 * T, { bone: b2, k: 0.03, ...foot });
      C.after.push(() => C.hard.spike(h1, [-0.7, -0.45, 0], 0.1 * T, 0.026 * T, { w: C.on(b2), bend: [0, -0.2, 0] }));
    }
  }
  const R = {
    bones: [b0, b1, b2, b3],
    side,
    fore: !!o.fore,
    J: [hip, knee, ankle, ball],
    pole: o.fore ? -1 : 1,
    foot: o.foot ?? 'claw',
    spread: o.spread ?? 0,
  };
  C.rig.legs.push(R);
  return R;
}

// Spine bones and the torso's long core. pts: hips, two waist joints, chest, neck root.
function spine(C, pts) {
  const n = ['hips', 'sp1', 'sp2', 'chest'];
  let p = -1;
  const b = n.map((k, i) => (p = C.bone(k, p, pts[i])));
  C.rig.spine = b;
  C.rig.neck0 = pts[4];
  return b;
}

const drake = {
  name: 'drake',
  scale: 1,
  tailAt: [-0.18, 1.12, 0],
  tailR: 0.37,
  tailLen: 2.75,
  arm: { at: [0.6, 2.02, 0.42], s: 1.12, down: 0 },
  neck: { r: 0.29, up: [0.42, 0.9], len: 0.74, long: 1.3 },
  back: [
    [-0.3, 1.4],
    [-0.08, 1.72],
    [0.1, 2.04],
    [0.3, 2.36],
  ],
  build(C) {
    const F = C.F;
    const P = [
      [0, 1.18, 0],
      [0.2, 1.44, 0],
      [0.36, 1.72, 0],
      [0.5, 1.98, 0],
      [0.66, 2.24, 0],
    ];
    const [h, a, b, c] = spine(C, P);
    const v = [0.8, -0.6, 0];
    F.ball(add(P[0], [-0.02, -0.02, 0]), [0.39, 0.37, 0.37], { bone: h, k: 0.12, tau: 0.17, s0: 2.75, vent: v });
    F.limb([0.08, 1.12, 0], [0.46, 1.68, 0], 0.39, 0.45, {
      up: SIDE,
      su: 0.98,
      sv: 1.06,
      prev: h,
      bone: a,
      next: b,
      k: 0.12,
      tau: 0.17,
      jr: 0.5,
      s0: 2.7,
      s1: 2.05,
      vent: v,
    });
    F.limb([0.4, 1.64, 0], [0.58, 2.04, 0], 0.45, 0.43, {
      up: SIDE,
      su: 1.06,
      sv: 1.0,
      prev: b,
      bone: c,
      k: 0.12,
      tau: 0.17,
      jr: 0.6,
      s0: 2.05,
      s1: 1.6,
      vent: v,
    });
    F.ball([0.54, 2.1, 0], [0.34, 0.35, 0.42], { dir: [0.5, 0.86, 0], up: SIDE, bone: c, k: 0.12, tau: 0.17, s0: 1.55, vent: v });
    F.limb([-0.18, 1.34, 0], [0.38, 2.26, 0], 0.17, 0.2, {
      up: SIDE,
      su: 1.3,
      prev: h,
      bone: b,
      next: c,
      k: 0.14,
      tau: 0.2,
      jr: 0.5,
    });
    for (const s of [-1, 1]) {
      F.ball([0.83, 1.95, 0.175 * s], [0.13, 0.235, 0.2], {
        dir: [1, -0.2, 0.25 * s],
        bone: c,
        k: 0.055,
        tau: 0.14,
        s0: 1.7,
        vent: v,
      });
      F.ball([0.36, 2.0, 0.3 * s], [0.34, 0.19, 0.16], { dir: [0.5, 0.86, 0], bone: c, k: 0.08, tau: 0.14 });
      F.ball([0.26, 1.52, 0.33 * s], [0.26, 0.13, 0.12], { dir: [0.45, 0.9, 0], bone: b, prev: a, k: 0.08, tau: 0.15 });
    }
    for (const s of [-1, 1])
      leg(
        C,
        'leg',
        h,
        s,
        [
          [0.02, 1.12, 0.31],
          [0.38, 0.76, 0.43],
          [-0.07, 0.4, 0.44],
          [0.13, 0.08, 0.46],
        ],
        { foot: 'claw', thick: 1.36, toe: 0.22 }
      );
  },
};

const brute = {
  name: 'brute',
  scale: 1.06,
  tailAt: [-0.14, 1.02, 0],
  tailR: 0.16,
  tailLen: 1.7,
  arm: { at: [0.08, 1.98, 0.68], s: 1.46, down: 0.25 },
  neck: { r: 0.29, up: [0.62, 0.78], len: 0.36, long: 1.12 },
  back: [
    [-0.22, 1.3],
    [-0.26, 1.64],
    [-0.24, 1.98],
    [-0.02, 2.28],
  ],
  build(C) {
    const F = C.F;
    const P = [
      [0, 1.05, 0],
      [0.02, 1.32, 0],
      [0.04, 1.6, 0],
      [0.05, 1.9, 0],
      [0.18, 2.17, 0],
    ];
    const [h, a, b, c] = spine(C, P);
    const v = [1, -0.1, 0];
    F.ball([0.0, 1.03, 0], [0.31, 0.28, 0.35], { bone: h, k: 0.1, tau: 0.15, s0: 2.8, vent: v });
    F.limb([0.02, 1.08, 0], [0.03, 1.66, 0], 0.32, 0.35, {
      up: SIDE,
      su: 1.12,
      sv: 0.98,
      prev: h,
      bone: a,
      next: b,
      k: 0.1,
      tau: 0.17,
      jr: 0.5,
      s0: 2.7,
      s1: 2.1,
      vent: v,
    });
    F.ball([0.05, 1.84, 0], [0.4, 0.58, 0.4], { dir: UP, up: SIDE, bone: c, k: 0.12, tau: 0.17, s0: 1.85, vent: v });
    F.limb([0.02, 1.62, 0], [0.04, 2.02, 0], 0.33, 0.34, {
      up: SIDE,
      su: 1.42,
      sv: 1.0,
      prev: b,
      bone: c,
      k: 0.1,
      tau: 0.15,
      jr: 0.6,
      s0: 2.1,
      s1: 1.6,
      vent: v,
    });
    F.ball([-0.16, 2.06, 0], [0.3, 0.46, 0.28], { dir: [0.3, 1, 0], up: SIDE, bone: c, k: 0.14, tau: 0.17 });
    for (const s of [-1, 1]) {
      F.ball([0.345, 1.89, 0.225 * s], [0.14, 0.205, 0.25], {
        dir: [1, -0.05, 0.22 * s],
        up: [0, 1, -0.2 * s],
        bone: c,
        k: 0.035,
        tau: 0.14,
        s0: 1.7,
        vent: v,
      });
      F.ball([-0.07, 1.7, 0.46 * s], [0.31, 0.14, 0.19], {
        dir: [0.1, 1, 0.22 * s],
        up: SIDE,
        bone: c,
        prev: b,
        k: 0.08,
        tau: 0.14,
      });
      F.limb([0.08, 2.2, 0.1 * s], [0.04, 2.08, 0.58 * s], 0.2, 0.17, { bone: c, k: 0.1, tau: 0.15 });
      for (let i = 0; i < 3; i++)
        F.ball([0.325 - i * 0.004, 1.6 - i * 0.155, 0.085 * s], [0.055, 0.075, 0.088], {
          bone: i === 0 ? b : i === 1 ? a : a,
          k: 0.03,
          tau: 0.15,
          s0: 2.1 + i * 0.2,
          vent: v,
        });
      F.ball([0.12, 1.36, 0.3 * s], [0.18, 0.09, 0.11], { dir: [0.3, 1, 0], up: SIDE, bone: a, k: 0.06, tau: 0.15 });
    }
    for (const s of [-1, 1])
      leg(
        C,
        'leg',
        h,
        s,
        [
          [0.0, 1.03, 0.25],
          [0.18, 0.6, 0.38],
          [-0.05, 0.2, 0.4],
          [0.13, 0.08, 0.42],
        ],
        { foot: C.recipe.head === 'bull' ? 'hoof' : 'pad', thick: 1.46, toe: 0.2 }
      );
  },
};

const beast = {
  name: 'beast',
  scale: 1.2,
  tailAt: [-0.98, 1.22, 0],
  tailR: 0.16,
  tailLen: 1.75,
  arm: { at: [0.4, 1.56, 0.28], s: 0.98, down: -0.6 },
  neck: { r: 0.29, up: [0.72, 0.7], len: 0.62, long: 1.2 },
  back: [
    [-0.86, 1.46],
    [-0.36, 1.5],
    [0.14, 1.52],
    [0.6, 1.66],
  ],
  build(C) {
    const F = C.F;
    const P = [
      [-0.8, 1.2, 0],
      [-0.4, 1.23, 0],
      [0.02, 1.2, 0],
      [0.44, 1.22, 0],
      [0.76, 1.44, 0],
    ];
    const [h, a, b, c] = spine(C, P);
    const v = [0.1, -1, 0];
    F.ball([-0.82, 1.18, 0], [0.3, 0.29, 0.265], { bone: h, k: 0.12, tau: 0.17, s0: 2.8, vent: v });
    F.limb([-0.74, 1.19, 0], [-0.02, 1.18, 0], 0.265, 0.32, {
      up: UP,
      su: 1.05,
      sv: 0.92,
      prev: h,
      bone: a,
      next: b,
      k: 0.12,
      tau: 0.17,
      jr: 0.5,
      s0: 2.7,
      s1: 2.1,
      vent: v,
    });
    F.limb([-0.06, 1.16, 0], [0.46, 1.17, 0], 0.33, 0.375, {
      up: UP,
      su: 1.12,
      sv: 0.88,
      prev: b,
      bone: c,
      k: 0.12,
      tau: 0.17,
      jr: 0.6,
      s0: 2.1,
      s1: 1.6,
      vent: v,
    });
    F.ball([0.52, 1.2, 0], [0.34, 0.42, 0.33], { dir: [0.8, 0.35, 0], bone: c, k: 0.12, tau: 0.17, s0: 1.55, vent: v });
    F.ball([0.8, 1.2, 0], [0.15, 0.25, 0.23], { dir: [1, 0.2, 0], bone: c, k: 0.09, tau: 0.15, s0: 1.5, vent: [0.8, -0.5, 0] });
    F.limb([-0.78, 1.36, 0], [0.52, 1.44, 0], 0.09, 0.13, {
      up: SIDE,
      su: 1.4,
      prev: h,
      bone: b,
      next: c,
      k: 0.14,
      tau: 0.2,
      jr: 0.5,
    });
    for (const s of [-1, 1])
      F.ball([0.46, 1.32, 0.245 * s], [0.22, 0.3, 0.12], { dir: [0.45, 0.3, 0], bone: c, k: 0.08, tau: 0.15 });
    for (const s of [-1, 1])
      leg(
        C,
        'hind',
        h,
        s,
        [
          [-0.8, 1.13, 0.19],
          [-0.52, 0.76, 0.3],
          [-0.95, 0.42, 0.29],
          [-0.79, 0.075, 0.3],
        ],
        { foot: C.recipe.head === 'unicorn' ? 'hoof' : 'paw', thick: 1.18 }
      );
    for (const s of [-1, 1])
      leg(
        C,
        'fore',
        c,
        s,
        [
          [0.52, 1.16, 0.25],
          [0.34, 0.76, 0.32],
          [0.46, 0.34, 0.31],
          [0.54, 0.075, 0.32],
        ],
        { fore: true, foot: 'paw', thick: 1.26 }
      );
  },
};

const serpent = {
  name: 'serpent',
  scale: 1.04,
  tailAt: [-0.12, 0.4, 0],
  tailR: 0.4,
  tailLen: 4.3,
  ground: true,
  arm: { at: [0.2, 1.94, 0.44], s: 1.14, down: 0.05 },
  neck: { r: 0.29, up: [0.45, 0.88], len: 0.7, long: 1.3 },
  back: [
    [-0.42, 0.95],
    [-0.42, 1.35],
    [-0.24, 1.76],
    [0.02, 2.12],
  ],
  build(C) {
    const F = C.F;
    const P = [
      [0.02, 0.4, 0],
      [-0.1, 0.86, 0],
      [-0.06, 1.32, 0],
      [0.12, 1.76, 0],
      [0.32, 2.1, 0],
    ];
    const [h, a, b, c] = spine(C, P);
    const v = [1, -0.12, 0];
    F.ball([0.0, 0.39, 0], [0.43, 0.385, 0.4], { bone: h, k: 0.1, tau: 0.2, s0: 3.2, vent: [0.8, -0.7, 0] });
    F.limb([0.0, 0.42, 0], [-0.1, 0.9, 0], 0.41, 0.38, {
      up: SIDE,
      prev: h,
      bone: a,
      next: b,
      k: 0.12,
      tau: 0.2,
      jr: 0.5,
      s0: 3.1,
      s1: 2.6,
      vent: v,
    });
    F.limb([-0.1, 0.88, 0], [-0.05, 1.36, 0], 0.38, 0.375, {
      up: SIDE,
      su: 1.02,
      prev: a,
      bone: b,
      next: c,
      k: 0.12,
      tau: 0.2,
      jr: 0.5,
      s0: 2.6,
      s1: 2.1,
      vent: v,
    });
    F.limb([-0.05, 1.34, 0], [0.14, 1.84, 0], 0.375, 0.4, {
      up: SIDE,
      su: 1.18,
      prev: b,
      bone: c,
      k: 0.12,
      tau: 0.17,
      jr: 0.6,
      s0: 2.1,
      s1: 1.6,
      vent: v,
    });
    F.ball([0.17, 1.96, 0], [0.32, 0.47, 0.34], { dir: [0.4, 0.9, 0], up: SIDE, bone: c, k: 0.12, tau: 0.17, s0: 1.55, vent: v });
    for (const s of [-1, 1]) {
      F.ball([0.42, 1.88, 0.19 * s], [0.14, 0.22, 0.21], {
        dir: [1, -0.1, 0.25 * s],
        bone: c,
        k: 0.06,
        tau: 0.14,
        s0: 1.7,
        vent: v,
      });
      F.ball([-0.06, 1.84, 0.31 * s], [0.32, 0.17, 0.17], { dir: [0.4, 0.9, 0], bone: c, k: 0.09, tau: 0.14 });
    }
  },
};

export const BODIES = { drake, brute, beast, serpent };
export { curve, norm, lerp, UP, SIDE };
