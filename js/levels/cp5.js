// Checkpoint 5 — Restore the Phase Emitter (finale: mastery, Peter, a choice)
// Phase 1 Arm the emitter · Phase 2 Peter arrives · Phase 3 The restoration · Phase 4 Face to face
const PETER_LINES = [
  'Liyan? Oh god, Liyan… you’re okay. Stop. Please, step away from the emitter.',
  'At full power it burns the core. Two years of work. Let me take it from here!',
  'The board wanted a living trial by Friday or they’d pull everything.',
  'Qubit came back fine. I thought you would too. I thought it was safe.',
  'You were the only one I trusted to survive it. That’s… that’s not an excuse. I know.',
  'Please. I’m not trying to hurt you. I just can’t lose all of it.',
];
const CP5_LOGS = [
  { pos: [0, 76.8, -40], text: 'Log 21. If the restoration runs at full power, the QCP core burns. Everything. The proof too.' },
  { pos: [-68, 84.2, 19], text: 'Log 22. Half power is slower and the field fights back. But the core survives.' },
  { pos: [20, 76.6, 35], text: 'Log 23. I keep rehearsing what I’ll say to L. None of it is good enough.' },
  { pos: [66, 77.9, 0], text: 'Log 24. Note to self: delete these logs before anyone reads them.' },
  { pos: [-20, 76.6, 30], text: 'Log 25. I named the cat Qubit because she was always in two places at once. Now so am I.' },
];
const KILL_KEYS = ['K', 'I', 'L', 'J', 'O', 'U', 'M'];

class Checkpoint5 extends BaseLevel {
  static World = OfficeWorld;
  static worldOpts() { return {}; }
  static screenCfg() { return SCREEN_CFG.cp5; }

  constructor(game) {
    super(game, {
      n: 5, time: null, capacity: 8, start: new V3(50, DESK_Y, 12), facing: Math.PI, camYaw: 0, introYaw: 2.2, logs: CP5_LOGS,
      intro: ['Safe Chip in hand. Restore the emitter and reverse the shrink, before Peter gets back.', 'Everything Liyan has learned comes down to this.'],
    });
    const W = this.world, S = this.scene, G = this.grip;
    G.enabled = true; G.canLock = true; G.locks = 3; G.hotLimit = 20;
    this.f = { chipIn: false, charging: false, killed: false, peter: false, defended: false, protected: false, power: null, restoring: false, restored: false };
    this.charge = 0; this.restore = 0;
    W.setPower(true);
    this.screen.setState('desktop');
    setPEColor(W, 0x6a4a9a, 0.3);
    this.giveSuit();

    this.chip = Props.safeChip(SAFE_SERIAL).build({ cast: false });
    this.player.carry(this.chip, 0);
    this.slotMat = new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: 0x00e5ff, emissiveIntensity: 1.2 });
    W.addBox([29.6, 77.5, -39.8], [30.05, 80.5, -36.2], this.slotMat, { collide: false });
    W.place(Props.chipSlot(), [30, 76.6, -38]);
    this.addInteract({ prompt: 'Insert the Safe Chip', r: 3.8, pos: new V3(29.6, 78, -38), when: () => !this.f.chipIn, action: () => this.insertChip() });

    this.field = new ElectricField(S, this.fx, { center: PE_CENTER, radius: 13, rate: 7 });
    this.field.setActive(false);
    this.hazards.push(this.field);
    this.coils = makeCoils(this, false);
    this.coils.forEach((c) => { c.immovable = true; });
    this.arcs = new ArcStorm(this.fx, { source: new V3(36, 89, -38), center: new V3(36, DESK_Y, -25), radius: 30, damage: 20, interval: 3 });
    this.hazards.push(this.arcs);
    [new V3(12, 75.9, -40), new V3(-25, 75.9, -32), new V3(74, 75.9, -40), new V3(10, 75.9, 30)].forEach((p) => this.addCell(p));
    this.lamp = G.add(W.lampBase, { name: 'Lamp base (metal)', mass: 6, immovable: true, grounded: true, collider: W.lampBase.userData.collider });

    // keys QCP's watchdog can swell
    this.ghostKeys = KILL_KEYS.map((label) => {
      const k = W.keys.find((x) => x.label === label);
      return G.add(k.mesh, { name: `Key ${label}`, mass: 1, min: 0.5, max: 2.5, collider: k.collider, pivot: new V3(k.mesh.position.x, 76.2, k.mesh.position.z), onChange: (i) => { k.baseY = 76.2 + 0.55 * i.s; } });
    });
    this.ghostT = 4;

    // Peter's targets: the emitter's plug, and a book you can grow into a wall
    this.plug = gripProp(this, { name: 'Emitter power plug', size: [3, 2, 4], pos: [46, DESK_Y, -41], model: Props.plug(), mass: 2, min: 0.3, max: 1.5 });
    this.book = gripProp(this, { name: 'Hardback book', size: [9, 2.6, 7], pos: [48, DESK_Y, -28], model: Props.hardback(), mass: 3, max: 2.6 });
    gripProp(this, { name: 'Stapler', size: [3, 3, 10], pos: [-40, DESK_Y, 24], model: Props.stapler(), mass: 4 });
    gripProp(this, { name: 'Tape roll', shape: 'cyl', size: [5, 2.4, 5], pos: [30, DESK_Y, 26], model: Props.tapeRoll(), mass: 3, collide: false });
    this.buildPeter();
    W.settle(this);

    // the restoration beam: siphon it and hold
    this.beamMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    this.beamMesh.position.set(36, 91, -38);
    this.beamMesh.visible = false;
    S.add(this.beamMesh);
    this.beam = this.grip.add(this.beamMesh, { name: 'Restoration beam', energy: true, collide: false, reach: 60, onSiphon: () => 0, beamMode: 'beam', twoHand: true });
  }

  // Peter at full size (the one from the opening film), standing at the desk. The hand that reaches for things is separate.
  buildPeter() {
    const { g, rig } = Prologue.prototype.buildPeter(), S = this.scene;
    g.scale.setScalar(97);
    g.position.set(22, 0, 84);
    g.rotation.y = Math.PI;
    g.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
    g.visible = false;
    S.add(g);
    this.peter = g; this.peterRig = rig;
    if (rig) {
      rig.play('idle', 0);
      rig.root.traverse((o) => { if (/Head$/.test(o.name)) this.peterHead = o; if (/RightArm$/.test(o.name)) this.peterArm = o; });
      this.headQ = this.peterHead.quaternion.clone();
    }
    this.roomLight = new THREE.PointLight(new THREE.Color(0xffd9a0).convertSRGBToLinear(), 0, 260, 1.2); // he switches a light on
    this.roomLight.position.set(45, 165, 15);
    S.add(this.roomLight);

    this.hand = Props.hand().build({ cast: false });
    this.sleeve = new Model().cyl(4.4, 5.4, 1, 0xeef2f4, { b: 0, seg: 24, mat: 'matte', g: 0 }).build({ cast: false }); // from his shoulder to the hand
    this.hand.visible = this.sleeve.visible = false;
    S.add(this.hand, this.sleeve);
    this.handState = null; this.handT = 0; this.attempts = 0;
  }

  skipTo(task) {
    const f = this.f;
    this.insertChip();
    this.timers = []; // skip the watchdog's entrance
    f.charging = f.killed = true;
    this.field.setActive(true);
    this.field.setColor(0xff8a3d);
    this.coils.forEach((c) => { c.locked = true; });
    this.grip.locks = 0;
    this.charge = 66; // Peter arrives at 70%
    if (task < 3) return;
    f.peter = true; this.peter.visible = true; this.peterT = 4;
    this.charge = 100; // the power choice opens on the next frame
    if (task < 4) return;
    this.asked = true;
    f.power = Progress.flag('power') || 'half';
    f.restoring = true; this.restoreNeed = 40;
    this.finishRestore();
  }

  insertChip() {
    this.f.chipIn = true;
    const c = this.player.drop(this.scene);
    this.player.act('put_down', 1.6, 2.2, 3.4);
    c.position.set(29.2, 77.2, -38);
    c.rotation.set(0, -Math.PI / 2, 0);
    this.slotMat.emissive.set(0x5fd38a);
    Sound.unlock(); Sound.power();
    this.setCheckpoint(new V3(50, DESK_Y, 12), Math.PI, 'Safe Chip installed');
    setPEColor(this.world, 0xff8a3d, 1.6);
    this.say('armed', 'Chip seated. Restoration protocol charging… but the coil couplings are shaking loose. Lock them (R) or the charge crawls.');
    this.later(3, () => {
      this.f.charging = true;
      this.field.setActive(true);
      this.field.setColor(0xff8a3d);
      Sound.thunder();
      this.screen.setState('terminal');
      this.screen.term = ['QCP WATCHDOG ACTIVE', 'calibration upload FROZEN at 64%', 'type KILL to terminate QCP.exe'];
      this.screen.cmd = '';
      this.say('qcp', 'And QCP is fighting back: it froze the upload at 64%. Type KILL on the keyboard. It’s swelling the keys to stop you.');
    });
  }

  onScreen(e, data) {
    if (e !== 'command') return;
    const s = this.screen;
    if (data === 'KILL') {
      this.f.killed = true;
      s.term.push('QCP.exe terminated.', 'upload resumed');
      Sound.success();
      this.say('killed', 'Watchdog down. The charge can climb past 64% now.');
    } else { s.term.push(`ERR: unknown command "${data}"`); Sound.error(); }
  }

  // He looks down at the desk; while he reaches, one long sleeve replaces his own arm.
  movePeter(dt) {
    this.roomLight.intensity += ((this.peter.visible ? 0.9 : 0) - this.roomLight.intensity) * Math.min(1, dt * 3);
    const reach = this.sleeve.visible = this.hand.visible && this.peter.visible;
    if (!this.peter.visible || !this.peterRig) return;
    const R = this.peterRig;
    this.peterHead.quaternion.copy(this.headQ);
    R.mixer.update(dt);
    R.root.rotation.x = 0;
    this.headQ.copy(this.peterHead.quaternion);
    this.peterHead.rotateX(0.45);
    this.peterArm.scale.setScalar(reach ? 0.001 : 1);
    if (!reach) return;
    const from = this.peterArm.getWorldPosition(new V3()), to = this.hand.position.clone().add(new V3(0, 3.5, 10)), d = to.sub(from);
    this.sleeve.position.copy(from);
    this.sleeve.scale.set(1, d.length(), 1);
    this.sleeve.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
  }

  // ----- Phase 2: Peter's hand -----
  startPeter() {
    this.f.peter = true;
    this.peter.visible = true;
    Sound.thunder();
    this.ui.flash('#fff6e0', 0.6, 100);
    this.later(0.2, () => this.ui.flash('#fff6e0', 0, 1500));
    this.say('door', 'The door. The lights. Footsteps… Liyan, he’s here.');
    this.ui.vox(PETER_LINES[0], 'PETER');
    this.peterT = 4;
  }

  nextAttempt() {
    this.attempts++;
    const kind = this.attempts % 2 === 1 ? 'plug' : 'grab';
    const target = kind === 'plug' ? this.grip.center(this.plug).setY(DESK_Y) : this.player.pos.clone().setY(DESK_Y);
    this.handState = { kind, target, t: 0, ring: this.fx.ring(target, 8, kind === 'plug' ? 0xffc23d : 0xff2a4a) };
    this.hand.visible = true;
    if (kind === 'plug') this.ui.toast('Peter is reaching for the plug! Block him: shrink the plug, or grow the book into a wall.', 3500);
    else this.ui.toast('His hand is coming for YOU. Move!', 2500);
    if (this.attempts === 3) {
      this.arcOnHand = this.grip.add(this.hand.children[0], { name: 'Arc on Peter’s hand', energy: true, collide: false, reach: 40, onSiphon: (a) => { this.arcHand -= a; if (this.arcHand <= 0 && !this.f.protected) { this.f.protected = true; Progress.setFlag('protectedPeter', true); this.ui.vox('You… you took that hit for me?', 'PETER'); } return a; } });
      this.arcHand = 1.5;
      this.say('arc', 'An arc is jumping toward Peter’s hand! Siphon it… or let it hit him.');
    }
  }

  updateHand(dt) {
    const h = this.handState;
    if (!h) return;
    h.t += dt;
    const desc = clamp(h.t / 2.6, 0, 1);
    const y = lerp(170, DESK_Y + 2, smooth(desc));
    this.hand.position.set(h.target.x, y, h.target.z + 6);
    h.ring.material.opacity = 0.4 + Math.abs(Math.sin(h.t * 10)) * 0.5;
    if (this.arcOnHand && Math.random() < dt * 8) this.fx.bolt(new V3(36, 89, -38), this.hand.position.clone(), 0xffa0a0, 0.1);
    if (desc >= 1 && !h.resolved) {
      h.resolved = true;
      if (h.kind === 'plug') {
        const blocked = this.plug.s <= 0.5 || this.book.s >= 1.8;
        if (blocked) {
          Sound.gripPop();
          this.ui.toast(this.plug.s <= 0.5 ? 'The plug slipped through his fingers!' : 'His hand hit the wall of book!');
          this.ui.vox(PETER_LINES[Math.min(PETER_LINES.length - 1, Math.ceil(this.attempts / 2))], 'PETER');
        } else {
          this.charge = Math.max(40, this.charge - 22);
          Sound.error();
          this.ui.toast('He pulled the plug! Charge dropped. It reconnects in a moment.');
        }
      } else if (this.invuln <= 0 && this.hDist(h.target) < 7 && this.player.pos.y < DESK_Y + 4) {
        this.charge = Math.max(40, this.charge - 10);
        this.respawn('peter');
      }
    }
    if (h.t > 4) {
      this.fx.removeRing(h.ring);
      this.handState = null;
      this.hand.visible = false;
      if (this.arcOnHand) {
        if (!this.f.protected) { this.fx.burst(this.hand.position, 30, 0xffa0a0, 10, 0.5); this.ui.vox('Agh! My hand…', 'PETER'); }
        this.grip.remove(this.arcOnHand); this.arcOnHand = null;
      }
    }
  }

  // ----- Phase 3: the choice and the restoration -----
  askPower() {
    this.arcs.active = false; this.arcs.clear();
    this.hand.visible = false;
    this.choose('RESTORATION READY', 'Full power is fast and safe for you, but burns the QCP core and all its evidence. Half power keeps the core, but takes longer through the storm, with Peter steadying the cable.', [
      { label: 'Full power', sub: '15 seconds. The QCP core burns.', value: 'full' },
      { label: 'Half power', sub: '40 seconds through the arc storm. The core survives.', value: 'half' },
    ], (v) => {
      this.f.power = v;
      Progress.setFlag('power', v);
      this.f.restoring = true;
      this.restoreNeed = v === 'full' ? 15 : 40;
      if (v === 'half') { this.arcs.active = true; this.arcs.interval = 2.2; this.ui.vox('Half power… thank you. I’ll hold the cable steady. Go.', 'PETER'); }
      else this.ui.vox('No… no, the core…', 'PETER');
      setPEColor(this.world, 0xffffff, 3);
      this.beamMesh.visible = true;
    });
  }

  finishRestore() {
    this.f.restored = true;
    this.timerPaused = true;
    this.arcs.active = false; this.arcs.clear();
    this.field.setActive(false);
    this.grip.enabled = false;
    Sound.finale();
    const W = this.world, P = this.player;
    W.peOverride = true;
    const ev = new Set();
    const at = (t, time, fn) => { if (t >= time && !ev.has(time)) { ev.add(time); fn(); } };
    this.cutscene((t) => {
      at(t, 2.6, () => this.ui.flash('#ffffff', 1, 400));
      at(t, 3.4, () => {
        P.model.visible = false; this.peter.visible = false; this.hand.visible = false;
        this.screen.setState('message');
        this.screen.message = 'Restoration complete. Subject mass-state: 100%.';
        this.ui.flash('#ffffff', 0, 2500);
        this.narrate(['The chair is under you. The desk is at waist height. Liyan is back to normal size.']);
      });
      at(t, 7.5, () => { this.ui.vox(this.f.power === 'half' ? 'You chose to save it. After what I did.' : 'It’s gone. All of it. I… I deserved that.', 'PETER'); });
      if (!this.narration && !this.ui.voxBusy) at(t, 9.5, () => this.finalChoice());
      if (t < 3.4) {
        P.model.scale.setScalar(1 + (t / 3.4) * 2);
        W.peLight.intensity = 2 + t * 3; W.peLight.distance = 120 + t * 60;
        this.orbitCamera(new V3(P.pos.x, P.pos.y + 2, P.pos.z), 0.6 + t * 0.4, 0.3, 10 + t * 4);
      } else {
        W.peLight.intensity = 0.6; W.peLight.distance = 50;
        this.camera.position.set(Math.sin(t * 0.2) * 3, 117, 72 - Math.min(10, (t - 3.4) * 1.2));
        this.camera.lookAt(0, 100, -28);
      }
      return this.f.ended;
    });
  }

  finalChoice() {
    this.choose('FACE TO FACE', 'Peter stands across the desk, eye to eye now. The USB drive in your palm holds the calibration file, and his voice logs.', [
      { label: 'Give Peter the USB', sub: 'Let him come clean on his own terms.', value: 'give' },
      { label: 'Keep it', sub: 'Report what happened.', value: 'keep' },
    ], (v) => this.ending(v));
  }

  // choose() is driven from the play loop, so during this cutscene poll its keys here.
  cutsceneChoice() {
    if (!this.choiceState) return;
    const ks = ['Digit1', 'Digit2'];
    for (let i = 0; i < this.choiceState.options.length; i++) {
      if (this.input.consume(ks[i]) || this.input.consume('Numpad' + (i + 1))) {
        const c = this.choiceState; this.choiceState = null;
        this.$choice.classList.add('hidden');
        c.cb(c.options[i].value);
        return;
      }
    }
  }

  ending(choice) {
    const logs = Progress.logCount();
    const protectedPeter = this.f.protected || Progress.flag('protectedPeter');
    let title, text;
    if (this.f.power === 'full') {
      title = 'ENDING · ASHES';
      text = `The core burned with every trace of the QCP. ${choice === 'keep' ? 'Liyan keeps the USB, but without the core it proves little.' : 'Peter takes the USB and stares at it for a long time.'} The truth stays between two people who used to be friends.`;
    } else if (choice === 'keep') {
      title = 'ENDING · TRUTH';
      text = `Liyan reports the program${logs >= 8 ? ', with Peter’s own voice logs as proof' : ''}. Peter is suspended. Qubit ${Progress.flag('qubitSaved') ? 'moves in with Liyan' : 'is never seen again'}, and Liyan retakes his badge photo: same face, different person.`;
    } else {
      title = 'ENDING · SECOND CHANCE';
      text = protectedPeter
        ? 'Peter deletes the QCP himself, on camera, and resigns the next morning. Before he leaves, he shakes Liyan’s hand with the one Liyan protected. “Next time,” Liyan says, “ask.”'
        : 'Peter promises to come clean. Liyan isn’t sure he believes him. The office is quiet, and the emitter is dark.';
    }
    this.f.ended = true;
    this.mode = 'play';
    this.later(0.1, () => this.win(title, `${text} (Voice logs found across the game: ${logs}/25.)`));
  }

  // ----- per-frame -----
  update(dt) {
    super.update(dt);
    if (this.mode === 'cutscene') this.cutsceneChoice();
    this.movePeter(dt);
  }

  tick(dt) {
    const f = this.f, G = this.grip;
    if (f.charging && !f.restoring) {
      const locked = this.coils.filter((c) => c.locked).length;
      const t = performance.now() * 0.003;
      this.coils.forEach((c, i) => { if (!c.locked) G.setScale(c, 1 + Math.sin(t * 2 + i * 2) * 0.45); });
      const rate = (0.25 + 0.25 * locked) * (100 / 90);
      const cap = f.killed ? 100 : 64;
      this.charge = Math.min(cap, this.charge + rate * dt);
      this.world.peBase = 1.2 + (3 - locked) * 0.5 * Math.random();
      if (!f.killed && this.charge >= 64) this.say('frozen', 'Stuck at 64%. Kill QCP on the keyboard: K, I, L, L, then ENTER.');
      // the watchdog swells keys you need
      this.ghostT -= dt;
      if (!f.killed && this.ghostT <= 0) {
        this.ghostT = 7;
        const k = this.ghostKeys[Math.floor(Math.random() * this.ghostKeys.length)];
        G.setScale(k, 2.4);
        this.fx.burst(G.center(k), 20, 0xff4d6d, 6, 0.4);
        Sound.gripPop();
      }
      if (f.killed && this.charge >= 70 && !f.peter) this.startPeter();
      if (f.peter && !this.handState && this.charge < 100) {
        this.peterT -= dt;
        if (this.peterT <= 0) { this.peterT = 5; this.nextAttempt(); }
      }
      if (this.charge >= 100 && !this.asked && !this.handState) { this.asked = true; this.askPower(); }
    }
    this.updateHand(dt);
    if (f.restoring && !f.restored) {
      const aiming = G.target === this.beam && (this.input.down.has('Mouse2') || this.input.down.has('KeyX'));
      if (aiming) {
        this.restore += dt;
        const k = this.restore / this.restoreNeed;
        // grow in surges: each quarter of the restoration lands with a pulse
        const q = Math.floor(k * 4);
        if (q > (this.surge || 0)) { this.surge = q; Sound.gripPop(); this.fx.burst(this.player.pos.clone().add(new V3(0, 1, 0)), 50, 0xffffff, 8, 0.6); this.ui.flash('#ffffff', 0.35, 80); this.later(0.12, () => this.ui.flash('#ffffff', 0, 400)); }
        const sc = 1 + k * 1.5 + Math.sin(this.restore * 18) * 0.04 * k;
        this.player.model.scale.setScalar(sc);
        this.camCtl.dist = 7 + k * 6;
        if (Math.random() < 0.4) this.fx.bolt(new V3(36, 89, -38), this.player.pos.clone().add(new V3(0, 1.2, 0)), 0xffffff, 0.08);
      } else if (this.restore > 0) this.restore = Math.max(0, this.restore - dt * 0.5);
      if (this.restore >= this.restoreNeed) this.finishRestore();
    }
    if (f.charging && !f.restoring) this.timerLabel = { title: 'PE CHARGE', value: `${Math.floor(this.charge)}%`, danger: !f.killed && this.charge >= 64 };
    else if (f.restoring) this.timerLabel = { title: 'RESTORATION', value: `${Math.floor(this.restore / this.restoreNeed * 100)}%` };
    else this.timerLabel = null;
  }

  stageKey() {
    const f = this.f;
    if (!f.chipIn) return 'chip';
    if (!f.charging) return 'wait';
    if (this.coils.some((c) => !c.locked)) return 'lock';
    if (!f.killed) return 'kill';
    if (!f.peter) return 'charge';
    if (!f.restoring) return 'defend';
    return 'restore';
  }

  markerTarget() {
    const st = this.stage;
    if (st === 'chip') return new V3(29, 81, -38);
    if (st === 'lock') { const c = this.coils.find((x) => !x.locked); return c.obj.position.clone().add(new V3(0, 4, 4)); }
    if (st === 'kill') return this.world.keyboardTop.clone().add(new V3(0, 6, 0));
    if (st === 'defend') return this.handState && this.handState.kind === 'plug' ? this.grip.center(this.book).add(new V3(0, 6, 0)) : null;
    if (st === 'restore') return new V3(36, 92, -38);
    return null;
  }

  taskDefs() {
    const f = this.f, locked = this.coils.filter((c) => c.locked).length;
    return [
      { title: 'Phase 1 · Arm the Emitter', subs: [['Insert the Safe Chip', f.chipIn], [`Lock the shaking coil couplings (${locked}/3)`, locked >= 3], ['Type KILL to stop QCP’s watchdog', f.killed]] },
      { title: 'Phase 2 · Peter Arrives', subs: [['Defend the charge without hurting him', this.charge >= 100 || f.restoring], ['(Optional) Protect Peter’s hand from the arc', f.protected || f.restoring]] },
      { title: 'Phase 3 · The Restoration', subs: [['Choose the power level', !!f.power], ['Hold the beam and pull your mass back', f.restored]] },
      { title: 'Phase 4 · Face to Face', subs: [['Decide what to do with the USB', !!f.ended]] },
    ];
  }
}

RESPAWN_LINES.peter = ['His hand pinned you. He’s not trying to hurt you, but don’t be under it!', 'Caught by Peter’s hand. Back to the last safe spot.'];
