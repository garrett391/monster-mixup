// Everything a monster can be made of: names, what each part is good for, and how the pieces make a title.
// Numbers are points of strong, fast, tough and power.
const P = (name, s = 0, f = 0, t = 0, p = 0, x = {}) => ({ name, s, f, t, p, ...x });

export const PARTS = {
  head: {
    dragon: P('Dragon', 0, 0, 0, 1),
    serpent: P('Cobra', 0, 1),
    lion: P('Lion', 1),
    wolf: P('Wolf', 0, 1),
    shark: P('Shark', 1),
    bull: P('Bull', 1),
    eagle: P('Eagle', 0, 1),
    kraken: P('Kraken', 0, 0, 1),
    unicorn: P('Unicorn', 0, 0, 0, 1),
    fangs: P('Big fangs', 1),
  },
  heads: { 1: P('One head', 0, 1), 2: P('Two heads'), 3: P('Three heads', 0, 0, 0, 1), 5: P('Five heads', 0, -1, 0, 2) },
  body: {
    drake: P('Dino', 1, 1, 1, 1),
    brute: P('Giant', 2, 0, 2, 0),
    beast: P('Beast', 1, 2, 1, 0),
    serpent: P('Snake', 0, 1, 1, 2),
  },
  arms: {
    claws: P('Claws', 0, 1),
    fists: P('Fists', 1),
    pincers: P('Pincers', 0, 0, 1),
    saws: P('Saw arms', 1),
    tentacles: P('Tentacles', 0, 0, 0, 1),
  },
  tail: {
    whip: P('Whip', 0, 1),
    club: P('Club', 1),
    stinger: P('Stinger', 0, 0, 0, 1),
    snake: P('Snake', 0, 0, 0, 1),
    fluke: P('Fish', 0, 0, 1),
  },
  back: {
    none: P('Nothing', 0, 1),
    spikes: P('Spikes', 1),
    plates: P('Plates', 0, 0, 1),
    shell: P('Shell', 0, -1, 2),
    collar: P('Spike collar', 0, 0, 0, 1),
    dragonwings: P('Bat wings', 0, 1),
    featherwings: P('Bird wings', 0, 1),
    crystals: P('Crystals', 0, 0, 0, 1),
  },
  skin: {
    scales: P('Scales'),
    fur: P('Fur', 0, 1),
    stone: P('Stone', 0, -1, 2),
    lava: P('Lava', 0, 0, 0, 1),
    earthlava: P('Earth + lava', 1, -1, 1),
    slime: P('Slime', 0, 1),
  },
  color: {
    venom: P('Venom'),
    ember: P('Fire red'),
    tide: P('Ocean'),
    sun: P('Gold'),
    moss: P('Jungle'),
    storm: P('Storm'),
    frost: P('Ice'),
    night: P('Shadow'),
    candy: P('Candy'),
    ash: P('Ash'),
    sparkle: P('Sparkle'),
  },
  power: {
    venom: P('Venom seekers', 0, 0, 0, 0, { word: 'Venom' }),
    fire: P('Fire breath', 0, 0, 0, 0, { word: 'Fire' }),
    ice: P('Ice breath', 0, 0, 0, 0, { word: 'Ice' }),
    lightning: P('Lightning', 0, 0, 0, 0, { word: 'Thunder' }),
    beam: P('Laser', 0, 0, 0, 0, { word: 'Laser' }),
    quake: P('Earthquake', 0, 0, 0, 0, { word: 'Quake' }),
  },
  secret: { vanish: P('Vanish'), regrow: P('Heal'), thorns: P('Ouch skin'), rage: P('Rage') },
};
export const ORDER = ['head', 'heads', 'body', 'arms', 'tail', 'back', 'skin', 'color', 'power', 'secret'];
export const TABS = {
  head: 'Head',
  heads: 'How many',
  body: 'Body',
  arms: 'Arms',
  tail: 'Tail',
  back: 'Back',
  skin: 'Skin',
  color: 'Color',
  power: 'Power',
  secret: 'Secret',
};
// Heads without recordings of their own borrow: the unicorn is a high griffin scream with a horse's snort.
export const BORROW = {
  unicorn: { roar: 'eagle', attack: 'bull', hurt: 'eagle', pitch: 1.16 },
  fangs: { roar: 'dragon', attack: 'lion', hurt: 'bull', pitch: 0.88 },
};
export const POWER_COLOR = {
  venom: '#8dff2e',
  fire: '#ff8a2a',
  ice: '#8fe4ff',
  lightning: '#a9c8ff',
  beam: '#ff3048',
  quake: '#ffb65a',
};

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
// Ready-made monsters. The first is the one on the title screen.
export const PRESETS = [
  M({
    head: 'serpent',
    heads: 3,
    body: 'drake',
    arms: 'saws',
    tail: 'whip',
    back: 'collar',
    color: 'venom',
    power: 'venom',
    secret: 'regrow',
    stars: { s: 1, f: 1, t: 0, p: 1 },
  }),
  // dreamed up by two young monster makers
  M({
    head: 'fangs',
    body: 'brute',
    arms: 'fists',
    tail: 'club',
    back: 'spikes',
    skin: 'earthlava',
    color: 'ember',
    power: 'quake',
    secret: 'rage',
    stars: { s: 0, f: 3, t: 0, p: 0 }, // as strong as can be already, so the stars make it quick
  }),
  M({
    head: 'unicorn',
    body: 'beast',
    arms: 'claws',
    tail: 'whip',
    back: 'featherwings',
    skin: 'fur',
    color: 'sparkle',
    power: 'lightning',
    secret: 'rage',
    stars: { s: 1, f: 0, t: 0, p: 2 },
  }),
  M({
    head: 'lion',
    heads: 3,
    body: 'serpent',
    arms: 'claws',
    tail: 'whip',
    back: 'spikes',
    color: 'ember',
    power: 'fire',
    secret: 'rage',
  }),
  M({
    head: 'eagle',
    body: 'beast',
    arms: 'claws',
    tail: 'whip',
    back: 'featherwings',
    skin: 'fur',
    color: 'sun',
    power: 'lightning',
    secret: 'vanish',
  }),
  M({
    head: 'bull',
    body: 'brute',
    arms: 'fists',
    tail: 'whip',
    back: 'none',
    skin: 'fur',
    color: 'ember',
    power: 'quake',
    secret: 'rage',
    stars: { s: 1, f: 1, t: 1, p: 0 },
  }),
  M({
    head: 'wolf',
    heads: 3,
    body: 'beast',
    arms: 'claws',
    tail: 'snake',
    back: 'spikes',
    skin: 'fur',
    color: 'night',
    power: 'fire',
    secret: 'rage',
  }),
  M({
    head: 'lion',
    body: 'beast',
    arms: 'claws',
    tail: 'snake',
    back: 'dragonwings',
    skin: 'fur',
    color: 'sun',
    power: 'fire',
    secret: 'regrow',
  }),
  M({
    head: 'dragon',
    body: 'drake',
    arms: 'claws',
    tail: 'club',
    back: 'dragonwings',
    skin: 'lava',
    color: 'ember',
    power: 'fire',
    secret: 'rage',
  }),
  M({
    head: 'kraken',
    body: 'serpent',
    arms: 'tentacles',
    tail: 'fluke',
    back: 'none',
    skin: 'slime',
    color: 'tide',
    power: 'ice',
    secret: 'regrow',
  }),
  M({
    head: 'shark',
    body: 'brute',
    arms: 'pincers',
    tail: 'fluke',
    back: 'shell',
    skin: 'slime',
    color: 'storm',
    power: 'beam',
    secret: 'thorns',
  }),
  M({
    head: 'dragon',
    heads: 5,
    body: 'drake',
    arms: 'claws',
    tail: 'stinger',
    back: 'plates',
    color: 'night',
    power: 'lightning',
    secret: 'thorns',
  }),
];

const KEYS = ['s', 'f', 't', 'p'];
export function stats(r) {
  const o = { s: 1, f: 1, t: 1, p: 1 };
  for (const k of ORDER) {
    const q = PARTS[k][r[k]];
    if (q) for (const n of KEYS) o[n] += q[n] ?? 0;
  }
  for (const n of KEYS) o[n] = Math.max(1, Math.min(8, o[n] + (r.stars?.[n] ?? 0)));
  return o;
}

// Lion + three heads = Lion Hydra. Eagle + beast + bird wings = Griffin. Everything gets its own name.
export function title(r) {
  const h = r.head === 'fangs' ? 'Fang' : PARTS.head[r.head].name,
    w = PARTS.power[r.power].word;
  const n = Number(r.heads);
  const wing = r.back === 'dragonwings' || r.back === 'featherwings';
  if (r.head === 'fangs' && r.body === 'brute' && r.skin === 'earthlava' && r.power === 'quake') return 'Earthquake Maximum';
  if (r.head === 'unicorn' && r.body === 'beast' && r.back === 'featherwings' && r.power === 'lightning')
    return 'Unicorn Monstrosity';
  let base;
  if (r.head === 'wolf' && n === 3 && r.body === 'beast') base = 'Cerberus';
  else if (r.head === 'eagle' && r.body === 'beast' && n === 1 && r.back === 'featherwings') base = 'Griffin';
  else if (r.head === 'bull' && r.body === 'brute' && n === 1) base = 'Minotaur';
  else if (r.head === 'lion' && r.body === 'beast' && r.tail === 'snake') base = n > 1 ? 'Hydra Chimera' : 'Chimera';
  else if (n >= 2) base = r.head === 'serpent' ? 'Hydra' : `${h} Hydra`;
  else if (r.body === 'serpent') base = r.head === 'serpent' ? 'Naga' : `${h} Naga`;
  else if (r.body === 'brute') base = `${h} Giant`;
  else if (r.body === 'beast') base = wing ? `Winged ${h}` : `${h} Beast`;
  else base = r.head === 'dragon' ? (wing ? 'Dragon' : 'Drake') : `${h} Dragon`;
  return `${w} ${base}`;
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomMonster() {
  const r = {};
  for (const k of ORDER) r[k] = pick(Object.keys(PARTS[k]));
  r.heads = pick([1, 1, 1, 2, 3, 3, 5]);
  r.stars = { s: 0, f: 0, t: 0, p: 0 };
  for (let i = 0; i < 3; i++) r.stars[pick(KEYS)]++;
  return r;
}
// Whatever comes in, a monster that can be built comes out.
export function tidy(r) {
  const o = M({});
  for (const k of ORDER) if (r && Object.hasOwn(PARTS[k], r[k])) o[k] = k === 'heads' ? Number(r[k]) : r[k];
  if (r?.stars) {
    let left = 3;
    for (const n of KEYS) {
      const v = Math.max(0, Math.min(left, Math.floor(Number(r.stars[n]) || 0)));
      o.stars[n] = v;
      left -= v;
    }
  }
  return o;
}
