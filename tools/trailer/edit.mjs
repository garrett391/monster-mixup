// The edit, counted in the beats of the game's fight music (assets/fight.mp3). The track drums at 130 beats a minute. It
// opens quietly, drops at 5.28 s and has its last big hits at 36 s.
export const BEAT = 0.4614;

// The quiet opening is a little short for building a monster, so four beats of it are heard three times.
// [from, to] in the track, one after the other.
const AGAIN = [1.534, 1.534 + 4 * BEAT];
export const MUSIC = [[0, AGAIN[1]], AGAIN, [AGAIN[0], 60]];
export const DROP = 5.28 + 8 * BEAT; // in the trailer: 8.97 s
export const LENGTH = 43.7;
export const PICK = (10 / 3) * BEAT; // between two choices in the builder: 1.54 s, five ticks of the opening
const beat = (n) => DROP + n * BEAT;

// [from, card or shot, first picture of the shot]. Each lasts until the next one starts.
export const CUTS = [
  [0, 'card-build'],
  [1.3, 'build', 0], // four choices, and the laser goes off just before the drop
  [beat(0), 'hero', 28],
  [beat(4), 'card-mixes'],
  [beat(7), 'roar1', 36],
  [beat(10), 'roar2', 36],
  [beat(13), 'roar3', 36],
  [beat(16), 'card-fight'],
  [beat(19), 'throw', 58],
  [beat(23), 'dive', 10],
  [beat(27), 'fire', 20],
  [beat(31), 'laser', 22],
  [beat(34), 'lightning', 16],
  [beat(37), 'ice', 74],
  [beat(41), 'card-devices'],
  [beat(44), 'link', 0], // the phone types in the code that the computer shows
  [beat(50), 'duel', 4], // phone against computer; the K.O. comes on beat 58, on both
  [beat(62), 'title', 0],
];

// The announcer, over the cards: [when, line in src/core/sounds.json]. Always the whole line, also across a cut.
export const LINES = [
  [0.15, 'say_choose_your_character'],
  [beat(16) + 0.15, 'say_fight'],
];

// The two devices next to each other, and the words above them. Both parts are in the shot "devices", each from its own
// mark on.
export const PAIR = {
  link: ['SHARE A CODE', 'NO ACCOUNT, NO DOWNLOAD'],
  duel: ['PHONE VS COMPUTER', 'OR TWO PLAYERS ON ONE SCREEN'],
};
// where the desktop and the phone sit in the picture (cards.mjs draws the frame around them)
export const DESK = { x: 90, y: 292, w: 1248, h: 702, r: 22 };
export const PHONE = { x: 1440, y: 88, w: 418, h: 904, r: 24 };
