// A monster in a link: keep it, send it, open it on another device, keep it there, fight it. Also old links, broken links
// and a full shelf. Add "keep" to test the dist/ that is already there.
import { play } from './serve.mjs';
import { pack, unpack, guest } from '../src/net/gift.js';
import { PRESETS, PARTS, ORDER, randomMonster } from '../src/fight/catalog.js';

let bad = 0;
const check = (what, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'PROBLEM', what, ok ? '' : more, `(${Math.round(performance.now() / 1000)}s)`);
};

// ---- the text ----
const NAMES = [
  undefined,
  'Chompy',
  'Chompy!',
  'Mr. T-Rex (big)',
  "Zoë's 50% = _half_*",
  '🦄 a+b & c#d',
  'x'.repeat(40),
  '🦄'.repeat(20),
];
const lost = [...PRESETS, ...Array.from({ length: 400 }, randomMonster)]
  .flatMap((r) => NAMES.map((called) => guest({ ...r, called })))
  .map((r) => [r, pack(r)])
  .filter(([r, t]) => JSON.stringify(unpack(`#${t}`)) !== JSON.stringify(r) || !/^[\w%+=-]*[a-z]$/.test(t));
check('every monster comes out of its link the way it went in', !lost.length, JSON.stringify(lost[0]));

// Real links people may still have. Together they use every part there was when sending began: never change these lines.
const SENT = `
Chompy%21=1101-serpent-3-drake-saws-whip-collar-scales-venom-venom-regrow
0300-fangs-1-brute-fists-club-spikes-earthlava-ember-quake-rage
Zo%C3%AB+1=1002-unicorn-1-beast-claws-whip-featherwings-fur-sparkle-lightning-rage
0012-kraken-2-serpent-tentacles-fluke-none-slime-tide-ice-vanish
0030-shark-1-brute-pincers-fluke-shell-stone-storm-beam-thorns
1110-dragon-5-drake-claws-stinger-plates-lava-night-fire-thorns
1110-lion-1-beast-claws-snake-dragonwings-fur-sun-fire-regrow
1110-bull-1-brute-fists-whip-crystals-fur-moss-quake-rage
1110-wolf-1-beast-claws-whip-spikes-fur-frost-ice-rage
1110-eagle-1-beast-claws-whip-featherwings-fur-candy-beam-vanish
1110-eagle-1-beast-claws-whip-featherwings-fur-ash-beam-vanish`
  .trim()
  .split('\n');
const changed = SENT.filter((t) => pack(unpack(`#${t}`) ?? {}) !== t);
check('links sent long ago still bring the same monster', !changed.length, changed[0]);
const fair = (r) =>
  r === null || (ORDER.every((k) => Object.hasOwn(PARTS[k], r[k])) && Object.values(r.stars).every((n) => n <= 3));
const odd = [
  '',
  '#',
  '#BCDF',
  '#1101',
  '#=1101-x',
  '#%E0%A4=9999-constructor-9-__proto__-toString-1-2-3-4-5-6-7-8',
  '#<b>=1101-lion',
];
check('a broken link does no harm', odd.map(unpack).every(fair) && [null, 7, [], { head: 'valueOf' }].map(guest).every(fair));

// ---- the sender ----
const share = () => Object.defineProperty(navigator, 'share', { value: async (d) => void (window.sent = d), configurable: true });
const { page: A, context: home, log, another, close } = await play({ setup: [share], fresh: process.argv[2] !== 'keep' });
const awake = async (p) => {
  await p.waitForFunction(() => window.game?.room.f && !document.querySelector('#veil').classList.contains('on'));
  // only the photographs need drawing here, and it is slow without a graphics card
  await p.evaluate(() => {
    const { post } = window.game;
    const real = post.render.bind(post);
    post.render = (...a) => window.photo && real(...a);
  });
};
const settle = (p) => p.waitForFunction(() => window.game.room.f && !window.game.room.busy && !window.game.room.want);
const pick = async (p, name) => (await p.click(`.card:has-text("${name}")`), await settle(p));
const heart = (p) => p.evaluate(() => ((window.photo = true), document.querySelector('.heart').click(), (window.photo = false)));
const shelf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('monster-mixup') ?? '{}').mine ?? []);
const corners = (p) => p.locator('.corner:visible').count();
await awake(A);
await A.click('#one');
await settle(A);
await pick(A, 'Fire Cerberus');
check('no extra buttons on ready-made monsters', (await corners(A)) === 0);
await A.fill('.name', 'Barky!');
await heart(A);
await heart(A);
await pick(A, 'Quake Minotaur');
await heart(A);
check('the same monster is kept only once', (await shelf(A)).map((m) => m.head).join() === 'bull,wolf');
check('only the picked favorite has buttons', (await corners(A)) === 2 && (await A.locator('.corner').count()) === 4);
await pick(A, 'Barky!');
await A.click('.send:visible');
const sent = await A.evaluate(() => window.sent);
const text = new URL(sent.url).hash;
check('the share menu gets its name and its link', /Barky!/.test(sent.text) && unpack(text)?.called === 'Barky!', sent.url);

// a changed monster is another monster, also right after the first one was kept
for (const [less, more] of ['fast power', 'tough strong'].map((t) => t.split(' '))) {
  await A.click('.tab[data-k="stars"]');
  await A.click(`.give.${less} .less`);
  await A.click(`.give.${more} .more`);
  await A.click('.tab[data-k="mons"]');
  await heart(A);
}
const stars = (await shelf(A)).filter((m) => m.called === 'Barky!').map((m) => Object.values(m.stars).join(''));
check('changing the stars leaves the kept one alone', stars.join() === '2001,1011,1110', stars.join());

// the game is open twice: a link opens beside it
const tab = await home.newPage();
await tab.goto(A.url() + '#' + pack({ ...PRESETS[9], called: 'Inky' }));
await awake(tab);
await tab.click('#sheet .big:has-text("KEEP")');
await tab.close();
await A.click('.round.back');
await A.click('#sound');
const both = (await shelf(A)).map((m) => m.called ?? m.head).join();
check('two open games do not undo each other', both === 'Inky,Barky!,Barky!,bull,Barky!', both);

// ---- the friend ----
const { page: B, context } = await another({ hash: text });
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
await awake(B);
const now = () => B.evaluate(() => [window.game.room.f.recipe.head, window.game.state.picks[0].head, location.hash]);
const press = (t) => B.click(`#sheet .big:has-text("${t}")`);
const head = () => B.textContent('#sheet h2');
check('the link shows the monster', (await head()) === 'MEET Barky!' && (await now())[0] === 'wolf', await head());
await B.evaluate(() => (window.photo = true));
await press('KEEP');
const [kept] = await shelf(B);
check('KEEP IT keeps it, with a photo', kept?.called === 'Barky!' && kept.pic.length > 4000, JSON.stringify(kept)?.slice(0, 99));
check('and the link still works in another browser', (await now())[2] === text);
await B.evaluate(() => (window.photo = false));
await press('FIGHT');
await settle(B);
check('FIGHT IT starts with my own monster', (await now()).join() === 'serpent,serpent,');
await B.click('.go');
await settle(B);
check('against theirs', (await B.inputValue('.name')) === 'Barky!');
// no share menu here: the link is copied
await B.evaluate(() => delete navigator.share);
await B.click('.send:visible');
await B.waitForSelector('.card:has-text("LINK COPIED!")');
check('without a share menu it is copied', (await B.evaluate(() => navigator.clipboard.readText())).endsWith(text));
await B.click('.go');
await B.waitForFunction(() => window.game.state.match && !window.game.state.hold);
const names = await B.evaluate(() => [...document.querySelectorAll('#hud .nm')].map((n) => n.lastChild.textContent).join(' / '));
check('and the fight begins', names === 'Venom Hydra / Barky!', names);

// ---- a full shelf, and a link opened in a running game ----
const next = pack(PRESETS[2]);
await B.evaluate((t) => {
  const d = JSON.parse(localStorage.getItem('monster-mixup'));
  d.mine = Array.from({ length: 40 }, (_, i) => ({ ...d.mine[0], pic: '', called: `Nr ${i}`, id: i }));
  localStorage.setItem('monster-mixup', JSON.stringify(d));
  window.old = true;
  location.hash = t;
}, next);
await B.waitForFunction(() => !window.old && window.game?.room);
await awake(B);
check('a second link opens too', (await head()) === 'MEET Unicorn Monstrosity', await head());
await press('KEEP');
check('a full shelf says so', (await head()) === 'NO ROOM LEFT');
await press('OK');
check('and loses nothing', (await shelf(B)).length === 40 && (await head()).startsWith('MEET'));
await press('HOME');
await settle(B);
check('HOME brings back my own monster', (await now()).join() === 'serpent,serpent,', (await now()).join());
console.log(bad ? `${bad} PROBLEM` : 'monsters travel by link', '|', log.length, 'messages');
await close();
process.exit(bad || log.length ? 1 : 0);
