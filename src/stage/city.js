// A city at toy scale: one unit is about twenty metres, so a monster stands as tall as a fifteen-storey block.
// Everything near the avenue can be broken: towers come down, cars and trees get squashed underfoot.
import * as THREE from 'three';
import { rng } from '../gen/vec.js';

const M = new THREE.Matrix4(),
  Qn = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  E = new THREE.Euler();
const C = new THREE.Color();
const TINTS = [
  '#a3937e',
  '#7d5144',
  '#74808c',
  '#98968f',
  '#b5ae9f',
  '#63747d',
  '#8a725d',
  '#4b5a6b',
  '#a88468',
  '#808b92',
  '#5c6b62',
  '#8c8378',
];

// Facades are drawn in the shader from real-world size, so floors and windows stay the same scale on every building.
// What belongs to a whole building (size, tint, its own dice) goes over `flat`: blended across the wall it would come out
// a hair different at every dot, and the dice turn a hair into another number, so windows would blink.
function facade(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 iSize, iTint; attribute vec4 iInfo; varying vec3 vB, vN0; flat varying vec3 vT, vSz; flat varying vec4 vI;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvB = position * iSize; vN0 = normal; vT = iTint; vI = iInfo; vSz = iSize;'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vB, vN0; flat varying vec3 vT, vSz; flat varying vec4 vI; uniform float uNight; uniform vec3 uSkyA, uSkyB; vec3 gGlow; float gRough; float gMetal;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float box1(float v, float a, float b, float w) { return smoothstep(a - w, a + w, v) - smoothstep(b - w, b + w, v); }`
      )
      .replace(
        '#include <color_fragment>',
        `
      gGlow = vec3(0.0); gRough = 0.85; gMetal = 0.0; vec3 c = vT; float seed = vI.x, style = vI.y; vec3 an = abs(vN0);
      if (style > 8.5) { // lit sign
        vec2 q = vec2(an.x > 0.5 ? vB.z / vSz.z : vB.x / vSz.x, vB.y / vSz.y); float b = step(0.5, fract(q.x * 6.0 + seed * 9.0)) * step(0.3, fract(q.y * 3.0)); c = mix(vT, vec3(1.0), b * 0.6); gGlow = c * (0.5 + uNight * 0.8) * (0.85 + 0.15 * sin(q.x * 40.0)); }
      else if (an.y > 0.5) { c = mix(vec3(0.24), vT * 0.55, 0.35) * (0.8 + 0.3 * h2(floor(vB.xz * 24.0) + seed)); vec2 e = min(vB.xz + vSz.xz * 0.5, vSz.xz * 0.5 - vB.xz); c = mix(vT * 0.9, c, smoothstep(0.018, 0.026, min(e.x, e.y))); }
      else {
        float u = an.x > 0.5 ? vB.z + 7.3 : vB.x; float wide = an.x > 0.5 ? vSz.z : vSz.x; float v = vB.y; float fh = 0.118, cw = style < 0.5 ? 0.092 : style < 1.5 ? 0.24 : style < 2.5 ? 0.066 : style < 3.5 ? 0.128 : 0.105; float nW = max(1.0, floor(wide / cw + 0.5)); cw = wide / nW; vec2 q = vec2((u - (an.x > 0.5 ? 7.3 : 0.0)) / cw + nW * 0.5, v / fh); vec2 id = floor(q), f = fract(q); vec2 w = fwidth(q) * 0.75; float far = smoothstep(0.35, 0.95, max(w.x, w.y));
        vec4 r = style < 0.5 ? vec4(0.17, 0.83, 0.24, 0.80) : style < 1.5 ? vec4(0.02, 0.98, 0.34, 0.86) : style < 2.5 ? vec4(0.24, 0.80, 0.06, 0.96) : style < 3.5 ? vec4(0.29, 0.71, 0.26, 0.74) : vec4(0.05, 0.95, 0.05, 0.95);
        float win = box1(f.x, r.x, r.y, w.x) * box1(f.y, r.z, r.w, w.y); win = mix(win, (r.y - r.x) * (r.w - r.z), far); float ground = step(v, fh * 1.4); float base = step(vI.w, 0.5) * ground; if (base > 0.5) { win = box1(fract(q.x * 0.5), 0.06, 0.94, w.x * 0.5) * box1(v / (fh * 1.4), 0.10, 0.72, 0.03); id = vec2(floor(q.x * 0.5), 90.0); }
        float rnd = h2(id + seed * 57.0), rnd2 = h2(id * 1.7 + seed * 31.0); float lit = step(1.0 - vI.z - base * 0.45, rnd); vec3 V = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.5); vec3 glass = mix(vec3(0.045, 0.058, 0.078), mix(uSkyB, uSkyA, clamp(f.y * 0.4 + rnd2 * 0.6, 0.0, 1.0)), 0.10 + 0.55 * fr + 0.07 * step(0.72, rnd2)); if (style > 3.5) glass = mix(glass, vT * 0.5, 0.30);
        float stain = 0.86 + 0.14 * h2(vec2(floor(u * 60.0), seed)) - 0.16 * smoothstep(0.35, 0.0, v); c *= stain; if (style > 2.5 && style < 3.5) { vec2 bq = vec2(u * 40.0 + 0.5 * step(0.5, fract(v * 40.0)), v * 80.0); c *= mix(0.92 + 0.16 * h2(floor(bq)), 1.0, far); } c *= 1.0 - 0.22 * box1(f.y, 0.0, 0.10, w.y) * (1.0 - far); c = mix(c, glass, win); gRough = mix(0.86, 0.16, win); vec3 warm = mix(vec3(1.0, 0.72, 0.36), mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.86, 0.6), rnd2), step(0.45, rnd2)) * (0.45 + 0.5 * rnd2); gGlow = mix(warm * lit, vec3(0.68, 0.57, 0.41) * vI.z, far) * win * uNight; // too narrow to see one by one: the average of them all
        c = mix(c, vT * 0.62, far * 0.35);
        c = mix(c, vec3(0.05, 0.045, 0.04), vI.w > 1.5 ? 0.0 : 0.0); }
      diffuseColor.rgb = c;`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;');
  };
  return m;
}

class Boxes {
  constructor(n, geo, mat) {
    const g = geo.clone();
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('iSize', this.size);
    g.setAttribute('iTint', this.tint);
    g.setAttribute('iInfo', this.info);
    this.mesh = new THREE.InstancedMesh(g, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.n = 0;
    this.max = n;
    this.mesh.count = 0;
  }

  add(x, y, z, w, h, d, tint, info, ry = 0) {
    const i = this.n;
    if (i >= this.max) return -1;
    this.n++;
    this.mesh.count = this.n;
    this.size.setXYZ(i, w, h, d);
    C.set(tint);
    this.tint.setXYZ(i, C.r, C.g, C.b);
    this.info.setXYZW(i, ...info);
    M.compose(P.set(x, y, z), Qn.setFromEuler(E.set(0, ry, 0)), S.set(w, h, d));
    this.mesh.setMatrixAt(i, M);
    return i;
  }

  reset() {
    this.n = 0;
    this.mesh.count = 0;
  }

  done() {
    this.size.needsUpdate = this.tint.needsUpdate = this.info.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Small merged models (cars, trees, lamps) with colour baked per corner; the instance colour tints the painted parts.
function model(parts) {
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  let n = 0;
  for (const [g0, x, y, z, c, sx = 1, sy = 1, sz = 1] of parts) {
    const g = g0.index ? g0 : g0.clone();
    const p = g.attributes.position,
      q = g.attributes.normal;
    C.set(c);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) * sx + x, p.getY(i) * sy + y, p.getZ(i) * sz + z);
      nor.push(q.getX(i), q.getY(i), q.getZ(i));
      col.push(C.r, C.g, C.b);
    }
    if (g.index) for (const i of g.index.array) idx.push(i + n);
    else for (let i = 0; i < p.count; i++) idx.push(i + n);
    n += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class City {
  constructor(fx, ground, low = false) {
    this.fx = fx;
    this.ground = ground;
    this.low = low;
    this.group = new THREE.Group();
    this.u = { uNight: { value: 0.5 }, uSkyA: { value: new THREE.Color() }, uSkyB: { value: new THREE.Color() } };
    const g = box(1, 1, 1).translate(0, 0.5, 0);
    this.boxes = new Boxes(1100, g, facade(this.u));
    this.boxes.mesh.castShadow = true;
    this.group.add(this.boxes.mesh);
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1 });
    const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const car = model([
      [box(0.23, 0.036, 0.098), 0, 0.038, 0, '#ffffff'],
      [box(0.125, 0.034, 0.086), -0.012, 0.07, 0, '#20262e'],
      [box(0.115, 0.006, 0.082), -0.012, 0.089, 0, '#ffffff'],
      ...[
        [-0.072, 0.045],
        [0.072, 0.045],
        [-0.072, -0.045],
        [0.072, -0.045],
      ].map(([x, z]) => [new THREE.CylinderGeometry(0.021, 0.021, 0.014, 8).rotateX(Math.PI / 2), x, 0.021, z, '#0c0c0e']),
      [box(0.004, 0.012, 0.07), 0.116, 0.042, 0, '#fff4c8'],
      [box(0.004, 0.012, 0.07), -0.116, 0.042, 0, '#d01818'],
    ]);
    const bus = model([
      [box(0.52, 0.13, 0.115), 0, 0.09, 0, '#ffffff'],
      [box(0.5, 0.045, 0.118), 0, 0.105, 0, '#1c232b'],
      ...[
        [-0.17, 0.05],
        [0.17, 0.05],
        [-0.17, -0.05],
        [0.17, -0.05],
      ].map(([x, z]) => [new THREE.CylinderGeometry(0.028, 0.028, 0.016, 8).rotateX(Math.PI / 2), x, 0.028, z, '#0c0c0e']),
    ]);
    const ico = new THREE.IcosahedronGeometry(1, 1);
    const tree = model([
      [new THREE.CylinderGeometry(0.01, 0.014, 0.12, 5), 0, 0.06, 0, '#4a3626'],
      [ico, 0, 0.17, 0, '#4f7a34', 0.075, 0.07, 0.075],
      [ico, 0.045, 0.145, 0.02, '#40682c', 0.05, 0.045, 0.05],
      [ico, -0.04, 0.15, -0.025, '#5f8a3c', 0.052, 0.048, 0.052],
    ]);
    const lamp = model([
      [new THREE.CylinderGeometry(0.0045, 0.006, 0.34, 5), 0, 0.17, 0, '#2c3036'],
      [box(0.075, 0.006, 0.008), 0.034, 0.34, 0, '#2c3036'],
      [box(0.034, 0.007, 0.014), 0.062, 0.334, 0, '#ffe9b0'],
    ]);
    const rubble = new THREE.IcosahedronGeometry(1, 0);
    {
      const p = rubble.attributes.position;
      const r = rng(4);
      const seen = new Map();
      for (let i = 0; i < p.count; i++) {
        const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
        if (!seen.has(k)) seen.set(k, 0.62 + r() * 0.6);
        const s = seen.get(k);
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
      }
      rubble.computeVertexNormals();
    }
    const inst = (g, m, n, cast = true) => {
      const o = new THREE.InstancedMesh(g, m, n);
      o.frustumCulled = false;
      o.castShadow = cast;
      o.receiveShadow = true;
      o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      this.group.add(o);
      return o;
    };
    this.cars = inst(car, paint, 46);
    this.buses = inst(bus, paint, 6);
    this.trees = inst(tree, leaf, 60);
    this.lamps = inst(lamp, paint, 30);
    this.rubble = inst(rubble, new THREE.MeshStandardMaterial({ roughness: 0.95 }), 320);
    this.falling = [];
    this.things = [];
  }

  build(seed, T) {
    const r = rng(seed);
    const R = (a, b) => a + (b - a) * r();
    const pick = (a) => a[Math.floor(r() * a.length)];
    const B = this.boxes;
    B.reset();
    this.near = [];
    this.falling = [];
    this.things = [];
    this.rub = 0;
    this.u.uNight.value = T.windows;
    this.u.uSkyA.value.set(T.mid);
    this.u.uSkyB.value.set(T.low);
    const lit = T.windows > 1 ? 0.3 : T.windows > 0 ? 0.26 : 0.02;
    const tower = (x, z, w, d, h, o = {}) => {
      const st = o.style ?? Math.floor(r() * 5),
        t = o.tint ?? pick(TINTS),
        sd = r() * 100;
      const ids = [];
      const add = (...a) => {
        const i = B.add(...a);
        if (i >= 0) ids.push(i);
      };
      const tiers = o.plain ? 1 : h > 2.2 && r() < 0.6 ? 2 + (r() < 0.4 ? 1 : 0) : 1;
      let y = 0,
        W = w,
        Dp = d;
      for (let k = 0; k < tiers; k++) {
        const hh = k === tiers - 1 ? h - y : h * R(0.45, 0.65) * (k ? 0.5 : 1);
        add(x, y, z, W, hh, Dp, t, [sd, st, lit * R(0.6, 1.4), k ? 1 : 0]);
        add(x, y + hh, z, W * 1.02, 0.022, Dp * 1.02, t, [sd, 0, 0, 1]);
        y += hh;
        W *= R(0.68, 0.84);
        Dp *= R(0.68, 0.84);
      }
      if (!o.plain || o.roof) {
        const n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const a = R(0.06, 0.16) * Math.min(1, w);
          add(
            x + R(-0.32, 0.32) * W,
            y + 0.02,
            z + R(-0.32, 0.32) * Dp,
            a,
            R(0.04, 0.11),
            a * R(0.7, 1.3),
            pick(['#8a8d90', '#6c6f73', '#a39c90']),
            [sd, 7, 0, 1]
          );
        }
        if (h > 1.6 && r() < 0.45) add(x + R(-0.2, 0.2) * W, y, z, 0.012, R(0.25, 0.7), 0.012, '#55585c', [sd, 7, 0, 1]);
        if (o.sign && r() < 0.6)
          add(x, y + 0.02, z + d * 0.42, w * 0.72, 0.24, 0.02, pick(['#e8443a', '#2aa7d8', '#f2b22a', '#3fbf6a', '#c04ad0']), [
            r(),
            9,
            1,
            1,
          ]);
      }
      return { ids, x, z, w, d, h, tint: t, up: true, hp: 1 };
    };
    // the row behind the avenue: breakable, waist to chest high, with a gap at the crossing
    for (const s of [-1, 1]) {
      let x = 0.86;
      while (x < 11) {
        const w = R(0.62, 1.25),
          d = R(0.7, 1.05),
          h = R(0.75, 2.0) * (Math.abs(x) > 6 ? 1.2 : 1);
        this.near.push(tower(s * (x + w / 2), -2.32 - d / 2, w, d, h, { sign: true }));
        x += w + R(0.03, 0.12);
      }
    }
    // big blocks at both ends of the avenue: these are the walls you get thrown through
    for (const s of [-1, 1]) {
      const b = tower(s * 8.55, -0.15, 1.25, 2.5, R(2.0, 2.5), { style: s > 0 ? 3 : 0 });
      b.end = s;
      this.near.push(b);
    }
    // blocks behind, taller with distance, thinning into haze
    for (let z = -4.2; z > -13; z -= R(1.5, 1.9))
      for (let x = -14 + R(0, 1); x < 14; x += R(1.0, 1.9)) {
        const cx = Math.abs(((((x + 5.2) % 10.4) + 10.4) % 10.4) - 5.2);
        if (cx < 1.15 || r() < 0.1) continue;
        const k = (-z - 4) / 9;
        tower(x, z, R(0.7, 1.3), R(0.7, 1.2), R(1.0, 2.1) + k * k * R(0.3, 3.4), {});
      }
    if (!this.low)
      for (let i = 0; i < 90; i++) {
        const z = R(-15, -34),
          x = R(-1, 1) * (12 - z * 0.75);
        if (Math.abs(x) < 1.7 - z * 0.05) continue;
        tower(x, z, R(1.0, 2.2), R(1.2, 2.2), R(2.2, 5.2) + (r() < 0.22 ? R(1.5, 5) : 0), { plain: r() < 0.6 });
      }
    else
      for (let i = 0; i < 40; i++) {
        const z = R(-15, -30),
          x = R(-1, 1) * (12 - z * 0.75);
        if (Math.abs(x) < 1.7 - z * 0.05) continue;
        tower(x, z, R(1.6, 3), R(1.2, 2.2), R(3, 8), { plain: true });
      }
    // low roofs in front, just peeking into the frame
    for (let x = -11; x < 11; x += R(0.9, 1.6)) {
      const cx = Math.abs(((((x + 5.2) % 10.4) + 10.4) % 10.4) - 5.2);
      if (cx < 1.2) continue;
      tower(x, R(2.9, 3.4), R(0.8, 1.3), R(0.7, 0.9), R(0.1, 0.26), { plain: true, roof: true });
    }
    B.done();
    const put = (m, i, x, z, ry, s = 1) => {
      M.compose(P.set(x, 0, z), Qn.setFromEuler(E.set(0, ry, 0)), S.setScalar(s));
      m.setMatrixAt(i, M);
    };
    const COLS = ['#d8d8da', '#22252a', '#a81f1f', '#1f4f9a', '#c8a23a', '#6f7478', '#2f6a4a', '#e6e2d6', '#e08a1a'];
    let i = 0;
    for (; i < this.cars.count; i++) {
      const lane = pick([-1.08, -0.38, 0.38, 1.08]);
      const x = R(-7.6, 7.6);
      const park = r() < 0.35;
      const z = park ? pick([-1.32, 1.32]) : lane + R(-0.05, 0.05);
      put(this.cars, i, x, z, (z > 0 ? 0 : Math.PI) + R(-0.08, 0.08));
      this.cars.setColorAt(i, C.set(pick(COLS)));
      this.things.push({ m: this.cars, i, x, z, r: 0.1, ry: z > 0 ? 0 : Math.PI, kind: 'car', up: true });
    }
    for (i = 0; i < this.buses.count; i++) {
      const z = pick([-1.05, 1.05]),
        x = R(-7, 7);
      put(this.buses, i, x, z, z > 0 ? 0 : Math.PI);
      this.buses.setColorAt(i, C.set(pick(['#d83a2a', '#f0b429', '#2f7fd0'])));
      this.things.push({ m: this.buses, i, x, z, r: 0.22, ry: 0, kind: 'car', big: true, up: true });
    }
    for (i = 0; i < this.trees.count; i++) {
      const s = i % 2 ? 1 : -1;
      const x = -9.6 + (i >> 1) * 0.66 + R(-0.05, 0.05);
      const cx = Math.abs(((((x + 5.2) % 10.4) + 10.4) % 10.4) - 5.2);
      const sc = cx < 0.8 ? 0.0001 : R(0.8, 1.25);
      const z = s * 1.72;
      put(this.trees, i, x, z, r() * 6, sc);
      this.trees.setColorAt(i, C.setHSL(0.24 + R(-0.05, 0.04), 0.35, R(0.72, 0.95)));
      this.things.push({ m: this.trees, i, x, z, r: 0.07, ry: r() * 6, s: sc, kind: 'tree', up: sc > 0.1 });
    }
    for (i = 0; i < this.lamps.count; i++) {
      const s = i % 2 ? 1 : -1;
      const x = -9.3 + (i >> 1) * 1.32;
      const z = s * 1.58;
      const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      put(this.lamps, i, x, z, ry);
      this.lamps.setColorAt(i, C.set('#ffffff'));
      this.things.push({ m: this.lamps, i, x, z, r: 0.05, ry, kind: 'lamp', up: true });
    }
    for (i = 0; i < this.rubble.count; i++) {
      M.makeScale(0, 0, 0);
      this.rubble.setMatrixAt(i, M);
    }
    for (const m of [this.cars, this.buses, this.trees, this.lamps, this.rubble]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // A foot, a fall or a shockwave flattens whatever is under it.
  crush(x, z, r, say) {
    for (const t of this.things) {
      if (!t.up) continue;
      const d = Math.hypot(t.x - x, (t.z - z) * 0.8);
      if (d > r + t.r) continue;
      t.up = false;
      const s = t.s ?? 1;
      if (t.kind === 'lamp')
        M.compose(P.set(t.x, 0.01, t.z), Qn.setFromEuler(E.set(0, t.ry, (Math.random() < 0.5 ? -1 : 1) * 1.45)), S.setScalar(1));
      else
        M.compose(
          P.set(t.x + (Math.random() - 0.5) * 0.05, 0.002, t.z),
          Qn.setFromEuler(E.set((Math.random() - 0.5) * 0.2, t.ry + (Math.random() - 0.5) * 0.7, 0)),
          S.set(s * 1.12, s * (t.kind === 'car' ? 0.28 : 0.14), s * 1.18)
        );
      t.m.setMatrixAt(t.i, M);
      t.m.instanceMatrix.needsUpdate = true;
      if (t.kind === 'car') {
        this.fx.bits(t.x, 0.06, t.z, 7, '#9aa0a8', 1.6, 0.022);
        this.fx.puff(t.x, 0.06, t.z, 2, 0.16, '#6a6a6e');
        say?.('crunch', t.big ? 1 : 0.6);
      } else if (t.kind === 'tree') this.fx.bits(t.x, 0.1, t.z, 6, '#4f7a34', 1.0, 0.018);
    }
  }

  // Something heavy lands on the row behind. Enough of it brings a tower down.
  damage(x, reach, power, say) {
    let hit = null;
    for (const b of this.near) {
      if (!b.up || b.end) continue;
      if (Math.abs(b.x - x) < reach + b.w / 2) {
        b.hp -= power * (1 - (Math.abs(b.x - x) / (reach + b.w / 2)) * 0.6);
        if (b.hp <= 0) {
          this.collapse(b, say);
          hit = b;
        } else this.fx.puff(b.x, b.h * 0.7, b.z + b.d / 2, 3, 0.2, '#b8a894');
      }
    }
    return hit;
  }

  end(side, say) {
    const b = this.near.find((q) => q.end === side && q.up);
    if (b) this.collapse(b, say, -side);
    return !!b;
  }

  collapse(b, say, lean = 0) {
    b.up = false;
    b.t = 0;
    b.lean = lean || (Math.random() - 0.5) * 0.8;
    b.mats = b.ids.map((i) => {
      const m = new THREE.Matrix4();
      this.boxes.mesh.getMatrixAt(i, m);
      return m;
    });
    this.falling.push(b);
    say?.('collapse', Math.min(1, b.h / 2));
    const n = Math.round(8 + b.w * b.h * 8);
    b.rub = [];
    for (let k = 0; k < n && this.rub < this.rubble.count; k++) {
      const i = this.rub++;
      const s = 0.05 + Math.random() * 0.13;
      const e = Math.random();
      b.rub.push({
        i,
        x: b.x + (Math.random() - 0.5) * b.w * 1.05,
        z: b.z + (Math.random() - 0.5) * b.d * 1.05,
        y: (1 - e) * 0.1 * b.h,
        s,
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
      });
      this.rubble.setColorAt(
        i,
        C.set(b.tint)
          .lerp(new THREE.Color('#77726c'), 0.6)
          .multiplyScalar(0.55 + Math.random() * 0.5)
      );
    }
    this.rubble.instanceColor.needsUpdate = true;
    for (let k = 0; k < 14; k++)
      this.fx.bits(
        b.x + (Math.random() - 0.5) * b.w,
        b.h * (0.3 + Math.random() * 0.7),
        b.z + b.d * 0.5,
        2,
        k % 2 ? b.tint : '#8a857e',
        2.4,
        0.06
      );
  }

  update(dt) {
    for (const b of this.falling) {
      b.t += dt;
      const t = Math.max(0, b.t - 0.12);
      const drop = Math.min(b.h * 1.08, 1.6 * t * t + 0.25 * t);
      const k = Math.min(1, drop / b.h);
      const ang = b.lean * 0.34 * k * k;
      const jit = k < 1 ? (Math.random() - 0.5) * 0.02 : 0;
      M.identity();
      const T1 = new THREE.Matrix4().makeTranslation(b.x + jit, -drop, b.z),
        R1 = new THREE.Matrix4().makeRotationZ(-ang),
        T0 = new THREE.Matrix4().makeTranslation(-b.x, 0, -b.z);
      const X = T1.multiply(R1).multiply(T0);
      b.ids.forEach((i, n) => {
        M.multiplyMatrices(X, b.mats[n]);
        if (k >= 1) M.makeScale(0, 0, 0);
        this.boxes.mesh.setMatrixAt(i, M);
      });
      this.boxes.mesh.instanceMatrix.needsUpdate = true;
      for (const q of b.rub) {
        M.compose(P.set(q.x, q.y * k, q.z), q.q, S.setScalar(q.s * Math.min(1, k * 1.4)));
        this.rubble.setMatrixAt(q.i, M);
      }
      this.rubble.instanceMatrix.needsUpdate = true;
      if (b.t < 1.5 && Math.random() < dt * 46) {
        const x = b.x + (Math.random() - 0.5) * b.w * 1.3;
        this.fx.puff(x, 0.05 + Math.random() * 0.15, b.z + b.d * 0.55, 1, 0.34 + Math.random() * 0.3, '#b3a590', 1.3);
      }
      if (Math.random() < dt * 14 && k < 1)
        this.fx.bits(b.x + (Math.random() - 0.5) * b.w, Math.max(0.1, b.h - drop), b.z + b.d * 0.5, 2, b.tint, 1.6, 0.05);
    }
    this.falling = this.falling.filter((b) => b.t < 1.9);
  }
}
