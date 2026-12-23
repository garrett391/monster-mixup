# Monster Mix-Up

An arcade fighting game about giant monsters made of mixed-up parts. Pick a head, how many, a body, arms, tail, back,
skin, color, power and secret, then fight through a city that breaks. One player against the computer, two together on
one screen, or two on their own devices.

**Play it here: https://garrett391.github.io/monster-mixup/**

Every change pushed to `main` updates that page by itself, usually within a couple of minutes.

## Play it on your own computer

```
npm install
npm start
```

Then open the address it prints. A phone or tablet on the same wifi can open the second one.

## Sending a monster

Tap the heart to keep a monster. Tap it on the shelf and the blue button sends it to somebody as a link. The link opens the
game with that monster on screen, to fight or to keep. There is room for 40 favorites.

- The whole monster is in the link: its name, stars and parts. Nothing is kept online, and nobody needs an account.
- Old links keep working as long as the short names of the parts in `src/fight/catalog.js` stay the same. A new kind of
  part goes at the end of `LINE` in `src/net/gift.js`.
- Favorites belong to one browser. On an iPhone, a game opened from a home screen icon has its own, and links open in the
  browser instead. So there, and only there, the list of monsters has an empty place called **Paste a link**: copy the
  link out of the message, tap it, and the monster is on the shelf.

## On a home screen, and in a chat

A phone or tablet can keep the game on its home screen: **Add to Home Screen** in the share menu of an iPhone, **Add to
Home screen** or **Install** in the menu of the browser on Android. There it has its own icon and opens without the bars
of the browser, so the fight gets the whole screen. It still needs the internet.

In most chat apps a link to the game, with or without a monster in it, shows a picture of the game.

- `node tools/badge.mjs` photographs the icon and that picture again, from the game itself. Do that after changing the
  logo or the first ready-made monster.
- A chat app fetches the picture itself, so the page gives its whole address. That starts with `homepage` in
  `package.json`: change it there if the game moves.

## Two devices

Tap **2 PLAYERS** on both. One taps **GET A CODE** and gets four letters, the other taps **TYPE A CODE** and enters them
(or opens the link from **SEND A LINK**). Any mix of phone, tablet and computer works. Both build at the same time, and the
one who started also picks the time of day.

- Both devices need the internet. It works best on the same wifi. Some mobile, school and office networks block it.
- The free public service [PeerJS](https://peerjs.com) introduces the two devices. After that they talk straight to each
  other, so each can see the other's internet address, as in most games of this kind.
- The first device runs the fight and the second follows it a blink later (`src/net/twin.js`). The first one's buttons wait
  about as long, up to a twelfth of a second, so neither strikes first. Far apart, whoever started keeps a small edge.
- After changing the fighting rules, both devices need the new version. Raise the number in `PREFIX` in `src/net/link.js`
  so that an old copy cannot join a new one.

## Controls

|        | Player 1  | Player 2    | Touch                | Gamepad       |
| ------ | --------- | ----------- | -------------------- | ------------- |
| Move   | A D       | ← →         | round pad            | stick         |
| Jump   | W         | ↑           | push the pad up      | up            |
| Shield | S         | ↓           | pull the pad down    | down or L1/R1 |
| Arms   | F         | J           | orange button        | A             |
| Head   | G         | K           | red button           | X             |
| Tail   | H         | L           | green button         | B             |
| Power  | T         | I           | ring, when it's full | Y or R2       |

With one player, or on two devices, both sets of keys work.

## Where things live

| Folder         | What is in it                                                                             |
| -------------- | ----------------------------------------------------------------------------------------- |
| `src/fight`    | The rules. `catalog.js` lists every part, what it is good for, and the ready-made monsters |
| `src/gen`      | Sculpting: `bodies.js`, `heads.js`, `limbs.js` (arms, tails, backs)                       |
| `src/anim`     | Movement. `moves.js` holds every attack as a short list of poses; `puppet.js` moves bones |
| `src/creature` | Colors, skins and how they catch the light                                                |
| `src/stage`    | The city, sky, dust, fire and camera                                                      |
| `src/ui`       | Title, builder, health bars, touch buttons                                                |
| `src/core`     | Sound, controls, saving, keeping it smooth                                                |
| `src/net`      | Links that carry a monster. Two devices: finding each other, one fight the same on both   |
| `audio`        | The recipe for every sound: which recordings, how slowed down, how layered                |
| `test`         | Checks that play the game by themselves                                                   |

## Small changes that are easy to make

- **A new ready-made monster**: add a line to `PRESETS` in `src/fight/catalog.js`.
- **Harder or easier**: the numbers at the top of `src/fight/ai.js`.
- **A new color**: add one to `PALETTES` in `src/creature/palettes.js` and to `color` in `catalog.js`.
- After adding a part, run `node tools/icons.mjs` to photograph it for the builder buttons.

Run `npm test` after every change. It takes several minutes and says in plain words what broke.

## Sounds

Every sound is a real recording with a Creative Commons or public domain licence. The full list is in the game under
"Sound credits" and in `src/core/sounds.json`. The mixes in `assets/*.mp3` include CC BY-SA 3.0 recordings by
Wildfire Games, so those three files are shared under CC BY-SA 3.0 as well.

The finished sound files are here, and that is all the game needs. The raw recordings are not, because they are large.
Only to remix the sounds: download these three public GitHub projects, laid out as at the top of `audio/build.py`, and run
`SOUNDS=/folder/with/them python3 audio/build.py` (needs Python with numpy and scipy, and ffmpeg).

- `lavenderdotpet/CC0-Public-Domain-Sounds`
- `arianne/stendhal` (only the recordings listed in the credits; others there have different licences)
- `0ad/0ad`

Typefaces: Bungee and Baloo 2, SIL Open Font License.
