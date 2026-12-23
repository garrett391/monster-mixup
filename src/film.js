// Films a monster doing things, frame by frame, on a ruled floor so sliding feet show. Used only by the tests.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildMonster } from './gen/build.js';
import { MonsterMesh } from './creature/monster.js';
import { Puppet } from './anim/puppet.js';
import { movesFor } from './anim/moves.js';
import { clamp } from './anim/springs.js';
const canvas = document.createElement('canvas');
document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#6a7488');
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
const pm = new THREE.PMREMGenerator(r);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const key = new THREE.DirectionalLight('#fff0dc', 3);
key.position.set(3, 7, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 0.5, far: 20 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.03;
scene.add(key);
const back = new THREE.DirectionalLight('#8fb4ff', 1.6);
back.position.set(-4, 4, -5);
scene.add(back);
scene.add(new THREE.HemisphereLight('#b8c8e8', '#4a3a30', 0.55));
const g = document.createElement('canvas');
g.width = g.height = 256;
const x = g.getContext('2d');
x.fillStyle = '#7d828c';
x.fillRect(0, 0, 256, 256);
x.fillStyle = '#6a6f7a';
x.fillRect(0, 0, 128, 128);
x.fillRect(128, 128, 128, 128);
const tx = new THREE.CanvasTexture(g);
tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
tx.repeat.set(20, 20);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
let cur = null,
  key0 = '';
const D = Math.PI / 180;
export function load(recipe, grain = 1.5) {
  const k = JSON.stringify(recipe);
  if (k !== key0) {
    cur?.mesh.dispose();
    const mesh = new MonsterMesh(buildMonster(recipe, grain));
    scene.add(mesh.group);
    cur = { mesh, pup: new Puppet(mesh), moves: movesFor(recipe) };
    key0 = k;
  }
  return cur;
}
// script: list of { at, play, o, vx, jolt, y, vy } applied when time passes `at`.
window.film = (o) => {
  const { mesh, pup, moves } = load(o.recipe, o.grain ?? 1.5);
  pup.place(0, 1);
  pup.look = new THREE.Vector3(3, 2.3, 0);
  const w = o.w ?? 300,
    h = o.h ?? 260;
  r.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = 30;
  cam.updateProjectionMatrix();
  const y = (o.yaw ?? 0) * D,
    p = (o.pitch ?? 5) * D,
    d = o.dist ?? 9;
  const out = [];
  const S = [...(o.script ?? [])];
  let vy = 0,
    py = 0,
    vx = 0,
    drag = 0;
  const ticks = Math.round(o.time * 60);
  const every = Math.round((o.every ?? 0.08) * 60);
  for (let i = 0; i <= ticks; i++) {
    const t = i / 60;
    while (S.length && S[0].at <= t) {
      const c = S.shift();
      if (c.play) pup.play(moves[c.play], c.o);
      if (c.stop) pup.stop();
      if (c.vx !== undefined) {
        vx = c.vx;
        drag = c.drag ?? 0;
      }
      if (c.jolt) pup.jolt(c.jolt);
      if (c.vy) {
        vy = c.vy;
        py = 0.001;
      }
      if (c.slide !== undefined) for (const l of pup.legs) l.slide = c.slide;
      if (c.base) Object.assign(pup.base, c.base);
      if (c.face) pup.face(c.face);
    }
    for (const q of pup.act?.push ?? []) if (pup.t >= q.t && pup.t < q.t + q.d) pup.x += (q.v * pup.dir) / 60;
    vx *= Math.exp(-drag / 60);
    pup.vx = vx;
    pup.x += vx / 60;
    if (py > 0) {
      vy -= 16 / 60;
      py = Math.max(0, py + vy / 60);
    }
    pup.y = py;
    pup.tick(1 / 60);
    if (i % every === 0) {
      pup.flush();
      const c = o.follow === false ? 0 : pup.x;
      cam.position.set(
        c + (o.cx ?? 0) + d * Math.sin(y) * Math.cos(p),
        (o.cy ?? 1.55) + d * Math.sin(p),
        d * Math.cos(y) * Math.cos(p)
      );
      cam.lookAt(c + (o.cx ?? 0), o.cy ?? 1.55, 0);
      key.position.set(pup.x + 3, 7, 6);
      key.target.position.set(pup.x, 0, 0);
      key.target.updateMatrixWorld();
      r.render(scene, cam);
      out.push(canvas.toDataURL('image/jpeg', 0.82));
    }
  }
  pup.events.length = 0;
  void mesh;
  return out;
};
// Numbers instead of pictures: how far planted feet drift, how fast joints jump.
window.probe = (o) => {
  const { pup, moves } = load(o.recipe, 3);
  pup.place(0, 1);
  pup.look = new THREE.Vector3(3, 2.3, 0);
  const S = [...(o.script ?? [])];
  let vx = 0,
    drag = 0,
    vy = 0,
    py = 0;
  const last = new Map(),
    lastP = [];
  let slide = 0,
    jump = 0,
    where = '',
    nan = false,
    sunk = 0,
    tip = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < o.time * 60; i++) {
    const t = i / 60;
    while (S.length && S[0].at <= t) {
      const c = S.shift();
      if (c.play) pup.play(moves[c.play], c.o);
      if (c.stop) pup.stop();
      if (c.vx !== undefined) {
        vx = c.vx;
        drag = c.drag ?? 0;
      }
      if (c.jolt) pup.jolt(c.jolt);
      if (c.vy) {
        vy = c.vy;
        py = 0.001;
      }
      if (c.slide !== undefined) for (const l of pup.legs) l.slide = c.slide;
      if (c.face) pup.face(c.face);
    }
    for (const q of pup.act?.push ?? []) if (pup.t >= q.t && pup.t < q.t + q.d) pup.x += (q.v * pup.dir) / 60;
    vx *= Math.exp(-drag / 60);
    pup.vx = vx;
    pup.x += vx / 60;
    if (py > 0) {
      vy -= 16 / 60;
      py = Math.max(0, py + vy / 60);
    }
    pup.y = py;
    pup.tick(1 / 60);
    for (const l of pup.legs) {
      // how far a foot on the ground leans over: 90 is standing on the knuckles
      const up = l.fore ? pup.s[l.side > 0 ? 'fr' : 'fl'].x : 0;
      if (up < 0.1) tip = Math.max(tip, Math.acos(clamp(v.set(0, 1, 0).applyQuaternion(pup.Q[l.b2]).y, -1, 1)) / D);
      pup.joint(l.b3, v);
      if (l.down && !l.held && l.slide < 0.1 && !l.airborne) {
        const q = last.get(l.i);
        if (q && q.down) slide = Math.max(slide, Math.hypot(v.x - q.x, v.z - q.z));
        last.set(l.i, { x: v.x, z: v.z, down: true });
      } else last.set(l.i, { down: false });
    }
    for (let b = 0; b < pup.n; b++) {
      pup.joint(b, v);
      if (!Number.isFinite(v.x + v.y + v.z)) nan = true;
      const q = lastP[b];
      if (q) {
        const m = v.distanceTo(q);
        if (m > jump) {
          jump = m;
          where = pup.mesh.data.bones[b].name + '@' + t.toFixed(2);
        }
        q.copy(v);
      } else lastP[b] = v.clone();
      if (v.y < sunk) sunk = v.y;
    }
  }
  pup.events.length = 0;
  return { slide, jump, where, nan, sunk, tip };
};
window.ready = true;
window.loaded = () => cur;
