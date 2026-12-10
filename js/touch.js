// Phones and tablets: an on-screen joystick and buttons that press the same keys as the keyboard, so every level works.
// Left thumb: the joystick appears where it lands. Right thumb: drag anywhere to look, and the buttons.
// Only used on touch screens (or with ?touch in the address). To take it out, delete this file and its <script> line.
// It needs nothing from the other files: it finds the game in window.distoria and runs right after the controller each frame.
const TouchPad = (() => {
  const api = { on: false, text: (s) => s, update() {}, input: null, level: null, pause: null };
  const forced = new URLSearchParams(location.search).has('touch');
  if (!forced && !(matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0)) return api;
  api.on = true;
  document.body.classList.add('touch');

  // phones are slower than computers: start with light graphics (the player can change them in Options)
  try {
    if (!localStorage.getItem('distoria.settings')) {
      [['quality', 'low'], ['texture', 'medium'], ['shadow', 'low'], ['res', 85], ['aa', 'off']].forEach(([k, v]) => Settings.set(k, v));
    }
  } catch (e) { /* storage unavailable */ }

  // ----- button names in texts ("press E" becomes "press USE") -----
  const NAME = { E: 'USE', Space: 'JUMP', Enter: 'SKIP', Q: 'SCAN', F: 'SNAP', R: 'LOCK', Tab: 'JOURNAL', H: 'HINT', G: 'REPEAT' };
  const cap = (m, w) => (/^[A-Z]/.test(m) ? w[0].toUpperCase() + w.slice(1) : w);
  api.text = (s) => (!s ? s : s
    .replace(/hold <b>Shift<\/b>/g, 'push the <b>joystick</b> all the way')
    .replace(/<b>A<\/b>\/<b>D<\/b>/g, '<b>joystick</b>')
    .replace(/W, A, S and D/g, 'the joystick')
    .replace(/hold W\b/gi, (m) => cap(m, 'push the joystick up'))
    .replace(/hold Shift\b/gi, (m) => cap(m, 'push the joystick all the way'))
    .replace(/(the )?right mouse( button)?/gi, 'the SHRINK button')
    .replace(/(hold(?:ing)? |\()(the )?left mouse( button)?/gi, '$1the GROW button') // "the left mouse button" alone is the giant mouse on the desk
    .replace(/((?:press|with) (?:<b>)?|<b>|\[)(E|Space|Enter|Q|F|R|Tab|H|G)\b/gi, (m, a, k) => (NAME[k] ? a + NAME[k] : m)));

  // ----- the controls -----
  const btn = (k, label, cls = '', key = '') => `<button type="button" class="t-b ${cls}" data-k="${k}">${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;
  const el = document.createElement('div');
  el.id = 'touch';
  el.className = 'hidden'; // until the game is running
  el.innerHTML = `
    <div class="t-stick hidden"><i></i></div>
    <div class="t-top">${btn('KeyH', 'HINT', '', 'H')}${btn('KeyG', 'REPEAT', '', 'G')}${btn('Tab', 'JOURNAL', '', 'Tab')}${btn('Escape', 'II', 't-pause')}</div>
    <div class="t-pad">
      ${btn('KeyQ', 'SCAN', 't-sm', 'Q')}${btn('KeyF', 'SNAP', 't-sm', 'F')}${btn('KeyR', 'LOCK', 't-sm', 'R')}
      ${btn('Mouse2', 'SHRINK', 't-grip t-shrink')}${btn('Mouse0', 'GROW', 't-grip t-grow')}
      ${btn('KeyE', 'USE', 't-use', 'E')}${btn('Space', 'JUMP', 't-jump', 'Space')}
    </div>
    <button type="button" class="t-b t-skip hidden" data-k="Enter">SKIP ›</button>`;
  document.body.appendChild(el);
  const rotate = document.createElement('div');
  rotate.id = 'rotate';
  rotate.innerHTML = '<div><b>⟳</b><p>Turn your phone sideways to play.</p></div>';
  document.body.appendChild(rotate);
  const stickEl = el.querySelector('.t-stick'), knob = stickEl.querySelector('i'), skipBtn = el.querySelector('.t-skip');
  const R = 56; // joystick reach in pixels
  let stick = null, look = null, lookDX = 0, lookDY = 0;
  const btnDown = new Map(); // pointer -> key it holds
  const held = new Set(); // keys the joystick holds right now

  // the running game (main.js puts it in window.distoria)
  const game = () => {
    const L = window.distoria && window.distoria.level;
    if (L && L !== api.level) { api.level = L; api.input = L.input; }
    return api.level;
  };
  const press = (k) => {
    const { input } = api;
    if (!input) return;
    if (k === 'Escape') { // pause, as the Esc key does
      if (api.pause) api.pause(true); else dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
      return;
    }
    input.down.add(k); input.pressed.add(k);
  };
  const release = (k) => { if (api.input) api.input.down.delete(k); };

  // Android: fullscreen and sideways after the first tap (iPhones keep the browser bars)
  addEventListener('pointerdown', () => {
    const d = document.documentElement;
    if (!document.fullscreenElement && d.requestFullscreen) {
      d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
    }
    Sound.init();
  }, { once: true });
  addEventListener('touchend', () => Sound.init(), { once: true }); // iPhones unlock sound on touchend

  // one finger: on a button, the joystick (left side) or looking around (right side)
  const playing = () => game() && !Menu.isOpen && api.level.mode === 'play' && !document.body.classList.contains('brief');
  function down(id, x, y, target) {
    const b = target && target.closest && target.closest('#touch .t-b');
    if (b) { b.classList.add('on'); btnDown.set(id, b); press(b.dataset.k); return true; }
    if (!playing() || (target && target.closest && target.closest('#choice, #journal, #note-overlay, #menu, #dialog, #skip'))) return false;
    if (x < innerWidth * 0.45) {
      if (stick) return false;
      stick = { id, x, y, dx: 0, dy: 0 };
      stickEl.style.left = x + 'px'; stickEl.style.top = y + 'px';
      knob.style.transform = '';
      stickEl.classList.remove('hidden');
    } else if (!look) look = { id, x, y };
    else return false;
    return true;
  }
  function move(id, x, y) {
    if (stick && stick.id === id) {
      stick.dx = x - stick.x; stick.dy = y - stick.y;
      const d = Math.hypot(stick.dx, stick.dy), k = d > R ? R / d : 1;
      knob.style.transform = `translate(${stick.dx * k}px, ${stick.dy * k}px)`;
      stickEl.classList.toggle('fast', d > R * 1.35);
    } else if (look && look.id === id) {
      lookDX += x - look.x; lookDY += y - look.y;
      look.x = x; look.y = y;
    }
  }
  function up(id) {
    const b = btnDown.get(id);
    if (b) { btnDown.delete(id); b.classList.remove('on'); release(b.dataset.k); }
    if (stick && stick.id === id) { stick = null; stickEl.classList.add('hidden'); }
    if (look && look.id === id) look = null;
  }
  const opt = { capture: true, passive: false };
  if (window.PointerEvent) {
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      if (down(e.pointerId, e.clientX, e.clientY, e.target) && e.target.closest('#touch')) e.preventDefault();
    }, opt);
    addEventListener('pointermove', (e) => move(e.pointerId, e.clientX, e.clientY), opt);
    addEventListener('pointerup', (e) => up(e.pointerId), opt);
    addEventListener('pointercancel', (e) => up(e.pointerId), opt);
  } else { // older phones without pointer events
    const each = (e, fn) => { for (const t of e.changedTouches) fn(t); };
    addEventListener('touchstart', (e) => each(e, (t) => { if (down(t.identifier, t.clientX, t.clientY, t.target) && t.target.closest('#touch')) e.preventDefault(); }), opt);
    addEventListener('touchmove', (e) => each(e, (t) => move(t.identifier, t.clientX, t.clientY)), opt);
    addEventListener('touchend', (e) => each(e, (t) => up(t.identifier)), opt);
    addEventListener('touchcancel', (e) => each(e, (t) => up(t.identifier)), opt);
  }

  // notes, the journal and films close with a tap
  const tapKey = { 'note-overlay': 'KeyE', journal: 'Tab', skip: 'Enter' };
  for (const id in tapKey) {
    const t = document.getElementById(id);
    if (t) t.addEventListener('click', () => press(tapKey[id]));
  }
  // choices: tap an option
  const opts = document.getElementById('choice-opts');
  if (opts) opts.addEventListener('click', (e) => { const b = e.target.closest('.btn'); if (b) press('Digit' + ([...opts.children].indexOf(b) + 1)); });
  for (const t of document.querySelectorAll('#skip, #note-overlay .note-hint, #journal .note-hint')) t.innerHTML = t.id === 'skip' ? 'Tap here to skip' : 'Tap to close';

  // ----- every frame, after the controller -----
  function tick() {
    if (!game()) return;
    const { input, level } = api;
    const show = playing() && !Pad.active;
    el.classList.toggle('hidden', !show && !level.brief);
    el.classList.toggle('only-skip', !show);
    skipBtn.classList.toggle('hidden', !level.brief);
    if (!show) { stick = null; look = null; stickEl.classList.add('hidden'); for (const [, b] of btnDown) { b.classList.remove('on'); release(b.dataset.k); } btnDown.clear(); }

    const want = new Set();
    if (stick) {
      const d = Math.hypot(stick.dx, stick.dy), m = Math.min(1, d / R);
      if (m > 0.15) {
        const x = stick.dx / d * m, y = stick.dy / d * m;
        input.stick = { x, y, m };
        if (y < -0.5) want.add('KeyW');
        if (y > 0.5) want.add('KeyS');
        if (x < -0.5) want.add('KeyA');
        if (x > 0.5) want.add('KeyD');
        if (d > R * 1.35) want.add('ShiftLeft');
      }
    }
    for (const c of held) if (!want.has(c)) input.down.delete(c);
    held.clear();
    for (const c of want) { input.down.add(c); held.add(c); }
    // look: a drag across the screen turns about half a circle
    const k = 1.6 * (level.grip && level.grip.target ? 0.6 : 1);
    input.dx += lookDX * k; input.dy += lookDY * k * 0.8;
    lookDX = 0; lookDY = 0;
  }
  const padUpdate = Pad.update;
  Pad.update = (dt) => { padUpdate(dt); tick(); };
  return api;
})();
