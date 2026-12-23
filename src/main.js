// Monster Mix-Up. This file only introduces the pieces to each other: screens, stage, sound, controls and the clock.
import * as THREE from 'three';
import { Stage } from './stage/stage.js';
import { Post } from './stage/post.js';
import { Arsenal } from './fight/powers.js';
import { Match } from './fight/match.js';
import { PRESETS, title as nameOf, randomMonster } from './fight/catalog.js';
import { Sound, CREDITS } from './core/audio.js';
import { Maker } from './core/maker.js';
import { Input } from './core/input.js';
import { Quality } from './core/quality.js';
import { save, ROOM } from './core/save.js';
import { Showroom } from './ui/showroom.js';
import { Builder } from './ui/builder.js';
import { Hud } from './ui/hud.js';
import { Pads } from './ui/pads.js';
import { el, ICON, fit } from './ui/dom.js';
import { Party } from './net/party.js';
import { clean, LONG } from './net/link.js';
import { unpack } from './net/gift.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const view = $('#view');
const canvas = $('#c');
const veil = $('#veil');
const sheet = $('#sheet');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---- machinery ----
const coarse = matchMedia('(pointer: coarse)').matches;
const small = coarse || (navigator.hardwareConcurrency ?? 8) <= 4;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (coarse) app.dataset.touch = '';
// If there is no 3D here, say so kindly instead of showing a black box.
const sorry = (words, button) => {
  veil.replaceChildren(
    el(
      'div',
      { class: 'egg' },
      el('i'),
      el('span', { text: words }),
      button && el('button', { class: 'big', text: button, onclick: () => location.reload() })
    )
  );
  veil.classList.add('on');
};
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  sorry('NO 3D ON THIS DEVICE');
  throw e;
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  sorry('THE MONSTERS FELL ASLEEP', 'WAKE THEM UP');
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const stage = new Stage(renderer, small);
stage.calm = calm;
const post = new Post(renderer, small ? 2 : 4);
const sound = new Sound();
const maker = new Maker(small ? 1.35 : 1.1, small ? 2.8 : 2.4);
const input = new Input();
const arsenal = new Arsenal(stage.scene, stage.fx, stage.ground, stage.city);
const room = new Showroom({ stage, arsenal, maker, sound });
const seed = 1 + Math.floor(Math.random() * 900);

// Giving the picture a new size wipes it, so that waits until the moment before the next one is drawn. Anywhere else the
// screen shows a blank picture in between: a flash.
let resize = false;
const size = () => {
  const w = view.clientWidth;
  const h = view.clientHeight;
  if (!w || !h) return;
  resize = true;
  stage.cam.aspect = w / h;
  stage.cam.updateProjectionMatrix();
};
function draw() {
  if (resize) fitPicture(view.clientWidth, view.clientHeight);
  post.render(stage.scene, stage.cam);
}
function fitPicture(w, h) {
  if (!w || !h) return;
  resize = false;
  const d = Math.min(devicePixelRatio || 1, small ? 1.75 : 2) * quality.k;
  const W = Math.max(2, Math.round(w * d));
  const H = Math.max(2, Math.round(h * d));
  if (canvas.width !== W || canvas.height !== H) {
    renderer.setSize(W, H, false);
    post.size(W, H);
  }
}
const quality = new Quality(size, small ? 0.85 : 1);

function shape() {
  const w = innerWidth;
  const h = innerHeight;
  const wide = w > h * 1.08;
  app.dataset.shape = wide ? 'wide' : 'tall';
  const u = wide ? Math.min(w / 844, h / 390) : Math.min(w / 390, h / 720);
  app.style.setProperty('--u', `${Math.max(0.62, Math.min(1.9, u)).toFixed(3)}px`);
  size();
  if (state.mode === 'build') builder.fitName();
}

// ---- state ----
const state = {
  mode: 'title',
  players: 1,
  picks: [save.recipe('last') ?? { ...PRESETS[0] }, save.recipe('enemy')],
  pics: [],
  step: 0,
  match: null,
  paused: false,
  run: 0, // counts matches, so one that was abandoned while loading knows it
};
const label = (r) => r.called || nameOf(r);

const hud = new Hud($('#hud'), { onpause: () => pause(), onfull: () => sound.play('pick', 0.5) });
const pads = new Pads($('#pads'), input);
const builder = new Builder($('#build'), {
  room,
  sound,
  onback: () => (state.step === 0 ? home() : build(0)),
  onready: (r) => ready(r),
  onarena: (k) => stage.setTime(k, seed),
  onfull: () => full(),
  onnothing: () =>
    card(
      el('h2', { text: 'NO MONSTER THERE' }),
      el('p', { text: 'Hold your finger on the link your friend sent, tap Copy, then paste it here.' }),
      el('div', { class: 'acts' }, big('OK', uncard))
    ),
});
// A photograph of the monster on show: small and square for the shelf, or the whole picture for the versus screen.
function snap(square, wide = 720) {
  if (square) room.whole(true);
  room.flush();
  draw();
  const c = document.createElement('canvas');
  const { width: w, height: h } = canvas;
  const s = square ? Math.min(w, h) : 0;
  c.width = square ? 132 : Math.min(wide, w);
  c.height = square ? 132 : Math.round((c.width * h) / w);
  c.getContext('2d').drawImage(canvas, s ? (w - s) / 2 : 0, s ? (h - s) / 2 : 0, s || w, s || h, 0, 0, c.width, c.height);
  if (square) room.whole(false);
  return c.toDataURL('image/jpeg', 0.8);
}
builder.portrait = () => snap(true);

function mode(m) {
  state.mode = m;
  app.dataset.mode = m;
  input.on = m === 'fight';
  input.clear();
  shape();
  // a new screen is a cut, not a pan
  if (m !== 'fight') for (let i = 0; i < 4; i++) room.frame(9, look());
}

function cover(on, content) {
  if (content) veil.replaceChildren(content);
  veil.classList.toggle('on', on);
}

const egg = () => el('div', { class: 'egg' }, el('i'), el('span', { text: 'HATCHING…' }));

function card(...kids) {
  sheet.className = 'on';
  sheet.replaceChildren(el('div', { class: 'paper' }, ...kids));
}
const uncard = () => {
  sheet.className = '';
  sheet.replaceChildren();
};
const big = (text, fn, cls = '') => el('button', { class: `big ${cls}`, text, onclick: () => (sound.play('go'), fn()) });
// The shelf is full. Nothing is thrown out to make room.
const full = (then = uncard) =>
  card(
    el('h2', { text: 'NO ROOM LEFT' }),
    el('p', { text: `You have ${ROOM} favorites. Pick one you can spare and tap its ✕.` }),
    el('div', { class: 'acts' }, big('OK', then))
  );

// ---- two devices ----
const party = new Party({
  state,
  card,
  uncard,
  big: (...a) => big(...a),
  plan: () => ({ arena: save.get('arena'), seed: seed + Math.floor(Math.random() * 50) }),
  build: () => build(0),
  fight: (plan) => fight(plan),
  together: () => start(2),
  leave() {
    // only my own monster comes home with me
    state.picks = [save.recipe('last') ?? { ...PRESETS[0] }, save.recipe('enemy')];
    state.pics = [];
    cover(false);
    title();
  },
  pause: () => state.match && !state.match.over && !state.paused && stop(),
  resume: () => state.paused && go(),
  refresh: () => state.paused && stop(),
  note: (text) => (builder.who.textContent = text ?? 'BUILD YOUR MONSTER'),
});

// ---- screens ----
// Going home from a game on two devices hangs up first.
function home() {
  if (party.on) party.leave();
  else title();
}

function title() {
  endMatch();
  uncard();
  mode('title');
  state.step = 0;
  room.open();
  room.show(state.picks[0], 'quiet');
  sound.music('menu');
}

// Somebody sent this monster in a link. The address stays until they choose: a chat app may have opened the page in a
// little window of its own, and only the address travels along to the real browser.
function meet(r) {
  const done = (fn) => () => (history.replaceState(null, '', location.pathname), fn());
  const duel = done(() => {
    state.picks[1] = r;
    start(1);
  });
  const keep = big(
    'KEEP IT',
    () => {
      if (!save.keep(r, snap(true))) return full(() => meet(r));
      keep.textContent = 'KEPT!';
      keep.disabled = true;
    },
    'two'
  );
  mode('gift');
  card(
    el('h2', { text: `MEET ${label(r)}` }),
    el('div', { class: 'acts' }, big('FIGHT IT!', duel), keep, big('HOME', done(title), 'plain'))
  );
  sheet.classList.add('gift');
}

function start(players) {
  sound.wake();
  sound.play('go');
  state.players = players;
  build(0);
  if (players === 1) setTimeout(() => sound.play('say_choose_your_character', 0.9), 350);
}

function build(step) {
  endMatch();
  uncard();
  state.step = step;
  room.open();
  mode('build');
  sound.music('menu');
  if (party.on) {
    party.building();
    // both build at once; the one who started the game also picks the place
    builder.open(state.picks[party.me], {
      side: party.me,
      label: 'BUILD YOUR MONSTER',
      go: 'READY!',
      first: true,
      fight: party.me === 0,
    });
    return;
  }
  const two = state.players === 2;
  if (two) {
    sound.play(step ? 'say_player_2' : 'say_player_1', 0.9);
    if (!step) sound.play('say_choose_your_character', 0.9, 0, { delay: 1.15 });
  }
  if (step === 0)
    builder.open(state.picks[0], {
      side: 0,
      label: two ? 'PLAYER 1' : 'BUILD YOUR MONSTER',
      go: two ? 'NEXT' : 'READY!',
      first: true,
    });
  else {
    state.picks[1] ??= { ...PRESETS[1 + Math.floor(Math.random() * (PRESETS.length - 1))] };
    builder.open(state.picks[1], {
      side: 1,
      label: two ? 'PLAYER 2' : 'WHO WILL YOU FIGHT?',
      go: 'FIGHT!',
      fight: true,
      computer: !two,
    });
  }
}

function ready(r) {
  if (party.on) {
    state.pics[party.me] = snap(false, 480);
    state.picks[party.me] = r;
    save.set('last', r);
    party.ready(r, state.pics[party.me]);
    return;
  }
  state.pics[state.step] = snap();
  state.picks[state.step] = r;
  save.set(state.step ? 'enemy' : 'last', r);
  if (state.step === 0) build(1);
  else fight();
}

// Both names slam in while the arena is rebuilt behind them.
// plan: the place, when the other device has to show the same one.
async function fight(plan) {
  if (state.loading) return; // one tap is enough
  endMatch();
  state.loading = true;
  const run = state.run;
  const two = party.on;
  if (two) party.loading();
  const names = state.picks.map(label);
  uncard();
  const split = el(
    'div',
    { class: 'versus' },
    el('div', { class: 'a', style: `--pic:url(${state.pics[0]})` }, el('span', { text: names[0] })),
    el('div', { class: 'b', style: `--pic:url(${state.pics[1]})` }, el('span', { text: names[1] })),
    el('b', { text: 'VS' })
  );
  cover(true, split);
  split.querySelectorAll('span').forEach((s) => fit(s, Math.min(76, innerWidth / (app.dataset.shape === 'wide' ? 15 : 8)), 18));
  sound.play('hit_big', 0.8);
  sound.play('say_prepare_yourself', 0.9, 0, { delay: 0.25 });
  sound.music(null);
  room.close();
  const t0 = performance.now();
  await wait(60);
  try {
    const data = await Promise.all(state.picks.map((r) => maker.get(r)));
    if (run !== state.run) return;
    stage.setTime(plan?.arena ?? save.get('arena'), plan?.seed ?? seed + Math.floor(Math.random() * 50));
    stage.fx.shake = 0;
    const m = new Match({
      stage,
      post,
      sound,
      arsenal,
      recipes: state.picks,
      data: data.map((d, i) => ({ ...d, recipe: { ...state.picks[i] } })),
      players: two ? 2 : state.players,
      level: save.get('level'),
      tell,
    });
    for (const f of m.f) f.onPower = (q) => hud.power(q);
    state.match = m;
    $('#hud').classList.add('away');
    mode('fight');
    // on two devices every control here belongs to the one monster of this device
    const own = two ? 1 : state.players;
    input.players = own;
    hud.start(m, names, { touch: 'touch' in app.dataset, players: own, me: two ? party.me : -1 });
    pads.set(state.picks, own, two ? party.me : 0);
    if (two) party.pair(m);
    renderer.compile(stage.scene, stage.cam);
    state.hold = true;
    if (two) party.link.send({ loaded: 1 });
    await Promise.all([wait(Math.max(0, 1500 - (performance.now() - t0))), two && party.loaded]);
    if (run !== state.run) return;
    state.hold = false;
    m.t = 0;
    sound.music('fight');
    quality.rest(120);
    cover(false);
  } catch (e) {
    console.error(e);
    if (run !== state.run) return;
    cover(false);
    if (two) home();
    else build(1);
  }
  state.loading = false;
}

function endMatch() {
  state.run++;
  delete app.dataset.won;
  state.match?.dispose();
  state.match = null;
  party.twin = null;
  state.paused = state.loading = state.hold = false;
}

// Things the match wants shown.
function tell(what, info) {
  const m = state.match;
  if (what === 'meet') hud.meet(info.who);
  if (what === 'round') $('#hud').classList.remove('away');
  if (what === 'over') $('#hud').classList.add('away');
  if (what === 'round') hud.say(info.last ? 'FINAL ROUND' : `ROUND ${info.n}`, info.last ? 'long' : '', 1150);
  if (what === 'fight') hud.say('FIGHT!', 'huge', 700);
  if (what === 'ko') hud.say('K.O.!', 'huge', 1600);
  if (what === 'time') hud.say('TIME’S UP!', 'long', 1200);
  if (what === 'combo') {
    hud.hits(info.who, info.n);
    if (info.n === 4) sound.play('say_combo', 0.8);
  }
  if (what === 'cheer' && !info.over) hud.say(`${hud.names[info.who]} WINS!`, 'long', 1900);
  if (what === 'wipe') {
    cover(true, el('span'));
    setTimeout(() => cover(false), 170);
  }
  if (what === 'over') over(info, m);
}

function over({ who, perfect }) {
  const lost = !party.on && state.players === 1 && who === 1;
  const acts = el(
    'div',
    { class: 'acts' },
    ...(party.on
      ? [big('FIGHT AGAIN!', () => party.want('again')), big('NEW MONSTERS', () => party.want('build'), 'two')]
      : [
          big(lost ? 'TRY AGAIN!' : 'FIGHT AGAIN!', fight),
          big(
            state.players === 1 ? 'NEW ENEMY' : 'NEW MONSTERS',
            () => (state.players === 1 ? ((state.picks[1] = randomMonster()), build(1)) : build(0)),
            'two'
          ),
        ]),
    big('HOME', home, 'plain')
  );
  app.dataset.won = '';
  card(el('h2', { text: `${hud.names[who]} WINS!${perfect ? ' PERFECT!' : ''}` }), acts);
  sheet.classList.add('clear');
  sound.music('menu');
}

function pause() {
  if (state.mode !== 'fight' || state.paused || !state.match || state.match.over || state.hold) return;
  party.link?.send({ pause: true });
  stop();
}

function stop() {
  state.paused = true;
  input.clear();
  party.twin?.rest();
  sound.hush();
  // nobody fights a monster whose player is not there
  const alone = party.friendAway;
  card(
    el('h2', { text: alone ? 'YOUR FRIEND IS BUSY…' : 'PAUSED' }),
    el(
      'div',
      { class: 'acts' },
      alone ? null : big('KEEP FIGHTING', resume),
      big('NEW MONSTERS', () => (party.on ? party.want('build') : build(0)), 'two'),
      big('HOME', home, 'plain')
    )
  );
}

function resume() {
  if (party.friendAway) return;
  party.link?.send({ pause: false });
  go();
}

function go() {
  uncard();
  state.paused = false;
}

function credits() {
  sound.play('click');
  const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener', text });
  const by = {};
  for (const [name, who, licence, href] of CREDITS) {
    const q = (by[`${who}|${licence}`] ??= { who, licence, names: new Set(), href: '' });
    q.names.add(name);
    q.href ||= href;
  }
  const list = Object.values(by).map((q) =>
    el('li', {}, q.href ? link(q.href, q.who) : el('b', { text: q.who }), ` (${q.licence}): ${[...q.names].join(', ')}`)
  );
  const text = el(
    'div',
    { class: 'scroll' },
    el('p', {
      text: 'Every sound here is a real recording shared by the person who made it. Animal voices were slowed down and layered to make giants out of them.',
    }),
    el('ul', {}, ...list),
    el(
      'p',
      {},
      'Licenses: ',
      link('https://creativecommons.org/publicdomain/zero/1.0/', 'CC0'),
      ', ',
      link('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0'),
      ', ',
      link('https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0'),
      '. The mixes that use CC BY-SA sounds are shared under CC BY-SA 3.0 too.'
    ),
    el('p', {
      text: 'The freesound and wildlife recordings came by way of the Stendhal project, and the sound packs by way of the CC0 collection by lavenderdotpet. Typefaces: Bungee and Baloo 2 (SIL Open Font License).',
    })
  );
  sheet.className = 'on';
  sheet.replaceChildren(el('div', { class: 'paper read' }, el('h2', { text: 'SOUNDS BY' }), text, big('OK', uncard)));
}

// ---- buttons on the title ----
const speaker = () => {
  $('#sound').innerHTML = save.get('mute') ? ICON.quiet : ICON.loud;
  $('#sound').setAttribute('aria-pressed', String(!save.get('mute')));
};
$('#one').onclick = () => start(1);
$('#two').onclick = () => (sound.wake(), sound.play('go'), party.open());
$('#about').onclick = credits;
$('#sound').onclick = () => {
  save.set('mute', !save.get('mute'));
  sound.mute(save.get('mute'));
  speaker();
  sound.play('click');
};
speaker();

// ---- waking up, going away, changing shape ----
for (const k of ['pointerdown', 'keydown', 'touchend']) addEventListener(k, () => sound.wake(), { passive: true, capture: true });
addEventListener(
  'touchstart',
  () => {
    if (!('touch' in app.dataset)) {
      app.dataset.touch = '';
      shape();
    }
  },
  { passive: true }
);
const skip = () => (party.twin ?? state.match)?.skip();
view.addEventListener('pointerdown', skip);
input.any = (k) => {
  if (state.match && state.match.phase === 'meet' && k !== 'Escape') skip();
  if (k === 'Escape') {
    if (state.paused) resume();
    else pause();
  }
  if (k === 'Enter' && !document.activeElement?.closest?.('button')) {
    if (sheet.classList.contains('on')) sheet.querySelector('.big')?.click();
    else if (state.mode === 'title') start(1);
    else if (state.mode === 'build') builder.go.click();
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sound.ctx?.suspend().catch(() => {});
  } else sound.wake();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
// Some phones offer to put the game on the home screen with a bar across the buttons. Their menu offers the same.
addEventListener('beforeinstallprompt', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('resize', shape);
new ResizeObserver(size).observe(view);

// Where the show-off camera stands on each screen.
function look() {
  const gift = state.mode === 'gift';
  if (state.mode !== 'title' && !gift) return {};
  if (app.dataset.shape !== 'wide') return gift ? { y: 1.5, left: -0.03, all: true } : { y: 1.5 };
  return { y: 1.7, left: 0.21, near: Math.max(7.7, 14.5 / stage.cam.aspect) }; // beside the buttons, head still on the screen
}

// ---- the clock ----
const STEP = 1 / 60;
let last = 0;
let left = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = (now - last) / 1000;
  last = now;
  if (document.hidden) return;
  left = Math.min(left + Math.min(dt, 0.1), STEP * 4);
  input.poll();
  const m = state.match;
  if (m) {
    if (!state.paused && !state.hold)
      while (left >= STEP) {
        left -= STEP;
        if (party.twin) party.twin.step(STEP, input.read(0));
        else m.tick(STEP, [input.read(0), input.read(1)]);
      }
    else {
      left = 0;
      if (state.hold) m.frame(STEP, {});
    }
    party.twin?.flush();
    m.flush();
    hud.update();
    pads.update(m);
  } else {
    while (left >= STEP) {
      left -= STEP;
      room.tick(STEP);
      room.frame(STEP, look());
    }
    room.flush();
  }
  draw();
  if (!state.paused) quality.sample(dt);
}

// The code of a friend's game in the address, if there is one.
const invited = () => {
  const code = clean(location.hash.slice(1));
  return code.length === LONG && code === location.hash.slice(1).toUpperCase() ? code : '';
};
// a link opened in a page that is already running
addEventListener('hashchange', () => (invited() || unpack(location.hash)) && location.reload());

async function boot() {
  const gift = unpack(location.hash);
  shape();
  sound.mute(save.get('mute'));
  sound.load().then(() => sound.mute(save.get('mute')));
  stage.setTime(save.get('arena'), seed);
  room.show(gift ?? state.picks[0], 'quiet');
  if (gift) meet(gift);
  for (let i = 0; i < 400 && !room.f; i++) await wait(50);
  room.tick(STEP);
  room.frame(9);
  room.flush();
  await renderer.compileAsync?.(stage.scene, stage.cam);
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
  await wait(120);
  cover(false);
  sound.music('menu');
  if (gift) room.demo('mons');
  // opened from a friend's link: straight to their game
  const code = invited();
  if (code) {
    history.replaceState(null, '', location.pathname);
    party.join(code);
  }
}
if (typeof window !== 'undefined')
  window.game = { state, room, builder, stage, sound, input, maker, quality, party, start, fight, build, home, renderer, post };
boot();
