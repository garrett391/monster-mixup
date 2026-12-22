// Six powers. Each starts from the mouths the monster actually has, so three heads breathe three fires.
import * as THREE from 'three';
import { POWER_COLOR } from './catalog.js';

const V = () => new THREE.Vector3();
const M = new THREE.Matrix4(),
  Qn = new THREE.Quaternion(),
  S = V(),
  P = V(),
  a = V(),
  b = V(),
  c = V();
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0);
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;

// Meshes the powers borrow: beams, bolts, venom globs, rock spikes, ice.
export class Arsenal {
  constructor(scene, fx, ground, city) {
    this.scene = scene;
    this.fx = fx;
    this.ground = ground;
    this.city = city;
    this.time = 0;
    this.globs = [];
    this.spikes = [];
    this.ice = [];
    this.bolts = [];
    this.beams = [];
    const bm = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color('#ff4a6a') }, uA: { value: 0 } },
        vertexShader:
          'varying vec3 vN, vV; varying float vX; void main() { vX = position.x; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
        fragmentShader:
          'varying vec3 vN, vV; varying float vX; uniform float uT, uA; uniform vec3 uC; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float w = 0.80 + 0.20 * sin(vX * 26.0 - uT * 60.0); vec3 c = uC * uC * pow(f, 1.1) * 2.0 * w + vec3(1.0, 0.80, 0.72) * pow(f, 22.0) * 1.3; gl_FragColor = vec4(c * uA, 1.0); }',
      });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(cyl, bm());
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 7;
      scene.add(m);
      this.beams.push(m);
    }
    this.globMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshStandardMaterial({ color: '#5fd21a', emissive: '#4fae10', emissiveIntensity: 0.9, roughness: 0.08 }),
      24
    );
    const rock = new THREE.ConeGeometry(0.34, 1, 6, 3).translate(0, 0.42, 0);
    {
      const p = rock.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + Math.sin(i * 12.9) * 0.16;
        p.setXYZ(i, p.getX(i) * k + p.getY(i) * 0.1, p.getY(i), p.getZ(i) * k);
      }
      rock.computeVertexNormals();
    }
    this.spikeMesh = new THREE.InstancedMesh(
      rock,
      new THREE.MeshStandardMaterial({ color: '#8a7866', roughness: 0.95, flatShading: true }),
      40
    );
    this.iceMesh = new THREE.InstancedMesh(
      rock,
      new THREE.MeshStandardMaterial({
        color: '#bfeaff',
        emissive: '#3aa0d8',
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.1,
        transparent: true,
        opacity: 0.82,
        flatShading: true,
      }),
      40
    );
    for (const m of [this.globMesh, this.spikeMesh, this.iceMesh]) {
      m.frustumCulled = false;
      m.castShadow = true;
      m.count = 0;
      scene.add(m);
    }
    this.boltMat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      color: new THREE.Color(1.6, 2.1, 3.4),
    });
  }

  beam(i, from, to, color, width) {
    const m = this.beams[i % this.beams.length];
    m.visible = true;
    m.userData.t = 0.05;
    m.position.copy(from);
    const d = a.subVectors(to, from);
    const L = d.length();
    m.quaternion.setFromUnitVectors(X, d.normalize());
    const w = width * (0.88 + 0.12 * Math.sin(this.time * 70 + i));
    m.scale.set(L, w, w);
    m.material.uniforms.uC.value.set(color);
    m.material.uniforms.uA.value = 1;
    m.material.uniforms.uT.value = this.time;
  }

  // A forked bolt, redrawn a few times before it fades.
  bolt(from, to, width = 0.07, life = 0.16, fork = 2) {
    const N = 13;
    const pts = [from.clone()];
    const d = a.subVectors(to, from).clone();
    const L = d.length();
    for (let i = 1; i < N; i++) {
      const u = i / N;
      const k = Math.sin(u * Math.PI) * L * 0.075;
      pts.push(
        V()
          .copy(from)
          .addScaledVector(d, u)
          .add(b.set(rnd(k), rnd(k * 1.4), rnd(k)))
      );
    }
    pts.push(to.clone());
    const pos = [],
      idx = [];
    const add = (q, w0) => {
      const base = pos.length / 3;
      for (let i = 0; i < q.length; i++) {
        const w = w0 * (1 - (i / q.length) * 0.45) * (0.7 + Math.random() * 0.6);
        pos.push(q[i].x, q[i].y - w, q[i].z, q[i].x, q[i].y + w, q[i].z);
        if (i) {
          const n = base + i * 2;
          idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        }
      }
    };
    add(pts, width);
    for (let f = 0; f < fork; f++) {
      const s = 3 + Math.floor(Math.random() * 6);
      const q = [pts[s].clone()];
      const e = b
        .copy(d)
        .normalize()
        .multiplyScalar(L * 0.05)
        .clone();
      e.y += rnd(0.22);
      e.z += rnd(0.12);
      for (let i = 0; i < 5; i++)
        q.push(
          q[i]
            .clone()
            .add(e)
            .add(c.set(rnd(0.08), rnd(0.12), rnd(0.08)))
        );
      add(q, width * 0.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.boltMat);
    m.frustumCulled = false;
    m.renderOrder = 8;
    this.scene.add(m);
    this.bolts.push({ m, t: 0, life });
  }

  freeze(f) {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 6.283;
      const r = f.r * (0.55 + Math.random() * 0.35);
      this.ice.push({
        x: f.x + Math.cos(t) * r,
        z: Math.sin(t) * r * 0.75,
        s: 0.45 + Math.random() * 0.8,
        q: new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rnd(0.35) + Math.sin(t) * 0.35, Math.random() * 6, -Math.cos(t) * 0.35 + rnd(0.2))
        ),
        t: 0,
        life: 1.45,
        f,
      });
    }
  }

  shatter(f) {
    for (const i of this.ice)
      if (i.f === f && i.t < i.life) {
        i.life = i.t;
        this.fx.bits(i.x, i.s * 0.5, i.z, 4, '#cdf0ff', 2.6, 0.06);
      }
    this.fx.puff(f.x, 1, 0.5, 4, 0.4, '#dff4ff', 0.6);
  }

  clear() {
    for (const q of this.bolts) {
      this.scene.remove(q.m);
      q.m.geometry.dispose();
    }
    this.bolts = [];
    this.globs = [];
    this.spikes = [];
    this.ice = [];
    for (const m of this.beams) m.visible = false;
    for (const m of [this.globMesh, this.spikeMesh, this.iceMesh]) m.count = 0;
  }

  update(dt) {
    this.time += dt;
    for (const m of this.beams) if (m.visible && (m.userData.t -= dt) <= 0) m.visible = false;
    for (const q of this.bolts) {
      q.t += dt;
      q.m.visible = Math.random() > 0.25;
      if (q.t > q.life) {
        this.scene.remove(q.m);
        q.m.geometry.dispose();
      }
    }
    this.bolts = this.bolts.filter((q) => q.t <= q.life);
    let n = 0;
    for (const g of this.globs) {
      g.t += dt;
      g.step(g, dt);
      if (g.dead) continue;
      const w = 1 + Math.sin(g.t * 22 + g.k) * 0.16;
      M.compose(
        P.copy(g.p),
        Qn.setFromUnitVectors(X, a.copy(g.v).normalize()),
        S.set(g.r * w * 1.25, g.r / Math.sqrt(w), g.r / Math.sqrt(w))
      );
      this.globMesh.setMatrixAt(n++, M);
    }
    this.globs = this.globs.filter((g) => !g.dead);
    this.globMesh.count = n;
    this.globMesh.instanceMatrix.needsUpdate = true;
    const rise = (L, mesh, up, down) => {
      let k = 0;
      for (const s of L) {
        s.t += dt;
        if (s.t < 0) continue;
        const h = Math.min(1, s.t / up) * (s.t > s.life - down ? Math.max(0, (s.life - s.t) / down) : 1);
        const e = 1 - (1 - h) * (1 - h);
        M.compose(P.set(s.x, -0.1, s.z), s.q, S.set(s.s * (0.6 + 0.4 * e), s.s * 1.25 * e, s.s * (0.6 + 0.4 * e)));
        if (k < 40) mesh.setMatrixAt(k++, M);
      }
      mesh.count = k;
      mesh.instanceMatrix.needsUpdate = true;
      return L.filter((s) => s.t < s.life);
    };
    this.spikes = rise(this.spikes, this.spikeMesh, 0.09, 0.45);
    this.ice = rise(this.ice, this.iceMesh, 0.14, 0.12);
  }
}

// One use of a power, from the first ember to the last.
export class Cast {
  constructor(f, foe, A, say) {
    this.f = f;
    this.foe = foe;
    this.A = A;
    this.say = say;
    this.t = 0;
    this.tick = 0;
    this.k = f.recipe.power;
    this.color = POWER_COLOR[this.k];
    this.on = false;
    this.done = false;
    this.count = 0;
    this.hit = 0;
  }

  mouth(i, out) {
    const f = this.f,
      H = f.pup.rig.heads[i];
    const m = H.J.map((v, k) => v + H.kindMuzzle[k] * H.s);
    f.pup.at(H.head, m, out);
    return out;
  }

  // where to aim: the other one's chest, but never backwards
  aim(from, out) {
    const e = this.foe;
    out.set(e.x, e.pup.y + e.top * 0.6, 0).sub(from);
    if (out.x * this.f.dir < 0.6) out.x = 0.6 * this.f.dir;
    const flat = Math.abs(out.x);
    out.y = Math.max(-flat * 0.7, Math.min(flat * 0.55, out.y));
    return out.normalize();
  }

  near(range) {
    const e = this.foe;
    const gap = (e.x - this.f.x) * this.f.dir;
    return gap > 0 && gap < range + e.r && e.state !== 'down' && !e.gone;
  }

  start() {
    this.on = true;
    this.say(this.k, 1, this.f.x);
    const f = this.f;
    if (this.k === 'quake') this.quake();
    if (this.k === 'venom') this.next = 0;
    f.pup.jolt({ lean: 60 });
  }

  stop() {
    this.on = false;
    this.done = true;
    this.say.stop?.(this.k);
    if (this.k === 'ice' && this.hit >= 3 && !this.foe.guarding) this.foe.freeze(1.25, this.f);
  }

  update(dt) {
    if (!this.on) return;
    this.t += dt;
    const { f, foe, A } = this;
    const n = f.pup.rig.heads.length;
    const fx = A.fx;
    const big = n === 1 ? 1.25 : n === 2 ? 1.0 : n === 3 ? 0.85 : 0.66;
    this.tick -= dt;
    const beat = this.tick <= 0;
    const face = this.wall ?? (this.wall = { x: 0, dir: f.dir });
    face.x = foe.x - f.dir * foe.r * 0.42;
    const wall = this.near(9) && foe.pup.y < 2 ? face : null;
    f.pup.jolt({ hx: rnd(0.5), lean: rnd(14), hy: rnd(0.4) });
    for (let i = 0; i < n; i++) {
      const p = this.mouth(i, V());
      const d = this.aim(p, V());
      if (this.k === 'fire') {
        fx.fire(p, d, 0.55, 8.2, big, wall);
        if (i === 0) fx.light(p.x + d.x * 1.5, p.y + d.y * 1.5, 2.4, '#ff8a3a', 15, 0.12);
        if (Math.random() < 0.1) A.ground.scorch(f.x + f.dir * (1.8 + Math.random() * 2.6), rnd(0.4), 0.35, 0.16);
      }
      if (this.k === 'ice') {
        fx.frost(p, d, 0.6, 7.2, wall);
        if (i === 0) fx.light(p.x + d.x * 1.5, p.y + d.y * 1.5, 2.2, '#8fdcff', 9, 0.12);
      }
      if (this.k === 'beam') {
        const e = foe;
        const live = this.near(20) && Math.abs(p.y + d.y * Math.abs(e.x - p.x) - (e.pup.y + e.top * 0.55)) < e.top * 0.62;
        const L = live ? Math.abs(e.x - p.x) - e.r * 0.42 : 14;
        const q = V().copy(p).addScaledVector(d, L);
        A.beam(i, p, q, this.color, 0.15 * big);
        fx.glow.add({
          x: p.x,
          y: p.y,
          z: p.z + 0.1,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0.06,
          s0: 0.7 * big,
          s1: 0.9 * big,
          r: Math.random() * 6,
          c: [1.3, 0.16, 0.22],
          a: 1,
          tile: 1,
          fade: 0.5,
        });
        if (live) {
          if (beat || Math.random() < 0.4) fx.sparks(q.x, q.y, q.z + 0.3, 2, '#ff9aa8', 4.5, -f.dir);
          fx.glow.add({
            x: q.x,
            y: q.y,
            z: q.z + 0.3,
            vx: 0,
            vy: 0,
            vz: 0,
            life: 0.07,
            s0: 0.7,
            s1: 1.0,
            r: Math.random() * 6,
            c: [1.3, 0.22, 0.24],
            a: 1,
            tile: 1,
            fade: 0.5,
          });
        } else if (Math.abs(q.x) > 7.5 && beat) A.city.end(Math.sign(q.x), this.say);
        if (i === 0) fx.light(q.x, q.y, 1.9, '#ff3a52', 9, 0.1);
      }
    }
    if (this.k === 'lightning' && this.t >= this.count * 0.21 && this.count < 3) {
      this.count++;
      const reach = this.near(8.5);
      for (let i = 0; i < n; i++) {
        const p = this.mouth(i, V());
        const q = reach
          ? V().set(foe.x + rnd(0.35), foe.pup.y + foe.top * (0.35 + Math.random() * 0.45), 0.2)
          : V().copy(p).addScaledVector(this.aim(p, V()), 6);
        A.bolt(p, q, 0.075 * big, 0.17, 2);
        A.bolt(p, q, 0.035 * big, 0.12, 1);
        fx.flash(p.x, p.y, p.z + 0.2, 0.7, '#a9c8ff', 0.12);
        if (reach) fx.flash(q.x, q.y, q.z + 0.4, 1.1, '#a9c8ff', 0.16);
      }
      fx.light(reach ? foe.x : f.x + f.dir * 3, 2.2, 2, '#9fc0ff', 46, 0.16);
      fx.shake = Math.max(fx.shake, 0.4);
      this.say('zap', 1, f.x);
      if (reach) foe.take({ dmg: 6.1, push: 1.6, stun: 0.34, power: true, zap: true }, f, V().set(foe.x, 1.9, 0));
    }
    if (this.k === 'venom' && this.t >= this.next) {
      const m = Math.max(3, n);
      const i = this.count % n;
      this.count++;
      this.next += 0.66 / m;
      if (this.count <= m) this.spit(i, big);
    }
    if (beat && ['fire', 'ice', 'beam'].includes(this.k)) {
      this.tick = 0.105;
      const range = this.k === 'fire' ? 4.3 : this.k === 'ice' ? 4.2 : 20;
      const high = foe.pup.y > 1.5;
      if (this.near(range) && !(high && this.k !== 'fire')) {
        const D = { fire: 2.2, ice: 1.75, beam: 2.25 }[this.k];
        this.hit++;
        foe.take(
          {
            dmg: D,
            push: { fire: 2.5, ice: 1.3, beam: 2.9 }[this.k],
            stun: 0.16,
            power: true,
            stream: true,
            burn: this.k === 'fire',
            chill: this.k === 'ice',
          },
          f,
          V().set(foe.x - f.dir * foe.r * 0.5, foe.pup.y + foe.top * 0.6, 0.2)
        );
      }
      if (this.k === 'fire' && Math.random() < 0.3) A.city.damage(f.x + f.dir * 3, 0.8, 0.22, this.say);
    }
  }

  // Venom that hunts: up out of the mouth, then round to wherever the other one has gone.
  spit(i, big) {
    const { f, foe, A } = this;
    const p = this.mouth(i, V());
    this.say('spit', 0.9, f.x);
    A.fx.goo(p.x, p.y, p.z, 5, '#8dff2e', 2);
    const v = V().set(f.dir * (3.2 + Math.random()), 3.6 + Math.random() * 1.6, rnd(1.2));
    const say = this.say;
    A.globs.push({
      p,
      v,
      r: 0.17 * (0.7 + big * 0.5),
      t: 0,
      k: Math.random() * 9,
      step: (g, dt) => {
        const tx = foe.x,
          ty = foe.pup.y + foe.top * 0.6;
        a.set(tx - g.p.x, ty - g.p.y, 0.1 - g.p.z);
        const L = a.length();
        const turn = Math.min(1, Math.max(0, g.t - 0.22) * 2.2);
        const sp = 4.6 + g.t * 5.5;
        g.v.lerp(a.normalize().multiplyScalar(sp), 1 - Math.exp(-dt * 9 * turn));
        if (turn < 0.3) g.v.y -= 5 * dt;
        g.p.addScaledVector(g.v, dt);
        if (Math.random() < 0.7)
          A.fx.glow.add({
            x: g.p.x,
            y: g.p.y,
            z: g.p.z,
            vx: g.v.x * 0.1,
            vy: g.v.y * 0.1,
            vz: 0,
            life: 0.35,
            s0: g.r * 2.0,
            s1: 0.05,
            r: 0,
            c: [0.35, 0.9, 0.08],
            a: 0.55,
            tile: 0,
            g: -2,
            fade: 0.2,
          });
        const hit = L < foe.r * 0.62 + g.r && !foe.gone;
        if (hit || g.p.y < 0.06 || g.t > 3) {
          g.dead = true;
          A.fx.goo(g.p.x, g.p.y, g.p.z, 12, '#8dff2e', 3.2);
          A.fx.flash(g.p.x, g.p.y, g.p.z + 0.4, 0.8, '#8dff2e', 0.14);
          A.fx.light(g.p.x, g.p.y, 1.4, '#8dff2e', 10, 0.2);
          A.ground.puddle(g.p.x, 0.1, 0.3, 0.8);
          say('splat', 0.9, g.p.x);
          if (hit)
            foe.take({ dmg: 15.5 / Math.max(3, this.count), push: 1.3, stun: 0.26, power: true, poison: 2.4 }, f, g.p.clone());
        }
      },
    });
  }

  // Both fists down: spikes run along the street.
  quake() {
    const { f, foe, A } = this;
    A.fx.shake = 0.9;
    A.ground.cracks(f.x + f.dir * 1.1, 0, 1.3, 11, 1);
    const N = 11;
    let struck = false;
    const say = this.say;
    this.wave = { t: 0, i: 0 };
    f.later.push({
      t: 0,
      step: (o, dt) => {
        o.t += dt;
        while (this.wave.i < N && o.t > this.wave.i * 0.052) {
          const i = this.wave.i++;
          const x = f.x0 + f.dir0 * (1.5 + i * 0.52);
          if (Math.abs(x) > 7.4) continue;
          const h = 0.75 + Math.sin((i / N) * 3.1) * 0.75;
          for (const z of [-0.35, 0.05, 0.42])
            A.spikes.push({
              x: x + rnd(0.15),
              z: z + rnd(0.1),
              s: h * (0.7 + Math.random() * 0.5) * (z > 0.2 ? 0.6 : 1),
              q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0.25), Math.random() * 6, -f.dir0 * 0.3 + rnd(0.2))),
              t: -Math.random() * 0.03,
              life: 0.95,
            });
          A.fx.slam(x, 0, 0.55);
          A.fx.shake = Math.max(A.fx.shake, 0.45);
          A.city.crush(x, 0, 0.5, say);
          A.ground.cracks(x, rnd(0.3), 0.5, 5, 0.7);
          if (i % 3 === 0) say('rock', 0.8, x);
          if (!struck && Math.abs(foe.x - x) < foe.r + 0.45 && foe.pup.y < 0.5 && !foe.gone) {
            struck = true;
            foe.take(
              { dmg: 12.5, push: 3.6, lift: 6.2, stun: 0.5, heavy: true, power: true, low: false },
              f,
              V().set(foe.x, 0.8, 0.3)
            );
          }
        }
        return o.t > 1;
      },
    });
    f.x0 = f.x;
    f.dir0 = f.dir;
  }
}
export { Y };
