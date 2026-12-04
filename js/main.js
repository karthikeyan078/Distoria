// Boot, input, camera and the main loop.
class Input {
  constructor(el) {
    this.el = el;
    this.down = new Set(); this.pressed = new Set();
    this.dx = 0; this.dy = 0; this.wheel = 0; this.locked = false;
    this.onLockChange = null;
    addEventListener('keydown', (e) => {
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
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
    this.yaw -= input.dx * 0.0024;
    this.pitch = clamp(this.pitch + input.dy * 0.0024, -0.7, 1.25); // -0.7: can look up at tall targets (e.g. CP2 coil 3)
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

function goToCheckpoint(n, skip) {
  if (skip) Progress.saveTask(n, null); // restart / replay: from the first task
  location.href = location.pathname + '?cp=' + n + (skip ? '&skip=1' : '');
}

(async function main() {
  try {
    await Promise.race([
      Promise.all(['600 30px Caveat', '900 30px Orbitron', '20px "Share Tech Mono"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* fonts are optional */ }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); // ask for the fast graphics card
  const maxRatio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(maxRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a12);
  scene.fog = new THREE.FogExp2(0x070a12, 0.0021);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);

  const params = new URLSearchParams(location.search);
  const done = Progress.get();
  const firstOpen = [1, 2, 3, 4, 5].find((n) => !done.includes(n)) || 1;
  const cp = clamp(parseInt(params.get('cp'), 10) || firstOpen, 1, 5);
  const LevelClass = LEVELS[cp];
  const screen = new ComputerScreen(LevelClass.screenCfg());
  const world = new (LevelClass.World || World)(scene, screen, LevelClass.worldOpts());
  const player = new Player(scene);
  const ui = new UI();
  const input = new Input(renderer.domElement);
  const camCtl = new CameraController(camera, world);
  const level = new LevelClass({ renderer, scene, camera, world, player, ui, input, camCtl, screen });
  window.distoria = { level, world, player }; // handy for debugging in the console

  // Chapter select
  const sel = document.getElementById('cp-select');
  for (let n = 1; n <= 5; n++) {
    const b = document.createElement('button');
    b.className = 'cp-btn' + (n === cp ? ' sel' : '');
    b.innerHTML = `<b>CHECKPOINT ${n}${done.includes(n) ? '<span class="ok">✔</span>' : ''}</b>${CHECKPOINTS[n]}`;
    b.onclick = () => { if (n !== cp) goToCheckpoint(n); };
    sel.appendChild(b);
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  let paused = false;
  const skip = params.has('skip');
  const btnPlay = document.getElementById('btn-play');
  // Task select: continues from the saved task by default; click another to start there instead
  const taskSel = document.getElementById('task-select');
  const names = level.taskDefs().map((t) => t.title);
  const pickTask = (n) => {
    level.startTask = n;
    [...taskSel.children].forEach((b, i) => b.classList.toggle('sel', i + 1 === n));
    btnPlay.textContent = n > 1 ? `Start at task ${n}` : skip ? `Retry Checkpoint ${cp}` : `Play Checkpoint ${cp}`;
  };
  names.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'cp-btn';
    b.textContent = t;
    b.onclick = () => pickTask(i + 1);
    taskSel.appendChild(b);
  });
  const saved = Progress.saves()[cp];
  pickTask(saved ? clamp(saved.task, 1, names.length) : 1);
  btnPlay.onclick = () => {
    Sound.init();
    input.lock();
    ui.hide('title-screen');
    level.start(skip || level.startTask > 1);
  };
  input.onLockChange = (locked) => {
    const active = ['play', 'intro', 'cutscene'].includes(level.mode);
    if (!locked && active) { paused = true; ui.showPause(true); }
    else if (locked) { paused = false; ui.showPause(false); }
  };
  document.getElementById('btn-resume').onclick = () => {
    input.lock();
    // If pointer lock is refused (e.g. clicked too soon after Esc), still unpause.
    setTimeout(() => { if (!input.locked) { paused = false; ui.showPause(false); } }, 300);
  };
  document.getElementById('btn-restart').onclick = () => goToCheckpoint(cp, true);
  document.getElementById('btn-menu').onclick = () => goToCheckpoint(cp);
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
  hidden.forEach((o) => { o.visible = false; });
  renderer.render(scene, camera);

  document.getElementById('loading').classList.add('hidden');

  const clock = new THREE.Clock();
  let titleT = 0, slow = 0, seen = 0, ratio = maxRatio;
  function frame() {
    requestAnimationFrame(frame);
    const real = clock.getDelta(), dt = Math.min(real, 0.05);
    // If the computer can't keep up, draw a little less sharply instead of stuttering
    if (level.mode === 'play' && !paused && real < 0.25) {
      seen++; if (real > 0.021) slow++;
      if (seen === 120) {
        if (slow > 40 && ratio > 0.65) { ratio = Math.max(0.65, ratio * 0.85); renderer.setPixelRatio(ratio); }
        seen = slow = 0;
      }
    }
    if (level.mode === 'title') {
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
    renderer.render(scene, camera);
  }
  frame();
})();
