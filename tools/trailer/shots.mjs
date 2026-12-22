// The trailer's shots, played for real on a virtual clock (see rec.mjs).
// node tools/trailer/shots.mjs <shot> [<shot> ...]    or: all
// The keys and buttons are the ones a player presses. The game's own handles (window.game) only set a scene up before
// filming starts: who fights, where they stand, a full power bar.
import { PeerServer } from 'peer';
import { FPS } from './common.mjs';
import { CUTS, DROP, PICK } from './edit.mjs';
import { PRESETS } from '../../src/fight/catalog.js';
import { studio } from './rec.mjs';

const M = (o) => ({
  body: 'drake',
  head: 'dragon',
  heads: 1,
  arms: 'claws',
  tail: 'whip',
  back: 'none',
  skin: 'scales',
  color: 'venom',
  power: 'fire',
  secret: 'rage',
  stars: { s: 1, f: 1, t: 1, p: 0 },
  ...o,
});
const CAST = {
  // what the builder ends up with
  shark: M({
    head: 'shark',
    heads: 3,
    body: 'brute',
    arms: 'saws',
    tail: 'whip',
    back: 'dragonwings',
    color: 'storm',
    power: 'beam',
  }),
  hydra: { ...PRESETS[0] }, // the first of the game's own monsters
  venom: M({ head: 'serpent', heads: 3, arms: 'saws', back: 'collar', power: 'venom' }),
  griffin: M({ head: 'eagle', body: 'beast', back: 'featherwings', skin: 'fur', color: 'sun', power: 'lightning' }),
  kraken: M({ head: 'kraken', body: 'serpent', arms: 'tentacles', tail: 'fluke', skin: 'slime', color: 'tide', power: 'ice' }),
  cerberus: M({
    head: 'wolf',
    heads: 3,
    body: 'beast',
    tail: 'snake',
    back: 'spikes',
    skin: 'fur',
    color: 'frost',
    power: 'ice',
  }),
  minotaur: M({ head: 'bull', body: 'brute', arms: 'pincers', tail: 'club', skin: 'fur', color: 'ember', power: 'quake' }),
  five: M({ heads: 5, tail: 'stinger', back: 'plates', color: 'night', power: 'fire' }),
  lava: M({ tail: 'club', back: 'dragonwings', skin: 'lava', color: 'ember', power: 'fire' }),
  chimera: M({ head: 'lion', body: 'beast', tail: 'snake', back: 'dragonwings', skin: 'fur', color: 'sun', power: 'fire' }),
};

const booted = (d) => d.until(() => !document.querySelector('#veil').classList.contains('on') && window.game?.sound.sfx);
const shown = (d) => d.until(() => window.game.room.f && !window.game.room.busy);

async function one(name, fn, o = {}) {
  const st = await studio();
  try {
    const d = await st.device(name, o);
    await booted(d);
    await fn(d);
    await d.save();
  } finally {
    await st.close();
  }
}

// Film for a while, pressing keys on the way: [when, key] taps it, [when, key, for how long] holds it.
async function act(d, seconds, script = []) {
  const todo = [];
  for (const [at, key, hold] of script) {
    const i = Math.round(at * FPS);
    if (hold) todo.push([i, () => d.down(key)], [i + Math.round(hold * FPS), () => d.up(key)]);
    else todo.push([i, () => d.tap(key)]);
  }
  await d.play(seconds, async (i) => {
    for (const [at, fn] of todo) if (at === i) await fn();
  });
}

// Two monsters in the street, up to the moment they meet. x: where they stand once it starts.
async function arena(d, a, b, { place = 'sunset', city = 7, dice = 1 } = {}) {
  await d.run(
    ([a, b, place, city]) => {
      const s = document.createElement('style');
      s.textContent = '.keys,.pause{visibility:hidden}'; // the key hints and the pause button
      document.head.append(s);
      const { game } = window;
      game.state.players = 2;
      game.state.picks = [a, b];
      game.fight({ arena: place, seed: city });
    },
    [a, b, place, city]
  );
  await d.until(() => window.game.state.match && !window.game.state.loading && !window.game.state.hold);
  await d.run((n) => window.__seed(n), dice);
}
// Straight to the fighting, standing where the scene needs them, with a full power bar for whoever is about to use it.
async function ready(d, { x = [-2, 2], meter = [45, 45], hp = [100, 100], settle = 0.7 } = {}) {
  await d.run(() => window.game.state.match.skip());
  await d.until(() => window.game.state.match.phase === 'fight', null, { rest: 0 });
  await d.run(
    ([x, meter, hp]) =>
      window.game.state.match.f.forEach((f, i) => {
        f.pup.place(x[i], i ? -1 : 1);
        f.meter = meter[i];
        f.hp = f.shown = hp[i];
      }),
    [x, meter, hp]
  );
  await d.skip(settle + 0.8);
}

const roar = (name, who, against, o) => () =>
  one(name, async (d) => {
    await arena(d, CAST[who], CAST[against], o);
    d.film = true;
    d.mark('in');
    await act(d, 2.4);
  });

// A picture for the front of the video (cards.mjs puts the logo on it): the laser hits while the other is still drawing
// breath, seen from closer by than in the game, and nobody flinches.
const cover = (name, a, b, o) => () =>
  one(name, async (d) => {
    await arena(d, CAST[a], CAST[b], o);
    await ready(d, { x: [-2.15, 2.15], meter: [100, 100] });
    await d.run((view) => {
      const s = document.createElement('style');
      s.textContent = '#hud,#pads{visibility:hidden}';
      document.head.append(s);
      const { stage, state } = window.game;
      for (const f of state.match.f) f.take = () => false;
      stage.track = () => {
        Object.assign(stage.view, view, { sx: 0, sy: 0 });
        stage.aim();
      };
    }, o.view);
    d.film = true;
    d.mark('in');
    await act(d, 2.2, [
      [0.1, 'KeyT'],
      [0.4, 'KeyI'],
    ]);
  });

const shots = {
  // Four choices turn a dragon into a Laser Shark Hydra, at the pace of somebody showing it to a friend: 1.5 s each. The
  // last one comes 1.5 s before the music drops, which is when the laser goes off.
  async build() {
    await one('build', async (d) => {
      const { head, heads, body } = CAST.shark;
      const start = { ...CAST.shark, head: 'dragon', heads: 1, body: 'drake', power: 'fire' };
      await d.run((r) => {
        window.game.state.picks[0] = r;
        localStorage.setItem('monster-mixup', JSON.stringify({ last: r }));
      }, start);
      const taps = [
        ['head', 'Shark'],
        ['heads', 'Three heads'],
        ['body', 'Giant'],
        ['power', 'Laser'],
      ];
      // sculpt every step of the way beforehand, so each tap shows its monster at once
      let r = start;
      for (const p of [{ head }, { heads }, { body }]) {
        r = { ...r, ...p };
        await d.run((r) => window.game.maker.get(r).then(() => 1), r);
      }
      await d.page.click('#one');
      await shown(d);
      await d.skip(3); // the announcer says "choose your character" here; the edit has its own
      await d.run(() => window.__seed(3));
      const spot = async (sel) => {
        const b = await d.page.locator(sel).first().boundingBox();
        return [b.x + b.width / 2, b.y + b.height * 0.45];
      };
      let at = [900, 420];
      const hand = (x, y, on) => d.run(([x, y, on]) => window.__hand(0, x, y, on), [x, y, on]);
      const press = async () => {
        await hand(...at, true);
        await d.page.mouse.click(...at);
        await d.play(0.1);
        await hand(...at, false);
      };
      const glide = async (sel, frames) => {
        const [x0, y0] = at;
        const [x1, y1] = await spot(sel);
        for (let i = 1; i <= frames; i++) {
          const k = i / frames;
          const e = k * k * (3 - 2 * k);
          await hand(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, false);
          await d.step();
        }
        at = [x1, y1];
      };
      const rest = async (until) => {
        while (d.frame < until) await d.step();
      };
      await hand(...at, false);
      d.film = true;
      d.mark('in');
      const from = CUTS.find((c) => c[1] === 'build')[0];
      for (const [i, [tab, label]] of taps.entries()) {
        const goal = Math.round((DROP - (taps.length - i) * PICK - from) * FPS);
        const t = `.tab[data-k="${tab}"]`;
        // bring the tab into view if it is not, then: over to it, press, look, over to the card, press
        await rest(goal - 74);
        await d.run((s) => {
          const [a, b] = [document.querySelector(s), document.querySelector(s).parentElement].map((e) =>
            e.getBoundingClientRect()
          );
          if (a.left < b.left || a.right > b.right) document.querySelector(s).scrollIntoView();
        }, t);
        await rest(goal - 54);
        await glide(t, 20);
        await press();
        await rest(goal - 20);
        await glide(`.card:has-text("${label}")`, 20);
        d.mark(`tap${i + 1}`);
        await press();
      }
      await d.play(2.5);
    });
  },

  // The monster that was just built, roaring at the camera.
  hero: roar('hero', 'shark', 'minotaur', { city: 7 }),
  roar1: roar('roar1', 'griffin', 'kraken', { place: 'day', city: 12 }),
  roar2: roar('roar2', 'lava', 'chimera', { place: 'night', city: 51 }),
  roar3: roar('roar3', 'cerberus', 'griffin', { place: 'day', city: 21 }),

  async fire() {
    await one('fire', async (d) => {
      await arena(d, CAST.five, CAST.minotaur, { place: 'night', city: 33 });
      await ready(d, { x: [-2.3, 1.4], meter: [100, 45] });
      d.film = true;
      d.mark('in');
      await act(d, 3.6, [[0.1, 'KeyT']]);
    });
  },
  async lightning() {
    await one('lightning', async (d) => {
      await arena(d, CAST.kraken, CAST.griffin, { place: 'night', city: 14 });
      await ready(d, { x: [-1.8, 1.9], meter: [45, 100] });
      d.film = true;
      d.mark('in');
      await act(d, 3.6, [[0.1, 'KeyI']]);
    });
  },
  async laser() {
    await one('laser', async (d) => {
      await arena(d, CAST.shark, CAST.chimera, { place: 'sunset', city: 7 });
      await ready(d, { x: [-2.4, 1.8], meter: [100, 45] });
      d.film = true;
      d.mark('in');
      await act(d, 3.6, [[0.1, 'KeyT']]);
    });
  },
  // Frozen solid, then smashed.
  async ice() {
    await one('ice', async (d) => {
      await arena(d, CAST.kraken, CAST.lava, { place: 'day', city: 12 });
      await ready(d, { x: [-1.7, 1.5], meter: [100, 45] });
      d.film = true;
      d.mark('in');
      await act(d, 5, [
        [0.1, 'KeyT'],
        [1.62, 'KeyD', 0.3],
        [1.95, 'KeyH'],
      ]);
    });
  },
  // Two blows and a swing of the tail, and the street comes down.
  async throw() {
    await one('throw', async (d) => {
      await arena(d, CAST.minotaur, CAST.venom, { place: 'day', city: 40 });
      await ready(d, { x: [-3.4, -1.2] });
      // the street has been through a few rounds: the next thing to land on it brings the houses down
      await d.run(() => window.game.stage.city.near.forEach((b) => (b.hp = 0.1)));
      d.film = true;
      d.mark('in');
      await act(d, 5, [
        [0.1, 'KeyF'],
        [0.4, 'KeyF'],
        [0.75, 'KeyH'],
      ]);
    });
  },
  // Down from the sky.
  async dive() {
    await one('dive', async (d) => {
      await arena(d, CAST.griffin, CAST.shark, { place: 'day', city: 12 });
      await ready(d, { x: [-2.6, 1.5] });
      d.film = true;
      d.mark('in');
      await act(d, 3, [
        [0.05, 'KeyW'],
        [0.05, 'KeyD', 1.6],
        [0.5, 'KeyW'],
        [0.95, 'KeyF'],
      ]);
    });
  },

  // One fight on two devices, linked the way two players do it: a computer gets the code, a phone types it in. Two parts
  // are filmed, each from its own mark: "link" and "duel".
  async devices() {
    // a copy of the service that introduces the two, so nothing leaves this computer
    const service = await new Promise((ok) => PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, ok));
    const st = await studio({
      setup: [
        (port) => (window.mixupService = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } }),
        service.address().port,
      ],
    });
    try {
      const desk = await st.device('desk', { scale: 1 });
      const phone = await st.device('phone', { width: 390, height: 844, scale: 2, touch: true });
      const two = [desk, phone];
      // both clocks tick together, with a breath in between for the messages to get across
      const step = async () => {
        await Promise.all(two.map((d) => d.step()));
        await desk.run(() => window.__rest(4));
      };
      const until = async (d, fn, arg) => {
        for (let i = 0; !(await d.run(fn, arg)); i++) {
          if (i > 4000) throw new Error(`waited in vain for ${fn}`);
          await step();
          await desk.run(() => window.__rest(8));
        }
      };
      const both = async (fn, arg) => {
        for (const d of two) await until(d, fn, arg);
      };
      const press = (d, text) => d.page.click(`#sheet .big:has-text("${text}")`);
      await both(() => !document.querySelector('#veil').classList.contains('on') && window.game?.sound.sfx);
      for (let i = 0; i < 40; i++) await step(); // the curtain lifts
      const film = (mark) => {
        for (const d of two) {
          d.film = !!mark;
          if (mark) d.mark(mark);
        }
      };
      // plan: what happens at which picture
      const play = async (pictures, plan) => {
        for (let i = 0; i < pictures; i++) {
          await plan[i]?.();
          await step();
          if (!desk.marks.ko && (await desk.run(() => window.game.state.match?.phase === 'end'))) desk.mark('ko');
        }
      };
      // the finger on the phone
      const tip = (x, y, on) => phone.run(([x, y, on]) => window.__hand(0, x, y, on), [x, y, on]);
      const touch = (type, x, y) =>
        phone.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const middle = async (sel) => {
        const b = await phone.page.locator(sel).boundingBox();
        return [b.x + b.width / 2, b.y + b.height / 2];
      };

      // sculpted beforehand, so that both monsters are there as soon as the devices have found each other
      await desk.run((r) => void (window.game.state.picks[0] = r), CAST.shark); // the phone brings the Venom Hydra
      for (const d of two) await d.run((r) => window.game.maker.get(r).then(() => 1), d === desk ? CAST.shark : CAST.hydra);
      await desk.page.click('#two');
      await press(desk, 'GET A CODE');
      await until(desk, () => !!document.querySelector('div.code'));
      const code = await desk.run(() => document.querySelector('div.code').textContent);
      await phone.page.click('#two');
      await press(phone, 'TYPE A CODE');
      for (let i = 0; i < 60; i++) await step();
      const join = await middle('#sheet .big:has-text("JOIN")');
      film('link');
      const plan = {};
      [...code].forEach((c, i) => (plan[20 + i * 15] = () => phone.page.keyboard.type(c)));
      for (let i = 0; i <= 14; i++)
        plan[72 + i] = () => tip(join[0] + 90 * (1 - i / 14) ** 2, join[1] + 150 * (1 - i / 14) ** 2, false);
      plan[90] = async () => {
        await tip(...join, true);
        await phone.page.touchscreen.tap(...join);
      };
      plan[98] = () => phone.run(() => window.__hand(0));
      await play(210, plan);
      film(null);
      await both(() => window.game.state.mode === 'build' && !!window.game.room.f && !window.game.room.busy);
      await phone.page.click('.go');
      await until(desk, () => window.game.builder.who.textContent.includes('READY'));
      await desk.page.click('.go');
      await both(() => !!window.game.state.match && !window.game.state.loading && !window.game.state.hold);
      await desk.run(() => {
        const s = document.createElement('style');
        s.textContent = '.keys,.pause{visibility:hidden}';
        document.head.append(s);
        window.game.party.twin.skip();
      });
      await both(() => window.game.state.match.phase === 'fight');
      for (const d of two)
        await d.run(() =>
          window.game.state.match.f.forEach((f, i) => {
            f.pup.place([-2, 2][i], i ? -1 : 1);
            f.meter = 100;
            f.hp = f.shown = [58, 6][i]; // the end of a close round
          })
        );
      for (let i = 0; i < 90; i++) await step();
      const power = await middle('.hit.power');
      // the phone sends its venom, the computer answers with the laser
      film('duel');
      await play(400, {
        6: async () => {
          await tip(...power, true);
          await touch('touchStart', ...power);
        },
        18: async () => {
          await phone.run(() => window.__hand(0));
          await touch('touchEnd');
        },
        144: () => desk.tap('KeyT'),
      });
      for (const d of two) await d.save();
    } finally {
      await st.close();
      service.close();
    }
  },

  cover: cover('cover', 'shark', 'lava', { place: 'night', city: 51, view: { x: 0.08, y: 1.68, d: 7.1, yaw: -0.3 } }),

  // The end card: the title screen, with the address where the buttons are.
  async title() {
    await one('title', async (d) => {
      await d.run((r) => {
        window.game.state.picks[0] = r;
        window.game.room.show(r, 'quiet');
        document.querySelector('.menu').remove();
        const s = document.createElement('style');
        s.textContent = `.end{position:absolute;left:58px;top:322px;width:560px;text-align:center;font:800 25px/1.25 var(--text)}
          .end b{display:block;font:400 35px/1.1 var(--display);color:#fff;text-shadow:0 3px 0 var(--ink)}
          .end u{display:block;margin:20px 0 18px;padding:15px 0 12px;border-radius:20px;text-decoration:none;font-size:31px;line-height:1;background:var(--hot);
            box-shadow:inset 0 4px 0 #ffffff59,0 8px 0 var(--hot-edge),0 8px 0 4px var(--ink),0 0 0 4px var(--ink)}
          .end small{display:block;margin-top:50px;font:600 15px/1.45 var(--text);color:#fff4dc;text-shadow:0 0 6px var(--ink),0 0 3px var(--ink),0 1px 2px var(--ink)}`;
        document.head.append(s);
        const e = document.createElement('div');
        e.className = 'end';
        e.innerHTML = `<b>PLAY IT FREE</b><u>garrett391.github.io/monster-mixup</u>Phone, tablet or computer. No download.
          <small>Made by Garrett Michael · Built with Claude<br>Music and some sounds: Wildfire Games (0 A.D.), CC BY-SA 3.0<br>
          More sounds: videog, Andune, newagesoup, CC BY 3.0 · Full list in the game</small>`;
        document.querySelector('#title').append(e);
        // a step to the side and back, so that the wings and all three snouts have room to roar
        const { stage } = window.game;
        const track = stage.track.bind(stage);
        stage.track = (a, b, dt, o) => track(a, b, dt, { ...o, x: o.x + 0.4, d: o.d * 1.06 });
      }, CAST.shark);
      await d.until(() => !!window.game.room.f && !window.game.room.busy && window.game.maker.has(window.game.state.picks[0]));
      await d.skip(2);
      await d.run(() => (window.game.room.idle = 1.85)); // it roars by itself now and then: on the last big drum hit
      d.film = true;
      d.mark('in');
      await act(d, 6.5);
    });
  },
};

const want = process.argv.slice(2);
if (!want.length) console.log('shots:', Object.keys(shots).join(' '));
const list = want[0] === 'all' ? Object.keys(shots) : want;
for (const n of list) if (!shots[n]) throw new Error(`no shot called ${n}`);
// a few at a time: each has a browser and a clock of its own
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (list.length) await shots[list.shift()]();
  })
);
process.exit(0);
