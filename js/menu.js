// One icon set for menus and HUD: 24 px, thin rounded lines.
const ICONS = {
  target: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  shard: '<path d="M12 2.5 18 9l-6 12.5L6 9z"/><path d="M6 9h12M12 2.5V21"/>',
  bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  grip: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="3"/>',
  bag: '<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M8.5 8V6.5A2.5 2.5 0 0 1 11 4h2a2.5 2.5 0 0 1 2.5 2.5V8M4 13h16"/>',
  cap: '<path d="M9 3h6v13a3 3 0 0 1-6 0zM15 5l3 1v6"/>',
  note: '<path d="M4.5 4.5h15v10l-5 5h-10zM14.5 19.5v-5h5"/>',
  clip: '<path d="M8 7v9a4 4 0 0 0 8 0V6a2.7 2.7 0 0 0-5.4 0v9.5a1.3 1.3 0 0 0 2.6 0V8"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  video: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20.5h6M12 16.5v4"/>',
  keys: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M8 14h8"/>',
  mouse: '<rect x="6.5" y="2.5" width="11" height="19" rx="5.5"/><path d="M12 6v4"/>',
  mouseL: '<rect x="6.5" y="2.5" width="11" height="19" rx="5.5"/><path d="M6.5 10h11M12 2.5V10"/><path d="M6.5 10V8A5.5 5.5 0 0 1 12 2.5V10z" fill="currentColor"/>',
  mouseR: '<rect x="6.5" y="2.5" width="11" height="19" rx="5.5"/><path d="M6.5 10h11M12 2.5V10"/><path d="M17.5 10V8A5.5 5.5 0 0 0 12 2.5V10z" fill="currentColor"/>',
  warn: '<path d="M12 3.5 21.5 20h-19zM12 10v4.5M12 17.2v.1"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
};
const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Every menu in the game: main menu, play, options, credits, about, pause, confirmations and end screens.

// Models by other artists. CC BY 4.0 asks for this credit, so keep it when the rest of Credits is written.
// Credits and About. Every line is its own element, so the Tamil version can swap it whole.
const block = (title, lines) => `<div><h3>${title}</h3>${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
const CREDITS = [
  block('Designed and developed by', ['<a href="https://karthikeyan078.github.io/" target="_blank" rel="noopener">Karthikeyan RV</a>']),
  block('Characters and animations', ['Mixamo (Adobe)']),
  block('Audio', ['Music and sound effects: made for the game', 'English voices: Kokoro TTS (Apache 2.0)', 'Tamil voices: Sarvam AI']),
  block('3D models', ['"Drone" by 31415926, Sketchfab, CC BY 4.0', '"Robot vacuum Cleaner Rob-vac" by darkfrei, Sketchfab, CC BY 4.0', '"Cat Model and Animation" by LostBoyz2078, Sketchfab, CC BY-NC 4.0']),
  block('Built with', ['Three.js (MIT licence)']),
  block('Fonts', ['Rajdhani, Inter, Roboto Mono, Orbitron, Share Tech Mono, Caveat and Anek Tamil (Google Fonts, SIL Open Font License)']),
].join('');
const ABOUT = () => [
  block('Distoria: Quantum Shrink', ['Liyan stayed late at the office. He only needed Peter’s computer for five minutes. Then Peter’s secret machine switched on, and Liyan woke up 1.8 cm tall.',
    'At sunrise the change becomes permanent. Before then, he has to cross a giant office and grow back to his real size.']),
  block('How you play', ['Use the Phase Grip to shrink objects and store their mass, or pour that mass back to make them grow. Turn everyday things into stairs, bridges and tools. Climb cables, ride a paper plane, slip into the computer itself, and stay hidden from Sweepy the robot cleaner, Qubit the cat and the security drone.']),
  `<div><h3>Five checkpoints</h3><ol>${Object.values(CHECKPOINTS).map((t) => `<li>${t}</li>`).join('')}</ol></div>`,
  block('Play', ['In your web browser, with keyboard and mouse or a game controller.', 'Languages: English and Tamil.']),
].join('');
// Works with mouse, keyboard (arrows, Enter, Esc) and controller.
const Menu = (() => {
  const $ = (id) => document.getElementById(id);
  let stack = [], tab = 'sound', draft = null, opened = 0, data = null, lastFocus = null, waiting = null;
  const api = { actions: {} };

  const LOGO = '<h1 class="logo" aria-label="Distoria: Quantum Shrink"><span>DISTORIA</span><small>QUANTUM <i>S</i><i>H</i><i>R</i><i>I</i><i>N</i><i>K</i></small></h1>';
  const item = (act, label, sub = '', off = false) => `<button class="mi${off ? ' off' : ''}" data-act="${act}"${off ? ' aria-disabled="true"' : ''}><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const list = (items) => `<nav class="mlist">${items.join('')}</nav>`;
  const head = (t) => `<h2 class="mhead">${t}</h2>`;
  // the F2 test menu (start anywhere) works only on the creator's own computer, never on the published site
  const TESTING = ['localhost', '127.0.0.1', ''].includes(location.hostname);

  // ----- settings rows -----
  const val = (k) => (draft && k in draft ? draft[k] : Settings.get(k));
  const slider = (k, label, max = 100, min = 0) => `<label class="row"><span>${label}</span><span class="sl"><input type="range" min="${min}" max="${max}" step="5" value="${val(k)}" data-key="${k}" style="--v:${(val(k) - min) / (max - min) * 100}%"><output>${val(k)}%</output></span></label>`;
  const toggle = (k, label, info = '') => `<div class="row"><span>${label}${info ? `<small>${info}</small>` : ''}</span><button class="tg" role="switch" aria-checked="${!!val(k)}" aria-label="${label}" data-tg="${k}"><i></i><em>${val(k) ? 'On' : 'Off'}</em></button></div>`;
  const choices = {};
  const pick = (k, label, opts, info = '') => {
    choices[k] = opts;
    const o = opts.find((x) => String(x[0]) === String(val(k))), t = o ? o[1] : 'Custom';
    return `<div class="row"><span>${label}${info ? `<small>${info}</small>` : ''}</span><button class="ch" data-ch="${k}" aria-label="${label}: ${t}"><i>${icon('back')}</i><em>${t}</em><i class="r">${icon('back')}</i></button></div>`;
  };
  const LMH = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
  const size = (s) => { const r = Math.min(devicePixelRatio, 1.5) * s / 100; return `${Math.round(innerWidth * r)} × ${Math.round(innerHeight * r)}`; };
  const bindRow = (a, label) => `<div class="row"><span>${label}</span><button class="kb" data-bind="${a}" aria-label="Change key for ${label}">${Settings.keyName(Settings.keyOf(a))}</button></div>`;
  const mouseRow = (label, ic, text) => `<div class="row"><span>${label}</span><span class="ms">${icon(ic)}${text}</span></div>`;

  const TABS = {
    sound: () => [`
      ${slider('master', 'Master volume')}${slider('music', 'Music volume')}${slider('sfx', 'Sound effects volume')}${slider('voiceVol', 'Voice volume')}
      ${toggle('mute', 'Mute all sound')}
      <h3>Voice and story</h3>
      ${pick('lang', 'Language', [['en', 'English'], ['ta', 'தமிழ்']])}
      ${toggle('voice', 'Voices', 'Story, characters and instructions')}${toggle('speakSteps', 'Read instructions aloud')}${toggle('intro', 'Opening film')}${toggle('brief', 'Task cutscenes')}`,
    '<button class="sb" data-act="resetSound">Reset to default</button>'],
    video: () => [`
      ${pick('res', 'Resolution', [[100, size(100)], [85, size(85)], [70, size(70)], [50, size(50)]])}
      ${pick('display', 'Display mode', [['window', 'Windowed'], ['full', 'Fullscreen']])}
      ${pick('quality', 'Graphics quality', LMH)}
      ${pick('texture', 'Texture quality', LMH)}
      ${pick('shadow', 'Shadow quality', LMH)}
      ${pick('aa', 'Anti-aliasing', [['off', 'Off'], ['on', 'On']], 'Changes when the next checkpoint loads')}
      ${slider('brightness', 'Brightness', 150, 50)}
      <div class="row dim"><span>V-Sync<small>Always on in a web browser</small></span><button class="tg" role="switch" aria-checked="true" aria-label="V-Sync" disabled><i></i><em>On</em></button></div>`,
    '<button class="sb main" data-act="applyVideo">Apply changes</button><button class="sb" data-act="resetVideo">Reset to default</button>'],
    controls: () => [`
      ${slider('sens', 'Mouse sensitivity', 200, 20)}
      ${mouseRow('Camera movement', 'mouse', 'Move mouse')}${mouseRow('Shrink an object', 'mouseR', 'Hold right button')}${mouseRow('Grow an object', 'mouseL', 'Hold left button')}
      <h3>Keys <small>Select one, then press the new key</small></h3>
      ${bindRow('forward', 'Move forward')}${bindRow('back', 'Move back')}${bindRow('left', 'Move left')}${bindRow('right', 'Move right')}
      ${bindRow('jump', 'Jump')}${bindRow('interact', 'Interact')}${bindRow('sprint', 'Sprint')}${bindRow('inventory', 'Inventory and journal')}${bindRow('pause', 'Pause')}
      ${bindRow('scan', 'Scan')}${bindRow('snap', 'Return object to its size')}${bindRow('lock', 'Lock object size')}${bindRow('hint', 'Show the way')}
      <h3>Help</h3>
      ${toggle('card', 'Instructions on screen')}${toggle('marker', 'Always show the way')}`,
    '<button class="sb" data-act="resetControls">Restore default controls</button>'],
  };

  // ----- screens -----
  const SCREENS = {
    main: () => LOGO + list([item('go:play', 'Play'), item('go:options', 'Options'), item('go:stats', 'Stats'), item('go:credits', 'Credits'), item('go:about', 'About'), item('exit', 'Exit')]),
    play: () => {
      const s = api.save();
      return LOGO + list([item('newGame', 'New game'), item('continue', 'Continue game', s ? s.text : 'No saved game yet', !s), item('back', 'Back')]);
    },
    options: () => {
      const [rows, foot] = TABS[tab]();
      const t = (k, ic, n) => `<button class="tab" role="tab" aria-selected="${tab === k}" data-tab="${k}">${icon(ic)}${n}</button>`;
      return `<section class="opt">${head(stack.includes('pause') ? 'Settings' : 'Options')}
        <div class="tabs" role="tablist">${t('sound', 'sound', 'Sound')}${t('video', 'video', 'Video')}${t('controls', 'keys', 'Controls')}</div>
        <div class="rows">${rows}</div>
        <footer>${foot}<button class="sb" data-act="back">Back</button></footer></section>`;
    },
    credits: () => `<section class="doc">${head('Credits')}<div class="cr">${CREDITS}</div><footer><button class="sb" data-act="back">Back</button></footer></section>`,
    about: () => `<section class="doc">${head('About')}<div class="ab">${ABOUT()}</div><footer><button class="sb" data-act="back">Back</button></footer></section>`,
    // after New game, when the game is connected to the creator's Sheet
    player: () => {
      const p = Online.me || {};
      return `<form class="doc">${head('Who is playing?')}
        <label class="fld"><span>Name</span><input type="text" name="name" maxlength="24" autocomplete="nickname" value="${escapeHtml(p.name || '')}"></label>
        <label class="fld"><span>Email <small>Optional</small></span><input type="email" name="email" maxlength="80" autocomplete="email" value="${escapeHtml(p.email || '')}"></label>
        <label class="agree"><input type="checkbox" name="agree"><span>I agree that my name, email, results and feedback are saved, so the creator can improve the game. Other players can see my name, achievements and times, but never my email.</span></label>
        <p class="err" role="alert"></p>
        <footer><button class="sb main" data-act="savePlayer">Start game</button><button type="button" class="sb" data-act="back">Back</button></footer></form>`;
    },
    feedback: () => `<form class="doc">${head('How was it?')}
      <div class="stars" role="group" aria-label="Rating">${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="sb" data-act="rate:${i}" aria-pressed="false">${i}</button>`).join('')}<span>1 is bad, 5 is great</span></div>
      <label class="fld"><span>What did you like, or not like?</span><textarea name="comment" maxlength="1500" rows="3"></textarea></label>
      <label class="fld"><span>Did you find a bug? What happened?</span><textarea name="bug" maxlength="1500" rows="3"></textarea></label>
      <footer><button class="sb main" data-act="sendFeedback">Send and continue</button><button type="button" class="sb" data-act="back">Skip</button></footer></form>`,
    stats: () => `<section class="doc">${head('Stats')}<div id="stats-body" class="rows"><p>${Online.on ? 'Loading' : 'Player stats are not connected yet.'}</p></div><footer><button class="sb" data-act="back">Back</button></footer></section>`,
    pause: () => `<h2 class="mtitle">Game paused</h2>${list([item('resume', 'Resume'), item('go:options', 'Settings'), item('leave', 'Exit')])}`,
    ready: () => `<p class="over">Checkpoint ${data.n}</p><h2 class="mtitle">${data.title}</h2>${list([item('start', 'Start')])}`,
    end: () => `<h2 class="mtitle">${escapeHtml(data.title.replace(/^CHECKPOINT (\d) COMPLETE$/, 'Checkpoint $1 complete'))}</h2><p class="endtext">${escapeHtml(data.text)}</p><dl>${data.stats.map(([k, t]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(t)}</dd></div>`).join('')}</dl>${list(data.buttons.map((b, i) => item('end:' + i, b.label)))}`,
    select: () => `<section class="doc">${head('Test: start anywhere')}<div class="rows">${[1, 2, 3, 4, 5].map((n) => `<h3>${n}. ${CHECKPOINTS[n]}</h3><div class="pick">${[1, 2, 3, 4].map((t) => `<button class="sb" data-act="jump:${n}:${t}">Task ${t}</button>`).join('')}</div>`).join('')}</div><footer><button class="sb" data-act="back">Back</button></footer></section>`,
    bye: () => `<h2 class="mtitle">See you soon</h2><p class="endtext">You can close this tab now.</p>${list([item('home', 'Main menu')])}`,
  };

  const inDialog = () => !$('dialog').classList.contains('hidden');
  // everything the arrow keys / controller can reach; the language switch (top right) too, except in a dialog
  const nav = () => [...(inDialog() ? $('dialog') : $('menu-stage')).querySelectorAll('button:not(:disabled), input, textarea'), ...(inDialog() ? [] : [$('lang-switch')])].filter((b) => b.offsetParent);
  // the highlighted control (a class, because :focus disappears while the browser window is in the background)
  function mark(el) { document.querySelectorAll('#menu .sel').forEach((b) => b.classList.remove('sel')); if (el && el.matches('button, input, textarea')) el.classList.add('sel'); }
  $('menu').addEventListener('focusin', (e) => mark(e.target));
  function focus(el) { if (el) { lastFocus = el; mark(el); el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } }

  function draw(fresh = true) {
    const name = stack[stack.length - 1], st = $('menu-stage'), a = document.activeElement;
    const old = !fresh && a ? ['key', 'tg', 'ch', 'tab', 'bind', 'act'].map((k) => [k, a.dataset[k]]).find((p) => p[1]) : null;
    const top = (st.querySelector('.rows') || {}).scrollTop;
    st.innerHTML = SCREENS[name]();
    st.className = 's-' + name;
    $('lang-switch').setAttribute('aria-checked', String(Lang.on)); // on = Tamil
    if (fresh) { void st.offsetWidth; st.classList.add('in'); }
    $('menu').dataset.over = stack.includes('pause') || name === 'end' ? 'game' : name === 'ready' ? 'ready' : 'title';
    if (!fresh && st.querySelector('.rows')) st.querySelector('.rows').scrollTop = top;
    if (fresh && name === 'stats') loadStats();
    focus((name === 'player' && fresh && st.querySelector('input')) || (old && st.querySelector(`[data-${old[0]}="${old[1]}"]`)) || st.querySelector('.mi:not(.off)') || st.querySelector('.tab[aria-selected="true"]') || nav()[0]);
  }
  async function loadStats() {
    if (!Online.on) return;
    let html = '<p>Stats could not be loaded. Check your internet and try again.</p>';
    try {
      const s = await Online.stats();
      const time = (t) => (t ? `${t >= 3600 ? Math.floor(t / 3600) + 'h ' : ''}${Math.floor(t % 3600 / 60)}m ${t % 60}s` : '');
      html = `<div class="sum"><div><b>${+s.players}</b>Players so far</div><div><b>${+s.finished}</b>Finished the game</div></div>${s.list.length ? `<table><thead><tr><th>Player</th><th>Checkpoints</th><th>Time</th><th>Achievements</th></tr></thead><tbody>${s.list.map((p) => `<tr><td>${escapeHtml(String(p.name))}</td><td>${+p.passed} / 5</td><td>${time(+p.time)}</td><td>${p.achievements.map((a) => escapeHtml(String(a))).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<p>No players yet. Be the first!</p>'}`;
    } catch (e) { /* message above */ }
    if ($('stats-body')) $('stats-body').innerHTML = html;
  }
  function open(name, d) {
    if (d) data = d;
    draft = null;
    stack.push(name); opened = performance.now();
    $('menu').classList.remove('hidden');
    document.body.classList.add('menu-on');
    draw();
  }
  function hideDialog() { $('dialog').classList.add('hidden'); $('dialog').innerHTML = ''; }
  function close() {
    stack = []; waiting = null;
    hideDialog();
    $('menu').classList.add('hidden');
    document.body.classList.remove('menu-on');
    if (document.activeElement) document.activeElement.blur();
  }
  function back() {
    if (waiting) { waiting = null; draw(false); return; }
    if (inDialog()) { hideDialog(); focus(lastFocus && lastFocus.isConnected ? lastFocus : nav()[0]); return; }
    const top = stack[stack.length - 1];
    if (top === 'pause') { api.actions.resume(); return; }
    if (top === 'feedback') { data.run(); return; }
    if (stack.length < 2 || top === 'bye') return;
    if (draft && Video.r) Video.r.toneMappingExposure = 1.25 * Settings.get('brightness') / 100; // undo the preview
    stack.pop(); draft = null;
    draw();
  }

  function dialog({ title, text, note = '', yes, run }) {
    const from = document.activeElement;
    $('dialog').innerHTML = `<div class="dlg" role="alertdialog" aria-labelledby="dlg-t">${icon('warn')}<h2 id="dlg-t">${title}</h2><p>${text}</p>${note ? `<p class="nt">${note}</p>` : ''}<div><button class="sb warn" data-act="yes">${yes}</button><button class="sb" data-act="back">Cancel</button></div></div>`;
    $('dialog').classList.remove('hidden');
    api.run = run;
    focus($('dialog').querySelector('[data-act="back"]'));
    lastFocus = from;
  }

  // ----- what the buttons do (main.js adds newGame, continue, start, resume, leave, jump) -----
  Object.assign(api.actions, {
    back,
    yes() { hideDialog(); api.run(); },
    // a browser only lets a page close tabs that it opened itself
    exit: () => dialog({ title: 'Exit game?', text: 'Are you sure you want to exit Distoria: Quantum Shrink?', yes: 'Yes, exit', run: () => { window.close(); setTimeout(() => open('bye'), 150); } }),
    home: () => { stack = []; open('main'); },
    lang: () => { const sw = document.activeElement === $('lang-switch'); Settings.set('lang', Lang.on ? 'en' : 'ta'); draw(false); if (sw) focus($('lang-switch')); },
    savePlayer() {
      const f = $('menu-stage').querySelector('form'), name = f.name.value.trim(), email = f.email.value.trim();
      const wrong = !name ? ['name', 'Please type your name.'] : email && !f.email.checkValidity() ? ['email', 'This email does not look right. Fix it, or leave it empty.'] : !f.agree.checked ? ['agree', 'Please tick the box to agree.'] : null;
      if (wrong) { f.querySelector('.err').textContent = wrong[1]; focus(f.elements[wrong[0]]); return; }
      Online.join(name, email);
      api.startNew();
    },
    rate(i) { data.rating = +i; $('menu-stage').querySelectorAll('.stars .sb').forEach((b, k) => b.setAttribute('aria-pressed', k < i)); },
    sendFeedback() {
      const f = $('menu-stage').querySelector('form'), d = { n: data.n, rating: data.rating || '', comment: f.comment.value.trim(), bug: f.bug.value.trim() };
      if (d.rating || d.comment || d.bug) Online.feedback(d);
      data.run();
    },
    resetSound: () => { Settings.reset('sound'); draw(false); },
    resetVideo: () => { Settings.reset('video'); draft = null; Video.apply(); draw(false); },
    resetControls: () => { Settings.set('sens', 100); Settings.resetKeys(); draw(false); },
    applyVideo: () => { for (const k in draft || {}) Settings.set(k, draft[k]); draft = null; Video.apply(); draw(false); },
  });
  function change(k, value) {
    if (stack[stack.length - 1] !== 'options' || tab !== 'video') { Settings.set(k, value); return; }
    draft = draft || {}; // video settings wait for "Apply changes"
    draft[k] = value;
    if (k === 'quality') Object.assign(draft, { texture: value, shadow: value, res: { low: 70, medium: 85, high: 100 }[value] });
    else if (['texture', 'shadow', 'res'].includes(k)) draft.quality = 'custom';
  }
  function cycle(k, dir) {
    const o = choices[k], i = o.findIndex((x) => String(x[0]) === String(val(k)));
    change(k, o[(i + dir + o.length) % o.length][0]);
    draw(false);
  }

  $('menu').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    Sound.init(); Sound.click();
    if (b.classList.contains('off')) return;
    if (d.tab) { tab = d.tab; draft = null; draw(false); } else if (d.tg) { change(d.tg, !val(d.tg)); draw(false); }
    else if (d.ch) cycle(d.ch, e.detail && e.clientX < b.getBoundingClientRect().left + b.offsetWidth / 2 ? -1 : 1);
    else if (d.bind) { waiting = d.bind; b.classList.add('wait'); b.textContent = 'Press a key'; }
    else if (d.act) {
      const [a, ...x] = d.act.split(':');
      if (a === 'go') open(x[0]);
      else if (a === 'end') data.buttons[+x[0]].onClick();
      else api.actions[a](...x);
    }
  });
  $('menu').addEventListener('submit', (e) => e.preventDefault());
  $('menu').addEventListener('input', (e) => {
    const r = e.target, k = r.dataset.key;
    if (!k) return;
    r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min) * 100 + '%');
    r.nextElementSibling.textContent = r.value + '%';
    change(k, +r.value);
    if (k === 'brightness') Video.r.toneMappingExposure = 1.25 * r.value / 100; // see it while choosing
  });
  // pointing at a button selects it, so there is only ever one highlight
  $('menu').addEventListener('mouseover', (e) => {
    const b = e.target.closest('.mi, .tab, .sb, .ch, .tg, .kb');
    if (b && !b.disabled && !waiting && b !== document.activeElement) { if (!inDialog()) lastFocus = b; mark(b); b.focus({ preventScroll: true }); }
  });

  // dir: up, down, left or right
  function move(dir) {
    const a = document.activeElement, all = nav();
    if (!all.includes(a)) { focus(lastFocus && all.includes(lastFocus) ? lastFocus : all[0]); return; }
    const across = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
    if (across && a.type === 'range') { a.value = +a.value + sign * 5; a.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (across && a.dataset.ch) { cycle(a.dataset.ch, sign); return; }
    const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, score = Infinity;
    for (const b of all) {
      const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      const along = (across ? dx : dy) * sign, off = across ? Math.abs(dy) : Math.max(0, q.left - r.right, r.left - q.right);
      if (b === a || along < 4 || (across && off > 40 && !a.classList.contains('tab'))) continue;
      if (along + off * 3 < score) { score = along + off * 3; best = b; }
    }
    if (best) { const keep = lastFocus; focus(best); if (inDialog()) lastFocus = keep; }
  }

  addEventListener('keydown', (e) => {
    if (!stack.length) return;
    if (waiting) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code !== 'Escape' || waiting === 'pause') Settings.bind(waiting, e.code);
      waiting = null;
      draw(false);
      return;
    }
    const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
    const typing = e.target.matches && e.target.matches('input[type=text], input[type=email], textarea');
    if (d && typing && (e.target.tagName === 'TEXTAREA' || d === 'left' || d === 'right')) return; // moves the text cursor
    if (d) { e.preventDefault(); move(d); } else if (e.code === 'Escape' && performance.now() - opened > 300) { e.stopImmediatePropagation(); back(); }
    else if (e.code === 'F2' && TESTING && stack[stack.length - 1] === 'main') open('select');
  }, true);

  Object.defineProperties(api, { isOpen: { get: () => stack.length > 0 }, top: { get: () => stack[stack.length - 1] } });
  return Object.assign(api, {
    open, close, back, move, dialog,
    refresh() { if (stack[stack.length - 1] === 'options') draw(false); },
    press() { const a = document.activeElement; if (nav().includes(a)) a.click(); else focus(nav()[0]); },
  });
})();
