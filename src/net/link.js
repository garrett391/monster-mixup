// The wire between two devices. It finds the other one by a short code, passes messages, and notices when it is gone.
// The two devices talk straight to each other; a free public service (PeerJS) only introduces them.
import { Peer } from 'peerjs';

// No vowels, so a code never spells a word, and nothing that looks like something else.
const LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
export const LONG = 4;
// Change the number whenever an older copy of the game could no longer follow the messages of this one.
const PREFIX = 'monster-mixup-v2-';
const QUIET = 9; // this many seconds without a word and the other one is gone
const AWAY = 120; // unless they said they were only looking at something else
const PATIENCE = 20; // seconds to get through once the other device has been found

export const clean = (code) =>
  [...String(code ?? '').toUpperCase()]
    .filter((c) => LETTERS.includes(c))
    .join('')
    .slice(0, LONG);
const newCode = () => Array.from({ length: LONG }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

export class Link {
  // on: { code(c), open(), message(m), away(yes), lost(why) }. why: nobody, full, offline, blocked, left or gone
  constructor(on) {
    this.on = on;
    this.over = false;
    this.away = false;
    this.back = () => document.hidden || this.again();
    document.addEventListener('visibilitychange', this.back);
  }

  peer(id) {
    // the tests bring their own introduction service
    const p = (this.p = new Peer(id, { debug: 0, ...globalThis.mixupService }));
    p.on('error', (e) => {
      if (this.over || this.p !== p) return;
      if (e.type === 'unavailable-id' && !this.known) {
        p.destroy();
        this.host();
      } else if (this.known || this.met)
        return; // still waiting, or already talking: neither needs the service just now
      else this.end({ 'peer-unavailable': 'nobody', 'browser-incompatible': 'blocked' }[e.type] ?? 'offline');
    });
    p.on('disconnected', () => {
      if (this.p === p && !document.hidden) setTimeout(() => this.again(), 1500);
    });
    return p;
  }

  // A phone that went off to send the code to somebody loses touch with the service. Pick up where it left off.
  again() {
    if (!this.over && this.known && !this.c?.open && this.p.disconnected && !this.p.destroyed) this.p.reconnect();
  }

  // Wait for somebody to type our code.
  host() {
    const code = newCode();
    const p = this.peer(PREFIX + code);
    p.on('open', () => {
      if (this.over || this.known) return;
      this.known = true;
      this.on.code(code);
    });
    p.on('connection', (c) => {
      if (!this.over && !this.c) this.meet(c);
      // only ever one guest
      else
        c.on('open', () => {
          c.send({ full: 1 });
          setTimeout(() => c.close(), 500);
        });
    });
  }

  join(code) {
    const p = this.peer(undefined);
    p.on('open', () => {
      if (!this.over && !this.c) this.meet(p.connect(PREFIX + code, { reliable: true }));
    });
  }

  meet(c) {
    this.c = c;
    const hosting = this.known;
    // A guest that never gets through must not keep the door shut for the next one.
    const fail = () => {
      if (this.over || this.c !== c) return;
      clearTimeout(this.late);
      if (hosting && !this.met) {
        this.c = null;
        c.close();
        this.again();
      } else this.end(this.met ? 'gone' : 'blocked');
    };
    this.late = setTimeout(() => !c.open && fail(), PATIENCE * 1000);
    c.on('open', () => {
      if (this.over || this.c !== c) return;
      clearTimeout(this.late);
      this.met = true;
      this.heard = this.beat = performance.now();
      this.clock = setInterval(() => this.listen(), 1000);
      this.on.open();
    });
    c.on('data', (m) => {
      if (this.over || this.c !== c || !m || typeof m !== 'object') return;
      this.heard = performance.now();
      if (m.beat) return;
      if (m.bye) this.end('left');
      else if (m.full) this.end('full');
      else if ('away' in m) this.on.away((this.away = !!m.away));
      else this.on.message(m);
    });
    c.on('close', fail);
    c.on('error', fail);
  }

  listen() {
    const now = performance.now();
    // if this device was the one asleep, give the other a moment to be heard again
    if (now - this.beat > 3000) this.heard = now;
    this.beat = now;
    this.send({ beat: 1 });
    if (now - this.heard > (this.away ? AWAY : QUIET) * 1000) this.end('gone');
  }

  send(m) {
    if (!this.over && this.c?.open) this.c.send(m);
  }

  end(why) {
    if (this.over) return;
    this.close();
    this.on.lost(why);
  }

  // Say goodbye and hang up.
  close() {
    if (this.over) return;
    this.send({ bye: 1 });
    this.over = true;
    clearTimeout(this.late);
    clearInterval(this.clock);
    document.removeEventListener('visibilitychange', this.back);
    const p = this.p;
    setTimeout(() => p?.destroy(), 300); // long enough for the goodbye to leave
  }
}
