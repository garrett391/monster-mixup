// Health, clock, power and the big words.
import { el, pic, ICON, fit } from './dom.js';
import { PARTS, POWER_COLOR } from '../fight/catalog.js';

export class Hud {
  constructor(root, o) {
    this.root = root;
    this.o = o;
    const side = (i) => {
      const s = {
        hp: el('i', { class: 'hp' }),
        lag: el('i', { class: 'lag' }),
        me: el('i', { class: 'juice' }),
        name: el('span', { class: 'nm' }),
        pips: el('span', { class: 'pips' }, el('i', { html: ICON.star }), el('i', { html: ICON.star })),
        hits: el('div', { class: 'hits' }),
        meter: null,
      };
      s.meter = el('div', { class: 'meter' }, s.me, el('em', { text: 'POWER!' }));
      s.box = el(
        'div',
        { class: `side s${i}` },
        el('div', { class: 'life' }, s.lag, s.hp),
        el('div', { class: 'row' }, s.name, s.pips),
        s.meter,
        s.hits
      );
      return s;
    };
    this.s = [side(0), side(1)];
    this.clock = el('div', { class: 'clock', text: '60' });
    this.words = el('div', { class: 'words', 'aria-live': 'polite' });
    this.plate = el('div', { class: 'plateau' });
    this.keys = el('div', { class: 'keys' });
    this.pause = el('button', { class: 'round pause', 'aria-label': 'Pause', html: ICON.pause, onclick: () => o.onpause() });
    root.append(
      el('div', { class: 'bars' }, this.s[0].box, el('div', { class: 'mid' }, this.clock, this.pause), this.s[1].box),
      this.words,
      this.plate,
      this.keys
    );
  }

  start(match, names, o) {
    this.m = match;
    match.f.forEach((f, i) => {
      const s = this.s[i];
      s.name.textContent = names[i];
      s.box.style.setProperty('--power', POWER_COLOR[f.recipe.power]);
      s.pips.dataset.n = 0;
      s.last = {};
      s.hits.textContent = '';
      if (i === o.me) s.name.prepend(el('em', { text: 'YOU' }));
      fit(s.name, 17, 9);
    });
    this.names = names;
    this.keys.replaceChildren();
    if (!o.touch) {
      const key = (k, t) => el('span', {}, el('kbd', { text: k }), t);
      const set = (a) =>
        el(
          'div',
          {},
          key(a[0], 'move'),
          key(a[1], 'jump'),
          key(a[2], 'shield'),
          key(a[3], 'arms'),
          key(a[4], 'head'),
          key(a[5], 'tail'),
          key(a[6], 'POWER')
        );
      this.keys.append(set(['A D', 'W', 'S', 'F', 'G', 'H', 'T']), set(['← →', '↑', '↓', 'J', 'K', 'L', 'I']));
      this.keys.dataset.players = o.players;
    }
  }

  say(text, kind = '', ms = 1100) {
    const w = el('b', { class: kind, text });
    this.words.replaceChildren(w);
    clearTimeout(this.w);
    this.w = setTimeout(() => w.classList.add('bye'), ms);
  }

  meet(i) {
    this.plate.className = `plateau in s${i}`;
    this.plate.replaceChildren(el('b', { text: this.names[i] }));
    fit(this.plate.firstChild, Math.min(64, innerWidth / 9), 18);
    clearTimeout(this.p);
    this.p = setTimeout(() => (this.plate.className = 'plateau'), 1950);
  }

  hits(i, n) {
    const h = this.s[i].hits;
    h.replaceChildren(el('b', { text: n }), ' HITS!');
    h.classList.remove('pop');
    void h.offsetWidth;
    h.classList.add('pop');
  }

  power(f) {
    this.say(PARTS.power[f.recipe.power].name.toUpperCase(), 'pow', 700);
    this.words.firstChild.style.color = POWER_COLOR[f.recipe.power];
  }

  update() {
    const m = this.m;
    if (!m) return;
    m.f.forEach((f, i) => {
      const s = this.s[i];
      const L = s.last;
      const set = (k, e, v) => {
        const q = Math.round(v * 400) / 400;
        if (L[k] === q) return;
        L[k] = q;
        e.style.transform = `scaleX(${q})`;
      };
      set('hp', s.hp, f.hp / 100);
      set('lag', s.lag, f.shown / 100);
      set('me', s.me, f.meter / 100);
      const full = f.meter >= 100;
      if (L.full !== full) {
        L.full = full;
        s.meter.classList.toggle('full', full);
        if (full && m.phase === 'fight') this.o.onfull?.(i);
      }
      const low = f.hp < 30;
      if (L.low !== low) {
        L.low = low;
        s.box.classList.toggle('low', low);
      }
      if (L.wins !== f.wins) {
        L.wins = f.wins;
        s.pips.dataset.n = f.wins;
      }
    });
    const c = Math.ceil(m.clock);
    if (this.c !== c) {
      this.c = c;
      this.clock.textContent = c;
      this.clock.classList.toggle('hurry', c <= 10);
    }
  }
}
