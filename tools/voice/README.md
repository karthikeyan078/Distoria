# Recorded voices

Records every spoken line in the game with the open Kokoro voices (Apache-2.0) and saves them in `assets/voice`.
Run it again after changing any spoken text; only new lines are recorded.

1. In an empty folder outside this project: `npm init -y`, then `npm install kokoro-js @breezystack/lamejs acorn acorn-walk`
2. Copy `make.mjs` there and run `node make.mjs "<path to this project>"`

`node make.mjs "<project>" list` prints every line with its file name. To use a real actor's recording,
save it as an mp3 with the same file name.

## Tamil voices

Recorded with Sarvam AI (sarvam.ai), which needs an account and an API key. No installs, only Node. In a terminal in the project folder:

1. `export SARVAM_API_KEY="your key"` in Git Bash, or `$env:SARVAM_API_KEY = "your key"` in PowerShell. Never save the key in the project.
2. `node tools/voice/tamil.mjs count` shows how many characters will be sent. It is free.
3. `node tools/voice/tamil.mjs sample` records a few voices for each character in `tools/voice/samples`. Listen, and put the ones you like in `VOICES` at the top of `tamil.mjs`.
4. `node tools/voice/tamil.mjs` records every line that has no Tamil recording yet. It can be stopped and run again.

To change a character's voice later, change it in `VOICES` and run `node tools/voice/tamil.mjs redo LIYAN` (or `PETER`, `VOX`, `STORY`).

The Tamil text is in `js/lang-ta.js`. After changing a line there, delete its mp3 in `assets/voice/ta` and run step 4 again.
After changing the English text, run `make.mjs` first.
