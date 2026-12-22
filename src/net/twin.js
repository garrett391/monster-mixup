// One fight on two devices. The first device (Lead) runs the real match and decides what lands. The second (Follow)
// runs the same match a blink later from the same button presses, and is told of every blow, so both see one fight.
// A few times a second the second device also gets the exact numbers, in case anything drifted.
import { Cast } from '../fight/powers.js';

const KEYS = ['left', 'right', 'up', 'down', 'upNow', 'arm', 'head', 'tail', 'power'];
const HELD = 0b1111; // the first four are held down, the rest are taps that count once
const ALL = (1 << KEYS.length) - 1;
const pack = (inp) => KEYS.reduce((n, k, i) => (inp[k] ? n | (1 << i) : n), 0);
const unpack = (n) => {
  const o = {};
  KEYS.forEach((k, i) => (o[k] = i < 2 ? (n >> i) & 1 : !!(n & (1 << i))));
  return o;
};

// Everything about a fighter that changes how the fight goes on.
const NUMBERS =
  'state t hp shown meter stun inv stop vx vy combo comboT poison burn cold calm jumps vanishT gone guarding landed dive hitAir bounced blockT goTo buffer held cue wins'.split(
    ' '
  );
const EVERY = 6; // exact numbers every so many ticks
const FAIR = 5; // ticks: the longest the first device waits to be even with the second

const picture = (f) => ({
  n: NUMBERS.map((k) => f[k] ?? null),
  m: f.moveName ?? null,
  p: [f.pup.x, f.pup.y, f.pup.dir, f.pup.t, f.pup.act ? 1 : 0],
});

export class Lead {
  constructor(match, send) {
    this.match = match;
    this.send = send;
    this.far = 0; // what the other device is pressing
    this.own = []; // what this one pressed in the last few ticks
    this.near = 0; // and the part of it that counts now
    this.lag = 2; // how many ticks old the picture is that the other player is answering
    this.n = 0;
    this.out = [];
    this.turn = 0;
    match.umpire = this;
    for (const f of match.f) f.umpire = this;
  }

  // Asked by every blow that might land. The dice go along, so both devices roll the same.
  judge(victim, h, at) {
    const dice = Math.random();
    this.blows.push([this.turn, victim.id, h, at.x, at.y, at.z, dice]);
    return dice;
  }

  during() {}

  after(turn) {
    this.turn = turn + 1;
  }

  hear(m) {
    if (Number.isInteger(m.press)) {
      this.far = (this.far & ~HELD) | (m.press & ALL);
      const lag = this.n - m.at;
      if (lag >= 0) this.lag += (Math.min(lag, 30) - this.lag) * 0.2;
    }
    if (m.skip) this.skip();
  }

  skip() {
    if (this.match.phase !== 'meet') return;
    this.match.skip();
    this.skipped = 1;
  }

  // Let go of everything, for a pause.
  rest() {
    this.far = this.near = 0;
    this.own = [];
  }

  // The first device would always strike first, having no wire to wait for. So its buttons wait just as long.
  even(mine) {
    this.own.push(pack(mine));
    const wait = Math.min(FAIR, Math.round(this.lag));
    this.near &= HELD;
    while (this.own.length > wait) this.near = (this.near & ~HELD) | this.own.shift();
    return this.near;
  }

  step(dt, mine) {
    const a = this.even(mine);
    const b = this.far;
    this.far &= HELD;
    this.turn = 0;
    this.blows = [];
    const { match } = this;
    match.tick(dt, [unpack(a), unpack(b)]);
    const tick = { a, b };
    if (this.skipped) tick.skip = 1;
    this.skipped = 0;
    if (this.blows.length) tick.hits = this.blows;
    if (++this.n % EVERY === 0)
      tick.now = {
        f: match.f.map(picture),
        phase: match.phase,
        round: match.round,
        m: [match.t, match.clock, match.slow],
      };
    this.out.push(tick);
  }

  // Once per frame: everything that just happened, in one envelope.
  flush() {
    if (this.out.length) this.send({ ticks: this.out });
    this.out = [];
  }
}

export class Follow {
  constructor(match, send) {
    this.match = match;
    this.send = send;
    this.line = []; // ticks that have arrived and not been shown yet
    this.at = 0; // how many have been shown
    this.cushion = 3; // how many to keep in hand, so an uneven connection does not show
    this.filling = true;
    this.low = Infinity;
    this.steps = 0;
    this.calm = 0; // seconds without running dry
    this.sent = -1;
    this.fixes = 0; // how often the numbers were not what this device expected
    match.umpire = this;
    for (const f of match.f) f.umpire = this;
  }

  // No blow is decided here.
  judge() {
    return null;
  }

  // The blows of this fighter's turn, exactly where in the turn they fell.
  during(turn) {
    while (this.blows?.length && this.blows[0][0] <= turn) {
      const [, who, h, x, y, z, dice] = this.blows.shift();
      const by = this.match.f[1 - who];
      const at = by.pup.g.position.clone().set(x, y, z);
      const clean = this.match.f[who].take(h, by, at, dice);
      if (by.state === 'attack' && !h.power) by.landed = clean;
    }
  }

  after(turn) {
    this.during(turn);
  }

  hear(m) {
    if (Array.isArray(m.ticks)) this.line.push(...m.ticks);
  }

  skip() {
    if (this.match.phase === 'meet') this.send({ skip: 1 });
  }

  rest() {
    this.sent = -1;
  }

  step(dt, mine) {
    const press = pack(mine);
    if (press !== this.sent) this.send({ press, at: this.at });
    this.sent = press & HELD;
    if (this.filling && this.line.length < this.cushion) return;
    this.filling = false;
    if (!this.line.length) {
      // ran dry: gather a little more in hand from now on
      this.filling = true;
      this.cushion = Math.min(9, this.cushion + 1);
      this.low = Infinity;
      this.steps = 0;
      return;
    }
    this.show(dt);
    // Too much in hand means seeing everything late. Catch up a tick at a time, or quicker after a long gap.
    this.low = Math.min(this.low, this.line.length);
    if (this.line.length > 24) for (let i = 0; i < 2; i++) this.show(dt);
    else if (++this.steps >= 60) {
      if (this.low > 1) this.show(dt);
      else if (this.cushion > 3 && this.calm++ > 8) {
        this.cushion--;
        this.calm = 0;
      }
      this.low = Infinity;
      this.steps = 0;
    }
  }

  show(dt) {
    const q = this.line.shift();
    if (!q) return;
    const { match } = this;
    this.at++;
    if (q.skip) match.skip();
    this.blows = q.hits ?? [];
    match.tick(dt, [unpack(q.a), unpack(q.b)]);
    if (q.now) this.settle(q.now);
  }

  flush() {}

  // Take over the exact numbers.
  settle(now) {
    const { match } = this;
    if (now.round !== match.round) return;
    if (now.phase === match.phase) [match.t, match.clock, match.slow] = now.m;
    now.f.forEach((s, i) => this.fix(match.f[i], s));
  }

  fix(f, s) {
    const was = f.state;
    const [x, y, dir, t, act] = s.p;
    const state = s.n[0];
    const lost = state !== was || (state === 'attack' && f.moveName !== s.m);
    if (lost) {
      this.fixes++;
      this.pose(f, state, s.m, was);
    }
    NUMBERS.forEach((k, i) => (f[k] = s.n[i] ?? undefined));
    f.pup.x = x;
    f.pup.y = y;
    if (dir !== f.dir) f.pup.face(dir);
    if (act && f.pup.act) f.pup.t = t;
  }

  // Hardly ever needed: put the body in the pose that goes with the state it should be in.
  pose(f, state, name, was) {
    if (was === 'frozen') f.A.shatter(f);
    if (was === 'attack') f.dropCast();
    f.move = null;
    if (state === 'attack') {
      f.moveName = name;
      f.move = f.moves[name];
      f.done = new Set();
      f.pup.play(f.move, { rate: f.rate });
      if (name === 'power') f.cast = new Cast(f, f.foe, f.A, f.say);
    } else {
      if (state === 'frozen') f.A.freeze(f);
      const m = f.moves[state === 'ko' ? 'down' : state];
      if (m) f.pup.play(m);
      else f.pup.stop();
    }
    for (const l of f.pup.legs) l.slide = state === 'hurt' ? 1 : 0;
  }
}
