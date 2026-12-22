// Builds one of everything and prints sizes and times. node test/gen.mjs
import { buildMonster } from '../src/gen/build.js';
const base = { body: 'drake', head: 'dragon', heads: 1, arms: 'claws', tail: 'whip', back: 'spikes', skin: 'scales' };
const tries = [
  {},
  { heads: 3, head: 'serpent', back: 'collar', arms: 'saws' },
  { body: 'brute', head: 'bull', tail: 'whip', skin: 'fur', back: 'none', arms: 'fists' },
  { body: 'beast', head: 'lion', back: 'dragonwings', tail: 'snake', skin: 'fur' },
  { body: 'beast', head: 'eagle', back: 'featherwings', skin: 'fur' },
  { body: 'serpent', head: 'kraken', arms: 'tentacles', tail: 'fluke' },
  { body: 'drake', head: 'shark', arms: 'pincers', tail: 'club', back: 'shell' },
  { body: 'brute', head: 'wolf', heads: 2, tail: 'stinger', back: 'crystals' },
  { head: 'eagle', heads: 5, back: 'plates' },
  { body: 'beast', head: 'unicorn', back: 'featherwings', skin: 'fur' },
  { body: 'brute', head: 'fangs', tail: 'club', arms: 'fists', skin: 'earthlava' },
  { head: 'unicorn', heads: 5 },
  { head: 'fangs', heads: 3 },
];
for (const t of tries) {
  const r = { ...base, ...t };
  const m = buildMonster(r, 1);
  const bad = (a) => a.some((v) => !Number.isFinite(v));
  console.log(
    `${r.heads}x${r.head}/${r.body}/${r.arms}/${r.tail}/${r.back}`.padEnd(52),
    'bones',
    m.bones.length,
    'skin',
    m.skin.pos.length / 3,
    'tris',
    m.skin.idx.length / 3,
    'hard',
    m.hard.pos.length / 3,
    'soft',
    m.soft.pos.length / 3,
    'web',
    m.web.pos.length / 3,
    JSON.stringify(m.time),
    bad(m.skin.pos) || bad(m.skin.nor) || bad(m.hard.pos) || bad(m.soft.pos) || bad(m.soft.nor) ? 'NaN!' : ''
  );
}
