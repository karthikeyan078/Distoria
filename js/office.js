// The office in every checkpoint: same layout, collisions and puzzle parts as World, dressed with the stylized props.
class OfficeWorld extends World {
  // Runs the original builder for its collisions and live parts, but keeps its simple shapes off screen.
  // (They still stop the camera.)
  ghost(fn) {
    const real = this.scene, g = this.scene = new THREE.Group();
    fn();
    this.scene = real;
    g.updateMatrixWorld(true);
    return g;
  }

  // A prop at its own place; returns the live group.
  place(model, at, ry = 0, opts) {
    const g = model.build(opts);
    g.position.set(...at);
    g.rotation.y = ry;
    this.scene.add(g);
    return g;
  }

  // Checkpoints 2 to 5: night light, shadows that follow the level's objects, and soft blobs under moving things.
  settle(level) {
    this.bakeAmbient(level.renderer);
    document.body.classList.add('night');
    this.focus = level.player.pos;
    this.grip = level.grip;
    [level.player.model, ...level.enemies.map((e) => e.group)].forEach((g) => g.traverse((o) => { o.castShadow = false; }));
  }

  // Swap the shapes inside a live part, keeping the part itself.
  dress(group, model) { group.clear(); group.add(...model.build().children); }

  // ---------- the room ----------
  buildRoom() {
    this.near = new Model(); // around the play area: casts shadows
    this.far = new Model();  // rest of the office
    this.scene.background = new THREE.Color(0x070b16);
    this.scene.fog = new THREE.FogExp2(0x070b16, 0.0021);
    const F = this.far, r = seeded(11), T = 50;
    this.addCollider([-2000, -50, -2000], [2000, 0, 2000], 'floor');
    const blocker = (w, h, pos, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.M.dark); m.position.set(...pos); m.rotation.x = rx; m.updateMatrixWorld(); this.camBlockers.push(m); };
    blocker(1200, 1200, [0, 0, 0], -Math.PI / 2);
    blocker(1200, 500, [0, 250, -60]);

    // carpet tiles, each turned and tinted a little differently
    for (let x = -350; x < 350; x += T) for (let z = -60; z < 440; z += T) {
      const g = new THREE.PlaneGeometry(T, T), U = g.attributes.uv, turn = r() < 0.5, o = r();
      for (let i = 0; i < U.count; i++) { const u = U.getX(i) * 2.5 + o, v = U.getY(i) * 2.5; if (turn) U.setXY(i, v, u); else U.setXY(i, u, v); }
      const accent = (Math.round(x / T) * 3 + Math.round(z / T) * 5) % 13 === 0;
      F.add(g, accent ? 0x6f8fa0 : [0x9c9ca6, 0x92929e, 0xa5a3ab][Math.floor(r() * 3)], { at: [x + T / 2, 0, z + T / 2], rot: [-Math.PI / 2, 0, 0], g: 0, mat: 'carpet' });
    }

    // walls: warm paint above, wood panel below
    const wall = (w, at, ry) => {
      const p = new Model().add(new THREE.PlaneGeometry(w, 290), PAL.beige, { at: [0, 145, 0], g: 0.18, mat: 'matte' });
      p.box(w, 9, 1.6, PAL.walnut, { at: [0, 0, 0.4], mat: 'wood', r: 0.4 }).box(w, 2.4, 1.4, PAL.wood, { at: [0, 93, 0.4], mat: 'wood', r: 0.4 });
      F.put(p, at, ry);
    };
    wall(700, [0, 0, -60], 0); wall(500, [-350, 0, 190], Math.PI / 2); wall(500, [350, 0, 190], -Math.PI / 2); wall(700, [0, 0, 440], Math.PI);
    F.add(new THREE.PlaneGeometry(700, 500), 0xd9cbb4, { at: [0, 290, 190], rot: [Math.PI / 2, 0, 0], g: 0, mat: 'matte' });
    for (let x = -300; x <= 300; x += 100) F.box(1.6, 1, 500, PAL.steel, { at: [x - 50, 289, 190] });
    for (let z = 0; z <= 400; z += 100) F.box(700, 1, 1.6, PAL.steel, { at: [0, 289, z - 10] });
    for (const x of [-200, 0, 200]) for (const z of [90, 290]) { // ceiling lights: off for the night, except one failing tube by the door
      F.box(96, 3, 46, PAL.steel, { at: [x, 286, z] });
      if (x === 200 && z === 290) this.place(new Model().box(90, 1, 40, 0xffffff, { at: [x, 285.4, z], mat: this.tube = new THREE.MeshBasicMaterial() }), [0, 0, 0], 0, { cast: false });
      else F.box(90, 1, 40, 0x8a8f96, { at: [x, 285.4, z] });
    }

    // window wall
    const win = new THREE.Mesh(new THREE.PlaneGeometry(320, 170), new THREE.MeshBasicMaterial({ map: Tex.city() }));
    win.position.set(0, 185, -59);
    this.win = win;
    this.scene.add(win);
    for (const y of [95, 269]) F.box(334, 6, 9, PAL.cream, { at: [0, y, -56], r: 0.8 });
    for (const x of [-163, -54, 54, 163]) F.box(5, 174, 6, PAL.cream, { at: [x, 97, -57], r: 0.8 });
    for (const [x, n] of [[-108.5, 9], [0, 4], [108.5, 13]]) for (let i = 0; i < n; i++) F.box(102, 0.5, 4.4, PAL.cream, { at: [x, 264 - i * 5, -54], rot: [0.5, 0, 0], r: 0.1 });
    F.put(Props.plant(0.45), [-130, 101, -53]).put(Props.cactus(), [104, 101, -53], 0, 1.8).put(Props.plant(0.36), [132, 101, -53]);
    // below the window: cable trunking, sockets, pinned notes (what you see from the desk top)
    F.box(400, 5, 3, PAL.cream, { at: [0, 78, -58.5], r: 0.8 });
    for (const x of [-40, 24, 62]) { F.box(9, 6, 1, PAL.paper, { at: [x, 85, -59.4], r: 0.6 }); for (const o of [-1.4, 1.4]) F.cyl(0.4, 0.4, 0.2, PAL.ink, { at: [x + o, 88, -58.5], rot: [Math.PI / 2, 0, 0] }); }

    // along the walls
    F.put(Props.bookshelf(130, 200, 3), [-262, 0, -42]).put(Props.bookshelf(90, 200, 9), [-335, 0, 60], Math.PI / 2);
    F.put(Props.cabinet(PAL.sage), [196, 0, -34]).put(Props.cabinet(PAL.sand), [246, 0, -34]).put(Props.cabinet(PAL.sage), [296, 0, -34]);
    F.put(Props.carton(36, 26, 30, 'TAX 2019'), [246, 105, -34], 0.1).put(Props.plant(0.5), [298, 105, -34]);
    const pic = (w, h, map, at, ry, frame = PAL.walnut) => F.put(new Model().box(w + 5, h + 5, 2, frame, { c: true, r: 0.8 }).pic(w, h, map, { at: [0, 0, 1.2] }), at, ry);
    pic(54, 76, Tex.poster('atom'), [247, 195, -58], 0); pic(54, 76, Tex.poster('off'), [-348, 175, 135], Math.PI / 2); pic(54, 76, Tex.poster('team'), [348, 175, 30], -Math.PI / 2);
    pic(190, 107, Tex.whiteboard(), [-348, 165, 265], Math.PI / 2, PAL.steel);
    F.put(new Model().cyl(20, 20, 3, PAL.coral, { rot: [Math.PI / 2, 0, 0], seg: 40 }).pic(37, 37, Tex.clock(), { at: [0, 0, 3.1], alpha: true }), [-205, 235, -59], 0);
    F.put(Props.door(), [348, 0, 290], -Math.PI / 2).put(new Model().box(44, 18, 4, PAL.ink, { c: true }).pic(40, 15, new THREE.MeshBasicMaterial({ map: Tex.label('EXIT', { bg: '#1f7a55', fg: '#eafff2' }) }), { at: [0, 0, 2.2] }), [346, 236, 290], -Math.PI / 2);
    F.put(Props.cooler(), [325, 0, 190], -Math.PI / 2).put(Props.printer(), [312, 0, 110], -Math.PI / 2).put(Props.rack(), [-300, 0, 400], Math.PI).put(Props.rack(), [-222, 0, 400], Math.PI);
    this.leds = [];
    for (let k = 0; k < 3; k++) { // rack lights, blinking in three groups
      const m = new Model(), mat = new THREE.MeshBasicMaterial({ color: [0x53e0b0, 0xffb347, 0x58c8ff][k] });
      for (let i = k; i < 60; i += 3) m.box(2, 1.4, 1, 0xffffff, { at: [-325 + (i % 2) * 78 + (i % 7) * 4, 12 + Math.floor(i / 4) * 12.4, 368], mat });
      this.place(m, [0, 0, 0], 0, { cast: false });
      this.leds.push(mat);
    }

    this.pinboard();
    // colleagues' desks, behind cubicle screens
    const scr = [30, 160, 200].map((h) => new THREE.MeshBasicMaterial({ map: Tex.codeScreen(h) }));
    const off = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.15 });
    [[-185, 1, scr[0]], [0, 2, off], [185, 3, scr[1]]].forEach(([x, s, m]) => F.put(Props.workstation(m, s), [x, 0, 278], 0).put(Props.partition(176, 106), [x, 0, 234]));
    F.put(Props.workstation(scr[2], 5), [-232, 0, 95], -Math.PI / 2).put(Props.partition(150, 96, 0xb08f74), [-186, 0, 95], Math.PI / 2);
    F.put(Props.workstation(off, 4), [245, 0, 95], Math.PI / 2).put(Props.partition(150, 96, 0xb08f74), [199, 0, 95], Math.PI / 2);
  }

  // Pinned things that make the screens facing the player feel used.
  pinboard() {
    const N = this.far, z = 231.4, pin = (w, h, map, x, y, t) => N.pic(w, h, map, { at: [x, y, z], rot: [0, Math.PI, t] }).ball(0.8, PAL.coral, { at: [x, y + h / 2 - 1.6, z - 0.4] });
    const doc = new THREE.MeshStandardMaterial({ map: Tex.paperDoc(), roughness: 0.95 });
    [[-62, 78, 0.05], [-38, 70, -0.04], [150, 80, 0.03], [-160, 74, -0.05], [-228, 82, 0.04]].forEach(([x, y, t]) => pin(21, 29.7, doc, x, y, t));
    [['Bug #404\nnot found', '#9be7ff', 5, 84], ['Pizza Friday!', '#f7cf4e', 20, 78], ['Do NOT reboot\nserver 2', '#f2a0b0', 36, 85], ['Lost: 1 USB stick (Peter)', '#bfe3a0', 178, 70]].forEach(([t, c, x, y], i) => pin(12, 12, Tex.sticky(t, c), x, y, (i % 2 ? 1 : -1) * 0.06));
    N.put(new Model().box(58, 15, 1.6, PAL.walnut, { c: true, mat: 'wood' }).pic(52, 11, Tex.label('IT DEPARTMENT', { w: 512, h: 108, bg: '#f1e6d2', fg: '#3d5470', font: '900 50px Orbitron, sans-serif' }), { at: [0, 0, 1] }), [90, 88, 231], Math.PI);
  }

  // ---------- Peter's desk ----------
  buildDesk() {
    this.ghost(() => super.buildDesk());
    const N = this.near;
    N.box(160, 3, 85, PAL.wood, { at: [0, 72, -2.5], r: 0.7, seg: 2, mat: 'wood' });
    const cupboard = this.opts.cupboard; // Checkpoint 4: the top drawer is a cupboard, built by the level
    N.box(38, cupboard ? 49 : 71, 82, PAL.cream, { at: [-61, 1, -4], r: 0.8 }).box(36, 2, 78, PAL.slate, { at: [-61, 0, -4] });
    for (let i = 0; i < (cupboard ? 2 : 3); i++) {
      const y = 3.5 + i * 23;
      N.box(34.5, 21.5, 1.3, [PAL.sage, PAL.beige, PAL.beige][i], { at: [-61, y, 37.2], r: 0.5 }).box(11, 1.6, 2, PAL.walnut, { at: [-61, y + 9, 38.2], r: 0.7, seg: 2, mat: 'wood' });
      N.box(8, 3.6, 0.4, PAL.paper, { at: [-61, y + 14.5, 38.4] }).box(5, 0.5, 0.3, PAL.slate, { at: [-61, y + 16, 38.7] });
    }
    for (const z of [-43, 35.5]) N.box(4.5, 72, 4.5, PAL.steel, { at: [77.6, 0, z], r: 0.8 });
    for (const y of [2, 64]) N.box(3, 4, 76, PAL.steel, { at: [77.6, y, -4] });
    N.box(1.6, 56, 74, PAL.beige, { at: [77.6, 7, -4] }).box(118, 50, 2, PAL.beige, { at: [17, 21, -43] });
    // under the desk: cable tray, power strip and hanging wires
    N.box(96, 1.4, 14, PAL.slate, { at: [14, 60, -30] });
    N.box(34, 3.6, 6, PAL.cream, { at: [20, 0, 8], r: 1 }).box(2.4, 1, 3, PAL.coral, { at: [34, 3.4, 8], mat: 'glow' });
    for (let i = 0; i < 4; i++) N.box(4, 3.4, 4, PAL.ink, { at: [7 + i * 6, 3.2, 8], r: 0.7 }).tube([[7 + i * 6, 6, 8], [4 + i * 9, 12 + i * 3, -2], [i * 16 - 12, 34, -20], [i * 18 - 10, 60, -28]], 0.5, [PAL.ink, PAL.brick, PAL.slate, PAL.teal][i], { n: 34 });
    N.shade(190, 110, [0, 0.12, -2]).shade(46, 92, [-61, 0.14, -2]).shade(46, 16, [20, 0.16, 8]);
  }

  buildFloorProps() {
    this.ghost(() => super.buildFloorProps());
    const N = this.near, r = seeded(23);
    N.put(Props.bin(), [-110, 0, 105]).shade(46, 46, [-110, 0.12, 105]);
    N.put(Props.carton(33, 30, 36, 'PARTS'), [108.5, 0, 176]).shade(48, 52, [108.5, 0.12, 176]);
    this.paperBalls.forEach(([x, z], i) => N.put(Props.paperBall(7, i + 1), [x, 0, z], i).shade(10, 10, [x, 0.12, z]));
    N.put(Props.pencil(), [-35, 0, 70], 0.9).shade(19, 2.6, [-35, 0.12, 70], 0.9);
    // just outside the play area: things that frame it
    N.put(Props.plant(), [-152, 0, 62]).shade(60, 60, [-152, 0.12, 62]);
    N.put(Props.carton(40, 28, 34, 'CABLES'), [-150, 0, 150], 0.3).put(Props.carton(30, 20, 26, 'KEYBOARDS'), [-149, 28, 148], -0.2).shade(60, 54, [-150, 0.12, 150]);
    if (!this.opts.openRight) { // Checkpoint 4 has a floor vent and a partition here
      N.put(Props.backpack(), [140, 0, 118], -1.3).shade(34, 46, [140, 0.12, 118]);
      N.put(Props.cabinet(PAL.sage), [112, 0, 5], 0, 0.58).put(Props.binders(26, r), [99, 61, 4]).shade(42, 42, [112, 0.12, 5]);
    }
    // litter: paperclips, staples, crumbs (all flat enough to walk over)
    for (let i = 0; i < 16; i++) N.put(Props.paperclip([PAL.steel, PAL.coral, PAL.teal, PAL.mustard][i % 4]), [-115 + r() * 230, 0.02, 48 + r() * 140], r() * 6);
    for (let i = 0; i < 26; i++) { const x = -115 + r() * 230, z = 46 + r() * 145, a = r() * 3; N.box(1.2, 0.09, 0.09, PAL.steel, { at: [x, 0.02, z], rot: [0, a, 0], mat: 'metal' }); }
    for (let i = 0; i < 70; i++) { const s = 0.12 + r() * 0.3, c = i % 10; N.add(new THREE.IcosahedronGeometry(s, 0), [0xd9a15c, 0xb87a3e, 0xe8c48a][i % 3], { at: [(c - 5) * 22 + r() * 9, s * 0.5, 60 + ((c * 37) % 120) + r() * 9], mat: 'matte' }); }
  }

  buildChair() {
    this.sceneryBlockers = this.ghost(() => super.buildChair()).children; // task cutscenes look around the chair's legs
    const { x, z } = this.chair;
    this.near.put(Props.chair(), [x, 0, z]).shade(70, 70, [x, 0.13, z]);
  }

  buildMonitor() {
    this.ghost(() => super.buildMonitor());
    const N = this.near;
    N.put(Props.monitor(), [0, DESK_Y, -30.5]).shade(30, 24, [0, 75.03, -27]);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(52, 31), new THREE.MeshBasicMaterial({ map: this.screen.texture, toneMapped: false }));
    scr.position.set(0, 102, -28.35);
    this.scene.add(scr);
    N.box(0.9, 0.35, 0.3, 0x58f0e0, { at: [24.5, 85.7, -28.3], mat: 'glow' });
    [['Stand-up 9:30', '#f7cf4e', 17], ['Call L. back!', '#f2a0b0', -19]].forEach(([t, c, x]) => N.pic(5, 5, Tex.sticky(t, c), { at: [x, 83, -28], rot: [0.12, 0, x * 0.004] }));
  }

  buildTower() {
    this.ghost(() => super.buildTower());
    const N = this.near, at = (m, x, y, z, ry = 0) => { const g = this.place(m, [x, y, z], ry); return g; };
    N.put(Props.tower(), [-64, DESK_Y, -8]).shade(34, 56, [-64, 75.03, -8]);
    // live lights: front strip and two fans behind the glass
    const led = new Model().box(0.9, 23, 0.4, 0xffffff, { at: [-55.5, 92, 14], mat: this.towerLed });
    for (const z of [-19, 1]) { led.ring(6.6, 0.45, 0xffffff, { at: [-52.75, 103, z], rot: [0, Math.PI / 2, 0], mat: this.towerLed }); for (let i = 0; i < 7; i++) N.box(0.3, 5.6, 1.9, PAL.slate, { at: [-52.9, 103, z], rot: [i * 0.8976, 0, 0] }); }
    at(led, 0, 0, 0);
    // power button, marked so it reads from the desk
    const P = this.power.pos;
    N.ring(1.75, 0.3, PAL.mustard, { at: [P.x, P.y, 14.35] }).cyl(2.1, 2.1, 0.3, PAL.charcoal, { at: [P.x, P.y, 14.05], rot: [Math.PI / 2, 0, 0] });
    at(new Model().cyl(1.35, 1.35, 0.5, 0xffffff, { at: [P.x, P.y, 14.25], rot: [Math.PI / 2, 0, 0], mat: this.powerMat }), 0, 0, 0);
    N.ring(0.6, 0.11, PAL.cream, { at: [P.x, P.y - 0.05, 14.8], arc: 4.9, rot: [0, 0, 2.27] }).box(0.2, 0.75, 0.1, PAL.cream, { at: [P.x, P.y + 0.05, 14.8] });
    // USB port with a bright frame
    N.box(3.4, 1.9, 0.3, PAL.coral, { c: true, at: [-55, 77, 14.1], r: 0.3 }).box(2.4, 1, 0.3, PAL.ink, { c: true, at: [-55, 77, 14.2], r: 0.05 }).box(1.6, 0.3, 0.3, 0x58c8ff, { c: true, at: [-55, 77.15, 14.25], mat: 'glow', r: 0.02 });
    if (this.opts.stairs === false) return;
    // the way up to the power button: three books, a block of sticky notes, an eraser
    [PAL.brick, PAL.navy, PAL.sage].forEach((c, i) => N.put(Props.book(12, 2.6, 10, c), [-68, DESK_Y + i * 2.6, 19]));
    N.put(Props.padStack(6, 5.2), [-59, DESK_Y, 20]).put(Props.eraser(), [-53.5, DESK_Y, 21]).shade(30, 14, [-62.5, 75.03, 19.5]);
  }

  buildKeyboard() {
    this.ghost(() => super.buildKeyboard());
    const N = this.near;
    N.box(33, 1.2, 11.2, PAL.slate, { at: [0, DESK_Y, 4.3], r: 0.5, seg: 2 }).box(32, 0.06, 10.2, PAL.charcoal, { at: [0, 76.17, 4.3], r: 0.02 }).shade(39, 16, [0, 75.03, 4.6]);
    N.tube([[0, 75.5, -1.2], [2, 75.4, -5], [7, 75.3, -9], [13.5, 75.3, -18], [13, 75.3, -44]], 0.25, PAL.ink, { n: 40 });
    const g = new Model().box(33.3, 0.16, 11.5, 0xffffff, { at: [0, 75.04, 4.3], mat: this.M.cyanDim });
    this.place(g, [0, 0, 0]);
    for (const k of this.keys) {
      const c = k.collider, w = c.max.x - c.min.x, wide = w > 3;
      const geo = kitGeo.box(w, 1.1, 2.2, 0.24, 2), P = geo.attributes.position, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        U.setXY(i, P.getX(i) / w + 0.5, 0.5 - P.getZ(i) / 2.2);
        const t = (P.getY(i) / 1.1 + 0.5) * 0.17; // narrower at the top
        P.setX(i, P.getX(i) - Math.sign(P.getX(i)) * t); P.setZ(i, P.getZ(i) - Math.sign(P.getZ(i)) * t);
      }
      const text = { BKSP: 'BACK', SPACE: '' }[k.label] ?? k.label;
      const style = k.label === 'ENTER' ? { bg: '#ea6a4c', fg: '#fff3dc' } : wide ? { bg: '#8fa582', fg: '#fff8ea' } : {};
      k.mesh.geometry = geo;
      k.mesh.material = new THREE.MeshStandardMaterial({ map: Tex.keyTop(text, { ...style, w: wide ? Math.round(160 * w / 2.2) : 160 }), roughness: 0.45 });
      this.scene.add(k.mesh);
    }
  }

  buildMouse() {
    this.ghost(() => super.buildMouse());
    const g = this.mouse.group, N = this.near;
    N.box(26, 0.3, 20, 0x2b4557, { at: [35, DESK_Y, 4], r: 0.14 }).pic(25.6, 19.6, Tex.deskPad(), { at: [35, 75.31, 4], rot: [-Math.PI / 2, 0, 0] }).shade(31, 25, [35, 75.02, 4]);
    this.dress(g, Props.mouse().shade(8, 11.5, [0, 0.03, 0]));
    // the left button glows
    const decal = new THREE.Mesh(new THREE.CircleGeometry(0.8, 28), this.mouseBtnMat);
    decal.rotation.x = -Math.PI / 2 - 0.14; decal.position.set(-1.25, 2.34, -2.2);
    g.add(decal);
    this.scene.add(g);
  }

  buildDeskProps() {
    this.ghost(() => super.buildDeskProps());
    const N = this.near, S = this.scene, D = DESK_Y;
    N.put(Props.mug(), [-32, D, 10]).shade(13, 13, [-32, D + 0.03, 10]);
    N.ring(4.1, 0.2, 0x8a5a35, { at: [-21, D + 0.02, 16], rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.06], arc: 5.2 }); // coffee stain

    // pen cup (can be shrunk)
    const cup = this.place(Props.penCup().shade(11, 11, [0, 0.03, 0]), [-42, D, -12]);
    cup.userData.collider = this.penCup.userData.collider;
    this.camBlockers = this.camBlockers.filter((m) => m !== this.penCup);
    this.camBlockers.push(cup.children[0]);
    this.penCup = cup;

    N.put(Props.lamp(), [62, D, -30]).shade(21, 21, [62, D + 0.03, -30]);
    N.put(Props.notebook(), [62, D, -5]).shade(19, 25, [62, D + 0.03, -5]);
    N.put(Props.speaker(), [72, D, 22]).shade(14, 14, [72, D + 0.03, 22]);
    const ring = new Model().ring(4, 0.28, 0xffffff, { at: [72, 79, 22], rot: [Math.PI / 2, 0, 0], mat: this.voxMat, seg: 40 });
    this.place(ring, [0, 0, 0], 0, { cast: false });

    // Phase Emitter: glowing core and floating rings stay live
    N.put(Props.emitter(), [36, D, -38]).shade(19, 19, [36, D + 0.03, -38]);
    const core = new THREE.Mesh(new THREE.CapsuleGeometry(2.6, 5.4, 6, 24), this.peMat);
    core.position.set(36, 82.6, -38);
    S.add(core, ...this.peRings);

    // USB stick
    this.dress(this.usb, Props.usb());
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), this.usbLed);
    l.position.set(0, 0.47, 1.4);
    this.usb.add(l);
    S.add(this.usb);

    // sticky notes with a lifted corner
    for (const n of Object.values(this.notes)) {
      const g = new THREE.PlaneGeometry(7, 7, 10, 10), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) P.setZ(i, Math.pow(clamp((3.5 - P.getY(i)) / 7, 0, 1), 3) * 0.9 + Math.pow(clamp((P.getX(i) - P.getY(i)) / 7, 0, 1), 4) * 0.6);
      g.computeVertexNormals();
      n.mesh.geometry = g; n.mesh.material.side = THREE.DoubleSide; n.mesh.castShadow = true;
      S.add(n.mesh);
    }
    const doc = new THREE.MeshStandardMaterial({ map: Tex.report(), roughness: 0.95 });
    [[-55, 32, 0.3, 0], [20, 27, -0.15, 0.01], [23, 28, 0.1, 0]].forEach(([x, z, r, y]) => N.add(new THREE.PlaneGeometry(21, 29.7), 0xffffff, { at: [x, D + 0.05 + y, z], rot: [-Math.PI / 2, 0, r], mat: doc, g: 0 }));

    // extra desk clutter, each with its own collision, away from the puzzle routes
    const solid = (m, x, z, r, h, ry = 0) => { N.put(m, [x, D, z], ry).shade(r * 2.9, r * 2.9, [x, D + 0.03, z]); this.addCollider([x - r, D, z - r], [x + r, D + h, z + r]); };
    solid(Props.duck(), -21, -27, 2.4, 5.4, 0.5);
    solid(Props.cactus(), 75.5, -13, 3.2, 10);
  }

  buildCable() {
    this.M.cable = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.coral).convertSRGBToLinear(), roughness: 0.55 }); // bright: it's the way up
    super.buildCable();
    const hangs = this.opts.cableBottom, p = [65.2, hangs - 2.5, 41.4]; // the plug hanging at its end
    if (!hangs) { // or lying on the floor
      this.near.box(4.4, 2.5, 5.4, PAL.ink, { at: [66, 0, 47.5], r: 0.15 }).box(4.5, 2.56, 0.5, PAL.coral, { at: [66, 0, 46], r: 0.15 }).shade(7, 8, [66, 0.12, 48]);
      return;
    }
    this.near.box(3.2, 2.7, 4.3, PAL.ink, { at: p, r: 0.35 }).box(3.3, 0.4, 4.4, PAL.coral, { at: [p[0], p[1] + 1.8, p[2]], r: 0.2 });
    for (const o of [-0.9, 0.9]) this.near.box(0.3, 0.9, 0.9, PAL.brass, { at: [p[0], p[1] - 0.7, p[2] + o], mat: 'metal', r: 0.08 });
  }

  // ---------- light ----------
  buildLights() {
    const s = this.scene, C = THREE.ShaderChunk, lin = (c) => new THREE.Color(c).convertSRGBToLinear();
    // beyond the shadow map it is dark, not moonlit: the rest of the office stays in the night
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;');
    s.add(new THREE.HemisphereLight(lin(0x6f8fd8), lin(0x3a3a5c), 0.26));
    // moonlight through the window
    const key = this.key = new THREE.DirectionalLight(lin(0x7aa4ff), 0.42);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -155, right: 155, top: 155, bottom: -155, near: 10, far: 620 });
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.12; key.shadow.radius = 4;
    s.add(key, key.target);
    key.target.position.set(0, 40, 75);
    this.focus = new V3(0, 40, 60);
    this.moonDir = new V3(-0.32, 1.15, -1).normalize();
    key.position.copy(key.target.position).addScaledVector(this.moonDir, 330);
    // the wall around the window panes only casts shadow, so moonlight falls in window-shaped patches
    const hide = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const wall = new Model(), slab = (x0, x1, y0, y1) => wall.box(x1 - x0, y1 - y0, 5, 0xffffff, { at: [(x0 + x1) / 2, y0, -60], mat: hide });
    slab(-400, 400, 0, 100); slab(-400, 400, 270, 420); slab(-400, -162, 100, 270); slab(162, 400, 100, 270);
    for (const x of [-54, 54]) slab(x - 4, x + 4, 100, 270);
    slab(-162, 162, 182, 188);
    const caster = this.place(wall, [0, 0, 0]);
    caster.children.forEach((m) => { m.castShadow = true; m.receiveShadow = false; });
    this.buildMoonbeams();

    const lamp = new THREE.SpotLight(lin(0xffbf73), 1.7, 150, 0.8, 0.8, 1); // Peter's lamp: the one warm place in the room
    lamp.position.copy(this.lampPos);
    lamp.target.position.set(14, DESK_Y, 4);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.001; lamp.shadow.normalBias = 0.1;
    s.add(lamp, lamp.target);
    this.shadowLights = [key, lamp]; // redrawn only when something in the room changes (see refreshShadows)
    this.shadowLights.forEach((l) => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; });

    this.monitorLight = new THREE.PointLight(lin(0x7cc4ff), 0, 130, 1.5);
    this.monitorLight.position.set(0, 100, -18);
    this.peLight = new THREE.PointLight(0x9b5cff, 0.9, 60, 1.6);
    this.peLight.position.set(36, 86, -33);
    this.shardLight = new THREE.PointLight(lin(0xb4ecff), 1, 30, 1.2); // glows at the shard, then travels with Liyan
    s.add(this.monitorLight, this.peLight, this.shardLight);
  }

  // Faint shafts of moonlight, from each pane down to the floor.
  buildMoonbeams() {
    const map = Tex.make(64, 128, (g, w, h) => {
      const img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255 * Math.sin((x / (w - 1)) * Math.PI) * Math.pow(1 - y / h, 1.3); }
      g.putImageData(img, 0, 0);
    });
    const mat = new THREE.MeshBasicMaterial({ map, color: 0x7fa4ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new Model(), d = this.moonDir;
    for (const x of [-108, 0, 108]) for (let i = 0; i < 5; i++) {
      const y = 115 + i * 33, g = new THREE.PlaneGeometry(1, 1), P = g.attributes.position, t = y / d.y;
      for (let k = 0; k < 4; k++) { const far = P.getY(k) < 0 ? t : 0; P.setXYZ(k, x + P.getX(k) * 100 - d.x * far, y - d.y * far, -56 - d.z * far); }
      m.add(g, 0xffffff, { g: 0, mat });
    }
    this.place(m, [0, 0, 0], 0, { cast: false });
  }

  // Soft all-round light and reflections, baked once from a tiny model of the room.
  bakeAmbient(renderer) {
    const room = new THREE.Scene(), box = (w, h, d, c, at, k = 1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear().multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...at); room.add(m);
    };
    box(20, 10, 20, 0x3a4c80, [0, 0, 0], 0.2);
    box(20, 0.2, 20, 0x3c3a48, [0, -4.8, 0], 0.4);
    box(2, 1.4, 0.1, 0xffb866, [4, -1.5, 9.6], 4);
    box(12, 5, 0.1, 0x7fa0e8, [0, 2, -9.8], 1.5);
    const gen = new THREE.PMREMGenerator(renderer);
    this.scene.environment = gen.fromScene(room, 0.04).texture;
    gen.dispose();
  }

  buildBounds() {
    super.buildBounds();
    this.scene.add(this.near.build(), this.far.build({ cast: false }));
    this.near = this.far = null;
  }

  // Soft shadow under Liyan, so it is easy to see where a jump will land.
  updateFootShadow() {
    const f = this.focus;
    if (!this.foot) {
      this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), KitMat.shade.clone());
      this.foot.material.map = Tex.glow('255,255,255');
      this.foot.rotation.x = -Math.PI / 2;
      this.scene.add(this.foot);
    }
    let y = 0;
    for (const { min, max } of this.colliders) if (max.y > y && max.y < f.y + 0.4 && f.x > min.x && f.x < max.x && f.z > min.z && f.z < max.z) y = max.y;
    const drop = clamp((f.y - y) / 12, 0, 1);
    this.foot.position.set(f.x, y + 0.06, f.z);
    this.foot.scale.setScalar(2.2 + drop * 1.6);
    this.foot.material.opacity = 0.8 - drop * 0.55;
  }

  // Shadows cost a lot to draw, so only redraw them when an object was resized, moved, hidden or shown.
  refreshShadows(items) {
    let sum = 0;
    for (const it of items) { const p = it.obj.position; sum += it.carried ? 1 : (it.s * 7 + p.x + p.y * 3 + p.z * 5) * (it.obj.visible ? 1 : 2); }
    if (Math.abs(sum - this.shadowSum) < 0.001) return;
    this.shadowSum = sum;
    this.shadowLights.forEach((l) => { l.shadow.needsUpdate = true; });
  }

  update(dt) {
    super.update(dt);
    if (this.grip) this.refreshShadows(this.grip.items);
    this.updateFootShadow();
    const f = this.focus;
    const g = this.shardAt ? f.clone().lerp(this.shardAt, f.distanceTo(this.shardAt) < 25 ? 0.5 : 1) : f, bob = this.shardAt ? 1 : 1.6;
    this.shardLight.position.set(g.x, g.y + bob + 1.6, g.z + 0.6);
    this.shardLight.intensity = (f.y > 70 ? 0.45 : 1.3) + Math.sin(this.t * 2.2) * 0.12; // the desk has its own lamp
    // the failing tube: mostly dim, with short bursts
    const n = Math.sin(this.t * 1.3) + Math.sin(this.t * 3.1 + 1), on = n > 1.1 ? (Math.sin(this.t * 47) > -0.3 ? 1 : 0.15) : 0.12;
    this.tube.color.setRGB(0.75 * on, 0.9 * on, 0.8 * on);
    this.leds.forEach((m, i) => { m.visible = Math.sin(this.t * (3 + i * 1.7) + i) > -0.4; });
  }
}
