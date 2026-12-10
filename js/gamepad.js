// Controller support. The pad is turned into the same key codes the keyboard uses, so every level works with it.
// It also moves through the menus, and swaps the on-screen button names while it is being used.
const Pad = (() => {
  const $ = (id) => document.getElementById(id);
  const DEAD = 0.18;
  // button number -> key it stands for
  const PLAY = { 0: 'Space', 2: 'KeyE', 3: 'KeyQ', 4: 'KeyF', 5: 'KeyR', 6: 'Mouse2', 7: 'Mouse0', 8: 'Tab', 12: 'KeyH', 13: 'KeyG' };
  const XBOX = { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', View: 'View', Menu: 'Menu' };
  const PS = { A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Share', Menu: 'Options' };
  let names = XBOX, active = false, index = -1, prev = [], prevDir = '', repeat = 0, sprint = false, item = null;
  const held = new Set(); // key codes the pad is holding down right now

  // ----- button names in texts -----
  function text(s) {
    if (!active && typeof TouchPad !== 'undefined' && TouchPad.on) return TouchPad.text(s); // phones: the on-screen button names
    if (!active || !s) return Settings.keyText(s);
    const n = names, key = { E: n.X, Space: n.A, Enter: n.B, Q: n.Y, F: n.LB, R: n.RB, Tab: n.View, H: 'D-pad up', G: 'D-pad down' };
    const cap = (m, w) => (/^[A-Z]/.test(m) ? w[0].toUpperCase() + w.slice(1) : w);
    return s
      .replace(/hold <b>Shift<\/b>/g, 'use the <b>D-pad</b>')
      .replace(/<b>A<\/b>\/<b>D<\/b>/g, '<b>Left stick</b>')
      .replace(/W, A, S and D/g, 'the left stick')
      .replace(/hold W\b/gi, (m) => cap(m, 'push the left stick up'))
      .replace(/hold Shift\b/gi, (m) => cap(m, 'click the left stick'))
      .replace(/(the )?right mouse( button)?/gi, 'the left trigger')
      .replace(/(hold(?:ing)? |\()(the )?left mouse( button)?/gi, '$1the right trigger') // "the left mouse button" alone is the giant mouse on the desk
      .replace(/((?:press|with) (?:<b>)?|<b>|\[)(E|Space|Enter|Q|F|R|Tab|H|G)\b/gi, (m, a, k) => (key[k] ? a + key[k] : m));
  }

  const keep = new Map(); // keyboard version of fixed texts
  function setActive(on) {
    if (on === active) return;
    active = on;
    document.body.classList.toggle('pad', on);
    if (!on && item) { item.classList.remove('pad-sel'); item = null; }
    const swap = (el, html) => { if (!keep.has(el)) keep.set(el, Lang.english(el)); el.innerHTML = on ? html(keep.get(el)) : keep.get(el); };
    document.querySelectorAll('#skip, #note-overlay .note-hint, #journal .note-hint').forEach((el) => swap(el, text));
    if (api.onChange) api.onChange();
  }
  addEventListener('keydown', () => setActive(false));
  addEventListener('mousedown', () => setActive(false));
  addEventListener('mousemove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 4) setActive(false); });

  // ----- menus -----
  const open = (id) => { const el = $(id); return el && !el.classList.contains('hidden') ? el : null; };
  const menu = () => (Menu.isOpen ? $('menu') : open('choice'));

  function select(el) {
    if (item) item.classList.remove('pad-sel');
    item = el;
    if (el) { el.classList.add('pad-sel'); el.scrollIntoView({ block: 'nearest' }); }
  }

  function updateMenu(root, dir, hit) {
    if (root.id === 'menu') {
      if (dir) Menu.move(dir);
      if (hit(0)) Menu.press();
      else if (hit(1) || (hit(9) && Menu.top === 'pause')) Menu.back();
      return;
    }
    const list = [...root.querySelectorAll('#choice-opts .btn')];
    if (!list.includes(item)) select(list[0]);
    if (!item) return;
    if (dir) {
      const mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const [x, y] = mid(item), across = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
      let best = null, score = Infinity;
      for (const b of list) {
        const [bx, by] = mid(b), along = (across ? bx - x : by - y) * sign, off = Math.abs(across ? by - y : bx - x);
        if (along < 5 || (across && off > 20)) continue;
        if (along * 3 + off < score) { score = along * 3 + off; best = b; }
      }
      if (best) select(best);
    }
    if (hit(0)) api.input.pressed.add('Digit' + (list.indexOf(item) + 1));
  }

  // ----- every frame -----
  function update(dt) {
    const { input, level } = api;
    input.stick = null;
    const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
    const isDown = (p, i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.3);
    const gp = pads.find((p) => p.buttons.some((b, i) => isDown(p, i))) || pads.find((p) => p.index === index);
    const want = new Set();
    if (gp) {
      const now = gp.buttons.map((b, i) => isDown(gp, i));
      if (gp.index !== index) { // first press only wakes the controller up
        index = gp.index; prev = now; names = /054c|playstation|dualsense|dualshock/i.test(gp.id) ? PS : XBOX;
        setActive(true);
      }
      const hit = (i) => now[i] && !prev[i];
      const axis = (a) => {
        const x = gp.axes[a] || 0, y = gp.axes[a + 1] || 0, m = Math.hypot(x, y);
        if (m < DEAD) return { x: 0, y: 0, m: 0 };
        const k = Math.min(1, (m - DEAD) / (0.95 - DEAD));
        return { x: x / m * k, y: y / m * k, m: k };
      };
      const L = axis(0), R = axis(2);
      if (L.m || R.m || now.some(Boolean)) setActive(true);

      const root = menu();
      if (root) {
        const d = now[12] || L.y < -0.5 ? 'up' : now[13] || L.y > 0.5 ? 'down' : now[14] || L.x < -0.5 ? 'left' : now[15] || L.x > 0.5 ? 'right' : '';
        repeat = d === prevDir ? repeat - dt : 0.4;
        const step = d && (d !== prevDir || repeat <= 0);
        if (step && d === prevDir) repeat = 0.15;
        prevDir = d;
        if (active) updateMenu(root, step ? d : '', hit);
        if (root.id === 'choice' && hit(9)) api.pause(true);
      } else {
        prevDir = '';
        if (item) select(null);
        if (hit(9)) api.pause(true);
        for (const i in PLAY) {
          if (now[i] && (hit(i) || held.has(PLAY[i]))) want.add(PLAY[i]); // a button held since a menu doesn't count
          if (hit(i)) input.pressed.add(PLAY[i]);
        }
        if (hit(1)) {
          if (level.brief || level.mode === 'intro') input.pressed.add('Enter');
          else if (level.overlay || level.minigame || level.controlOverride) input.pressed.add('KeyE');
          else if (level.ui.journalOpen) input.pressed.add('Tab');
        }
        if (hit(10)) sprint = !sprint;
        if (!L.m) sprint = false;
        if (sprint) want.add('ShiftLeft');
        // climbing, the paper plane and the tuner read the direction keys
        if (L.y < -0.5) want.add('KeyW');
        if (L.y > 0.5) want.add('KeyS');
        if (L.x < -0.5) want.add('KeyA');
        if (L.x > 0.5) want.add('KeyD');
        if (L.m) input.stick = L;
        // look: gentle near the middle, slower while aiming at something the grip can use
        const speed = 1250 * dt * R.m * (level.grip && level.grip.target ? 0.55 : 1);
        input.dx += R.x * speed; input.dy += R.y * speed * 0.65;
        input.wheel += ((now[14] ? 1 : 0) - (now[15] ? 1 : 0)) * 8 * dt;
      }
      prev = now;
    }
    for (const c of held) if (!want.has(c)) input.down.delete(c);
    held.clear();
    for (const c of want) { input.down.add(c); held.add(c); }
  }

  addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index !== index) return;
    index = -1;
    if (active && !menu()) api.pause(true);
    setActive(false);
  });

  const api = { text, update, input: null, level: null, pause: () => {}, onChange: null, get active() { return active; } };
  return api;
})();
