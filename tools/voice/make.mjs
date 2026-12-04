// Finds every spoken line in the game and records the ones that don't have a file yet. See README.md.
import fs from 'fs'; import path from 'path'; import vm from 'vm';
import * as acorn from 'acorn'; import * as walk from 'acorn-walk';
const root = process.argv[2], listOnly = process.argv[3] === 'list', out = path.join(root, 'assets/voice');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const VOICES = { LIYAN: ['am_michael', 0.97], PETER: ['bm_george', 0.95], VOX: ['af_heart', 1], STORY: ['am_fenrir', 0.95] };
const FILM_SPEED = 0.8, FILM_PAUSE = 0.5; // the film is told slowly, with a breath between sentences

// ----- collect -----
const lines = new Map(); // "ROLE|text" -> { role, text, film }
const add = (role, text, film) => { if (typeof text === 'string' && /[a-z]{2}/i.test(text)) { role = VOICES[role] ? role : 'VOX'; lines.set(role + '|' + text, { role, text, film }); } };
const leaves = (n) => (!n ? [] : n.type === 'Literal' ? [n.value] : n.type === 'TemplateLiteral' && !n.expressions.length ? [n.quasis[0].value.cooked]
  : n.type === 'ConditionalExpression' ? [...leaves(n.consequent), ...leaves(n.alternate)] : n.type === 'ArrayExpression' ? n.elements.flatMap(leaves) : n.type === 'LogicalExpression' ? [...leaves(n.left), ...leaves(n.right)] : []);

const C = vm.createContext({});
vm.runInContext(read('js/guide.js') + ';this.GUIDE = GUIDE;', C);
for (const n in C.GUIDE) {
  for (const t of C.GUIDE[n].tasks) t.match(/[^.!?]+[.!?]+/g).forEach((s) => add('STORY', s.trim()));
  for (const k in C.GUIDE[n].steps) add('GUIDE', C.GUIDE[n].steps[k]);
}
const base = read('js/levels/base.js'), names = base.match(/const CHECKPOINTS = (\{[^}]*\})/);
if (names) { const c = vm.runInNewContext('(' + names[1] + ')'); for (const n in c) add('STORY', `Checkpoint ${n}: ${c[n]}.`); }

for (const f of ['js/prologue.js', ...fs.readdirSync(path.join(root, 'js/levels')).map((x) => 'js/levels/' + x)]) {
  walk.simple(acorn.parse(read(f), { ecmaVersion: 2022 }), {
    CallExpression(n) {
      const m = n.callee.property && n.callee.property.name, a = n.arguments, who = (x, d) => (x && x.type === 'Literal' ? x.value : d);
      if (m === 'say') leaves(a[1]).forEach((t) => add(who(a[2], 'VOX'), t));
      if (m === 'vox') leaves(a[0]).forEach((t) => add(who(a[1], 'VOX'), t));
      if (m === 'speak') leaves(a[0]).forEach((t) => add(who(a[1], 'VOX'), t));
      if (m === 'narrate') leaves(a[0]).forEach((t) => add('STORY', t));
      if (m === 'choose' || m === 'win' || m === 'showEnd') leaves(a[1]).forEach((t) => add('STORY', t));
    },
    Property(n) {
      const k = n.key.name || n.key.value;
      if (k === 'intro') leaves(n.value).forEach((t) => add('STORY', t));
      if (k === 'text') leaves(n.value).forEach((t) => { if (/^Log \d/.test(t)) add('PETER', t); });
      if (k === 'say' && n.value.type === 'ArrayExpression') n.value.elements.forEach((e) => add(e.elements[1].value, e.elements[2].value, true));
    },
    VariableDeclarator(n) {
      if (n.id.name === 'PETER_LINES') leaves(n.init).forEach((t) => add('PETER', t));
      if (n.id.name === 'RESPAWN_LINES') n.init.properties.forEach((p) => leaves(p.value).forEach((t) => add('VOX', t)));
    },
    AssignmentExpression(n) { if (n.left.object && n.left.object.name === 'RESPAWN_LINES') leaves(n.right).forEach((t) => add('VOX', t)); },
    Literal(n) { if (typeof n.value === 'string' && /^(T\d|Phase \d) · /.test(n.value)) add('STORY', n.value.replace(/^T(\d)/, 'Task $1').replace(' · ', ': ') + '.'); },
  });
}
// the same lines with controller button names
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub), apply: () => stub });
const P = vm.createContext({ document: stub, addEventListener() {}, navigator: {}, Settings: stub });
vm.runInContext(read('js/gamepad.js').replace('active = false, index', 'active = true, index') + ';this.Pad = Pad;', P);
for (const l of [...lines.values()]) { const t = P.Pad.text(l.text); if (t !== l.text && l.role !== 'STORY') add(l.role, t); }

const id = (k) => { let h = 0x811c9dc5; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
fs.writeFileSync(path.join(root, 'tools/voice/lines.json'), '[\n' + [...lines].map(([k, l]) => JSON.stringify([id(k), l.role, l.text])).join(',\n') + '\n]\n'); // for tamil.mjs
if (listOnly) { for (const [k, l] of lines) console.log(`${id(k)}.mp3  ${l.film ? '[film] ' : ''}${l.role}: ${l.text}`); console.log(lines.size, 'lines'); process.exit(0); }

// ----- record -----
fs.mkdirSync(out, { recursive: true });
const { KokoroTTS } = await import('kokoro-js'); const { Mp3Encoder } = await import('@breezystack/lamejs');
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const spoken = (t) => t.replace(/Liyan/g, 'Leeyahn').replace(/…/g, '... ').replace(/[▲▼✓·]/g, ' ').replace(/[“”]/g, '"').replace(/’/g, "'").replace(/QCP/g, 'Q C P').replace(/D-pad/g, 'dee pad');
function trim(a, hz) {
  let s = 0, e = a.length - 1, peak = 0;
  for (const v of a) peak = Math.max(peak, Math.abs(v));
  while (s < e && Math.abs(a[s]) < peak * 0.015) s++;
  while (e > s && Math.abs(a[e]) < peak * 0.015) e--;
  return a.slice(Math.max(0, s - hz * 0.04), Math.min(a.length, e + hz * 0.16));
}
let made = 0, bytes = 0;
for (const [k, l] of lines) {
  const file = path.join(out, id(k) + '.mp3');
  if (!fs.existsSync(file)) {
    const [voice, speed] = VOICES[l.role], slow = l.film && l.role !== 'VOX';
    const parts0 = [], bits = l.film ? spoken(l.text).match(/[^.!?]+[.!?]+/g) : [spoken(l.text)];
    let hz = 24000;
    for (const b of bits) { const r = await tts.generate(b.trim(), { voice, speed: slow ? FILM_SPEED : speed }); hz = r.sampling_rate; parts0.push(trim(r.audio, hz)); if (b !== bits[bits.length - 1]) parts0.push(new Float32Array(hz * FILM_PAUSE)); }
    let a = new Float32Array(parts0.reduce((n, p) => n + p.length, 0)), o = 0, peak = 0;
    for (const p of parts0) { a.set(p, o); o += p.length; }
    for (const v of a) peak = Math.max(peak, Math.abs(v));
    const pcm = new Int16Array(a.length), fade = hz * 0.02;
    for (let i = 0; i < a.length; i++) pcm[i] = a[i] / peak * 0.9 * 32767 * Math.min(1, i / fade, (a.length - i) / fade);
    const enc = new Mp3Encoder(1, hz, 56), parts = [];
    for (let i = 0; i < pcm.length; i += 1152) parts.push(Buffer.from(enc.encodeBuffer(pcm.subarray(i, i + 1152))));
    parts.push(Buffer.from(enc.flush()));
    fs.writeFileSync(file, Buffer.concat(parts));
    if (++made % 25 === 0) console.log(made, 'recorded');
    if (l.film) console.log((a.length / hz).toFixed(1) + 's', l.role, l.text);
  }
  bytes += fs.statSync(file).size;
}
// drop recordings of lines that no longer exist
const keep = new Set([...lines.keys()].map(id));
for (const f of fs.readdirSync(out)) if (f.endsWith('.mp3') && !keep.has(f.slice(0, -4))) fs.unlinkSync(path.join(out, f));
fs.writeFileSync(path.join(out, 'lines.js'), `// Made by tools/voice: the lines that have a recording.\nwindow.VOICE_LINES = new Set(${JSON.stringify([...keep])});\n`);
console.log('DONE', made, 'new,', lines.size, 'in total,', (bytes / 1048576).toFixed(1), 'MB');
