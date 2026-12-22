// Two devices. node test/apart.mjs fight: find each other, build, fight, pause, look away, fight again.
// node test/apart.mjs leave: friends who leave, vanish, or come by link. Add --pictures to photograph the screens.
// Runs its own copy of the service that introduces them, so it needs no internet.
import { PeerServer } from 'peer';
import { play } from './serve.mjs';

const service = await new Promise((ok) => PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, ok));
const setup = [
  (port) => (window.mixupService = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } }),
  service.address().port,
];
const pictures = process.argv.includes('--pictures');
const part = process.argv[2] ?? 'fight';
const { page: A, log, another, close } = await play({ setup, fresh: !process.argv.includes('keep') });
const { page: B } = await another({ w: 844, h: 390 });
let bad = 0;
const check = (what, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'PROBLEM', what, more, `(${Math.round(performance.now() / 1000)}s)`);
};
const both = (fn, ...a) => Promise.all([A, B].map((p) => fn(p, ...a)));
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 45000 });
const open = (p) => until(p, () => !document.querySelector('#veil').classList.contains('on'));
const says = (p, text) => until(p, (t) => document.querySelector('#sheet.on h2')?.textContent.startsWith(t), text);
const quiet = (p) => until(p, () => !document.querySelector('#sheet.on'));
const press = (p, text) => p.click(`#sheet .big:has-text("${text}")`);
const building = (p) => until(p, () => window.game?.state.mode === 'build' && window.game.room.f && !window.game.room.busy);
const fighting = async (p) => {
  await until(p, () => window.game.state.mode === 'fight' && !window.game.state.hold && window.game.state.match);
  await open(p);
};
const code = async (p) => {
  await p.click('#two');
  await press(p, 'GET A CODE');
  await p.waitForSelector('div.code');
  return p.evaluate(() => document.querySelector('div.code').textContent);
};
const shot = (n) => pictures && both((p) => p.screenshot({ path: `shots/apart-${n}-${p === A ? 'a' : 'b'}.jpg`, type: 'jpeg' }));

await both(open);
// Drawing two games at once is slow without a graphics card, and the other tests look at the drawing.
const blind = (p) => pictures || p.evaluate(() => void (window.game.post.render = () => {}));
await both(blind);
if (part === 'fight') await fight();
else await leave();
console.log(bad ? `${bad} PROBLEM` : 'two devices work', '|', log.length, 'messages');
await close();
process.exit(bad || log.length ? 1 : 0);

async function fight() {
  // ---- a wrong code, then the right one ----
  const word = await code(A);
  await B.click('#two');
  await press(B, 'TYPE A CODE');
  await B.fill('input.code', word === 'BBBB' ? 'CCCC' : 'BBBB');
  await press(B, 'JOIN');
  await says(B, 'NOBODY');
  check('a wrong code says so', true);
  await B.fill('input.code', word.toLowerCase());
  await press(B, 'JOIN');
  await both(building);
  check('two devices find each other', true);

  // ---- both build at once ----
  await A.click('.card:has-text("Quake Minotaur")');
  await B.click('.card:has-text("Fire Lion Hydra")');
  await both(building);
  await A.click('.go');
  await says(A, 'WAITING');
  await until(B, () => window.game.builder.who.textContent.includes('READY'));
  await shot('build');
  await B.click('.go');
  await both(fighting);
  const names = await both((p) => p.evaluate(() => window.game.state.match.f.map((f) => f.name).join(' / ')));
  check('both see the same two monsters', names[0] === names[1] && names[0] === 'Quake Minotaur / Fire Lion Hydra', names[0]);
  await B.evaluate(() => window.game.party.twin.skip());
  await both((p) => until(p, () => window.game.state.match.phase === 'fight'));

  // ---- each device moves its own monster, and both see it ----
  for (const [p, me] of [
    [A, 0],
    [B, 1],
  ]) {
    const hit = both((q) => until(q, (i) => window.game.state.match.f[i].state === 'attack', me));
    const b = await p.locator('.hit.head').boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await hit;
    await both((q) => until(q, (i) => window.game.state.match.f[i].state === 'free', me));
  }
  check('each device moves its own monster', true);
  await shot('fight');
  const you = await both((p) =>
    p.evaluate(() => [...document.querySelectorAll('.side')].findIndex((s) => s.querySelector('.nm em')))
  );
  check('YOU is on the right monster', you[0] === 0 && you[1] === 1);

  // ---- pause from one, carry on from the other ----
  await B.click('.pause');
  await both((p) => says(p, 'PAUSED'));
  await press(A, 'KEEP');
  await both(quiet);
  check('pause and carry on, from either side', true);

  // ---- one looks at another app ----
  const away = (p, yes) =>
    p.evaluate((yes) => {
      Object.defineProperty(document, 'hidden', { value: yes, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, yes);
  await away(B, true);
  await says(A, 'YOUR FRIEND IS BUSY');
  check('no carrying on without your friend', (await A.locator('#sheet .big:has-text("KEEP")').count()) === 0);
  await away(B, false);
  await says(A, 'PAUSED');
  await press(B, 'KEEP');
  await both(quiet);

  // ---- to the end, and again ----
  await A.evaluate(() => {
    const m = window.game.state.match;
    m.f[0].wins = 1;
    m.f[1].hp = 0;
  });
  await both((p) => until(p, () => window.game.state.match?.over));
  await shot('over');
  const ends = await both((p) => p.evaluate(() => document.querySelector('#sheet h2').textContent));
  check('both see the same winner', ends[0] === ends[1], ends[0]);
  await press(B, 'AGAIN');
  await both((p) =>
    until(p, () => window.game.state.match && !window.game.state.match.over && window.game.state.match.round === 1)
  );
  await both(fighting);
  check('fight again, asked by the second device', true);
  await A.evaluate(() => window.game.party.twin.skip());
  await B.click('.pause');
  await both((p) => says(p, 'PAUSED'));
  await press(A, 'NEW MONSTERS');
  await both(building);
  check('new monsters on both', true);
}

async function leave() {
  // ---- one leaves while the other waits ----
  const first = await code(A);
  await B.click('#two');
  await press(B, 'TYPE A CODE');
  await B.fill('input.code', first);
  await press(B, 'JOIN');
  await both(building);
  await A.click('.card:has-text("Quake Minotaur")');
  await building(A);
  await A.click('.go');
  await says(A, 'WAITING');
  await until(B, () => window.game.state.picks[0]?.head === 'bull');
  await B.click('.round.back');
  await says(A, 'YOUR FRIEND LEFT');
  await press(A, 'OK');
  await both((p) => until(p, () => window.game.state.mode === 'title' && !window.game.party.on));
  const mine = await both((p) => p.evaluate(() => window.game.state.picks[0].head));
  check('each keeps its own monster', mine[0] === 'bull' && mine[1] === 'serpent', mine.join(' '));

  // ---- by link ----
  const next = await code(A);
  await B.evaluate((c) => void (location.hash = c), next); // the game notices by itself
  await both(building);
  check('a link goes straight to the game', (await B.evaluate(() => location.hash)) === '');
  // the page is closed without a goodbye
  await B.context().close();
  await says(A, 'YOUR FRIEND LEFT').catch(() => says(A, 'LOST'));
  check('a vanished friend is noticed', true);

  // ---- and one device still works ----
  await press(A, 'OK');
  await A.click('#one');
  await building(A);
  check('one player afterwards', await A.evaluate(() => !window.game.party.on && !!window.game.builder.o.first));
}
