// Shared checkpoint logic: timer, respawn, suit energy, interactables, fragments, power cells,
// tasks/marker HUD, intro/cutscenes, mini-games, win/fail. Each checkpoint extends this.
const CHECKPOINTS = {
  1: 'The Calibration File',
  2: 'Stop the Phase Emitter',
  3: 'Inside the PC',
  4: 'Retrieve the Safe Chip',
  5: 'Restore the Phase Emitter',
};

const Progress = {
  key: 'distoria.completed',
  get() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { return []; } },
  add(n) { try { const s = new Set(this.get()); s.add(n); localStorage.setItem(this.key, JSON.stringify([...s])); } catch (e) { /* storage unavailable */ } },
  flags() { try { return JSON.parse(localStorage.getItem('distoria.flags') || '{}'); } catch (e) { return {}; } },
  flag(k) { return this.flags()[k]; },
  setFlag(k, v) { try { const f = this.flags(); f[k] = v; localStorage.setItem('distoria.flags', JSON.stringify(f)); } catch (e) { /* storage unavailable */ } },
  // Task save: which task (1-based) each checkpoint had reached, so a page reload can resume there.
  saves() { try { return JSON.parse(localStorage.getItem('distoria.tasks') || '{}'); } catch (e) { return {}; } },
  saveTask(n, v) { try { const s = this.saves(); if (v) s[n] = v; else delete s[n]; localStorage.setItem('distoria.tasks', JSON.stringify(s)); } catch (e) { /* storage unavailable */ } },
  logCount() { const f = this.flags(); return Object.keys(f).filter((k) => k.startsWith('log:')).length; },
};

const RESPAWN_LINES = {
  sweepy: ['Ouch, Sweepy got you. Rebooting you at the last safe spot.', 'Swept up by Sweepy. Back to the last safe spot.'],
  fall: ['That was a long fall for someone your size. Let’s try that again.', 'That fall was too far. Back to the last safe spot.'],
  cat: ['The cat got you! Stay out of its line of sight. Hide behind objects.', 'Caught by the cat. Back to the last safe spot.'],
  drone: ['The security drone spotted you moving. Freeze when you’re in its light!', 'Spotted by the drone. Back to the last safe spot.'],
  zap: ['Zapped! You need the protective suit, or more energy, to survive that field.', 'Zapped. Back to the last safe spot.'],
  arc: ['Direct arc hit. Watch for the red rings; they show where lightning will strike.', 'Arc strike. Back to the last safe spot.'],
  fan: ['The fan blades sent you flying. Time your run between the blades.', 'Hit by the fan. Back to the last safe spot.'],
};

class BaseLevel {
  constructor(game, cfg) {
    Object.assign(this, game);
    this.cfg = cfg;
    this.n = cfg.n;
    this.mode = 'title';
    this.time = cfg.time; this.fragments = 0; this.resets = 0;
    this.timers = []; this.said = new Set(); this.heartT = 0;
    this.overlay = null; this.invuln = 0; this.respawning = false;
    this.energy = null; this.items = new Map();
    this.flags = {};
    this.stage = ''; this.stageT = 0;
    this.checkpoint = { pos: cfg.start.clone(), facing: cfg.facing ?? Math.PI };
    this.interactables = []; this.enemies = []; this.hazards = []; this.cells = [];
    this.minigame = null; this.cut = null; this.controlOverride = null;
    this.introT = 0; this.introEv = new Set();
    this.fx = new FX(this.scene);
    this.grip = new GripSystem(this);
    this.grip.capacity = cfg.capacity || 3;
    this.hintT = 0; this.choiceState = null;
    this.logs = cfg.logs || [];

    this.world.buildFragments(this.logs.map((l) => l.pos));
    this.player.teleport(this.checkpoint.pos, this.checkpoint.facing);
    this.player.onLand = (c, a, d) => this.handleLand(c, a, d);
    this.player.onMount = (cable) => this.onMount(cable);
    this.screen.onEvent = (e, d) => {
      if (e === 'popup') this.ui.toast(`${d.title}: ${d.text.replace(/\n/g, ' ')}`, 5000);
      this.onScreen(e, d);
    };
    this.ui.onVox = (on) => { this.world.voxSpeaking = on; };
    this.ui.setCheckpoint(cfg.n, CHECKPOINTS[cfg.n]);
  }

  // ----- hooks for subclasses -----
  onStart() {}
  onMount() {}
  onScreen() {}
  onLandOn() {}
  onRespawn() {}
  tick() {}
  skipTo() {}                  // skipTo(task, save): fast-forward the level to the start of that task
  saveData() { return {}; }    // extra progress inside a task worth keeping
  taskDefs() { return []; }
  markerTarget() { return null; }
  briefLook() { return null; }      // what a task's cutscene looks at, if not the marker
  guideKey() { return this.stage; } // which GUIDE step to show

  // ----- helpers -----
  later(s, fn) { this.timers.push({ t: s, fn }); }
  noise(pos, r) { this.enemies.forEach((e) => { if (e.hear) e.hear(pos, r, this); }); }

  // A blocking choice: options [{ label, sub, value }], picked with keys 1-3.
  choose(title, text, options, cb) {
    this.stopNarration();
    this.ui.holdVox(true);
    Voice.speak(text, 'STORY', () => this.ui.holdVox(false));
    this.choiceState = { options, cb: (v) => { Voice.stop(); this.ui.holdVox(false); cb(v); } };
    this.$choice = this.$choice || document.getElementById('choice');
    document.getElementById('choice-title').textContent = title;
    document.getElementById('choice-text').textContent = text;
    document.getElementById('choice-opts').innerHTML = options.map((o, i) => `<div class="btn btn-ghost">[${i + 1}] ${escapeHtml(o.label)}${o.sub ? `<small>${escapeHtml(o.sub)}</small>` : ''}</div>`).join('');
    this.$choice.classList.remove('hidden');
  }
  say(id, text, who) {
    if (id) { if (this.said.has(id)) return; this.said.add(id); }
    if (this.skipping) return;
    this.ui.vox(text, who);
  }
  chestDist(v) { const P = this.player.pos; return Math.hypot(P.x - v.x, P.y + 1 - v.y, P.z - v.z); }
  hDist(v) { const P = this.player.pos; return Math.hypot(P.x - v.x, P.z - v.z); }
  onDesk() { return this.player.pos.y > 74 && this.player.pos.y < 95; }

  // it: { prompt: string|fn, pos?: V3|fn, dist?: fn, r, when?: fn, action }
  addInteract(it) {
    if (!it.dist) it.dist = () => this.chestDist(typeof it.pos === 'function' ? it.pos() : it.pos);
    if (!it.when) it.when = () => true;
    this.interactables.push(it);
    return it;
  }

  addItem(id, label) { this.items.set(id, label); Sound.pickup(); this.ui.toast(`Picked up: ${label}`); this.player.act('pick_up', 1.3, 1.4); }
  hasItem(id) { return this.items.has(id); }
  removeItem(id) { this.items.delete(id); }

  giveSuit() {
    this.energy = 100;
    this.player.setSuit(true);
  }

  addCell(pos) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 14), new THREE.MeshStandardMaterial({ color: 0x5fd38a, emissive: 0x2f9f5a, emissiveIntensity: 0.8 }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 10), new THREE.MeshStandardMaterial({ color: 0xc0c6d0, metalness: 0.9 }));
    cap.position.y = 0.92;
    g.add(body, cap);
    g.position.copy(pos);
    g.rotation.z = 0.4;
    this.scene.add(g);
    this.cells.push({ mesh: g, pos: pos.clone(), taken: false });
  }

  hurt(amount, reason) {
    if (this.respawning || this.invuln > 0) return;
    if (this.energy === null) { this.respawn(reason); return; }
    this.energy -= amount;
    Sound.zap();
    this.ui.flash('#ff2a4a', 0.35, 60);
    this.later(0.12, () => this.ui.flash('#ff2a4a', 0, 400));
    if (this.energy <= 0) this.respawn(reason);
  }

  drain(amount, reason) {
    if (this.respawning || this.invuln > 0) return;
    if (this.energy === null) { this.respawn(reason); return; }
    this.energy -= amount;
    if (this.energy <= 0) this.respawn(reason);
  }

  // Death = quantum decoherence: hit → fall (or electrocution) → flicker → dissolve → rematerialise at the checkpoint.
  respawn(reason) {
    if (this.respawning || this.mode !== 'play') return;
    this.respawning = true;
    this.resets++;
    const P = this.player;
    const zap = reason === 'zap' || reason === 'arc';
    P.state = 'frozen';
    P.vel.set(0, 0, 0);
    P.startDeath(zap ? 'zap' : 'knock');
    P.act('hit_reaction', 1.6, zap ? 0.7 : 1.15);
    Sound.hit();
    if (zap) {
      Sound.zap();
      for (let i = 0; i < 7; i++) this.later(i * 0.14, () => {
        const c = P.pos.clone().add(new V3(0, 1, 0));
        this.fx.bolt(c.clone().add(new V3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3)), c, 0xbff6ff, 0.12);
        this.fx.burst(c, 6, 0xffd27a, 6, 0.3);
      });
    }
    this.ui.flash(zap ? '#bff6ff' : '#ff2a4a', 0.55, 100);
    this.later(0.25, () => this.ui.flash('#ff2a4a', 0.18, 500));
    const lines = RESPAWN_LINES[reason] || RESPAWN_LINES.fall;
    if (this.said.has('rs-' + reason)) this.ui.toast(lines[1]);
    this.say('rs-' + reason, lines[0]);
    if (this.minigame) { this.minigame.close(); this.minigame = null; }
    this.grip.hot = 0;
    this.later(1.55, () => {
      // dissolve into data motes
      this.fx.burst(P.pos.clone().add(new V3(0, 0.9, 0)), 80, 0x00e5ff, 6, 1.0);
      Sound.gripPop();
      P.model.visible = false;
      this.ui.flash('#05070d', 0.75, 350);
    });
    this.later(2.2, () => {
      P.endDeath();
      P.teleport(this.checkpoint.pos, this.checkpoint.facing);
      this.camCtl.yaw = this.cfg.camYaw ?? 0;
      this.camCtl.initialised = false;
      // rematerialise: motes gather, then Liyan stands up
      const c = P.pos.clone().add(new V3(0, 0.9, 0));
      for (let i = 0; i < 40; i++) {
        const off = new V3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6);
        this.fx.emit(c.clone().add(off), off.multiplyScalar(-2.2), 0x00e5ff, 0.45);
      }
      Sound.gripSiphon(0.4);
      this.ui.flash('#05070d', 0, 600);
      this.respawning = false;
      this.invuln = 2.5;
      P.act('respawn', 1.8, 1.4);
      if (this.energy !== null) this.energy = 100;
      this.onRespawn(reason);
    });
  }

  setCheckpoint(pos, facing, label) {
    this.checkpoint = { pos: pos.clone(), facing };
    if (label) this.ui.toast('Checkpoint saved: ' + label);
  }

  // Plays a scripted sequence; fn(t, dt) returns true when finished.
  cutscene(fn, then) {
    this.mode = 'cutscene';
    this.cutT = 0;
    this.cut = { fn, then };
    this.player.state = 'frozen';
    this.ui.prompt(null);
  }

  orbitCamera(target, yaw, pitch, dist) {
    this.camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    this.camera.lookAt(target);
  }

  // Narrated lines, one after another; each waits until it has been spoken.
  narrate(lines, then) {
    this.stopNarration();
    this.ui.holdVox(true);
    const id = this.narration = {};
    let i = 0;
    const next = () => {
      if (this.narration !== id) return;
      if (i >= lines.length) { this.stopNarration(); if (then) then(); return; }
      this.ui.subtitle(lines[i]);
      Voice.speak(lines[i++], 'STORY', next);
    };
    next();
  }

  stopNarration() {
    if (!this.narration) return;
    this.narration = null;
    Voice.stop();
    this.ui.subtitle(null);
    this.ui.holdVox(false);
  }

  // ----- task cutscene: shows where the new task is and explains it. The game is frozen meanwhile. -----
  startBrief(n) {
    const P = this.player, G = this.grip;
    this.ui.flash('#ffffff', 0, 400); // timers stop during the cutscene, so clear any flash now
    const look = this.briefLook(n) || this.markerTarget() || P.pos.clone().add(new V3(0, 1.3, 0));
    P.vel.x = P.vel.z = 0;
    G.beam.visible = G.tube.visible = G.handGlow.visible = G.box.visible = false;
    // best unobstructed view of the target, starting from the player's side
    const yaw0 = Math.atan2(P.pos.x - look.x, P.pos.z - look.z), ray = new THREE.Raycaster();
    let best = { d: 0, yaw: yaw0 };
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const yaw = yaw0 + off;
      ray.far = 28;
      // two heights, so nothing just below the line of sight hides the target
      const hit = [0.35, 0.22].map((p) => {
        ray.set(look, new V3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)));
        return ray.intersectObjects([...this.world.camBlockers, ...(this.world.sceneryBlockers || [])], false)[0];
      }).filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
      const d = hit ? hit.distance - 1 : 28;
      if (d > best.d + 1) best = { d, yaw };
      if (!hit) break;
    }
    this.brief = { t: 0, look, yaw: best.yaw, dist: Math.max(3, best.d) };
    document.body.classList.add('brief');
    this.ui.show('skip');
    const title = this.taskDefs()[n - 1].title.replace(/^T(\d)/, 'Task $1').replace(' · ', ': ');
    const lines = GUIDE[this.n].tasks[n - 1].match(/[^.!?]+[.!?]+/g).map((s) => s.trim());
    this.narrate([title + '.', ...lines], () => this.endBrief());
    this.ui.guide(null); // the old instruction no longer applies
    this.guideShown = null;
  }

  endBrief() {
    if (!this.brief) return;
    this.brief = null;
    this.stopNarration();
    document.body.classList.remove('brief');
    this.ui.hide('skip');
    this.camCtl.initialised = false;
  }

  updateBrief(dt) {
    const b = this.brief;
    b.t += dt;
    this.orbitCamera(b.look, b.yaw + Math.sin(b.t * 0.12) * 0.15, 0.35, b.dist * (1 - Math.min(0.2, b.t * 0.012)));
    this.world.setMarker(b.look);
    this.player.animate(dt);
    this.screen.update(dt); this.world.update(dt); this.fx.update(dt);
    if (this.input.consume('Enter') || !Settings.get('brief')) this.endBrief();
  }

  // Starts the task cutscene when a new task begins, and keeps the instruction card up to date.
  updateGuide(dt, task) {
    const P = this.player, ui = this.ui;
    if (!task) { if (ui.guideText) ui.guide(null); return; }
    if (task !== this.briefed) {
      if (this.briefFor !== task) { this.briefFor = task; this.briefWait = this.briefed ? 1.5 : 0; }
      this.briefWait -= dt;
      // let a story line finish first, but not for longer than 10 seconds
      const talking = ui.voxCur && ui.voxCur.who !== 'GUIDE' && this.briefWait > -10;
      const free = !this.overlay && !this.choiceState && !this.minigame && !this.controlOverride && !this.respawning && !this.narration
        && P.state === 'normal' && P.onGround;
      if (this.briefWait <= 0 && free && !talking) {
        this.briefed = task;
        if (Settings.get('brief')) this.startBrief(task);
        else this.guideShown = null;
      }
      return;
    }
    const key = this.guideKey();
    if (key !== this.guideNext) { this.guideNext = key; this.guideT = 0.6; } // ignore steps that flash past
    this.guideT -= dt;
    if (this.guideT <= 0 && key !== this.guideShown) { this.guideShown = key; ui.guide(GUIDE[this.n].steps[key] || null); }
    if (this.input.consume('KeyG')) ui.repeatGuide();
  }

  // ----- intro -----
  start(skipIntro) {
    this.mode = 'intro';
    this.introT = 0;
    this.player.state = 'frozen';
    if (skipIntro || !Settings.get('intro')) this.finishIntro();
    else this.ui.show('skip');
  }

  introAt(at, fn) { if (this.introT >= at && !this.introEv.has(at)) { this.introEv.add(at); fn(); } }

  // Default intro: title card + camera swoop down to Liyan.
  updateIntro(dt) {
    this.introT += dt;
    const lines = [`Checkpoint ${this.n}: ${CHECKPOINTS[this.n]}.`, ...(this.cfg.intro || [])];
    this.introAt(0, () => this.narrate(lines, () => { this.introDone = true; }));
    const dur = lines.reduce((a, l) => a + Voice.readTime(l), 0);
    const k = smooth(clamp(this.introT / dur, 0, 1));
    const P = this.player;
    const yaw = lerp(this.cfg.introYaw ?? 2.4, this.cfg.camYaw ?? 0, k);
    this.orbitCamera(new V3(P.pos.x, P.pos.y + 1.3 + (1 - k) * 8, P.pos.z), yaw, lerp(0.7, 0.3, k), lerp(55, 7, k));
    P.animate(dt);
    if (this.introDone || this.input.consume('Enter') || !Settings.get('intro')) this.finishIntro();
  }

  finishIntro() {
    this.stopNarration();
    this.mode = 'play';
    this.ui.hide('skip');
    this.ui.subtitle(null);
    this.ui.flash('#ffffff', 0, 400);
    this.player.model.visible = true;
    this.player.teleport(this.checkpoint.pos, this.checkpoint.facing);
    this.camCtl.yaw = this.cfg.camYaw ?? 0; this.camCtl.pitch = 0.3; this.camCtl.initialised = false;
    this.ui.show('hud');
    Sound.startAmbient();
    this.onStart();
    if (this.startTask > 1) this.resumeAt(this.startTask);
  }

  // Continue from a later task (after a page reload, or picked on the title screen).
  resumeAt(task) {
    const saved = Progress.saves()[this.n];
    this.timers = []; // drop the opening lines
    this.skipping = true;
    this.skipTo(task, saved && saved.task === task ? saved : {});
    this.skipping = false;
    if (this.mode !== 'play') return;
    this.player.teleport(this.checkpoint.pos, this.checkpoint.facing);
    this.camCtl.yaw = this.cfg.camYaw ?? 0; this.camCtl.initialised = false;
    this.invuln = 3;
    this.ui.toast(`Continuing from task ${task}`, 3000);
  }

  // ----- landing on things -----
  handleLand(c, air, drop) {
    if (this.mode !== 'play') return;
    if (drop > 28) { this.respawn('fall'); return; }
    if (air > 0.25) Sound.land();
    if (!c || air < 0.12) return;
    if (c.type === 'key') this.pressKey(c.data, drop);
    else if (c.type === 'mouse') {
      const m = c.data;
      const lx = this.player.pos.x - m.pos.x, lz = this.player.pos.z - m.pos.z;
      if (lz < 0.6) {
        Sound.click();
        m.click = 0.25;
        if ((m.scale || 1) < 0.95) { this.ui.toast('The mouse is too small to click. Pour its mass back first.'); return; }
        if (lx <= 0) { if (!this.screen.click()) this.say('noclick', 'The screen isn’t ready for clicks yet.'); }
        else this.ui.toast('Right-click: nothing useful here. Try the LEFT button (glowing).');
      }
    }
    this.onLandOn(c, air, drop);
  }

  pressKey(k, drop = 0) {
    if (this.keyGate && !this.keyGate(k, drop)) return;
    k.press = 0.25;
    Sound.key();
    const s = this.screen.state;
    if (s === 'login' || s === 'terminal') {
      this.screen.typeKey(k.label);
      if (k.label !== 'ENTER') this.ui.toast(`Screen: ${this.screen.typed.split('').join(' ') || '(empty)'}`, 1800);
    } else if (s === 'off' || s === 'static') {
      this.say('keysoff', 'The PC isn’t working right now, so the keys won’t do anything.');
    }
  }

  openNote(title, body, color, journal) {
    this.player.act('read', 2.5);
    this.ui.showNote(title, body, color);
    this.overlay = title;
    Sound.pickup();
    if (journal && !this.said.has('j:' + journal)) { this.said.add('j:' + journal); this.ui.addJournal(journal); }
  }

  closeOverlay() { this.overlay = null; this.ui.hideNote(); }

  // ----- end states -----
  stats() {
    const s = [];
    if (this.cfg.time) s.push(['Time remaining', fmtTime(this.time)]);
    s.push(['Data fragments', `${this.fragments} / ${this.world.fragments.length}`]);
    s.push(['Resets', String(this.resets)]);
    return s;
  }

  endButtons(next) {
    const b = [];
    if (next) b.push({ label: `Next: Checkpoint ${this.n + 1}`, onClick: () => goToCheckpoint(this.n + 1) });
    b.push({ label: 'Replay checkpoint', onClick: () => goToCheckpoint(this.n, true), ghost: !!next });
    b.push({ label: 'Main menu', onClick: () => goToMenu(), ghost: true });
    return b;
  }

  win(title, text) {
    if (this.mode === 'end') return;
    if (this.ui.voxBusy || this.narration) { this.later(0.3, () => this.win(title, text)); return; } // let the story lines finish
    this.mode = 'end';
    Progress.add(this.n);
    Progress.saveTask(this.n, null);
    this.player.act('celebrate', 99);
    if (document.exitPointerLock) document.exitPointerLock();
    Sound.setVacuum(0);
    Online.finish(this);
    const buttons = this.endButtons(this.n < 5);
    if (Online.on && Online.me) buttons.forEach((b) => { const run = b.onClick; b.onClick = () => Menu.open('feedback', { n: this.n, run }); }); // asked before moving on
    this.ui.showEnd(title || `CHECKPOINT ${this.n} COMPLETE`, text || '', this.stats(), buttons);
  }

  fail() {
    if (this.mode !== 'play') return;
    this.mode = 'end';
    if (document.exitPointerLock) document.exitPointerLock();
    Sound.setVacuum(0);
    Sound.error();
    this.ui.showEnd('FIELD STABILISED',
      'The compression field locked in before you finished. Liyan stays 1.8 cm tall… unless you try again.',
      this.stats(), [{ label: 'Retry', onClick: () => goToCheckpoint(this.n, true) }, { label: 'Main menu', onClick: () => goToMenu(), ghost: true }]);
  }

  // ----- per-frame -----
  updateTasks(dt) {
    let activeFound = false;
    const tasks = this.taskDefs().map((d) => {
      const done = d.subs.every(([, ok]) => ok);
      let state = 'locked';
      if (done) state = 'done';
      else if (!activeFound) { state = 'active'; activeFound = true; }
      return { ...d, state };
    });
    this.ui.setTasks(tasks);
    const at = tasks.findIndex((t) => t.state === 'active') + 1;
    if (at > 0) {
      const save = { task: at, ...this.saveData() }, key = JSON.stringify(save);
      if (key !== this.saveKey) { this.saveKey = key; Progress.saveTask(this.n, save); }
    }
    this.updateGuide(dt, at);
  }

  nearestInteractable() {
    if (this.player.state !== 'normal' || this.overlay || this.minigame || this.controlOverride) return null;
    let best = null, bd = Infinity;
    for (const it of this.interactables) {
      if (!it.when()) continue;
      const d = it.dist();
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }

  update(dt) {
    if (this.brief) { this.updateBrief(dt); return; }
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
    const W = this.world, P = this.player, inp = this.input;

    if (this.mode === 'intro') { this.updateIntro(dt); this.screen.update(dt); W.update(dt); this.fx.update(dt); return; }
    if (this.mode === 'cutscene') {
      this.cutT += dt;
      const c = this.cut;
      const done = c.fn(this.cutT, dt);
      P.animate(dt);
      this.hazards.forEach((h) => { if (h.visualOnly) h.update(dt, P, this); });
      this.screen.update(dt); W.update(dt); this.fx.update(dt);
      if (done) {
        this.cut = null; this.mode = 'play'; P.state = 'normal'; this.camCtl.initialised = false;
        if (c.then) c.then();
      }
      return;
    }
    if (this.mode !== 'play') { this.screen.update(dt); W.update(dt); this.fx.update(dt); return; }
    Online.tick(this);

    if (this.cfg.time && !this.timerPaused) this.time -= dt;
    if (this.cfg.time && this.time <= 0) { this.time = 0; this.fail(); return; }
    if (this.cfg.time && this.time < 120 && !this.timerPaused) {
      this.say('t120', 'Warning: the compression field is stabilising. Two minutes before it’s permanent!');
      this.heartT -= dt;
      if (this.heartT <= 0) { Sound.heartbeat(); this.heartT = this.time < 60 ? 0.7 : 1.25; }
    }
    this.invuln = Math.max(0, this.invuln - dt);

    const st = this.stageKey ? this.stageKey() : '';
    if (st !== this.stage) { this.stage = st; this.stageT = 0; }
    this.stageT += dt;

    let state = inp.state();
    if (this.choiceState) {
      state = {};
      const ks = ['Digit1', 'Digit2', 'Digit3'];
      for (let i = 0; i < this.choiceState.options.length; i++) {
        if (inp.consume(ks[i]) || inp.consume('Numpad' + (i + 1))) {
          const c = this.choiceState; this.choiceState = null;
          this.$choice.classList.add('hidden');
          c.cb(c.options[i].value);
          break;
        }
      }
    }
    if (inp.consume('KeyH')) { this.hintT = 6; Sound.droneBeep(); this.ui.toast('Hint: follow the amber marker.', 1500); }
    this.hintT = Math.max(0, this.hintT - dt);
    if (this.overlay) {
      if (inp.consume('KeyE') || inp.consume('Escape')) this.closeOverlay();
      state = {};
    }
    if (this.minigame) {
      state = {};
      if (this.minigame.update(dt, inp)) this.minigame = null;
    } else if (inp.consume('Tab')) this.ui.toggleJournal();
    if (inp.consume('KeyQ') && this.onScan) this.onScan();

    if (this.controlOverride) this.controlOverride(dt, inp);
    else P.update(dt, state, W, this.camCtl.yaw);
    this.enemies.forEach((e) => e.update(dt, P, this));
    this.hazards.forEach((h) => h.update(dt, P, this));
    if (!this.controlOverride) this.camCtl.update(dt, P, inp);
    this.grip.update(dt, this.choiceState ? { down: new Set(), consume: () => false } : inp);
    if (P.pos.y < -5 && !this.respawning) this.respawn('fall');

    const it = this.nearestInteractable();
    this.ui.prompt(it ? `[E] ${typeof it.prompt === 'function' ? it.prompt() : it.prompt}` : null);
    if (it && inp.consume('KeyE')) it.action();

    for (const fr of W.fragments) {
      if (fr.taken) continue;
      if (Math.hypot(P.pos.x - fr.pos.x, P.pos.y + 0.9 - fr.pos.y, P.pos.z - fr.pos.z) < 1.7) {
        fr.taken = true; fr.mesh.visible = false;
        this.fragments++;
        Sound.fragment();
        const idx = W.fragments.indexOf(fr);
        Progress.setFlag(`log:${this.n}-${idx}`, true);
        this.ui.toast(`Data fragment ${this.fragments} of ${W.fragments.length}: Peter’s voice log`);
        if (this.logs[idx]) this.ui.vox(this.logs[idx].text, 'PETER');
      }
    }
    for (const c of this.cells) {
      if (c.taken) continue;
      c.mesh.rotation.y += dt * 2;
      if (this.chestDist(c.pos) < 1.8) {
        if (this.energy === null) { this.say('cellnosuit', 'A power cell. It’ll recharge a protective suit, once you have one.'); continue; }
        c.taken = true; c.mesh.visible = false;
        Sound.fragment();
        this.energy = Math.min(100, this.energy + 45);
        this.ui.toast('Power cell: +45 suit energy');
      }
    }

    const m = W.mouse;
    if (m && !m.carried && this.screen.interactive) this.screen.setCursorNorm((m.pos.x - m.minX) / (m.maxX - m.minX), (m.pos.z - m.minZ) / (m.maxZ - m.minZ));
    this.screen.alarm = this.time < 120;
    this.screen.update(dt);
    if (W.monitorLight) W.monitorLight.intensity = this.screen.state === 'off' ? 0 : 1.1 + this.screen.glitch * 0.6;

    this.tick(dt);
    W.update(dt);
    this.fx.update(dt);
    W.setMarker(this.hintT > 0 || this.stageT > 90 || this.alwaysMarker || Settings.get('marker') ? this.markerTarget() : null);
    this.updateTasks(dt);
    this.ui.setTimer(this.cfg.time ? this.time : null, this.timerLabel);
    this.ui.setFragments(this.fragments, W.fragments.length);
    this.ui.setEnergy(this.energy === null ? null : this.energy);
    this.ui.setDetect(this.enemies.reduce((a, e) => Math.max(a, e.detect || 0), 0));
    this.ui.setInventory([...this.items.values()]);
  }
}
