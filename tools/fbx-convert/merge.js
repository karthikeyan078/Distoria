// Adds the clips in out/clips.json to assets/character/liyan.js (a clip with the same name is replaced).
// Usage: node tools/fbx-convert/merge.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..'), file = path.join(root, 'assets/character/liyan.js');
const clips = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/clips.json'), 'utf8'));
global.window = {};
require(file);
const D = window.DISTORIA_LIYAN;
for (const c of clips) {
  if (c.tracks.some((t) => t.b >= D.bones.length)) throw new Error(c.name + ': bone index out of range');
  const i = D.clips.findIndex((x) => x.name === c.name);
  if (i >= 0) D.clips[i] = c; else D.clips.push(c);
  console.log((i >= 0 ? 'replaced ' : 'added ') + c.name + ' ' + c.d.toFixed(2) + 's');
}
fs.writeFileSync(file, 'window.DISTORIA_LIYAN = ' + JSON.stringify(D) + ';\n');
console.log('liyan.js ' + (fs.statSync(file).size / 1048576).toFixed(2) + ' MB, ' + D.clips.length + ' clips');
