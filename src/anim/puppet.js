// The body in motion. Takes a set of named dials (lean, crouch, where each hand and head should be...) and turns
// them into bones every tick: feet that stay planted, hips that ride over them, necks and tails with a will of their own.
//
// Space: "model" is the monster's own space (x forward, y up, z to its right). "World" is the arena.
import * as THREE from 'three';
import { spring, spring3, clamp, lerp, ease } from './springs.js';
import { stance } from './moves.js';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const D = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1);
const t1 = V(),
  t2 = V(),
  t3 = V(),
  t4 = V(),
  t5 = V(),
  t6 = V();
const q1 = Q(),
  q2 = Q(),
  q3 = Q();
const e1 = new THREE.Euler();
const m1 = new THREE.Matrix4(),
  m2 = new THREE.Matrix4();
const eul = (q, x, y, z) => q.setFromEuler(e1.set(x * D, y * D, z * D, 'YZX'));

// Every dial and where it rests.
export const DIALS = {
  px: 0,
  py: 0,
  pz: 0,
  prx: 0,
  pry: 0,
  prz: 0,
  lean: 0,
  twist: 0,
  side: 0,
  turn: 0,
  hop: 0,
  tip: 0,
  roll: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  hp: 0,
  hw: 0,
  hr: 0,
  jaw: 0,
  look: 1,
  rx: 0.62,
  ry: -0.42,
  rz: 0.12,
  rp: 0,
  rw: 0,
  rr: 0,
  rg: 0.35,
  lx: 0.62,
  ly: -0.42,
  lz: 0.12,
  lp: 0,
  lw: 0,
  lr: 0,
  lg: 0.35,
  fr: 0,
  frx: 0,
  fry: 0,
  fl: 0,
  flx: 0,
  fly: 0,
  tu: 0,
  ts: 0,
  tc: 0,
  over: 0,
  ox: 0,
  oy: 0,
  wing: 0.25,
  flap: 0,
  wide: 0,
  stiff: 0,
  limp: 0,
  angry: 0.8,
  blink: 0,
};
const NAMES = Object.keys(DIALS);

// Rotation taking rest directions (a along the bone, n across the joint) to new ones.
function frame(out, d, n) {
  t5.copy(d).normalize();
  t6.copy(n).addScaledVector(t5, -n.dot(t5)).normalize();
  m1.makeBasis(t5, t6, t4.crossVectors(t5, t6));
  return out.setFromRotationMatrix(m1);
}

// Where each of several heads idles, relative to its sculpted place: forward, up.
const FAN = {
  2: [
    [-0.06, -0.24],
    [0.14, 0.12],
  ],
  3: [
    [-0.24, 0.14],
    [0.02, -0.46],
    [0.34, -0.06],
  ],
  5: [
    [-0.26, 0.16],
    [0.0, -0.34],
    [0.3, 0.06],
    [0.18, -0.62],
    [0.44, -0.26],
  ],
};

// How much of a strike's snap survives the weight behind it.
const HEFT = { drake: 0.62, brute: 0.38, beast: 0.62, serpent: 0.7 };

class Limb {
  // a, b, c: three joints. pole: which way the middle joint points at rest.
  constructor(a, b, c, pole) {
    this.r1 = V().subVectors(b, a);
    this.r2 = V().subVectors(c, b);
    this.l1 = this.r1.length();
    this.l2 = this.r2.length();
    const n = V().crossVectors(this.r1, this.r2);
    if (n.lengthSq() < 1e-6) n.crossVectors(this.r1, pole).negate();
    this.i1 = frame(Q(), this.r1, n).clone().invert();
    this.i2 = frame(Q(), this.r2, n).clone().invert();
    this.mid = V();
    this.q1 = Q();
    this.q2 = Q();
    this.n = V();
  }

  solve(A, C, pole) {
    const d = t1.subVectors(C, A);
    let L = d.length();
    const max = this.l1 + this.l2;
    const dir = t2.copy(d).divideScalar(L || 1);
    const c = clamp(L, Math.abs(this.l1 - this.l2) * 1.02 + 0.01, max * 0.9985);
    const a = (this.l1 * this.l1 - this.l2 * this.l2 + c * c) / (2 * c),
      h = Math.sqrt(Math.max(0, this.l1 * this.l1 - a * a));
    const stretch = L > max ? L / max : 1;
    const p = t3.copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (p.lengthSq() < 1e-6) p.set(0, 0, 1);
    p.normalize();
    this.mid
      .copy(A)
      .addScaledVector(dir, a * stretch)
      .addScaledVector(p, h);
    const d1 = V().subVectors(this.mid, A),
      d2 = V().subVectors(C, this.mid);
    this.n.crossVectors(d1, d2);
    if (this.n.lengthSq() < 1e-7) this.n.crossVectors(dir, p).negate();
    frame(this.q1, d1, this.n).multiply(this.i1);
    frame(this.q2, d2, this.n).multiply(this.i2);
    L = 0;
  }
}

export class Puppet {
  constructor(mesh) {
    this.mesh = mesh;
    const d = mesh.data;
    this.rig = d.rig;
    this.kind = d.recipe.body;
    this.recipe = d.recipe;
    this.scale = d.scale;
    this.R = mesh.rest;
    this.par = d.bones.map((b) => b.parent);
    this.n = d.bones.length;
    this.P = this.R.map((v) => v.clone());
    this.Q = this.R.map(() => Q());
    this.off = this.R.map((v, i) => (this.par[i] < 0 ? v.clone() : v.clone().sub(this.R[this.par[i]])));
    this.x = 0;
    this.y = 0;
    this.yaw = 0;
    this.yawTo = 0;
    this.vx = 0;
    this.g = mesh.group;
    this.time = Math.random() * 10;
    this.events = [];
    this.look = null;
    this.weight = 1;
    this.s = {};
    this.goal = { ...DIALS };
    this.base = { ...DIALS };
    for (const n of NAMES) this.s[n] = { x: DIALS[n], v: 0 };
    this.hz = 3;
    this.damp = 0.85;
    this.act = null;
    this.t = 0;
    this.delay = 0;
    this.bob = { x: 0, v: 0 };
    this.sway = { x: 0, v: 0 };
    this.drop = { x: 0, v: 0 };
    for (const b of mesh.bones) {
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
    }
    this.setup();
    this.place(0, 1);
  }

  setup() {
    Object.assign(this.base, stance(this.recipe));
    const R = this.R,
      rig = this.rig;
    const v = (p) => V().set(...p);
    this.legs = rig.legs.map((l, i) => {
      const J = l.J.map(v);
      const [b0, b1, b2, b3] = l.bones;
      return {
        ...l,
        i,
        b0,
        b1,
        b2,
        b3,
        limb: new Limb(J[0], J[1], J[2], V().set(l.pole, 0, 0)),
        meta: V().subVectors(J[2], J[3]),
        home: J[3].clone(),
        p: V(),
        from: V(),
        to: V(),
        t: 1,
        T: 0.4,
        lift: 0,
        down: true,
        yaw: 0,
        yaw0: 0,
        yaw1: 0,
        held: false,
        pair: rig.legs.length === 4 ? (l.side > 0 === l.fore ? 0 : 1) : i,
        slide: 0,
        heel: 0,
        ground: J[3].y,
      };
    });
    this.arms = rig.arms.map((a) => {
      const J = a.J.map(v);
      if (a.type === 'chain') {
        return { ...a, J, L: a.bones.length * J[0].distanceTo(J[1]), pos: V(), vel: V(), live: false };
      }
      return {
        ...a,
        J,
        limb: new Limb(J[0], J[1], J[2], V().set(-0.5, -0.6, a.side)),
        L: J[0].distanceTo(J[1]) + J[1].distanceTo(J[2]),
      };
    });
    this.necks = rig.necks.map((n, i) => {
      const J = n.J.map(v);
      const l = [];
      for (let k = 0; k < J.length - 1; k++) l.push(J[k].distanceTo(J[k + 1]));
      return {
        ...n,
        J,
        l,
        L: l.reduce((a, b) => a + b, 0),
        dir: l.map((_, k) =>
          V()
            .subVectors(J[k + 1], J[k])
            .normalize()
        ),
        pos: V(),
        vel: V(),
        aim: V(),
        live: false,
        head: rig.heads[i],
        phase: i * 2.1,
        pitch: { x: 0, v: 0 },
        yaw: { x: 0, v: 0 },
        jaw: { x: 0, v: 0 },
        roll: { x: 0, v: 0 },
        flinch: { x: 0, v: 0 },
      };
    });
    const T = rig.tail;
    const J = T.J.map(v);
    this.tail = {
      ...T,
      J,
      p: J.map(() => V()),
      v: J.map(() => V()),
      dir: J.slice(1).map((p, i) => V().subVectors(p, J[i]).normalize()),
      live: false,
      wave: 0,
      L: T.seg * T.bones.length,
      curve: J.map(() => V()),
    };
    this.wings = rig.wings.map((w) => ({ ...w, q: [Q(), Q(), Q()] }));
    this.floppy = [];
    for (const [a, b] of rig.collar ?? []) this.floppy.push({ a, b, x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, hz: 2.4, k: 26 });
    for (const h of [...rig.heads, rig.tailHead].filter(Boolean))
      if (h.aux)
        this.floppy.push({
          a: h.aux[0],
          b: h.aux[1],
          x: { x: 0, v: 0 },
          z: { x: 0, v: 0 },
          hz: 1.9,
          k: 34,
          beard: true,
          head: h.head,
        });
    this.last = V();
    this.acc = V();
    this.vel = V();
    this.chest = rig.spine[3];
    this.hips = rig.spine[0];
    this.tj = { x: 0, v: 0 };
  }

  // Put the monster down at x facing dir (1 right, -1 left), everything settled.
  place(x, dir) {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.dir = dir;
    this.yaw = this.yawTo = this.faceYaw(dir);
    this.act = null;
    this.t = 0;
    for (const n of NAMES) {
      this.goal[n] = this.base[n];
      this.s[n].x = this.base[n];
      this.s[n].v = 0;
    }
    this.syncGroup();
    for (const l of this.legs) {
      this.homeOf(l, l.p, 0);
      l.down = true;
      l.held = false;
      l.t = 1;
      l.yaw = this.yaw;
    }
    for (const n of this.necks) n.live = false;
    for (const a of this.arms) a.live = false;
    this.tail.live = false;
    for (let i = 0; i < 30; i++) this.tick(1 / 60);
    this.events.length = 0;
  }

  faceYaw(dir) {
    return dir > 0 ? -20 * D : 200 * D;
  }

  face(dir) {
    if (dir === this.dir) return;
    this.dir = dir;
    this.yawTo = this.faceYaw(dir);
  }

  // Turn everything at once, like a toy on a turntable: nothing swings, nothing steps.
  spinBy(a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    const p = (v) => {
      const x = v.x - this.x,
        z = v.z;
      v.x = this.x + x * c + z * s;
      v.z = -x * s + z * c;
    };
    const d = (v) => {
      const x = v.x,
        z = v.z;
      v.x = x * c + z * s;
      v.z = -x * s + z * c;
    };
    this.yaw += a;
    this.yawTo += a;
    for (const l of this.legs) {
      p(l.p);
      p(l.from);
      p(l.to);
      l.yaw += a;
      l.yaw0 += a;
      l.yaw1 += a;
    }
    for (const n of this.necks) {
      p(n.pos);
      d(n.vel);
    }
    for (const m of this.arms)
      if (m.pos) {
        p(m.pos);
        d(m.vel);
      }
    const T = this.tail;
    for (let i = 0; i < T.p.length; i++) {
      p(T.p[i]);
      d(T.v[i]);
    }
    if (T.yaw !== undefined) T.yaw += a;
    this.syncGroup();
  }

  syncGroup() {
    this.g.position.set(this.x, this.y, 0);
    this.g.rotation.set(0, this.yaw + this.s.turn.x * D, 0);
    this.g.scale.setScalar(this.scale);
    this.g.updateMatrixWorld(true);
    m2.copy(this.g.matrixWorld).invert();
    this.inv = (this.inv ?? new THREE.Matrix4()).copy(m2);
  }

  toWorld(v) {
    return v.applyMatrix4(this.g.matrixWorld);
  }

  toModel(v) {
    return v.applyMatrix4(this.inv);
  }

  // World position of a point given in a bone's rest space.
  at(bone, p, out = V()) {
    out
      .set(...p)
      .sub(this.R[bone])
      .applyQuaternion(this.Q[bone])
      .add(this.P[bone]);
    return this.toWorld(out);
  }

  joint(bone, out = V()) {
    return this.toWorld(out.copy(this.P[bone]));
  }

  // ---- moves ---------------------------------------------------------------------------------------------------
  // A move is a list of keys { t, hz, damp, set } played on top of the standing pose.
  play(move, o = {}) {
    if (this.act?.spin) this.unwind();
    this.act = move;
    for (const l of this.legs) l.held = false;
    this.t = 0;
    this.key = -1;
    this.rate = o.rate ?? 1;
    this.amount = o.amount ?? 1;
    this.flip = !!o.flip;
  }

  stop() {
    if (this.act?.spin) this.unwind();
    this.act = null;
  }

  // Shove the body: used for hits, landings and recoil. Units are speeds on the dials.
  jolt(o) {
    for (const [k, v] of Object.entries(o)) if (this.s[k]) this.s[k].v += v;
  }

  dialsAt(t, out) {
    const A = this.act;
    Object.assign(out, this.base);
    let hz = this.base.hz ?? 2.6,
      damp = this.base.damp ?? 0.9;
    if (!A) return { hz, damp };
    let k = -1;
    for (let i = 0; i < A.keys.length; i++) if (t >= A.keys[i].t) k = i;
    if (k >= 0) {
      const K = A.keys[k];
      hz = K.hz ?? hz;
      damp = K.damp ?? damp;
      for (const [n, v] of Object.entries(K.set)) {
        let m = n;
        if (this.flip && (n[0] === 'r' || n[0] === 'l') && n.length === 2) m = (n[0] === 'r' ? 'l' : 'r') + n[1];
        else if (this.flip && (n === 'fr' || n === 'fl')) m = n === 'fr' ? 'fl' : 'fr';
        else if (this.flip && n.length === 3 && n[0] === 'f') m = (n[1] === 'r' ? 'fl' : 'fr') + n[2];
        const s =
          this.flip &&
          (n === 'twist' ||
            n === 'side' ||
            n === 'pry' ||
            n === 'prx' ||
            n === 'hw' ||
            n === 'hr' ||
            n === 'pz' ||
            n === 'hz' ||
            n === 'ts')
            ? -1
            : 1;
        out[m] = v * s;
      }
    }
    return { hz, damp };
  }

  // After a full turn, call it zero again without anything moving.
  unwind() {
    const k = Math.round(this.s.turn.x / 360) * 360;
    this.s.turn.x -= k;
    if (this.tail.yaw !== undefined) this.tail.yaw -= k * D;
    for (const l of this.legs) {
      l.yaw -= k * D;
      l.yaw0 -= k * D;
      l.yaw1 -= k * D;
    }
  }

  // ---- feet ----------------------------------------------------------------------------------------------------
  homeOf(l, out, lead) {
    const wide = 1 + this.s.wide.x;
    out.copy(l.home);
    out.z *= wide;
    out.x += (this.rig.legs.length === 4 ? 0 : l.side > 0 ? -0.1 : 0.16) * (1 + this.s.wide.x);
    out.x += this.s.px.x * 0.55;
    this.toWorld(out);
    out.x += this.vx * lead;
    out.y = l.ground * this.scale;
    return out;
  }

  step(l, to, T, lift) {
    l.from.copy(l.p);
    l.to.copy(to);
    l.t = 0;
    l.T = T;
    l.lift = lift;
    l.down = false;
    l.yaw0 = l.yaw;
    l.yaw1 = this.yaw + this.s.turn.x * D;
  }

  feet(dt) {
    const air = this.y > 0.03 || this.s.limp.x > 0.5;
    const sp = Math.abs(this.vx);
    const quad = this.legs.length === 4;
    const spin = this.act?.spin;
    const T = spin ? 0.15 : clamp(0.4 / (1 + sp * 0.3), 0.2, 0.4) * (0.85 + 0.15 * this.weight);
    let busy = [0, 0];
    for (const l of this.legs) if (!l.down) busy[l.pair % 2]++;
    let load = 0,
      loadN = 0,
      swing = 0;
    for (const l of this.legs) {
      if (air) {
        // legs hang and tuck under the body
        const q = t1.copy(l.home);
        q.x += (l.fore ? 0.16 : -0.1) + this.s.tip.x * 0.0;
        q.y += 0.2 + 0.16 * this.s.hop.x;
        this.toWorld(q);
        if (this.s.limp.x > 0.5) {
          q.copy(l.home);
          q.x += l.fore ? 0.1 : 0.12;
          q.y += 0.05 * Math.sin(this.time * 7 + l.i * 2);
          this.bodyPoint(q, l.fore ? this.chest : this.hips);
          this.toWorld(q);
        }
        const k = 1 - Math.exp(-dt * 12);
        l.p.lerp(q, k);
        l.down = false;
        l.t = 1;
        l.airborne = true;
        l.yaw = this.yaw + this.s.turn.x * D;
        continue;
      }
      if (l.airborne) {
        l.airborne = false;
        const home = this.homeOf(l, V(), 0.02);
        if (home.distanceTo(l.p) > 0.42 * this.scale) this.step(l, home, 0.3, 0.04 * this.scale);
        else {
          l.down = true;
          l.p.copy(home);
          l.yaw = this.yaw + this.s.turn.x * D;
        }
        this.events.push({ kind: 'land', x: home.x, z: home.z });
      } // off its back: swing the leg under; out of the air: just land
      if (this.act?.rears && l.fore) {
        // paws in the air take no steps: their place on the ground waits right below, and they land on it together
        const up = (l.side > 0 ? this.s.fr : this.s.fl).x;
        if (up > 0.02) {
          this.homeOf(l, l.p, 0);
          l.down = l.held = true;
          l.t = 1;
          l.heel = 0;
          l.yaw = this.yaw + this.s.turn.x * D;
          continue;
        }
        if (l.held) {
          l.held = false;
          this.events.push({ kind: 'step', x: l.p.x, z: l.p.z, hard: 1, fore: true });
          this.drop.v -= 0.5;
        }
      }
      if (!l.down) {
        l.t = Math.min(1, l.t + dt / l.T);
        const lead = this.homeOf(l, t1, l.T * (1 - l.t) + T * 0.55);
        l.to.lerp(lead, 1 - Math.exp(-dt * 14));
        const u = l.t;
        const h = ease(clamp(u * 1.08, 0, 1));
        l.p.lerpVectors(l.from, l.to, h);
        const up = u < 0.55 ? ease(u / 0.55) : 1 - Math.pow((u - 0.55) / 0.45, 1.7);
        l.p.y = l.ground * this.scale + l.lift * up;
        l.yaw = lerp(l.yaw0, l.yaw1, h);
        l.heel = Math.sin(clamp(u * 1.5, 0, 1) * Math.PI) * 26;
        swing += l.side * Math.sin(u * Math.PI);
        if (l.t >= 1) {
          l.down = true;
          l.heel = 0;
          l.p.y = l.ground * this.scale;
          const hard = clamp(l.lift * 3.2, 0.25, 1);
          this.events.push({ kind: 'step', x: l.p.x, z: l.p.z, hard, fore: l.fore });
          this.drop.v -= 0.55 * hard * (quad ? 0.6 : 1);
          this.jolt({ lean: -9 * hard, jaw: 6 });
        }
      } else {
        load += l.p.z;
        loadN++;
        if (l.slide > 0) {
          l.p.x += this.vx * dt * l.slide;
          if (sp > 0.6 && Math.random() < dt * 22) this.events.push({ kind: 'skid', x: l.p.x, z: l.p.z, v: this.vx });
        }
      }
    }
    if (air) return;
    // a leg pulled past its reach has to step now, partner or not
    for (const l of this.legs) {
      if (!l.down || l.held || l.slide > 0.5) continue;
      const hip = this.joint(l.b0, t2);
      const reach = (l.limb.l1 + l.limb.l2 + l.meta.length()) * this.scale;
      if (hip.distanceTo(l.p) > reach * 0.94 || Math.abs(hip.x - l.p.x) > reach * 0.72) {
        this.step(l, this.homeOf(l, V(), 0.1), 0.15, 0.16 * this.scale);
        busy[l.pair % 2]++;
      }
    }
    // who steps next: the foot furthest from where it wants to be, if its partner is down
    let best = null,
      far = 0;
    for (const l of this.legs) {
      if (!l.down || l.held || l.slide > 0.5) continue;
      if (busy[(l.pair + 1) % 2] > 0 || (!quad && busy[l.pair % 2] > 0)) continue;
      const q = this.homeOf(l, t1, sp > 0.05 ? T * 0.55 : 0);
      const e = Math.hypot(q.x - l.p.x, q.z - l.p.z) + Math.abs(l.yaw - this.yaw - this.s.turn.x * D) * 0.35;
      if (e > far) {
        far = e;
        best = l;
      }
    }
    const need = spin ? 0.08 : sp > 0.05 ? 0.16 : 0.13;
    if (best && far > need * this.scale) {
      const go = (l) => this.step(l, this.homeOf(l, V(), T), T, clamp(0.12 + far * 0.24, 0.12, 0.34) * this.scale);
      go(best);
      if (quad) for (const l of this.legs) if (l !== best && l.down && l.pair === best.pair) go(l);
    }
    const mid = loadN ? load / loadN : 0;
    spring(this.sway, clamp(mid * 0.26 - swing * 0.02, -0.12, 0.12), 2.2, 0.8, dt);
    spring(this.bob, swing, 3, 0.8, dt);
  }

  // Follow a body part when the ground is not in charge (falling, lying down).
  bodyPoint(v, bone) {
    return v.sub(this.R[bone]).applyQuaternion(this.Q[bone]).add(this.P[bone]);
  }

  // ---- one tick ------------------------------------------------------------------------------------------------
  tick(dt) {
    this.time += dt;
    if (this.act) {
      this.t += dt * this.rate;
      if (this.t >= this.act.time) {
        const a = this.act;
        if (!a.hold) {
          this.act = null;
          if (a.spin) this.unwind();
        }
      }
    }
    let { hz, damp } = this.dialsAt(this.t, this.goal);
    if (hz > 7) hz = 7 + (hz - 7) * HEFT[this.kind];
    const s = this.s;
    this.hzNow = hz; // the bigger the body, the longer a blow takes to arrive
    for (const n of NAMES) spring(s[n], this.goal[n], hz * (n === 'turn' ? 1 : 1), damp, dt);
    spring(this.drop, 0, 2.6, 0.42, dt);
    const dy = this.yawTo - this.yaw;
    this.yaw += clamp(dy, -9 * dt, 9 * dt);
    this.syncGroup();
    this.feet(dt);
    this.solve(dt);
  }

  solve(dt) {
    const s = this.s,
      P = this.P,
      R = this.R,
      Qs = this.Q;
    const [h, a, b, c] = this.rig.spine;
    const tm = this.time;
    const calm = 1 - clamp(s.stiff.x, 0, 1);
    const breath = Math.sin(tm * 1.55) * calm;
    // hips ride over whichever foot carries the load; big steps sink them
    let spread = 0;
    if (this.legs.length === 2 && this.y < 0.03) spread = Math.abs(this.legs[0].p.x - this.legs[1].p.x) / this.scale;
    const sink = clamp((spread - 0.35) * 0.16, 0, 0.12);
    P[h].copy(R[h]);
    P[h].x += s.px.x * 0.45;
    P[h].y += s.py.x + this.drop.x - sink + breath * 0.008;
    t1.set(0, 0, this.sway.x / this.scale).applyAxisAngle(Y, -(this.yaw + s.turn.x * D));
    P[h].z += s.pz.x + t1.z;
    P[h].x += t1.x;
    const tilt = this.legs.length === 2 ? 0.36 : 0;
    eul(Qs[h], s.prx.x + this.bob.x * 3.0 + s.roll.x, s.pry.x + this.bob.x * 5.0, s.prz.x + s.tip.x + s.lean.x * tilt);
    if (Math.abs(s.tip.x) > 1 || Math.abs(s.roll.x) > 1) {
      // falling turns the whole body about the heels
      t1.copy(P[h]);
      t2.set(-0.15, 0.05, 0);
      t1.sub(t2).applyQuaternion(eul(q1, 0, 0, s.tip.x));
      P[h].copy(t1).add(t2);
      P[h].y = Math.max(P[h].y, this.lie ?? 0.34);
    }
    const snake = this.kind === 'serpent' ? Math.sin(this.tail.wave) : 0,
      snake2 = this.kind === 'serpent' ? Math.cos(this.tail.wave) : 0;
    const sway = this.kind === 'serpent' ? 0.5 + Math.min(1, Math.abs(this.vx)) : 0;
    if (snake || snake2) {
      P[h].z += snake * 0.05 * sway;
      Qs[h].multiply(eul(q1, 0, snake2 * 9 * sway, -5 * sway));
    }
    const sp = (i, p, k) => {
      P[i].copy(this.off[i]).applyQuaternion(Qs[p]).add(P[p]);
      Qs[i]
        .copy(Qs[p])
        .multiply(
          eul(
            q1,
            (s.side.x - this.bob.x * 2.4 + snake * 11 * sway * (i === a ? 1.5 : i === b ? 0 : -1.4)) * k,
            (s.twist.x - this.bob.x * 7) * k,
            (s.lean.x * (1 - tilt) + breath * 1.1 + (i === a ? 26 : i === b ? 4 : -22) * sway * 0.55) * k
          )
        );
    };
    sp(a, h, 0.3);
    sp(b, a, 0.35);
    sp(c, b, 0.35);
    this.solveLegs();
    this.solveArms(dt);
    this.solveNecks(dt);
    this.solveTail(dt);
    this.solveWings(dt);
    this.solveFloppy(dt);
  }

  solveLegs() {
    const s = this.s,
      P = this.P,
      Qs = this.Q;
    for (const l of this.legs) {
      const root = this.par[l.b0];
      P[l.b0].copy(this.off[l.b0]).applyQuaternion(Qs[root]).add(P[root]);
      const ball = this.toModel(V().copy(l.p));
      let free = 0,
        pitch = 0;
      if (l.fore) {
        const r = l.side > 0;
        free = clamp(r ? s.fr.x : s.fl.x, 0, 1.2);
        if (free > 0.001) {
          t1.set(r ? s.frx.x : s.flx.x, r ? s.fry.x : s.fly.x, l.side * 0.18)
            .applyQuaternion(Qs[this.chest])
            .add(P[l.b0]);
          ball.lerp(t1, Math.min(1, free));
          pitch = -free * 40;
        }
      }
      const yaw = l.yaw - (this.yaw + s.turn.x * D);
      const rq = q1.setFromAxisAngle(Y, yaw);
      const max = (l.limb.l1 + l.limb.l2) * 0.988;
      let phi = l.heel - pitch;
      const C = V();
      for (let k = 0; k < 9; k++) {
        C.copy(l.meta)
          .applyAxisAngle(Z, -phi * D)
          .applyQuaternion(rq)
          .add(ball);
        if (C.distanceTo(P[l.b0]) <= max || free > 0.5) break;
        phi += 9;
      }
      if (free > 0.5 || this.y > 0.03) {
        const d = C.distanceTo(P[l.b0]);
        if (d > max) {
          const k = max / d;
          t2.copy(C).sub(P[l.b0]).multiplyScalar(k).add(P[l.b0]);
          ball.add(t2).sub(C);
          C.copy(t2);
        }
      }
      const pole = t4
        .set(l.pole, l.fore ? -0.1 : 0.05, l.side * 0.26)
        .applyQuaternion(rq)
        .clone();
      if (this.s.limp.x > 0.5) pole.set(l.pole, 0.3, l.side * 0.3).applyQuaternion(Qs[root]);
      l.limb.solve(P[l.b0], C, pole);
      P[l.b1].copy(l.limb.mid);
      P[l.b2].copy(C);
      P[l.b3].copy(ball);
      Qs[l.b0].copy(l.limb.q1);
      Qs[l.b1].copy(l.limb.q2);
      Qs[l.b2].setFromAxisAngle(Z, -phi * D).premultiply(rq);
      Qs[l.b3].setFromAxisAngle(Z, (free > 0.5 ? pitch : -Math.max(0, l.heel) * 0.35) * D).premultiply(rq);
      if (this.s.limp.x > 0.5) {
        Qs[l.b2].premultiply(Qs[root]);
        Qs[l.b3].premultiply(Qs[root]);
      }
    }
  }

  solveArms(dt) {
    const s = this.s,
      P = this.P,
      Qs = this.Q,
      c = this.chest;
    for (const a of this.arms) {
      const r = a.side > 0;
      const g = (n) => s[(r ? 'r' : 'l') + n].x;
      const b = a.bones;
      P[b[0]].copy(this.off[b[0]]).applyQuaternion(Qs[c]).add(P[c]);
      const sway = Math.sin(this.time * 1.3 + (r ? 0 : 1.7)) * 0.02;
      const T = V()
        .set(g('x'), g('y') + sway, g('z') * a.side)
        .multiplyScalar(a.L);
      T.applyQuaternion(Qs[c]).add(P[b[0]]);
      if (a.type === 'chain') {
        // tentacle: a living curve that chases its target
        const W = this.toWorld(V().copy(T));
        if (!a.live) {
          a.pos.copy(W);
          a.vel.set(0, 0, 0);
          a.live = true;
        }
        spring3(a.pos, a.vel, W, 3.2 + this.snap * 1.2, 0.55, dt);
        const tip = this.toModel(V().copy(a.pos));
        const d0 = t2
          .set(0.35, -0.25 + 0.5 * g('y'), 0.85 * a.side)
          .applyQuaternion(Qs[c])
          .clone();
        const d1 = t3
          .set(0.9, 0.15 + g('p') * 0.02, -0.3 * a.side)
          .applyQuaternion(Qs[c])
          .clone();
        const wob = Math.sin(this.time * 2.1 + a.side);
        d1.y += wob * 0.25;
        this.bend(P[b[0]], tip, d0, d1, a.J, b, c, a.L, a.pts ?? (a.pts = a.J.map(() => V())));
        continue;
      }
      const max = a.L * 0.985;
      t1.copy(T).sub(P[b[0]]);
      if (t1.length() > max) T.copy(P[b[0]]).addScaledVector(t1.normalize(), max);
      const pole = V()
        .set(-0.55, -0.55 - g('y') * 0.2, a.side * (0.75 + 0.3 * Math.max(0, g('y'))))
        .applyQuaternion(Qs[c]);
      a.limb.solve(P[b[0]], T, pole);
      P[b[1]].copy(a.limb.mid);
      P[b[2]].copy(T);
      Qs[b[0]].copy(a.limb.q1);
      Qs[b[1]].copy(a.limb.q2);
      Qs[b[2]].copy(a.limb.q2).multiply(eul(q2, g('r') * a.side, g('w') * a.side, g('p')));
      P[b[3]].copy(this.off[b[3]]).applyQuaternion(Qs[b[2]]).add(P[b[2]]);
      const grip = g('g');
      Qs[b[3]].copy(Qs[b[2]]).multiply(eul(q2, 0, 0, a.kind === 'pincers' ? lerp(34, -4, grip) : lerp(28, -52, grip)));
    }
  }

  // Lay a chain of bones along a smooth curve from A to T without changing its length.
  bend(A, T, d0, d1, J, bones, parent, L, pts) {
    const P = this.P,
      Qs = this.Q;
    const n = bones.length;
    const d = t1.subVectors(T, A);
    const dist = d.length();
    if (dist > L * 0.975) T.copy(A).addScaledVector(d, (L * 0.975) / dist);
    const N = 16;
    const C = this.scratch ?? (this.scratch = Array.from({ length: N + 1 }, V));
    d0.normalize();
    d1.normalize();
    let lo = 0.02,
      hi = 1.5;
    let len = 0;
    const lay = (h) => {
      len = 0;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          m = 1 - t;
        const b0 = m * m * m,
          b1 = 3 * m * m * t,
          b2 = 3 * m * t * t,
          b3 = t * t * t;
        const k = h * L;
        C[i].set(
          A.x * (b0 + b1) + d0.x * k * b1 + T.x * (b2 + b3) - d1.x * k * b2,
          A.y * (b0 + b1) + d0.y * k * b1 + T.y * (b2 + b3) - d1.y * k * b2,
          A.z * (b0 + b1) + d0.z * k * b1 + T.z * (b2 + b3) - d1.z * k * b2
        );
        if (i) len += C[i].distanceTo(C[i - 1]);
      }
      return len;
    };
    for (let i = 0; i < 8; i++) {
      const m = (lo + hi) / 2;
      if (lay(m) < L) lo = m;
      else hi = m;
    }
    lay((lo + hi) / 2);
    let i = 0,
      acc = 0,
      want = 0;
    pts[0].copy(A);
    const seg = len / n;
    for (let k = 1; k <= n; k++) {
      want = seg * k;
      while (i < N - 1 && acc + C[i + 1].distanceTo(C[i]) < want) {
        acc += C[i + 1].distanceTo(C[i]);
        i++;
      }
      const g = C[i + 1].distanceTo(C[i]) || 1;
      pts[k].lerpVectors(C[i], C[i + 1], clamp((want - acc) / g, 0, 1));
    }
    pts[n].copy(T);
    this.along(J, bones, parent, pts);
    void P;
    void Qs;
  }

  // Aim each bone of a chain at the next point, turning as little as possible.
  along(J, bones, parent, pts) {
    let prev = this.Q[parent];
    for (let k = 0; k < bones.length; k++) {
      const b = bones[k];
      this.P[b].copy(pts[k]);
      t2.subVectors(J[k + 1], J[k])
        .normalize()
        .applyQuaternion(prev);
      t3.subVectors(pts[k + 1], pts[k]).normalize();
      this.Q[b].setFromUnitVectors(t2, t3).multiply(prev);
      prev = this.Q[b];
    }
  }

  get snap() {
    return clamp((this.hzNow ?? 3) / 3, 0.6, 4);
  }

  solveNecks(dt) {
    const s = this.s,
      P = this.P,
      Qs = this.Q,
      c = this.chest;
    const many = this.necks.length;
    this.necks.forEach((n, i) => {
      const b0 = n.bones[0];
      P[b0].copy(this.off[b0]).applyQuaternion(Qs[c]).add(P[c]);
      const nb = n.bones.length;
      let g = s;
      const lag = this.act?.stagger && many > 1 ? i * this.act.stagger : 0;
      let hx = s.hx.x,
        hy = s.hy.x,
        hp = s.hp.x,
        hw = s.hw.x,
        hr = s.hr.x,
        jaw = s.jaw.x;
      let hz = 2.3,
        dp = 0.62;
      if (this.act) {
        const o = this.lagged ?? (this.lagged = {});
        const r = this.dialsAt(Math.max(0, this.t - lag), o);
        hz = clamp(r.hz * 1.05, 2, 13);
        dp = r.hz > 6 ? 0.62 : 0.72;
        if (lag) {
          hx = o.hx;
          hy = o.hy;
          hp = o.hp;
          hw = o.hw;
          hr = o.hr;
          jaw = o.jaw;
        }
      }
      void g;
      // the head keeps its own place in the world: it only half follows the chest
      const tm = this.time * (0.9 + 0.13 * i) + n.phase;
      const calm = 1 - clamp(s.stiff.x, 0, 1);
      const rest = t1.subVectors(n.J[nb], n.J[0]);
      const v = V().copy(rest).applyQuaternion(q1.identity().slerp(Qs[c], 0.55));
      if (many > 1) {
        const F = FAN[many]?.[i];
        if (F) {
          v.x += F[0] * n.L;
          v.y += F[1] * n.L;
        }
      }
      v.x += hx * n.L + Math.sin(tm * 0.8) * 0.035 * calm;
      v.y += hy * n.L + Math.sin(tm * 1.17 + 1) * 0.045 * calm;
      v.z += s.hz.x * n.L * (many > 1 ? 0.6 : 1) + Math.sin(tm * 0.63 + 2) * 0.05 * calm;
      const w = this.toWorld(v.add(P[b0]));
      if (!n.live) {
        n.pos.copy(w);
        n.vel.set(0, 0, 0);
        n.live = true;
      }
      spring3(n.pos, n.vel, w, hz, dp, dt);
      const T = this.toModel(V().copy(n.pos));
      // aim: face the other monster, plus whatever the move asks for
      let py = 0,
        yw = 0;
      if (this.look && s.look.x > 0.05) {
        t2.copy(this.look);
        this.toModel(t2).sub(T);
        const L = Math.hypot(t2.x, t2.z);
        if (t2.x > 0.2) {
          py = clamp(Math.atan2(t2.y, L) / D, -38, 30) * s.look.x;
          yw = clamp(Math.atan2(-t2.z, t2.x) / D, -34, 34) * s.look.x;
        }
      }
      spring(n.pitch, py + hp + Math.sin(tm * 1.4) * 2.2 * calm, hz, 0.75, dt);
      spring(n.yaw, yw + hw + Math.sin(tm * 0.9 + 1.5) * 3.5 * calm, hz, 0.75, dt);
      spring(n.roll, hr + Math.sin(tm * 0.7) * 2 * calm, hz, 0.7, dt);
      spring(n.flinch, 0, 3.4, 0.35, dt);
      spring(n.jaw, jaw, Math.max(6, hz * 1.4), 0.7, dt);
      const hd = n.head.head;
      const qh = eul(Qs[hd], n.roll.x, n.yaw.x, n.pitch.x + n.flinch.x);
      const d0 = t2.copy(n.dir[0]).applyQuaternion(Qs[c]).clone();
      const d1 = t3
        .copy(n.dir[nb - 1])
        .applyQuaternion(q2.identity().slerp(qh, 0.75))
        .clone();
      this.bend(P[b0], T, d0, d1, n.J, n.bones, c, n.L, n.pts ?? (n.pts = n.J.map(() => V())));
      P[hd].copy(n.pts[nb]);
      eul(Qs[hd], n.roll.x, n.yaw.x, n.pitch.x + n.flinch.x);
      const jb = n.head.jaw;
      P[jb].copy(this.off[jb]).applyQuaternion(Qs[hd]).add(P[hd]);
      Qs[jb].copy(Qs[hd]).multiply(eul(q2, 0, 0, -clamp(n.jaw.x + 1.5 + Math.sin(tm * 1.55) * 1.5 * calm, -2, 60)));
    });
  }

  solveTail(dt) {
    const s = this.s,
      P = this.P,
      Qs = this.Q,
      T = this.tail;
    const n = T.bones.length;
    const h = this.hips;
    const b0 = T.bones[0];
    P[b0].copy(this.off[b0]).applyQuaternion(Qs[h]).add(P[h]);
    const p = T.p,
      v = T.v;
    const root = this.toWorld(V().copy(P[b0]));
    const S = this.scale;
    const seg = T.seg * S;
    const over = clamp(s.over.x, 0, 1.1);
    if (over > 0.02) {
      // scorpion: up, over the back and down in front
      const tip = V().set(1.75 + s.ox.x, 1.9 + s.oy.x, 0);
      const d0 = t2.set(-0.75, 0.75, 0).clone(),
        d1 = t3.set(0.85, -0.5, 0).clone();
      const pts = T.curve;
      const keep = T.bones.map((b) => [P[b].clone(), Qs[b].clone()]);
      this.bend(P[b0].clone(), tip, d0, d1, T.J, T.bones, h, T.L, pts);
      T.bones.forEach((b, i) => {
        P[b].copy(keep[i][0]);
        Qs[b].copy(keep[i][1]);
      });
    }
    if (!T.live) {
      p[0].copy(root);
      let q = Qs[h].clone();
      for (let i = 1; i <= n; i++) {
        p[i].copy(p[i - 1]).addScaledVector(t1.copy(T.dir[i - 1]).applyQuaternion(this.g.quaternion), seg);
        v[i].set(0, 0, 0);
      }
      T.live = true;
      void q;
    }
    const yawNow = this.yaw + s.turn.x * D;
    if (T.yaw !== undefined) {
      let dy = yawNow - T.yaw;
      if (Math.abs(dy) < 1.5 && Math.abs(dy) > 1e-4)
        for (let i = 1; i <= n; i++) {
          const k = dy * lerp(1, 0.8, i / n);
          const ca = Math.cos(k),
            sa = Math.sin(k);
          const ax = p[i].x - this.x,
            az = p[i].z;
          p[i].x = this.x + ax * ca + az * sa;
          p[i].z = -ax * sa + az * ca;
          const vx = v[i].x,
            vz = v[i].z;
          v[i].x = vx * ca + vz * sa;
          v[i].z = -vx * sa + vz * ca;
        }
    }
    T.yaw = yawNow;
    p[0].copy(root);
    T.wave += dt * (2.1 + Math.abs(this.vx) * 2.2) * (this.vx * this.dir < -0.1 ? -1 : 1);
    const gq = this.g.quaternion;
    const limp = clamp(s.limp.x, 0, 1);
    let prev = q3.copy(gq).multiply(Qs[h]);
    const pq = [prev.clone()];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const par = pq[i - 1];
      const dir = t1.copy(T.dir[i - 1]);
      let bx, by;
      if (T.ground) {
        by = ((Math.cos(T.wave - i * 0.78) * (0.24 + 0.42 * u)) / D) * 0.55 * (1 - over) + s.ts.x * 0.12;
        bx = 0;
        dir.set(-1, i === 1 ? -0.1 : 0, 0);
      } else {
        by = Math.sin(this.time * 1.15 - i * 0.55) * 3.2 * (1 - s.stiff.x * 0.6) + (s.ts.x / n) * 1.6;
        bx = (-(s.tu.x * (1 - u) * 1.7 + s.tc.x * u * 1.8) / n) * 1.0;
      }
      if (i > 1 && !T.ground) {
        t2.copy(T.dir[i - 1]);
        dir.copy(t2);
      }
      dir.applyQuaternion(eul(q1, 0, by, bx));
      if (T.ground) dir.applyQuaternion(i === 1 ? gq : par);
      else dir.applyQuaternion(par);
      const goal = t3.copy(p[i - 1]).addScaledVector(dir, seg);
      if (T.ground) goal.y = lerp(goal.y, T.r[i] * S * 0.96 + 0.01, clamp(i * 0.7, 0, 1) * (1 - over));
      let hz = lerp(3.8, 1.6, u) * (1 + s.stiff.x * 0.5),
        dm = lerp(1.05, 0.85, u);
      if (over > 0.02) {
        t4.copy(T.curve[i]);
        this.toWorld(t4);
        goal.lerp(t4, Math.min(1, over));
        hz = lerp(hz, 8, Math.min(1, over));
        dm = lerp(dm, 0.6, over);
      }
      if (limp > 0.1) {
        goal.y -= 0.3 * limp;
      }
      spring3(p[i], v[i], goal, hz, dm, dt);
      t2.subVectors(p[i], p[i - 1]);
      const L = t2.length() || 1;
      p[i].copy(p[i - 1]).addScaledVector(t2, seg / L);
      const floor = T.r[i] * S * 0.95;
      if (p[i].y < floor) {
        p[i].y = floor;
        if (v[i].y < 0) v[i].y *= -0.1;
        v[i].x *= 0.985;
      }
      // carry orientation down the chain
      t2.copy(T.dir[i - 1]).applyQuaternion(par);
      t4.subVectors(p[i], p[i - 1]).normalize();
      const q = Q().setFromUnitVectors(t2, t4).multiply(par);
      if (T.ground) {
        t5.set(0, 1, 0).applyQuaternion(q);
        q.premultiply(q2.setFromAxisAngle(t4, clamp(t6.set(0, 1, 0).cross(t4).dot(t5), -1, 1) * 0.9 * (1 - over)));
      }
      pq.push(q);
    }
    const iq = q1.copy(gq).invert();
    const mp = V();
    for (let i = 0; i < n; i++) {
      const b = T.bones[i];
      this.toModel(mp.copy(p[i]));
      P[b].copy(mp);
      Qs[b].copy(iq).multiply(pq[i + 1]);
    }
    const H = this.rig.tailHead;
    if (H) {
      this.toModel(mp.copy(p[n]));
      P[H.head].copy(mp);
      const lb = T.bones[n - 1];
      Qs[H.head]
        .copy(Qs[lb])
        .multiply(eul(q2, 0, Math.sin(this.time * 1.7) * 14 * (1 - over), Math.sin(this.time * 1.2) * 10 * (1 - over)));
      P[H.jaw].copy(this.off[H.jaw]).applyQuaternion(Qs[H.head]).add(P[H.head]);
      spring(this.tj, over > 0.2 ? s.jaw.x : 6 + Math.max(0, Math.sin(this.time * 0.9)) * 14, 5, 0.7, dt);
      Qs[H.jaw].copy(Qs[H.head]).multiply(eul(q2, 0, 0, this.tj.x));
    }
  }

  solveWings(dt) {
    if (!this.wings.length) return;
    const s = this.s,
      P = this.P,
      Qs = this.Q,
      c = this.chest;
    const o = clamp(s.wing.x, -0.1, 1.2);
    const beast = this.kind === 'beast';
    const fl = s.flap.x + Math.sin(this.time * 1.9) * 2.0;
    void dt;
    for (const w of this.wings) {
      const [b0, b1, b2] = w.bones;
      const k = w.side;
      P[b0].copy(this.off[b0]).applyQuaternion(Qs[c]).add(P[c]);
      // folded: swept back along the body, joints closed. spread: up and out.
      Qs[b0].copy(Qs[c]).multiply(eul(q1, (lerp(-26, 10, o) + fl) * k, lerp(20, -12, o) * k, lerp(beast ? 38 : 30, -10, o)));
      P[b1].copy(this.off[b1]).applyQuaternion(Qs[b0]).add(P[b0]);
      Qs[b1].copy(Qs[b0]).multiply(eul(q1, fl * 0.5 * k, 0, lerp(-34, 8, o)));
      P[b2].copy(this.off[b2]).applyQuaternion(Qs[b1]).add(P[b1]);
      Qs[b2].copy(Qs[b1]).multiply(eul(q1, fl * 0.7 * k, 0, lerp(58, -6, o)));
      w.fing.forEach((f, i) => {
        P[f].copy(this.off[f]).applyQuaternion(Qs[b2]).add(P[b2]);
        Qs[f].copy(Qs[b2]).multiply(eul(q1, fl * 0.6 * k, 0, lerp(26 - i * 15, 2 - i * 2, o)));
      });
    }
  }

  solveFloppy(dt) {
    // hangers-on feel the body's jerks: collar spikes, kraken beards, and (through the shader) manes and wing skin
    const c = this.toWorld(t1.copy(this.P[this.chest])).clone();
    if (!this.seen) {
      this.last.copy(c);
      this.seen = true;
    }
    const v = V().subVectors(c, this.last).divideScalar(Math.max(dt, 1e-4));
    this.acc.lerp(t2.subVectors(this.vel, v), 0.25);
    this.vel.copy(v);
    this.last.copy(c);
    const inv = q1.copy(this.g.quaternion).invert();
    const lag = V().copy(this.vel).multiplyScalar(-0.05).applyQuaternion(inv).clampLength(0, 0.4);
    this.mesh.dials.uSway.value.copy(lag);
    for (const f of this.floppy) {
      const p = this.par[f.a];
      const wob = f.beard ? 7 : 5;
      const gx = clamp(-lag.x * f.k * 5, -45, 45) + Math.sin(this.time * 1.6 + f.a) * wob,
        gz = clamp(lag.z * f.k * 5, -40, 40) + Math.cos(this.time * 1.3 + f.a * 1.7) * wob;
      spring(f.z, gx + (f.beard ? this.s.jaw.x * 1.2 : 0), f.hz, 0.32, dt);
      spring(f.x, gz, f.hz, 0.32, dt);
      this.P[f.a].copy(this.off[f.a]).applyQuaternion(this.Q[p]).add(this.P[p]);
      this.Q[f.a].copy(this.Q[p]).multiply(eul(q2, f.x.x, 0, f.z.x));
      if (f.beard) this.Q[f.a].slerp(q3.identity(), 0.35);
      this.P[f.b].copy(this.off[f.b]).applyQuaternion(this.Q[f.a]).add(this.P[f.a]);
      this.Q[f.b].copy(this.Q[f.a]).multiply(eul(q2, f.x.x * 0.9, 0, f.z.x * 0.9));
    }
  }

  // Hand the finished pose to the renderer.
  flush() {
    const G = this.g.matrixWorld;
    const one = t1.set(1, 1, 1);
    const B = this.mesh.bones;
    for (let i = 0; i < this.n; i++) B[i].matrixWorld.compose(this.P[i], this.Q[i], one).premultiply(G);
    const d = this.mesh.dials;
    d.uTime.value = this.time;
    d.uAngry.value = this.s.angry.x;
    const t = (this.time * 0.31) % 1;
    d.uBlink.value = Math.max(this.s.blink.x, t < 0.035 ? Math.sin((t / 0.035) * Math.PI) : 0);
  }
}
export { X };
