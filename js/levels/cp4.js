// Checkpoint 4 — Retrieve the Safe Chip  (precision, flight, the heist)
// T1 Find the key · T2 Retrieve the key (ride the paper rocket) · T3 Unlock the cupboard · T4 Find the correct chip
const CHIPS = [
  { serial: 'QX-4646', mass: 4.66 }, { serial: 'QX-3883', mass: 5.1 }, { serial: 'QX-4664', mass: 4.66 },
  { serial: 'QX-2662', mass: 4.2 }, { serial: 'QX-4648', mass: 4.81 },
];
const SAFE_SERIAL = 'QX-4664'; // 4.66 mg AND a palindrome
const VENT = new V3(100, 0, 20);
const KEY_HIT = 7;     // the plane knocks the key down if it passes this close
const LAUNCH_MIN = 4;  // units needed for the plane to reach the corkboard
const CP4_LOGS = [
  { pos: [-100, 1.6, 120], text: 'Log 16. Night security drone. It only sees motion. Stand still in its light and you’re furniture.' },
  { pos: [100, 1.6, 150], text: 'Log 17. Spare chips in the cupboard. The Safe Chip’s serial reads the same backwards. I like codes that mirror.' },
  { pos: [-70, 51.6, 0], text: 'Log 18. If L. ever finds this: I put the safe chip where only someone small could reach it. I think I knew.' },
  { pos: [0, 76.8, -40], text: 'Log 19. Paper plane on the ruler ramp. Qubit’s favourite toy. The floor vent shoots it straight up.' },
  { pos: [110, 1.6, 60], text: 'Log 20. Board meeting moved to Friday morning. If the human trial fails, nobody can know.' },
];

class Checkpoint4 extends BaseLevel {
  static World = OfficeWorld;
  static worldOpts() { return { cupboard: true, openRight: true }; }
  static screenCfg() { return SCREEN_CFG.cp1; }

  constructor(game) {
    super(game, {
      n: 4, time: null, capacity: 8, start: new V3(60, DESK_Y, 30), facing: Math.PI, camYaw: 0, introYaw: -2.2, logs: CP4_LOGS,
      intro: ['The PC is alive, but restarting the emitter safely needs Peter’s Safe Chip.', 'He keeps it locked in the desk cupboard. The key is somewhere in this room. It’s 1 AM, and the security drone is up.'],
    });
    const W = this.world, S = this.scene, G = this.grip;
    G.enabled = true; G.canLock = true; G.locks = 2; G.hotLimit = 20;
    this.f = { keySeen: false, launched: false, keyDown: false, hasKey: false, onLedge: false, keyIn: false, doorOpen: false, readNote: false, clipFree: false, chip: false };
    W.setPower(true);
    this.screen.setState('desktop');

    // --- Partition, corkboard, the key and the spec sheet ---
    W.ghost(() => W.addBox([134, 0, -60], [137, 150, 200], W.M.dark, { collide: false }));
    W.place(Props.partition(260, 144), [136, 0, 70], -Math.PI / 2);
    W.place(Props.corkboard().ball(0.7, PAL.coral, { at: [0, -1.5, 0.7], mat: 'gloss' }), [133.6, 112.5, 60], -Math.PI / 2);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: Tex.label('SAFE CHIP\nmass 4.66 mg\n—P', { w: 256, h: 256, bg: '#f1e6d2', fg: '#3d5470', font: '700 34px "Share Tech Mono", monospace' }), color: 0xd0d0d8 }));
    sheet.rotation.y = -Math.PI / 2; sheet.position.set(133, 120, 51.5);
    S.add(sheet);
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ map: Tex.lunch(), color: 0xb9b9c4 }));
    photo.rotation.y = -Math.PI / 2; photo.position.set(133, 120, 68);
    S.add(photo);
    const boardLight = new THREE.PointLight(new THREE.Color(0xffc98a).convertSRGBToLinear(), 1.1, 75, 1.2); // a small lamp over the board
    boardLight.position.set(122, 128, 60);
    S.add(boardLight);
    W.place(new Model().tube([[134, 132, 60], [130, 135, 60], [126, 133, 60]], 0.4, PAL.brass, { mat: 'metal' }).cyl(0.9, 2.2, 2.4, PAL.teal, { at: [126, 130.6, 60] }).ball(1.1, 0xffe9bf, { at: [126, 130.6, 60], mat: 'glow' }), [0, 0, 0]);
    this.keyPos = new V3(133, 106, 60);
    this.keyMesh = this.makeKey();
    this.keyMesh.position.copy(this.keyPos);
    S.add(this.keyMesh);
    this.scanGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow('255,194,61'), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    this.scanGlow.scale.set(14, 14, 1);
    this.scanGlow.visible = false;
    S.add(this.scanGlow);
    this.scanT = 0;

    // --- The paper plane on the ruler ramp; Burst launch uses ALL stored units ---
    W.place(Props.ruler(), [73, 76.3, 30]).rotation.z = 0.2;
    W.place(new Model().put(Props.eraser(), [0, 0, 0], Math.PI / 2, 0.7).shade(16, 5, [-4, 0.03, 0]), [77, DESK_Y, 30]); // holds the ramp up
    this.launchPos = new V3(74, 77.9, 30);
    this.rocket = Props.paperPlane().build({ cast: false });
    S.add(this.rocket);
    this.resetRocket();
    this.addInteract({ prompt: () => `Board the paper plane (mass: ${this.grip.units.toFixed(1)} of ${LAUNCH_MIN} units needed)`, r: 5, pos: this.launchPos, when: () => !this.f.keyDown && this.rocket.visible && !this.flight, action: () => this.startAim() });
    this.trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 50 }, () => new V3())), new THREE.LineDashedMaterial({ color: 0xffc23d, dashSize: 1.2, gapSize: 0.8 }));
    this.trail.visible = false; this.trail.frustumCulled = false;
    S.add(this.trail);
    // spare mass on the desk to load the launch with
    gripProp(this, { name: 'Stapler', size: [3, 3, 10], pos: [-40, DESK_Y, 24], model: Props.stapler(), mass: 4 });
    gripProp(this, { name: 'Tape roll', shape: 'cyl', size: [5, 2.4, 5], pos: [30, DESK_Y, 26], model: Props.tapeRoll(), mass: 3, collide: false });
    gripProp(this, { name: 'Paper ball', shape: 'ball', size: [5, 5, 5], pos: [-20, DESK_Y, 14], model: Props.paperBall(5, 4), mass: 1, collide: false });
    // the floor vent: a column of warm air
    W.place(Props.floorVent().shade(22, 16, [0, 0.12, 0]), [VENT.x, 0, VENT.z]);
    this.ventT = 0;

    // --- Getting down; the key on the floor ---
    this.addInteract({ prompt: 'Climb down the cable', r: 3.2, pos: new V3(65, 76, 39), when: () => this.onDesk(), action: () => this.player.startClimb(W.cable, true) });
    this.addInteract({ prompt: 'Climb the cable', r: 2.6, when: () => this.player.pos.y < 60, dist: () => this.hDist(new V3(W.cable.x, 0, W.cable.z)), action: () => this.player.startClimb(W.cable) });
    this.addInteract({ prompt: () => (this.keyIt && this.keyIt.s > 0.5 ? 'The key (too heavy: shrink it)' : 'Pick up the key'), r: 3.6, pos: () => this.keyMesh.position, when: () => this.f.keyDown && !this.f.hasKey && !this.keyFall, action: () => this.takeKey() });

    this.buildCupboard();

    // --- Threats: Sweepy, the drone, and (maybe) a friend ---
    this.enemies.push(new Sweepy(S, W, { start: new V3(-60, 0, 150) }));
    this.drone = new Drone(S, { path: [new V3(-90, 0, 78), new V3(95, 0, 78), new V3(95, 0, 170), new V3(-90, 0, 170)], y: 55, speed: 11, r: 15 });
    this.enemies.push(this.drone);
    if (Progress.flag('qubitSaved')) {
      this.cat = new Cat(S, W, { path: [new V3(-40, 0, 70), new V3(20, 0, 70)], y: 0, speed: 5 });
      this.cat.tame = true;
      this.cat.onInvestigate = (p) => { this.drone.lure = { t: 8, get: () => this.cat.pos }; this.say('qubitlure', 'Qubit chased the sound… and the drone is following her! Go!'); };
      this.enemies.push(this.cat);
    }
    W.settle(this);
  }

  makeKey() {
    const g = Props.key().build({ cast: false });
    g.rotation.y = Math.PI / 2;
    return g;
  }

  buildCupboard() {
    const W = this.world, S = this.scene, dark = W.M.dark;
    W.ghost(() => {
      W.addBox([-80, 0, -45], [-42, 50, 38], dark);
      W.addBox([-80, 50, -45], [-78, 72, 38], dark);
      W.addBox([-44, 50, -45], [-42, 72, 38], dark);
      W.addBox([-80, 50, -45], [-42, 72, -43], dark);
      W.addBox([-66, 56.5, 38.6], [-56, 58, 41], dark); // the handle
      W.addBox([-75, 50, 12], [-45, 51.5, 16], dark);   // the chip rack
    });
    const shell = new Model().box(34, 22, 1, PAL.beige, { at: [-61, 50, -42.6] });
    for (const x of [-79, -43]) shell.box(2, 22, 83, PAL.cream, { at: [x, 50, -3.5], r: 0.3 });
    shell.box(34, 0.1, 80, PAL.wood, { at: [-61, 49.95, -3], mat: 'wood', r: 0.02 });
    shell.box(10, 1.5, 1.8, PAL.walnut, { at: [-61, 56.5, 40.1], mat: 'wood', r: 0.4 });
    for (const x of [-65, -57]) shell.box(1, 1, 1.6, PAL.brass, { at: [x, 56.8, 39], mat: 'metal' });
    W.place(shell.put(Props.chipRack(), [-60, 50, 14]), [0, 0, 0]);
    this.door = W.place(Props.cupboardDoor(), [-78, 50, 38.2], 0, { cast: false });
    W.camBlockers.push(this.door.children[0]);
    this.doorCollider = W.addCollider([-78, 50, 37.6], [-44, 71.5, 38.8]);
    this.doorT = 0;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 57, 10), W.M.cable);
    wire.position.set(-61, 28.5, 41.4);
    S.add(wire);
    this.wire = { x: -61, z: 41.4, bottom: 0, top: 58, side: { x: 0, z: 1 }, mount: new V3(-61, 58, 40) };
    this.addInteract({ prompt: 'Climb the charger wire', r: 3, when: () => this.player.pos.y < 50, dist: () => this.hDist(new V3(this.wire.x, 0, this.wire.z)), action: () => this.player.startClimb(this.wire) });
    this.addInteract({
      prompt: () => (this.f.keyIn ? (this.keyIt.s >= 0.95 ? 'Turn the key' : 'Key too small to grip the pins (pour into it)') : this.f.hasKey ? 'Slide the shrunken key into the lock' : 'Cupboard (locked)'),
      r: 4, pos: new V3(-60, 61, 38.8), when: () => !this.f.doorOpen, action: () => this.useLock(),
    });

    this.cupLight = new THREE.PointLight(0xffd29a, 0, 40, 1.5);
    this.cupLight.position.set(-61, 68, 20);
    S.add(this.cupLight);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ map: Tex.sticky('My codes always read the same both ways. —P', '#ffe66d') }));
    note.rotation.y = Math.PI / 2; note.position.set(-77.9, 55, 28);
    S.add(note);
    this.addInteract({ prompt: 'Read Peter’s note', r: 6, pos: new V3(-76, 52, 28), when: () => this.f.doorOpen, action: () => this.readChipNote() });
    // a spring clip pins every chip in the rack: shrink it to free them
    this.clip = gripProp(this, { name: 'Spring clip', size: [30, 0.8, 1], pos: [-60, 55.6, 14], model: Props.springClip(), mass: 2, collide: false });
    this.chips = CHIPS.map((c, i) => {
      const m = Props.safeChip(c.serial).build({ cast: false });
      const x = -72 + i * 6;
      m.position.set(x, 51.5, 14);
      S.add(m);
      const it = this.grip.add(m, { name: `Chip ${c.serial}`, mass: c.mass, immovable: true, collide: false, spec: `${c.mass.toFixed(2)} mg` });
      const chip = { ...c, mesh: m, it, pos: new V3(x, 53, 14.6), dead: false };
      this.addInteract({ prompt: `Pull chip ${c.serial}`, r: 3.2, pos: chip.pos, when: () => this.f.doorOpen && !this.f.chip && !chip.dead, action: () => this.pullChip(chip) });
      return chip;
    });
  }

  onStart() {
    Sound.startVacuum();
    if (this.cat) this.later(8, () => this.say('qubit', 'Is that… Qubit, asleep under the desk? She remembers you. A loud pop near her might wake her up.'));
  }

  onScan() {
    Sound.droneBeep(); this.later(0.12, () => Sound.droneBeep());
    this.scanT = 3.5;
    this.scanGlow.position.copy(this.f.keyDown ? this.keyMesh.position : this.keyPos);
    this.scanGlow.visible = !this.f.hasKey;
    this.grip.items.forEach((it) => { if (!it.carried && it.obj.visible) this.fx.burst(this.grip.center(it), 4, 0x00e5ff, 2, 0.6); });
    const dir = new V3(); this.camera.getWorldDirection(dir);
    const to = this.keyPos.clone().sub(this.camera.position).normalize();
    if (!this.f.keySeen && dir.dot(to) > 0.8) {
      this.f.keySeen = true;
      this.ui.toast('Scan: brass key, 12 g. Spec sheet: SAFE CHIP 4.66 mg');
      this.ui.addJournal('Corkboard spec sheet: the Safe Chip weighs 4.66 mg. The key has a pink tag, like Qubit’s collar.');
      this.say('keyseen', 'There. A key on the corkboard, with a tag like Qubit’s collar. And a spec sheet: Safe Chip, 4.66 milligrams.');
    } else if (!this.f.keySeen) {
      this.ui.toast('Scan: nothing unusual this way…');
      if (this.stageT > 12) this.say('scanhint', 'Try scanning toward the partition wall on the right side of the room.');
    }
  }

  resetRocket() {
    this.rocket.visible = true;
    this.rocket.position.copy(this.launchPos);
    this.rocket.lookAt(this.launchPos.clone().add(new V3(1, 0.2, 0)));
  }

  startAim() {
    if (this.grip.units < LAUNCH_MIN) {
      this.ui.toast(`Not enough mass: ${this.grip.units.toFixed(1)} of ${LAUNCH_MIN} units. Siphon the stapler and the tape roll on the desk.`, 5000);
      this.say('nopower', 'Too weak to reach the corkboard. Siphon the stapler and the tape roll first.');
      return;
    }
    this.aim = { a: Math.atan2(this.keyPos.x - this.launchPos.x, this.keyPos.z - this.launchPos.z), p: 0.5 };
    this.player.state = 'frozen';
    this.trail.visible = true;
    this.controlOverride = (dt, inp) => this.updateAim(dt, inp);
    this.ui.toast('Aim with A/D and W/S until the line turns GREEN, then Space to launch · E cancel', 7000);
  }

  aimDir() { const { a, p } = this.aim; return new V3(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)); }
  launchSpeed() { return 16 + this.grip.units * 3.4; }

  // Fixed 10 ms sub-steps so the dotted preview and the real flight match at any frame rate.
  stepFlight(pos, vel, dt, steer) {
    const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.flightSub(pos, vel, h, steer);
      if (this.flight && !this.f.keyDown && pos.distanceTo(this.keyPos) < KEY_HIT) return;
    }
  }

  flightSub(pos, vel, dt, steer) {
    if (steer) {
      const turn = steer.yaw * 1.1 * dt, c = Math.cos(turn), s = Math.sin(turn);
      const vx = vel.x * c + vel.z * s, vz = -vel.x * s + vel.z * c;
      vel.x = vx; vel.z = vz;
      vel.y += steer.pitch * 12 * dt;
    }
    vel.y -= 9 * dt;
    if (Math.hypot(pos.x - VENT.x, pos.z - VENT.z) < 14 && pos.y < 170) vel.y += 32 * dt; // warm updraft
    const sp = vel.length();
    if (sp > 48) vel.multiplyScalar(48 / sp);
    if (sp < 16) vel.multiplyScalar(16 / sp);
    pos.addScaledVector(vel, dt);
  }

  updateAim(dt, inp) {
    const d = (c) => inp.down.has(c);
    if (d('KeyA') || d('ArrowLeft')) this.aim.a += dt * 0.8;
    if (d('KeyD') || d('ArrowRight')) this.aim.a -= dt * 0.8;
    if (d('KeyW') || d('ArrowUp')) this.aim.p = Math.min(1.2, this.aim.p + dt * 0.6);
    if (d('KeyS') || d('ArrowDown')) this.aim.p = Math.max(-0.2, this.aim.p - dt * 0.6);
    const dir = this.aimDir();
    this.rocket.position.copy(this.launchPos);
    this.rocket.lookAt(this.launchPos.clone().add(dir));
    const pos = this.launchPos.clone(), vel = dir.clone().multiplyScalar(this.launchSpeed());
    const pts = this.trail.geometry.attributes.position;
    let hit = false;
    for (let i = 0; i < pts.count; i++) {
      pts.setXYZ(i, pos.x, pos.y, pos.z);
      if (hit) continue; // the line ends at the key
      hit = pos.distanceTo(this.keyPos) < KEY_HIT - 1;
      if (!hit) this.stepFlight(pos, vel, 0.07);
    }
    this.trail.material.color.set(hit ? 0x5fd38a : 0xffc23d);
    pts.needsUpdate = true;
    this.trail.computeLineDistances();
    this.player.pos.copy(this.launchPos).add(new V3(0, 0.2, 0));
    this.player.animate(dt);
    this.camera.position.copy(this.launchPos).addScaledVector(dir, -14).add(new V3(0, 5, 0));
    this.camera.lookAt(this.launchPos.clone().addScaledVector(dir, 25));
    if (inp.consume('Space')) {
      this.trail.visible = false;
      this.flight = { pos: this.launchPos.clone(), vel: dir.multiplyScalar(this.launchSpeed()), t: 0, units: this.grip.units };
      this.grip.units = 0;
      this.f.launched = true;
      this.controlOverride = (dt2, inp2) => this.updateFlight(dt2, inp2);
      Sound.gripPop(); Sound.whoosh();
      this.fx.burst(this.launchPos, 40, 0x00e5ff, 12, 0.5);
    } else if (inp.consume('KeyE')) {
      this.trail.visible = false;
      this.controlOverride = null;
      this.player.teleport(new V3(70, DESK_Y, 30), Math.PI / 2);
      this.camCtl.initialised = false;
    }
  }

  updateFlight(dt, inp) {
    const fl = this.flight, d = (c) => inp.down.has(c);
    fl.t += dt;
    const steer = { yaw: (d('KeyA') || d('ArrowLeft') ? 1 : 0) - (d('KeyD') || d('ArrowRight') ? 1 : 0), pitch: (d('KeyW') || d('ArrowUp') ? 1 : 0) - (d('KeyS') || d('ArrowDown') ? 1 : 0) };
    this.stepFlight(fl.pos, fl.vel, dt, steer);
    this.rocket.position.copy(fl.pos);
    this.rocket.lookAt(fl.pos.clone().add(fl.vel));
    this.player.pos.copy(fl.pos).add(new V3(0, 0.2, 0));
    this.player.riding = true;
    this.player.facing = Math.atan2(fl.vel.x, fl.vel.z);
    this.player.animate(dt);
    const n = fl.vel.clone().normalize();
    this.camera.position.copy(fl.pos).addScaledVector(n, -10).add(new V3(0, 3, 0));
    this.camera.lookAt(fl.pos.clone().addScaledVector(n, 6));
    if (Math.random() < 0.5) this.fx.burst(fl.pos, 1, 0xffffff, 1, 0.4);
    const p = fl.pos;
    if (!this.f.keyDown && p.distanceTo(this.keyPos) < KEY_HIT) { this.knockKey(); this.endFlight(true); return; }
    const inDesk = p.x > -80 && p.x < 80 && p.z > -45 && p.z < 40 && p.y < DESK_Y;
    if (p.y < 0.6 || p.x > 133 || p.x < -125 || p.z < -45 || p.z > 195 || p.y > 300 || inDesk || fl.t > 12) this.endFlight(false);
  }

  endFlight(hit) {
    const p = this.flight.pos.clone();
    this.fx.burst(p, 24, 0xffffff, 8, 0.5);
    this.rocket.visible = false;
    // a miss gives the mass back, so a retry is always possible
    if (!hit) this.grip.units = this.flight.units;
    this.flight = null;
    this.player.riding = false;
    this.controlOverride = null;
    this.camCtl.initialised = false;
    const land = hit ? new V3(116, 0, 58) : new V3(64, DESK_Y, 30);
    this.player.teleport(land, hit ? Math.PI : Math.PI / 2);
    if (hit) this.setCheckpoint(land, Math.PI);
    Sound.land();
    if (!hit) {
      this.ui.toast('Missed! You and the plane are back at the ramp, and you kept your mass.');
      this.say('miss', 'Missed. Line up the dotted line with the key. When it turns green, launch.');
      this.later(1.5, () => this.resetRocket());
    }
  }

  knockKey() {
    this.f.keyDown = true;
    Sound.unlock();
    this.keyFall = { t: 0, from: this.keyPos.clone(), to: new V3(121, 0, 62) };
    this.say('keydown', 'Direct hit! You glided down right next to it. Careful: the drone only sees movement. Freeze in its light.');
  }

  addKeyItem() {
    this.keyIt = this.grip.add(this.keyMesh, { name: 'Cupboard key', mass: 3, min: 0.2, max: 1, collide: false, aimRadius: 2, pivot: new V3(121, 0, 62) });
  }

  skipTo(task) {
    const f = this.f;
    f.keySeen = true;
    if (task < 3) return;
    f.launched = f.keyDown = true;
    this.rocket.visible = false;
    this.keyMesh.position.set(121, 0.6, 62);
    this.keyMesh.rotation.set(Math.PI / 2, 0, 0.4);
    this.addKeyItem();
    this.grip.setScale(this.keyIt, 0.4);
    this.grip.units = 1.8; // the mass siphoned out of the key, needed to regrow it in the lock
    this.takeKey();
    if (task < 4) return;
    this.useLock(); // slide it in
    this.grip.setScale(this.keyIt, 1);
    this.grip.units = 0;
    this.useLock(); // turn it
    f.onLedge = true;
    this.setCheckpoint(this.wire.mount, Math.PI, 'cupboard handle');
  }

  takeKey() {
    if (this.keyIt.s > 0.5) { this.say('keyheavy', 'Twelve grams of brass. Way too heavy. Siphon it down first.', 'LIYAN'); return; }
    this.f.hasKey = true;
    this.keyIt.carried = true;
    this.player.carry(this.keyMesh, 0);
    this.keyMesh.rotation.set(0, 0, Math.PI / 2);
    Sound.pickup();
    this.setCheckpoint(new V3(110, 0, 62), -Math.PI / 2, 'the key');
    this.say('gotkey', 'Got it. The cupboard is the top compartment of the drawer unit, on the left. A charger wire hangs from its handle.');
  }

  onMount(cable) {
    if (cable === this.wire && !this.f.onLedge) {
      this.f.onLedge = true;
      this.setCheckpoint(this.wire.mount, Math.PI, 'cupboard handle');
    }
  }

  useLock() {
    if (!this.f.hasKey && !this.f.keyIn) { this.say('locked', 'Locked. We need that key.'); return; }
    if (!this.f.keyIn) {
      this.f.keyIn = true;
      const k = this.player.drop(this.scene);
      this.player.act('put_down', 1.6, 2.2, 3.4);
      k.rotation.set(Math.PI / 2, 0, 0);
      this.keyIt.carried = false;
      this.grip.moveTo(this.keyIt, new V3(-60, 59.5, 39.4));
      Sound.click();
      this.say('keyin', 'It slides right in, but it’s too small to catch the pins. Pour mass back into it.');
      return;
    }
    if (this.keyIt.s < 0.95) { this.ui.toast('The key rattles loose. Pour mass into it until it’s full size.'); return; }
    this.f.doorOpen = true;
    this.player.act('turn_key', 2.4, 1.3, 1);
    this.keyMesh.visible = false;
    this.grip.remove(this.keyIt);
    this.doorCollider.min.set(9999, 9999, 9999); this.doorCollider.max.set(9999, 9999, 9999);
    Sound.unlock();
    this.cupLight.intensity = 1.4;
    this.say('open', 'Click, click, click… open! Five chips in the rack, pinned by a spring clip. Only one is the Safe Chip.');
  }

  readChipNote() {
    this.f.readNote = true;
    this.openNote('Sticky note · inside the cupboard', 'My codes always read the <b>same both ways</b>.<br><br>— P', '#ffe66d',
      'Cupboard note: Peter’s codes always read the same both ways (a palindrome).');
  }

  pullChip(chip) {
    if (this.clip.s > 0.5) { this.say('clip', 'The spring clip pins them all. Shrink it down and it’ll slide off.'); return; }
    if (chip.serial !== SAFE_SERIAL) {
      chip.dead = true;
      chip.mesh.children.forEach((m) => { if (!m.material.map) m.material = new THREE.MeshStandardMaterial({ color: 0x1c1210, roughness: 0.9 }); }); // burnt
      this.fx.burst(chip.pos, 30, 0xffd27a, 9, 0.5);
      Sound.zap(); Sound.alarm();
      this.hurt(25, 'zap');
      this.ui.toast(`${chip.serial} was a decoy! It shorted out and tripped the alarm.`);
      this.say('wrongchip', chip.mass === 4.66 ? 'Right mass, wrong chip. Read the serial both ways.' : 'Decoy! Check its mass against the spec sheet: 4.66 mg.');
      return;
    }
    this.f.chip = true;
    this.grip.remove(chip.it);
    this.player.carry(chip.mesh, 0);
    Sound.success();
    this.say('chip', 'QX-4664. 4.66 milligrams, and it reads the same both ways. That’s the Safe Chip.');
    this.later(4, () => {
      Sound.alarm();
      this.ui.vox('Liyan… if you can hear this, don’t touch the emitter. Please. I’m twenty minutes out. I can explain.', 'PETER');
      this.say('phone', 'That was Peter’s voicemail on his desk phone. He’s coming back.', 'LIYAN');
    });
    this.later(13, () => this.win(null, 'The Safe Chip is yours, and Peter is on his way. One last job: restore the emitter before he gets here. Next: Checkpoint 5.'));
  }

  onSweepyAlert() { this.say('sweepy', 'Sweepy heard your gauntlet! Keep moving.'); }

  stageKey() {
    const f = this.f;
    if (!f.keySeen) return 'scan';
    if (!f.keyDown) return 'launch';
    if (!f.hasKey && !f.keyIn) return 'getkey';
    if (!f.doorOpen) return 'unlock';
    if (!f.readNote) return 'note';
    return f.chip ? 'done' : 'chip';
  }

  tick(dt) {
    if (this.f.doorOpen && this.doorT < 1) {
      this.doorT = Math.min(1, this.doorT + dt / 1.2);
      this.door.rotation.y = -1.9 * smooth(this.doorT);
    }
    if (this.scanT > 0) {
      this.scanT -= dt;
      this.scanGlow.material.opacity = Math.min(1, this.scanT) * (0.6 + Math.sin(performance.now() * 0.02) * 0.4);
      if (this.scanT <= 0) this.scanGlow.visible = false;
    }
    this.ventT -= dt;
    if (this.ventT <= 0) { this.ventT = 0.15; this.fx.burst(new V3(VENT.x + (Math.random() - 0.5) * 14, 1, VENT.z + (Math.random() - 0.5) * 8), 1, 0xffd6a0, 6, 1.2); }
    if (this.keyFall) {
      const kf = this.keyFall;
      kf.t = Math.min(1, kf.t + dt / 1.3);
      const k = kf.t;
      this.keyMesh.position.set(lerp(kf.from.x, kf.to.x, k), lerp(kf.from.y, kf.to.y + 0.6, k * k) + Math.sin(k * Math.PI) * 6, lerp(kf.from.z, kf.to.z, k));
      this.keyMesh.rotation.x += dt * 8;
      if (kf.t >= 1) {
        this.keyMesh.rotation.set(Math.PI / 2, 0, 0.4);
        this.keyFall = null; Sound.land();
        this.addKeyItem();
      }
    }
    if (!this.f.keySeen && this.stageT > 25) this.say('scanhint2', 'Hint: stand on the desk, look toward the right-hand wall and press Q.');
  }

  guideKey() {
    const st = this.stage, f = this.f;
    if (st === 'launch') return this.grip.units < LAUNCH_MIN && !this.controlOverride ? 'mass' : 'launch';
    if (st === 'unlock') return !f.onLedge ? 'wire' : !f.keyIn ? 'keyin' : this.keyIt.s < 0.95 ? 'keygrow' : 'keyturn';
    if (st === 'chip') return this.clip.s > 0.5 ? 'clip' : 'chip';
    return st;
  }

  markerTarget() {
    const st = this.stage, P = this.player;
    const up = (v, h = 3) => v.clone().add(new V3(0, h, 0));
    if (this.controlOverride) return null;
    if (st === 'scan') return up(this.keyPos, 5);
    if (st === 'launch') return up(this.launchPos);
    if (st === 'getkey') return P.pos.y > 60 ? new V3(65, 79, 39) : up(this.keyMesh.position);
    if (st === 'unlock') return P.pos.y < 50 ? (P.state === 'climb' ? null : new V3(this.wire.x, 6, this.wire.z)) : new V3(-60, 64, 39);
    if (st === 'note') return new V3(-75, 60, 28);
    if (st === 'chip') return this.clip.s > 0.5 ? up(this.grip.center(this.clip), 2) : new V3(-60, 58, 15);
    return null;
  }

  taskDefs() {
    const f = this.f;
    return [
      { title: 'T1 · Find the Key', subs: [['Scan the room with your wrist device (Q)', f.keySeen]] },
      { title: 'T2 · Retrieve the Key', subs: [['Load the gauntlet with mass and Burst-launch the paper plane', f.launched], ['Knock the key off the corkboard', f.keyDown], ['Shrink the key and pick it up', f.hasKey || f.keyIn]] },
      { title: 'T3 · Unlock the Cupboard', subs: [['Climb the charger wire to the handle', f.onLedge || f.doorOpen], ['Slide the key in, then pour it back to full size and turn it', f.doorOpen]] },
      { title: 'T4 · Find the Correct Chip', subs: [['Read Peter’s note', f.readNote], ['Shrink the spring clip off the rack', this.clip.s <= 0.5 || f.chip], ['Pull the chip that matches the spec AND the note', f.chip]] },
    ];
  }
}
