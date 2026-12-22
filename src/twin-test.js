// Test page: one fight on two devices, side by side in one page, with a wire between them that is slow and uneven.
// Compares what the two show, tick by tick.
import * as THREE from 'three';
import { util } from 'peerjs';
import { Stage } from './stage/stage.js';
import { Post } from './stage/post.js';
import { buildMonster } from './gen/build.js';
import { Arsenal } from './fight/powers.js';
import { Match } from './fight/match.js';
import { Brain } from './fight/ai.js';
import { randomMonster, title, PRESETS } from './fight/catalog.js';
import { Lead, Follow } from './net/twin.js';

const canvas = document.createElement('canvas');
document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: false });
const post = new Post(r, 0);
const device = () => {
  const stage = new Stage(r, true);
  stage.setTime('sunset', 5);
  const heard = {};
  const say = (n) => (heard[n] = (heard[n] ?? 0) + 1);
  say.voice = () => {};
  say.stop = () => {};
  return { stage, post, heard, sound: { say, hush() {} }, arsenal: new Arsenal(stage.scene, stage.fx, stage.ground, stage.city) };
};
const devices = [device(), device()];
window.presets = PRESETS;

const STEP = 1 / 60;
const view = (m) => ({
  phase: m.phase,
  f: m.f.map((f) => ({
    x: f.x,
    y: f.pup.y,
    hp: f.hp,
    meter: f.meter,
    state: f.state,
    move: f.state === 'attack' ? f.moveName : '',
  })),
});

// slow: how many ticks a message takes; rough: how much that varies
window.twins = (ra, rb, { slow = 3, rough = 4, limit = 200 } = {}) => {
  const recipes = [ra ?? randomMonster(), rb ?? randomMonster()];
  for (const d of devices) for (const k of Object.keys(d.heard)) delete d.heard[k];
  const told = [[], []];
  // the second device sculpts more roughly, as a phone does
  const m = devices.map(
    (d, i) =>
      new Match({
        ...d,
        recipes,
        data: recipes.map((q) => ({ ...buildMonster(q, i ? 2.8 : 2.2), recipe: q })),
        players: 2,
        tell: (k, o) => told[i].push(k + JSON.stringify(o ?? '')),
      })
  );
  let now = 0;
  let bytes = 0;
  const wire = () => {
    const q = [];
    let last = 0;
    return {
      send(o) {
        const raw = util.pack(o);
        bytes += raw.byteLength;
        last = Math.max(last, now + slow + Math.floor(Math.random() * (rough + 1))); // nothing overtakes
        q.push([last, raw]);
      },
      arrive(to) {
        while (q.length && q[0][0] <= now) to.hear(util.unpack(q.shift()[1]));
      },
    };
  };
  const there = wire();
  const back = wire();
  const lead = new Lead(m[0], there.send);
  const follow = new Follow(m[1], back.send);
  const brains = [new Brain('hard'), new Brain('hard')];
  const seen = [];
  const off = { x: 0, hp: 0, meter: 0, state: 0, phase: 0, late: 0 };
  let shown = 0;
  let bad = '';
  const raw = m[1].tick.bind(m[1]);
  m[1].tick = (...a) => {
    raw(...a);
    const A = seen[shown++];
    const B = view(m[1]);
    if (A.phase !== B.phase) off.phase++;
    A.f.forEach((f, i) => {
      const g = B.f[i];
      off.x = Math.max(off.x, Math.abs(f.x - g.x), Math.abs(f.y - g.y));
      off.hp = Math.max(off.hp, Math.abs(f.hp - g.hp));
      off.meter = Math.max(off.meter, Math.abs(f.meter - g.meter));
      if (f.state !== g.state || f.move !== g.move) {
        off.state++;
        bad ||= `tick ${shown} ${i}: ${f.state} ${f.move} / ${g.state} ${g.move}`;
      }
      if (!Number.isFinite(g.x + g.hp + g.y)) bad = 'NaN';
    });
  };
  follow.skip();
  while (!m[1].over && now < limit * 60) {
    now++;
    back.arrive(lead);
    const live = m[0].phase === 'fight';
    lead.step(STEP, live ? brains[0].think(STEP, m[0].f[0], m[0].f[1]) : {});
    seen.push(view(m[0]));
    lead.flush();
    there.arrive(follow);
    follow.step(STEP, m[1].phase === 'fight' ? brains[1].think(STEP, m[1].f[1], m[1].f[0]) : {});
    off.late = Math.max(off.late, seen.length - shown);
  }
  // the blows and roars must sound the same on both; footsteps and rubble may differ
  const loud = [
    'hit',
    'hit_big',
    'block',
    'freeze',
    'shatter',
    'vanish',
    'jump',
    'flap',
    'zap',
    'spit',
    'say_fight',
    'fire',
    'ice',
    'beam',
    'quake',
    'venom',
    'lightning',
  ];
  const deaf = loud
    .filter((k) => devices[0].heard[k] !== devices[1].heard[k])
    .map((k) => `${k} ${devices[0].heard[k]}/${devices[1].heard[k]}`);
  const out = {
    names: recipes.map(title).join(' vs '),
    seconds: Math.round(now / 60),
    over: m[0].over && m[1].over,
    wins: m.map((q) => q.f.map((f) => f.wins).join('-')),
    same: JSON.stringify(told[0]) === JSON.stringify(told[1]),
    off,
    fixes: follow.fixes,
    behind: seen.length - shown,
    kbps: Math.round((bytes * 8) / 1000 / (now / 60)),
    deaf,
    bad,
  };
  for (const q of m) q.dispose();
  return out;
};
window.ready = true;
