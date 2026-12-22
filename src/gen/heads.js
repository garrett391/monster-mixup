// Ten heads. Each is sculpted at its own fine grain around the joint where the neck ends, looking along +x.
// Units: a head is roughly 0.8 long before scaling.
import { add, sub, mul, mix, norm, len, lerp, curve, clamp, rng, smooth } from './vec.js';
import { Flesh, Solid } from './sdf.js';
import { rigid } from './geo.js';

export function buildHead(C, kind, J, s, neckBone, opt = {}) {
  const i = opt.id ?? C.rig.heads.length;
  const n = 'head' + i;
  const def = HEADS[kind];
  const head = C.bone(n, neckBone, J),
    hinge = def.hinge ?? [0.1, -0.05, 0];
  const jaw = C.bone('jaw' + i, head, add(J, mul(hinge, s)));
  const f = opt.face ?? 1;
  const part = 10 + i;
  const d = (v) => [v[0] * f, v[1], v[2] * f];
  const snout = def.snout ?? 1;
  const p = (v) => add(J, mul(d(v[0] > 0.2 ? [0.2 + (v[0] - 0.2) * snout, v[1], v[2]] : v), s));
  const JF = new Flesh();
  const R = rng(77 + i * 13);
  const o2 = (o, b) => ({
    part,
    bone: b,
    tau: 0.045 * s,
    ...o,
    ...(f < 0 ? { dir: d(o.dir ?? [1, 0, 0]), up: o.up && d(o.up), vent: o.vent && d(o.vent) } : {}),
    k: (o.k ?? 0.05) * s,
    bulge: (o.bulge ?? 0) * s,
  });
  const sc = (r) => (Array.isArray(r) ? r.map((x) => x * s) : r * s);
  let M = { x: 0.16, y: -0.055, amp: 0, freq: 6, phase: 0, arch: 0 };
  const H = {
    s,
    head,
    jaw,
    R,
    p,
    d,
    C,
    i,
    small: opt.small,
    skin: C.recipe.skin,
    ball: (c, r, o = {}) => C.F.ball(p(c), sc(r), o2(o, o.bone ?? head)),
    limb: (a, b, ra, rb, o = {}) => C.F.limb(p(a), p(b), ra * s, rb * s, o2(o, o.bone ?? head)),
    jball: (c, r, o = {}) => JF.ball(p(c), sc(r), { ...o2(o, o.bone ?? jaw), part: 0 }),
    jlimb: (a, b, ra, rb, o = {}) => JF.limb(p(a), p(b), ra * s, rb * s, { ...o2(o, o.bone ?? jaw), part: 0 }),
    both: (f) => {
      f(1);
      f(-1);
    },
    lip: (x, z = 0) => M.y - M.amp * Math.sin((x - M.x) * M.freq + M.phase) - M.arch * z * z,
    mouth: (m) => {
      M = { ...M, ...m };
      const at = p([M.x + 0.36, M.y - 0.16, 0]);
      const q = (up, y, sg, st) => [
        p([M.x, y, 0]),
        d([1, 0, 0]),
        [0, up, 0],
        {
          start: st * s,
          amp: M.amp * s * sg,
          freq: M.freq / s,
          phase: M.phase,
          arch: (M.arch / s) * sg,
          at,
          reach: (M.reach ?? 0.44) * s,
          k: 0.02 * s,
          mouth: 1,
        },
      ];
      C.F.slab(...q(-1, M.y, 1, 0));
      JF.slab(...q(1, M.y - (M.gap ?? 0.012), -1, -0.05));
    },
    eye: (c, r, o = {}) => {
      H.both((sg) => {
        const q = [c[0], c[1], c[2] * sg];
        C.F.ball(p(q), r * s * 1.1, { ...o2({ k: 0.012 }, head), cut: true });
        const g = o.dir ?? [0.55, 0.02, 0.83];
        C.eyes.orb(p(q), r * s, H.d([g[0], g[1], g[2] * sg]), rigid(head), { kind: o.pupil ?? 0, side: sg });
      });
    },
    after: (f) => C.after.push(f),
    // teeth round a jaw. th = 0 is the very front.
    teeth: (o) =>
      H.after(() => {
        const { n, front, back, w, long, r, low } = o;
        const b = rigid(low ? jaw : head);
        for (let k = 0; k <= n; k++) {
          const th = lerp(-1.5708, 1.5708, k / n) * 0.985;
          const cs = Math.pow(Math.max(0, Math.cos(th)), o.sq ?? 0.75),
            sn = Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), 0.8);
          const x = lerp(back, front, cs),
            z = w * sn * (o.taper ? lerp(1, o.taper, cs) : 1);
          const y = H.lip(x, z) + (low ? -0.018 - (M.gap ?? 0) : 0.018);
          const a = Math.abs(th) / 1.5708;
          const big = o.shape ? o.shape(a, k) : 0.75 + 0.35 * Math.sin(k * 2.7);
          if (big <= 0) continue;
          C.teeth.spike(
            p([x, y, z]),
            d([o.lean ?? 0.08, low ? 1 : -1, Math.sign(z) * (low ? 0.16 : 0.12)]),
            long * big * s,
            r * (0.7 + 0.3 * big) * s,
            {
              w: b,
              bend: d([-0.16, 0, 0]),
              segs: 4,
              sides: o.flat ? 4 : 6,
              thin: o.flat ? 0.5 : 1,
              sink: 0.8,
              pow: o.flat ? 1 : 0.8,
            }
          );
        }
      }),
    tongue: (o = {}) =>
      H.after(() => {
        const y = H.lip(M.x) - 0.03;
        const L = o.long ?? 0.36;
        const x = M.x - 0.02;
        const w = o.w ?? 0.055;
        const P = [
          [x, y - 0.02, 0],
          [x + L * 0.5, y + 0.006, 0],
          [x + L, y - 0.004, 0],
        ].map(p);
        C.flesh.sweep(P, (u) => w * s * (u < 0.7 ? 1 : Math.sqrt(Math.max(0, 1 - ((u - 0.7) / 0.3) ** 2)) + 0.02), {
          w: rigid(jaw),
          up: [0, 1, 0],
          thin: 0.32,
          wide: 1,
          segs: 8,
          sides: 8,
        });
        if (o.fork)
          for (const g of [-1, 1])
            C.flesh.sweep(
              [p([x + L * 0.93, y, 0]), p([x + L * 1.12, y + 0.012, 0.012 * g]), p([x + L * 1.3, y + 0.04, 0.05 * g])],
              (u) => 0.009 * s * (1 - u * 0.85),
              { w: rigid(jaw), segs: 4, sides: 5 }
            );
      }),
    horn: (path, r, o = {}) =>
      H.after(() =>
        C.hard.sweep(path.map(p), (u) => r * s * Math.pow(Math.max(0, 1 - u), o.pow ?? 0.7) + 0.001, {
          w: rigid(head),
          segs: 12,
          sides: 9,
          ridges: 0.09,
          rings: 11,
          ...o,
        })
      ),
  };
  def.build(H);
  if (JF.list.length) C.jaws.push({ solid: new Solid(JF.list), s });
  const out = {
    head,
    jaw,
    J,
    s,
    kind,
    hinge,
    open: def.open ?? 26,
    muzzle: def.muzzle ?? [0.6, -0.06, 0],
    reach: def.reach ?? 0.62,
    voice: def.voice,
    aux: H.aux ?? null,
  };
  C.rig.heads.push(out);
  return out;
}

// Tufts or feathers laid in rings round a path, each rooted on the skin.
export function coat(C, geo, path, o) {
  const R = rng(o.seed ?? 5);
  const thin = C.recipe.heads > 3 ? 0.62 : C.recipe.heads > 1 ? 0.8 : 1;
  const rings = Math.round(o.rings * thin),
    per = Math.round(o.per * thin); // many heads share the fur: fewer, wider locks
  for (let r = 0; r < rings; r++) {
    const u = rings === 1 ? 0 : r / (rings - 1);
    const c = curve(path, u),
      t = norm(sub(curve(path, Math.min(1, u + 0.05)), curve(path, Math.max(0, u - 0.05))));
    let up = norm(sub([0, 1, 0], mul(t, t[1])));
    if (Math.abs(t[1]) > 0.97) up = [-1, 0, 0];
    const sd = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
    for (let j = 0; j < per; j++) {
      const a = ((j + (r % 2) * 0.5 + (R() - 0.5) * 0.5) / per) * 6.2832;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      if (o.skip && o.skip(u, a, ca, sa)) continue;
      const out = add(mul(up, ca), mul(sd, sa));
      const hit = C.solid.hit(add(c, mul(out, o.from ?? 0.7)), mul(out, -1), (o.from ?? 0.7) + 0.05);
      if (!hit) continue;
      const L = o.long(u, ca, R) * (0.85 + R() * 0.3),
        W = (o.wide / thin) * (0.85 + R() * 0.3);
      const w = C.solid.weights(hit.p);
      const lean = o.lean(u, ca, sa);
      let d = norm(add(mul(hit.n, o.lift ?? 0.55), lean));
      const g = o.sag ?? 0.35;
      const root = sub(hit.p, mul(hit.n, o.sink ?? 0.02));
      const m = add(root, mul(d, L * 0.5));
      const e = add(add(root, mul(norm(add(d, mul(lean, 0.9))), L)), [0, -g * L * 0.5, 0]);
      geo.leaf([root, m, e], W, {
        w,
        up: hit.n,
        soft: hit.n,
        softK: o.softK ?? 0.62,
        thick: o.thick ?? 0.34,
        sway: o.sway ?? 0.12,
        tint: o.tint ? o.tint(u, ca, R) : 0,
        seed: R(),
        segs: o.segs ?? 4,
        sides: o.sides ?? 5,
        peak: o.peak ?? 0.35,
        root: o.root ?? 0.6,
        tip: o.tip ?? 0.03,
      });
    }
  }
}

const HEADS = {
  dragon: {
    muzzle: [0.7, -0.05, 0],
    hinge: [0.1, -0.06, 0],
    open: 30,
    reach: 0.7,
    voice: 'dragon',
    build(H) {
      H.ball([0.13, 0.05, 0], [0.2, 0.145, 0.155]);
      H.limb([0.18, 0.05, 0], [0.62, -0.005, 0], 0.135, 0.078, { up: [0, 0, 1], su: 1.05, sv: 0.85, k: 0.07 });
      H.ball([0.67, 0.0, 0], [0.085, 0.062, 0.08], { k: 0.04 });
      H.limb([0.34, 0.105, 0], [0.6, 0.05, 0], 0.03, 0.022, { k: 0.04 });
      H.both((z) => {
        H.ball([0.685, 0.045, 0.042 * z], [0.042, 0.03, 0.028], { k: 0.02 });
        H.ball([0.725, 0.045, 0.052 * z], [0.022, 0.012, 0.014], { k: 0.01, cut: true });
        H.limb([0.08, 0.155, 0.085 * z], [0.41, 0.095, 0.092 * z], 0.046, 0.026, { k: 0.03 });
        H.limb([0.4, -0.005, 0.1 * z], [0.08, -0.03, 0.135 * z], 0.04, 0.062, { k: 0.04 });
        H.ball([0.09, -0.07, 0.115 * z], [0.1, 0.1, 0.055], { k: 0.05 });
        H.limb([0.42, -0.028, 0.085 * z], [0.64, -0.03, 0.06 * z], 0.03, 0.026, { k: 0.025 });
      });
      H.ball([-0.04, -0.02, 0], [0.13, 0.15, 0.13], { k: 0.09 });
      H.eye([0.305, 0.062, 0.098], 0.041, { pupil: 1, dir: [0.62, 0.02, 0.78] });
      H.mouth({ x: 0.17, y: -0.052, amp: 0.012, freq: 9, phase: 0.4 });
      H.jlimb([0.14, -0.115, 0], [0.6, -0.108, 0], 0.075, 0.05, {
        up: [0, 0, 1],
        su: 1.35,
        sv: 0.62,
        vent: [0, -1, 0],
        s0: 0.2,
        s1: 0.0,
      });
      H.both((z) => {
        H.jlimb([0.07, -0.1, 0.108 * z], [0.56, -0.098, 0.05 * z], 0.052, 0.036, { k: 0.04 });
        H.jball([0.6, -0.1, 0.02 * z], [0.06, 0.045, 0.045], { k: 0.04 });
      });
      H.teeth({
        n: 17,
        front: 0.7,
        back: 0.24,
        w: 0.092,
        taper: 0.62,
        long: 0.062,
        r: 0.014,
        shape: (a, k) => (a < 0.42 && a > 0.2 ? 1.5 : 0.65 + (0.35 * ((k * 7) % 3)) / 2),
      });
      H.teeth({
        n: 15,
        front: 0.63,
        back: 0.26,
        w: 0.076,
        taper: 0.6,
        long: 0.05,
        r: 0.012,
        low: true,
        shape: (a, k) => (a < 0.36 && a > 0.16 ? 1.55 : 0.7 + (0.3 * ((k * 5) % 3)) / 2),
      });
      H.tongue({ long: 0.36, w: 0.045 });
      H.both((z) => {
        H.horn(
          [
            [0.05, 0.15, 0.085 * z],
            [-0.14, 0.27, 0.13 * z],
            [-0.36, 0.33, 0.17 * z],
            [-0.56, 0.44, 0.15 * z],
          ],
          0.056
        );
        H.horn(
          [
            [0.0, 0.055, 0.14 * z],
            [-0.12, 0.09, 0.21 * z],
            [-0.27, 0.08, 0.25 * z],
          ],
          0.034,
          { ridges: 0.05, rings: 7 }
        );
        H.horn(
          [
            [0.02, -0.06, 0.15 * z],
            [-0.08, -0.08, 0.22 * z],
            [-0.2, -0.12, 0.24 * z],
          ],
          0.028,
          { ridges: 0.04, rings: 6 }
        );
        H.after(() => {
          const b = rigid(H.jaw);
          for (let k = 0; k < 3; k++)
            H.C.hard.spike(
              H.p([0.52 - k * 0.13, -0.135, (0.03 + k * 0.022) * z]),
              [-0.5, -1, 0.3 * z],
              (0.05 + k * 0.012) * H.s,
              0.014 * H.s,
              { w: b, segs: 4, sides: 5 }
            );
        });
      });
      H.after(() => {
        for (let k = 0; k < 3; k++)
          H.C.hard.spike(H.p([0.6 - k * 0.09, 0.066 + k * 0.022, 0]), [-0.35, 1, 0], (0.035 + k * 0.008) * H.s, 0.015 * H.s, {
            w: rigid(H.head),
            segs: 4,
            sides: 6,
          });
      });
    },
  },

  lion: {
    muzzle: [0.56, -0.08, 0],
    hinge: [0.1, -0.07, 0],
    open: 32,
    reach: 0.56,
    voice: 'lion',
    build(H) {
      H.ball([0.12, 0.08, 0], [0.205, 0.175, 0.185]);
      H.limb([0.2, 0.11, 0], [0.47, 0.035, 0], 0.105, 0.068, { up: [0, 0, 1], su: 1.05, sv: 0.9, k: 0.06 });
      H.ball([0.535, 0.022, 0], [0.05, 0.036, 0.062], { k: 0.02, dark: 2.6, tau: 0.014 });
      H.ball([-0.05, 0.0, 0], [0.16, 0.19, 0.18], { k: 0.09 });
      H.both((z) => {
        H.ball([0.45, -0.045, 0.062 * z], [0.098, 0.074, 0.078], { k: 0.016, vent: [1, -0.4, 0], vw: 0.2, s0: 0 });
        H.ball([0.565, 0.018, 0.026 * z], [0.02, 0.011, 0.014], { k: 0.008, cut: true });
        H.limb([0.335, 0.128, 0.04 * z], [0.22, 0.172, 0.135 * z], 0.046, 0.042, { k: 0.028 });
        H.ball([0.2, -0.03, 0.125 * z], [0.12, 0.1, 0.07], { k: 0.05 });
        H.ball([0.325, 0.022, 0.112 * z], [0.08, 0.05, 0.05], { k: 0.03 });
        H.ball([0.02, 0.235, 0.155 * z], [0.03, 0.078, 0.066], { dir: [0.8, 0.1, 0.55 * z], k: 0.03, bone: H.head });
        H.ball([0.052, 0.24, 0.172 * z], [0.025, 0.05, 0.042], { dir: [0.8, 0.1, 0.55 * z], k: 0.012, cut: true });
      });
      H.eye([0.305, 0.088, 0.092], 0.033, { pupil: 0, dir: [0.82, 0.0, 0.57] });
      H.mouth({ x: 0.18, y: -0.085, amp: -0.016, freq: 8, phase: 0.2, reach: 0.4 });
      H.jlimb([0.12, -0.14, 0], [0.43, -0.135, 0], 0.075, 0.056, {
        up: [0, 0, 1],
        su: 1.3,
        sv: 0.7,
        vent: [0.3, -1, 0],
        s0: 0,
        vw: 0.0,
      });
      H.both((z) => H.jlimb([0.08, -0.12, 0.1 * z], [0.42, -0.125, 0.032 * z], 0.05, 0.04, { k: 0.04 }));
      H.jball([0.46, -0.145, 0], [0.055, 0.05, 0.055], { k: 0.04, vent: [1, 0, 0], s0: 0 });
      H.teeth({
        n: 13,
        front: 0.515,
        back: 0.26,
        w: 0.075,
        taper: 0.8,
        long: 0.105,
        r: 0.02,
        shape: (a) => (a > 0.28 && a < 0.5 ? 1.05 : a < 0.28 ? 0.24 : 0.36),
      });
      H.teeth({
        n: 13,
        front: 0.485,
        back: 0.26,
        w: 0.066,
        taper: 0.75,
        long: 0.085,
        r: 0.018,
        low: true,
        shape: (a) => (a > 0.22 && a < 0.42 ? 1.05 : a < 0.22 ? 0.24 : 0.34),
      });
      H.tongue({ long: 0.3, w: 0.052 });
      H.after(() => {
        const C = H.C,
          p = H.p,
          s = H.s;
        const neck = C.neckPath(H.i);
        const ax = [p([0.12, 0.05, 0]), p([-0.04, 0.0, 0]), ...neck];
        coat(C, C.soft, ax, {
          seed: 3 + H.i,
          rings: 13,
          per: 27,
          from: 0.62 * s,
          wide: 0.036 * s,
          thick: 0.42,
          sag: 0.5,
          lift: 0.72,
          sway: 0.16,
          segs: 5,
          sides: 4,
          peak: 0.25,
          root: 0.8,
          long: (u, c) => (0.23 + 0.16 * Math.sin(Math.min(1, u * 1.3) * 3.1) + (c < 0 ? 0.13 * -c : 0.02)) * s,
          lean: (u, c) => [-0.75 + u * 0.1, -0.35 - (c < 0 ? 0.4 : 0), 0],
          tint: (u, c, R) => clamp(0.25 + u * 0.7 + (R() - 0.5) * 0.5, 0, 1),
          skip: (u, a, c) => (u < 0.1 && c < -0.45) || (u < 0.16 && c > 0.25),
        });
        for (let k = 0; k < 16; k++) {
          const a = (k / 15 - 0.5) * 2.4,
            r = H.R();
          C.soft.leaf(
            [
              p([0.44 - r * 0.1, -0.165, 0.05 * Math.sin(a)]),
              p([0.43 - r * 0.12, -0.205, 0.07 * Math.sin(a)]),
              p([0.38 - r * 0.12, -0.24 - 0.03 * r, 0.065 * Math.sin(a)]),
            ],
            0.02 * s,
            { w: rigid(H.jaw), sway: 0.05, tint: 0.4 + r * 0.4, seed: r, thick: 0.5, soft: [0.3, -0.8, 0], softK: 0.6, sides: 4 }
          );
        }
      });
    },
  },

  serpent: {
    muzzle: [0.62, -0.03, 0],
    hinge: [0.06, -0.035, 0],
    open: 44,
    reach: 0.62,
    voice: 'serpent',
    build(H) {
      H.ball([0.13, 0.03, 0], [0.23, 0.115, 0.175]);
      H.limb([0.22, 0.03, 0], [0.56, 0.0, 0], 0.115, 0.072, { up: [0, 0, 1], su: 1.2, sv: 0.78, k: 0.06 });
      H.ball([0.6, 0.0, 0], [0.065, 0.05, 0.075], { k: 0.04 });
      H.both((z) => {
        H.ball([0.635, 0.026, 0.045 * z], [0.014, 0.009, 0.01], { k: 0.008, cut: true });
        H.limb([0.12, 0.115, 0.095 * z], [0.44, 0.07, 0.088 * z], 0.038, 0.02, { k: 0.025 });
        H.ball([0.05, -0.02, 0.13 * z], [0.13, 0.085, 0.06], { k: 0.05 });
        H.limb([0.18, -0.02, 0.14 * z], [0.54, -0.022, 0.075 * z], 0.03, 0.022, { k: 0.02 });
      });
      H.eye([0.335, 0.05, 0.105], 0.036, { pupil: 1, dir: [0.6, 0.05, 0.8] });
      H.mouth({ x: 0.11, y: -0.034, amp: 0.008, freq: 8, phase: 0.0, reach: 0.46 });
      H.jlimb([0.1, -0.075, 0], [0.56, -0.07, 0], 0.07, 0.048, {
        up: [0, 0, 1],
        su: 1.5,
        sv: 0.55,
        vent: [0, -1, 0],
        s0: 0.2,
        s1: 0,
      });
      H.both((z) => H.jlimb([0.04, -0.07, 0.12 * z], [0.54, -0.066, 0.055 * z], 0.042, 0.03, { k: 0.04 }));
      if (!H.small) {
        // the hood: broad, thin, on the neck behind the head
        const nb = H.C.rig.necks.length ? H.C.neckBones(H.i).at(-1) : H.head;
        H.ball([-0.1, -0.16, 0], [0.36, 0.075, 0.34], {
          dir: [0.28, 1, 0],
          up: [1, -0.28, 0],
          bone: nb,
          k: 0.09,
          tau: 0.09,
          vent: [1, 0.1, 0],
          s0: 0.35,
          vw: 0.45,
          part: 10 + H.i,
        });
        H.both((z) =>
          H.ball([-0.1, -0.12, 0.17 * z], [0.24, 0.05, 0.15], {
            dir: [0.28, 1, 0.1 * z],
            up: [1, -0.28, 0.15 * z],
            bone: nb,
            k: 0.07,
            tau: 0.09,
            vent: [1, 0.1, 0],
            s0: 0.35,
            vw: 0.45,
          })
        );
      }
      H.after(() => {
        for (const z of [-1, 1]) {
          H.C.teeth.spike(H.p([0.52, H.lip(0.52) + 0.012, 0.05 * z]), H.d([0.12, -1, 0.05 * z]), 0.15 * H.s, 0.019 * H.s, {
            w: rigid(H.head),
            bend: H.d([-0.3, 0, 0]),
            segs: 6,
          });
          H.C.teeth.spike(H.p([0.49, H.lip(0.49) - 0.025, 0.045 * z]), H.d([0.05, 1, 0.1 * z]), 0.045 * H.s, 0.011 * H.s, {
            w: rigid(H.jaw),
            segs: 4,
          });
        }
      });
      H.teeth({ n: 11, front: 0.5, back: 0.2, w: 0.085, taper: 0.8, long: 0.03, r: 0.008, low: true });
      H.tongue({ long: 0.44, w: 0.022, fork: true });
      H.after(() => {
        for (const z of [-1, 1])
          for (let k = 0; k < 4; k++)
            H.C.hard.spike(
              H.p([0.36 - k * 0.075, 0.098 + k * 0.012, (0.088 + k * 0.006) * z]),
              H.d([-0.7, 0.8, 0.35 * z]),
              (0.05 + k * 0.012) * H.s,
              0.017 * H.s,
              { w: rigid(H.head), segs: 4, sides: 6 }
            );
      });
    },
  },

  bull: {
    muzzle: [0.48, -0.13, 0],
    hinge: [0.1, -0.1, 0],
    open: 22,
    reach: 0.55,
    voice: 'bull',
    snout: 0.78,
    build(H) {
      H.ball([0.1, 0.09, 0], [0.205, 0.19, 0.185]);
      H.limb([0.17, 0.07, 0], [0.44, -0.055, 0], 0.155, 0.125, { up: [0, 0, 1], su: 0.98, sv: 1.0, k: 0.06 });
      H.ball([0.505, -0.078, 0], [0.09, 0.095, 0.135], { k: 0.04, dark: 0.9 });
      H.ball([-0.08, 0.02, 0], [0.17, 0.21, 0.19], { k: 0.09 });
      H.limb([-0.02, 0.245, -0.12], [-0.02, 0.245, 0.12], 0.06, 0.06, { k: 0.05 });
      H.both((z) => {
        H.ball([0.575, -0.05, 0.068 * z], [0.032, 0.03, 0.026], { k: 0.014, cut: true });
        H.ball([0.562, -0.045, 0.082 * z], [0.038, 0.042, 0.034], { k: 0.018, dark: 0.9 });
        H.limb([0.12, 0.2, 0.11 * z], [0.34, 0.095, 0.115 * z], 0.05, 0.034, { k: 0.03 });
        H.ball([0.14, -0.05, 0.13 * z], [0.15, 0.12, 0.06], { k: 0.05 });
        H.limb([0.36, -0.01, 0.105 * z], [0.2, 0.0, 0.14 * z], 0.03, 0.045, { k: 0.04 });
        H.limb([0.0, 0.16, 0.19 * z], [-0.05, 0.11, 0.38 * z], 0.05, 0.022, {
          up: [1, 0, 0],
          su: 0.45,
          sv: 1.15,
          bulge: 0.02,
          k: 0.03,
        });
        H.limb([0.035, 0.16, 0.22 * z], [-0.01, 0.12, 0.36 * z], 0.03, 0.012, {
          up: [1, 0, 0],
          su: 0.5,
          sv: 1.1,
          k: 0.012,
          cut: true,
        });
      });
      H.eye([0.29, 0.082, 0.122], 0.034, { pupil: 2, dir: [0.62, 0.0, 0.78] });
      H.mouth({ x: 0.24, y: -0.155, amp: 0.0, reach: 0.4 });
      H.jlimb([0.14, -0.185, 0], [0.45, -0.2, 0], 0.09, 0.078, { up: [0, 0, 1], su: 1.15, sv: 0.75, dark: 0.15 });
      H.jball([0.5, -0.2, 0], [0.065, 0.055, 0.095], { k: 0.04, dark: 0.8 });
      H.both((z) => H.jlimb([0.09, -0.14, 0.105 * z], [0.44, -0.185, 0.06 * z], 0.062, 0.05, { k: 0.04 }));
      H.teeth({ n: 9, front: 0.535, back: 0.32, w: 0.095, long: 0.035, r: 0.02, low: true, flat: true, shape: () => 1 });
      H.teeth({ n: 9, front: 0.55, back: 0.32, w: 0.105, long: 0.028, r: 0.02, flat: true, shape: () => 1 });
      H.tongue({ long: 0.3, w: 0.055 });
      H.both((z) =>
        H.horn(
          [
            [0.02, 0.23, 0.1 * z],
            [-0.02, 0.27, 0.32 * z],
            [0.06, 0.4, 0.5 * z],
            [0.26, 0.58, 0.47 * z],
          ],
          0.082,
          { segs: 16, sides: 10, rings: 13, ridges: 0.07, pow: 0.62 }
        )
      );
      H.after(() => {
        // nose ring and forelock
        const C = H.C,
          p = H.p,
          s = H.s;
        const R2 = [];
        for (let k = 0; k <= 20; k++) {
          const a = (k / 20) * 6.2832;
          R2.push(p([0.592, -0.145 - 0.058 * Math.cos(a), 0.056 * Math.sin(a)]));
        }
        C.metal.sweep(R2, () => 0.0125 * s, { raw: true, segs: 20, sides: 7, w: rigid(H.head) });
        for (let k = 0; k < 64; k++) {
          const a = H.R(),
            b = H.R() - 0.5;
          const x = 0.02 + a * 0.2,
            z = b * 0.2;
          const r = C.solid.hit(p([x + 0.1, 0.6, z]), [-0.15, -1, 0], 1.2);
          if (!r) continue;
          const L = (0.09 + H.R() * 0.07) * s;
          C.soft.leaf(
            [
              sub(r.p, mul(r.n, 0.01)),
              add(r.p, mul(norm(add(r.n, [0.5, 0, b])), L * 0.6)),
              add(r.p, add(mul(norm([1, -0.1, b * 1.6]), L * 1.2), [0, -0.03 * s, 0])),
            ],
            0.016 * s,
            {
              w: rigid(H.head),
              up: r.n,
              soft: r.n,
              softK: 0.6,
              thick: 0.5,
              sway: 0.03,
              sides: 4,
              tint: 0.4 + H.R() * 0.5,
              seed: H.R(),
            }
          );
        }
      });
    },
  },

  eagle: {
    muzzle: [0.56, -0.02, 0],
    hinge: [0.16, -0.03, 0],
    open: 26,
    reach: 0.56,
    voice: 'eagle',
    build(H) {
      H.ball([0.1, 0.06, 0], [0.205, 0.165, 0.155]);
      H.limb([0.14, 0.05, 0], [0.32, 0.04, 0], 0.13, 0.098, { up: [0, 0, 1], su: 0.92, sv: 0.98, k: 0.06 });
      H.ball([-0.06, -0.02, 0], [0.15, 0.17, 0.15], { k: 0.09 });
      H.both((z) => {
        H.limb([0.06, 0.155, 0.1 * z], [0.35, 0.095, 0.078 * z], 0.042, 0.026, { k: 0.02 });
        H.ball([0.14, -0.03, 0.1 * z], [0.12, 0.09, 0.06], { k: 0.05 });
      });
      H.eye([0.255, 0.078, 0.092], 0.04, { pupil: 0, dir: [0.6, 0.0, 0.8] });
      H.after(() => {
        const C = H.C,
          p = H.p,
          s = H.s;
        const w = rigid(H.head),
          j = rigid(H.jaw);
        C.beak.sweep(
          [
            [0.23, 0.045, 0],
            [0.37, 0.064, 0],
            [0.47, 0.034, 0],
            [0.525, -0.035, 0],
            [0.515, -0.125, 0],
          ].map(p),
          (u) => s * (u < 0.1 ? 0.084 : 0.084 * Math.pow(Math.max(0, 1 - (u - 0.1) / 0.9), 0.95)) + 0.001,
          { w, up: [0, 1, 0], thin: 0.92, wide: 0.72, segs: 18, sides: 14 }
        );
        C.beak.sweep(
          [
            [0.22, -0.045, 0],
            [0.36, -0.052, 0],
            [0.49, -0.07, 0],
          ].map(p),
          (u) => s * 0.07 * Math.pow(Math.max(0, 1 - u), 0.6) + 0.001,
          { w: j, up: [0, 1, 0], thin: 0.5, wide: 0.86, segs: 10, sides: 12 }
        );
        for (const z of [-1, 1]) C.eyes.orb(p([0.375, 0.083, 0.058 * z]), 0.013 * s, [0, 0, z], w, { kind: 3 });
        const neck = C.neckPath(H.i);
        const ax = [p([0.22, 0.045, 0]), p([0.08, 0.04, 0]), p([-0.08, -0.04, 0]), ...neck];
        coat(C, C.soft, ax, {
          seed: 11 + H.i,
          rings: 19,
          per: 25,
          from: 0.6 * s,
          wide: 0.03 * s,
          thick: 0.2,
          sag: 0.06,
          lift: 0.42,
          sway: 0.05,
          peak: 0.55,
          root: 0.5,
          tip: 0.2,
          segs: 4,
          sides: 4,
          sink: 0.004,
          long: (u) => (0.075 + 0.15 * u) * s,
          lean: () => [-0.9, -0.3, 0],
          tint: (u, c, R) => clamp(1.12 - u * 1.25 + (R() - 0.5) * 0.3, 0, 1),
        });
        for (let k = 0; k < 11; k++) {
          const a = (k / 10 - 0.5) * 2.0;
          C.soft.leaf(
            [
              p([-0.02, 0.17, 0.1 * Math.sin(a)]),
              p([-0.18, 0.27 + 0.03 * Math.cos(a), 0.16 * Math.sin(a)]),
              p([-0.36, 0.3 + 0.05 * Math.cos(a), 0.2 * Math.sin(a)]),
            ],
            0.032 * s,
            { w, up: [0.3, 1, 0], thick: 0.16, sway: 0.08, tint: 0.35 + 0.4 * H.R(), seed: H.R(), peak: 0.55 }
          );
        }
      });
      H.after(() =>
        H.C.flesh.sweep(
          [
            [0.2, -0.045, 0],
            [0.32, -0.03, 0],
            [0.42, -0.035, 0],
          ].map(H.p),
          (u) => 0.028 * H.s * Math.sqrt(1 - u * 0.9),
          { w: rigid(H.jaw), thin: 0.4, segs: 5, sides: 7 }
        )
      );
    },
  },

  wolf: {
    muzzle: [0.58, -0.06, 0],
    hinge: [0.09, -0.065, 0],
    open: 32,
    reach: 0.6,
    voice: 'wolf',
    build(H) {
      H.ball([0.11, 0.07, 0], [0.19, 0.15, 0.16]);
      H.limb([0.2, 0.06, 0], [0.52, 0.0, 0], 0.112, 0.07, { up: [0, 0, 1], su: 1.0, sv: 0.92, k: 0.06 });
      H.ball([0.585, 0.02, 0], [0.042, 0.036, 0.046], { k: 0.016, dark: 2.6, tau: 0.012 });
      H.ball([-0.05, 0.0, 0], [0.15, 0.17, 0.16], { k: 0.09 });
      H.both((z) => {
        H.ball([0.61, 0.02, 0.026 * z], [0.014, 0.009, 0.01], { k: 0.006, cut: true });
        H.limb([0.12, 0.158, 0.115 * z], [0.35, 0.098, 0.062 * z], 0.046, 0.032, { k: 0.026 });
        H.ball([0.14, -0.03, 0.14 * z], [0.15, 0.11, 0.075], { k: 0.05 });
        H.limb([0.34, -0.018, 0.075 * z], [0.54, -0.022, 0.048 * z], 0.045, 0.038, { k: 0.02, vent: [0, -0.2, z], s0: 0 });
        H.limb([0.01, 0.16, 0.115 * z], [-0.03, 0.41, 0.17 * z], 0.1, 0.016, {
          up: [0.85, 0.2, 0.5 * z],
          su: 0.4,
          sv: 1.05,
          k: 0.03,
        });
        H.limb([0.055, 0.19, 0.135 * z], [0.0, 0.365, 0.178 * z], 0.066, 0.01, {
          up: [0.85, 0.2, 0.5 * z],
          su: 0.5,
          sv: 0.95,
          k: 0.012,
          cut: true,
        });
      });
      H.eye([0.295, 0.074, 0.092], 0.031, { pupil: 0, dir: [0.74, 0.0, 0.67] });
      H.mouth({ x: 0.16, y: -0.055, amp: 0.012, freq: 8, phase: 0.6, reach: 0.46 });
      H.jlimb([0.12, -0.115, 0], [0.5, -0.1, 0], 0.066, 0.046, {
        up: [0, 0, 1],
        su: 1.2,
        sv: 0.7,
        vent: [0, -1, 0],
        s0: 0,
        vw: 0.2,
      });
      H.both((z) => H.jlimb([0.07, -0.1, 0.095 * z], [0.49, -0.094, 0.034 * z], 0.048, 0.034, { k: 0.04 }));
      H.teeth({
        n: 17,
        front: 0.578,
        back: 0.24,
        w: 0.088,
        taper: 0.5,
        long: 0.085,
        r: 0.015,
        shape: (a, k) => (a > 0.2 && a < 0.36 ? 1.1 : a < 0.2 ? 0.3 : 0.42 + (k % 2) * 0.12),
      });
      H.teeth({
        n: 17,
        front: 0.535,
        back: 0.24,
        w: 0.075,
        taper: 0.5,
        long: 0.07,
        r: 0.013,
        low: true,
        shape: (a, k) => (a > 0.18 && a < 0.34 ? 1.1 : a < 0.18 ? 0.3 : 0.4 + (k % 2) * 0.12),
      });
      H.tongue({ long: 0.34, w: 0.044 });
      H.after(() => {
        const C = H.C,
          p = H.p,
          s = H.s;
        const ax = [p([0.1, 0.02, 0]), p([-0.05, -0.02, 0]), ...C.neckPath(H.i)];
        coat(C, C.soft, ax, {
          seed: 21 + H.i,
          rings: 13,
          per: 26,
          from: 0.6 * s,
          wide: 0.027 * s,
          thick: 0.42,
          sag: 0.22,
          lift: 0.5,
          sway: 0.09,
          segs: 4,
          sides: 4,
          peak: 0.22,
          root: 0.85,
          long: (u, c) => (0.16 + 0.08 * Math.sin(u * 3)) * s * (c < 0 ? 1.15 : 1),
          lean: () => [-0.95, -0.25, 0],
          tint: (u, c, R) => clamp(0.35 - c * 0.35 + (R() - 0.5) * 0.4, 0, 1),
          skip: (u, a, c) => (u < 0.16 && c > 0.3) || (u < 0.3 && c < -0.1),
        });
      });
    },
  },

  shark: {
    muzzle: [0.52, -0.1, 0],
    hinge: [0.14, -0.075, 0],
    open: 34,
    reach: 0.55,
    voice: 'shark',
    snout: 0.76,
    build(H) {
      H.limb([-0.06, 0.02, 0], [0.6, 0.06, 0], 0.215, 0.118, {
        up: [0, 0, 1],
        su: 1.0,
        sv: 0.92,
        bulge: 0.03,
        bpos: 0.4,
        k: 0.09,
        vent: [0, -1, 0],
        vw: 0.1,
        s0: 0,
      });
      H.ball([0.69, 0.055, 0], [0.12, 0.078, 0.1], { k: 0.06, vent: [0, -1, 0], vw: 0.05, s0: 0 });
      H.both((z) => {
        H.ball([0.76, 0.035, 0.05 * z], [0.012, 0.008, 0.014], { k: 0.006, cut: true });
        H.limb([0.26, 0.145, 0.095 * z], [0.52, 0.12, 0.085 * z], 0.028, 0.02, { k: 0.03 });
        H.ball([0.2, -0.07, 0.13 * z], [0.13, 0.09, 0.06], { k: 0.05, vent: [0, -1, 0], vw: 0.1, s0: 0 });
        for (let k = 0; k < 4; k++)
          H.limb(
            [-0.02 - k * 0.055, 0.09 - k * 0.012, 0.215 * z],
            [-0.05 - k * 0.055, -0.08 - k * 0.012, 0.2 * z],
            0.0085,
            0.0085,
            { k: 0.012, cut: true }
          );
      });
      H.limb([0.05, 0.16, 0], [-0.17, 0.46, 0], 0.15, 0.018, { up: [0, 0, 1], su: 0.2, sv: 1.0, k: 0.045 });
      H.eye([0.43, 0.088, 0.118], 0.029, { pupil: 3, dir: [0.35, 0.0, 0.93] });
      H.mouth({ x: 0.2, y: -0.045, amp: -0.022, freq: 6.5, phase: -0.2, reach: 0.4, arch: 1.4 });
      H.jlimb([0.18, -0.135, 0], [0.5, -0.105, 0], 0.085, 0.05, {
        up: [0, 0, 1],
        su: 1.35,
        sv: 0.6,
        vent: [0, -1, 0],
        vw: -0.2,
        s0: 0,
      });
      H.both((z) =>
        H.jlimb([0.12, -0.1, 0.12 * z], [0.52, -0.1, 0.05 * z], 0.052, 0.04, { k: 0.04, vent: [0, -1, 0], vw: 0, s0: 0 })
      );
      H.teeth({
        n: 21,
        front: 0.6,
        back: 0.26,
        w: 0.108,
        taper: 0.9,
        long: 0.068,
        r: 0.022,
        flat: true,
        shape: (a, k) => 1 - a * 0.35,
      });
      H.teeth({
        n: 18,
        front: 0.55,
        back: 0.27,
        w: 0.095,
        taper: 0.85,
        long: 0.055,
        r: 0.018,
        flat: true,
        low: true,
        shape: (a) => 1 - a * 0.35,
      });
      H.teeth({
        n: 16,
        front: 0.565,
        back: 0.27,
        w: 0.092,
        taper: 0.9,
        long: 0.045,
        r: 0.018,
        flat: true,
        lean: -0.35,
        shape: (a) => 0.9 - a * 0.3,
      });
      H.tongue({ long: 0.22, w: 0.06 });
    },
  },

  kraken: {
    muzzle: [0.36, -0.12, 0],
    hinge: [0.12, -0.12, 0],
    open: 26,
    reach: 0.55,
    voice: 'kraken',
    build(H) {
      H.ball([-0.06, 0.24, 0], [0.38, 0.235, 0.245], { dir: [-0.55, 0.84, 0], k: 0.1 });
      H.ball([0.1, 0.04, 0], [0.2, 0.18, 0.205], { k: 0.09 });
      H.ball([-0.06, -0.04, 0], [0.16, 0.17, 0.17], { k: 0.09 });
      H.both((z) => {
        H.ball([0.185, 0.075, 0.145 * z], [0.09, 0.085, 0.075], { k: 0.035 });
        H.limb([0.1, 0.18, 0.12 * z], [0.28, 0.135, 0.13 * z], 0.045, 0.026, { k: 0.03 });
        H.ball([-0.1, 0.2, 0.2 * z], [0.2, 0.1, 0.05], { dir: [-0.4, 0.9, 0], k: 0.05 });
      });
      H.ball([0.27, -0.02, 0], [0.06, 0.05, 0.07], { k: 0.05 });
      H.eye([0.225, 0.075, 0.172], 0.056, { pupil: 2, dir: [0.55, 0.0, 0.83] });
      // the beard: two springy bones carry eight arms
      const a0 = H.C.bone('beard' + H.i, H.head, H.p([0.2, -0.1, 0])),
        a1 = H.C.bone('beardb' + H.i, a0, H.p([0.3, -0.36, 0]));
      H.aux = [a0, a1];
      for (let k = 0; k < 8; k++) {
        const t = (k / 7 - 0.5) * 2;
        const z = Math.sin(t * 1.45) * 0.165,
          x = 0.1 + Math.cos(t * 1.45) * 0.175;
        const L = 0.52 + 0.16 * Math.cos(k * 2.3);
        const out = Math.sin(t * 1.45);
        const P = [
          [x - 0.02, -0.05, z * 0.9],
          [x + 0.06, -0.2, z * 1.2 + out * 0.02],
          [x + 0.09 + 0.05 * Math.cos(k * 1.7), -0.2 - L * 0.5, z * 1.35 + out * 0.07],
          [x + 0.1 * Math.sin(k * 1.3), -0.16 - L * 0.86, z * 1.4 + out * 0.12],
          [x + 0.16 * Math.sin(k * 1.3 + 0.6), -0.1 - L, z * 1.3 + out * 0.16],
        ];
        const m = 7;
        for (let q = 0; q < m; q++) {
          const A = curve(P, q / m),
            B = curve(P, (q + 1) / m);
          const r = (u) => 0.052 * Math.pow(1 - u, 0.8) + 0.01;
          H.limb(A, B, r(q / m), r((q + 1) / m), {
            bone: q < 3 ? a0 : a1,
            prev: q === 0 ? H.head : q === 3 ? a0 : -1,
            k: q === 0 ? 0.05 : 0.016,
            tau: 0.03,
            vent: [-0.6, 0, -out * 0.4],
            s0: 0,
            accent: 0.25,
          });
        }
      }
      H.after(() => {
        const C = H.C,
          w = rigid(H.head);
        C.beak.sweep(
          [
            [0.24, -0.085, 0],
            [0.33, -0.1, 0],
            [0.36, -0.17, 0],
          ].map(H.p),
          (u) => 0.055 * H.s * Math.pow(1 - u, 0.7) + 0.001,
          { w, segs: 8, sides: 9 }
        );
        C.beak.sweep(
          [
            [0.21, -0.14, 0],
            [0.3, -0.165, 0],
            [0.33, -0.15, 0],
          ].map(H.p),
          (u) => 0.045 * H.s * Math.pow(1 - u, 0.7) + 0.001,
          { w: rigid(H.jaw), segs: 7, sides: 9 }
        );
      });
    },
  },

  unicorn: {
    muzzle: [0.62, -0.1, 0],
    hinge: [0.12, -0.09, 0],
    open: 28,
    reach: 0.72,
    voice: 'unicorn',
    build(H) {
      H.ball([0.09, 0.08, 0], [0.19, 0.165, 0.14]);
      H.limb([0.16, 0.07, 0], [0.54, -0.075, 0], 0.135, 0.088, { up: [0, 0, 1], su: 0.86, sv: 1.08, k: 0.06 });
      H.ball([0.6, -0.095, 0], [0.08, 0.082, 0.086], { k: 0.04, dark: 0.9 });
      H.ball([-0.06, 0.0, 0], [0.14, 0.19, 0.13], { k: 0.09 });
      H.ball([0.235, 0.17, 0], [0.07, 0.04, 0.055], { k: 0.04 });
      H.both((z) => {
        H.ball([0.64, -0.06, 0.052 * z], [0.04, 0.038, 0.028], { k: 0.018, dark: 0.9 });
        H.ball([0.665, -0.052, 0.066 * z], [0.024, 0.019, 0.016], { k: 0.01, cut: true });
        H.limb([0.08, 0.17, 0.1 * z], [0.35, 0.082, 0.086 * z], 0.046, 0.03, { k: 0.018, dark: 0.7 });
        H.ball([0.11, -0.05, 0.082 * z], [0.165, 0.155, 0.062], { k: 0.04 });
        H.limb([0.28, 0.0, 0.098 * z], [0.5, -0.07, 0.066 * z], 0.028, 0.02, { k: 0.025 });
        H.limb([0.0, 0.19, 0.085 * z], [0.01, 0.4, 0.12 * z], 0.062, 0.012, {
          up: [0.9, 0.1, 0.45 * z],
          su: 0.45,
          sv: 1.0,
          bulge: 0.012,
          k: 0.03,
        });
        H.limb([0.035, 0.225, 0.1 * z], [0.03, 0.36, 0.126 * z], 0.04, 0.008, {
          up: [0.9, 0.1, 0.45 * z],
          su: 0.5,
          sv: 0.95,
          k: 0.012,
          cut: true,
        });
      });
      H.eye([0.275, 0.072, 0.098], 0.038, { pupil: 0, dir: [0.55, 0.02, 0.84] });
      H.jlimb([0.14, -0.165, 0], [0.52, -0.182, 0], 0.085, 0.06, { up: [0, 0, 1], su: 1.05, sv: 0.98, vent: [0, -1, 0], s0: 0 });
      H.jball([0.56, -0.185, 0], [0.058, 0.05, 0.064], { k: 0.04, dark: 0.8 });
      H.both((z) => H.jlimb([0.11, -0.135, 0.07 * z], [0.52, -0.17, 0.038 * z], 0.052, 0.036, { k: 0.04 }));
      // comes after the jaw, so that it is cut open too
      H.mouth({ x: 0.31, y: -0.13, amp: 0.014, freq: 9, phase: 1.2, reach: 0.4 });
      // no gentle pony: a full set of fangs
      H.teeth({
        n: 15,
        front: 0.645,
        back: 0.36,
        w: 0.074,
        taper: 0.8,
        long: 0.085,
        r: 0.017,
        shape: (a, k) => (a > 0.2 && a < 0.42 ? 1.35 : 0.5 + (k % 2) * 0.16),
      });
      H.teeth({
        n: 13,
        front: 0.6,
        back: 0.36,
        w: 0.062,
        taper: 0.8,
        long: 0.075,
        r: 0.015,
        low: true,
        shape: (a, k) => (a > 0.16 && a < 0.38 ? 1.3 : 0.5 + (k % 2) * 0.16),
      });
      H.tongue({ long: 0.34, w: 0.042 });
      H.horn(
        [
          [0.2, 0.16, 0],
          [0.36, 0.37, 0],
          [0.54, 0.6, 0],
          [0.72, 0.84, 0],
        ],
        0.078,
        { segs: 54, sides: 16, ridges: 0.13, rings: 7, spiral: 1, pow: 0.85, tint: 1, glow: 0.4 }
      );
      H.after(() => {
        // the mane: a tall crest that falls to both sides, and a forelock blown back past the horn
        const C = H.C,
          p = H.p,
          s = H.s;
        const ax = [p([0.12, 0.08, 0]), p([-0.03, 0.03, 0]), ...C.neckPath(H.i)];
        coat(C, C.soft, ax, {
          seed: 31 + H.i,
          rings: 17,
          per: 40,
          from: 0.6 * s,
          wide: 0.032 * s,
          thick: 0.4,
          sag: 0.55,
          lift: 1.15,
          sway: 0.2,
          segs: 6,
          sides: 4,
          peak: 0.3,
          root: 0.7,
          long: (u, c, R) => (0.27 + 0.13 * Math.sin(u * 3) + 0.1 * R()) * s,
          lean: (u, c, sa) => [-0.75, 0.0, 0.5 * sa],
          tint: (u, c, R) => clamp(0.1 + u * 0.75 + (R() - 0.5) * 0.7, 0, 1),
          skip: (u, a, c) => c < 0.8,
        });
        for (let k = 0; k < 13; k++) {
          const z = (k / 12 - 0.5) * 2,
            r = H.R();
          C.soft.leaf(
            [
              p([0.15, 0.2, 0.045 * z]),
              p([0.02 - r * 0.05, 0.34 + 0.04 * r, 0.09 * z]),
              p([-0.2 - r * 0.14, 0.33 + 0.08 * r, 0.17 * z]),
            ],
            0.026 * s,
            { w: rigid(H.head), up: [0.3, 1, 0], thick: 0.4, sway: 0.12, tint: 0.25 + 0.75 * r, seed: r, sides: 4 }
          );
        }
      });
    },
  },

  fangs: {
    muzzle: [0.54, -0.08, 0],
    hinge: [0.08, -0.09, 0],
    open: 34,
    reach: 0.6,
    voice: 'fangs',
    build(H) {
      H.ball([0.1, 0.09, 0], [0.225, 0.18, 0.205]);
      H.limb([0.18, 0.05, 0], [0.47, -0.005, 0], 0.155, 0.118, { up: [0, 0, 1], su: 1.18, sv: 0.86, k: 0.06 });
      H.ball([0.55, 0.035, 0], [0.055, 0.045, 0.09], { k: 0.035 });
      H.ball([-0.07, 0.0, 0], [0.17, 0.2, 0.19], { k: 0.09 });
      H.limb([0.31, 0.155, -0.1], [0.31, 0.155, 0.1], 0.05, 0.05, { k: 0.05 });
      H.both((z) => {
        H.ball([0.59, 0.035, 0.045 * z], [0.026, 0.02, 0.024], { k: 0.012, cut: true });
        H.limb([0.36, 0.125, 0.07 * z], [0.12, 0.215, 0.185 * z], 0.056, 0.05, { k: 0.03 });
        H.ball([0.13, -0.04, 0.17 * z], [0.15, 0.125, 0.075], { k: 0.05 });
        H.ball([0.46, -0.02, 0.115 * z], [0.095, 0.072, 0.066], { k: 0.025 });
        H.limb([0.03, 0.08, 0.2 * z], [-0.12, 0.14, 0.33 * z], 0.06, 0.012, { up: [0.5, 1, 0], su: 0.5, sv: 1.1, k: 0.03 });
      });
      H.eye([0.315, 0.078, 0.128], 0.036, { pupil: 1, dir: [0.74, 0.0, 0.67] });
      H.jlimb([0.1, -0.15, 0], [0.46, -0.15, 0], 0.105, 0.088, { up: [0, 0, 1], su: 1.35, sv: 0.95, vent: [0.2, -1, 0], s0: 0 });
      H.jball([0.52, -0.155, 0], [0.06, 0.062, 0.1], { k: 0.05 });
      H.both((z) => H.jlimb([0.06, -0.125, 0.14 * z], [0.47, -0.135, 0.085 * z], 0.068, 0.05, { k: 0.04 }));
      // comes after the jaw, so that it is cut open too
      H.mouth({ x: 0.15, y: -0.075, amp: 0.012, freq: 7, phase: 0.5, reach: 0.46 });
      H.teeth({
        n: 13,
        front: 0.575,
        back: 0.24,
        w: 0.12,
        taper: 0.9,
        long: 0.075,
        r: 0.02,
        shape: (a, k) => 0.6 + (k % 2) * 0.3,
      });
      H.teeth({
        n: 13,
        front: 0.545,
        back: 0.24,
        w: 0.108,
        taper: 0.9,
        long: 0.065,
        r: 0.018,
        low: true,
        shape: (a, k) => 0.6 + (k % 2) * 0.3,
      });
      H.tongue({ long: 0.36, w: 0.06 });
      H.after(() => {
        const up = rigid(H.head),
          low = rigid(H.jaw);
        const o = { segs: 14, sides: 10, pow: 0.62, sink: 0.9 };
        for (const z of [-1, 1]) {
          // the giant fangs: two sabres down, two tusks up
          H.C.teeth.spike(H.p([0.47, -0.035, 0.122 * z]), H.d([0.3, -1, 0.12 * z]), 0.43 * H.s, 0.055 * H.s, {
            ...o,
            w: up,
            bend: H.d([-0.36, 0, 0]),
          });
          H.C.teeth.spike(H.p([0.52, -0.14, 0.07 * z]), H.d([0.75, 1, 0.55 * z]), 0.24 * H.s, 0.044 * H.s, {
            ...o,
            w: low,
            bend: H.d([-0.3, 0.25, -0.1 * z]),
          });
          // a crown of rock
          for (let k = 0; k < 3; k++)
            H.C.hard.spike(
              H.p([0.16 - k * 0.11, 0.22 - k * 0.01, (0.15 + k * 0.03) * z]),
              H.d([-0.45 - k * 0.25, 1, 0.35 * z]),
              (0.2 + 0.05 * (k === 1)) * H.s,
              0.05 * H.s,
              { w: up, segs: 5, sides: 5, pow: 0.9 }
            );
        }
        for (let k = 0; k < 3; k++)
          H.C.hard.spike(
            H.p([0.22 - k * 0.13, 0.235 + k * 0.005, 0]),
            H.d([-0.35 - k * 0.2, 1, 0]),
            (0.13 + k * 0.05) * H.s,
            0.042 * H.s,
            {
              w: up,
              segs: 5,
              sides: 5,
              pow: 0.9,
            }
          );
      });
    },
  },
};

export const HEAD_KINDS = Object.keys(HEADS);
export { HEADS };
