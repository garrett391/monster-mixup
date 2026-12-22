// One monster in a fight: what it is doing, what it can do next, and what happens when it gets hit.
import * as THREE from 'three';
import { MonsterMesh } from '../creature/monster.js';
import { Puppet } from '../anim/puppet.js';
import { movesFor } from '../anim/moves.js';
import { HEADS } from '../gen/heads.js';
import { stats, title, POWER_COLOR, BORROW } from './catalog.js';
import { Cast } from './powers.js';

const BODY = {
  drake: { r: 1.08, speed: 2.1, jump: 7.0, top: 2.9 },
  brute: { r: 1.04, speed: 1.85, jump: 6.4, top: 2.85 },
  beast: { r: 1.42, speed: 2.75, jump: 7.2, top: 2.35 },
  serpent: { r: 1.02, speed: 2.0, jump: 6.2, top: 2.85 },
};
const WALL = 6.35,
  EDGE = 7.15,
  GRAV = 17;
const V = () => new THREE.Vector3();
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;

export class Fighter {
  constructor(data, recipe, stage, arsenal, say, id) {
    this.recipe = recipe;
    this.id = id;
    this.stage = stage;
    this.A = arsenal;
    this.say = say;
    this.mesh = new MonsterMesh(data);
    if (stage.low && this.mesh.meshes.soft) this.mesh.meshes.soft.castShadow = false;
    stage.scene.add(this.mesh.group);
    this.pup = new Puppet(this.mesh);
    this.moves = movesFor(recipe);
    this.stat = stats(recipe);
    this.name = title(recipe);
    const B = BODY[recipe.body];
    Object.assign(this, B);
    this.scale = data.scale;
    for (const h of this.pup.rig.heads) h.kindMuzzle = HEADS[h.kind].muzzle ?? [0.6, -0.06, 0];
    const q = this.stat;
    this.speed *= 0.84 + q.f * 0.055;
    this.rate = 0.86 + q.f * 0.038;
    this.quick = 1.1 - q.f * 0.035;
    this.hits = 0.8 + q.s * 0.052;
    this.armor = 1.2 - q.t * 0.045;
    this.force = 0.8 + q.p * 0.065;
    this.fuel = 4.8 + q.p * 1.75;
    this.weight = 0.85 + q.t * 0.05;
    this.wings = this.pup.rig.wings.length > 0;
    const from = BORROW[recipe.head];
    this.voice = {
      pitch: { drake: 0.92, brute: 0.84, beast: 1.0, serpent: 0.96 }[recipe.body] * (from?.pitch ?? 1),
      kind: recipe.head,
      from,
      n: Number(recipe.heads),
    };
    const d = this.mesh.dials;
    d.uPower.value.set(POWER_COLOR[recipe.power]);
    d.uRim.value.copy(stage.rim.color);
    d.uRimDir.value.set(...stage.T.sun);
    this.wins = 0;
    this.easy = 1;
    this.reset(0, 1);
  }

  // New color, power or stars on the same body.
  repaint(recipe) {
    this.recipe = recipe;
    this.mesh.repaint(recipe);
    this.moves = movesFor(recipe);
    this.stat = stats(recipe);
    this.name = title(recipe);
    this.mesh.dials.uPower.value.set(POWER_COLOR[recipe.power]);
  }

  get x() {
    return this.pup.x;
  }

  set x(v) {
    this.pup.x = v;
  }

  get dir() {
    return this.pup.dir;
  }

  reset(x, dir) {
    this.dropCast();
    this.pup.place(x, dir);
    this.pup.y = 0;
    this.hp = 100;
    this.shown = 100;
    this.meter = Math.max(this.meter ?? 0, 45);
    this.state = 'free';
    this.t = 0;
    this.stun = 0;
    this.inv = 0;
    this.stop = 0;
    this.vy = 0;
    this.vx = 0;
    this.move = null;
    this.cast = null;
    this.buffer = null;
    this.combo = 0;
    this.comboT = 0;
    this.poison = 0;
    this.burn = 0;
    this.cold = 0;
    this.calm = 0;
    this.gone = false;
    this.guarding = false;
    this.jumps = 0;
    this.later = [];
    this.vanishT = 0;
    this.dazed = false;
    const d = this.mesh.dials;
    for (const k of ['uFlash', 'uCharge', 'uIce', 'uSick', 'uBurn', 'uGone', 'uRage']) d[k].value = 0;
  }

  setState(s) {
    this.state = s;
    this.t = 0;
  }

  free() {
    this.setState('free');
    this.move = null;
    this.pup.stop();
    for (const l of this.pup.legs) l.slide = 0;
    this.vx = 0;
  }

  act(name, state, o) {
    this.pup.play(this.moves[name], o);
    if (state) this.setState(state);
  }

  // A power that gets interrupted stops at once: no breath, no sound, no glow.
  dropCast() {
    if (!this.cast) return;
    if (this.cast.on) this.say.stop?.(this.recipe.power);
    this.cast.on = false;
    this.cast = null;
    this.mesh.dials.uCharge.value = 0;
  }

  // ---- attacking -----------------------------------------------------------------------------------------------
  attack(name) {
    this.dropCast();
    if (name === 'power') {
      if (this.meter < 100) {
        this.say('empty', 0.6, this.x);
        return false;
      }
      this.meter = 0;
      this.cast = new Cast(this, this.foe, this.A, this.say);
      this.onPower?.(this);
    }
    this.move = this.moves[name];
    this.moveName = name;
    this.pup.play(this.move, { rate: this.rate * (this.raging ? 1.12 : 1) });
    this.setState('attack');
    this.done = new Set();
    this.cue = 0;
    this.landed = false;
    this.buffer = null;
    this.guarding = false;
    this.vx = 0;
    if (name === 'arm3' || name === 'power' || Math.random() < 0.35) this.say.voice(this.voice, 'attack', 0.8, this.x);
    return true;
  }

  // The world point doing the striking right now.
  point(h) {
    const p = this.pup,
      R = p.rig;
    const far = (list) => {
      let best = null;
      for (const q of list) if (!best || (q.x - best.x) * this.dir > 0) best = q;
      return best;
    };
    if (h.part === 'head')
      return far(
        R.heads.map((H) =>
          p.at(
            H.head,
            H.J.map((v, k) => v + H.kindMuzzle[k] * H.s)
          )
        )
      );
    if (h.part === 'tail') {
      const P = p.tail.p;
      const e = R.tailHead ? p.joint(R.tailHead.head) : null;
      return far([...P.slice(-4).map((v) => v.clone()), ...(e ? [e] : [])]);
    }
    if (h.part === 'paw' || h.part === 'paws') return far(p.legs.filter((l) => l.fore).map((l) => p.joint(l.b3)));
    const A = p.arms.filter((a) => h.part === 'arms' || a.side === (h.side ?? 1));
    return (
      far(A.map((a) => (a.type === 'chain' ? p.toWorld(a.pts[a.pts.length - 1].clone()) : p.joint(a.bones[3])))) ??
      V().set(this.x + this.dir * 1.6, 1.8, 0)
    );
  }

  strike(dt) {
    const m = this.move,
      t = this.pup.t,
      e = this.foe;
    const r = this.rate;
    for (const q of m.push) if (t >= q.t && t < q.t + q.d) this.x += q.v * this.dir * dt * r;
    while (m.cues && this.cue < m.cues.length && t >= m.cues[this.cue].t) {
      const c = m.cues[this.cue++];
      if (c.s === 'thud') this.say('stomp', 1, this.x);
      else if (c.s === 'snarl') this.say.voice(this.voice, 'attack', 0.7, this.x);
      else if (c.s === 'roar') this.say.voice(this.voice, 'roar', 1, this.x);
      else this.say(c.s, 0.8, this.x);
      if (c.shake) this.stage.fx.shake = Math.max(this.stage.fx.shake, c.shake);
      if (c.dust) {
        const x = this.x + this.dir * 1.35;
        this.stage.fx.slam(x, 0.1, 0.9);
        this.stage.ground.cracks(x, 0.05, 0.75, 8, 0.8);
        this.stage.city.crush(x, 0, 0.6, this.say);
      }
    }
    m.hits.forEach((h, i) => {
      if (this.done.has(i) || t < h.t0 || t > h.t1) return;
      const p = this.point(h);
      if (!p) return;
      const gap = (e.x - this.x) * this.dir;
      if (gap < -0.3) return;
      const reach = (p.x - this.x) * this.dir + 0.3;
      if (reach < gap - e.r * 0.86) return;
      if (p.y > e.pup.y + e.top + 0.7 || p.y < e.pup.y - 0.5) return;
      if (e.state === 'down' && !h.heavy) return;
      this.done.add(i);
      const q = V().set(
        Math.min(Math.abs(p.x - this.x), gap - e.r * 0.35) * this.dir + this.x,
        Math.max(e.pup.y + 0.5, Math.min(e.pup.y + e.top * 0.95, p.y)),
        0.35
      );
      const n = this.voice.n > 1 && h.part === 'head' ? 1 + 0.1 * (this.voice.n - 1) : 1;
      this.landed = e.take({ ...h, dmg: h.dmg * this.hits * n }, this, q);
    });
    this.umpire?.during(this.id);
    this.drift = 0;
    if (this.cast) {
      const f = m.fire,
        c = m.charge;
      const d = this.mesh.dials.uCharge;
      if (t < f[0]) {
        const room = Math.abs(e.x - this.x) - this.r - e.r;
        if (room < 1.5 && this.recipe.power !== 'quake') {
          const k = Math.min(1, (1.5 - room) * 1.4);
          this.drift = -this.dir * 1.7 * k;
          this.x += this.drift * dt;
          if (['free', 'guard', 'hurt'].includes(e.state)) e.x += this.dir * 1.3 * k * dt;
        }
        d.value = Math.min(1, t / (c[1] - 0.05)) ** 1.5;
        if (Math.random() < 0.6) {
          const H = this.pup.rig.heads[Math.floor(Math.random() * this.voice.n)];
          const p = this.pup.joint(H.jaw);
          const a = Math.random() * 6.28,
            k = 0.9;
          this.stage.fx.glow.add({
            x: p.x + Math.cos(a) * k,
            y: p.y + Math.sin(a) * k,
            z: p.z + 0.2,
            vx: -Math.cos(a) * 3.2,
            vy: -Math.sin(a) * 3.2,
            vz: 0,
            life: 0.26,
            s0: 0.08,
            s1: 0.16,
            r: a,
            c: [this.mesh.dials.uPower.value.r * 1.5, this.mesh.dials.uPower.value.g * 1.5, this.mesh.dials.uPower.value.b * 1.5],
            a: 0.9,
            tile: 0,
            drag: 0.2,
            fade: 0.6,
          });
        }
      } else if (!this.cast.on && !this.cast.done) this.cast.start();
      else if (t > f[1] && this.cast.on) this.cast.stop();
      if (this.cast.on) d.value = 1;
      else if (t > f[1]) d.value *= 0.88;
      this.cast.update(dt);
    }
  }

  // Which button leads where. Hits can flow into the next blow.
  next(inp) {
    const m = this.moveName,
      t = this.pup.t;
    const last = this.move.hits.length ? Math.max(...this.move.hits.map((h) => h.t1)) : 9;
    if (inp.arm) this.buffer = m === 'arm1' ? 'arm2' : m === 'arm2' ? 'arm3' : m === 'arm3' ? null : 'arm1';
    if (inp.head && m !== 'head') this.buffer = 'head';
    if (inp.tail && m !== 'tail') this.buffer = 'tail';
    if (inp.power && m !== 'power') this.buffer = this.meter >= 100 ? 'power' : null;
    if (this.buffer && m !== 'power' && t > last - (this.landed ? 0.05 : -0.05)) this.attack(this.buffer);
  }

  // ---- being hit ------------------------------------------------------------------------------------------------
  // Returns true if it landed clean. With two devices an umpire (src/net/twin.js) rolls the dice and keeps both alike.
  take(h, by, at, dice = this.umpire ? this.umpire.judge(this, h, at) : Math.random()) {
    if (dice === null) return by.landed;
    if (this.inv > 0 || this.state === 'ko' || this.gone) return false;
    const fx = this.stage.fx;
    const dir = by.dir;
    const away = Math.sign(this.x - by.x) || dir;
    const pw = h.power ? by.force : 1;
    const block = this.guarding && this.dir === -away && !h.low;
    const raging = by.raging ? 1.3 : 1;
    if (
      this.recipe.secret === 'vanish' &&
      this.vanishT <= 0 &&
      !h.stream &&
      this.pup.y < 0.1 &&
      this.hp > 0 &&
      ['free', 'guard', 'hurt'].includes(this.state) &&
      (block || dice < 0.34)
    ) {
      this.vanish(by);
      return false;
    } // gone before it lands
    let dmg = h.dmg * pw * raging * this.armor * by.easy;
    if (block) dmg *= h.stream ? 0.22 : 0.12;
    if (this.state === 'frozen') dmg *= 1.25;
    this.hp = Math.max(0, this.hp - dmg);
    this.calm = 0;
    by.meter = Math.min(100, by.meter + dmg * (h.power ? 0.4 : 1.5));
    this.meter = Math.min(100, this.meter + dmg * 0.9);
    const hard = h.heavy ? 1 : h.stream ? 0.12 : 0.45;
    const g = this.pup.g;
    const loc = this.pup.toModel(at.clone());
    const n = (this.hitN = ((this.hitN ?? 0) + 1) % 3);
    const D = this.mesh.dials;
    void g;
    D.uHit.value[n].set(loc.x, loc.y, loc.z, h.stream ? 0.012 : 0.03 + hard * 0.05);
    D.uHitT.value.setComponent(n, 0);
    if (block) {
      this.say('block', 0.8, at.x);
      fx.sparks(at.x, at.y, at.z, 8, '#cfe4ff', 3.4, -away);
      fx.ring(at.x, at.y, 0.6, 1.1, '#bcd8ff', 0.2);
      this.vx = away * (h.push ?? 2) * 0.9;
      this.pup.play(this.moves.blocked);
      this.blockT = 0.24;
      this.slide(1);
      if (!h.stream) this.freezeFrames(by, 3);
      if (this.recipe.secret === 'thorns' && !h.power) by.prick(this);
      return false;
    }
    if (!h.stream) {
      by.combo++;
      by.comboT = 1.1;
      this.flash = h.heavy ? 1 : 0.7;
    } else this.flash = Math.max(this.flash ?? 0, 0.22);
    if (h.poison) {
      this.poison = Math.min(8, this.poison + h.poison);
    }
    if (h.burn) this.burn = 1;
    if (h.chill) this.cold = Math.min(1, this.cold + 0.16);
    if (!h.stream) {
      const kind = h.bite ? 'bite' : h.cut ? 'slash' : h.zap ? 'zapped' : h.part === 'tail' ? 'tail' : 'punch';
      this.say(h.heavy ? 'hit_big' : 'hit', 1, at.x);
      this.say(kind, 0.9, at.x);
      fx.impact(at.x, at.y, at.z, hard, h.poison ? '#b6ff5a' : h.zap ? '#bcd4ff' : '#ffd890', away);
      this.freezeFrames(by, h.heavy ? 8 : 4);
      if (Math.random() < 0.75 || h.heavy) this.say.voice(this.voice, 'hurt', h.heavy ? 1 : 0.7, this.x);
    }
    if (this.recipe.secret === 'thorns' && !h.power) by.prick(this);
    // Nothing light stops a power once it has begun. A real wallop does, but gives half of it back.
    if (this.cast && this.hp > 0) {
      if (!h.heavy) {
        this.pup.jolt({ lean: 60, hx: -0.6 });
        return true;
      }
      if (!this.cast.on && !this.cast.done) this.meter = Math.max(this.meter, 50);
    }
    this.dropCast();
    if (this.state === 'frozen') {
      this.A.shatter(this);
      this.mesh.dials.uIce.value = 0;
      this.pup.damp = 1;
    }
    const side = at.y > this.pup.y + this.top * 0.6 ? 1 : -0.4;
    const k = (h.stream ? 0.12 : 0.5 + hard) / this.weight;
    this.pup.jolt({
      lean: 250 * k * side,
      twist: rnd(220) * k,
      hx: -2.2 * k,
      hy: -0.6 * k * side,
      py: -1.0 * k,
      side: rnd(120) * k,
    });
    for (const q of this.pup.necks) {
      q.vel.x += away * 3.6 * k;
      q.flinch.v += 260 * k * side;
    }
    for (let i = 2; i < this.pup.tail.v.length; i++) this.pup.tail.v[i].x += away * 2.2 * k;
    const air = this.pup.y > 0.05 || this.state === 'thrown';
    const dead = this.hp <= 0;
    if (h.lift || air || dead)
      this.launch((away * ((h.push ?? 3) + (dead ? 1.6 : 0))) / this.weight, Math.max(h.lift ?? 0, dead ? 6.4 : air ? 3.6 : 0));
    else if (h.stream) {
      this.vx = away * h.push;
      this.stun = Math.max(this.stun, h.stun);
      if (this.state !== 'hurt') {
        this.act('hurt', 'hurt');
        this.slide(1);
      }
      this.t = 0;
    } else {
      this.vx = (away * (h.push ?? 2)) / this.weight;
      this.stun = h.stun * this.quick;
      this.act(h.heavy ? 'hurtBig' : 'hurt', 'hurt');
      this.slide(1);
    }
    this.move = null;
    this.guarding = false;
    return true;
  }

  slide(k) {
    for (const l of this.pup.legs) l.slide = k;
  }

  freezeFrames(by, n) {
    this.stop = n;
    by.stop = n;
  }

  prick(from) {
    if (this.state === 'ko') return;
    this.hp = Math.max(1, this.hp - 1.0);
    this.flash = 0.5;
    this.say('prick', 0.7, this.x);
    this.stage.fx.sparks((this.x + from.x) / 2, 1.8, 0.5, 6, '#ffe27a', 3);
  }

  launch(vx, vy) {
    this.vx = vx;
    this.vy = vy;
    this.pup.y = Math.max(this.pup.y, 0.05);
    this.act('thrown', 'thrown');
    this.bounced = false;
  }

  freeze(t, by) {
    if (this.state === 'ko' || this.pup.y > 0.05) return;
    this.dropCast();
    this.move = null;
    this.setState('frozen');
    this.stun = t;
    this.vx = 0;
    this.A.freeze(this);
    this.say('freeze', 1, this.x);
    this.stage.fx.puff(this.x, 1.2, 0.5, 6, 0.5, '#dff4ff', 0.7);
    void by;
  }

  // Gone in a puff, back again behind you.
  vanish(by) {
    this.vanishT = 3.2;
    this.gone = true;
    this.setState('gone');
    this.guarding = false;
    this.say('vanish', 1, this.x);
    const fx = this.stage.fx;
    fx.puff(this.x, 0.8, 0.4, 7, 0.6, '#b9a8d8', 0.9);
    fx.puff(this.x, 1.9, 0.4, 6, 0.6, '#b9a8d8', 0.9);
    fx.ring(this.x, 1.5, 0.5, 3, '#c9a8ff', 0.35);
    this.goTo = Math.max(-WALL, Math.min(WALL, by.x - Math.sign(this.x - by.x) * (by.r + this.r + 0.35)));
    if (Math.abs(this.goTo - by.x) < by.r + this.r) this.goTo = by.x + Math.sign(this.x - by.x) * (by.r + this.r + 1.2);
  }

  // ---- one tick --------------------------------------------------------------------------------------------------
  tick(dt, inp, foe) {
    this.foe = foe;
    const D = this.mesh.dials;
    for (let i = 0; i < 3; i++) D.uHitT.value.setComponent(i, D.uHitT.value.getComponent(i) + dt);
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 7);
    D.uFlash.value = this.flash * (this.stage.calm ? 0.12 : 0.36);
    this.shown += (this.hp - this.shown) * (1 - Math.exp(-dt * 3.2));
    if (this.stop > 0) {
      this.stop--;
      this.queue(inp);
      return;
    }
    inp = this.queued(inp);
    this.t += dt;
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    this.inv = Math.max(0, this.inv - dt);
    this.vanishT -= dt;
    this.calm += dt;
    const alive = this.state !== 'ko' && this.hp > 0;
    if (alive && this.live) this.meter = Math.min(100, this.meter + dt * this.fuel);
    this.later = this.later.filter((o) => !o.step(o, dt));
    this.raging = alive && this.recipe.secret === 'rage' && this.hp < 36;
    D.uRage.value += ((this.raging ? 0.6 : 0) - D.uRage.value) * 0.05;
    if (alive && this.recipe.secret === 'regrow' && this.live && this.calm > 2.4 && this.hp < 100) {
      this.hp = Math.min(100, this.hp + dt * 2.6);
      if (Math.random() < dt * 9)
        this.stage.fx.glow.add({
          x: this.x + rnd(0.7),
          y: 0.5 + Math.random() * 2,
          z: 0.6,
          vx: 0,
          vy: 0.9,
          vz: 0,
          life: 0.7,
          s0: 0.1,
          s1: 0.18,
          r: 0,
          c: [0.5, 1.5, 0.5],
          a: 0.8,
          tile: 0,
          fade: 0.3,
        });
    }
    if (this.poison > 0 && alive) {
      const k = Math.min(this.poison, dt * 1.7);
      this.poison -= k;
      if (this.live) this.hp = Math.max(1, this.hp - k);
      if (Math.random() < dt * 8) this.stage.fx.goo(this.x + rnd(0.6), 1 + Math.random() * 1.4, 0.4, 1, '#8dff2e', 0.7);
    }
    D.uSick.value += ((this.poison > 0 ? 0.75 : 0) - D.uSick.value) * 0.08;
    this.burn = Math.max(0, this.burn - dt * 0.8);
    D.uBurn.value += (this.burn * 0.7 - D.uBurn.value) * 0.15;
    if (this.burn > 0.2 && Math.random() < dt * 20)
      this.stage.fx.glow.add({
        x: this.x + rnd(0.6),
        y: 0.6 + Math.random() * 2,
        z: 0.5,
        vx: 0,
        vy: 1.4,
        vz: 0,
        life: 0.4,
        s0: 0.25,
        s1: 0.45,
        r: Math.random() * 6,
        solid: 0.6,
        c: [1.4, 0.6, 0.12],
        c1: [0.8, 0.1, 0],
        a: 0.6,
        tile: 4 + Math.floor(Math.random() * 4),
        fade: 0.3,
      });
    this.cold = Math.max(0, this.cold - dt * 0.6);
    const ice = this.state === 'frozen' ? 1 : this.cold * 0.75;
    D.uIce.value += (ice - D.uIce.value) * 0.25;
    D.uGone.value += ((this.gone ? 1 : 0) - D.uGone.value) * 0.35;
    if (D.uGone.value > 0.93 && this.gone) this.mesh.group.visible = false;
    else this.mesh.group.visible = true;
    this.pup.look = this.lookAt ?? (foe ? V().set(foe.x, foe.pup.y + foe.top * 0.8, 0) : null);
    const s = this.state;
    if (s === 'free') this.freeTick(dt, inp, foe);
    else if (s === 'attack') {
      this.strike(dt);
      if (this.state === 'attack') {
        this.next(inp);
        if (this.state === 'attack' && !this.pup.act) {
          this.cast = null;
          this.mesh.dials.uCharge.value = 0;
          this.free();
        }
      }
    } else if (s === 'guard') {
      this.vx *= Math.exp(-7 * dt);
      if (this.blockT > 0) {
        this.blockT -= dt;
        if (this.blockT <= 0) {
          this.pup.play(this.moves.guard);
          this.slide(0);
        }
      }
      if (!inp.down && !(this.blockT > 0)) {
        this.guarding = false;
        this.free();
      }
    } else if (s === 'prejump') {
      if (this.t > 0.13) {
        this.vy = this.jump;
        this.pup.y = 0.02;
        this.vx = (inp.right - inp.left) * this.speed * 1.15;
        this.jumps = 1;
        this.act('air', 'air');
        this.say(this.wings ? 'flap' : 'jump', 0.9, this.x);
        this.stage.fx.slam(this.x, 0, 0.5);
      }
    } else if (s === 'air') {
      this.fly(dt);
      this.vx += ((inp.right - inp.left) * this.speed * 1.1 - this.vx) * dt * 2.2;
      if ((inp.arm || inp.head || inp.tail) && !this.dive) {
        this.dive = true;
        this.hitAir = false;
        this.pup.play(this.moves.dive);
        if (this.vy > -2) this.vy = Math.min(this.vy, 1.5);
        this.say.voice(this.voice, 'attack', 0.8, this.x);
      }
      if (inp.upNow && this.wings && this.jumps < 3 && this.vy < 3) {
        this.jumps++;
        this.vy = 5.6;
        this.pup.jolt({ flap: -900 });
        this.say('flap', 1, this.x);
        this.stage.fx.slam(this.x, 0, 0.3);
      }
      if (
        this.dive &&
        !this.hitAir &&
        Math.abs(foe.x - this.x) < this.r + foe.r * 0.8 &&
        this.pup.y < foe.pup.y + foe.top * 0.75 &&
        this.vy < 0
      ) {
        this.hitAir = true;
        foe.take(
          { dmg: 10 * this.hits, push: 4.2, stun: 0.42, heavy: true },
          this,
          V().set((foe.x + this.x) / 2, this.pup.y + 0.9, 0.4)
        );
      }
      if (this.pup.y <= 0) this.touch(this.dive ? 1.1 : 0.7);
    } else if (s === 'land') {
      this.vx *= Math.exp(-10 * dt);
      if (this.t > 0.17) this.free();
    } else if (s === 'hurt') {
      this.vx *= Math.exp(-5.2 * dt);
      if (this.t > this.stun) {
        this.stun = 0;
        this.free();
      }
    } else if (s === 'thrown') {
      this.fly(dt);
      if (this.pup.y <= 0) {
        const big = this.bounced ? 0.7 : 1.2;
        this.say('fall', this.bounced ? 0.7 : 1, this.x);
        this.stage.fx.slam(this.x, 0.05, big);
        this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.35 + big * 0.35);
        this.stage.ground.cracks(this.x - Math.sign(this.vx) * 0.5, 0, 1.0 * big, 10, 0.9);
        this.stage.city.crush(this.x, 0, 1.0, this.say);
        this.stage.city.damage(this.x, 0.5, 0.45 * big, this.say);
        if (!this.bounced && Math.abs(this.vy) > 3.4) {
          this.bounced = true;
          this.vy = 2.3;
          this.pup.y = 0.02;
          this.vx *= 0.55;
        } else {
          this.pup.y = 0;
          this.act('down', this.hp <= 0 ? 'ko' : 'down');
          this.vy = 0;
        }
      }
    } else if (s === 'down') {
      this.vx *= Math.exp(-4 * dt);
      if (this.t > 0.55) {
        this.act('rise', 'rise');
        this.inv = 1.1;
      }
    } else if (s === 'ko') this.vx *= Math.exp(-3.4 * dt);
    else if (s === 'rise') {
      this.vx = 0;
      if (this.t > 0.86) this.free();
    } else if (s === 'frozen') {
      this.vx = 0;
      if (this.t > this.stun) {
        this.A.shatter(this);
        this.say('shatter', 1, this.x);
        this.free();
        this.inv = 0.4;
      }
    } else if (s === 'gone') {
      if (this.t > 0.42) {
        this.x = this.goTo;
        this.pup.face(Math.sign(foe.x - this.x) || 1);
        this.pup.yaw = this.pup.yawTo;
        this.pup.place(this.x, this.pup.dir);
        this.gone = false;
        this.inv = 0.45;
        this.say('vanish', 0.8, this.x);
        this.stage.fx.puff(this.x, 1.2, 0.4, 8, 0.6, '#b9a8d8', 0.8);
        this.free();
      }
    }
    if (!['attack', 'frozen', 'gone'].includes(this.state)) this.x += this.vx * dt;
    this.walls();
    this.pup.vx = this.state === 'attack' ? (this.drift ?? 0) : ['frozen', 'gone'].includes(this.state) ? 0 : this.vx;
    if (this.state !== 'frozen') this.pup.tick(dt);
    this.feel();
  }

  freeTick(dt, inp, foe) {
    const want = Math.sign(foe.x - this.x) || 1;
    if (want !== this.dir && Math.abs(foe.x - this.x) > 0.3) this.pup.face(want);
    if (!this.live) {
      this.vx *= Math.exp(-8 * dt);
      return;
    }
    if (inp.power && this.attack('power')) return;
    if (inp.tail) {
      this.attack('tail');
      return;
    }
    if (inp.head) {
      this.attack('head');
      return;
    }
    if (inp.arm) {
      this.attack('arm1');
      return;
    }
    if (inp.upNow || inp.up) {
      this.dive = false;
      this.act('prejump', 'prejump');
      return;
    }
    if (inp.down) {
      this.act('guard', 'guard');
      this.guarding = true;
      this.blockT = 0;
      return;
    }
    const go = inp.right - inp.left;
    const back = go * this.dir < 0;
    const to = go * this.speed * (back ? 0.74 : 1);
    this.vx += (to - this.vx) * (1 - Math.exp(-dt * 7));
  }

  fly(dt) {
    this.vy -= GRAV * dt;
    this.pup.y = Math.max(0, this.pup.y + this.vy * dt);
  }

  touch(k) {
    this.pup.y = 0;
    this.vy = 0;
    this.act('land', 'land');
    this.say('stomp', 0.7 + k * 0.3, this.x);
    this.stage.fx.slam(this.x, 0, k);
    this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.25 + k * 0.3);
    this.stage.city.crush(this.x, 0, 0.8, this.say);
    this.stage.ground.cracks(this.x, 0, 0.5 + k * 0.4, 8, 0.7);
    this.dive = false;
  }

  walls() {
    const lim = this.state === 'thrown' || this.state === 'ko' || this.state === 'down' ? EDGE : WALL;
    if (Math.abs(this.x) > lim) {
      const s = Math.sign(this.x);
      this.x = s * lim;
      if (this.state === 'thrown' && Math.abs(this.vx) > 2) {
        if (this.stage.city.end(s, this.say)) this.stage.fx.shake = 0.9;
        this.say('hit_big', 1, this.x);
        this.stage.fx.impact(this.x + s * 0.6, this.pup.y + 1.4, 0.3, 0.8, '#ffe0b0', -s);
        this.vx = -this.vx * 0.35;
        this.vy = Math.max(this.vy, 2.6);
        if (this.hp > 0) this.hp = Math.max(1, this.hp - 3);
      } else if (this.vx * s > 0) this.vx = 0;
    }
  }

  // Footfalls, skids and landings become sound, dust and flattened cars.
  feel() {
    for (const e of this.pup.events.splice(0)) {
      if (e.kind === 'step') {
        const k = e.hard * (this.recipe.body === 'beast' ? 0.7 : 1);
        this.say('step', 0.35 + k * 0.6, e.x);
        this.stage.fx.slam(e.x, e.z, 0.1 + k * 0.26);
        this.stage.ground.foot(e.x, e.z, 1.15, 0.5 + k * 0.5);
        this.stage.city.crush(e.x, e.z, 0.26, this.say);
        this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.05 + k * 0.09);
      } else if (e.kind === 'skid') {
        this.stage.fx.puff(e.x, 0.06, e.z, 1, 0.22, '#b7a58e', 0.6);
        this.stage.ground.dab(e.x, e.z, 0.13, '255,0,0', 0.22, 0.6);
      }
    }
    if (this.recipe.body === 'serpent' && Math.abs(this.pup.vx) > 0.4 && this.pup.y < 0.05) {
      this.slither = (this.slither ?? 0) - 1 / 60;
      if (this.slither <= 0) {
        this.slither = 0.34;
        this.say('slither', 0.7, this.x);
        this.stage.fx.puff(this.x - this.dir * 0.9, 0.05, 0.3, 1, 0.24, '#b7a58e', 0.7);
        this.stage.city.crush(this.x, 0, 0.45, this.say);
        this.stage.ground.dab(this.x, 0, 0.4, '255,0,0', 0.18, 0.7);
      }
    }
  }

  // Presses made during a freeze frame are kept for the moment it ends.
  queue(inp) {
    for (const k of ['arm', 'head', 'tail', 'power']) if (inp[k]) this.held = k;
  }

  queued(inp) {
    if (!this.held) return inp;
    const o = { ...inp, [this.held]: true };
    this.held = null;
    return o;
  }

  dispose() {
    this.mesh.dispose();
  }
}
export { WALL };
