// The trailer's shots, played for real on a virtual clock (see rec.mjs).
// node tools/trailer/shots.mjs <shot> [<shot> ...]    or: all
// The keys and buttons are the ones a player presses. The game's own handles (window.game) only set a scene up before
// filming starts: who fights, where they stand, a full power bar.
import { PeerServer } from 'peer';
import { FPS } from './common.mjs';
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
  // what the builder starts from, and what it ends up with
  plain: M({ color: 'moss' }),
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
    power: 'fire',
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

const shots = {
  // Seven taps turn an ordinary dragon into a Laser Shark Hydra. Every tap is one beat (0.46 s) after the last.
  async build() {
    await one('build', async (d) => {
      await d.run((r) => {
        window.game.state.picks[0] = r;
        localStorage.setItem('monster-mixup', JSON.stringify({ last: r }));
      }, CAST.plain);
      const taps = [
        ['head', 'Shark'],
        ['heads', 'Three heads'],
        ['color', 'Storm'],
        ['body', 'Giant'],
        ['back', 'Bat wings'],
        ['arms', 'Saw arms'],
        ['power', 'Laser'],
      ];
      // sculpt every step of the way beforehand, so each tap shows its monster at once
      const { head, heads, body, arms, back } = CAST.shark;
      let r = CAST.plain;
      for (const p of [{ head }, { heads }, { body }, { back }, { arms }]) {
        r = { ...r, ...p };
        await d.run((r) => window.game.maker.get(r).then(() => 1), r);
      }
      await d.page.click('#one');
      await shown(d);
      await d.page.click('.tab[data-k="head"]');
      await d.skip(1.5);
      await d.run(() => window.__seed(3));
      const spot = async (sel) => {
        const b = await d.page.locator(sel).first().boundingBox();
        return [b.x + b.width / 2, b.y + b.height * 0.45];
      };
      let at = await spot('.card:has-text("Shark")');
      const press = async (sel) => {
        const to = await spot(sel);
        at = to;
        await d.run(([x, y]) => window.__hand(0, x, y, true), to);
        await d.page.mouse.click(...to);
      };
      // glide: the pointer slides to the next button in the frames between two taps
      const glide = async (sel, frames) => {
        const [x0, y0] = at;
        const [x1, y1] = await spot(sel);
        for (let i = 1; i <= frames; i++) {
          const k = i / frames;
          const e = k * k * (3 - 2 * k);
          await d.run(([x, y, on]) => window.__hand(0, x, y, on), [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, i < 3]);
          await d.step();
        }
        at = [x1, y1];
      };
      const BEAT = 0.4614 * FPS;
      d.film = true;
      d.mark('in');
      let t = 0;
      for (const [i, [tab, label]] of taps.entries()) {
        const card = `.card:has-text("${label}")`;
        if (i) {
          const f = `.tab[data-k="${tab}"]`;
          await d.run(
            (s) => document.querySelector(s).scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }),
            f
          );
          await glide(f, 9);
          await press(f);
          await d.step();
          t += 10;
        }
        const goal = Math.round((i + 1) * BEAT) - (i ? 0 : Math.round(BEAT * 0.5));
        await glide(card, Math.max(4, goal - t));
        t = goal;
        d.mark(`tap${i + 1}`);
        await press(card);
      }
      await act(d, 2.5);
    });
  },

  // The monster that was just built, roaring at the camera.
  hero: roar('hero', 'shark', 'minotaur', { city: 7 }),
  roar1: roar('roar1', 'griffin', 'kraken', { place: 'day', city: 12 }),
  roar2: roar('roar2', 'five', 'chimera', { place: 'sunset', city: 40 }),
  roar3: roar('roar3', 'lava', 'chimera', { place: 'night', city: 51 }),
  roar4: roar('roar4', 'cerberus', 'griffin', { place: 'day', city: 21 }),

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

  // The two monsters that kids dreamed up: picked in the builder, face to face, and one earthquake.
  async kids() {
    await one('kids', async (d) => {
      await d.run(() => window.game.start(2));
      for (const [who, next] of [
        ['Earthquake Maximum', 'NEXT'],
        ['Unicorn Monstrosity', 'FIGHT!'],
      ]) {
        await d.page.click(`.card:has-text("${who}")`);
        await d.until(() => !window.game.room.busy && window.game.maker.has(window.game.builder.r));
        await d.skip(1.6);
        await d.until((t) => document.querySelector('.go').textContent === t, next);
        if (next === 'FIGHT!') {
          await d.run(() => {
            const s = document.createElement('style');
            s.textContent = '.keys,.pause{visibility:hidden}';
            document.head.append(s);
            window.__seed(5);
          });
          d.film = true;
          d.mark('vs');
        }
        await d.page.click('.go');
        if (next === 'NEXT') await shown(d);
      }
      await act(d, 6.2);
      await ready(d, { x: [-1.7, 1.9], meter: [100, 45], hp: [64, 11] });
      d.mark('fight');
      await act(d, 7, [[0.1, 'KeyT']]);
    });
  },

  // One fight on two devices, linked the way two players do it: a computer gets the code, a phone types it in.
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
      const phone = await st.device('phone', { width: 390, height: 844, scale: 1, touch: true });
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
      await desk.run((r) => void (window.game.state.picks[0] = r), CAST.shark); // the phone brings the Venom Hydra
      await desk.page.click('#two');
      await press(desk, 'GET A CODE');
      await until(desk, () => !!document.querySelector('div.code'));
      const code = await desk.run(() => document.querySelector('div.code').textContent);
      await phone.page.click('#two');
      await press(phone, 'TYPE A CODE');
      await phone.page.fill('input.code', code);
      await press(phone, 'JOIN');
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
            f.meter = [45, 100][i];
          })
        );
      for (let i = 0; i < 90; i++) await step();
      const spot = await phone.page.locator('.hit.power').boundingBox();
      const at = [spot.x + spot.width / 2, spot.y + spot.height / 2];
      const finger = async (on) => {
        await phone.run(([x, y, on]) => (on ? window.__hand(0, x, y, true) : window.__hand(0)), [...at, on]);
        await phone.cdp.send('Input.dispatchTouchEvent', {
          type: on ? 'touchStart' : 'touchEnd',
          touchPoints: on ? [{ x: at[0], y: at[1] }] : [],
        });
      };
      for (const d of two) {
        d.film = true;
        d.mark('in');
      }
      // the phone sends its venom; the computer walks up and answers
      const plan = {
        18: () => finger(true),
        28: () => finger(false),
        108: () => desk.down('KeyD'),
        128: () => desk.up('KeyD'),
        130: () => desk.tap('KeyF'),
        150: () => desk.tap('KeyF'),
        172: () => desk.tap('KeyH'),
      };
      for (let i = 0; i < 300; i++) {
        await plan[i]?.();
        await step();
      }
      for (const d of two) await d.save();
    } finally {
      await st.close();
      service.close();
    }
  },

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
