// Checkpoint 3 — Inside the PC  (Lock · precision · the twist)
// T1 Enter the PC · T2 Repair damaged parts · T3 Find the drain · T4 Restart the PC
const CIRCUIT_ORIGIN = new V3(1000, 0, 0);
const CP3_LOGS = [
  { off: [-44, 1.6, -44], text: 'Log 11. Inside the board everything is half data. Grown things don’t stay grown. Coin cells hold the charge to pin them.' },
  { off: [44, 1.6, 44], text: 'Log 12. I built a partition the antivirus can’t see. If anyone finds it… then they know.' },
  { off: [30, 8.8, -33], text: 'Log 13. Capacitors bulge when the field spikes. Exactly spec size or they short. Exactly.' },
  { off: [-29, 1.6, -40], text: 'Log 14. Qubit came back four minutes later, purring. So I scheduled the human trial.' },
  { off: [0, 1.6, 44], text: 'Log 15. I keep telling myself L. would have said yes if I’d asked.' },
];

class Checkpoint3 extends BaseLevel {
  static World = OfficeWorld;
  static worldOpts() { return {}; }
  static screenCfg() { return SCREEN_CFG.cp1; }

  constructor(game) {
    const C = buildCircuit(game.world, CIRCUIT_ORIGIN);
    const O = CIRCUIT_ORIGIN;
    super(game, {
      n: 3, time: null, capacity: 5, start: new V3(-36, DESK_Y, 8), facing: -Math.PI / 2, camYaw: Math.PI / 2, introYaw: 0.4,
      logs: CP3_LOGS.map((l) => ({ pos: [O.x + l.off[0], l.off[1], O.z + l.off[2]], text: l.text })),
      intro: ['The PC is fried. The only way to fix it is from the inside.', 'Liyan still wears the shield, and the main wire leads up to an open port.'],
    });
    this.C = C;
    const W = this.world, S = this.scene, G = this.grip;
    G.enabled = true; G.hotLimit = 20; G.canLock = true; G.locks = 0;
    G.decay = 10; G.decayZone = (p) => p.x > 500;
    this.f = { inside: false, locksFound: 0, fixed: 0, capsOk: 0, twist: false, rebooted: false };
    this.giveSuit();
    this.screen.setState('off');
    W.setPower(false);
    C.connectors.forEach((m) => { m.visible = false; });
    C.tapeMesh.visible = false;
    const P3 = (x, y, z) => new V3(O.x + x, y, O.z + z);

    // --- Outside: the main wire up the tower's side ---
    this.outCable = { x: -52.2, z: -2, bottom: DESK_Y, top: 109, side: { x: 1, z: 0 }, mount: new V3(-51, 109, -2) };
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 34, 10), W.M.cable);
    wire.position.set(-52.2, DESK_Y + 17, -2);
    S.add(wire);
    this.portGlow = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.5), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 }));
    this.portGlow.rotation.y = Math.PI / 2;
    this.portGlow.position.set(-52.5, 110, -2);
    S.add(this.portGlow);
    W.place(new Model().box(0.5, 4.5, 6, PAL.steel, { c: true, mat: 'metal' }), [-52.8, 110, -2]);
    this.addInteract({
      prompt: 'Climb the main wire', r: 2.6, when: () => !this.f.inside && this.onDesk(),
      dist: () => this.hDist(new V3(this.outCable.x, 0, this.outCable.z)),
      action: () => this.player.startClimb(this.outCable),
    });
    this.towerSparkT = 0;

    // --- Coin-cell batteries: siphon them for Lock charges ---
    this.cells3 = [
      gripProp(this, { name: 'CMOS coin cell', shape: 'disc', size: [4, 0.8, 4], pos: [O.x - 36, 0, O.z + 30], model: Props.coinCell(), mass: 2, collide: false }),
      gripProp(this, { name: 'Coin cell (hidden)', shape: 'disc', size: [4, 0.8, 4], pos: [O.x + 46, 0, O.z - 46], model: Props.coinCell(), mass: 2, collide: false }),
    ];
    this.cells3.forEach((c) => { c.used = false; });

    // --- Repair 1: a bead you grow into a step, then Lock before it decays ---
    this.bead = gripProp(this, { name: 'Solder bead', size: [3, 3, 3], pos: [O.x - 21, 0, O.z + 30], model: Props.solderBead(), mass: 2, min: 0.5, max: 2.5 });
    // --- Repair 2: three swollen capacitors that must be shrunk to EXACT spec ---
    this.caps = [28, 36, 44].map((x, i) => {
      const sleeve = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.coral).convertSRGBToLinear(), roughness: 0.35 });
      const it = gripProp(this, { name: `Capacitor C${i + 1}`, shape: 'cyl', size: [4.8, 8, 4.8], pos: [O.x + x, 0, O.z - 12], model: Props.capacitor(2.4, 8, sleeve, true), mass: 1, min: 0.5, max: 2.5, scale: 2, spec: '1.00×' });
      it.ok = false; it.sleeve = sleeve;
      it.onChange = (c) => this.checkCap(c);
      return it;
    });
    this.leak = new ElectricField(S, this.fx, { center: C.breaks[1].pos, radius: 6, height: 6, rate: 25, color: 0xff2a4a });
    this.hazards.push(this.leak);

    // --- Repair sites ---
    for (const b of C.breaks) {
      if (b.id !== 2) {
        b.field = new ElectricField(S, this.fx, { center: b.pos, radius: 2.4, height: 4, rate: 10, color: 0xff2a4a });
        this.hazards.push(b.field);
      }
      this.addInteract({ prompt: 'Solder the broken trace', r: 4, pos: b.pos.clone().add(new V3(0, 1, 0)), when: () => !b.fixed && this.f.inside, action: () => this.repair(b) });
    }

    this.fan = new FanHazard(S, W, { center: C.fanCenter, y: 10.8, radius: 11, blades: 3, speed: 3.4 });
    this.hazards.push(this.fan);
    C.cells.forEach((p) => this.addCell(p));

    // --- The hidden partition (the twist) ---
    this.twistPos = P3(40, 0, 42);
    this.buildTwistRoom();
    W.settle(this);

    // --- Restart: the hanging cable over PWR ---
    this.addInteract({
      prompt: 'Grab the hanging cable', r: 3, when: () => this.f.inside && this.player.pos.y < 6,
      dist: () => this.hDist(new V3(C.cable.x, 0, C.cable.z)),
      action: () => { this.player.startClimb(C.cable); if (this.f.twist) this.say('dropclimb', 'Climb high, then let go with Space. The switch needs the weight of a long drop.'); },
    });
  }

  buildTwistRoom() {
    const S = this.scene, p = this.twistPos;
    const panels = [
      'SUBJECT_L\nbiometrics\n3 weeks ago',
      '“L. stays late\nTuesdays.\nIdeal.”',
      'TRIAL 1: QUBIT\nrestored OK\nafter 4 min',
      'TRIAL 2: HUMAN\nscheduled\nTue 23:45',
    ];
    panels.forEach((t, i) => {
      const a = -0.9 + i * 0.6;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: Tex.label(t, { w: 384, h: 256, bg: 'rgba(0,30,40,0.6)', fg: '#7df9ff', font: '700 34px "Share Tech Mono", monospace', border: '#00e5ff' }), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      m.position.set(p.x - Math.sin(a) * 9, 5, p.z - Math.cos(a) * 9 + 6);
      m.lookAt(p.x, 5, p.z + 6);
      S.add(m);
    });
    const light = new THREE.PointLight(0x00e5ff, 1.2, 40, 1.5);
    light.position.set(p.x, 12, p.z);
    S.add(light);
  }

  enterBoard() {
    this.f.inside = true;
    this.cfg.camYaw = -Math.PI / 2;
    this.player.teleport(this.C.start, Math.PI / 2);
    this.camCtl.yaw = -Math.PI / 2; this.camCtl.initialised = false;
    this.setCheckpoint(this.C.start, Math.PI / 2, 'inside the PC');
    this.scene.fog.density = 0.006;
  }

  skipTo(task) {
    const G = this.grip, cell = this.cells3[0];
    this.enterBoard();
    G.setScale(cell, 0.5);
    cell.used = cell.locked = true;
    G.locks = 2; this.f.locksFound = 1;
    if (task < 3) return;
    this.caps.forEach((c) => G.setScale(c, 1)); // checkCap marks each one at spec
    G.setScale(this.bead, 2); this.bead.locked = true; G.locks = 1;
    this.C.breaks.forEach((b) => this.repair(b));
    if (task >= 4) this.f.twist = true;
  }

  onMount(cable) {
    if (cable !== this.outCable || this.f.inside) return;
    this.player.state = 'frozen';
    this.ui.flash('#00e5ff', 1, 250);
    Sound.whoosh();
    this.later(0.35, () => {
      this.enterBoard();
      this.ui.flash('#00e5ff', 0, 1200);
      this.say('in1', 'Welcome to the motherboard. Careful: in here everything is half data. Anything you grow flickers back within seconds.');
    });
  }

  checkCap(c) {
    if (c.locked) return;
    if (c.s < 0.85 && !c.shorted) {
      c.shorted = true;
      this.fx.burst(this.grip.center(c), 40, 0xffd27a, 10, 0.5);
      Sound.zap();
      this.hurt(20, 'zap');
      this.ui.toast(`${c.name} SHORTED. Too small! It re-swelled.`);
      this.later(0.05, () => { this.grip.setScale(c, 2); c.shorted = false; });
      return;
    }
    if (Math.abs(c.s - 1) < 0.08 && !c.ok) {
      c.ok = true; c.locked = true;
      this.grip.setScale(c, 1);
      c.sleeve.color.set(PAL.leaf).convertSRGBToLinear();
      Sound.unlock();
      this.f.capsOk++;
      this.ui.toast(`${c.name} at spec (${this.f.capsOk}/3)`);
      if (this.f.capsOk >= 3) {
        this.leak.setActive(false);
        this.fan.speed = 1.6;
        this.say('capsok', 'All capacitors at spec. The leak stopped, and the CPU fan slowed down. Look.');
      }
    }
  }

  onLock(it) {
    if (it === this.bead) this.say('lockbead', 'Locked. It’ll stay that size for good. Charges are precious, though.');
  }

  repair(b) {
    if (b.id === 2 && this.f.capsOk < 3) { this.say('leak', 'Too much leakage here. Fix the swollen capacitors first. Shrink each one to EXACTLY 1.00×.'); return; }
    b.fixed = true;
    if (b.field) b.field.setActive(false);
    b.mat.color.set(0x0a2a33); b.mat.emissive.set(0x00e5ff);
    b.led.material.color.set(0x5fd38a); b.led.material.emissive.set(0x5fd38a);
    this.f.fixed++;
    Sound.craft();
    this.fx.burst(b.pos.clone().add(new V3(0, 1, 0)), 30, 0x00e5ff, 8, 0.6);
    this.setCheckpoint(this.player.pos.clone(), this.player.facing);
    if (this.f.fixed < 3) this.say('fix' + this.f.fixed, `Trace soldered: ${this.f.fixed} of 3.`);
    else this.say('fixall', 'All three traces repaired… but something is still draining power. A partition the antivirus can’t see, in the far corner. Go look.');
  }

  onLandOn(c, air, drop) {
    if (c !== this.C.button.collider || this.f.rebooted) return;
    if (!this.f.twist || this.f.fixed < 3) { this.ui.toast('PWR: no clean power path yet.'); return; }
    if (drop < 6) { this.ui.toast('Too light! Drop onto the switch from higher up the cable.'); Sound.click(); return; }
    this.reboot();
  }

  twist() {
    this.f.twist = true;
    const P = this.player;
    P.state = 'frozen'; P.vel.set(0, 0, 0);
    Sound.heartbeat();
    this.narrate([
      'A secret file. Subject L. Body measurements from three weeks ago, and Liyan’s badge photo.',
      'Peter wrote: L. stays late on Tuesdays. Ideal.',
      'Trial one: Qubit the cat. Restored. Next: a human trial.',
    ], () => { Sound.heartbeat(); P.state = 'normal'; this.say('tw1', 'It wasn’t an accident. He planned this. He chose me.', 'LIYAN'); this.say('tw2', 'OK. Then I fix this myself.', 'LIYAN'); this.say('tw3', '…The PWR switch, Liyan. Let’s bring this machine back.'); });
  }

  reboot() {
    this.f.rebooted = true;
    Sound.boot();
    const C = this.C;
    C.button.mat.emissive.set(0x5fd38a);
    const green = new THREE.Color(0x5fd38a);
    this.narrate(['Power races back through the board. One by one, every line turns green.', 'The computer is alive again.']);
    this.cutscene((t) => {
      const k = clamp(t / 4, 0, 1);
      C.calmMat.emissive.copy(green); C.calmMat.emissiveIntensity = 0.3 + k * 1.5;
      C.breaks.forEach((b) => { b.mat.emissive.copy(green); b.mat.emissiveIntensity = 0.5 + k * 2; });
      this.fan.speed = 1.6 + k * 12;
      this.fan.update(0.016, { pos: new V3(9999, 0, 0), r: 0, h: 0 }, this);
      this.orbitCamera(new V3(C.O.x + 5, 8, C.O.z), 0.8 + t * 0.25, 0.55, 75 - k * 20);
      if (Math.random() < 0.25) this.fx.burst(new V3(C.O.x + (Math.random() - 0.5) * 80, 0.5, C.O.z + (Math.random() - 0.5) * 80), 10, 0x5fd38a, 6, 0.5);
      return t > 6 && !this.narration;
    }, () => {
      this.later(3, () => this.win(null, 'The PC is back, and Liyan knows the truth: Peter chose him. To restart the emitter safely, Peter’s notes call for a Safe Chip, locked in his desk cupboard. Next: Checkpoint 4.'));
    });
  }

  stageKey() {
    const f = this.f;
    if (!f.inside) return 'enter';
    if (f.locksFound === 0) return 'coin';
    if (f.fixed < 3) return 'repair';
    if (!f.twist) return 'twist';
    return f.rebooted ? 'done' : 'restart';
  }

  tick(dt) {
    const C = this.C, G = this.grip;
    this.portGlow.material.opacity = 0.5 + Math.sin(performance.now() * 0.005) * 0.25;
    this.towerSparkT -= dt;
    if (!this.f.inside && this.towerSparkT <= 0) {
      this.towerSparkT = 0.6 + Math.random();
      this.fx.burst(new V3(-64 + (Math.random() - 0.5) * 14, 85 + Math.random() * 25, 14.5), 10, 0xffd27a, 8, 0.4);
    }
    for (const c of this.cells3) {
      if (!c.used && c.s < 0.6) {
        c.used = true; c.locked = true;
        G.locks += 2; this.f.locksFound++;
        Sound.success();
        this.ui.toast('+2 LOCK charges. Aim at an altered object and press R to pin its size.', 5000);
        this.say('lock' + this.f.locksFound, this.f.locksFound === 1 ? 'The charge flowed into the gauntlet. Grow something, then press R to Lock it before it fades.' : 'Another coin cell: two more Locks.');
      }
    }
    for (const b of C.breaks) {
      if (b.fixed) continue;
      b.led.visible = Math.sin(performance.now() * 0.012) > 0;
      b.mat.emissiveIntensity = 0.6 + Math.abs(Math.sin(performance.now() * 0.006)) * 1.4;
      if (this.f.inside && Math.random() < dt * 3) this.fx.burst(b.pos.clone().add(new V3(0, 0.4, 0)), 8, 0xff8a5a, 7, 0.35);
    }
    if (this.f.inside && !this.f.twist && this.f.fixed >= 3 && this.hDist(this.twistPos) < 10) this.twist();
    if (this.f.inside && this.bead.s > 1.2 && !this.bead.locked) this.say('beadfade', 'It’s already shrinking back! Lock it with R while it’s big.');
  }

  guideKey() {
    if (this.stage !== 'repair') return this.stage;
    const b = this.nextBreak();
    if (b.id === 1 && !this.bead.locked) return 'bead';
    return b.id === 2 && this.f.capsOk < 3 ? 'caps' : 'solder';
  }

  nextBreak() { const B = this.C.breaks; return B.find((b) => !b.fixed && (b.id !== 2 || this.f.capsOk >= 3)) || B.find((b) => !b.fixed); }

  markerTarget() {
    const P = this.player, C = this.C, st = this.stage;
    const up = (v, h = 3) => (v ? v.clone().add(new V3(0, h, 0)) : null);
    if (st === 'enter') return P.state === 'climb' ? null : new V3(this.outCable.x, 80, this.outCable.z);
    if (st === 'coin') return up(this.grip.center(this.cells3[0]));
    if (st === 'repair') {
      const next = this.nextBreak();
      if (next.id === 1 && !this.bead.locked) return up(this.grip.center(this.bead), 4);
      if (next.id === 2 && this.f.capsOk < 3) return up(this.grip.center(this.caps.find((c) => !c.ok)), 9);
      return up(next.pos, 3.5);
    }
    if (st === 'twist') return up(this.twistPos, 8);
    if (st === 'restart') return P.state === 'climb' ? null : new V3(C.cable.x, 5, C.cable.z);
    return null;
  }

  taskDefs() {
    const f = this.f;
    return [
      { title: 'T1 · Enter the PC', subs: [['Climb the main wire into the open port', f.inside], ['Find a coin cell and siphon it for Lock charges', f.locksFound > 0]] },
      { title: 'T2 · Repair Damaged Parts', subs: [['Trace on the tall chip: grow the bead into a step, then Lock it', this.C.breaks[0].fixed], [`Shrink the swollen capacitors to exactly 1.00× (${f.capsOk}/3)`, f.capsOk >= 3], ['Solder all three broken traces', f.fixed >= 3]] },
      { title: 'T3 · Find the Drain', subs: [['Investigate the hidden partition', f.twist]] },
      { title: 'T4 · Restart the PC', subs: [['Climb the hanging cable and drop onto PWR', f.rebooted]] },
    ];
  }
}
