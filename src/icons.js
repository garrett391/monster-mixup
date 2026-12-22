// Photographs every part for the builder buttons, using the real 3D parts. Run by tools/icons.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildMonster } from './gen/build.js';
import { MonsterMesh } from './creature/monster.js';
import { Puppet } from './anim/puppet.js';
import { movesFor } from './anim/moves.js';
import { PARTS, PRESETS } from './fight/catalog.js';
import { PALETTES } from './creature/palettes.js';

const SIZE = 176;
const COLS = 8;
const canvas = document.createElement('canvas');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.12;
r.setClearColor(0, 0);
r.setSize(SIZE * 3, SIZE * 3, false);
r.shadowMap.enabled = true;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(22, 1, 0.05, 60);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const key = new THREE.DirectionalLight('#fff0dc', 3.2);
key.castShadow = true;
key.shadow.mapSize.setScalar(2048);
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 18 });
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#9fc0ff', 2.2);
rim.position.set(-4, 5, -6);
scene.add(rim, new THREE.HemisphereLight('#c8d8f8', '#5a4a40', 0.7));

const base = {
  body: 'drake',
  head: 'dragon',
  heads: 1,
  arms: 'claws',
  tail: 'whip',
  back: 'none',
  skin: 'scales',
  color: 'moss',
  power: 'fire',
  secret: 'rage',
};
const LOOK = {
  head: {
    dragon: ['ember', 'scales'],
    serpent: ['venom', 'scales'],
    lion: ['sun', 'fur'],
    wolf: ['ash', 'fur'],
    shark: ['storm', 'slime'],
    bull: ['ember', 'fur'],
    eagle: ['sun', 'fur'],
    kraken: ['tide', 'slime'],
    unicorn: ['sparkle', 'fur'],
    fangs: ['moss', 'stone'],
  },
  arms: { claws: 'ember', fists: 'moss', pincers: 'ember', saws: 'venom', tentacles: 'tide' },
  tail: { whip: 'moss', club: 'ember', stinger: 'night', snake: 'venom', fluke: 'tide' },
  back: {
    none: 'moss',
    spikes: 'ember',
    plates: 'moss',
    shell: 'moss',
    collar: 'venom',
    dragonwings: 'ember',
    featherwings: 'sun',
    crystals: 'tide',
  },
  body: { drake: 'moss', brute: 'ember', beast: 'sun', serpent: 'venom' },
  skin: { scales: 'moss', fur: 'sun', stone: 'ash', lava: 'ember', earthlava: 'ember', slime: 'tide' },
};

const jobs = [];
for (const h of Object.keys(PARTS.head)) jobs.push(['head', h, { head: h, color: LOOK.head[h][0], skin: LOOK.head[h][1] }]);
for (const n of ['1', '2', '3', '5']) jobs.push(['heads', n, { heads: Number(n), color: 'venom', back: 'none' }]);
for (const b of Object.keys(PARTS.body))
  jobs.push(['body', b, { body: b, color: LOOK.body[b], skin: b === 'beast' ? 'fur' : 'scales', head: 'dragon' }]);
for (const a of Object.keys(PARTS.arms))
  jobs.push(['arms', a, { arms: a, color: LOOK.arms[a], skin: a === 'tentacles' ? 'slime' : 'scales' }]);
for (const t of Object.keys(PARTS.tail)) jobs.push(['tail', t, { tail: t, color: LOOK.tail[t] }]);
for (const b of Object.keys(PARTS.back)) jobs.push(['back', b, { back: b, color: LOOK.back[b] }]);
for (const s of Object.keys(PARTS.skin))
  jobs.push(['skin', s, { skin: s, color: LOOK.skin[s], body: s === 'earthlava' ? 'brute' : 'drake' }]);
for (const c of Object.keys(PALETTES)) jobs.push(['color', c, { color: c }]);
PRESETS.forEach((p, i) => jobs.push(['preset', String(i), p]));

const D = Math.PI / 180;
function aim(points, pad, yaw, pitch) {
  const dir = new THREE.Vector3(
    Math.sin(yaw * D) * Math.cos(pitch * D),
    Math.sin(pitch * D),
    Math.cos(yaw * D) * Math.cos(pitch * D)
  );
  const right = new THREE.Vector3(Math.cos(yaw * D), 0, -Math.sin(yaw * D));
  const up = new THREE.Vector3().crossVectors(dir, right);
  const lo = [9e9, 9e9, 9e9];
  const hi = [-9e9, -9e9, -9e9];
  for (const p of points)
    [right, up, dir].forEach((a, i) => {
      const v = p.dot(a);
      lo[i] = Math.min(lo[i], v);
      hi[i] = Math.max(hi[i], v);
    });
  const c = new THREE.Vector3();
  [right, up, dir].forEach((a, i) => c.addScaledVector(a, (lo[i] + hi[i]) / 2));
  const half = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 + pad;
  const d = half / Math.tan((cam.fov / 2) * D) + (hi[2] - lo[2]) / 2;
  cam.position.copy(c).addScaledVector(dir, d);
  cam.lookAt(c);
  key.position.copy(c).add(new THREE.Vector3(3.2, 6, 5.5));
  key.target.position.copy(c);
  key.target.updateMatrixWorld();
}

function shoot([kind, name, o]) {
  const recipe = { ...base, ...o };
  const mesh = new MonsterMesh(buildMonster(recipe, kind === 'preset' || kind === 'body' ? 1.1 : 1));
  scene.add(mesh.group);
  const pup = new Puppet(mesh);
  pup.look = new THREE.Vector3(6, 2.4, 1.6);
  pup.place(0, 1);
  const moves = movesFor(recipe);
  const run = (t) => {
    for (let i = 0; i < t * 60; i++) pup.tick(1 / 60);
  };
  if (kind === 'back' && /wings/.test(name)) pup.base.wing = 0.9;
  if (kind === 'arms')
    Object.assign(
      pup.base,
      name === 'tentacles'
        ? { rx: 0.92, ry: 0.42, rz: 0.1 }
        : {
            rx: 0.94,
            ry: name === 'saws' ? 0.42 : 0.12,
            rz: name === 'pincers' ? 0.05 : 0.18,
            rg: name === 'fists' ? 1 : name === 'pincers' ? 0.05 : 0.12,
            rp: name === 'saws' ? 10 : 0,
            twist: 24,
          }
    );
  if (kind === 'preset' || kind === 'body' || kind === 'heads' || kind === 'face') {
    pup.play(moves.roar);
    run(0.95);
  } else run(0.8);
  pup.flush();
  mesh.dials.uTime.value = 1;
  const R = pup.rig;
  const J = (b) => pup.joint(b);
  let pts = [];
  let pad = 0.2;
  let yaw = 12;
  let pitch = 6;
  const muzzle = (H, f = 1) => [
    J(H.head),
    pup.at(H.head, [H.J[0] + 0.66 * H.s * f, H.J[1], H.J[2]]),
    pup.at(H.head, [H.J[0] - 0.1 * H.s * f, H.J[1] + 0.35 * H.s, H.J[2]]),
  ];
  if (kind === 'head' || kind === 'color') {
    pts = muzzle(R.heads[0]);
    pad = kind === 'color' ? 0.2 : 0.16;
    yaw = 8;
  }
  if (kind === 'face') {
    // the open jaw hangs below the points of a shut one; room all around, because phones cut icons into circles
    pts = muzzle(R.heads[0]).map((p) => p.add(new THREE.Vector3(-0.02, -0.21, 0)));
    pad = 0.4;
    yaw = 16;
  }
  if (kind === 'heads') {
    for (const H of R.heads) pts.push(...muzzle(H));
    pts.push(J(R.spine[3]));
    pad = 0.12;
  }
  if (kind === 'body' || kind === 'preset') {
    for (let i = 0; i < pup.n; i++) pts.push(J(i));
    for (const H of R.heads) pts.push(...muzzle(H));
    pad = 0.1;
    yaw = 6;
    pitch = 3;
  }
  if (kind === 'arms') {
    const a = pup.arms.find((q) => q.side > 0);
    if (a.type === 'chain') pts = a.pts.map((p) => pup.toWorld(p.clone()));
    else
      pts = a.bones
        .slice(name === 'saws' ? 0 : 1)
        .map((b) => J(b))
        .concat(pup.at(a.bones[3], [a.J[3].x + (name === 'pincers' ? 0.95 : 0.2), a.J[3].y - 0.08, a.J[3].z]));
    pad = { pincers: 0.2, saws: 0.16, fists: 0.17, claws: 0.12, tentacles: 0.16 }[name];
    yaw = 14;
    pitch = 8;
  }
  if (kind === 'tail') {
    const P = pup.tail.p;
    pts = P.slice(-5).map((p) => p.clone());
    if (R.tailHead) pts = [...P.slice(-3).map((p) => p.clone()), ...muzzle(R.tailHead, -1)];
    const e = P.at(-1).clone().sub(P.at(-2)).normalize();
    pts.push(
      P.at(-1)
        .clone()
        .addScaledVector(e, name === 'stinger' ? 0.45 : 0.25)
    );
    pad = name === 'fluke' ? 0.32 : name === 'club' ? 0.24 : name === 'snake' ? 0.12 : 0.14;
    yaw = name === 'snake' ? -24 : -12;
    pitch = 18;
  }
  if (kind === 'back') {
    pts = [J(R.spine[0]), J(R.spine[3]), J(R.heads[0].head)];
    for (const w of pup.wings) for (const b of w.fing) pts.push(pup.at(b, pup.rig.wings[0].J[2]));
    if (/wings/.test(name))
      pts = pts
        .concat(pup.wings.flatMap((w) => w.bones.map((b) => J(b))))
        .map((p) => p.clone().add(new THREE.Vector3(-0.25, 0.35, 0)));
    if (!/wings|collar|none/.test(name))
      pts = pts.map((p) => p.clone().add(new THREE.Vector3(-0.3, name === 'crystals' ? 0.1 : 0, 0)));
    pad = /wings/.test(name) ? 0.42 : name === 'collar' ? 0.42 : 0.34;
    yaw = name === 'collar' ? 6 : -62;
    pitch = 14;
  }
  if (kind === 'skin') {
    const leg = pup.legs.find((q) => q.side > 0);
    pts = [
      J(leg.b0)
        .lerp(J(leg.b1), 0.3)
        .add(new THREE.Vector3(-0.06, 0.1, 0.2)),
    ];
    pad = 0.4;
    yaw = -8;
    pitch = 8;
    if (name === 'earthlava') {
      // the chest, where the two halves meet
      pts = [J(R.spine[3]).add(new THREE.Vector3(0.2, -0.72, 0))];
      pad = 0.5;
      yaw = 72;
    }
  }
  aim(pts, pad, yaw, pitch);
  r.render(scene, cam);
  mesh.dispose();
  return canvas;
}

// only: one picture by name, such as 'skin:lava', to try it out.
window.make = (only) => {
  if (only) return { url: shoot(jobs.find((j) => `${j[0]}:${j[1]}` === only)).toDataURL('image/webp', 0.9) };
  const rows = Math.ceil(jobs.length / COLS);
  const out = document.createElement('canvas');
  out.width = COLS * SIZE;
  out.height = rows * SIZE;
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const at = {};
  jobs.forEach((j, i) => {
    const x = (i % COLS) * SIZE;
    const y = Math.floor(i / COLS) * SIZE;
    g.drawImage(shoot(j), x, y, SIZE, SIZE);
    at[`${j[0]}:${j[1]}`] = i;
  });
  return { url: out.toDataURL('image/webp', 0.86), at, cols: COLS, rows, size: SIZE };
};
// One roaring head for the icon of the game: tools/badge.mjs puts it on a sunset.
window.face = (o) => shoot(['face', '', o]).toDataURL('image/png');
window.ready = true;
