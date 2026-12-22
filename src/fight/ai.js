// The computer player. It presses the same buttons a person does, only slower or faster to react.
const LEVELS = {
  easy: { react: 0.42, rest: [0.8, 1.7], block: 0.08, combo: 0.3, jump: 0.05, power: 2.0, idle: 0.3, deal: 0.62, foe: 1.22 },
  medium: { react: 0.3, rest: [0.45, 1.15], block: 0.26, combo: 0.55, jump: 0.12, power: 0.9, idle: 0.14, deal: 0.82, foe: 1.1 },
  hard: { react: 0.14, rest: [0.1, 0.4], block: 0.62, combo: 0.92, jump: 0.16, power: 0.2, idle: 0, deal: 1.12, foe: 1 },
};
const between = ([a, b]) => a + Math.random() * (b - a);
const NEAR = { fire: 2.6, ice: 2.5, quake: 4.6, venom: 7, beam: 9, lightning: 6 };

export class Brain {
  constructor(level = 'medium') {
    this.set(level);
  }

  set(level) {
    this.level = level;
    this.L = LEVELS[level] ?? LEVELS.medium;
    this.reset();
  }

  reset() {
    this.wait = 0.5 + Math.random() * 0.5;
    this.walk = 0;
    this.walkT = 0;
    this.shield = 0;
    this.chain = [];
    this.seen = null;
    this.full = 0;
    this.up = false;
  }

  think(dt, me, foe) {
    const L = this.L;
    const inp = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };
    const gap = Math.abs(foe.x - me.x) - me.r - foe.r;
    const to = Math.sign(foe.x - me.x) || 1;
    const go = (d) => {
      if (d > 0) inp.right = 1;
      if (d < 0) inp.left = 1;
    };
    this.wait -= dt;
    this.walkT -= dt;
    this.shield -= dt;
    this.full = me.meter >= 100 ? this.full + dt : 0;

    // see a blow coming, and maybe get the guard up in time
    const danger =
      foe.state === 'attack' && (foe.moveName === 'power' ? foe.pup.t > 0.35 && gap < NEAR[foe.recipe.power] + 1 : gap < 1.5);
    if (danger && this.seen !== foe.move && foe.pup.t > L.react * 0.8) {
      this.seen = foe.move;
      if (Math.random() < L.block) this.shield = foe.moveName === 'power' ? 1.2 : 0.45;
      else if (foe.moveName === 'power' && Math.random() < L.jump * 3) this.leap(inp);
    }
    if (foe.state !== 'attack') this.seen = null;
    if (this.shield > 0 && (me.state === 'free' || me.state === 'guard')) {
      inp.down = true;
      return inp;
    }

    // keep a good run going
    if (me.state === 'attack') {
      if (this.chain.length && me.landed) inp[this.chain.shift()] = true;
      return inp;
    }
    if (me.state === 'air') {
      go(to);
      if (gap < 0.5 && me.vy < 0) inp.arm = true;
      return inp;
    }
    if (me.state !== 'free') return inp;

    if (this.full > L.power && gap < NEAR[me.recipe.power] && foe.state !== 'down' && foe.pup.y < 1.2) {
      inp.power = true;
      return inp;
    }
    if (this.wait <= 0 && gap < 1.05 && !['down', 'rise'].includes(foe.state)) {
      this.wait = between(L.rest);
      const pick = Math.random();
      if (pick < 0.55) {
        inp.arm = true;
        this.chain = [];
        if (Math.random() < L.combo) this.chain.push('arm');
        if (this.chain.length && Math.random() < L.combo)
          this.chain.push(Math.random() < 0.5 ? 'arm' : Math.random() < 0.5 ? 'head' : 'tail');
      } else inp[pick < 0.8 ? 'head' : 'tail'] = true;
      return inp;
    }

    // footwork: close in, circle back, now and then stand and glare
    if (this.walkT <= 0) {
      this.walkT = 0.3 + Math.random() * 0.6;
      const r = Math.random();
      if (gap > 1.2) this.walk = r < L.idle ? 0 : 1;
      else if (gap < 0.15) this.walk = r < 0.5 ? -1 : 0;
      else this.walk = this.wait > 0.35 ? (r < 0.45 ? -1 : r < 0.75 ? 0 : 1) : 1;
      if (gap > 1.4 && gap < 4 && Math.random() < L.jump) this.leap(inp);
    }
    if (this.wait <= 0 && gap > 0.9) this.walk = 1;
    if (this.walk) go(to * this.walk);
    return inp;
  }

  leap(inp) {
    inp.up = true;
    inp.upNow = true;
  }
}
export { LEVELS };
