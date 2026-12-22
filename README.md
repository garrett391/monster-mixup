# Monster Mix-Up

An arcade fighting game about giant monsters made of mixed-up parts. Pick a head, how many, a body, arms, tail, back,
skin, color, power and secret, then fight through a city that breaks. One player against the computer, or two together.

**Play it here: https://garrett391.github.io/monster-mixup/**

Every change pushed to `main` updates that page by itself, usually within a couple of minutes.

## Play it on your own computer

```
npm install
npm start
```

Then open the address it prints. A phone or tablet on the same wifi can open the second one.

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

With one player, both sets of keys work.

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
| `audio`        | The recipe for every sound: which recordings, how slowed down, how layered                |
| `test`         | Checks that play the game by themselves                                                   |

## Small changes that are easy to make

- **A new ready-made monster**: add a line to `PRESETS` in `src/fight/catalog.js`.
- **Harder or easier**: the numbers at the top of `src/fight/ai.js`.
- **A new color**: add one to `PALETTES` in `src/creature/palettes.js` and to `color` in `catalog.js`.
- After adding a part, run `node tools/icons.mjs` to photograph it for the builder buttons.

Run `npm test` after every change. It takes about five minutes and says in plain words what broke.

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
