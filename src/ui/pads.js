// Thumb controls: one big arrow pad and four picture buttons showing the parts you picked.
import { el, pic, ICON } from './dom.js';
import { POWER_COLOR } from '../fight/catalog.js';

export class Pads {
  constructor(root, input) {
    this.root = root;
    this.input = input;
  }

  // first: whose buttons these are. On two devices the second player's own screen starts with monster 1.
  set(recipes, players, first = 0) {
    this.root.replaceChildren();
    this.root.dataset.players = players;
    this.first = first;
    this.lights = [];
    for (let p = 0; p < players; p++) this.root.append(this.pad(p, recipes[p + first]));
  }

  pad(p, r) {
    const { input } = this;
    const stick = el(
      'div',
      { class: 'stick', 'aria-label': 'Move' },
      ...['up', 'down', 'left', 'right'].map((k) => el('i', { class: k, html: k === 'down' ? ICON.tough : ICON.up })),
      el('u')
    );
    const held = new Set();
    const lean = (want) => {
      for (const k of held)
        if (!want.has(k)) {
          held.delete(k);
          input.release(p, k);
          stick.classList.remove(k);
        }
      for (const k of want)
        if (!held.has(k)) {
          held.add(k);
          input.press(p, k);
          stick.classList.add(k);
        }
    };
    let id = null;
    const move = (e) => {
      const b = stick.getBoundingClientRect();
      const x = (e.clientX - b.left - b.width / 2) / (b.width / 2);
      const y = (e.clientY - b.top - b.height / 2) / (b.height / 2);
      const want = new Set();
      if (Math.abs(x) > 0.24 && Math.abs(x) > Math.abs(y) * 0.5) want.add(x < 0 ? 'left' : 'right');
      if (y < -0.36 && -y > Math.abs(x) * 0.6) want.add('up');
      if (y > 0.36 && y > Math.abs(x) * 0.9) {
        want.add('down');
        want.delete('left');
        want.delete('right');
      }
      lean(want);
      stick.lastChild.style.transform = `translate(${Math.max(-1, Math.min(1, x)) * 34}%, ${Math.max(-1, Math.min(1, y)) * 34}%)`;
    };
    stick.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      stick.setPointerCapture(id);
      move(e);
    });
    stick.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      lean(new Set());
      stick.lastChild.style.transform = '';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);

    const btn = (k, picture, label) => {
      const b = el('button', { class: `hit ${k}`, 'aria-label': label, tabindex: -1 }, picture, k === 'power' ? el('s') : null);
      const up = () => {
        if (!b.classList.contains('down')) return;
        b.classList.remove('down');
        input.release(p, k);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        b.classList.add('down');
        input.press(p, k);
      });
      for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    };
    const power = btn('power', pic('power', r.power), 'Power');
    this.lights[p] = power;
    const box = el(
      'div',
      { class: `pad p${p}`, style: `--power:${POWER_COLOR[r.power]}` },
      stick,
      el(
        'div',
        { class: 'hits4' },
        btn('head', pic('head', r.head), 'Head'),
        power,
        btn('arm', pic('arms', r.arms), 'Arms'),
        btn('tail', pic('tail', r.tail), 'Tail')
      )
    );
    return box;
  }

  update(match) {
    this.lights?.forEach((b, i) => {
      const m = match.f[i + this.first].meter;
      const q = m >= 100 ? 101 : Math.floor(m);
      if (b.q === q) return;
      b.q = q;
      b.style.setProperty('--fill', `${q}%`);
      b.classList.toggle('full', m >= 100);
    });
  }
}
