# Recorded voices

Records every spoken line in the game with the open Kokoro voices (Apache-2.0) and saves them in `assets/voice`.
Run it again after changing any spoken text; only new lines are recorded.

1. In an empty folder outside this project: `npm init -y`, then `npm install kokoro-js @breezystack/lamejs acorn acorn-walk`
2. Copy `make.mjs` there and run `node make.mjs "<path to this project>"`

`node make.mjs "<project>" list` prints every line with its file name. To use a real actor's recording,
save it as an mp3 with the same file name.
