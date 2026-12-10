// Boot, input, camera and the main loop.
class Input {
  constructor(el) {
    this.el = el;
    this.down = new Set(); this.pressed = new Set();
    this.dx = 0; this.dy = 0; this.wheel = 0; this.locked = false; this.stick = null;
    this.onLockChange = null;
    addEventListener('keydown', (e) => {
      if (Menu.isOpen) return; // menus and their text boxes handle their own keys
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      const code = Settings.translate(e.code);
      if (!code) return;
      if (!e.repeat) this.pressed.add(code);
      this.down.add(code);
    });
    addEventListener('keyup', (e) => this.down.delete(Settings.translate(e.code)));
    addEventListener('blur', () => this.down.clear());
    document.addEventListener('mousemove', (e) => {
      if (this.locked) { this.dx += e.movementX; this.dy += e.movementY; }
    });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('mousedown', (e) => { if (this.locked) { this.down.add('Mouse' + e.button); this.pressed.add('Mouse' + e.button); } });
    document.addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button));
    document.addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.el;
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  lock() {
    try {
      const p = this.el.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* pointer lock unavailable */ }
  }

  state() {
    const d = (c) => this.down.has(c);
    return {
      forward: d('KeyW') || d('ArrowUp'), back: d('KeyS') || d('ArrowDown'),
      left: d('KeyA') || d('ArrowLeft'), right: d('KeyD') || d('ArrowRight'),
      sprint: d('ShiftLeft') || d('ShiftRight'),
      jumpPressed: this.pressed.has('Space'),
      stick: this.stick,
    };
  }

  consume(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  endFrame() { this.pressed.clear(); this.dx = 0; this.dy = 0; this.wheel = 0; }
}

class CameraController {
  constructor(camera, world) {
    this.cam = camera; this.world = world;
    this.yaw = 0; this.pitch = 0.3; this.dist = 7; this.curDist = 7;
    this.ray = new THREE.Raycaster();
    this.target = new V3(); this.dir = new V3();
    this.initialised = false;
  }

  update(dt, player, input) {
    const sens = 0.0024 * Settings.get('sens') / 100;
    this.yaw -= input.dx * sens;
    this.pitch = clamp(this.pitch + input.dy * sens, -0.7, 1.25); // -0.7: can look up at tall targets (e.g. CP2 coil 3)
    this.dist = clamp(this.dist + input.wheel * 0.8, 3, 16);

    const tx = player.pos.x, ty = player.pos.y + 1.3, tz = player.pos.z;
    if (!this.initialised) { this.target.set(tx, ty, tz); this.initialised = true; }
    const k = 1 - Math.exp(-dt * 20);
    this.target.x += (tx - this.target.x) * k;
    this.target.y += (ty - this.target.y) * k;
    this.target.z += (tz - this.target.z) * k;

    this.dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.ray.set(this.target, this.dir);
    this.ray.far = this.dist;
    const hits = this.ray.intersectObjects(this.world.camBlockers, false);
    const want = hits.length ? Math.max(0.6, hits[0].distance - 0.35) : this.dist;
    this.curDist = want < this.curDist ? want : this.curDist + (want - this.curDist) * (1 - Math.exp(-dt * 6));
    this.cam.position.copy(this.target).addScaledVector(this.dir, this.curDist);
    this.cam.lookAt(this.target);
  }
}

const LEVELS = { 1: Checkpoint1, 2: Checkpoint2, 3: Checkpoint3, 4: Checkpoint4, 5: Checkpoint5 };

function goToCheckpoint(n, restart) {
  if (restart) { Progress.saveTask(n, null); Online.restart(n); } // from the first task
  location.href = location.pathname + '?cp=' + n + (restart ? '&skip=1' : '');
}
const goToMenu = () => { location.href = location.pathname; };

(async function main() {
  try {
    await Promise.race([
      Promise.all(['600 30px Caveat', '900 30px Orbitron', '20px "Share Tech Mono"', '700 30px Rajdhani', '500 16px Inter'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* fonts are optional */ }

  const renderer = new THREE.WebGLRenderer({ antialias: Settings.get('aa') === 'on', powerPreference: 'high-performance' }); // ask for the fast graphics card
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a12);
  scene.fog = new THREE.FogExp2(0x070a12, 0.0021);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);

  const params = new URLSearchParams(location.search);
  const inMenu = !params.has('cp'); // the main menu is set in Checkpoint 1's office
  const cp = clamp(parseInt(params.get('cp'), 10) || 1, 1, 5);
  const LevelClass = LEVELS[cp];
  const screen = new ComputerScreen(LevelClass.screenCfg());
  const world = new (LevelClass.World || World)(scene, screen, LevelClass.worldOpts());
  const player = new Player(scene);
  const ui = new UI();
  const input = new Input(renderer.domElement);
  const camCtl = new CameraController(camera, world);
  const level = new LevelClass({ renderer, scene, camera, world, player, ui, input, camCtl, screen });
  Video.start(renderer, world);
  window.distoria = { level, world, player }; // handy for debugging in the console

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  let paused = false;
  const task = parseInt(params.get('task'), 10), saved = Progress.saves()[cp];
  level.startTask = clamp(task || (saved ? saved.task : 1), 1, level.taskDefs().length);

  if (params.has('task')) Online.skipped(cp);

  function begin(skip) {
    started = true; MenuMusic.stop();
    Sound.init();
    // started with a controller: browsers keep sound off until the mouse or keyboard is used once
    if (Pad.active) ['mousedown', 'keydown'].forEach((e) => addEventListener(e, () => Sound.init(), { once: true }));
    Menu.close();
    input.lock();
    setTimeout(() => input.pressed.clear()); // the key that pressed the button must not skip the film
    input.pressed.clear();
    try { localStorage.setItem('distoria.last', cp); } catch (e) { /* storage unavailable */ }
    level.start(skip || level.startTask > 1);
  }
  // menu music, from the first click or key press (browsers keep sound off until then)
  let started = false;
  const menuMusic = () => { if (!started) MenuMusic.start(); };
  ['pointerdown', 'keydown'].forEach((e) => addEventListener(e, menuMusic, { once: true }));
  function pause(on) {
    if (on === paused || (on && !['play', 'intro', 'cutscene'].includes(level.mode))) return;
    if (on && input.locked) document.exitPointerLock(); // pauses through onLockChange
    else { paused = on; ui.showPause(on); input.pressed.clear(); if (!on) input.lock(); }
  }
  // the saved game: where "Continue" goes
  Menu.save = () => {
    const tasks = Progress.saves(), done = Progress.get(), all = [1, 2, 3, 4, 5];
    if (!Object.keys(tasks).length && !done.length) return null;
    let n = 0;
    try { n = +localStorage.getItem('distoria.last'); } catch (e) { /* storage unavailable */ }
    if (!tasks[n]) n = all.find((i) => tasks[i] && !done.includes(i)) || all.find((i) => !done.includes(i)) || 5;
    return { n, text: `Checkpoint ${n}, task ${tasks[n] ? tasks[n].task : 1}` };
  };
  Object.assign(Menu.actions, {
    newGame() {
      Menu.startNew = () => {
        Online.clear();
        try { ['completed', 'flags', 'tasks', 'last'].forEach((k) => localStorage.removeItem('distoria.' + k)); } catch (e) { /* storage unavailable */ }
        level.startTask = 1;
        begin(false);
      };
      const go = () => { if (Online.on) Menu.open('player'); else Menu.startNew(); };
      if (Menu.save()) Menu.dialog({ title: 'Start a new game?', text: 'Your saved progress will be erased.', yes: 'Yes, start new', run: go });
      else go();
    },
    continue: () => { const s = Menu.save(); if (s) goToCheckpoint(s.n); },
    start: () => begin(params.has('skip')),
    jump: (n, t) => { location.href = `${location.pathname}?cp=${n}&task=${t}`; },
    resume: () => pause(false),
    leave: () => Menu.dialog({ title: 'Return to main menu?', text: 'Are you sure you want to leave your current session?', note: 'Finished tasks are saved. Progress inside the current task may be lost.', yes: 'Yes, exit', run: goToMenu }),
  });
  input.onLockChange = (locked) => {
    const active = ['play', 'intro', 'cutscene'].includes(level.mode);
    if (!locked && active && !paused) { paused = true; ui.showPause(true); }
    else if (locked && paused) { paused = false; ui.showPause(false); }
  };
  addEventListener('keydown', (e) => { if (!e.repeat && !Menu.isOpen && Settings.translate(e.code) === 'Escape' && !level.overlay) pause(true); });
  Object.assign(Pad, { input, level, pause });
  if (typeof TouchPad !== 'undefined') Object.assign(TouchPad, { input, level, pause });
  renderer.domElement.addEventListener('click', () => {
    if ((level.mode === 'play' || level.mode === 'intro') && !input.locked) input.lock();
  });

  // Prepare every material and picture now, so nothing freezes the first time it comes into view
  const hidden = [];
  scene.traverse((o) => {
    if (!o.visible) { hidden.push(o); o.visible = true; }
    for (const m of [].concat(o.material || [])) for (const t of [m.map, m.bumpMap]) if (t && t.image) renderer.initTexture(t);
  });
  renderer.compile(scene, camera);
  if (level.film) level.film.warm();
  hidden.forEach((o) => { o.visible = false; });
  renderer.render(scene, camera);

  if (inMenu) Menu.open('main'); else Menu.open('ready', { n: cp, title: CHECKPOINTS[cp] });
  document.getElementById('loading').classList.add('hidden');

  const clock = new THREE.Clock();
  let titleT = 0, slow = 0, seen = 0, ratio = Video.ratio, chosen = ratio;
  function frame() {
    requestAnimationFrame(frame);
    const real = clock.getDelta(), dt = Math.min(real, 0.05);
    // If the computer can't keep up, draw a little less sharply instead of stuttering
    if (level.mode === 'play' && !paused && real < 0.25) {
      if (chosen !== Video.ratio) ratio = chosen = Video.ratio; // changed in Options
      seen++; if (real > 0.021) slow++;
      if (seen === 120) {
        if (slow > 40 && ratio > 0.65) { ratio = Math.max(0.65, ratio * 0.85); renderer.setPixelRatio(ratio); }
        seen = slow = 0;
      }
    }
    Pad.update(dt);
    if (typeof TouchPad !== 'undefined') TouchPad.update(dt);
    if (level.mode === 'title' && inMenu && level.film) {
      titleT += dt;
      screen.update(dt);
      world.update(dt);
      level.film.menu(titleT, dt);
    } else if (level.mode === 'title') {
      titleT += dt;
      const a = 0.4 + Math.sin(titleT * 0.05) * 0.9;
      camera.position.set(Math.sin(a) * 170, 125 + Math.sin(titleT * 0.2) * 10, 40 + Math.cos(a) * 170);
      camera.lookAt(0, 80, 0);
      world.monitorLight.intensity = screen.state === 'off' ? 0 : 1;
      screen.update(dt);
      world.update(dt);
    } else if (!paused) {
      level.update(dt);
    }
    input.endFrame();
    if (!(level.draw && level.draw())) renderer.render(scene, camera);
  }
  frame();
})();
