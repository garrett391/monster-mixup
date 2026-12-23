// The monster builder. Every tab wears a picture of the part you picked, so the row of tabs is the monster.
import { PARTS, ORDER, TABS, PRESETS, stats, title, randomMonster, tidy } from '../fight/catalog.js';
import { save } from '../core/save.js';
import { pack, linkTo, canSend, send, canPaste, paste } from '../net/gift.js';
import { el, pic, ICON, fit } from './dom.js';

const STATS = [
  ['s', 'strong', 'STRONG'],
  ['f', 'fast', 'FAST'],
  ['t', 'tough', 'TOUGH'],
  ['p', 'power', 'POWER'],
];
const LEVELS = [
  ['easy', 'EASY'],
  ['medium', 'MEDIUM'],
  ['hard', 'HARD'],
];
const PLACES = ['sunset', 'night', 'day'];

export class Builder {
  // o: room (showroom), sound, onback, onready, onarena, onfull, onnothing
  constructor(root, o) {
    Object.assign(this, o);
    this.root = root;
    this.tab = 'mons';
    this.nameBox = el('input', {
      class: 'name',
      maxlength: 22,
      spellcheck: 'false',
      autocomplete: 'off',
      'aria-label': 'Monster name',
      enterkeyhint: 'done',
    });
    this.nameBox.addEventListener('input', () => {
      this.r.called = this.nameBox.value.trim() || undefined;
      this.fitName();
    });
    this.nameBox.addEventListener('keydown', (e) => e.key === 'Enter' && this.nameBox.blur());
    this.nameBox.addEventListener('blur', () => {
      if (!this.nameBox.value.trim()) this.nameBox.value = title(this.r);
      this.fitName();
    });
    this.who = el('div', { class: 'who' });
    this.bars = el('div', { class: 'stats' });
    this.fill = {};
    for (const [k, icon, label] of STATS) {
      this.fill[k] = el('i');
      this.bars.append(el('div', { class: `stat ${icon}`, 'aria-label': label }, pic('', icon), el('b', {}, this.fill[k])));
    }
    this.keepBtn = this.round('heart', 'Keep this monster', () => this.keep());
    this.top = el(
      'header',
      {},
      this.round('back', 'Back', () => (this.sound.back(), this.onback())),
      el('div', { class: 'plate' }, this.who, this.nameBox),
      this.keepBtn
    );
    this.dice = el(
      'button',
      { class: 'dice', 'aria-label': 'Surprise me', onclick: () => this.surprise() },
      pic('', 'dice'),
      el('em', { text: 'SURPRISE!' })
    );
    this.tabs = el('nav', { class: 'tabs' });
    this.grid = el('div', { class: 'grid' });
    this.extra = el('div', { class: 'extra' });
    this.go = el('button', { class: 'go', onclick: () => (this.sound.play('go'), this.onready(this.r)) });
    root.append(
      this.top,
      el('div', { class: 'show' }, this.bars, this.dice),
      el('section', { class: 'work' }, this.tabs, this.grid, el('footer', {}, this.extra, this.go))
    );
    // spin the monster with a finger
    const show = root.querySelector('.show');
    let last = null;
    show.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      last = e.clientX;
      show.setPointerCapture(e.pointerId);
    });
    show.addEventListener('pointermove', (e) => {
      if (last === null) return;
      this.room.spin((e.clientX - last) * 0.011);
      last = e.clientX;
    });
    for (const k of ['pointerup', 'pointercancel']) show.addEventListener(k, () => (last = null));
  }

  round(icon, label, fn) {
    return el('button', { class: `round ${icon}`, 'aria-label': label, html: ICON[icon], onclick: fn });
  }

  // side 0: player one, 1: player two or the computer
  open(recipe, o) {
    this.o = o;
    this.r = { ...tidy(recipe), called: recipe.called };
    this.root.dataset.side = o.side;
    this.who.textContent = o.label;
    this.go.textContent = o.go;
    this.extra.replaceChildren();
    this.extra.hidden = !o.fight;
    if (o.fight) this.choices(o);
    if (this.tab === 'stars') this.tab = 'mons';
    this.drawTabs();
    this.drawGrid();
    this.refresh();
    this.room.show(this.r, o.first ? 'quiet' : 'mons');
  }

  choices(o) {
    const row = (list, now, fn, cls) => {
      const box = el('div', { class: `chips ${cls}` });
      for (const [k, label, icon] of list)
        box.append(
          el(
            'button',
            {
              class: 'chip',
              'aria-pressed': String(k === now),
              'aria-label': label,
              'data-k': k,
              onclick: () => (
                this.sound.play('click'),
                box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))),
                fn(k)
              ),
            },
            icon ? pic('', icon) : label
          )
        );
      return box;
    };
    if (o.computer) this.extra.append(row(LEVELS, save.get('level'), (k) => save.set('level', k), 'levels'));
    this.extra.append(
      row(
        PLACES.map((k) => [k, k, k]),
        save.get('arena'),
        (k) => (save.set('arena', k), this.onarena(k)),
        'places'
      )
    );
  }

  drawTabs() {
    this.tabs.replaceChildren();
    const add = (k, label, picture) => {
      const b = el(
        'button',
        { class: 'tab', 'aria-pressed': String(this.tab === k), 'data-k': k, onclick: () => this.pickTab(k) },
        picture,
        el('span', { text: label })
      );
      this.tabs.append(b);
    };
    add('mons', 'Monsters', pic('preset', '0'));
    for (const k of ORDER) add(k, TABS[k], pic(k, String(this.r[k])));
    add('stars', 'Stars', pic('', 'star'));
  }

  pickTab(k) {
    this.sound.play('click');
    this.tab = k;
    for (const b of this.tabs.children) b.setAttribute('aria-pressed', String(b.dataset.k === k));
    this.tabs.querySelector(`[data-k="${k}"]`).scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    this.drawGrid();
    this.grid.scrollTop = 0;
  }

  cell(picture, label, on, fn, ...more) {
    return el(
      'div',
      { class: 'cell' },
      el('button', { class: 'card', 'aria-pressed': String(on), onclick: fn }, picture, el('span', { text: label })),
      ...more
    );
  }

  // Only this one is picked.
  light(card) {
    for (const b of this.grid.querySelectorAll('.card')) b.setAttribute('aria-pressed', String(b === card));
  }

  drawGrid() {
    const { grid, tab, r } = this;
    grid.replaceChildren();
    grid.dataset.tab = tab;
    if (tab === 'mons') {
      const cards = new Map(); // the first one with these parts and this name is the one that lights up
      const add = (m, art, ...more) => {
        const c = this.cell(art, m.called || title(m), false, (e) => (this.light(e.currentTarget), this.take(m)), ...more);
        grid.append(c);
        if (!cards.has(pack(m))) cards.set(pack(m), c.firstChild);
      };
      for (const m of save.mine()) {
        const photo = () => el('span', { class: 'pic mine', style: `background-image:url(${m.pic});background-size:cover` });
        add(m, m.pic ? photo() : pic('head', m.head), ...this.corners(m));
      }
      if (canPaste())
        grid.append(
          el(
            'div',
            { class: 'cell' },
            el('button', { class: 'slot', onclick: () => this.bring() }, pic('', 'paste'), el('span', { text: 'Paste a link' }))
          )
        );
      PRESETS.forEach((p, i) => add(p, pic('preset', String(i))));
      this.light(cards.get(pack(r)));
      return;
    }
    if (tab === 'stars') {
      const left = 3 - Object.values(r.stars).reduce((a, b) => a + b, 0);
      grid.append(
        el(
          'p',
          { class: 'left' },
          Array.from({ length: 3 }, (_, i) => el('i', { class: i < left ? 'on' : '', html: ICON.star })),
          el('span', { text: left ? 'Stars to give' : 'All given!' })
        )
      );
      for (const [k, icon, label] of STATS) {
        const n = r.stars[k];
        const step = (d) => () => {
          r.stars[k] += d;
          this.sound.play(d > 0 ? 'pick' : 'click');
          this.refresh();
          this.drawGrid();
          this.room.show(this.r, d > 0 ? { s: 'arms', f: 'back', t: 'secret', p: 'power' }[k] : 'quiet');
        };
        grid.append(
          el(
            'div',
            { class: `give ${icon}` },
            pic('', icon),
            el('span', { text: label }),
            el('button', { class: 'round less', 'aria-label': `Less ${label}`, disabled: n <= 0, text: '−', onclick: step(-1) }),
            el('b', { html: ICON.star.repeat(n) }),
            el('button', { class: 'round more', 'aria-label': `More ${label}`, disabled: left <= 0, text: '+', onclick: step(1) })
          )
        );
      }
      return;
    }
    for (const [k, p] of Object.entries(PARTS[tab]))
      grid.append(this.cell(pic(tab, k), p.name, String(r[tab]) === k, () => this.choose(tab, k)));
  }

  // Send it or forget it. Only the favorite that is picked shows these, so the shelf stays tidy.
  corners(m) {
    const name = m.called || title(m);
    const share = async (e) => {
      const label = e.currentTarget.parentNode.querySelector('.card span:last-child');
      this.sound.play('click');
      if (!(await send(`Can your monster beat ${name}?`, linkTo(pack(m))))) return;
      label.textContent = 'LINK COPIED!';
      setTimeout(() => (label.textContent = name), 1800);
    };
    const forget = () => (this.sound.back(), save.drop(m.id), this.drawGrid());
    return [
      canSend() &&
        el('button', { class: 'corner send', 'aria-label': `Send ${name} to a friend`, html: ICON.send, onclick: share }),
      el('button', { class: 'corner bin', 'aria-label': 'Forget this monster', html: ICON.trash, onclick: forget }),
    ];
  }

  // Somebody sent a link and it was copied: that monster goes on the shelf and on show.
  async bring() {
    this.sound.play('click');
    const m = await paste();
    if (m === undefined) return;
    if (!m) return this.onnothing();
    this.take(m);
    const kept = save.keep(m);
    this.shelf();
    if (!kept) return this.onfull();
    // its photo follows once it is there, unless they have moved on or thrown it out by then
    if (!(await this.room.ready(m)) || pack(this.r) !== pack(m) || !save.find(m)) return;
    save.keep(m, this.portrait?.());
    this.shelf();
  }

  // Show the favorites again, from the top: that is where a new one is.
  shelf() {
    if (this.tab !== 'mons') return;
    this.drawGrid();
    this.grid.scrollTop = 0;
  }

  choose(part, k) {
    this.sound.play('pick');
    this.r[part] = part === 'heads' ? Number(k) : k;
    this.light(this.grid.children[Object.keys(PARTS[part]).indexOf(k)].firstChild);
    const t = this.tabs.querySelector(`[data-k="${part}"] .pic`);
    t.replaceWith(pic(part, k));
    this.refresh();
    this.room.show(this.r, part);
  }

  // Start from a ready-made monster.
  take(m) {
    this.sound.play('pick');
    this.r = { ...tidy(m), called: m.called };
    this.drawTabs();
    this.refresh();
    this.room.show(this.r, 'mons');
  }

  surprise() {
    this.sound.play('pick');
    this.r = randomMonster();
    this.drawTabs();
    this.drawGrid();
    this.refresh();
    this.room.show(this.r, 'mons');
    this.dice.classList.remove('roll');
    void this.dice.offsetWidth;
    this.dice.classList.add('roll');
  }

  keep() {
    this.sound.play('go');
    if (!save.keep(this.r, this.portrait?.())) return this.onfull();
    this.keepBtn.classList.add('kept');
    setTimeout(() => this.keepBtn.classList.remove('kept'), 900);
    this.shelf();
  }

  refresh() {
    const s = stats(this.r);
    for (const [k] of STATS) this.fill[k].style.transform = `scaleX(${s[k] / 8})`;
    this.nameBox.value = this.r.called || title(this.r);
    this.fitName();
    this.onchange?.(this.r);
  }

  fitName() {
    fit(this.nameBox, this.root.dataset.shape === 'wide' ? 30 : 27, 14);
  }
}
