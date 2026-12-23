// The monster on show while you build it. It is a real fighter with nobody to hit, so tapping a part makes it
// show that part off: tap the tail and it swings its tail.
import { Fighter } from '../fight/fighter.js';

const NOTHING = { left: 0, right: 0, up: false, upNow: false, down: false, arm: false, head: false, tail: false, power: false };

export class Showroom {
  constructor({ stage, arsenal, maker, sound }) {
    Object.assign(this, { stage, arsenal, maker, sound });
    this.ghost = {
      x: 3.6,
      r: 1,
      top: 2.7,
      state: 'free',
      gone: false,
      guarding: false,
      weight: 1,
      hp: 100,
      easy: 1,
      pup: { y: 0 },
      take: () => false,
      freeze() {},
    };
    this.f = null;
    this.want = null;
    this.busy = false;
    this.script = [];
    this.idle = 3;
    this.pop = 1;
    this.age = 0;
    this.shift = 0;
    this.turned = 0;
  }

  // Show this recipe. what: which part just changed, so it can be shown off.
  show(recipe, what) {
    this.want = { recipe: { ...recipe, stars: { ...recipe.stars } }, what };
    if (!this.busy) this.pump();
  }

  // Waits until this monster stands there and its cloud of dust is gone. False when something else came in between.
  async ready(recipe) {
    while (!this.closed && (this.busy || this.want || this.age < 0.9)) await new Promise((ok) => setTimeout(ok, 50));
    return !this.closed && this.key === this.maker.key(recipe);
  }

  async pump() {
    this.busy = true;
    try {
      while (this.want) {
        const { recipe, what } = this.want;
        this.want = null;
        const key = this.maker.key(recipe);
        if (this.f && this.key === key) {
          this.dress(recipe);
          this.demo(what);
          continue;
        }
        // a quick sketch first if the finished one is not ready, then the real thing slips into its place
        const ready = this.maker.has(recipe);
        const fine = this.maker.get(recipe);
        const data = ready ? await fine : await this.maker.sketch(recipe);
        if (this.closed) break;
        if (this.want && this.maker.key(this.want.recipe) !== key) continue; // already changed their mind
        this.swap(data, recipe, key, what === 'quiet');
        this.demo(what);
        if (!ready) fine.then((d) => this.key === key && this.f?.mesh.refine(d)).catch((e) => console.error(e));
      }
    } catch (e) {
      console.error(e);
    }
    this.busy = false;
  }

  // quiet: a different monster because of a different screen, not because somebody just changed a part
  swap(data, recipe, key, quiet) {
    const had = !!this.f;
    this.drop();
    this.key = key;
    this.f = new Fighter({ ...data, recipe }, recipe, this.stage, this.arsenal, this.sound.say, 0);
    this.f.live = true;
    this.f.meter = 100;
    this.full = data.scale;
    this.pop = had ? 0 : 1;
    this.age = 0;
    if (had) {
      const fx = this.stage.fx;
      for (const y of [0.4, 1.3, 2.2]) fx.puff(0, y, 0.7, 5, 0.55, '#efe2ff', 0.65);
      fx.ring(0, 1.4, 0.9, 3.4, '#ffe9a8', 0.3);
      if (!quiet) this.sound.play('build', 0.9);
    }
    this.onshow?.();
  }

  dress(recipe) {
    this.f.repaint(recipe);
    this.stage.fx.ring(0, 1.4, 0.9, 3.4, '#ffe9a8', 0.3);
  }

  // A little script of button presses.
  demo(what) {
    const f = this.f;
    if (!f) return;
    this.idle = 5 + Math.random() * 3;
    this.script = [];
    f.meter = 100;
    if (what === 'quiet') return;
    this.face();
    const tap = (t, k) => this.script.push({ t, k });
    if (what === 'arms') {
      tap(0.35, 'arm');
      tap(0.75, 'arm');
      tap(1.2, 'arm');
    } else if (what === 'head' || what === 'heads') tap(0.35, 'head');
    else if (what === 'tail') tap(0.35, 'tail');
    else if (what === 'power') tap(0.25, 'power');
    else if (what === 'back' && f.wings) {
      tap(0.35, 'up');
      tap(0.85, 'up');
      tap(1.25, 'up');
    } else if (what === 'secret') this.script.push({ t: 0.3, secret: f.recipe.secret });
    else this.script.push({ t: 0.35, roar: true });
    this.t = 0;
  }

  roar() {
    const f = this.f;
    if (f?.state !== 'free') return;
    f.pup.play(f.moves.roar);
    this.script.push({ t: this.t + 0.4, voice: true });
  }

  secret(k) {
    const { f } = this;
    const { fx } = this.stage;
    if (k === 'vanish') {
      this.sound.play('vanish', 0.9);
      fx.puff(0, 1.2, 0.5, 9, 0.6, '#b9a8d8', 0.8);
      f.ghosted = 0.7;
    } else if (k === 'rage') {
      f.angry = 1.8;
      this.roar();
    } else if (k === 'regrow') {
      this.sound.play('go', 0.7);
      for (let i = 0; i < 26; i++)
        fx.glow.add({
          x: (Math.random() - 0.5) * 1.8,
          y: 0.3 + Math.random() * 1.6,
          z: 0.7,
          vx: 0,
          vy: 1.3 + Math.random(),
          vz: 0,
          life: 0.7 + Math.random() * 0.6,
          s0: 0.14,
          s1: 0.26,
          r: 0,
          c: [0.5, 1.5, 0.5],
          a: 0.9,
          tile: 0,
          fade: 0.3,
        });
    } else {
      this.sound.play('prick', 1);
      fx.sparks(0.5, 1.8, 0.8, 16, '#ffe27a', 4.5);
      fx.flash(0.5, 1.8, 0.9, 1.1, '#ffe27a');
      f.flash = 0.6;
    }
  }

  // Turn back to face right before showing off.
  face() {
    const p = this.f.pup;
    const goal = p.faceYaw(1);
    const turns = Math.round((p.yaw - goal) / (Math.PI * 2));
    if (turns) p.spinBy(-turns * Math.PI * 2);
    p.yawTo = goal;
    this.turned = 0;
  }

  spin(a) {
    if (!this.f || this.f.state !== 'free') return;
    this.f.pup.spinBy(a);
    this.idle = 6;
  }

  tick(dt) {
    const { f, ghost } = this;
    if (!f) {
      this.stage.update(dt);
      return;
    }
    this.t = (this.t ?? 0) + dt;
    this.age += dt;
    const inp = { ...NOTHING };
    for (const s of this.script)
      if (!s.done && this.t >= s.t) {
        s.done = true;
        if (s.k === 'up') {
          inp.up = inp.upNow = true;
        } else if (s.k) inp[s.k] = true;
        if (s.roar) this.roar();
        if (s.voice) {
          this.sound.say.voice(f.voice, 'roar', 0.9, 0);
          this.stage.fx.shake = Math.max(this.stage.fx.shake, 0.3);
        }
        if (s.secret) this.secret(s.secret);
      }
    ghost.x = 3.6;
    f.hp = f.shown = 100;
    f.poison = 0;
    if (f.state === 'free' && Math.abs(f.x) > 0.12 && !f.pup.act) inp[f.x > 0 ? 'left' : 'right'] = 1; // stroll back to the middle
    this.idle -= dt;
    if (this.idle < 0) {
      this.idle = 6 + Math.random() * 4;
      if (f.state === 'free' && !f.pup.act) this.roar();
    }
    if (this.pop < 1) {
      this.pop = Math.min(1, this.pop + dt * 3.2);
      const u = this.pop - 1;
      f.pup.scale = this.full * (1 + 2.7 * u * u * u + 1.7 * u * u); // springs up a little past full size
    }
    const g = this.stage.city;
    void g;
    f.tick(dt, inp, ghost);
    f.meter = 100;
    if (f.ghosted > 0) {
      f.ghosted -= dt;
      f.mesh.dials.uGone.value = Math.min(1, f.ghosted * 4);
    }
    if (f.angry > 0) {
      f.angry -= dt;
      f.mesh.dials.uRage.value = 0.7;
    }
    this.arsenal.update(dt);
    this.stage.update(dt);
  }

  // Fit the whole animal, tail to snout, under the name at the top.
  // o.left: how far to push the monster to the right, as a share of the picture; o.y: height of the eye line;
  // o.all: on a screen too narrow for it, take a wider lens as well.
  frame(dt, o = {}) {
    const { stage, f } = this;
    const asp = stage.cam.aspect;
    const x = f ? f.x * 0.5 : 0;
    const big = f && (f.wings || f.voice.n > 2 || f.recipe.body === 'beast') ? 1.06 : 1;
    const act = f && (f.cast || f.state === 'air');
    const far = Math.max(o.near ?? 7.7, 5.1 / (0.5735 * asp)) * big;
    const d = Math.min(16, far * (act ? 1.1 : 1));
    this.lens(o.all ? Math.min(1, 16 / far) : 1);
    const shove = (o.left ?? 0) * 0.5735 * d * asp;
    stage.track({ x, y: 0 }, { x, y: 0 }, dt, { x: x - 0.42 + (f?.cast ? 0.8 : 0) - shove, y: o.y ?? 1.86, d, yaw: 0, speed: 3 });
  }

  // For a photograph with all of the monster in the middle square, whatever the screen shows: move over, take a wider lens.
  whole(yes) {
    const { cam, view } = this.stage;
    if (yes) this.was = [view.x, cam.zoom];
    view.x = yes ? (this.f?.x ?? 0) - 0.35 : this.was[0];
    this.lens(yes ? (0.5735 * view.d * Math.min(1, cam.aspect)) / 5.8 : this.was[1]);
    this.stage.aim();
  }

  lens(zoom) {
    const { cam } = this.stage;
    if (cam.zoom === zoom) return;
    cam.zoom = zoom;
    cam.updateProjectionMatrix();
  }

  flush() {
    this.f?.pup.flush();
  }

  drop() {
    if (!this.f) return;
    this.sound.hush();
    this.arsenal.clear();
    this.f.dispose();
    this.f = null;
    this.key = null;
  }

  close() {
    this.closed = true;
    this.drop();
  }

  open() {
    this.closed = false;
  }
}
