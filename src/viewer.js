// A photo booth for checking sculpts and poses. Used only by the tests.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildMonster } from './gen/build.js';
import { MonsterMesh } from './creature/monster.js';

const canvas = document.createElement('canvas');
document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#5b6272');
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
const pm = new THREE.PMREMGenerator(r);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const key = new THREE.DirectionalLight('#fff0dc', 3.0);
key.position.set(3.5, 6, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 16 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
scene.add(key);
const back = new THREE.DirectionalLight('#8fb4ff', 1.6);
back.position.set(-4, 4, -5);
scene.add(back);
scene.add(new THREE.HemisphereLight('#b8c8e8', '#4a3a30', 0.55));
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(9, 48),
  new THREE.MeshStandardMaterial({ color: '#6b6f78', roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
let cur = null,
  key0 = '';
window.shoot = (o) => {
  const k = JSON.stringify(o.recipe);
  if (k !== key0) {
    cur?.dispose();
    cur = new MonsterMesh(buildMonster(o.recipe, o.grain ?? 1));
    cur.group.scale.setScalar(cur.data.scale);
    scene.add(cur.group);
    key0 = k;
  }
  const w = o.w ?? 640,
    h = o.h ?? 560;
  r.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = o.fov ?? 30;
  cam.updateProjectionMatrix();
  const t = o.at ?? [0, 1.45, 0],
    y = ((o.yaw ?? 25) * Math.PI) / 180,
    p = ((o.pitch ?? 6) * Math.PI) / 180,
    d = o.dist ?? 8.2;
  cam.position.set(t[0] + d * Math.sin(y) * Math.cos(p), t[1] + d * Math.sin(p), t[2] + d * Math.cos(y) * Math.cos(p));
  cam.lookAt(...t);
  for (const b of cur.bones) b.rotation.set(0, 0, 0);
  for (const [n, a] of Object.entries(o.pose ?? {}))
    for (const b of cur.bones)
      if (b.name === n || b.name.replace(/\d+$/, '') === n) b.rotation.set(...a.map((x) => (x * Math.PI) / 180));
  if (o.dials) for (const [a, b] of Object.entries(o.dials)) cur.dials[a].value = b;
  r.render(scene, cam);
  return canvas.toDataURL('image/jpeg', 0.9);
};
window.info = () => cur.data;
window.ready = true;
