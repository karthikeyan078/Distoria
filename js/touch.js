// Phones and tablets: an on-screen joystick and buttons that press the same keys as the keyboard, so every level works.
// Left thumb: the joystick appears where it lands. Right thumb: drag anywhere to look, and the buttons.
// Only used on touch screens (or with ?touch in the address). To take it out, delete this file and its <script> line.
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

  const press = (k) => {
    const { input } = api;
    if (!input) return;
    if (k === 'Escape') { if (api.pause) api.pause(true); return; }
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

  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.t-b');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    b.setPointerCapture(e.pointerId);
    b.classList.add('on');
    btnDown.set(e.pointerId, b);
    press(b.dataset.k);
  });
  const up = (e) => {
    const b = btnDown.get(e.pointerId);
    if (b) { btnDown.delete(e.pointerId); b.classList.remove('on'); release(b.dataset.k); }
    if (stick && stick.id === e.pointerId) { stick = null; stickEl.classList.add('hidden'); }
    if (look && look.id === e.pointerId) look = null;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);

  // the joystick and looking around: anywhere on the game itself, while playing
  const playing = () => api.level && !Menu.isOpen && api.level.mode === 'play' && !document.body.classList.contains('brief');
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !playing() || e.target.closest('#touch .t-b, #choice, #journal, #note-overlay, #menu, #dialog, #skip')) return;
    if (e.clientX < innerWidth * 0.45) {
      if (stick) return;
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px';
      knob.style.transform = '';
      stickEl.classList.remove('hidden');
    } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (stick && stick.id === e.pointerId) {
      stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y;
      const d = Math.hypot(stick.dx, stick.dy), k = d > R ? R / d : 1;
      knob.style.transform = `translate(${stick.dx * k}px, ${stick.dy * k}px)`;
      stickEl.classList.toggle('fast', d > R * 1.35);
    } else if (look && look.id === e.pointerId) {
      lookDX += e.clientX - look.x; lookDY += e.clientY - look.y;
      look.x = e.clientX; look.y = e.clientY;
    }
  });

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
  api.update = () => {
    const { input, level } = api;
    if (!input || !level) return;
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
  };
  return api;
})();
