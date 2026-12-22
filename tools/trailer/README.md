# Trailer

The scripts that make the 44-second Monster Mix-Up trailer out of the game itself. Every shot is real play: the scripts
press the keys and tap the buttons a player would. The game's own handles (`window.game`) only set a scene up before
filming: who fights, where they stand, a full power bar, houses that are already shaky.

- **Picture.** `rec.mjs` films picture by picture on a clock of its own. The game sees exactly 1/60 s each time, however
  long a picture takes, so everything moves smoothly. The dice are the same in every take.
- **Sound.** The game's own sounds, planned on that same clock and rendered in one go, in step with the pictures.
- **Music.** The game's fight music. Four beats of its quiet opening are heard three times, to give the builder time. The
  cuts (`edit.mjs`) are counted in its beats, and the first roar lands on the drop at 8.97 s.
- **The announcer** is never cut off. The lines over the cards are laid on top of the cut (`LINES` in `edit.mjs`). For the
  ones inside a shot, `compose.mjs` stops and names the cut that would clip one.
- **Words** have the screen to themselves, between the clips (`cards.mjs`). "Over 50 million" is counted from the parts
  in `src/fight/catalog.js`, and the script stops if that is no longer true.
- **Two devices** is one real fight in two linked browsers, a computer and a phone: the code, the link and the K.O. are the
  game's own. The K.O. lands on a drum beat.

## Making it

Needs ffmpeg and Edge (or another Chromium: set `TRAILER_BROWSER` to its path). From the top folder:

```
npm install
npm run build
node tools/trailer/shots.mjs all     # a few minutes
node tools/trailer/cards.mjs
node tools/trailer/compose.mjs
```

The results are `tools/trailer/out/trailer.mp4` (1080p, 60 pictures a second) and `trailer-mobile.mp4` (720p, small enough
to send), and `cover.jpg`, the picture for the front of the video (the `cover` shot with the logo on it). Git ignores
that folder. `node tools/trailer/sheet.mjs <shot>` tiles a shot into one picture to look it over.

## Changing it

- **The cut**: `CUTS` in `edit.mjs`. When, which shot, and from which picture on.
- **How fast the builder goes**: `PICK` in `edit.mjs`, then film `build` again.
- **A shot**: `shots.mjs`, then film only that one, for example `node tools/trailer/shots.mjs laser`.
- **The words**: `CARDS` in `cards.mjs`, and `PAIR` in `edit.mjs` for those above the two devices. The end card is the `title` shot in `shots.mjs`.

## Sharing it

The music and some animal voices are by Wildfire Games (0 A.D.) under CC BY-SA 3.0, others under CC BY 3.0. The end card
names them; keep it, and say in the description that the video is shared under CC BY-SA 3.0.
