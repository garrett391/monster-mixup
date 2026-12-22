// Test page: two monsters standing in the finished arena.
import * as THREE from 'three';
import { Stage } from './stage/stage.js';
import { buildMonster } from './gen/build.js';
import { MonsterMesh } from './creature/monster.js';
import { Puppet } from './anim/puppet.js';
import { movesFor } from './anim/moves.js';
import { Post } from './stage/post.js';
const c = document.createElement('canvas');
document.body.append(c);
const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
const st = new Stage(r);
window.st = st;
const post = new Post(r);
window.post = post;
let M = [];
window.setup = (o) => {
  st.setTime(o.time ?? 'sunset', o.seed ?? 5);
  for (const m of M) m.mesh.dispose();
  M = o.mons.map((q, i) => {
    const mesh = new MonsterMesh(buildMonster(q.recipe, q.grain ?? 1.2));
    st.scene.add(mesh.group);
    mesh.dials.uRim.value.copy(st.rim.color);
    mesh.dials.uRimDir.value.set(...st.T.sun);
    const pup = new Puppet(mesh);
    pup.place(q.x, q.dir);
    pup.look = new THREE.Vector3(o.mons[1 - i]?.x ?? 0, 2.3, 0);
    return { mesh, pup, moves: movesFor(q.recipe) };
  });
};
window.run = (t, f) => {
  for (let i = 0; i < t * 60; i++) {
    for (const m of M) {
      m.pup.tick(1 / 60);
      for (const e of m.pup.events.splice(0)) {
        if (e.kind === 'step' || e.kind === 'land') {
          st.fx.slam(e.x, e.z, 0.4);
          st.ground.foot(e.x, e.z, 1.2, 0.8);
          st.city.crush(e.x, e.z, 0.32);
        }
      }
    }
    f?.(i / 60);
    st.update(1 / 60);
  }
};
window.play = (i, n) => M[i].pup.play(M[i].moves[n]);
window.M = () => M;
window.shot = (w, h, o = {}) => {
  r.setSize(w, h, false);
  post.size(w, h);
  st.cam.aspect = w / h;
  st.cam.updateProjectionMatrix();
  st.track({ x: M[0].pup.x, y: 0 }, { x: M[1]?.pup.x ?? 0, y: 0 }, 9, o);
  for (const m of M) m.pup.flush();
  post.render(st.scene, st.cam);
  return c.toDataURL('image/jpeg', 0.9);
};
window.ready = true;
