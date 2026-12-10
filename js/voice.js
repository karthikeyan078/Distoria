// Spoken voice for dialogue, instructions and cutscenes. Plays the recorded line (assets/voice, made by tools/voice)
// when there is one; anything else falls back to the browser's built-in speech.
// If no voice is available or it is switched off (V), lines still stay up long enough to be read.
const Voice = (() => {
  const S = window.speechSynthesis;
  let volume = 1, on = true, job = null, paused = false, voices = [], tamil = [];
  try { on = localStorage.getItem('distoria.voice') !== 'off'; } catch (e) { /* storage unavailable */ }

  function load() {
    const en = S.getVoices().filter((v) => /^en/i.test(v.lang));
    const local = en.filter((v) => v.localService); // prefer voices that run on this computer
    voices = local.length ? local : en;
    tamil = S.getVoices().filter((v) => /^ta/i.test(v.lang) && /natural|google/i.test(v.name)); // only voices that sound like a person
  }
  if (S) {
    load();
    if (S.addEventListener) S.addEventListener('voiceschanged', load);
    addEventListener('pagehide', () => S.cancel());
    S.cancel();
  }

  // who -> [preferred voice names, pitch]
  const ROLES = {
    PETER: [/david|george|\bguy\b|daniel/i, 0.75],
    LIYAN: [/mark|ryan|alex|david/i, 1.2],
    STORY: [/david|george|daniel|mark/i, 0.95],
    VOX: [/zira|hazel|aria|jenny|susan|samantha/i, 1.05],
  };
  // the same for Tamil (Microsoft Edge has these; their names are in Tamil script on some computers)
  const ROLES_TA = {
    PETER: [/valluvar|வள்ளுவர்/i, 0.85],
    LIYAN: [/anbu|அன்பு/i, 1],
    STORY: [/valluvar|வள்ளுவர்/i, 1],
    VOX: [/pallavi|பல்லவி/i, 1],
  };
  const LEVEL_TA = { PETER: 1, LIYAN: 0.76, STORY: 0.62, VOX: 0.8 }; // makes the Tamil recordings equally loud
  const readTime = (text) => 1.8 + Lang.say(text).length * 0.065; // seconds, at an easy reading pace

  function stop() {
    job = null;
    if (S && (S.speaking || S.pending)) S.cancel();
    if (clip) { clip.onended = clip.onerror = null; clip.pause(); clip = null; }
  }

  // ----- recorded lines -----
  let clip = null;
  const ready = new Map(), files = window.VOICE_LINES || new Set(), filesTa = window.VOICE_LINES_TA || new Set();
  function fileFor(text, who) {
    const role = ROLES[who] ? who : 'VOX', s = role + '|' + text;
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
    const id = h.toString(16).padStart(8, '0');
    // Tamil: the Tamil recording, else a natural Tamil voice of the browser, else the English recording with Tamil text
    if (Lang.on && filesTa.has(id)) return `assets/voice/ta/${id}.mp3`;
    if (Lang.on && tamil.length) return null;
    return files.has(id) ? `assets/voice/${id}.mp3` : null;
  }
  // loads lines ahead of time, one after another
  async function preload(lines) {
    for (const [text, who] of lines) {
      const f = fileFor(text, who);
      if (!f || ready.has(f)) continue;
      try { const r = await fetch(f); if (r.ok) ready.set(f, URL.createObjectURL(await r.blob())); } catch (e) { /* it will be loaded when it is needed */ }
    }
  }

  // Says the line, then calls done. A new line replaces the current one (whose done is not called).
  // alt: the same line as it was recorded (on phones the screen says "press USE" where the recording says "press E")
  function speak(text, who, done, alt) {
    stop();
    const j = job = { done, left: readTime(text) };
    if (!on) return;
    const file = fileFor(text, who) || (alt && alt !== text ? fileFor(alt, who) : null);
    if (!file) { synth(text, who, j); return; }
    j.left = readTime(text) * 2 + 6;
    const start = (src, last) => {
      const a = clip = new Audio(src);
      a.level = file.includes('/ta/') ? LEVEL_TA[who] || LEVEL_TA.VOX : 1;
      a.volume = volume * a.level;
      const fail = () => { if (job !== j || clip !== a) return; clip = null; if (last) synth(text, who, j); else start(file, true); };
      a.onended = () => { if (job === j) j.left = 0.35; };
      a.onerror = fail;
      a.play().catch((e) => { if (e.name !== 'AbortError') fail(); });
    };
    start(ready.get(file) || file, false);
  }

  function synth(text, who, j) {
    const list = Lang.on ? tamil : voices;
    if (!S || !list.length) { j.left = readTime(text); return; }
    const roles = Lang.on ? ROLES_TA : ROLES, [names, pitch] = roles[who] || roles.VOX;
    const u = new SpeechSynthesisUtterance(Lang.say(text).replace(/[▲▼✓·]/g, ' ').replace(/…/g, '... '));
    u.voice = list.find((v) => names.test(v.name)) || list[0];
    u.lang = u.voice.lang;
    u.pitch = pitch; u.rate = 0.95; u.volume = volume;
    u.onend = () => { if (job === j) j.left = 0.7; };
    u.onerror = () => { if (job === j) j.left = readTime(text); };
    j.u = u; // keep a reference, or Chrome may drop the end event
    j.left = readTime(text) * 2 + 4; // safety net if the end event never comes
    S.speak(u);
  }

  setInterval(() => {
    if (!job || paused) return;
    job.left -= 0.1;
    if (job.left <= 0) { const d = job.done; stop(); if (d) d(); }
  }, 100);

  const api = {
    speak, stop, preload,
    setVolume(x) { volume = x; if (clip) clip.volume = x * clip.level; }, readTime, onToggle: null,
    get on() { return on; },
    get busy() { return !!job; },
    get audible() { return on && (voices.length > 0 || files.size > 0); },
    setPaused(p) { paused = p; if (clip) { if (p) clip.pause(); else clip.play().catch(() => {}); } if (S) { if (p) S.pause(); else S.resume(); } },
    toggle() {
      on = !on;
      try { localStorage.setItem('distoria.voice', on ? 'on' : 'off'); } catch (e) { /* storage unavailable */ }
      if (!on) { const j = job; if (S) S.cancel(); if (clip) { clip.onended = null; clip.pause(); clip = null; } if (j) j.left = 2; }
      if (api.onToggle) api.onToggle(on);
    },
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && !Menu.isOpen) api.toggle(); });
  return api;
})();
