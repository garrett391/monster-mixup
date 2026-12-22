// The edit, counted in the beats of the game's fight music (assets/fight.mp3). The track opens with five quiet seconds,
// drops at 5.28 s, and drums at 130 beats a minute until its last big hits at 36 s.
export const DROP = 5.28;
export const BEAT = 0.4614;
export const LENGTH = 40;
const beat = (n) => DROP + n * BEAT;

// [from, card or shot, first picture of the shot]. Each lasts until the next one starts.
export const CUTS = [
  [0, 'card-build'],
  [1.05, 'build', 0], // seven taps, and the laser goes off just before the drop
  [beat(0), 'hero', 28],
  [beat(4), 'card-mixes'],
  [beat(7), 'roar1', 36],
  [beat(9), 'roar3', 36],
  [beat(11), 'roar4', 36],
  [beat(13), 'roar2', 36],
  [beat(15), 'card-wreck'],
  [beat(18), 'throw', 58],
  [beat(22), 'dive', 20],
  [beat(25), 'fire', 26],
  [beat(28), 'laser', 22],
  [beat(31), 'lightning', 16],
  [beat(34), 'ice', 74],
  [beat(38), 'card-kids'],
  [beat(42), 'kids', 10], // face to face
  [beat(45), 'kids', 118], // Earthquake Maximum
  [beat(47), 'kids', 262], // Unicorn Monstrosity
  [beat(49), 'kids', 380], // K.O.
  [beat(54), 'devices', 14],
  [beat(62), 'title', 0],
];

// where the desktop and the phone sit in the picture (cards.mjs draws the frame around them)
export const DESK = { x: 90, y: 292, w: 1248, h: 702, r: 22 };
export const PHONE = { x: 1440, y: 88, w: 418, h: 904, r: 24 };
