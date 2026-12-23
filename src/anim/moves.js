// Stances and moves. Every move is a short list of keys on the puppet's dials: wind up, strike, follow through, settle.
// Times are seconds. hz is how hard the body chases the key (3 easy, 11 a snap); damp under 0.7 overshoots a little.
// twist and turn: positive brings the right shoulder forward. lean: positive rocks back.

// ---- standing -----------------------------------------------------------------------------------------------------
const STANCE = {
  drake: { lean: -5, py: -0.05, px: 0.02, tu: -4, tc: 8, hz: 2.4 },
  brute: { lean: -12, py: -0.05, px: 0.02, hx: 0.02, hy: -0.04, tu: -12, tc: 10, hz: 2.3 },
  beast: { lean: 0, py: -0.02, hx: 0.0, hy: 0.04, tu: -26, tc: 46, hz: 2.6 },
  serpent: { lean: -3, py: 0, hx: -0.02, hy: 0.02, hz: 2.0 },
};
const HOLD = {
  claws: { rx: 0.44, ry: -0.44, rz: 0.14, lx: 0.52, ly: -0.36, lz: 0.14, rp: -26, lp: -22, rg: 0.3, lg: 0.3 },
  fists: { rx: 0.46, ry: -0.6, rz: 0.24, lx: 0.56, ly: -0.5, lz: 0.2, rg: 0.9, lg: 0.9 },
  pincers: { rx: 0.6, ry: -0.24, rz: 0.22, lx: 0.68, ly: -0.12, lz: 0.2, rg: 0.55, lg: 0.55, rp: 24, lp: 24 },
  tentacles: { rx: 0.42, ry: -0.46, rz: 0.52, lx: 0.5, ly: -0.34, lz: 0.5 },
  saws: { rx: 0.46, ry: -0.34, rz: 0.4, lx: 0.52, ly: -0.26, lz: 0.38, rg: 0.4, lg: 0.4 },
};
export function stance(r) {
  return { ...STANCE[r.body], ...HOLD[r.arms] };
}

const K = (t, hz, damp, set) => ({ t, hz, damp, set });
// Carry a pose from key to key, so each key only says what changes.
function build(time, keys, o = {}) {
  let acc = {};
  const out = keys.map((k) => {
    acc = k.rest ? {} : { ...acc, ...k.set };
    return { ...k, set: k.rest ? {} : acc };
  });
  return { time, keys: out, hits: [], cues: [], push: [], ...o };
}
const rest = (t, hz = 2.8, damp = 0.85) => ({ t, hz, damp, set: {}, rest: true });

// ---- arms: a chain of three ---------------------------------------------------------------------------------------
const both = (o) => {
  const r = {};
  for (const [k, v] of Object.entries(o)) {
    r['r' + k] = v;
    r['l' + k] = v;
  }
  return r;
};
const slam = (o = {}) =>
  build(
    0.92,
    [
      K(0, 3.8, 0.85, {
        lean: 24,
        px: -0.16,
        py: 0.03,
        ...both({ x: -0.12, y: 1.0, z: 0.3, g: o.grip ?? 0, p: 20 }),
        hx: -0.12,
        hy: 0.08,
        jaw: 26,
        wing: 0.8,
      }),
      K(0.3, 11, 0.62, { lean: -10, px: 0.22, ...both({ x: 0.8, y: 0.62, z: 0.12 }) }),
      K(0.36, 12, 0.6, {
        lean: -40,
        px: 0.44,
        py: -0.26,
        ...both({ x: 0.92, y: -0.42, z: 0.02, g: o.grip ?? 0.8, p: -14 }),
        hx: 0.1,
        hy: -0.1,
        jaw: 34,
      }),
      K(0.52, 4.2, 0.8, { lean: -36, px: 0.4, py: -0.22 }),
      rest(0.66, 2.6),
    ],
    {
      hits: [{ t0: 0.36, t1: 0.48, part: 'arms', reach: o.reach ?? 1.0, dmg: 11, push: 5.2, stun: 0.42, heavy: true, lift: 0 }],
      cues: [
        { t: 0.24, s: 'whoosh_big' },
        { t: 0.38, s: 'thud', shake: 0.5, dust: true },
      ],
      push: [{ t: 0.28, v: 3.4, d: 0.16 }],
    }
  );

const ARMS = {
  claws: [
    build(
      0.58,
      [
        K(0, 4.6, 0.8, {
          twist: -36,
          lean: 9,
          px: -0.1,
          py: -0.06,
          rx: -0.22,
          ry: 0.82,
          rz: 0.66,
          rg: 0,
          rp: 24,
          lx: 0.72,
          ly: -0.1,
          hx: -0.06,
          jaw: 8,
        }),
        K(0.17, 11, 0.62, { twist: 8, lean: -8, px: 0.16, rx: 0.86, ry: 0.6, rz: 0.34, jaw: 18 }),
        K(0.22, 12, 0.6, {
          twist: 44,
          lean: -21,
          px: 0.3,
          py: -0.13,
          rx: 0.94,
          ry: -0.22,
          rz: -0.24,
          rg: 0.85,
          rp: -18,
          lx: 0.0,
          ly: -0.42,
          lz: 0.5,
          jaw: 22,
        }),
        K(0.34, 4.0, 0.8, { twist: 46, rx: 0.46, ry: -0.72, rz: -0.34 }),
        rest(0.44, 3),
      ],
      {
        hits: [{ t0: 0.21, t1: 0.33, part: 'arm', reach: 1, dmg: 5.5, push: 2.2, stun: 0.26 }],
        cues: [{ t: 0.15, s: 'whoosh' }],
        push: [{ t: 0.14, v: 2.6, d: 0.14 }],
      }
    ),
    build(
      0.56,
      [
        K(0, 5.4, 0.8, {
          twist: 34,
          lean: 6,
          px: -0.04,
          lx: -0.18,
          ly: 0.7,
          lz: 0.72,
          lg: 0,
          lp: 24,
          rx: 0.5,
          ry: -0.3,
          jaw: 10,
        }),
        K(0.15, 11, 0.62, { twist: -6, lean: -10, px: 0.2, lx: 0.88, ly: 0.52, lz: 0.34, jaw: 20 }),
        K(0.2, 12, 0.6, {
          twist: -42,
          lean: -22,
          px: 0.32,
          py: -0.13,
          lx: 0.94,
          ly: -0.26,
          lz: -0.24,
          lg: 0.85,
          lp: -18,
          rx: 0.0,
          ry: -0.42,
          rz: 0.5,
        }),
        K(0.32, 4.0, 0.8, { twist: -44, lx: 0.46, ly: -0.72, lz: -0.34 }),
        rest(0.42, 3),
      ],
      {
        hits: [{ t0: 0.19, t1: 0.31, part: 'arm', side: -1, reach: 1, dmg: 5.5, push: 2.4, stun: 0.28 }],
        cues: [{ t: 0.13, s: 'whoosh' }],
        push: [{ t: 0.12, v: 2.6, d: 0.14 }],
      }
    ),
    slam(),
  ],
  fists: [
    build(
      0.54,
      [
        K(0, 5.0, 0.8, {
          twist: -34,
          lean: 2,
          px: -0.08,
          rx: 0.06,
          ry: -0.04,
          rz: 0.36,
          rg: 1,
          rp: 6,
          lx: 0.66,
          ly: 0.02,
          lz: 0.1,
          jaw: 6,
        }),
        K(0.16, 13, 0.6, {
          twist: 40,
          lean: -18,
          px: 0.32,
          py: -0.1,
          rx: 1.0,
          ry: 0.1,
          rz: -0.12,
          rp: 0,
          lx: 0.2,
          ly: -0.2,
          jaw: 20,
        }),
        K(0.27, 4.4, 0.8, { rx: 0.7, ry: -0.1 }),
        rest(0.36, 3),
      ],
      {
        hits: [{ t0: 0.17, t1: 0.27, part: 'arm', reach: 1, dmg: 5.2, push: 2.8, stun: 0.27 }],
        cues: [{ t: 0.13, s: 'whoosh' }],
        push: [{ t: 0.13, v: 3.0, d: 0.13 }],
      }
    ),
    build(
      0.62,
      [
        K(0, 4.8, 0.8, { twist: 40, lean: 4, px: -0.06, lx: -0.12, ly: 0.06, lz: 0.8, lg: 1, rx: 0.5, ry: -0.1, jaw: 8 }),
        K(0.17, 8.6, 0.7, { twist: 6, px: 0.18, lx: 0.6, ly: 0.18, lz: 0.62 }),
        K(0.23, 8.8, 0.62, {
          twist: -48,
          lean: -16,
          px: 0.32,
          py: -0.1,
          lx: 0.94,
          ly: 0.16,
          lz: -0.36,
          rx: 0.1,
          ry: -0.3,
          rz: 0.4,
          jaw: 22,
        }),
        K(0.34, 4.2, 0.8, { lx: 0.5, lz: -0.5 }),
        rest(0.44, 3),
      ],
      {
        hits: [{ t0: 0.22, t1: 0.33, part: 'arm', side: -1, reach: 1, dmg: 6.1, push: 3.0, stun: 0.3 }],
        cues: [{ t: 0.16, s: 'whoosh' }],
        push: [{ t: 0.15, v: 3.0, d: 0.14 }],
      }
    ),
    slam({ grip: 1 }),
  ],
  pincers: [
    build(
      0.64,
      [
        K(0, 4.4, 0.8, { twist: -36, lean: 8, px: -0.12, rx: 0.02, ry: 0.1, rz: 0.42, rg: 0, rp: 20, lx: 0.6, jaw: 6 }),
        K(0.2, 12, 0.62, { twist: 40, lean: -20, px: 0.34, py: -0.12, rx: 1.0, ry: 0.06, rz: -0.12, rp: 4 }),
        K(0.27, 14, 0.7, { rg: 1.1 }),
        K(0.38, 4.2, 0.8, { rx: 0.8, ry: 0.2, twist: 24 }),
        rest(0.48, 3),
      ],
      {
        hits: [{ t0: 0.24, t1: 0.35, part: 'arm', reach: 1.12, dmg: 7, push: 1.8, stun: 0.32 }],
        cues: [
          { t: 0.17, s: 'whoosh' },
          { t: 0.28, s: 'snap' },
        ],
        push: [{ t: 0.17, v: 2.8, d: 0.14 }],
      }
    ),
    build(
      0.62,
      [
        K(0, 4.8, 0.8, { twist: 36, lean: 6, px: -0.06, lx: 0.02, ly: 0.16, lz: 0.44, lg: 0, lp: 20, jaw: 6 }),
        K(0.18, 12, 0.62, { twist: -40, lean: -20, px: 0.34, py: -0.12, lx: 1.0, ly: 0.02, lz: -0.12, lp: 4 }),
        K(0.25, 14, 0.7, { lg: 1.1 }),
        K(0.36, 4.2, 0.8, { lx: 0.8, ly: 0.2, twist: -24 }),
        rest(0.46, 3),
      ],
      {
        hits: [{ t0: 0.22, t1: 0.33, part: 'arm', side: -1, reach: 1.12, dmg: 7, push: 2.0, stun: 0.32 }],
        cues: [
          { t: 0.15, s: 'whoosh' },
          { t: 0.26, s: 'snap' },
        ],
        push: [{ t: 0.15, v: 2.8, d: 0.14 }],
      }
    ),
    build(
      0.9,
      [
        K(0, 3.8, 0.85, { lean: 16, px: -0.18, ...both({ x: 0.25, y: 0.2, z: 0.95, g: 0, p: 10 }), jaw: 24, hx: -0.1 }),
        K(0.3, 12, 0.6, { lean: -26, px: 0.42, py: -0.14, ...both({ x: 0.95, y: 0.04, z: -0.1 }), jaw: 32 }),
        K(0.37, 14, 0.7, both({ g: 1.1 })),
        K(0.54, 4, 0.8, { lean: -18 }),
        rest(0.66, 2.7),
      ],
      {
        hits: [{ t0: 0.34, t1: 0.47, part: 'arms', reach: 1.12, dmg: 12, push: 5.4, stun: 0.44, heavy: true }],
        cues: [
          { t: 0.26, s: 'whoosh_big' },
          { t: 0.37, s: 'snap' },
        ],
        push: [{ t: 0.27, v: 3.4, d: 0.16 }],
      }
    ),
  ],
  tentacles: [
    build(
      0.66,
      [
        K(0, 4.2, 0.75, { twist: -34, lean: 10, px: -0.08, rx: -0.4, ry: 0.55, rz: 0.6, jaw: 8 }),
        K(0.2, 10, 0.55, { twist: 20, lean: -8, px: 0.18, rx: 0.8, ry: 0.5, rz: 0.2 }),
        K(0.27, 12, 0.55, { twist: 44, lean: -18, px: 0.26, rx: 0.98, ry: -0.1, rz: -0.2 }),
        K(0.4, 4, 0.7, { rx: 0.6, ry: -0.5, rz: -0.3 }),
        rest(0.5, 2.8),
      ],
      {
        hits: [{ t0: 0.25, t1: 0.39, part: 'arm', reach: 1.0, dmg: 6, push: 2.2, stun: 0.27 }],
        cues: [{ t: 0.17, s: 'whip' }],
        push: [{ t: 0.16, v: 2.2, d: 0.14 }],
      }
    ),
    build(
      0.62,
      [
        K(0, 4.6, 0.75, { twist: 34, lean: 8, lx: -0.4, ly: 0.45, lz: 0.62, jaw: 8 }),
        K(0.18, 10, 0.55, { twist: -20, lean: -8, px: 0.18, lx: 0.8, ly: 0.4, lz: 0.2 }),
        K(0.25, 12, 0.55, { twist: -44, lean: -18, px: 0.26, lx: 0.98, ly: -0.1, lz: -0.2 }),
        K(0.38, 4, 0.7, { lx: 0.6, ly: -0.5, lz: -0.3 }),
        rest(0.48, 2.8),
      ],
      {
        hits: [{ t0: 0.23, t1: 0.37, part: 'arm', side: -1, reach: 1.0, dmg: 6, push: 2.4, stun: 0.29 }],
        cues: [{ t: 0.15, s: 'whip' }],
        push: [{ t: 0.14, v: 2.2, d: 0.14 }],
      }
    ),
    slam({ reach: 1.0 }),
  ],
  saws: [
    build(
      0.62,
      [
        K(0, 4.4, 0.8, { twist: -48, lean: 6, px: -0.1, rx: -0.4, ry: 0.1, rz: 0.88, rg: 0.8, rr: 60, jaw: 10 }),
        K(0.19, 11, 0.62, { twist: 6, px: 0.18, rx: 0.7, ry: 0.1, rz: 0.6 }),
        K(0.24, 12, 0.6, { twist: 56, lean: -16, px: 0.3, py: -0.12, rx: 0.86, ry: 0.0, rz: -0.44, lx: 0.1, lz: 0.6, jaw: 22 }),
        K(0.36, 4, 0.8, { rx: 0.4, rz: -0.6 }),
        rest(0.46, 3),
      ],
      {
        hits: [{ t0: 0.22, t1: 0.34, part: 'arm', reach: 1.05, dmg: 6.4, push: 2.0, stun: 0.27, cut: true }],
        cues: [{ t: 0.16, s: 'whoosh' }],
        push: [{ t: 0.16, v: 2.6, d: 0.14 }],
      }
    ),
    build(
      0.6,
      [
        K(0, 4.8, 0.8, { twist: 48, lean: 4, lx: -0.4, ly: 0.2, lz: 0.88, lg: 0.8, lr: 60, jaw: 10 }),
        K(0.17, 11, 0.62, { twist: -6, px: 0.18, lx: 0.7, ly: 0.16, lz: 0.6 }),
        K(0.22, 12, 0.6, { twist: -56, lean: -16, px: 0.3, py: -0.12, lx: 0.86, ly: 0.04, lz: -0.44, rx: 0.1, rz: 0.6 }),
        K(0.34, 4, 0.8, { lx: 0.4, lz: -0.6 }),
        rest(0.44, 3),
      ],
      {
        hits: [{ t0: 0.2, t1: 0.32, part: 'arm', side: -1, reach: 1.05, dmg: 6.4, push: 2.2, stun: 0.29, cut: true }],
        cues: [{ t: 0.14, s: 'whoosh' }],
        push: [{ t: 0.14, v: 2.6, d: 0.14 }],
      }
    ),
    build(
      0.92,
      [
        K(0, 3.8, 0.85, { lean: 14, px: -0.16, ...both({ x: -0.25, y: 0.55, z: 0.85, g: 0.8, r: 40 }), jaw: 26, wing: 0.8 }),
        K(0.3, 11, 0.62, { lean: -14, px: 0.28, ...both({ x: 0.72, y: 0.3, z: 0.5 }) }),
        K(0.35, 12, 0.6, { lean: -30, px: 0.42, py: -0.16, ...both({ x: 0.86, y: -0.12, z: -0.34 }), jaw: 34 }),
        K(0.52, 4, 0.8, { lean: -22 }),
        rest(0.66, 2.7),
      ],
      {
        hits: [{ t0: 0.34, t1: 0.47, part: 'arms', reach: 1.05, dmg: 12.5, push: 5.2, stun: 0.44, heavy: true, cut: true }],
        cues: [{ t: 0.26, s: 'whoosh_big' }],
        push: [{ t: 0.27, v: 3.4, d: 0.16 }],
      }
    ),
  ],
};

// A beast fights with its own front paws: swat, swat, then rears up and comes down with both.
const PAWS = [
  build(
    0.6,
    [
      K(0, 4.4, 0.8, { prz: 5, lean: 6, px: -0.12, twist: -12, fr: 1, frx: 0.1, fry: -0.42, hx: -0.1, hy: 0.06, jaw: 12 }),
      K(0.18, 11, 0.62, { px: 0.18, twist: 10, frx: 0.78, fry: -0.1, prz: 8, jaw: 24 }),
      K(0.24, 12, 0.6, { twist: 18, lean: -8, px: 0.3, frx: 0.84, fry: -0.62, prz: 0 }),
      K(0.36, 5, 0.8, { fr: 0.5 }),
      rest(0.42, 3.2),
    ],
    {
      hits: [{ t0: 0.2, t1: 0.33, part: 'paw', reach: 1, dmg: 7.2, push: 2.3, stun: 0.27 }],
      cues: [{ t: 0.15, s: 'whoosh' }],
      push: [{ t: 0.14, v: 3.0, d: 0.15 }],
    }
  ),
  build(
    0.58,
    [
      K(0, 4.8, 0.8, { prz: 5, lean: 6, px: -0.06, twist: 12, fl: 1, flx: 0.1, fly: -0.42, hx: -0.08, jaw: 12 }),
      K(0.16, 11, 0.62, { px: 0.18, twist: -10, flx: 0.78, fly: -0.1, prz: 8, jaw: 24 }),
      K(0.22, 12, 0.6, { twist: -18, lean: -8, px: 0.3, flx: 0.84, fly: -0.62, prz: 0 }),
      K(0.34, 5, 0.8, { fl: 0.5 }),
      rest(0.4, 3.2),
    ],
    {
      hits: [{ t0: 0.18, t1: 0.31, part: 'paw', side: -1, reach: 1, dmg: 7.2, push: 2.5, stun: 0.29 }],
      cues: [{ t: 0.13, s: 'whoosh' }],
      push: [{ t: 0.12, v: 3.0, d: 0.15 }],
    }
  ),
  build(
    1.0,
    [
      K(0, 3.4, 0.85, {
        prz: 34,
        lean: 16,
        px: -0.1,
        py: 0.02,
        fr: 1,
        frx: 0.42,
        fry: -0.38,
        fl: 1,
        flx: 0.5,
        fly: -0.28,
        hx: -0.06,
        hy: 0.1,
        jaw: 34,
        wing: 1,
      }),
      K(0.34, 10, 0.62, { prz: 4, lean: -10, px: 0.5, py: -0.12, frx: 0.74, fry: -0.8, flx: 0.8, fly: -0.76, jaw: 36 }),
      K(0.46, 7, 0.7, { prz: -4, fr: 0, fl: 0, py: -0.18 }),
      rest(0.66, 2.8),
    ],
    {
      hits: [{ t0: 0.36, t1: 0.5, part: 'paws', reach: 1.1, dmg: 13.5, push: 5.2, stun: 0.44, heavy: true }],
      cues: [
        { t: 0.28, s: 'whoosh_big' },
        { t: 0.44, s: 'thud', shake: 0.55, dust: true },
      ],
      push: [{ t: 0.3, v: 4.2, d: 0.18 }],
    }
  ),
];

// ---- heads --------------------------------------------------------------------------------------------------------
const bite = (o = {}) =>
  build(
    0.78,
    [
      K(0, 4.0, 0.8, {
        hx: -0.46,
        hy: 0.24,
        hp: 12,
        jaw: 18,
        lean: 12,
        px: -0.16,
        py: -0.05,
        twist: -8,
        ...both({ x: 0.3, y: -0.5, z: 0.4 }),
      }),
      K(0.23, 12, 0.62, { hx: o.far ?? 0.8, hy: -0.12, hp: -4, jaw: o.open ?? 44, lean: -26, px: 0.42, py: -0.12, twist: 6 }),
      K(0.31, 14, 0.62, { jaw: -2, hr: 14 }),
      K(0.38, 9, 0.5, { hr: -18, hx: (o.far ?? 0.8) - 0.12, hy: 0.0 }),
      K(0.45, 9, 0.5, { hr: 13 }),
      rest(0.54, 2.9),
    ],
    {
      stagger: 0.1,
      hits: [{ t0: 0.27, t1: 0.4, part: 'head', reach: 1, dmg: 10, push: 2.6, stun: 0.4, bite: true, ...o.hit }],
      cues: [
        { t: 0.05, s: 'snarl' },
        { t: 0.2, s: 'whoosh' },
        { t: 0.31, s: 'bite' },
      ],
      push: [{ t: 0.2, v: 3.8, d: 0.17 }],
    }
  );
const HEADS = {
  dragon: bite(),
  lion: bite({ far: 0.84 }),
  wolf: bite({ far: 0.86, open: 40 }),
  shark: bite({ far: 0.8, open: 42 }),
  serpent: bite({ far: 0.95, open: 56 }),
  eagle: build(
    0.8,
    [
      K(0, 4.4, 0.8, { hx: -0.34, hy: 0.36, hp: 26, jaw: 10, lean: 12, px: -0.12 }),
      K(0.2, 13, 0.62, { hx: 0.56, hy: 0.0, hp: -28, jaw: 14, lean: -20, px: 0.36, py: -0.1 }),
      K(0.31, 10, 0.7, { hx: 0.14, hy: 0.26, hp: 12, jaw: 6 }),
      K(0.4, 13, 0.62, { hx: 0.62, hy: -0.12, hp: -34, jaw: 14, lean: -26 }),
      rest(0.54, 2.9),
    ],
    {
      stagger: 0.08,
      hits: [
        { t0: 0.22, t1: 0.3, part: 'head', reach: 1, dmg: 4.6, push: 1.2, stun: 0.3, bite: true },
        { t0: 0.42, t1: 0.52, part: 'head', reach: 1, dmg: 5.4, push: 2.8, stun: 0.36, bite: true },
      ],
      cues: [
        { t: 0.04, s: 'snarl' },
        { t: 0.18, s: 'whoosh' },
        { t: 0.38, s: 'whoosh' },
      ],
      push: [{ t: 0.16, v: 3.4, d: 0.15 }],
    }
  ),
  bull: build(
    0.98,
    [
      K(0, 3.8, 0.85, {
        hx: -0.12,
        hy: -0.62,
        hp: -46,
        lean: -8,
        px: -0.22,
        py: -0.14,
        jaw: 0,
        ...both({ x: 0.1, y: -0.6, z: 0.45 }),
      }),
      K(0.3, 9, 0.7, { hx: 0.55, hy: -0.6, hp: -36, lean: -34, px: 0.46, py: -0.2 }),
      K(0.44, 12, 0.58, { hx: 0.4, hy: 0.55, hp: 38, lean: 8, px: 0.4, py: 0.03, jaw: 20 }),
      rest(0.62, 2.7),
    ],
    {
      hits: [{ t0: 0.36, t1: 0.54, part: 'head', reach: 1.0, dmg: 10, push: 3.6, stun: 0.5, heavy: true, lift: 6.0 }],
      cues: [
        { t: 0.03, s: 'snarl' },
        { t: 0.4, s: 'whoosh_big' },
      ],
      push: [{ t: 0.24, v: 6.0, d: 0.26 }],
    }
  ),
  fangs: bite({ far: 0.86, open: 52, hit: { reach: 1.12, dmg: 13.5, push: 4, stun: 0.5, heavy: true } }), // giant fangs, giant bite
  // rears up, drops the horn level and drives it home
  unicorn: build(
    0.86,
    [
      K(0, 4.0, 0.82, { hx: -0.4, hy: 0.42, hp: 22, jaw: 26, lean: 14, px: -0.18, py: 0.02 }),
      K(0.24, 12, 0.62, { hx: 0.64, hy: -0.06, hp: -42, jaw: 4, lean: -28, px: 0.44, py: -0.14 }),
      K(0.42, 9, 0.62, { hx: 0.5, hy: 0.3, hp: 10, jaw: 30, lean: -6, px: 0.4, py: -0.02 }),
      rest(0.58, 2.8),
    ],
    {
      stagger: 0.09,
      hits: [{ t0: 0.28, t1: 0.42, part: 'head', reach: 1.15, dmg: 10, push: 3.2, stun: 0.42, lift: 3.4 }],
      cues: [
        { t: 0.04, s: 'snarl' },
        { t: 0.21, s: 'whoosh' },
      ],
      push: [{ t: 0.18, v: 4.6, d: 0.2 }],
    }
  ),
  kraken: build(
    0.84,
    [
      K(0, 4.0, 0.8, { hx: -0.36, hy: 0.3, hp: 34, jaw: 0, lean: 14, px: -0.14 }),
      K(0.24, 11, 0.58, { hx: 0.62, hy: -0.1, hp: -30, jaw: 40, lean: -26, px: 0.4, py: -0.12 }),
      K(0.4, 7, 0.55, { hp: -8, hr: 16 }),
      K(0.48, 7, 0.55, { hr: -16 }),
      rest(0.58, 2.8),
    ],
    {
      stagger: 0.1,
      hits: [{ t0: 0.27, t1: 0.44, part: 'head', reach: 1.0, dmg: 12.5, push: 2.8, stun: 0.42 }],
      cues: [
        { t: 0.04, s: 'snarl' },
        { t: 0.21, s: 'whip' },
      ],
      push: [{ t: 0.2, v: 3.8, d: 0.17 }],
    }
  ),
};

// ---- tails --------------------------------------------------------------------------------------------------------
const spin = (o = {}) =>
  build(
    o.time ?? 1.12,
    [
      K(0, 3.6, 0.85, { turn: -30, twist: -26, lean: 2, py: -0.08, look: 0.4, jaw: 10, ts: 30 }),
      K(0.24, 2.9, 0.8, {
        turn: 205,
        twist: 22,
        lean: -16,
        py: -0.14,
        look: 0,
        tu: o.up ?? 0,
        stiff: 0.8,
        ts: -20,
        ...both({ x: 0.35, y: -0.25, z: 0.45 }),
      }),
      K(0.5, 3.0, 0.82, { turn: 360, twist: 10, lean: -10 }),
      K(0.8, 3.2, 0.9, { twist: 0, lean: 0, py: -0.04, look: 1, stiff: 0 }),
    ],
    {
      spin: true,
      hits: [
        {
          t0: 0.4,
          t1: 0.66,
          part: 'tail',
          reach: 1,
          dmg: o.dmg ?? 11,
          push: o.push ?? 6.5,
          stun: 0.5,
          heavy: true,
          lift: o.lift ?? 3.4,
        },
      ],
      cues: [{ t: 0.3, s: 'whoosh_big' }],
      push: [{ t: 0.22, v: 1.8, d: 0.3 }],
    }
  );
const over = (o = {}) =>
  build(
    1.0,
    [
      K(0, 3.6, 0.8, { over: 0.9, ox: -1.0, oy: 0.55, lean: -12, py: -0.12, px: -0.1, hx: -0.1, hy: -0.16, jaw: o.jaw ?? 10 }),
      K(0.36, 11, 0.62, { over: 1, ox: 0.62, oy: -0.7, lean: -26, py: -0.18, px: 0.3, jaw: o.jaw ? 34 : 14 }),
      K(0.46, 12, 0.7, { jaw: 0 }),
      K(0.56, 4.5, 0.8, { ox: -0.3, oy: 0.4, over: 0.8, lean: -8 }),
      K(0.72, 3, 0.9, { over: 0, lean: 0, px: 0 }),
      rest(0.8, 2.8),
    ],
    {
      hits: [
        {
          t0: 0.4,
          t1: 0.54,
          part: 'tail',
          reach: 1,
          dmg: o.dmg ?? 11,
          push: 3.2,
          stun: 0.48,
          heavy: true,
          poison: o.poison,
          bite: o.bite,
        },
      ],
      cues: [
        { t: 0.04, s: 'hiss' },
        { t: 0.33, s: 'whip' },
      ],
      push: [{ t: 0.3, v: 2.6, d: 0.16 }],
    }
  );
const TAILS = {
  whip: spin({ dmg: 9, push: 5.6, time: 1.04 }),
  club: spin({ dmg: 12.5, push: 8, lift: 4.6, time: 1.2 }),
  fluke: spin({ dmg: 10, push: 6.8, lift: 4.0 }),
  stinger: over({ poison: 4 }),
  snake: over({ jaw: 26, dmg: 12.5, bite: true }),
};

// ---- powers -------------------------------------------------------------------------------------------------------
const breath = (hold, o = {}) =>
  build(
    0.62 + hold + 0.42,
    [
      K(0, 2.6, 0.85, {
        lean: 20,
        hx: -0.24,
        hy: 0.24,
        hp: 24,
        jaw: 6,
        px: -0.18,
        py: -0.08,
        wing: 0.95,
        look: 0.6,
        ...both({ x: 0.02, y: -0.55, z: 0.7, g: 0.9 }),
      }),
      K(0.56, 9, 0.66, { lean: -17, hx: 0.36, hy: -0.04, hp: -2, jaw: o.jaw ?? 46, px: 0.2, py: -0.16, wing: 1.05, look: 1 }),
      K(0.62 + hold, 3.4, 0.8, { jaw: 14, lean: -8 }),
      rest(0.62 + hold + 0.16, 2.6),
    ],
    { charge: [0.0, 0.56], fire: [0.6, 0.6 + hold], cues: [{ t: 0, s: 'inhale' }], push: [] }
  );
export const POWERS = {
  fire: breath(0.85),
  venom: breath(0.72),
  lightning: breath(0.62),
  ice: breath(0.85),
  beam: breath(0.8, { jaw: 40 }),
  quake: build(
    1.15,
    [
      K(0, 3.0, 0.85, {
        lean: 26,
        py: 0.06,
        px: -0.14,
        prz: 0,
        ...both({ x: -0.05, y: 1.05, z: 0.35, g: 1 }),
        hy: 0.1,
        jaw: 30,
        wing: 1,
        hop: 0.4,
      }),
      K(0.5, 12, 0.6, {
        lean: -46,
        py: -0.32,
        px: 0.34,
        ...both({ x: 0.8, y: -0.8, z: 0.1, p: -20 }),
        hx: 0.12,
        hy: -0.2,
        jaw: 40,
      }),
      K(0.74, 4, 0.8, {}),
      rest(0.86, 2.6),
    ],
    {
      charge: [0, 0.5],
      fire: [0.54, 0.6],
      cues: [
        { t: 0, s: 'inhale' },
        { t: 0.54, s: 'thud', shake: 1, dust: true },
      ],
      push: [],
    }
  ),
};
const quakeBeast = build(
  1.15,
  [
    K(0, 3.0, 0.85, { prz: 40, lean: 14, fr: 1, frx: 0.4, fry: -0.35, fl: 1, flx: 0.46, fly: -0.28, hy: 0.12, jaw: 34, wing: 1 }),
    K(0.5, 11, 0.62, { prz: -6, lean: -10, py: -0.2, px: 0.24, fr: 0, fl: 0, hx: 0.1, hy: -0.2, jaw: 40 }),
    K(0.74, 4, 0.8, {}),
    rest(0.86, 2.6),
  ],
  { ...POWERS.quake, keys: undefined }
);

// ---- everything else ----------------------------------------------------------------------------------------------
export const COMMON = {
  guard: {
    time: 9e9,
    hold: true,
    keys: [
      K(0, 6, 0.8, {
        py: -0.14,
        px: -0.08,
        lean: -8,
        hx: -0.24,
        hy: -0.24,
        hp: -14,
        jaw: 0,
        rx: 0.54,
        ry: 0.16,
        rz: -0.08,
        lx: 0.62,
        ly: 0.04,
        lz: -0.12,
        rg: 1,
        lg: 1,
        rp: 30,
        lp: 30,
        wing: -0.05,
        wide: 0.12,
        stiff: 0.7,
        angry: 1,
      }),
    ],
  },
  blocked: build(0.3, [
    K(0, 9, 0.6, {
      py: -0.2,
      px: -0.2,
      lean: 2,
      hx: -0.3,
      hy: -0.22,
      rx: 0.4,
      ry: 0.18,
      rz: -0.08,
      lx: 0.48,
      ly: 0.06,
      lz: -0.12,
      rg: 1,
      lg: 1,
      rp: 30,
      lp: 30,
      wing: -0.05,
    }),
    K(0.14, 5, 0.8, { px: -0.1 }),
  ]),
  hurt: build(0.36, [
    K(0, 9, 0.55, {
      lean: 16,
      px: -0.16,
      hx: -0.16,
      hy: 0.02,
      hp: 14,
      jaw: 30,
      angry: 0.2,
      rx: 0.3,
      ry: -0.2,
      rz: 0.45,
      lx: 0.34,
      ly: -0.1,
      lz: 0.42,
    }),
    K(0.13, 4.5, 0.7, { lean: 6 }),
    rest(0.22, 3.4),
  ]),
  hurtBig: build(0.62, [
    K(0, 9, 0.52, {
      lean: 30,
      px: -0.3,
      py: -0.08,
      hx: -0.24,
      hy: 0.04,
      hp: 26,
      jaw: 42,
      angry: 0.0,
      ...both({ x: 0.16, y: 0.05, z: 0.7 }),
      wing: 0.8,
    }),
    K(0.22, 4, 0.7, { lean: 12, py: -0.14 }),
    rest(0.4, 3),
  ]),
  prejump: {
    time: 0.16,
    hold: true,
    keys: [K(0, 8, 0.8, { py: -0.32, lean: -20, px: 0.04, wing: 0.6, ...both({ x: -0.1, y: -0.6, z: 0.4 }) })],
  },
  air: {
    time: 9e9,
    hold: true,
    keys: [K(0, 5, 0.7, { py: 0.02, lean: -6, hop: 1, wing: 1.15, jaw: 14, ...both({ x: 0.45, y: 0.1, z: 0.55 }), tu: 10 })],
  },
  dive: {
    time: 9e9,
    hold: true,
    keys: [
      K(0, 8, 0.65, { py: 0, lean: -34, hop: 1, wing: 0.7, jaw: 38, prz: -14, ...both({ x: 0.85, y: 0.15, z: 0.4, g: 0 }) }),
    ],
  },
  land: build(0.3, [K(0, 9, 0.55, { py: -0.34, lean: -18, px: 0.04, wing: 0.7, wide: 0.2 }), rest(0.12, 3.6)]),
  thrown: {
    time: 9e9,
    hold: true,
    keys: [
      K(0, 5, 0.6, {
        tip: 58,
        lean: 26,
        limp: 1,
        jaw: 40,
        hx: -0.1,
        hp: 20,
        angry: 0,
        ...both({ x: 0.2, y: 0.55, z: 0.6 }),
        wing: 0.9,
        look: 0,
      }),
    ],
  },
  down: {
    time: 9e9,
    hold: true,
    keys: [
      K(0, 7, 0.7, {
        tip: 84,
        lean: 10,
        limp: 1,
        jaw: 16,
        hx: 0.0,
        hy: -0.3,
        hp: 30,
        angry: 0,
        ...both({ x: 0.1, y: 0.3, z: 0.85 }),
        wing: 0.5,
        look: 0,
        blink: 0.4,
      }),
    ],
  },
  rise: build(0.92, [
    K(0, 3.4, 0.8, { tip: 46, lean: -26, limp: 0.4, py: -0.35, ...both({ x: 0.3, y: -0.7, z: 0.5 }), jaw: 18, look: 0.5 }),
    K(0.32, 3.6, 0.8, { tip: 12, lean: -34, limp: 0, py: -0.38, ...both({ x: 0.55, y: -0.75, z: 0.2 }) }),
    K(0.58, 3.2, 0.75, { tip: 0, lean: -10, py: -0.12 }),
    rest(0.74, 2.8),
  ]),
  roar: build(
    1.9,
    [
      K(0, 2.8, 0.85, { lean: 14, hx: -0.2, hy: 0.1, hp: 12, jaw: 6, py: -0.06, px: -0.1, ...both({ x: 0.2, y: -0.5, z: 0.5 }) }),
      K(0.42, 6, 0.65, {
        lean: -12,
        hx: 0.3,
        hy: 0.1,
        hp: 12,
        jaw: 50,
        px: 0.16,
        py: -0.1,
        wing: 1.1,
        ...both({ x: 0.3, y: -0.25, z: 0.85, g: 0 }),
        angry: 1,
      }),
      K(1.35, 3, 0.8, { jaw: 20 }),
      rest(1.55, 2.4),
    ],
    { cues: [{ t: 0.4, s: 'roar', shake: 0.35 }] }
  ),
  win: {
    time: 9e9,
    hold: true,
    keys: [
      K(0, 2.6, 0.85, { lean: 10, hy: 0.0, hp: 0, jaw: 6, py: -0.08 }),
      K(0.45, 5, 0.62, {
        lean: 24,
        hx: -0.05,
        hy: 0.24,
        hp: 36,
        jaw: 50,
        look: 0,
        wing: 1.15,
        py: 0.0,
        ...both({ x: 0.1, y: 0.35, z: 0.95, g: 0 }),
        tu: 10,
      }),
      K(2.1, 2.6, 0.8, { lean: 8, hp: 10, hy: 0.1, jaw: 10, ...both({ x: 0.3, y: -0.2, z: 0.6 }) }),
    ],
    cues: [{ t: 0.45, s: 'roar', shake: 0.4 }],
  },
};
// A four-legged or legless body falls differently.
const FALL = {
  beast: {
    thrown: { tip: 0, roll: 40, prz: 24, py: 0.0 },
    down: { tip: 0, roll: 74, py: -0.8, prz: 0, lean: 0, hy: -0.7, hx: 0.1 },
    rise: null,
  },
  serpent: {
    thrown: { tip: 0, prz: 26, lean: 24 },
    down: { tip: 0, prz: 58, lean: 34, py: -0.06, hy: -0.35, hx: 0.1 },
    rise: null,
  },
};

// It also wins differently. Leaning back like the others pulls its shoulders out of reach of its front feet, which then
// trip on the spot. So it rears up, paws the air while it roars, comes down with both and stands there, proud and steady.
const REAR = {
  time: 9e9,
  hold: true,
  rears: true,
  keys: build(0, [
    K(0, 3.4, 0.9, { py: -0.14, px: -0.06, prz: -3, lean: -4, hy: -0.06, jaw: 6 }),
    K(0.26, 3.2, 0.8, {
      prz: 31,
      lean: 12,
      px: -0.08,
      py: -0.08,
      fr: 1,
      frx: 0.48,
      fry: -0.5,
      fl: 1,
      flx: 0.28,
      fly: -0.66,
      hx: 0.02,
      hy: 0.04,
      hp: 22,
      jaw: 50,
      look: 0,
      wing: 1.15,
      tu: 34,
      ...both({ x: 0.1, y: 0.35, z: 0.95, g: 0 }),
    }),
    K(0.72, 3.4, 0.8, { frx: 0.28, fry: -0.66, flx: 0.5, fly: -0.48 }),
    K(1.06, 3.4, 0.8, { frx: 0.5, fry: -0.48, flx: 0.28, fly: -0.66 }),
    K(1.4, 3.4, 0.8, { frx: 0.4, fry: -0.56, flx: 0.42, fly: -0.54, jaw: 34 }),
    K(1.66, 5, 0.8, { prz: 0, lean: -4, px: 0.04, py: -0.12, fr: 0, fl: 0, hp: 8, hy: 0.04, jaw: 16, wing: 0.8 }),
    K(2.1, 2.4, 0.9, { lean: 0, px: 0, py: -0.04, hy: 0.14, hp: 14, jaw: 12, tu: 10, ...both({ x: 0.3, y: -0.2, z: 0.6 }) }),
  ]).keys,
  cues: COMMON.win.cues,
};

export function movesFor(r) {
  const m = { ...COMMON };
  if (r.body === 'beast') m.win = REAR;
  const paws = r.body === 'beast' && r.arms === 'claws';
  m.arm1 = (paws ? PAWS : ARMS[r.arms])[0];
  m.arm2 = (paws ? PAWS : ARMS[r.arms])[1];
  m.arm3 = (paws ? PAWS : ARMS[r.arms])[2];
  m.head = HEADS[r.head];
  m.tail = TAILS[r.tail];
  m.power =
    r.power === 'quake' && r.body === 'beast'
      ? {
          ...quakeBeast,
          keys: build(1.15, [
            K(0, 3.0, 0.85, {
              prz: 34,
              lean: 14,
              fr: 1,
              frx: 0.4,
              fry: -0.35,
              fl: 1,
              flx: 0.46,
              fly: -0.28,
              hy: 0.12,
              jaw: 34,
              wing: 1,
            }),
            K(0.5, 11, 0.62, { prz: -6, lean: -10, py: -0.2, px: 0.24, fr: 0, fl: 0, hx: 0.1, hy: -0.2, jaw: 40 }),
            K(0.74, 4, 0.8, {}),
            rest(0.86, 2.6),
          ]).keys,
        }
      : POWERS[r.power ?? 'fire'];
  const f = FALL[r.body];
  if (f) {
    for (const k of ['thrown', 'down']) m[k] = { ...m[k], keys: m[k].keys.map((q) => ({ ...q, set: { ...q.set, ...f[k] } })) };
    m.rise = build(0.92, [
      K(0, 3.2, 0.8, { ...(r.body === 'beast' ? { roll: 30, py: -0.42 } : { prz: 24, lean: 10 }), limp: 0.3, jaw: 14 }),
      K(0.34, 3.4, 0.8, { roll: 0, prz: 0, lean: -8, limp: 0, py: r.body === 'beast' ? -0.3 : 0 }),
      rest(0.66, 2.8),
    ]);
  }
  return m;
}
