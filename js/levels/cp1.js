// Checkpoint 1 — The Calibration File  (helpless → discovering Phase Grip)
// T1 Turn on the PC · T2 Enter the password · T3 Locate the folder · T4 Copy the calibration code
const CP1_CLUES = {
  note1: {
    title: 'Sticky note · hidden behind the monitor', color: '#ffe66d',
    body: 'PW reminder!!<br><br>Take my favourite word and shift every letter <b>FORWARD by one</b>.<br>A→B, B→C … Z→A<br><br>Never write it down plainly! — P',
    journal: 'Sticky note (behind the monitor): take Peter’s favourite word and shift every letter FORWARD by one.',
  },
  note2: {
    title: 'Sticky note · by the pen cup', color: '#9be7ff',
    body: 'Favourite word?<br>It’s on my lucky mug :)<br><br>(the one I never wash)',
    journal: 'Sticky note: the favourite word is printed on Peter’s lucky mug.',
  },
  mug: {
    title: 'Peter’s coffee mug', color: '#f4f4f0',
    body: 'Printed under a little atom logo, on the side facing the monitor:<div class="note-big">ATOM</div>“Think small. Dream big.”',
    journal: 'The mug reads: ATOM',
  },
};
const CP1_LOGS = [
  { pos: [100, 1.6, 72], text: 'Log 1. Compressed a paperclip to a speck and back. Perfect restoration. I’m ready for something bigger.' },
  { pos: [-95, 1.6, 168], text: 'Log 2. The emitter lens keeps cracking. If a shard ever breaks off, it might carry the field with it.' },
  { pos: [0, 76.8, -40], text: 'Log 3. The board wants a demo by Friday. Living tissue, or no funding.' },
  { pos: [-68, 84.6, 19], text: 'Log 4. Qubit took the test better than I did. Four minutes small, then home. No side effects. I think.' },
  { pos: [62, 77.9, -5], text: 'Log 5. L. always stays late on Tuesdays. I hate that I noticed.' },
];
const SWOLLEN_KEYS = ['Y', 'G', 'H', 'V', 'M', 'K'];

class Checkpoint1 extends BaseLevel {
  static World = OfficeWorld;
  static worldOpts() { return { cp1Items: true, stairs: false, mugAway: true, cableBottom: 6.5 }; }
  static screenCfg() { return SCREEN_CFG.cp1; }

  constructor(game) {
    super(game, { n: 1, time: null, capacity: 3, start: new V3(-24, 0, 118), facing: Math.PI * 0.85, logs: CP1_LOGS, introYaw: 2.4 });
    this.f = { shard: false, siphoned: false, onDesk: false, pcOn: false, loggedIn: false, mouseMoved: false, folderOpen: false, usbOut: false, hasUsb: false, usbAtPort: false, usbPlugged: false, copied: false };
    this.clues = new Set(); this.wrong = 0;
    this.screen.setState('code');
    const W = this.world, P = this.player, f = this.f, G = this.grip;
    W.bakeAmbient(this.renderer);
    document.body.classList.add('night');
    W.focus = P.pos;

    this.sweepy = new Sweepy(this.scene, W, { laneColor: 0x7f93c4, lanes: [new V3(70, 0, 65), new V3(70, 0, 158), new V3(-20, 0, 165), new V3(-78, 0, 135), new V3(-75, 0, 65)] });
    this.enemies.push(this.sweepy);
    // moving things use a soft blob instead of a real shadow
    [this.sweepy.group, P.model].forEach((g) => g.traverse((o) => { o.castShadow = false; }));
    this.sweepy.group.add(new Model().shade(46, 46, [0, 0.1, 0]).build());

    // --- The shard of the Phase Emitter's lens ---
    this.shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x00e5ff, emissiveIntensity: 2 }));
    this.shard.position.set(-17, 0.8, 110);
    this.shard.scale.set(0.6, 1.4, 0.6);
    this.scene.add(this.shard);
    W.shardAt = this.shard.position;
    this.addInteract({ prompt: 'Pick up the glowing shard', r: 3, pos: this.shard.position, when: () => !f.shard, action: () => this.takeShard() });

    // --- Floor: tutorial paper ball, the eraser under the raised cable ---
    this.ball = gripProp(this, { name: 'Paper ball', shape: 'ball', size: [7, 7, 7], pos: [-10, 0, 104], model: Props.paperBall(7, 5), mass: 1, min: 0.2 });
    this.eraser = gripProp(this, { name: 'Eraser', size: [5, 2.6, 4], pos: [65, 0, 44.6], model: Props.eraser(), mass: 2, min: 0.3, max: 2.5 });
    gripProp(this, { name: 'Paper ball', shape: 'ball', size: [6, 6, 6], pos: [48, 0, 56], model: Props.paperBall(6, 8), mass: 1, min: 0.2 });
    this.addInteract({
      prompt: () => (P.pos.y >= 2.9 ? 'Climb the cable' : 'The cable’s end is out of reach'),
      r: 4.5, when: () => P.pos.y < 60 && P.onGround && f.shard,
      dist: () => this.hDist(new V3(W.cable.x, 0, W.cable.z)),
      action: () => {
        if (P.pos.y < 2.9) {
          this.say('reach', 'The plug end hangs too high. Something under it would need to be… bigger.', 'LIYAN');
          this.ui.toast('Aim at the pink eraser under the cable and HOLD LEFT MOUSE to grow it, then stand on it and press E.', 6000);
          return;
        }
        P.startClimb(W.cable);
      },
    });

    // --- Desk: no free staircase. Build your own steps to the power button ---
    W.addCollider([-55, DESK_Y, 16], [-49, 77.6, 22]);
    W.place(Props.book(6, 2.6, 6, PAL.brick).shade(8.4, 8.4, [0, 0.03, 0]), [-52, DESK_Y, 19]);
    this.pad = gripProp(this, { name: 'Sticky-note pad', size: [5, 2.6, 5], pos: [-60, DESK_Y, 19], model: Props.notePad(), mass: 2 });
    this.dispenser = gripProp(this, { name: 'Tape dispenser', size: [6, 3.9, 6], pos: [-68, DESK_Y, 19], model: Props.tapeDispenser(), mass: 3 });
    this.stapler = gripProp(this, { name: 'Stapler', size: [3, 3, 10], pos: [-40, DESK_Y, 24], model: Props.stapler(), mass: 4, min: 0.25 });
    [[-46, 30], [-28, 28], [-50, 8]].forEach(([x, z], i) => gripProp(this, { name: 'Coin', shape: 'disc', size: [3.2, 0.5, 3.2], pos: [x, DESK_Y, z], model: Props.coin(), mass: 1, collide: false }));
    this.addInteract({ prompt: 'Press the power button', r: 5.2, pos: W.power.pos, when: () => !f.pcOn && P.pos.y > 81.5, action: () => this.powerOn() });

    // --- Clues: one note hidden behind the monitor, the mug facing away ---
    W.notes.note1.mesh.position.set(-12, 75.04, -40);
    W.notes.note1.pos.set(-12, 75, -40);
    for (const id of ['note1', 'note2']) {
      this.addInteract({ prompt: () => (this.clues.has(id) ? 'Read sticky note again' : 'Read sticky note'), r: 4.5, pos: W.notes[id].pos, when: () => this.onDesk(), action: () => this.openClue(id) });
    }
    this.addInteract({
      prompt: () => (P.pos.z < 5.5 ? 'Read the mug' : 'Inspect the mug'), r: 7.5, when: () => this.onDesk(),
      dist: () => this.hDist(W.mugPos),
      action: () => {
        if (P.pos.z < 5.5) this.openClue('mug');
        else this.ui.toast('Just a plain white mug from this side. The print must face the monitor.');
      },
    });

    // --- Keyboard: the compression pulse swelled six keys into towers ---
    for (const label of SWOLLEN_KEYS) {
      const k = W.keys.find((x) => x.label === label);
      const it = G.add(k.mesh, {
        name: `Key ${label}`, mass: 1, min: 0.4, max: 2.5, collider: k.collider,
        pivot: new V3(k.mesh.position.x, 76.2, k.mesh.position.z), onChange: (i) => { k.baseY = 76.2 + 0.55 * i.s; },
      });
      G.setScale(it, 2.5); it.rest = 2.5;
    }
    this.keyGate = (k, drop) => {
      if (k.label === 'ENTER' && this.screen.state === 'login' && drop < 3.6) {
        k.press = 0.1; Sound.click();
        this.ui.toast('ENTER is jammed stiff. Land on it harder, from higher up.');
        return false;
      }
      return true;
    };

    // --- The mouse: shrink it, carry it, put it down where the cursor needs to be ---
    const m = W.mouse;
    this.mouseIt = G.add(m.group, { name: 'Mouse', mass: 5, min: 0.3, max: 1, collider: m.collider, onChange: (i) => { m.scale = i.s; } });
    this.mouseIt.pivot = m.pos;
    this.addInteract({ prompt: 'Pick up the shrunken mouse', r: 6, pos: () => m.pos, when: () => !m.carried && !P.carrying && this.mouseIt.s <= 0.45 && this.onDesk(), action: () => this.carryMouse() });
    this.addInteract({ prompt: 'Put the mouse down here', r: 99, dist: () => 0, when: () => m.carried, action: () => this.placeMouse() });

    // --- Pen cup with the USB stick inside ---
    this.cupIt = G.add(W.penCup, { name: 'Pen cup', mass: 3, min: 0.3, max: 1.5, collider: W.penCup.userData.collider });
    W.usb.visible = false;
    this.addInteract({ prompt: () => (this.usbIt && this.usbIt.s > 0.5 ? 'USB drive (too heavy to carry)' : 'Pick up the USB drive'), r: 3.4, pos: () => W.usb.position, when: () => f.usbOut && !f.hasUsb && !f.usbAtPort && this.onDesk(), action: () => this.pickUsb() });
    this.addInteract({ prompt: 'Fit the USB into the port', r: 4.5, pos: W.port.pos, when: () => f.hasUsb && !f.usbAtPort, action: () => this.usbToPort() });
  }

  // c_Intro + c_ShrinkSequence
  updateIntro(dt) {
    // the story waits at each of these moments until the current line has been spoken
    const hold = Voice.busy ? [4, 7, 10.4, 13, 15.2].find((h) => h > this.introT) : undefined;
    const t = this.introT = Math.min(this.introT + dt, hold === undefined ? Infinity : hold - 0.001);
    const tell = (s) => { this.ui.subtitle(s); Voice.speak(s, 'STORY'); };
    const cam = this.camera, P = this.player, W = this.world;
    const ev = (at, fn) => this.introAt(at, fn);
    ev(0.01, () => { tell('11:47 PM. Peter left an hour ago, but his program is still running.'); P.model.visible = false; this.screen.setState('code'); });
    ev(4, () => tell('Liyan sits down at Peter’s desk to finish the night’s work.'));
    ev(5.5, () => Sound.staticBurst(1.6, 0.14));
    ev(7, () => { tell('…what is that?'); Sound.beam(); this.screen.setState('beam'); });
    ev(8.6, () => this.ui.flash('#ffffff', 1, 300));
    ev(9.3, () => { this.screen.setState('off'); P.model.visible = true; P.act('wake_up', 2.3); this.ui.subtitle(null); this.ui.flash('#ffffff', 0, 2500); });
    ev(11.6, () => P.act('looking_around', 4));
    ev(10.4, () => tell('When the light fades, the office is… enormous.'));
    ev(13, () => tell('No. The office didn’t grow. Liyan shrank.'));
    if (t < 9.3) {
      const shake = t > 5 ? Math.pow((t - 5) / 4, 2) * 0.9 : 0;
      cam.position.set((Math.random() - 0.5) * shake, 118 + (Math.random() - 0.5) * shake, 80 - t * 1.4);
      cam.lookAt(0, 100, -28);
      this.screen.glitch = clamp((t - 4) / 3.5, 0, 1);
      W.monitorLight.intensity = t > 7 ? 1.5 + (t - 7) * 3 : 0.9 + Math.random() * 0.3 * this.screen.glitch;
    } else {
      W.monitorLight.intensity = 0;
      const k = smooth(clamp((t - 9.3) / 5.5, 0, 1));
      this.orbitCamera(new V3(P.pos.x, P.pos.y + 1.3, P.pos.z), lerp(Math.PI * 0.85, 0.6, k), lerp(0.05, 0.3, k), lerp(2.6, 7, k));
      P.animate(dt);
    }
    if (t > 15.2 || this.input.consume('Enter') || !Settings.get('intro')) { Voice.stop(); this.finishIntro(); }
  }

  onStart() {
    this.cfg.camYaw = 0.6;
    this.camCtl.yaw = 0.6;
    this.screen.setState('off');
    this.screen.glitch = 0;
    Sound.startVacuum();
  }

  skipTo(task) {
    const f = this.f, W = this.world;
    f.shard = f.siphoned = f.onDesk = f.pcOn = true;
    this.shard.visible = false;
    this.grip.enabled = true;
    this.setCheckpoint(new V3(65, DESK_Y, 36), Math.PI);
    W.setPower(true);
    this.screen.setState('login');
    if (task >= 3) { f.loggedIn = true; this.screen.setState('desktop'); }
    if (task >= 4) { f.mouseMoved = true; this.screen.cfg.onIcon('calib', this.screen); f.folderOpen = true; }
  }

  takeShard() {
    this.f.shard = true;
    this.player.act('pick_up', 1.3, 1.4);
    this.shard.visible = false;
    this.grip.enabled = true;
    Sound.beam();
    this.ui.flash('#bff6ff', 0.8, 80);
    this.later(0.2, () => this.ui.flash('#bff6ff', 0, 900));
    this.say('shard', 'Ah! It’s… fused to my wrist. And it’s humming at that paper ball.', 'LIYAN');
    this.ui.toast('Aim at the paper ball and HOLD RIGHT MOUSE to siphon its mass.', 6000);
  }

  onMount() {
    if (this.f.onDesk) return;
    this.f.onDesk = true;
    this.setCheckpoint(new V3(65, DESK_Y, 36), Math.PI, 'the desk');
    this.say('desk', 'I made it. The PC’s power button is way up on the tower. No stairs… so I build some.', 'LIYAN');
  }

  powerOn() {
    this.player.act('press_button', 1.6, 1.3);
    this.f.pcOn = true;
    Sound.power();
    this.world.setPower(true);
    this.screen.setState('boot');
  }

  openClue(id) {
    const c = CP1_CLUES[id];
    this.openNote(c.title, c.body, c.color, c.journal);
    if (!this.clues.has(id)) {
      this.clues.add(id);
      this.ui.toast(`Clue found (${this.clues.size}/3), saved to your journal [Tab]`);
      if (this.clues.size === 3) this.later(0.5, () => this.say('allclues', 'Word plus a one-letter shift. The keys are huge, so jump onto each one to type. Some swelled into towers: shrink them, or climb them. ENTER is jammed; hit it hard.'));
    }
  }

  carryMouse() {
    const m = this.world.mouse;
    m.carried = true; this.mouseIt.carried = true;
    this.player.carry(m.group, 0);
    m.collider.min.set(9999, 9999, 9999); m.collider.max.set(9999, 9999, 9999);
    Sound.pickup();
    this.say('mousecarry', 'Light as a pebble now. The cursor freezes while it’s lifted. Put it down where you want the cursor, then pour its mass back.');
  }

  placeMouse() {
    const m = this.world.mouse, P = this.player;
    const fwd = new V3(Math.sin(P.facing), 0, Math.cos(P.facing));
    const p = P.pos.clone().addScaledVector(fwd, 2.5);
    if (p.x < m.minX - 6 || p.x > m.maxX + 6 || p.z < m.minZ - 6 || p.z > m.maxZ + 6 || Math.abs(P.pos.y - 75.3) > 1.5) {
      this.ui.toast('Put it down on the mouse pad.'); return;
    }
    m.pos.set(clamp(p.x, m.minX, m.maxX), 75.3, clamp(p.z, m.minZ, m.maxZ));
    this.player.drop(this.scene);
    m.carried = false; this.mouseIt.carried = false;
    m.group.rotation.set(0, 0, 0);
    this.grip.setScale(this.mouseIt, this.mouseIt.s);
    m.sync();
    Sound.land();
  }

  pickUsb() {
    if (this.usbIt.s > 0.5) { this.say('usbheavy', 'It’s heavier than I am. Siphon it down first.', 'LIYAN'); return; }
    this.f.hasUsb = true;
    this.usbIt.carried = true;
    this.player.carry(this.world.usb, Math.PI / 2);
    Sound.pickup();
    this.say('usb', 'Small enough to carry. The port is low on the front of the tower.');
  }

  usbToPort() {
    const usb = this.player.drop(this.scene);
    usb.rotation.set(0, 0, 0);
    this.usbIt.carried = false;
    this.grip.moveTo(this.usbIt, new V3(-55, 76.55, 16.15));
    this.f.usbAtPort = true;
    Sound.click();
    this.say('usbport', 'Too small to connect. Pour mass back into it so it swells into the socket.');
  }

  onScreen(e) {
    switch (e) {
      case 'boot-done':
        this.say('vox1', 'VOX online. Liyan? My sensors put your height at… 1.8 centimetres.');
        this.say('vox2', 'Peter’s program misfired. Its calibration file is our best shot at reversing this. But the account is locked, and Peter hides sticky notes everywhere.');
        break;
      case 'login-ok':
        this.f.loggedIn = true; Sound.success();
        this.say('in', 'We’re in. Now the calibration folder. Pushing that mouse would take all night. You have a better trick now.');
        break;
      case 'login-fail':
        this.wrong++; Sound.error();
        this.ui.vox(this.wrong >= 2 ? 'Access denied. Take the word on the mug and move each letter one step forward: A becomes B, T becomes U…' : 'Access denied. Check your clues in the journal [Tab].');
        break;
      case 'open-folder':
        this.f.folderOpen = true; Sound.click();
        this.say('folder', this.f.usbPlugged ? 'There it is. Click calibration_core.qcf to copy it.' : 'There it is, calibration_core.qcf. We need a drive. Peter always loses his USB stick somewhere on this desk.');
        break;
      case 'open-decoy': this.say('decoy', 'Empty. Peter must have moved them.'); break;
      case 'need-usb': this.say('needusb', 'No drive plugged in. Try the pen cup; he drops everything in there.'); break;
      case 'copy-start': this.say('copying', 'Copying… hold on, Liyan.'); break;
      case 'copy-done':
        this.f.copied = true; Sound.success();
        this.pulse();
        break;
    }
  }

  // The PE notices the shard: every altered object on the desk balloons and snaps.
  pulse() {
    Sound.thunder();
    this.ui.flash('#9b5cff', 0.5, 100);
    this.later(0.2, () => this.ui.flash('#9b5cff', 0, 1200));
    this.grip.items.forEach((it) => { if (!it.carried) this.fx.burst(this.grip.center(it), 10, 0x9b5cff, 6, 0.5); });
    this.say('done', 'Calibration file secured! But that pulse came from the emitter… it felt the shard on your wrist. Your gauntlet just absorbed some of it: capacity up to 5.');
    this.ui.vox('At the edge of the desk, two eyes open in the dark.', 'STORY');
    this.later(6, () => { this.win(null, 'The calibration file is on the drive, and the shard on Liyan’s wrist has become a power. But the emitter has noticed him… Next: Checkpoint 2, Stop the Phase Emitter.'); });
  }

  onSweepyAlert() { this.say('sweepy', 'It heard the shard! The vacuum’s coming for me. Run, or block its path!', 'LIYAN'); }

  stageKey() {
    const f = this.f;
    if (!f.shard) return 'shard';
    if (!f.onDesk) return this.eraser.s < 1.16 ? 'eraser' : 'climb';
    if (!f.pcOn) return 'power';
    if (!f.loggedIn) return 'password';
    if (!f.folderOpen) return 'folder';
    if (!f.usbPlugged) return f.usbAtPort ? 'plug' : f.hasUsb ? 'port' : f.usbOut ? 'usb' : 'cup';
    return f.copied ? 'done' : 'copy';
  }

  tick(dt) {
    const f = this.f, W = this.world, m = W.mouse;
    this.shard.rotation.y += dt * 2;
    W.refreshShadows(this.grip.items);
    W.shardAt = f.shard ? null : this.shard.position;
    if (!f.siphoned && this.grip.units > 0.2) {
      f.siphoned = true;
      this.ui.toast('Mass stored in the gauntlet (bottom right). Now aim at the eraser under the cable and HOLD LEFT MOUSE to pour.', 7000);
    }
    if (!f.mouseMoved && m.pos.distanceTo(m.home) > 1) f.mouseMoved = true;
    // the pen cup shrinks, the full-size USB topples out
    if (!f.usbOut && this.cupIt.s < 0.55) {
      f.usbOut = true;
      W.usb.visible = true;
      W.usb.rotation.set(0, 0.6, 0);
      W.usb.position.set(-33, 75.45, -18);
      this.usbIt = this.grip.add(W.usb, { name: 'USB drive', mass: 3, min: 0.3, max: 1, collide: false });
      Sound.gripPop();
      this.fx.burst(new V3(-33, 76, -18), 20, 0x1f6feb, 6, 0.5);
      this.say('usbout', 'The USB! It was in the pen cup all along.');
    }
    if (f.usbAtPort && !f.usbPlugged && this.usbIt.s >= 0.95) {
      f.usbPlugged = true;
      this.screen.usbPlugged = true;
      this.usbIt.locked = true;
      Sound.unlock();
      this.say('plugged', this.f.folderOpen ? 'It swelled right into the socket. Drive detected! Click calibration_core.qcf.' : 'Drive detected. Now find the calibration folder on the desktop.');
    }
    if (this.stage === 'password' && this.stageT > 60 && this.clues.size < 3) this.say('cluehint', 'Stuck? Press H and I’ll mark the next clue.');
  }

  guideKey() {
    if (this.stage === 'eraser' && this.grip.units < 0.3) return 'siphon';
    if (this.stage === 'password') return this.clues.size < 3 ? 'clues' : 'type';
    return this.stage;
  }

  markerTarget() {
    const W = this.world, P = this.player, st = this.stage;
    const up = (v, h = 3) => v.clone().add(new V3(0, h, 0));
    if (st === 'shard') return up(this.shard.position, 2);
    if (st === 'eraser') return this.grip.units < 0.3 ? up(this.grip.center(this.ball), 3) : up(this.grip.center(this.eraser), 3);
    if (st === 'climb') return P.state === 'climb' ? null : new V3(W.cable.x, 9, W.cable.z + 0.5);
    if (st === 'power') return W.power.pos.clone().add(new V3(0, 2.6, 0.5));
    if (st === 'password') {
      if (this.clues.size >= 3) return W.keyboardTop.clone().add(new V3(0, 6, 0));
      const next = ['note1', 'note2', 'mug'].find((id) => !this.clues.has(id));
      return next === 'mug' ? new V3(W.mugPos.x, 88, W.mugPos.z - 7) : up(W.notes[next].pos, 2.5);
    }
    if (st === 'folder' || st === 'copy') return W.mouse.pos.clone().add(new V3(0, 4.5, 0));
    if (st === 'cup') return new V3(-42, 89, -12);
    if (st === 'usb') return up(W.usb.position, 2.5);
    if (st === 'port' || st === 'plug') return W.port.pos.clone().add(new V3(0, 2.5, 1));
    return null;
  }

  taskDefs() {
    const f = this.f, c = this.clues.size;
    return [
      { title: 'T1 · Turn On the PC', subs: [['Pick up the glowing shard', f.shard], ['Reach the dangling cable and climb to the desk', f.onDesk], ['Build your way up to the power button', f.pcOn]] },
      { title: 'T2 · Enter the Password', subs: [[`Find Peter’s password clues (${c}/3)`, c >= 3 || f.loggedIn], ['Type it on the swollen keyboard, then slam ENTER', f.loggedIn]] },
      { title: 'T3 · Locate the File Folder', subs: [['Move the cursor (push the mouse, or shrink, carry and place it)', f.mouseMoved || f.folderOpen], ['Jump on the left button to open “Calibrated Files”', f.folderOpen]] },
      { title: 'T4 · Copy the Calibration Code', subs: [['Find Peter’s USB drive', f.usbOut], ['Get it into the port at full size', f.usbPlugged], ['Click calibration_core.qcf to copy', f.copied]] },
    ];
  }
}
