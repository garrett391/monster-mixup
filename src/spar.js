// Test page: computer against computer, no drawing, as fast as it will go. Looks for crashes, NaNs and dead fights.
import * as THREE from 'three';
import { Stage } from './stage/stage.js';
import { Post } from './stage/post.js';
import { buildMonster } from './gen/build.js';
import { Arsenal } from './fight/powers.js';
import { Match } from './fight/match.js';
import { randomMonster, title, PRESETS, tidy } from './fight/catalog.js';

const canvas = document.createElement('canvas');
document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
const stage = new Stage(r, true);
const post = new Post(r, 0);
stage.setTime('sunset', 5);
const arsenal = new Arsenal(stage.scene, stage.fx, stage.ground, stage.city);
const heard = {};
const say = (n) => (heard[n] = (heard[n] ?? 0) + 1);
say.voice = (v, w) => say(`${v.kind}_${w}`);
say.stop = () => {};
const sound = { say, hush() {}, music() {} };
window.heard = heard;
window.presets = PRESETS;

window.begin = (ra, rb, o = {}) => {
  window.match?.dispose();
  const recipes = [ra ? tidy(ra) : randomMonster(), rb ? tidy(rb) : randomMonster()];
  const told = (window.told = []);
  const m = (window.match = new Match({
    stage,
    post,
    sound,
    arsenal,
    recipes,
    data: recipes.map((q) => buildMonster(q, o.grain ?? 2.4)),
    players: o.players ?? 0,
    level: o.level ?? 'medium',
    tell: (k, i) => told.push([k, i, +m?.clock?.toFixed?.(1)]),
  }));
  if (o.skip) m.skip();
  return recipes.map(title);
};

window.fightOut = (limit = 240, inputs = []) => {
  const m = window.match;
  const seen = {};
  let bad = null;
  let quiet = 0;
  let worst = 0;
  let hp = 200;
  let t = 0;
  const out = [];
  for (; t < limit && !m.over; t += 1 / 60) {
    m.tick(1 / 60, inputs);
    for (const f of m.f) {
      seen[f.state] = (seen[f.state] ?? 0) + 1;
      const v = [f.x, f.pup.y, f.hp, f.meter, f.vx, f.vy, ...f.pup.P.flatMap((p) => [p.x, p.y, p.z])];
      if (v.some((q) => !Number.isFinite(q)) && !bad) bad = `NaN in ${f.name} during ${f.state}/${f.moveName} at ${t.toFixed(2)}`;
      if (Math.abs(f.x) > 7.6 && !bad) bad = `${f.name} left the arena: ${f.x.toFixed(2)} in ${f.state}`;
    }
    const now = m.f[0].hp + m.f[1].hp;
    quiet = m.phase === 'fight' && Math.abs(now - hp) < 1e-6 ? quiet + 1 / 60 : 0;
    hp = now;
    worst = Math.max(worst, quiet);
    if (bad) break;
  }
  out.push(...m.f.map((f) => `${f.name} ${f.wins}`));
  return {
    time: +t.toFixed(1),
    rounds: m.round,
    score: out,
    bad,
    quiet: +worst.toFixed(1),
    seen,
    over: m.over,
    told: window.told.map((q) => q[0]).join(' '),
  };
};

window.step = (n = 1, inputs = []) => {
  for (let i = 0; i < n; i++) window.match.tick(1 / 60, inputs);
};
window.shot = (w, h, q = 0.88) => {
  r.setSize(w, h, false);
  post.size(w, h);
  stage.cam.aspect = w / h;
  stage.cam.updateProjectionMatrix();
  window.match.flush();
  stage.aim();
  post.render(stage.scene, stage.cam);
  return canvas.toDataURL('image/jpeg', q);
};
window.stage = stage;
window.ready = true;
