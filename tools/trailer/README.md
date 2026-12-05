# Video renderer

Makes promo videos from the real game, in English and Tamil (1920×1080, 30 fps, H.264 + AAC):

- the story trailer (`edit.js`): `Promo/Distoria_Trailer_EN.mp4` and `_TA.mp4`
- the gameplay video with captions (`gameplay.js`): `Promo/Distoria_Gameplay_EN.mp4` and `_TA.mp4`

```
node tools/trailer/render.js                  # the trailer (about 5 minutes)
node tools/trailer/render.js --edit gameplay  # the gameplay video
node tools/trailer/render.js --preview    # 3 frames per shot into tools/trailer/out/preview, to check the cameras
node tools/trailer/render.js --only cp4   # one part again: film, cp1, cp2, cp4, menu, encode
```

Needs Node and Google Chrome. Nothing else to install.

| File | What it does |
|---|---|
| `edit.js`, `gameplay.js` | Each video's edit: the shots in order, their speed (slow motion) and length, captions, voice lines, music and title text. Change this first. |
| `shots.js` | Films the shots inside the game: cuts from the opening film, and gameplay shots with their own cameras. |
| `encode.html` | Adds the letterbox, subtitles, flash and title card, mixes voices and music, and writes the MP4. |
| `render.js` | A small local server that runs each part in Chrome, one after another. |

The picture is filmed once and shared by both languages. Only the voices, subtitles and title text change.
Voices are the recorded lines in `assets/voice` and `assets/voice/ta`; subtitles in Tamil come from `js/lang-ta.js`.
