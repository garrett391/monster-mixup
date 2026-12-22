// Playing on two devices: the code, the waiting, and keeping both on the same screen. Whoever starts the game is
// monster 0 and in charge of what happens next; the other one asks.
import { Link, clean, LONG } from './link.js';
import { Lead, Follow } from './twin.js';
import { el } from '../ui/dom.js';
import { tidy } from '../fight/catalog.js';

const WHY = {
  nobody: ['NOBODY THERE', 'No game is waiting with that code. Check the letters, and keep the other device on its code screen.'],
  full: ['TOO LATE', 'Somebody else is already playing that game.'],
  offline: ['NO CONNECTION', 'The devices find each other over the internet. Check it, then try again.'],
  blocked: ['CAN’T GET THROUGH', 'The two devices could not reach each other. It works best when both are on the same wifi.'],
  left: ['YOUR FRIEND LEFT', ''],
  gone: ['LOST YOUR FRIEND', 'The connection to the other device stopped.'],
};

// Never trust what comes down the wire: only known parts, a short name, a real picture.
const recipe = (r) => {
  const called = typeof r?.called === 'string' ? r.called.trim().slice(0, 22) : '';
  return { ...tidy(r), called: called || undefined };
};
const photo = (p) => (/^data:image\/jpeg;base64,[\w+/=]+$/.test(p) ? p : '');

export class Party {
  // o: card(...), uncard(), big(text, fn, cls), together(), plan(), build(), fight(plan), leave(), pause(), resume(), refresh(), note(text),
  //    state (the game's: picks, pics, match, paused)
  constructor(o) {
    this.o = o;
    this.reset();
    addEventListener('pagehide', () => this.leave());
    document.addEventListener('visibilitychange', () => this.link?.send({ away: document.hidden }));
  }

  reset() {
    this.on = false; // true once two devices are talking
    this.link = null;
    this.me = 0;
    this.twin = null;
    this.mine = false; // my monster is finished
    this.theirs = false; // and so is my friend's
  }

  get friendAway() {
    return this.on && this.link.away;
  }

  // ---- finding each other ----
  // Two players: on this screen, or each on their own.
  open() {
    const { card, big, uncard } = this.o;
    this.leave();
    card(
      el('h2', { text: '2 PLAYERS' }),
      el(
        'div',
        { class: 'acts' },
        big('THIS SCREEN', () => this.o.together()),
        el('p', { text: 'or on two devices' }),
        el(
          'div',
          { class: 'duo' },
          big('GET A CODE', () => this.host(), 'two'),
          big('TYPE A CODE', () => this.ask(), 'far')
        ),
        big('BACK', uncard, 'plain')
      )
    );
  }

  start(me) {
    this.leave();
    this.me = me;
    const link = new Link({
      code: (c) => this.showCode(c),
      open: () => this.begin(),
      message: (m) => this.hear(m),
      away: () => this.o.refresh(),
      lost: (why) => this.lost(why),
    });
    this.link = link;
    return link;
  }

  stop(text = 'BACK') {
    return this.o.big(text, () => this.open(), 'plain');
  }

  host() {
    this.o.card(el('h2', { text: 'ONE MOMENT…' }), this.stop());
    this.start(0).host();
  }

  showCode(code) {
    const { card, big } = this.o;
    const link = `${location.origin}${location.pathname}#${code}`;
    const send = big(
      'SEND A LINK',
      async () => {
        try {
          if (navigator.share) await navigator.share({ title: 'Monster Mix-Up', text: 'Fight my monster!', url: link });
          else {
            await navigator.clipboard.writeText(link);
            send.textContent = 'LINK COPIED!';
          }
        } catch {
          /* closed the share menu, or not allowed: the code still works */
        }
      },
      'two'
    );
    card(
      el('h2', { text: 'YOUR CODE' }),
      el('div', { class: 'code', 'aria-label': [...code].join(' ') }, ...[...code].map((c) => el('b', { text: c }))),
      el('p', { text: 'On the other device tap 2 PLAYERS, then TYPE A CODE, and put in these letters.' }),
      el('div', { class: 'acts' }, navigator.share || navigator.clipboard ? send : null, this.stop())
    );
  }

  ask(wrong) {
    const { card, big } = this.o;
    const box = el('input', {
      class: 'code',
      maxlength: 12,
      spellcheck: 'false',
      autocomplete: 'off',
      autocapitalize: 'characters',
      'aria-label': 'Code',
      enterkeyhint: 'go',
    });
    const go = big('JOIN!', () => clean(box.value).length === LONG && this.join(box.value));
    go.disabled = true;
    box.addEventListener('input', () => {
      const code = clean(box.value);
      if (box.value !== code) box.value = code;
      go.disabled = code.length < LONG;
    });
    box.addEventListener('keydown', (e) => e.key === 'Enter' && go.click());
    card(
      el('h2', { text: wrong?.[0] ?? 'TYPE THE CODE' }),
      wrong?.[1] ? el('p', { text: wrong[1] }) : null,
      box,
      el('div', { class: 'acts' }, go, this.stop())
    );
    box.focus();
  }

  join(code) {
    code = clean(code);
    if (code.length < LONG) return;
    this.o.card(el('h2', { text: 'LOOKING FOR YOUR FRIEND…' }), this.stop());
    this.start(1).join(code);
  }

  // Both are here.
  begin() {
    this.on = true;
    const { state } = this.o;
    state.picks = this.me ? [null, state.picks[0]] : [state.picks[0], null];
    state.pics = [];
    this.o.build();
  }

  lost(why) {
    const was = this.on;
    const [title, text] = WHY[why] ?? WHY.gone;
    this.leave();
    if (!was && ['nobody', 'full'].includes(why)) {
      this.ask(WHY[why]);
      return;
    }
    const { card, big, uncard } = this.o;
    card(
      el('h2', { text: title }),
      text ? el('p', { text }) : null,
      el(
        'div',
        { class: 'acts' },
        big('TRY AGAIN', () => this.open()),
        big('OK', uncard, 'plain')
      )
    );
  }

  // Hang up. The game goes back to one device.
  leave() {
    const was = this.on;
    this.link?.close();
    this.reset();
    if (was) this.o.leave();
  }

  // ---- building ----
  // Back at the builder, nobody is finished yet.
  building() {
    this.mine = this.theirs = false;
    this.twin = null;
  }

  ready(r, pic) {
    this.mine = true;
    this.link.send({ ready: r, pic });
    if (this.both()) return;
    const { card, big, uncard } = this.o;
    card(
      el('h2', { text: 'WAITING FOR YOUR FRIEND…' }),
      el('p', { text: 'The fight starts when both monsters are ready.' }),
      el(
        'div',
        { class: 'acts' },
        big(
          'CHANGE MY MONSTER',
          () => {
            this.mine = false;
            this.link.send({ wait: 1 });
            uncard();
          },
          'two'
        )
      )
    );
  }

  both() {
    if (this.me !== 0 || !this.mine || !this.theirs) return false;
    this.go();
    return true;
  }

  // Only the device in charge gets here.
  go() {
    const plan = this.o.plan();
    this.link.send({ go: plan });
    this.o.fight(plan);
  }

  // ---- fighting ----
  // Pair up a new match with the one on the other device.
  pair(match) {
    const send = (m) => this.link?.send(m);
    this.twin = this.me ? new Follow(match, send) : new Lead(match, send);
    return this.twin;
  }

  // Neither starts before both have sculpted their monsters.
  loading() {
    this.loaded = new Promise((ok) => (this.arrived = ok));
  }

  // Again, or new monsters? The first one to choose decides for both.
  want(what) {
    if (this.me) this.link.send({ want: what });
    else if (what === 'again') this.go();
    else {
      this.link.send({ build: 1 });
      this.o.build();
    }
  }

  hear(m) {
    const { o } = this;
    const { state } = o;
    if (m.ticks || 'press' in m || m.skip) this.twin?.hear(m);
    else if (m.ready) {
      const i = 1 - this.me;
      state.picks[i] = recipe(m.ready);
      state.pics[i] = photo(m.pic);
      this.theirs = true;
      if (!this.both() && !this.mine) o.note('YOUR FRIEND IS READY!');
    } else if (m.wait) {
      this.theirs = false;
      if (!this.mine) o.note();
    } else if (m.loaded) this.arrived?.();
    else if ('pause' in m) {
      if (m.pause) o.pause();
      else o.resume();
    } else if (this.me) {
      if (m.go) o.fight({ arena: String(m.go.arena), seed: Number(m.go.seed) || 1 });
      else if (m.build) o.build();
    } else if (m.want === 'again' ? state.match?.over : m.want === 'build' && state.match) this.want(m.want);
  }
}
