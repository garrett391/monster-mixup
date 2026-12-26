// The game on the home screen of an iPhone: a copied link goes on the shelf there, and nobody else sees a button for it.
// Add "keep" to test the dist/ that is already there.
import { play } from './serve.mjs';
import { pack, find } from '../src/net/gift.js';
import { PRESETS } from '../src/fight/catalog.js';

let bad = 0;
const check = (what, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'PROBLEM', what, ok ? '' : more, `(${Math.round(performance.now() / 1000)}s)`);
};
const linkTo = (i, called) => `https://example.com/monster-mixup/#${pack({ ...PRESETS[i], called })}`;

const said = `Can your monster beat Bo Bo!? ${linkTo(3, 'Bo Bo!')} 😀`;
check('a monster is found in the middle of a message', find(said)?.called === 'Bo Bo!');
check(
  'nothing is found where there is none',
  ['', 'hi', 'we are #1!', 'https://a.b/#BCDF', '# #'].every((t) => find(t) === null)
);

// Pretends to be opened from the icon when the address says so. window.copied is what the phone would hand over.
const phone = () => {
  if (location.hash !== '#from-the-icon') return;
  Object.defineProperty(navigator, 'standalone', { value: true });
  const read = async () => {
    if (window.copied === undefined) throw new DOMException('tapped away', 'NotAllowedError');
    return window.copied.map(([type, text]) => ({ types: [type], getType: async () => new Blob([text]) }));
  };
  Object.defineProperty(navigator, 'clipboard', { value: { read, writeText: async () => {} } });
};
const { page: A, log, another, close } = await play({ setup: [phone], fresh: process.argv[2] !== 'keep' });
const { page: B } = await another({ hash: '#from-the-icon' });
const settle = (p) => p.waitForFunction(() => window.game.room.f && !window.game.room.busy && !window.game.room.want);
await Promise.all(
  [A, B].map(async (p) => {
    await p.waitForFunction(() => window.game?.room.f && !document.querySelector('#veil').classList.contains('on'));
    // only the photographs need drawing here, and it is slow without a graphics card
    await p.evaluate(() => {
      const { post, builder } = window.game;
      const real = post.render.bind(post);
      let photo = false;
      post.render = (...a) => photo && real(...a);
      const take = builder.portrait;
      builder.portrait = () => {
        photo = true;
        const picture = take();
        photo = false;
        return picture;
      };
    });
    await p.click('#one');
    await settle(p);
  })
);
check('no button in a browser', (await A.locator('.slot').count()) === 0);

const shelf = () => B.evaluate(() => JSON.parse(localStorage.getItem('monster-mixup') ?? '{}').mine ?? []);
const names = async () => (await shelf()).map((m) => m.called).join();
const cells = () => B.$$eval('.grid .cell > :first-child', (all) => all.map((c) => c.className));
const copy = (...c) => B.evaluate((c) => (window.copied = c), c);
const photo = (name) =>
  B.waitForFunction(
    (n) => JSON.parse(localStorage.getItem('monster-mixup') ?? '{}').mine?.find((m) => m.called === n)?.pic?.length > 4000,
    name
  );
const lit = () => B.$$eval('.card[aria-pressed="true"]', (all) => all.map((c) => c.lastChild.textContent).join());
const title = () => B.evaluate(() => document.querySelector('#sheet.on h2')?.textContent ?? '');
check('one button from the icon', (await cells()).filter((c) => c === 'slot').length === 1);

const sizes = await B.$$eval('.grid .cell > :first-child', (all) => all.map((c) => Math.round(c.getBoundingClientRect().height)));
check('the button is the size of a card', new Set(sizes).size === 1, sizes.join());

await B.click('.slot');
await B.waitForTimeout(300);
check('tapping the bubble away changes nothing', (await title()) === '' && (await shelf()).length === 0);

await copy(['text/plain', said]);
await B.click('.slot');
await photo('Bo Bo!');
check('a pasted message brings the monster, with its photo', (await names()) === 'Bo Bo!');
check('it is picked and on show', (await lit()) === 'Bo Bo!' && (await B.inputValue('.name')) === 'Bo Bo!', await lit());
check('the button comes after the favorites', (await cells()).indexOf('slot') === 1);

await copy(['text/uri-list', linkTo(5, 'Zed')]);
await B.click('.slot');
await photo('Zed');
check('a link copied as a link only works too', (await names()) === 'Zed,Bo Bo!', await names());

// picked something else before the photograph
await copy(['text/plain', linkTo(7, 'Quick')]);
await B.evaluate(() => {
  document.querySelector('.slot').click();
  setTimeout(() => [...document.querySelectorAll('.card')].find((c) => c.textContent === 'Zed').click(), 30);
});
await B.waitForFunction(() => window.game.builder.r.called === 'Zed');
await settle(B);
await B.waitForTimeout(1600);
const quick = (await shelf()).find((m) => m.called === 'Quick');
check('one they moved on from is kept, without a photo of another', quick && !quick.pic, JSON.stringify(quick)?.slice(0, 90));
check(
  'and it wears a picture of its head',
  (await B.locator('.card:has-text("Quick") .pic').getAttribute('style')).includes('%')
);

// thrown out before the photograph
await copy(['text/plain', linkTo(8, 'Gone')]);
await B.evaluate(() => {
  document.querySelector('.slot').click();
  setTimeout(() => document.querySelector('.bin').click(), 30);
});
await B.waitForFunction(() => window.game.builder.r.called === 'Gone');
await settle(B);
await B.waitForTimeout(1600);
check('one they threw out stays away', !(await names()).includes('Gone'), await names());

await copy(['text/plain', said]);
await B.click('.slot');
await B.waitForFunction(() => window.game.builder.r.called === 'Bo Bo!');
const again = await shelf();
check('the same one twice is one, and keeps its photo', again.length === 3 && again[0].pic?.length > 4000, again.length);

await copy(['text/plain', 'see you at 5 #fun']);
await B.click('.slot');
await B.waitForSelector('#sheet.on');
check('without a monster it says how', (await title()) === 'NO MONSTER THERE', await title());
await B.click('#sheet .big');

await B.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('monster-mixup'));
  d.mine = Array.from({ length: 40 }, (_, i) => ({ ...d.mine[0], pic: '', called: `Nr ${i}`, id: i }));
  localStorage.setItem('monster-mixup', JSON.stringify(d));
});
await copy(['text/plain', linkTo(4, 'Forty-one')]);
await B.click('.slot');
await B.waitForSelector('#sheet.on');
check('a full shelf says so and loses nothing', (await title()) === 'NO ROOM LEFT' && (await shelf()).length === 40);
await B.click('#sheet .big');
await settle(B);
check('and the monster can fight all the same', (await B.inputValue('.name')) === 'Forty-one');
await B.click('.go');
await B.waitForFunction(() => window.game.state.step === 1);
check('it does', (await B.evaluate(() => window.game.state.picks[0].called)) === 'Forty-one');

console.log(bad ? `${bad} PROBLEM` : 'a copied link works from the icon', '|', log.length, 'messages');
await close();
process.exit(bad || log.length ? 1 : 0);
