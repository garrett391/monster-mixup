// Dust, smoke, fire, sparks, goo, ice, lightning, beams and flying rubble.
import * as THREE from 'three';
import { valueNoise as N, fbm } from '../creature/textures.js';

const C = new THREE.Color(),
  M = new THREE.Matrix4(),
  Qn = new THREE.Quaternion(),
  S = new THREE.Vector3(),
  P = new THREE.Vector3(),
  E = new THREE.Euler();
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Billowing puffs with real relief, so the sun can light one side of a dust cloud.
function smokeSheet() {
  const T = 192,
    n = 2,
    W = T * n;
  const D = new Uint8Array(W * W * 4);
  let s = 3;
  const R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let q = 0; q < n * n; q++) {
    const B = [];
    for (let i = 0; i < 15; i++) {
      const a = R() * 6.283,
        d = Math.pow(R(), 0.6) * 0.3;
      B.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.1 + R() * 0.12 * (1 - d)]);
    }
    B.push([0.5, 0.5, 0.24]);
    const H = new Float32Array(T * T);
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const u = i / T,
          v = j / T;
        let h = 0;
        for (const [x, y, r] of B) {
          const d = (u - x) ** 2 + (v - y) ** 2;
          if (d < r * r) {
            const z = Math.sqrt(r * r - d);
            h = Math.max(h, z) + z * 0.1;
          }
        }
        H[j * T + i] = h * (0.72 + 0.56 * fbm(u * 9 + q * 7, v * 9 + q * 3, 64, 4));
      }
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const at = (a, b) => H[Math.min(T - 1, Math.max(0, b)) * T + Math.min(T - 1, Math.max(0, a))];
        const h = at(i, j);
        const nx = (at(i - 2, j) - at(i + 2, j)) * 9,
          ny = (at(i, j - 2) - at(i, j + 2)) * 9;
        const l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        const o = (((q >> 1) * T + j) * W + (q & 1) * T + i) * 4;
        D[o] = (nx * l * 0.5 + 0.5) * 255;
        D[o + 1] = (ny * l * 0.5 + 0.5) * 255;
        D[o + 2] = Math.min(255, h * 900);
        D[o + 3] = step(0.02, 0.2, h) * 255;
      }
  }
  const t = new THREE.DataTexture(D, W, W, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Glowing shapes: 0 orb, 1 burst, 2 ring, 3 streak, 4-7 flames, 8 snow, 9 drop.
export const TILE = { orb: 0, burst: 1, ring: 2, streak: 3, flame: 4, snow: 8, drop: 9 };
function glowSheet() {
  const T = 128,
    W = T * 4;
  const D = new Uint8Array(W * W);
  const put = (q, f) => {
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const u = ((i + 0.5) / T) * 2 - 1,
          v = ((j + 0.5) / T) * 2 - 1;
        D[((q >> 2) * T + j) * W + (q & 3) * T + i] = Math.max(0, Math.min(1, f(u, v))) * 255;
      }
  };
  const len = Math.hypot;
  put(0, (u, v) => Math.pow(Math.max(0, 1 - len(u, v)), 2.2));
  put(1, (u, v) => {
    const r = len(u, v),
      a = Math.atan2(v, u);
    const sp =
      Math.pow(Math.abs(Math.cos(a * 4 + 0.4)), 9) * 0.75 + Math.pow(Math.abs(Math.cos(a * 3.0 + 1.3)), 16) * 0.65 + 0.12;
    return Math.max(0, sp * (1 - r) * 1.7 * (1 - r) + Math.pow(Math.max(0, 1 - r * 2.2), 2));
  });
  put(2, (u, v) => {
    const r = len(u, v);
    return Math.exp(-Math.pow((r - 0.8) * 16, 2)) + 0.3 * step(0.3, 0.8, r) * (1 - step(0.8, 0.86, r));
  });
  put(3, (u, v) => Math.pow(Math.max(0, 1 - Math.abs(v) * 7), 1.5) * Math.pow(Math.max(0, 1 - Math.abs(u)), 0.8));
  for (let q = 0; q < 4; q++)
    put(4 + q, (u, v) => {
      const n = fbm(u * 2.2 + q * 11 + 20, v * 1.6 + q * 5 + 20, 64, 4),
        m = fbm(u * 5 + q * 3 + 40, v * 4 + 9, 64, 3);
      const x = u + (n - 0.5) * 0.8,
        y = v + (m - 0.5) * 0.5;
      const w = 0.52 * (1 - 0.35 * y);
      const d = len(x / w, y * 0.92);
      return step(1.05, 0.3, d) * (0.55 + 0.7 * n);
    });
  put(8, (u, v) => {
    const r = len(u, v),
      a = Math.atan2(v, u);
    const k = Math.abs(Math.sin(a * 3));
    return step(0.1, 0.0, k * r) * (1 - r) * 1.5 + Math.pow(Math.max(0, 1 - r * 3), 1.5);
  });
  put(9, (u, v) => {
    const r = len(u * 1.15, v);
    return step(0.75, 0.55, r) * 0.55 + Math.pow(Math.max(0, 1 - len(u + 0.2, v - 0.25) * 3), 2);
  });
  const t = new THREE.DataTexture(D, W, W, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

class Sheet {
  constructor(max, tex, lit) {
    this.max = max;
    this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, s) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a.array;
    };
    this.A = at('aPos', 4);
    this.B = at('aCol', 4);
    this.K = at('aRot', 4);
    this.g = g;
    g.instanceCount = 0;
    this.u = {
      uTex: { value: tex },
      uSun: { value: new THREE.Vector3(-0.5, 0.6, 0.2) },
      uSunCol: { value: new THREE.Color('#ffc890') },
      uAmb: { value: new THREE.Color('#6a6f90') },
      uFog: { value: new THREE.Color('#d98a6a') },
      uFogR: { value: new THREE.Vector2(13, 62) },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      ...(lit
        ? { blending: THREE.NormalBlending }
        : {
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
            blendEquation: THREE.AddEquation,
          }),
      vertexShader: `
      attribute vec4 aPos, aCol, aRot; varying vec2 vUv, vQ; varying vec4 vC; varying float vY, vD, vO; varying vec2 vR;
      void main() { vO = aRot.w; float s = aPos.w; float c = cos(aRot.x), n = sin(aRot.x); vec2 q = vec2(position.x * aRot.z, position.y); vQ = q; q = vec2(q.x * c - q.y * n, q.x * n + q.y * c) * s; vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0); mv.xy += q; vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vY = aPos.y + dot(vec3(q, 0.0), up); vD = -mv.z; gl_Position = projectionMatrix * mv; float t = aRot.y; vUv = (position.xy + 0.5 + vec2(mod(t, ${lit ? '2.0' : '4.0'}), floor(t / ${lit ? '2.0' : '4.0'}))) / ${lit ? '2.0' : '4.0'}; vC = aCol; vR = vec2(c, n); }`,
      fragmentShader: lit
        ? `
      uniform sampler2D uTex; uniform vec3 uSun, uSunCol, uAmb, uFog; uniform vec2 uFogR; varying vec2 vUv, vR; varying vec4 vC; varying float vY, vD;
      void main() { vec4 t = texture2D(uTex, vUv); vec2 n = t.xy * 2.0 - 1.0; n = vec2(n.x * vR.x - n.y * vR.y, n.x * vR.y + n.y * vR.x); vec3 N = normalize(vec3(n, 0.75)); vec3 L = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); float l = clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0); float a = t.a * vC.a * smoothstep(-0.02, 0.16, vY); if (a < 0.004) discard; vec3 c = vC.rgb * (uAmb * (0.65 + 0.35 * t.z) + uSunCol * l * 1.15) * (0.70 + 0.42 * t.z); c = mix(c, uFog, smoothstep(uFogR.x, uFogR.y, vD)); gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
        : `
      uniform sampler2D uTex; varying vec2 vUv; varying vec4 vC; varying float vY, vO;
      void main() { float t = texture2D(uTex, vUv).r; float a = t * vC.a * smoothstep(-0.05, 0.05, vY + 0.05); vec3 c = mix(vC.rgb, vec3(1.0, 0.97, 0.9) * max(max(vC.r, vC.g), vC.b), t * t * 0.55 * (1.0 - vO)) * a; gl_FragColor = vec4(c, a * vO);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = lit ? 5 : 6;
    this.p = [];
  }

  add(o) {
    if (this.p.length >= this.max) this.p.shift();
    o.t = 0;
    this.p.push(o);
    return o;
  }

  update(dt) {
    const L = this.p;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.life) continue;
      const d = Math.exp(-(p.drag ?? 1) * dt);
      p.vx *= d;
      p.vy = p.vy * d + (p.g ?? 0) * dt;
      p.vz *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.r += (p.vr ?? 0) * dt;
      if (p.wall && (p.x - p.wall.x) * p.wall.dir > 0) {
        const k = p.wall.dir;
        p.x = p.wall.x;
        p.vx = -k * Math.abs(p.vx) * (0.05 + Math.random() * 0.22);
        p.vy += (Math.random() - 0.35) * 5;
        p.vz = 1.2 + Math.random() * 2.6;
        p.wall = null;
        p.s0 = p.s1 * 0.45;
        p.life = 0.36 + Math.random() * 0.22;
        p.t = p.life * 0.1;
      }
      if (p.floor && p.y < 0.03) {
        p.y = 0.03;
        p.vy *= -0.3;
        p.vx *= 0.6;
      }
      L[w++] = p;
    }
    L.length = w;
    if (this.sort) L.sort((a, b) => a.z - b.z);
    const A = this.A,
      B = this.B,
      K = this.K;
    for (let i = 0; i < w; i++) {
      const p = L[i],
        u = p.t / p.life;
      const s = p.s0 + (p.s1 - p.s0) * (1 - Math.pow(1 - u, p.grow ?? 2.4));
      const a = p.a * Math.min(1, u / (p.in ?? 0.06)) * (1 - step(p.fade ?? 0.35, 1, u));
      A[i * 4] = p.x;
      A[i * 4 + 1] = p.y;
      A[i * 4 + 2] = p.z;
      A[i * 4 + 3] = s;
      const c1 = p.c1;
      const k = c1 ? Math.min(1, u * (p.cool ?? 1.6)) : 0;
      B[i * 4] = p.c[0] + (c1 ? (c1[0] - p.c[0]) * k : 0);
      B[i * 4 + 1] = p.c[1] + (c1 ? (c1[1] - p.c[1]) * k : 0);
      B[i * 4 + 2] = p.c[2] + (c1 ? (c1[2] - p.c[2]) * k : 0);
      B[i * 4 + 3] = a;
      K[i * 4] = p.r;
      K[i * 4 + 1] = p.tile;
      K[i * 4 + 2] = p.long ?? 1;
      K[i * 4 + 3] = p.solid ?? 0;
    }
    this.g.instanceCount = w;
    for (const k of ['aPos', 'aCol', 'aRot']) {
      const a = this.g.attributes[k];
      a.clearUpdateRanges();
      a.addUpdateRange(0, w * 4);
      a.needsUpdate = true;
    }
  }
}
const rgb = (h, k = 1) => {
  C.set(h);
  return [C.r * k, C.g * k, C.b * k];
};
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;

export class FX {
  constructor(scene, low = false) {
    this.low = low;
    this.scene = scene;
    this.soft = new Sheet(low ? 200 : 320, smokeSheet(), true);
    this.soft.sort = true;
    this.glow = new Sheet(low ? 340 : 560, glowSheet(), false);
    scene.add(this.soft.mesh, this.glow.mesh);
    const g = new THREE.IcosahedronGeometry(1, 0);
    this.rock = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }), 220);
    this.rock.frustumCulled = false;
    this.rock.castShadow = true;
    this.rock.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(220 * 3).fill(1), 3);
    this.rocks = [];
    scene.add(this.rock);
    M.makeScale(0, 0, 0);
    for (let i = 0; i < 220; i++) this.rock.setMatrixAt(i, M);
    this.lights = [0, 1].map(() => {
      const l = new THREE.PointLight('#ffffff', 0, 9, 1.7);
      scene.add(l);
      return { l, t: 0, life: 1, i: 0 };
    });
    this.shake = 0;
    this.timer = 0;
  }

  // ---- basics
  puff(x, y, z, n, size, color, life = 1) {
    const c = rgb(color);
    if (this.low) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++)
      this.soft.add({
        x: x + rnd(size * 0.5),
        y: y + Math.random() * size * 0.3,
        z: z + rnd(size * 0.3),
        vx: rnd(0.8) * (size + 0.3),
        vy: 0.15 + Math.random() * 0.5 * (size + 0.4),
        vz: rnd(0.3),
        life: (0.7 + Math.random() * 0.7) * life,
        s0: size * 0.7,
        s1: size * (1.9 + Math.random()),
        r: Math.random() * 6.3,
        vr: rnd(0.5),
        c,
        a: 0.62,
        tile: Math.floor(Math.random() * 4),
        drag: 1.8,
        fade: 0.2,
      });
  }

  // Dust driven out along the ground by something heavy landing.
  slam(x, z, power, color = '#b7a58e') {
    const n = Math.round((this.low ? 9 : 15) * Math.min(1.6, 0.5 + power));
    const c = rgb(color);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd(0.2);
      const v = (1.7 + Math.random() * 1.5) * (0.5 + power * 0.8);
      this.soft.add({
        x: x + Math.cos(a) * 0.15,
        y: 0.05,
        z: z + Math.sin(a) * 0.12,
        vx: Math.cos(a) * v,
        vy: 0.25 + Math.random() * 0.55 * power,
        vz: Math.sin(a) * v * 0.55,
        life: 0.55 + Math.random() * 0.6 * (0.6 + power),
        s0: 0.12,
        s1: (0.5 + Math.random() * 0.5) * (0.5 + power * 0.6),
        r: Math.random() * 6.3,
        vr: rnd(0.8),
        c,
        a: 0.72,
        tile: i & 3,
        drag: 3.2,
        fade: 0.15,
      });
    }
    this.bits(x, 0.05, z, Math.round(5 * power), '#6a645e', 1.8 * power, 0.03);
  }

  bits(x, y, z, n, color, speed, size) {
    if (this.low) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        e = 0.3 + Math.random() * 1.0;
      this.rocks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * speed * Math.random(),
        vy: e * speed,
        vz: Math.sin(a) * speed * 0.5 * Math.random() + 0.2,
        s: size * (0.5 + Math.random()),
        q: new THREE.Quaternion().setFromEuler(E.set(Math.random() * 6, Math.random() * 6, 0)),
        w: new THREE.Vector3(rnd(9), rnd(9), rnd(9)),
        t: 0,
        life: 1.1 + Math.random() * 1.1,
        c: new THREE.Color(color).multiplyScalar(0.7 + Math.random() * 0.5),
      });
      if (this.rocks.length > 220) this.rocks.shift();
    }
  }

  sparks(x, y, z, n, color, speed = 4, dir = 0) {
    const c = rgb(color, 1.6);
    if (this.low) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = dir ? (dir > 0 ? 0 : Math.PI) + rnd(1.0) : Math.random() * 6.283;
      const v = speed * (0.35 + Math.random() * 0.8);
      const vx = Math.cos(a) * v,
        vy = Math.sin(a) * v + 1.2;
      this.glow.add({
        x,
        y,
        z,
        vx,
        vy,
        vz: rnd(1),
        life: 0.22 + Math.random() * 0.35,
        s0: 0.1,
        s1: 0.03,
        long: 3.2,
        r: Math.atan2(vy, vx),
        c,
        a: 1,
        tile: TILE.streak,
        drag: 2.5,
        g: -7,
        fade: 0.4,
      });
    }
  }

  ring(x, y, z, size, color, life = 0.32) {
    this.glow.add({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life,
      s0: size * 0.2,
      s1: size,
      r: 0,
      c: rgb(color, 1.2),
      a: 0.9,
      tile: TILE.ring,
      fade: 0.1,
      grow: 3,
    });
  }

  flash(x, y, z, size, color, life = 0.16) {
    this.glow.add({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life,
      s0: size * 0.6,
      s1: size,
      r: Math.random() * 6.3,
      c: rgb(color, 1.7),
      a: 1,
      tile: TILE.burst,
      fade: 0.25,
    });
    this.glow.add({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life: life * 1.2,
      s0: size * 1.2,
      s1: size * 0.9,
      r: 0,
      c: rgb(color, 0.8),
      a: 0.8,
      tile: TILE.orb,
      fade: 0.1,
    });
  }

  light(x, y, z, color, power, life = 0.2, i = 0) {
    const L = this.lights[i];
    L.l.position.set(x, y, z);
    L.l.color.set(color);
    L.i = power;
    L.t = 0;
    L.life = life;
  }

  // A blow landing: burst, ring, chips and a jolt.
  impact(x, y, z, power, color = '#ffd27a', dir = 0) {
    this.flash(x, y, z + 0.5, 0.8 + power * 1.0, color);
    if (power > 0.5) this.ring(x, y, z + 0.5, 1.2 + power * 1.3, color);
    this.sparks(x, y, z + 0.4, Math.round(6 + power * 12), color, 3.2 + power * 3.5, dir);
    this.puff(x, y, z + 0.3, Math.round(2 + power * 3), 0.18 + power * 0.12, '#c9bda8', 0.5);
    this.light(x, y, z + 1.4, color, 9 * power + 3, 0.18);
    this.shake = Math.max(this.shake, 0.12 + power * 0.34);
  }

  // ---- what the powers are made of. d is a direction.
  fire(p, d, spread, speed, size = 1, wall = null) {
    const n = this.low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const v = speed * (0.8 + Math.random() * 0.4);
      this.glow.add({
        wall,
        x: p.x,
        y: p.y,
        z: p.z + 0.12,
        vx: d.x * v + rnd(spread),
        vy: d.y * v + rnd(spread),
        vz: d.z * v + 0.25 + rnd(spread * 0.8),
        life: 0.46 + Math.random() * 0.28,
        s0: 0.16 * size,
        s1: (0.85 + Math.random() * 0.5) * size,
        r: Math.random() * 6.3,
        vr: rnd(3),
        solid: 0.72,
        c: Math.random() < 0.3 ? [1.35, 0.72, 0.12] : [1.05, 0.36, 0.035],
        c1: [0.62, 0.05, 0.0],
        a: 0.55,
        tile: TILE.flame + Math.floor(Math.random() * 4),
        drag: 1.1,
        g: 1.1,
        fade: 0.35,
        cool: 1.5,
      });
    }
    if (Math.random() < 0.55)
      this.soft.add({
        x: p.x + d.x * 1.2,
        y: p.y + d.y * 1.2 + 0.1,
        z: p.z - 0.05,
        vx: d.x * speed * 0.6 + rnd(0.4),
        vy: 0.7 + d.y * speed * 0.5,
        vz: rnd(0.3),
        life: 0.9 + Math.random() * 0.5,
        s0: 0.25,
        s1: 1.1,
        r: Math.random() * 6.3,
        vr: rnd(1),
        c: [0.1, 0.085, 0.08],
        a: 0.4,
        tile: i4(),
        drag: 1.4,
        fade: 0.2,
      });
  }

  frost(p, d, spread, speed, wall = null) {
    for (let i = 0; i < 2; i++) {
      const v = speed * (0.8 + Math.random() * 0.4);
      this.soft.add({
        wall,
        x: p.x,
        y: p.y,
        z: p.z + 0.12,
        vx: d.x * v + rnd(spread),
        vy: d.y * v + rnd(spread),
        vz: d.z * v + 0.25 + rnd(spread * 0.7),
        life: 0.55 + Math.random() * 0.35,
        s0: 0.12,
        s1: 0.9 + Math.random() * 0.4,
        r: Math.random() * 6.3,
        vr: rnd(1.5),
        c: [0.8, 0.95, 1.12],
        a: 0.42,
        tile: i4(),
        drag: 1.3,
        g: -0.4,
        fade: 0.25,
      });
      this.glow.add({
        wall,
        x: p.x,
        y: p.y,
        z: p.z + 0.2,
        vx: d.x * v * 1.1 + rnd(spread * 1.3),
        vy: d.y * v + rnd(spread * 1.3),
        vz: rnd(spread),
        life: 0.5 + Math.random() * 0.4,
        s0: 0.05,
        s1: 0.13,
        r: Math.random() * 6,
        vr: rnd(6),
        c: [0.6, 0.95, 1.4],
        a: 0.9,
        tile: TILE.snow,
        drag: 0.9,
        g: -0.8,
        fade: 0.5,
      });
    }
  }

  goo(x, y, z, n, color, speed = 2.5) {
    const c = rgb(color, 0.9);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      this.glow.add({
        x,
        y,
        z: z + 0.2,
        vx: Math.cos(a) * speed * Math.random(),
        vy: Math.random() * speed + 0.6,
        vz: rnd(0.6),
        life: 0.5 + Math.random() * 0.4,
        s0: 0.1 + Math.random() * 0.1,
        s1: 0.04,
        r: Math.random() * 6,
        c,
        a: 0.95,
        tile: TILE.drop,
        drag: 0.6,
        g: -8,
        floor: true,
        fade: 0.7,
      });
    }
  }

  dizzy(x, y, z, t) {
    for (let i = 0; i < 4; i++) {
      const a = t * 3.6 + (i / 4) * 6.283;
      if (Math.random() < 0.34)
        this.glow.add({
          x: x + Math.cos(a) * 0.55,
          y: y + Math.sin(a * 2) * 0.05,
          z: z + Math.sin(a) * 0.35 + 0.2,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0.2,
          s0: 0.3,
          s1: 0.22,
          r: a,
          c: [1.4, 1.1, 0.3],
          a: 1,
          tile: TILE.burst,
          fade: 0.3,
        });
    }
  }

  update(dt) {
    this.soft.update(dt);
    this.glow.update(dt);
    this.timer += dt;
    for (const L of this.lights) {
      L.t += dt;
      L.l.intensity = L.t < L.life ? L.i * (1 - L.t / L.life) : 0;
    }
    this.shake *= Math.exp(-dt * 6.5);
    let w = 0;
    const R = this.rocks;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      r.t += dt;
      if (r.t > r.life) continue;
      r.vy -= 9 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      if (r.y < r.s * 0.6) {
        r.y = r.s * 0.6;
        r.vy = Math.abs(r.vy) * 0.28;
        r.vx *= 0.55;
        r.vz *= 0.55;
        r.w.multiplyScalar(0.5);
      }
      Qn.setFromEuler(E.set(r.w.x * dt, r.w.y * dt, r.w.z * dt));
      r.q.multiply(Qn);
      const k = Math.min(1, (r.life - r.t) * 4);
      M.compose(P.set(r.x, r.y, r.z), r.q, S.set(r.s * k, r.s * k * 0.75, r.s * k));
      this.rock.setMatrixAt(w, M);
      this.rock.setColorAt(w, r.c);
      R[w++] = r;
    }
    R.length = w;
    this.rock.count = w;
    this.rock.instanceMatrix.needsUpdate = true;
    this.rock.instanceColor.needsUpdate = true;
  }

  light0(T) {
    for (const s of [this.soft]) {
      s.u.uSun.value
        .set(...T.sun)
        .multiplyScalar(0.7)
        .add(new THREE.Vector3(0.1, 0.35, 0.6));
      s.u.uSunCol.value.set(T.key).multiplyScalar(T.windows > 1 ? 0.5 : 0.9);
      s.u.uAmb.value.set(T.amb).multiplyScalar(0.55);
      s.u.uFog.value.set(T.haze);
      s.u.uFogR.value.set(...T.fog);
    }
  }
}
const i4 = () => Math.floor(Math.random() * 4);
export { N };
