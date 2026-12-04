// Records the Tamil lines with Sarvam AI. See README.md.
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const VOICES = { LIYAN: 'vijay_ta_narration', PETER: 'mani', VOX: 'kavitha_te_conversation', STORY: 'shubh' };
// the voices and the lines to try out; names like aravind_ta_ads belong to the newer model
const TRY = {
  LIYAN: ['aravind_ta_ads', 'gokul_ta_narration', 'vijay_ta_narration', 'sunny'],
  PETER: ['aravind_ta_suspense', 'vijay_ta_narration', 'gokul_ta_narration', 'anand'],
  VOX: ['ishita', 'roopa', 'kavitha_te_conversation', 'pooja_te_conversation'],
};
const TRY_LINES = { LIYAN: '0299bcd3', PETER: '41222c51', VOX: '0159c8fe' };
const model = (speaker) => (speaker.includes('_') ? 'bulbul:v4-flash' : 'bulbul:v3');

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), out = path.join(root, 'assets/voice/ta');
const mode = process.argv[2] || 'all', read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// the game's own translation, once with keyboard keys and once with controller buttons
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub), apply: () => stub });
const tamil = [false, true].map((pad) => {
  const C = vm.createContext({ document: stub, addEventListener() {}, navigator: {}, Intl, Settings: { get: (k) => (k === 'lang' ? 'ta' : {}), keyText: (s) => s } });
  vm.runInContext(read('js/gamepad.js').replace('active = false, index', `active = ${pad}, index`) + read('js/lang-ta.js') + read('js/lang.js').replace('Lang.start();', '') + ';this.t = Lang.t;', C);
  return C.t;
});
const spoken = (t) => t.replace(/[[\]{}]/g, '').replace(/[▲▼✓·]/g, ' ').replace(/\s+/g, ' ').trim();
const lines = JSON.parse(read('tools/voice/lines.json')).map(([id, role, text]) => {
  const ta = tamil.map((t) => t(text)).find((x) => /[஀-௿]/.test(x));
  return { id, role, text, ta: ta && spoken(ta) };
});
const missing = lines.filter((l) => !l.ta), todo = lines.filter((l) => l.ta && (mode === 'redo' ? l.role === process.argv[3] : !fs.existsSync(path.join(out, l.id + '.mp3'))));
if (missing.length) console.log('No Tamil text yet:\n' + missing.map((l) => `  ${l.role}: ${l.text}`).join('\n'));
if (mode === 'list') for (const l of lines) console.log(`${l.id}.mp3  ${l.role}: ${l.ta}`);
if (mode === 'list' || mode === 'count') { console.log(`${lines.length} lines, ${todo.length} to record, ${todo.reduce((n, l) => n + l.ta.length, 0)} characters`); process.exit(0); }

const key = process.env.SARVAM_API_KEY;
if (!key) { console.log('Set SARVAM_API_KEY first. See README.md.'); process.exit(1); }
async function record(text, speaker, file) {
  for (let go = 0; ; go++) {
    const r = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST', headers: { 'api-subscription-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text, language_code: 'ta-IN', speaker, model: model(speaker), output_audio_codec: 'mp3', speech_sample_rate: 24000 }),
    });
    if (r.ok) {
      const mp3 = Buffer.from((await r.json()).audios[0], 'base64');
      // now and then a line comes back with a minute of silence: ask again (the files are 16,000 bytes a second)
      if (mp3.length / 16000 < 6 + text.length * 0.2) { fs.writeFileSync(file, mp3); return; }
      if (go === 4) throw new Error('Keeps coming back too long: ' + text);
      continue;
    }
    const why = await r.text();
    if ((r.status !== 429 && r.status < 500) || go === 4) throw new Error(`Sarvam said ${r.status}: ${why.slice(0, 300)}`);
    await new Promise((ok) => setTimeout(ok, 5000 * (go + 1)));
  }
}

if (mode === 'sample') {
  const dir = path.join(here, 'samples');
  fs.mkdirSync(dir, { recursive: true });
  for (const role in TRY) {
    const l = lines.find((x) => x.id === TRY_LINES[role]);
    for (const v of TRY[role]) {
      try { await record(l.ta, v, path.join(dir, `${role}-${v}.mp3`)); console.log(`${role}-${v}.mp3`); } catch (e) { console.log(v, e.message); }
    }
  }
  console.log('Listen to them in', dir);
} else {
  fs.mkdirSync(out, { recursive: true });
  let n = 0;
  try {
    for (const l of todo) { await record(l.ta, VOICES[l.role], path.join(out, l.id + '.mp3')); if (++n % 20 === 0) console.log(n, 'of', todo.length); }
  } catch (e) { console.log(e.message); process.exitCode = 1; }
  const ids = new Set(lines.map((l) => l.id)), have = fs.readdirSync(out).filter((f) => f.endsWith('.mp3') && ids.has(f.slice(0, -4))).map((f) => f.slice(0, -4));
  fs.writeFileSync(path.join(out, 'lines.js'), `// Made by tools/voice/tamil.mjs: the lines that have a Tamil recording.\nwindow.VOICE_LINES_TA = new Set(${JSON.stringify(have)});\n`);
  console.log(n, 'recorded,', have.length, 'of', lines.length, 'lines have a Tamil voice');
}
