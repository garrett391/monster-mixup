// Keyboard, gamepads and touch all end up as the same few buttons for player one and player two.
const ONE = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyF: 'arm',
  KeyG: 'head',
  KeyH: 'tail',
  KeyT: 'power',
  Space: 'arm',
};
const TWO = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyJ: 'arm',
  KeyK: 'head',
  KeyL: 'tail',
  KeyI: 'power',
  Numpad1: 'arm',
  Numpad2: 'head',
  Numpad3: 'tail',
  Numpad0: 'power',
};
const PAD = {
  0: 'arm',
  1: 'tail',
  2: 'head',
  3: 'power',
  4: 'down',
  5: 'down',
  6: 'down',
  7: 'power',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};

export class Input {
  constructor() {
    this.players = 1;
    this.hold = [new Map(), new Map()]; // button -> how many things are holding it
    this.edge = [new Set(), new Set()];
    this.pads = [{}, {}];
    this.any = null; // called with a button name on any press
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.clear());
  }

  who(p) {
    return this.players === 2 ? p : 0;
  }

  key(e, down) {
    if (e.target?.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = ONE[e.code];
    const b = TWO[e.code];
    const k = a ?? b;
    if (!k) {
      if (down && (e.code === 'Enter' || e.code === 'Escape')) this.any?.(e.code);
      return;
    }
    if (this.on) e.preventDefault();
    if (e.repeat) return;
    if (down) this.press(this.who(a ? 0 : 1), k);
    else this.release(this.who(a ? 0 : 1), k);
  }

  press(p, k) {
    const h = this.hold[p];
    h.set(k, (h.get(k) ?? 0) + 1);
    this.edge[p].add(k);
    this.any?.(k);
  }

  release(p, k) {
    const h = this.hold[p];
    h.set(k, Math.max(0, (h.get(k) ?? 0) - 1));
  }

  clear() {
    for (const h of this.hold) h.clear();
    for (const e of this.edge) e.clear();
    this.pads = [{}, {}];
  }

  poll() {
    const list = navigator.getGamepads?.() ?? [];
    let n = 0;
    for (const g of list) {
      if (!g?.connected || n > 1) continue;
      const was = this.pads[n];
      const now = {};
      for (const [i, k] of Object.entries(PAD)) if (g.buttons[i]?.pressed) now[k] = true;
      const [x, y] = g.axes;
      if (x < -0.4) now.left = true;
      if (x > 0.4) now.right = true;
      if (y < -0.55) now.up = true;
      if (y > 0.55) now.down = true;
      const p = this.who(n);
      for (const k of Object.keys(now)) if (!was[k]) this.press(p, k);
      for (const k of Object.keys(was)) if (!now[k]) this.release(p, k);
      this.pads[n] = now;
      n++;
    }
  }

  // What player p is doing this instant. Taps are handed over once.
  read(p) {
    const h = (k) => (this.hold[p].get(k) ?? 0) > 0;
    const e = this.edge[p];
    const out = {
      left: h('left') ? 1 : 0,
      right: h('right') ? 1 : 0,
      up: h('up'),
      upNow: e.has('up'),
      down: h('down'),
      arm: e.has('arm'),
      head: e.has('head'),
      tail: e.has('tail'),
      power: e.has('power'),
    };
    e.clear();
    return out;
  }
}
