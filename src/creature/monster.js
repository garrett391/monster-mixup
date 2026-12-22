// Turns sculpted data into three.js objects: one skeleton, up to five skinned meshes.
import * as THREE from 'three';
import { makeDials, paint, skinMaterial, hardMaterial, softMaterial, webMaterial, eyeMaterial } from './materials.js';

function geometry(d, extra) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(d.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(d.sw, 4));
  for (const [k, v] of Object.entries(extra)) g.setAttribute(k, new THREE.BufferAttribute(v, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); return g;
}

export class MonsterMesh {
  constructor(data) {
    this.data = data; this.recipe = data.recipe; this.group = new THREE.Group(); this.dials = makeDials(); this.own = paint({}, this.dials, data.recipe);
    this.bones = data.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; }); this.rest = data.bones.map((b) => new THREE.Vector3(...b.p));
    data.bones.forEach((b, i) => { if (b.parent >= 0) { this.bones[b.parent].add(this.bones[i]); this.bones[i].position.copy(this.rest[i]).sub(this.rest[b.parent]); } else { this.group.add(this.bones[i]); this.bones[i].position.copy(this.rest[i]); } });
    this.group.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.meshes = {};
    const add = (k, g, m, cast = true) => { const o = new THREE.SkinnedMesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); o.updateMatrixWorld(true); o.bind(this.skeleton, new THREE.Matrix4()); this.meshes[k] = o; };
    add('skin', geometry(data.skin, { aMask: data.skin.mask, aInfo: data.skin.info }), skinMaterial(this.dials, this.own));
    if (data.hard.idx.length) add('hard', geometry(data.hard, { aCol: data.hard.col, aInfo: data.hard.info }), hardMaterial(this.dials, this.own)); if (data.soft.idx.length) add('soft', geometry(data.soft, { aCol: data.soft.col, aInfo: data.soft.info }), softMaterial(this.dials, this.own));
    if (data.web.idx.length) add('web', geometry(data.web, { aCol: data.web.col, aInfo: data.web.info }), webMaterial(this.dials, this.own)); if (data.eyes.idx.length) add('eyes', geometry(data.eyes, { aCol: data.eyes.col, aInfo: data.eyes.info }), eyeMaterial(this.dials, this.own), false);
  }

  repaint(recipe) { Object.assign(this.recipe, { color: recipe.color, skin: recipe.skin }); paint(this.own, this.dials, this.recipe); }

  dispose() { for (const m of Object.values(this.meshes)) { m.geometry.dispose(); m.material.dispose(); } this.skeleton.dispose(); this.group.removeFromParent(); }
}
