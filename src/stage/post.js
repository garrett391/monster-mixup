// Glow, a gentle grade and a vignette. Bloom runs at a quarter size so phones can keep it on.
import * as THREE from 'three';

const quad = new THREE.PlaneGeometry(2, 2);
const cam = new THREE.Camera();
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (u, fs) =>
  new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });

export class Post {
  constructor(r, samples = 4) {
    this.r = r;
    const o = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples });
    this.a = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    this.b = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    this.scene = new THREE.Scene();
    this.q = new THREE.Mesh(quad, null);
    this.q.frustumCulled = false;
    this.scene.add(this.q);
    this.pick = mat(
      { t: { value: null }, px: { value: new THREE.Vector2() } },
      'varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0); c += min(texture2D(t, vUv + o * px).rgb, vec3(5.0)); } c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.95, 1.9, l), 1.0); }'
    );
    this.blur = mat(
      { t: { value: null }, d: { value: new THREE.Vector2() } },
      'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }'
    );
    this.mix = mat(
      {
        t: { value: null },
        b0: { value: null },
        b1: { value: null },
        b2: { value: null },
        uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
        uTime: { value: 0 },
        uGray: { value: 0 },
        uPunch: { value: 0 },
      },
      `varying vec2 vUv; uniform sampler2D t, b0, b1, b2; uniform vec4 uFlash; uniform float uTime, uGray, uPunch;
      void main() { vec2 q = vUv - 0.5; vec3 c; if (uPunch > 0.001) { c.r = texture2D(t, vUv - q * uPunch * 0.030).r; c.g = texture2D(t, vUv).g; c.b = texture2D(t, vUv + q * uPunch * 0.030).b; } else c = texture2D(t, vUv).rgb; c += texture2D(b0, vUv).rgb * 0.42 + texture2D(b1, vUv).rgb * 0.34 + texture2D(b2, vUv).rgb * 0.26; float v = 1.0 - dot(q, q) * 0.62; c *= v; float l = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(l), c, 1.10 - uGray * 0.8); c = mix(c, uFlash.rgb, uFlash.a); gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    );
    this.mix.toneMapped = true;
    this.on = this.works();
  }

  // Some phones refuse the smooth, high-range picture this draws into. Try it, then a plainer one, then do without.
  works() {
    const gl = this.r.getContext();
    const ok = () => {
      this.main.setSize(8, 8);
      this.r.setRenderTarget(this.main);
      const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      this.r.setRenderTarget(null);
      return good;
    };
    try {
      if (ok()) return true;
      this.main.dispose();
      this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
      return ok();
    } catch {
      return false;
    }
  }

  size(w, h) {
    this.main.setSize(w, h);
    for (let i = 0; i < 3; i++) {
      const k = 4 << i;
      const a = Math.max(2, Math.round(w / k)),
        b = Math.max(2, Math.round(h / k));
      this.a[i].setSize(a, b);
      this.b[i].setSize(a, b);
    }
  }

  pass(m, to) {
    this.q.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, cam);
  }

  render(scene, camera) {
    const r = this.r;
    if (!this.on) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    const tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    const m = this.main;
    this.pick.uniforms.t.value = m.texture;
    this.pick.uniforms.px.value.set(1 / m.width, 1 / m.height);
    this.pass(this.pick, this.a[0]);
    for (let i = 0; i < 3; i++) {
      if (i) {
        this.blur.uniforms.t.value = this.a[i - 1].texture;
        this.blur.uniforms.d.value.set(1 / this.a[i - 1].width, 0);
        this.pass(this.blur, this.a[i]);
      }
      for (let k = 0; k < 2; k++) {
        this.blur.uniforms.t.value = this.a[i].texture;
        this.blur.uniforms.d.value.set(1.2 / this.a[i].width, 0);
        this.pass(this.blur, this.b[i]);
        this.blur.uniforms.t.value = this.b[i].texture;
        this.blur.uniforms.d.value.set(0, 1.2 / this.a[i].height);
        this.pass(this.blur, this.a[i]);
      }
    }
    r.toneMapping = tm;
    const u = this.mix.uniforms;
    u.t.value = m.texture;
    u.b0.value = this.a[0].texture;
    u.b1.value = this.a[1].texture;
    u.b2.value = this.a[2].texture;
    this.pass(this.mix, null);
  }
}
