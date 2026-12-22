// The avenue they fight on: asphalt, markings and pavements drawn in the shader, and a scar map that remembers every footprint, crack and scorch.
import * as THREE from 'three';
import { skinTexture } from '../creature/textures.js';

let W = 2048,
  H = 512;
const SX = 20,
  SZ = 5; // pixels and arena units the scar map covers

export class Ground {
  constructor(low = false) {
    if (low) {
      W = 1024;
      H = 256;
    }
    const c = (this.canvas = document.createElement('canvas'));
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d');
    this.clear();
    const t = (this.tex = new THREE.CanvasTexture(c));
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.dirty = false;
    const U = (this.u = {
      uScar: { value: t },
      uNoise: { value: skinTexture('hide') },
      uStone: { value: skinTexture('stone') },
      uWet: { value: 0 },
      uLamp: { value: 0 },
    });
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 vW; uniform sampler2D uScar, uNoise, uStone; uniform float uWet; vec4 gScar; float gRough;
        float ln(float d, float w) { float a = fwidth(d); return 1.0 - smoothstep(w - a, w + a, abs(d)); } float bx(float v, float a, float b) { float w = fwidth(v); return smoothstep(a - w, a + w, v) - smoothstep(b - w, b + w, v); }`
        )
        .replace(
          '#include <color_fragment>',
          `
        vec2 p = vW.xz; vec4 n1 = texture2D(uNoise, p * 0.37), n2 = texture2D(uNoise, p * 1.9), st = texture2D(uStone, p * 0.23); float road = 1.0 - smoothstep(1.50, 1.52, abs(p.y)); float walk = bx(abs(p.y), 1.52, 1.95);
        float cross = mod(p.x + 5.2, 10.4) - 5.2; float side = 1.0 - smoothstep(0.62, 0.64, abs(cross)); float street = max(road, side * step(1.5, abs(p.y))); walk *= 1.0 - side;
        vec3 asphalt = vec3(0.085, 0.088, 0.098) * (0.76 + 0.34 * n1.z + 0.10 * (n2.w - 0.5)); vec3 slab = vec3(0.34, 0.33, 0.33) * (0.88 + 0.14 * n1.w); vec3 lot = vec3(0.17, 0.17, 0.175) * (0.75 + 0.4 * n1.z);
        vec2 q = p / 0.215; float seam = max(ln(fract(q.x) - 0.5, 0.03), ln(fract(q.y) - 0.5, 0.03)); slab *= 1.0 - seam * 0.35; float kerb = ln(abs(p.y) - 1.52, 0.018) * (1.0 - side); vec3 c = mix(lot, slab, walk); c = mix(c, asphalt, street); c = mix(c, vec3(0.42, 0.41, 0.40), kerb);
        // paint: a double yellow line, dashed lanes, stop lines and zebra crossings
        float wear = smoothstep(0.25, 0.62, n1.z * 0.6 + n2.z * 0.4); float inX = 1.0 - smoothstep(0.98, 1.0, abs(cross)); float mark = (ln(p.y - 0.035, 0.012) + ln(p.y + 0.035, 0.012)) * (1.0 - inX); c = mix(c, vec3(0.75, 0.50, 0.08), clamp(mark, 0.0, 1.0) * road * wear * 0.9);
        float dash = step(0.5, fract(p.x * 1.15)); float wh = (ln(p.y - 0.74, 0.013) + ln(p.y + 0.74, 0.013)) * dash * (1.0 - inX) + ln(abs(p.y) - 1.42, 0.010) * (1.0 - inX); float zebra = bx(abs(cross), 0.70, 0.96) * step(0.5, fract(p.y * 4.0)) * step(abs(p.y), 1.40); c = mix(c, vec3(0.68), clamp(wh + zebra, 0.0, 1.0) * road * wear * 0.85);
        // scars: r cracks and dents, g scorch, b wet venom or ice
        vec2 su = vec2(p.x / ${SX.toFixed(1)} + 0.5, p.y / ${SZ.toFixed(1)} + 0.5); gScar = (abs(p.x) < ${(SX / 2).toFixed(1)} && abs(p.y) < ${(SZ / 2).toFixed(1)}) ? texture2D(uScar, su) : vec4(0.0); float crack = gScar.r * mix(0.55, 1.25, 1.0 - st.z); c *= 1.0 - clamp(crack, 0.0, 1.0) * 0.82; c = mix(c, vec3(0.30, 0.26, 0.23) * (0.6 + 0.7 * n2.z), smoothstep(0.12, 0.35, gScar.r) * (1.0 - smoothstep(0.45, 0.8, gScar.r)) * 0.45); c *= 1.0 - gScar.g * 0.78; c = mix(c, vec3(0.16, 0.42, 0.05), gScar.b * 0.6);
        gRough = mix(0.93, 0.80, street * smoothstep(0.35, 0.75, n1.z * 0.6 + n2.z * 0.4)); gRough = mix(gRough, 0.12, max(gScar.b, uWet * smoothstep(0.45, 0.62, n1.w))); diffuseColor.rgb = c;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace(
          '#include <normal_fragment_maps>',
          `{ vec2 a = texture2D(uNoise, vW.xz * 1.9).xy - 0.5, b = texture2D(uStone, vW.xz * 0.23).xy - 0.5; vec3 up = vec3((a.x * 0.13 + b.x * gScar.r * 2.4), 1.0, (a.y * 0.13 + b.y * gScar.r * 2.4)); normal = normalize((viewMatrix * vec4(normalize(up), 0.0)).xyz); }`
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(0.10, 0.34, 0.02) * gScar.b * 0.5;');
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 70, 1, 1), m);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.z = -14;
    this.mesh.receiveShadow = true;
  }

  clear() {
    this.g.globalCompositeOperation = 'source-over';
    this.g.fillStyle = '#000';
    this.g.fillRect(0, 0, W, H);
    this.dirty = true;
  }

  px(x, z) {
    return [(x / SX + 0.5) * W, (z / SZ + 0.5) * H];
  }

  dab(x, z, r, rgb, a, squash = 1) {
    const g = this.g;
    const [u, v] = this.px(x, z);
    const R = (r / SX) * W;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(u, v);
    g.scale(1, squash);
    const k = g.createRadialGradient(0, 0, 0, 0, 0, R);
    k.addColorStop(0, `rgba(${rgb},${a})`);
    k.addColorStop(0.55, `rgba(${rgb},${a * 0.6})`);
    k.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = k;
    g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    this.dirty = true;
  }

  // Cracks run out from a point like a star.
  cracks(x, z, r, n = 9, power = 0.9) {
    const g = this.g;
    const [u, v] = this.px(x, z);
    const R = (r / SX) * W;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(255,0,0,${power})`;
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let a = (i / n) * 6.283 + Math.random() * 0.5,
        cx = u,
        cy = v;
      const L = R * (0.55 + Math.random() * 0.6);
      const S = 6;
      for (let k = 0; k < S; k++) {
        g.lineWidth = Math.max(0.6, 3.6 * (1 - k / S)) * (W / 2048);
        g.beginPath();
        g.moveTo(cx, cy);
        a += (Math.random() - 0.5) * 0.9;
        cx += (Math.cos(a) * L) / S;
        cy += (Math.sin(a) * L) / S;
        g.lineTo(cx, cy);
        g.stroke();
        if (Math.random() < 0.35) {
          g.lineWidth *= 0.6;
          const b = a + (Math.random() < 0.5 ? 0.9 : -0.9);
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + (Math.cos(b) * L) / S, cy + (Math.sin(b) * L) / S);
          g.stroke();
        }
      }
    }
    g.restore();
    this.dab(x, z, r * 0.6, '255,0,0', power * 0.42);
  }

  foot(x, z, size, hard) {
    this.dab(x, z, 0.2 * size, '255,0,0', 0.34 * hard, 0.8);
    this.dab(x + 0.1 * size, z, 0.12 * size, '255,0,0', 0.24 * hard, 0.8);
    if (hard > 0.6 && Math.random() < 0.55) this.cracks(x, z, 0.38 * size, 5, 0.5 * hard);
  }

  scorch(x, z, r, a = 0.4) {
    this.dab(x, z, r, '0,255,0', a, 0.75);
  }

  puddle(x, z, r, a = 0.8) {
    for (let i = 0; i < 6; i++)
      this.dab(
        x + (Math.random() - 0.5) * r,
        z + (Math.random() - 0.5) * r * 0.7,
        r * (0.35 + Math.random() * 0.4),
        '0,0,255',
        a * 0.6,
        0.8
      );
  }

  flush() {
    if (this.dirty) {
      this.tex.needsUpdate = true;
      this.dirty = false;
    }
  }
}
