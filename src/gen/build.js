// Recipe in, monster out: bones, meshes and the facts the animator needs.
import { add, sub, mul, mix, norm, len, lerp, curve } from './vec.js';
import { Flesh, Solid, blocks } from './sdf.js';
import { Geo, rigid } from './geo.js';
import { BODIES } from './bodies.js';
import { buildHead } from './heads.js';
import { buildArms, buildTail, buildBack } from './limbs.js';

// Where each head goes for one, two, three or five of them: sideways angle, size, lift, reach forward.
const CROWD = {
  1: [{ z: 0, s: 1, up: 1, fwd: 1 }],
  2: [
    { z: 0.46, s: 0.84, up: 0.86, fwd: 1.25 },
    { z: -0.46, s: 0.84, up: 0.94, fwd: 0.8 },
  ],
  3: [
    { z: 0, s: 1, up: 1, fwd: 0.85 },
    { z: 0.66, s: 0.7, up: 0.62, fwd: 1.35 },
    { z: -0.66, s: 0.7, up: 0.74, fwd: 0.95 },
  ],
  5: [
    { z: 0, s: 0.92, up: 1.06, fwd: 0.8 },
    { z: 0.52, s: 0.68, up: 0.8, fwd: 1.2 },
    { z: -0.52, s: 0.68, up: 0.88, fwd: 0.85 },
    { z: 0.84, s: 0.58, up: 0.42, fwd: 1.5 },
    { z: -0.84, s: 0.58, up: 0.52, fwd: 1.1 },
  ],
};
const HEAD_SIZE = { drake: 1.22, brute: 1.16, beast: 1.2, serpent: 1.22 };
const HEAD_FIT = {
  shark: 1.28,
  kraken: 1.1,
  bull: 1.08,
  eagle: 1.08,
  wolf: 1.08,
  lion: 1.04,
  serpent: 1.06,
  dragon: 1,
  unicorn: 1.1,
  fangs: 1.16,
};

class Ctx {
  constructor(recipe) {
    this.recipe = recipe;
    this.bones = [];
    this.F = new Flesh();
    this.jaws = [];
    this.after = [];
    this.hard = new Geo(0);
    this.teeth = new Geo(1);
    this.beak = new Geo(2);
    this.metal = new Geo(3);
    this.flesh = new Geo(4);
    this.gem = new Geo(5);
    this.shell = new Geo(9);
    this.soft = new Geo(6);
    this.web = new Geo(7);
    this.eyes = new Geo(8);
    this.eyes.eye = true;
    this.rig = { heads: [], necks: [], legs: [], arms: [], wings: [], spine: [], tail: null };
  }

  bone(name, parent, p) {
    this.bones.push({ name, parent, p: p.slice() });
    return this.bones.length - 1;
  }

  on(b) {
    return rigid(b);
  }

  neckBones(i) {
    return this.rig.necks[i]?.bones ?? [];
  }

  // From the back of head i down its neck, for manes and ruffs.
  neckPath(i) {
    const n = this.rig.necks[i];
    if (!n) return [];
    const J = n.J;
    const k = this.rig.necks.length > 1 ? 0.45 : 0.8;
    const out = [];
    for (let j = 1; j <= 4; j++) out.push(curve(J, 1 - (j / 4) * k));
    return out;
  }
}

function buildNecks(C, B) {
  const crowd = CROWD[C.recipe.heads] ?? CROWD[1];
  const many = crowd.length > 1;
  const base = C.rig.neck0,
    chest = C.rig.spine[3];
  crowd.forEach((q, i) => {
    const s = q.s * HEAD_SIZE[B.name] * HEAD_FIT[C.recipe.head];
    const L = many ? B.neck.long : B.neck.len;
    const u = norm([B.neck.up[0], B.neck.up[1], 0]);
    const n = many ? 6 : L < 0.5 ? 3 : 5;
    const root = add(base, [many ? -0.04 : 0, -0.05, q.z * (many ? 0.24 : 0)]);
    const J = add(root, [L * (0.16 + u[0] * 0.62) * q.fwd, L * (u[1] * 0.98) * q.up, q.z * L * 0.92]);
    const d0 = norm([u[0] * 0.55, u[1], q.z * 0.9]);
    const D = len(sub(J, root));
    const P = [root, add(root, mul(d0, D * 0.36)), add(J, [-D * 0.3, -D * 0.2, -q.z * D * 0.1]), J];
    const pt = (t) => {
      const m = 1 - t;
      const o = [0, 0, 0];
      for (let k = 0; k < 3; k++)
        o[k] = m * m * m * P[0][k] + 3 * m * m * t * P[1][k] + 3 * m * t * t * P[2][k] + t * t * t * P[3][k];
      return o;
    };
    const pts = [];
    for (let k = 0; k <= n; k++) pts.push(pt(k / n));
    const b = [];
    for (let k = 0; k < n; k++) b.push(C.bone('neck' + i + '_' + k, k ? b[k - 1] : chest, pts[k]));
    const r0 = B.neck.r * (many ? 0.62 + 0.14 * q.s : 1),
      r1 = 0.128 * s;
    const r = (t) => lerp(r0, r1, Math.pow(t, 0.75));
    for (let k = 0; k < n; k++) {
      const t = norm(sub(pts[k + 1], pts[k]));
      C.F.limb(pts[k], pts[k + 1], r(k / n), r((k + 1) / n), {
        up: [0, 0, 1],
        su: 0.96,
        sv: 1.06,
        prev: k ? b[k - 1] : chest,
        bone: b[k],
        next: k < n - 1 ? b[k + 1] : -1,
        k: k ? 0.015 : 0.12,
        tau: k ? 0.05 : 0.08,
        jr: 0.5,
        s0: lerp(1.35, 0.35, k / n),
        s1: lerp(1.35, 0.35, (k + 1) / n),
        vent: [t[1], -t[0], 0],
        vw: 0.62,
        part: k >= n - 1 ? 10 + i : 0,
      });
    }
    C.rig.necks.push({
      bones: b,
      J: pts,
      r: r0,
      len: Array.from({ length: n }, (_, k) => len(sub(pts[k + 1], pts[k]))).reduce((a, x) => a + x, 0),
    });
    C.rig.necks[i].z = q.z;
  });
  crowd.forEach((q, i) =>
    buildHead(
      C,
      C.recipe.head,
      C.rig.necks[i].J.at(-1),
      q.s * HEAD_SIZE[B.name] * HEAD_FIT[C.recipe.head],
      C.rig.necks[i].bones.at(-1)
    )
  );
}

const join = (list) => {
  const G = list.filter(Boolean);
  const keys = Object.keys(G[0]).filter((k) => k !== 'idx');
  const out = {};
  const size = { pos: 3, nor: 3 };
  for (const k of keys) {
    out[k] = new G[0][k].constructor(G.reduce((a, g) => a + g[k].length, 0));
    let o = 0;
    for (const g of G) {
      out[k].set(g[k], o);
      o += g[k].length;
    }
  }
  out.idx = new Uint32Array(G.reduce((a, g) => a + g.idx.length, 0));
  let o = 0,
    n = 0;
  for (const g of G) {
    for (let i = 0; i < g.idx.length; i++) out.idx[o + i] = g.idx[i] + n;
    o += g.idx.length;
    n += g.pos.length / 3;
  }
  void size;
  return out;
};

// grain: 1 is the finest used in play; bigger numbers are coarser and quicker (phones).
export function buildMonster(recipe, grain = 1) {
  const t0 = Date.now();
  const C = new Ctx(recipe);
  const B = BODIES[recipe.body];
  B.build(C);
  buildTail(C, recipe.tail, B);
  buildNecks(C, B);
  if (!(B.name === 'beast' && recipe.arms === 'claws')) buildArms(C, recipe.arms, B.arm.at, B.arm.s); // a beast's claws are its own front paws
  buildBack(C, recipe.back, B);
  C.solid = new Solid(C.F.list);
  const t1 = Date.now();
  const g = grain;
  blocks(g > 1.9 ? 4 : 8);
  const skin = [C.solid.mesh(0, 0.034 * g), C.solid.mesh(2, 0.021 * g), C.solid.mesh(3, 0.024 * g)];
  C.rig.heads.forEach((h, i) => skin.push(C.solid.mesh(10 + i, 0.0165 * g * (0.4 + 0.6 * h.s))));
  if (C.rig.tailHead) skin.push(C.solid.mesh(19, 0.0125 * g));
  const t2 = Date.now();
  for (const j of C.jaws) skin.push(j.solid.mesh(0, 0.0165 * g * (0.4 + 0.6 * j.s)));
  const t3 = Date.now();
  for (const f of C.after) f();
  const hard = C.hard;
  for (const k of ['teeth', 'beak', 'metal', 'flesh', 'gem', 'shell']) hard.merge(C[k]);
  const t4 = Date.now();
  const top = C.bones.reduce((a, b) => Math.max(a, b.p[1]), 0);
  return {
    recipe,
    scale: B.scale,
    bones: C.bones,
    rig: C.rig,
    top,
    skin: join(skin),
    hard: hard.done(),
    soft: C.soft.done(),
    web: C.web.done(),
    eyes: C.eyes.done(),
    time: { plan: t1 - t0, body: t2 - t1, jaws: t3 - t2, dress: t4 - t3 },
    prims: C.F.list.length,
  };
}

export { mix };
