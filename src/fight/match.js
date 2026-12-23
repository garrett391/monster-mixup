// A match: two monsters, rounds, a clock, and a camera that knows where to look.
import { Fighter } from './fighter.js';
import { Brain, LEVELS } from './ai.js';

const REST = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };
const START = 2.0;
const CLOCK = 60;

export class Match {
  // o: stage, post, sound, arsenal, recipes [a, b], data [a, b], players (0, 1 or 2), level, tell(what, info)
  constructor(o) {
    Object.assign(this, o);
    const say = o.sound.say;
    this.f = [0, 1].map((i) => new Fighter(o.data[i], o.recipes[i], o.stage, o.arsenal, say, i));
    this.brain = [o.players >= 1 ? null : new Brain(o.level), o.players >= 2 ? null : new Brain(o.level)];
    if (o.players === 1) {
      const L = LEVELS[o.level] ?? LEVELS.medium;
      this.f[1].easy = L.deal;
      this.f[0].easy = L.foe;
    }
    this.round = 0;
    this.slow = 1;
    this.over = false;
    this.next(true);
  }

  go(phase) {
    this.phase = phase;
    this.t = 0;
    this.cue = 0;
  }

  // Run each line of a little script once, when its time comes.
  at(time, i, fn) {
    if (this.t >= time && this.cue === i) {
      this.cue++;
      fn();
    }
  }

  next(first) {
    this.round++;
    this.clock = CLOCK;
    this.arsenal.clear();
    this.sound.hush();
    this.f.forEach((f, i) => {
      f.live = false;
      f.lookAt = null;
      f.reset(i ? START : -START, i ? -1 : 1);
    });
    for (const b of this.brain) b?.reset();
    this.winner = null;
    this.slow = 1;
    this.bestHit = [0, 0];
    this.go(first ? 'meet' : 'ready');
    if (first) Object.assign(this.stage.view, { x: -START + 0.7, y: 2.0, d: 6.6, yaw: 0.34 });
  }

  skip() {
    if (this.phase === 'meet') {
      this.sound.hush();
      for (const f of this.f) f.pup.stop();
      this.go('ready');
    }
  }

  tick(dt, inputs) {
    const { stage, sound, f } = this;
    const [a, b] = f;
    const real = dt;
    dt *= this.slow;
    this.t += real;
    const live = this.phase === 'fight';
    f.forEach((me, i) => {
      me.live = live;
      const inp = live ? (this.brain[i] ? this.brain[i].think(dt, me, f[1 - i]) : inputs[i]) : REST;
      me.tick(dt, inp ?? REST, f[1 - i]);
      this.umpire?.after(i);
    });
    this.apart(dt);
    this.arsenal.update(dt);
    this.umpire?.after(2);
    this[this.phase]?.(real);
    stage.update(dt);
    this.post.mix.uniforms.uPunch.value *= Math.exp(-dt * 9);
    if ((a.stop > 5 || b.stop > 5) && !stage.calm) this.post.mix.uniforms.uPunch.value = 0.8;
    void sound;
  }

  // Two giants cannot stand in the same street.
  apart(dt) {
    const [a, b] = this.f;
    if (a.gone || b.gone) return;
    if (Math.abs(a.pup.y - b.pup.y) > 1.7) return;
    const flat = [a, b].some((f) => ['down', 'ko', 'thrown'].includes(f.state));
    const need = (a.r + b.r) * (flat ? 0.55 : 1);
    const d = b.x - a.x;
    if (Math.abs(d) >= need) return;
    const s = Math.sign(d) || a.dir;
    const push = (need - Math.abs(d)) * (1 - Math.exp(-dt * 16));
    let ka = b.weight / (a.weight + b.weight);
    const wall = 6.35;
    if (a.x * -s > wall - 0.05) ka = 0;
    if (b.x * s > wall - 0.05) ka = 1;
    a.x -= s * push * ka;
    b.x += s * push * (1 - ka);
  }

  frame(dt, o = {}) {
    const [a, b] = this.f;
    if (this.f.some((f) => f.state === 'thrown' || f.state === 'down' || f.state === 'ko')) o = { room: 1.7, ...o };
    this.stage.track({ x: a.x, y: a.gone ? 0 : a.pup.y }, { x: b.x, y: b.gone ? 0 : b.pup.y }, dt, o);
  }

  // Each monster gets its moment before the first round.
  meet(dt) {
    const [a, b] = this.f;
    const tall = this.stage.cam.aspect < 1 ? 1.35 : 1;
    const who = this.t < 2.3 ? a : b;
    this.at(0.15, 0, () => this.tell('meet', { who: 0 }));
    this.at(0.3, 1, () => this.roar(a));
    this.at(2.3, 2, () => this.tell('meet', { who: 1 }));
    this.at(2.55, 3, () => this.roar(b));
    this.frame(dt, { x: who.x + who.dir * 0.55, y: 1.95, d: 6.6 * tall, yaw: who.dir * 0.34, speed: 5 });
    if (this.t > 4.7) this.go('ready');
  }

  roar(f) {
    f.pup.play(f.moves.roar);
    f.roarT = 0.4;
    this.later(0.4, () => {
      this.sound.say.voice(f.voice, 'roar', 1, f.x);
      this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.5);
    });
  }

  later(t, fn) {
    this.f[0].later.push({
      t: 0,
      step: (o, dt) => {
        o.t += dt;
        if (o.t < t) return false;
        fn();
        return true;
      },
    });
  }

  ready(dt) {
    const last = this.f[0].wins === 1 && this.f[1].wins === 1;
    this.at(0.1, 0, () => {
      this.tell('round', { n: this.round, last });
      this.sound.say(last ? 'say_final_round' : `say_round_${Math.min(2, this.round)}`, 1);
    });
    this.at(1.55, 1, () => {
      this.tell('fight');
      this.sound.say('say_fight', 1);
    });
    this.frame(dt, { speed: 4 });
    if (this.t > 1.8) this.go('fight');
  }

  fight(dt) {
    const [a, b] = this.f;
    this.frame(dt);
    this.clock = Math.max(0, this.clock - dt);
    this.f.forEach((f, i) => {
      if (f.combo > this.bestHit[i]) {
        this.bestHit[i] = f.combo;
        if (f.combo >= 3) this.tell('combo', { who: i, n: f.combo });
      }
      if (f.combo === 0) this.bestHit[i] = 0;
    });
    if (a.hp <= 0 || b.hp <= 0) this.finish('ko');
    else if (this.clock <= 0) this.finish('time');
  }

  finish(how) {
    const [a, b] = this.f;
    this.how = how;
    this.winner = a.hp > b.hp ? a : b.hp > a.hp ? b : null;
    this.loser = this.winner === a ? b : a;
    if (how === 'ko') {
      this.slow = 0.22;
      if (!this.stage.calm) this.post.mix.uniforms.uPunch.value = 1.4;
      this.sound.say('hit_big', 1, this.loser.x);
      this.sound.hush();
      this.arsenal.clear();
      this.tell('ko');
    } else {
      this.tell('time');
      this.sound.say('say_time', 1);
    }
    if (this.winner) {
      this.winner.wins++;
      this.perfect = this.winner.hp >= 99.5;
    }
    this.go('end');
  }

  // Slow motion, the fall, then the winner's roar.
  end(dt) {
    const { winner: w, loser: l } = this;
    if (this.how === 'ko') {
      this.slow = this.t < 0.9 ? 0.22 : Math.min(1, this.slow + dt * 1.6);
      if (l.state === 'ko' && Math.random() < dt * 2) this.stage.fx.dizzy?.(l.x + l.dir * 0.4, 0.95, 0.4);
    }
    const wait = this.how === 'ko' ? 2.5 : 1.2;
    if (this.t < wait) {
      this.frame(dt, this.how === 'ko' ? { near: 7.2, speed: 3 } : {});
      return;
    }
    if (!w) {
      this.frame(dt);
      this.at(0, this.cue, () => {});
      if (this.t > wait + 1.4) this.after();
      return;
    }
    if (!this.cheer && w.state === 'free') {
      this.cheer = true;
      w.lookAt = null;
      w.pup.play(w.moves.win);
      this.later(0.45, () => {
        this.sound.say.voice(w.voice, 'roar', 1, w.x);
        this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.5);
      });
      this.tell('cheer', { who: w.id, over: w.wins >= 2, perfect: this.perfect });
      if (w.wins >= 2)
        this.later(0.9, () =>
          this.sound.say(
            this.perfect
              ? 'say_flawless_victory'
              : this.players === 1
                ? w.id === 0
                  ? 'say_you_win'
                  : 'say_winner'
                : 'say_winner',
            1
          )
        );
    }
    const tall = this.stage.cam.aspect < 1 ? 1.3 : 1;
    // one that rears up needs more sky; once it is down again the camera comes closer
    const { rears } = w.moves.win;
    const high = rears && (!this.cheer || w.pup.t < 1.7);
    const [y, d, speed] = high ? [2.6, 9, 4.5] : rears ? [2.05, 7.9, 2] : [2.0, 6.9, 2.4];
    this.frame(dt, { x: w.x + w.dir * 0.4, y, d: d * tall, yaw: w.dir * 0.3, speed });
    if (this.t > wait + 3.2 && this.cheer) this.after();
  }

  after() {
    this.cheer = false;
    if (this.winner && this.winner.wins >= 2) {
      if (!this.over) {
        this.over = true;
        this.go('rest');
        this.tell('over', { who: this.winner.id, perfect: this.perfect });
      }
      return;
    }
    this.tell('wipe');
    for (const f of this.f) f.pup.stop();
    this.next(false);
  }

  rest(dt) {
    const w = this.winner;
    const tall = Math.max(1, 0.98 / this.stage.cam.aspect);
    this.frame(dt, {
      x: w.x + w.dir * 0.2,
      y: tall > 1.2 ? 0.9 : 1.75,
      d: 7.2 * tall,
      yaw: w.dir * (0.3 + Math.sin(this.t * 0.25) * 0.12),
      speed: 1.5,
    });
  }

  flush() {
    for (const f of this.f) f.pup.flush();
  }

  dispose() {
    this.sound.hush();
    this.arsenal.clear();
    for (const f of this.f) f.dispose();
  }
}
