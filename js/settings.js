// Every choice the player makes in Options, remembered in this browser. The menus that show them are in menu.js.
const Settings = (() => {
  const DEFAULTS = {
    sound: { master: 80, music: 70, sfx: 80, voiceVol: 100, mute: false },
    video: { res: 100, display: 'window', quality: 'high', texture: 'high', shadow: 'high', aa: 'on', brightness: 100 },
    controls: { sens: 100, keys: {} },
    help: { speakSteps: true, card: true, brief: true, intro: true, marker: false, lang: 'en' },
  };
  // action -> the key the game's code uses. A rebound key is translated to it (see Input in main.js).
  const KEYS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', interact: 'KeyE', inventory: 'Tab', scan: 'KeyQ', snap: 'KeyF', lock: 'KeyR', hint: 'KeyH', pause: 'Escape' };
  const fresh = () => JSON.parse(JSON.stringify(Object.assign({}, ...Object.values(DEFAULTS))));
  const v = fresh();
  try {
    const old = JSON.parse(localStorage.getItem('distoria.settings') || '{}') || {};
    if (old.sound === false) v.mute = true; // from the first version of this menu
    for (const k in v) if (typeof old[k] === typeof v[k]) v[k] = old[k];
  } catch (e) { /* storage unavailable */ }

  const get = (k) => (k === 'voice' ? Voice.on : v[k]);
  function set(k, value) {
    if (k === 'voice') { if (Voice.on !== value) Voice.toggle(); return; }
    v[k] = value;
    try { localStorage.setItem('distoria.settings', JSON.stringify(v)); } catch (e) { /* storage unavailable */ }
    if (k in DEFAULTS.sound) applySound();
    if (k === 'keys') buildMap();
    if (k === 'lang') Lang.apply();
    if (api.onChange) api.onChange(k);
  }
  function reset(group) { const d = fresh(); for (const k in DEFAULTS[group]) set(k, d[k]); }

  function applySound() {
    Sound.setLevels(v.mute ? 0 : v.master / 100, v.music / 100, v.sfx / 100);
    Voice.setVolume(v.mute ? 0 : Math.min(1, v.master / 80) * v.voiceVol / 100);
  }

  // ----- keys -----
  const keyOf = (a) => v.keys[a] || KEYS[a];
  let map = {};
  function buildMap() {
    map = {};
    for (const a in KEYS) if (!Object.keys(KEYS).some((b) => keyOf(b) === KEYS[a])) map[KEYS[a]] = ''; // its old key is free now
    for (const a in KEYS) map[keyOf(a)] = KEYS[a];
    map.Escape = 'Escape'; // Esc always pauses: browsers use it to release the mouse
  }
  const translate = (code) => map[code] ?? code;
  // gives an action a new key; if another action had it, they swap
  function bind(action, code) {
    const keys = { ...v.keys }, other = Object.keys(KEYS).find((a) => a !== action && keyOf(a) === code);
    if (other) keys[other] = keyOf(action);
    keys[action] = code;
    set('keys', keys);
  }
  const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', Escape: 'Esc', Tab: 'Tab', ControlLeft: 'Ctrl', AltLeft: 'Alt', Enter: 'Enter', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`' };
  const keyName = (code) => NAMES[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  // "press E" in the game's texts becomes the player's own key
  const WORDS = { E: 'interact', Space: 'jump', Q: 'scan', F: 'snap', R: 'lock', H: 'hint', Tab: 'inventory' };
  function keyText(s) {
    if (!s || !Object.keys(v.keys).length) return s;
    return s.replace(/((?:press|with) (?:<b>)?|<b>|\[)(E|Space|Q|F|R|H|Tab)\b/gi, (m, a, k) => (WORDS[k] ? a + keyName(keyOf(WORDS[k])) : m));
  }

  const api = { get, set, reset, bind, translate, keyOf, keyName, keyText, onChange: null, toggle: (k) => set(k, !get(k)), resetKeys: () => set('keys', {}) };
  applySound();
  buildMap();
  return api;
})();

// Applies the video settings to the running game.
const Video = {
  ratio: 1,
  start(renderer, world) {
    this.r = renderer; this.world = world;
    this.base = Math.min(devicePixelRatio, typeof TouchPad !== 'undefined' && TouchPad.on ? 1.25 : 1.5); // phones have very sharp screens: drawing every pixel would be slow
    this.apply(true);
    addEventListener('load', () => this.textures());
  },
  apply(loading) {
    const g = Settings.get;
    this.ratio = this.base * g('res') / 100;
    this.r.setPixelRatio(this.ratio);
    this.r.toneMappingExposure = 1.25 * g('brightness') / 100;
    const size = { low: 512, medium: 1024, high: 2048 }[g('shadow')];
    this.world.scene.traverse((l) => {
      if (!l.isLight || !l.castShadow) return;
      l.userData.full = l.userData.full || l.shadow.mapSize.x;
      const want = Math.min(size, l.userData.full);
      if (l.shadow.mapSize.x === want) return;
      l.shadow.mapSize.set(want, want);
      if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      l.shadow.needsUpdate = true;
    });
    this.textures();
    if (loading) return; // fullscreen needs a click
    if (g('display') === 'full') { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } else if (document.fullscreenElement) document.exitFullscreen();
  },
  // smaller copies of every picture for slower computers; the originals are kept, so it can go back up
  textures() {
    const q = Settings.get('texture'), k = { low: 0.25, medium: 0.5, high: 1 }[q], seen = new Set();
    if (q === 'high' && !this.reduced) return;
    this.reduced = true;
    this.world.scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) for (const t of [m.map, m.normalMap, m.roughnessMap, m.bumpMap]) {
        if (!t || !t.image || !t.image.width || t === this.world.screen.texture || seen.has(t)) continue;
        seen.add(t);
        const full = t.userData.full = t.userData.full || t.image;
        let img = full;
        if (k < 1) {
          img = document.createElement('canvas');
          img.width = Math.max(16, full.width * k | 0); img.height = Math.max(16, full.height * k | 0);
          img.getContext('2d').drawImage(full, 0, 0, img.width, img.height);
        }
        if (t.image.width === img.width) continue;
        t.image = img;
        t.dispose(); t.needsUpdate = true;
      }
    });
  },
};
