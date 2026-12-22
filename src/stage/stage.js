// The arena: sky, light, avenue, city and camera, with the look changed by time of day.
import * as THREE from 'three';
import { TIMES, paintSky } from './sky.js';
import { Ground } from './ground.js';
import { City } from './city.js';
import { FX } from './fx.js';

export class Stage {
  constructor(renderer, low = false) {
    this.r = renderer;
    this.low = low;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1.6, 0.1, 120);
    this.pm = new THREE.PMREMGenerator(renderer);
    this.fx = new FX(this.scene, low);
    this.ground = new Ground(low);
    this.scene.add(this.ground.mesh);
    this.city = new City(this.fx, this.ground, low);
    this.scene.add(this.city.group);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(70, 32, 20),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })
    );
    this.dome.scale.x = -1;
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    this.scene.fog = new THREE.Fog('#d98a6a', 13, 62);
    const k = (this.key = new THREE.DirectionalLight('#fff', 3));
    k.castShadow = true;
    k.shadow.mapSize.setScalar(low ? 1024 : 2048);
    Object.assign(k.shadow.camera, { left: -7, right: 7, top: 6.5, bottom: -3.5, near: 1, far: 26 });
    k.shadow.bias = -0.0007;
    k.shadow.normalBias = 0.025;
    k.shadow.radius = 2.5;
    this.scene.add(k, k.target);
    this.rim = new THREE.DirectionalLight('#fff', 3);
    this.scene.add(this.rim, this.rim.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#444', 1);
    this.scene.add(this.hemi);
    this.view = { x: 0, y: 1.6, d: 10, yaw: 0, sx: 0, sy: 0 };
    this.zoom = 0;
  }

  setTime(name, seed = 5) {
    const T = (this.T = TIMES[name] ?? TIMES.sunset);
    this.sky?.dispose();
    this.sky = paintSky(this.r, T);
    this.dome.material.map = this.sky.texture;
    this.dome.material.map.mapping = THREE.UVMapping;
    this.dome.material.needsUpdate = true;
    this.env?.dispose();
    this.sky.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.env = this.pm.fromEquirectangular(this.sky.texture);
    this.sky.texture.mapping = THREE.UVMapping;
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = T.env;
    this.scene.fog.color.set(T.haze);
    this.scene.fog.near = T.fog[0];
    this.scene.fog.far = T.fog[1];
    this.key.color.set(T.key);
    this.key.intensity = T.keyI;
    this.rim.color.set(T.rim);
    this.rim.intensity = T.rimI;
    this.hemi.color.set(T.amb);
    this.hemi.groundColor.set(T.ground);
    this.hemi.intensity = T.ambI;
    this.r.toneMappingExposure = T.exposure;
    this.ground.clear();
    this.city.build(seed, T);
    this.fx.light0(T);
    this.lightAt(0);
  }

  lightAt(x) {
    const T = this.T;
    this.key.position.set(x + 3.2, 8.5, 7.5);
    this.key.target.position.set(x, 0.6, 0);
    this.rim.position.set(x + T.sun[0] * 14, Math.max(2.4, T.sun[1] * 14 + 2.5), T.sun[2] * 14);
    this.rim.target.position.set(x, 1.4, 0);
    this.key.target.updateMatrixWorld();
    this.rim.target.updateMatrixWorld();
  }

  // Keep both fighters in frame, low down so they loom.
  track(a, b, dt, o = {}) {
    const v = this.view;
    const mid = (a.x + b.x) / 2,
      gap = Math.abs(a.x - b.x);
    const asp = this.cam.aspect;
    const need = (gap + (o.room ?? 0) + (asp < 1 ? 3.5 : 4.3)) / (2 * Math.tan((this.cam.fov * Math.PI) / 360) * asp);
    const tall = Math.max(a.y ?? 0, b.y ?? 0);
    let d = Math.max(o.near ?? (asp < 1 ? 9.4 : 8.8), need, 7.4 + tall * 0.9);
    d = Math.min(d, 16);
    const half = Math.tan((this.cam.fov * Math.PI) / 360) * d * asp;
    const lim = Math.max(0, 8.4 - half);
    const x = Math.max(-lim, Math.min(lim, mid));
    const k = 1 - Math.exp(-dt * (o.speed ?? 4.5));
    v.x += ((o.x ?? x) - v.x) * k;
    v.d += ((o.d ?? d) - v.d) * k * 0.8;
    v.y += ((o.y ?? 1.7 + tall * 0.42 + (asp < 1 ? Math.max(0, d - 9) * 0.15 : 0)) - v.y) * k;
    v.yaw += ((o.yaw ?? 0) - v.yaw) * k;
    const s = this.fx.shake * (this.calm ? 0.2 : 1);
    const t = this.fx.timer;
    v.sx = Math.sin(t * 61) * s * 0.1 + Math.sin(t * 37 + 1) * s * 0.06;
    v.sy = Math.sin(t * 53 + 2) * s * 0.12;
    this.aim();
  }

  aim() {
    const v = this.view;
    const h = 0.72 + v.d * 0.045;
    this.cam.position.set(v.x + Math.sin(v.yaw) * v.d + v.sx, h + v.sy, Math.cos(v.yaw) * v.d);
    this.cam.lookAt(v.x + v.sx, v.y + v.sy, 0);
    this.lightAt(v.x);
    this.dome.position.set(v.x, 0, 0);
  }

  update(dt) {
    this.city.update(dt);
    this.fx.update(dt);
    this.ground.flush();
  }
}
