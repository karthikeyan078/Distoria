// Language of the game. The code and levels are written in English; when Tamil is on, every text is swapped as it appears
// on the page, using the list in lang-ta.js. Anything missing from the list stays in English.
const Lang = (() => {
  const isOn = () => Settings.get('lang') === 'ta';
  // texts with a changing part
  const PATTERNS = [
    [/^Task (\d) of (\d)$/, (a, b) => `டாஸ்க் ${a} / ${b}`], [/^Task (\d)$/, (a) => `டாஸ்க் ${a}`],
    [/^(Task|Phase) (\d): (.+?)\.?$/, (k, n, x) => `${k === 'Task' ? 'டாஸ்க்' : 'கட்டம்'} ${n}: ${t(x)}.`],
    [/^Next: Checkpoint (\d)$/, (n) => `அடுத்து: செக்பாயிண்ட் ${n}`],
    [/^Checkpoint (\d) complete$/i, (n) => `செக்பாயிண்ட் ${n} முடிஞ்சது`], [/^Checkpoint (\d)$/, (n) => `செக்பாயிண்ட் ${n}`],
    [/^Checkpoint (\d): (.+?)\.?$/, (n, x) => `செக்பாயிண்ட் ${n}: ${t(x)}.`],
    [/^Checkpoint (\d), task (\d)$/, (n, k) => `செக்பாயிண்ட் ${n}, டாஸ்க் ${k}`], [/^(\d)\. (.+)$/, (n, x) => `${n}. ${t(x)}`],
    [/^Continuing from task (\d)$/, (n) => `டாஸ்க் ${n}-ல இருந்து தொடருது`], [/^Checkpoint saved: (.+)$/, (x) => `சேவ் ஆயிடுச்சு: ${t(x)}`],
    [/^Picked up: (.+)$/, (x) => `எடுத்தாச்சு: ${t(x)}`], [/^Take the (.+)$/, (x) => `${t(x[0].toUpperCase() + x.slice(1))} எடுங்க`],
    [/^Data fragment (\d+) of (\d+): .*$/, (a, b) => `டேட்டா துண்டு ${a} / ${b}: பீட்டரோட வாய்ஸ் லாக்`],
    [/^Clue found \((\d\/3)\), saved to your journal \[(.+)\]$/, (n, k) => `துப்பு கிடைச்சது (${n}), ஜர்னல்ல இருக்கு [${k}]`],
    [/^Find Peter’s password clues \((.+)\)$/, (n) => `பீட்டரோட பாஸ்வேர்டு துப்புகளைக் கண்டுபிடிங்க (${n})`],
    [/^(.+) is Locked\.$/, (x) => `${t(x)} லாக் ஆயிருக்கு.`], [/^(.+) won't budge — it's anchored\.$/, (x) => `${t(x)} அசையாது, இறுக்கிப் பிடிச்சிருக்கு.`],
    [/^(.+) can't shrink any further\.$/, (x) => `${t(x)} இதுக்கு மேல சின்னதாகாது.`], [/^(.+) can't grow any larger\.$/, (x) => `${t(x)} இதுக்கு மேல பெரிசாகாது.`],
    [/^(.+) is already at rest size\.$/, (x) => `${t(x)} ஏற்கனவே பழைய சைஸ்லதான் இருக்கு.`], [/^(.+) Locked at (.+×)$/, (x, n) => `${t(x)} ${n} சைஸ்ல லாக் ஆயிடுச்சு`],
    [/^Sync (\d) \/ (\d)$/, (a, b) => `சிங்க் ${a} / ${b}`], [/^Screen: (.+)$/, (x) => `ஸ்க்ரீன்: ${x === '(empty)' ? '(காலி)' : x}`],
    [/^(.+): wrong size for a suit \((.+)\)$/, (x, y) => `${t(x)}: சூட்டுக்கு சைஸ் சரியில்ல (${t(y)})`], [/^LOCK (×\d+)$/, (n) => `லாக் ${n}`],
    [/^Coil (\d) in tune$/, (n) => `காயில் ${n} சரியா இருக்கு`], [/^Coil (\d)$/, (n) => `காயில் ${n}`], [/^Key (.+)$/, (k) => `${k} கீ`],
    [/^Wrong coil! Drain Coil (\d) next\.$/, (n) => `தப்பான காயில்! அடுத்து காயில் ${n}-ஐக் காலி பண்ணுங்க.`],
    [/^Coil (\d) offline \((.+)\)\. Ground your hot units!$/, (n, k) => `காயில் ${n} நின்னுடுச்சு (${k}). சூடான யூனிட்டை மெட்டல்ல இறக்குங்க!`],
    [/^Drain the coils, highest pitch first \((.+)\)$/, (n) => `உச்ச ஸ்வரத்துல ஆரம்பிச்சு காயிலைக் காலி பண்ணுங்க (${n})`],
    [/^Capacitor (C\d)$/, (n) => `கெபாசிட்டர் ${n}`], [/^(.+) SHORTED\. Too small! It re-swelled\.$/, (x) => `${t(x)} ஷார்ட் ஆயிடுச்சு. ரொம்பச் சின்னது! திரும்ப வீங்கிடுச்சு.`],
    [/^(.+) at spec \((.+)\)$/, (x, n) => `${t(x)} சரியான சைஸ் (${n})`], [/^Trace soldered: (\d) of 3\.$/, (n) => `லைன் சரியாயிடுச்சு: ${n} / 3.`],
    [/^Shrink the swollen capacitors to exactly 1\.00× \((.+)\)$/, (n) => `வீங்கின கெபாசிட்டரைச் சரியா 1.00× சைஸுக்குச் சின்னதாக்குங்க (${n})`],
    [/^Board the paper plane \(mass: (.+) of (.+) units needed\)$/, (a, b) => `பேப்பர் பிளேன்ல ஏறுங்க (எடை: ${a} / ${b} யூனிட்)`],
    [/^Not enough mass: (.+) of (.+) units\..*$/, (a, b) => `எடை போதல: ${a} / ${b} யூனிட். டெஸ்க்ல இருக்கிற ஸ்டேப்ளரையும் டேப் ரோலையும் உறிஞ்சுங்க.`],
    [/^Chip (QX.+)$/, (x) => `சிப் ${x}`], [/^Pull chip (.+)$/, (x) => `${x} சிப்பை எடுங்க`], [/^(.+) was a decoy! It shorted out and tripped the alarm\.$/, (x) => `${x} போலி! ஷார்ட் ஆகி அலாரம் அடிச்சிடுச்சு.`],
    [/^Lock the shaking coil couplings \((.+)\)$/, (n) => `ஆடுற காயிலை லாக் பண்ணுங்க (${n})`], [/^\(Voice logs found across the game: (.+)\.\)$/, (n) => `(கேம் முழுக்க கிடைச்ச வாய்ஸ் லாக்: ${n}.)`],
    [/^\[(\d)\] (.+)$/, (n, x) => `[${n}] ${t(x)}`],
  ];

  // the player's own keys, or the controller's buttons
  const keyName = (k) => Pad.text(`[${k}]`).slice(1, -1);
  const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => {
    const pad = Pad.active, touch = !pad && typeof TouchPad !== 'undefined' && TouchPad.on;
    if (touch && k === 'RM') return 'SHRINK பட்டனை';
    if (touch && k === 'LM') return 'GROW பட்டனை';
    if (touch && k === 'CLIMB') return 'ஜாய்ஸ்டிக்கை மேல தள்ளி';
    if (touch && k === 'FAST') return 'ஜாய்ஸ்டிக்கை முழுசா தள்ளினா';
    if (touch && k === 'WASD') return 'ஜாய்ஸ்டிக்';
    if (k === 'RM') return pad ? 'இடது ட்ரிகரை' : 'மவுஸ் வலது பட்டனை';
    if (k === 'LM') return pad ? 'வலது ட்ரிகரை' : 'மவுஸ் இடது பட்டனை';
    if (k === 'CLIMB') return pad ? 'இடது ஸ்டிக்கை மேல தள்ளி' : 'W அழுத்திப் பிடிச்சு';
    if (k === 'FAST') return pad ? 'இடது ஸ்டிக்கை க்ளிக் பண்ணினா' : 'Shift சேர்த்து அழுத்தினா';
    if (k === 'WASD') return pad ? 'இடது ஸ்டிக்' : 'W, A, S, D';
    return keyName(k);
  });

  // texts arrive with the player's keys already in them ("press X"), so those versions are listed too
  let variants = new Map(), made = '';
  function original(s) {
    const now = Pad.active + keyName('E') + JSON.stringify(Settings.get('keys'));
    if (now !== made) { made = now; variants = new Map(); for (const k in TAMIL) { const v = Pad.text(k); if (v !== k) variants.set(v, k); } }
    return variants.get(s);
  }
  const has = (k) => Object.prototype.hasOwnProperty.call(TAMIL, k);
  function find(s) {
    if (has(s)) return fill(TAMIL[s]);
    const o = original(s);
    if (o) return fill(TAMIL[o]);
    for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) return fn(...m.slice(1)); }
    return null;
  }
  // the text in Tamil, whatever language is chosen
  function t(text) {
    const s = text.trim();
    if (!/[A-Za-z]{2}/.test(s)) return text;
    let r = find(s);
    if (r === null) { // several sentences in one text
      const parts = s.split(/(?<=[.!?…”)])\s+/);
      if (parts.length > 1) { const all = parts.map(find); if (all.some((x) => x !== null)) r = all.map((x, i) => x ?? parts[i]).join(' '); }
    }
    return r === null ? text : text.match(/^\s*/)[0] + r + text.match(/\s*$/)[0];
  }

  // ----- the page -----
  const seen = new Map(); // text node -> [English, Tamil]
  function swap(n) {
    const old = seen.get(n);
    if (old && n.nodeValue === old[1]) { if (!isOn()) { seen.delete(n); n.nodeValue = old[0]; } return; }
    if (!isOn() || !n.parentElement || n.parentElement.closest('script, style, textarea, .logo, #film-title, .note-big')) return;
    const out = t(n.nodeValue);
    if (out !== n.nodeValue) { seen.set(n, [n.nodeValue, out]); n.nodeValue = out; }
  }
  function walk(root) {
    if (root.nodeType === 3) { swap(root); return; }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(swap);
  }
  // the element's HTML with its English text
  function english(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const s = seen.get(w.currentNode); if (s) { seen.delete(w.currentNode); w.currentNode.nodeValue = s[0]; } }
    return el.innerHTML;
  }
  function apply() {
    document.documentElement.lang = isOn() ? 'ta' : 'en';
    document.body.classList.toggle('ta', isOn());
    for (const n of seen.keys()) if (!n.isConnected) seen.delete(n);
    walk(document.body);
  }
  function start() {
    new MutationObserver((list) => {
      if (!isOn()) return;
      for (const m of list) if (m.type === 'characterData') swap(m.target); else m.addedNodes.forEach(walk);
      if (seen.size > 600) for (const n of seen.keys()) if (!n.isConnected) seen.delete(n);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    apply();
  }

  return {
    start, apply, english, t,
    get on() { return isOn(); },
    say: (text) => (isOn() ? t(text) : text),
    // whole letters, so a Tamil letter is never shown half typed
    letters: (text) => (isOn() && window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('ta').segment(text)].map((x) => x.segment) : [...text]),
  };
})();
Lang.start();
