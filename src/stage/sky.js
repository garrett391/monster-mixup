// The sky is painted once into a picture, then hung round the city and used for reflections.
import * as THREE from 'three';

// Times of day. sun: direction it hangs in; key: the light on the monsters; haze: what distance fades to.
export const TIMES = {
  sunset: {
    name: 'Sunset',
    top: '#26366e',
    mid: '#8a5f92',
    low: '#ffb06a',
    haze: '#c98d7a',
    sun: [-0.02, 0.115, -0.99],
    sunCol: '#ffd9a0',
    sunSize: 1,
    cloud: '#ffb48a',
    cloudDark: '#5b4672',
    cover: 0.44,
    key: '#ffe2c0',
    keyI: 2.7,
    rim: '#ff9a55',
    rimI: 3.4,
    amb: '#8f9cd8',
    ground: '#5a3f44',
    ambI: 0.95,
    env: 0.55,
    fog: [10, 44],
    windows: 0.62,
    exposure: 1.0,
  },
  night: {
    name: 'Night',
    top: '#050a1e',
    mid: '#132046',
    low: '#3a3f78',
    haze: '#222b55',
    sun: [0.2, 0.4, -0.89],
    sunCol: '#dfe8ff',
    sunSize: 0.55,
    cloud: '#39457c',
    cloudDark: '#0a0f26',
    cover: 0.5,
    key: '#bcd0ff',
    keyI: 2.1,
    rim: '#7fa8ff',
    rimI: 3.2,
    amb: '#5f78c8',
    ground: '#2a2440',
    ambI: 0.95,
    env: 0.5,
    fog: [10, 46],
    windows: 1.05,
    exposure: 1.12,
  },
  day: {
    name: 'Day',
    top: '#2f6fc0',
    mid: '#7db4e6',
    low: '#d8ecf6',
    haze: '#b9d3e6',
    sun: [-0.5, 0.62, -0.6],
    sunCol: '#fff6dc',
    sunSize: 0.8,
    cloud: '#ffffff',
    cloudDark: '#9fb4cc',
    cover: 0.48,
    key: '#fff4e0',
    keyI: 3.1,
    rim: '#fff0d0',
    rimI: 1.7,
    amb: '#bcd8ff',
    ground: '#8a8278',
    ambI: 1.15,
    env: 0.7,
    fog: [12, 62],
    windows: 0.0,
    exposure: 0.95,
  },
};

const FRAG = `
varying vec2 vUv; uniform vec3 cTop, cMid, cLow, cSun, cCloud, cDark, uSun; uniform float uCover, uSize, uNight;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
void main() {
  float th = (vUv.x - 0.5) * 6.28318, ph = (vUv.y - 0.5) * 3.14159; vec3 d = vec3(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th)); float y = max(d.y, 0.0);
  vec3 c = mix(cLow, cMid, smoothstep(0.02, 0.26, y)); c = mix(c, cTop, smoothstep(0.16, 0.58, y)); float sd = max(dot(d, normalize(uSun)), 0.0);
  c += cSun * (pow(sd, 5.0) * 0.20 + pow(sd, 40.0) * 0.65) * uSize; if (uNight > 0.5) { vec2 s = vec2(th * 90.0, d.y * 150.0); vec2 si = floor(s), sf = fract(s) - 0.5; float st = step(0.988, h(si)) * smoothstep(0.30, 0.0, length(sf)); c += st * (0.3 + 1.2 * h(si + 3.0)) * smoothstep(0.02, 0.3, d.y); }
  // flat cloud layers seen in perspective
  if (d.y > 0.01) { vec2 q = d.xz / (d.y + 0.10); float w = fbm(q * 0.55 + 3.0); float a = fbm(q * vec2(0.55, 1.35) + w * 1.5); float b = fbm(q * vec2(0.55, 1.35) + w * 1.5 + normalize(uSun.xz) * -0.18); float m = smoothstep(uCover, uCover + 0.24, a) * smoothstep(0.01, 0.10, d.y); float lit = clamp(0.5 + (a - b) * 3.4, 0.0, 1.0); vec3 k = mix(cDark, cCloud, lit) + cSun * pow(sd, 10.0) * 0.7 * lit; c = mix(c, k, m * 0.88); }
  c += cSun * smoothstep(0.9982, 0.9990, sd) * 5.0 * uSize; c = mix(c, cLow * 0.55, smoothstep(0.0, -0.12, d.y)); gl_FragColor = vec4(c, 1.0);
}`;

export function paintSky(renderer, T) {
  const rt = new THREE.WebGLRenderTarget(2048, 1024, {
    type: THREE.HalfFloatType,
    colorSpace: THREE.LinearSRGBColorSpace,
    generateMipmaps: false,
  });
  const c = (h) => new THREE.Color(h);
  const m = new THREE.ShaderMaterial({
    uniforms: {
      cTop: { value: c(T.top) },
      cMid: { value: c(T.mid) },
      cLow: { value: c(T.low) },
      cSun: { value: c(T.sunCol) },
      cCloud: { value: c(T.cloud) },
      cDark: { value: c(T.cloudDark) },
      uSun: { value: new THREE.Vector3(...T.sun) },
      uCover: { value: T.cover },
      uSize: { value: T.sunSize },
      uNight: { value: T.windows > 1 ? 1 : 0 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const s = new THREE.Scene(),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  s.add(q);
  const old = renderer.getRenderTarget();
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(rt);
  renderer.render(s, new THREE.Camera());
  renderer.setRenderTarget(old);
  renderer.toneMapping = tm;
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  m.dispose();
  q.geometry.dispose();
  return rt;
}
