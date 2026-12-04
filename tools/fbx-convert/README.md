# FBX → game asset converter

Turns `Asset/Character/Mesh/*.fbx` + `Asset/Character/Animation/*.fbx` into `assets/character/liyan.js`
(one skinned mesh, textures downscaled, animation tracks only, root motion removed).

1. `node tools/fbx-convert/serve.js Asset/Character tools/fbx-convert/out`
2. Open http://localhost:8766/?mode=convert in Chrome and wait for `DONE` in the terminal.
3. Copy `tools/fbx-convert/out/liyan.js` to `assets/character/liyan.js`.

Clip names come from the file names: `hit reaction.fbx` → `hit_reaction`, `Looking Around.fbx` → `looking_around`.
Export animations from Mixamo **In Place**; the converter also pins the hips' X/Z.
