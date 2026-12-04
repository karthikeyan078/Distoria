// Spoken voice for dialogue, instructions and cutscenes, using the browser's built-in speech (no audio files).
// If no voice is available or it is switched off (V), lines still stay up long enough to be read.
const Voice = (() => {
  const S = window.speechSynthesis;
  let on = true, job = null, paused = false, voices = [];
  try { on = localStorage.getItem('distoria.voice') !== 'off'; } catch (e) { /* storage unavailable */ }

  function load() {
    const en = S.getVoices().filter((v) => /^en/i.test(v.lang));
    const local = en.filter((v) => v.localService); // prefer voices that run on this computer
    voices = local.length ? local : en;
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
  const readTime = (text) => 1.8 + text.length * 0.065; // seconds, at an easy reading pace

  function stop() {
    job = null;
    if (S && (S.speaking || S.pending)) S.cancel();
  }

  // Says the line, then calls done. A new line replaces the current one (whose done is not called).
  function speak(text, who, done) {
    stop();
    const j = job = { done, left: readTime(text) };
    if (!on || !S || !voices.length) return;
    const [names, pitch] = ROLES[who] || ROLES.VOX;
    const u = new SpeechSynthesisUtterance(text.replace(/[▲▼✓·]/g, ' ').replace(/…/g, '... '));
    u.voice = voices.find((v) => names.test(v.name)) || voices[0];
    u.lang = u.voice.lang;
    u.pitch = pitch; u.rate = 0.95;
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
    speak, stop, readTime, onToggle: null,
    get on() { return on; },
    get busy() { return !!job; },
    get audible() { return on && voices.length > 0; },
    setPaused(p) { paused = p; if (S) { if (p) S.pause(); else S.resume(); } },
    toggle() {
      on = !on;
      try { localStorage.setItem('distoria.voice', on ? 'on' : 'off'); } catch (e) { /* storage unavailable */ }
      if (!on && S) { const j = job; S.cancel(); if (j) j.left = 2; }
      if (api.onToggle) api.onToggle(on);
    },
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat) api.toggle(); });
  return api;
})();
