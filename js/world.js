// Builds the miniature office. Units are centimetres; Liyan is 1.8 cm tall.
// Desk top is at y = 75. The player approaches from +z (the chair side).
const DESK_Y = 75;

class World {
  // opts: { cp1Items, cupboard, openRight, underDeskH }
  constructor(scene, screen, opts = {}) {
    this.opts = opts;
    this.scene = scene;
    this.screen = screen;
    this.colliders = [];
    this.camBlockers = [];
    this.keys = [];
    this.fragments = [];
    this.notes = {};
    this.t = 0;
    this.voxSpeaking = false;
    this.powered = false;

    this.M = {
      desk: new THREE.MeshStandardMaterial({ color: 0xa9b0bb, map: Tex.laminate(), roughness: 0.6 }),
      deskEdge: new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.6 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.45, metalness: 0.1 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x3a404c, roughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: 0.3, metalness: 0.8 }),
      paper: new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.9 }),
      cyan: new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.6 }),
      cyanDim: new THREE.MeshStandardMaterial({ color: 0x0a3a44, emissive: 0x00bcd4, emissiveIntensity: 0.5 }),
      cable: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.95 }),
    };

    this.buildRoom();
    this.buildDesk();
    this.buildFloorProps();
    this.buildChair();
    this.buildMonitor();
    this.buildTower();
    this.buildKeyboard();
    this.buildMouse();
    this.buildDeskProps();
    this.buildCable();
    this.buildMarker();
    this.buildDust();
    this.buildLights();
    this.buildBounds();
  }

  // ---------- helpers ----------
  addCollider(min, max, type, data) {
    const c = { min: new V3(...min), max: new V3(...max), type, data };
    this.colliders.push(c);
    return c;
  }

  addBox(min, max, mat, opts = {}) {
    const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (opts.collide !== false) this.addCollider(min, max, opts.type, opts.data);
    if (opts.blockCam !== false) this.camBlockers.push(mesh);
    return mesh;
  }

  addCyl(x, y0, z, r, h, mat, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(opts.rTop ?? r, r, h, opts.seg || 28), mat);
    mesh.position.set(x, y0 + h / 2, z);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (opts.collide !== false) mesh.userData.collider = this.addCollider([x - r, y0, z - r], [x + r, y0 + h, z + r], opts.type, opts.data);
    if (opts.blockCam !== false) this.camBlockers.push(mesh);
    return mesh;
  }

  // ---------- room ----------
  buildRoom() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: Tex.carpet(), roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.camBlockers.push(floor);
    this.addCollider([-2000, -50, -2000], [2000, 0, 2000], 'floor');

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1200, 500), wallMat);
    back.position.set(0, 250, -60);
    back.receiveShadow = true;
    this.scene.add(back);
    this.camBlockers.push(back);

    const win = new THREE.Mesh(new THREE.PlaneGeometry(320, 170), new THREE.MeshBasicMaterial({ map: Tex.city() }));
    win.position.set(0, 185, -59.5);
    this.scene.add(win);
    const frame = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.5, metalness: 0.4 });
    this.addBox([-165, 95, -60], [165, 100, -54], frame, { collide: false });
    this.addBox([-165, 270, -60], [165, 275, -56], frame, { collide: false });
    this.addBox([-165, 100, -60], [-160, 270, -56], frame, { collide: false });
    this.addBox([160, 100, -60], [165, 270, -56], frame, { collide: false });
    this.addBox([-2.5, 100, -60], [2.5, 270, -57], frame, { collide: false });

    // Background furniture (outside the playable area) for scale
    this.addBox([150, 0, -58], [200, 105, -12], this.M.plastic, { collide: false });
    for (let i = 0; i < 3; i++) this.addBox([152, 8 + i * 33, -12.2], [198, 38 + i * 33, -11.5], this.M.dark, { collide: false, blockCam: false });
    const shelf = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.8 });
    this.addBox([-260, 0, -58], [-180, 190, -28], shelf, { collide: false });
    const bookCols = [0x8b2d3a, 0x2d5a8b, 0xc89b3c, 0x3c7a55, 0x6b4c9a];
    for (let s = 0; s < 4; s++) {
      let x = -255;
      while (x < -190) {
        const w = 3 + Math.random() * 4, h = 25 + Math.random() * 15;
        this.addBox([x, 10 + s * 45, -50], [x + w, 10 + s * 45 + h, -32], new THREE.MeshStandardMaterial({ color: bookCols[Math.floor(Math.random() * 5)], roughness: 0.8 }), { collide: false, blockCam: false });
        x += w + 0.5;
      }
    }
    // potted plant
    this.addCyl(185, 0, 130, 18, 36, new THREE.MeshStandardMaterial({ color: 0x6a4630, roughness: 0.9 }), { collide: false, rTop: 20 });
    const leaf = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.8 });
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(5, 70 + Math.random() * 30, 6), leaf);
      const a = (i / 9) * Math.PI * 2;
      m.position.set(185 + Math.cos(a) * 6, 70, 130 + Math.sin(a) * 6);
      m.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      m.castShadow = true;
      this.scene.add(m);
    }
  }

  // ---------- desk ----------
  buildDesk() {
    const top = new THREE.Mesh(new THREE.BoxGeometry(160, 3, 85),
      [this.M.deskEdge, this.M.deskEdge, this.M.desk, this.M.deskEdge, this.M.deskEdge, this.M.deskEdge]);
    top.position.set(0, 73.5, -2.5);
    top.castShadow = true; top.receiveShadow = true;
    this.scene.add(top);
    this.camBlockers.push(top);
    this.addCollider([-80, 72, -45], [80, DESK_Y, 40], 'desk');

    this.addBox([76, 0, -45], [80, 72, 38], this.M.plastic);
    if (!this.opts.cupboard) this.addBox([-80, 0, -45], [-42, 72, 38], this.M.plastic);
    for (let i = 0; i < (this.opts.cupboard ? 2 : 3); i++) {
      this.addBox([-78, 4 + i * 23, 38], [-44, 24 + i * 23, 38.6], this.M.dark, { collide: false });
      this.addBox([-66, 13 + i * 23, 38.6], [-56, 14.5 + i * 23, 40], this.M.metal, { collide: false });
    }
    this.addBox([-42, 20, -44], [76, 72, -42], this.M.plastic, { collide: false });
  }

  buildFloorProps() {
    this.addCyl(-110, 0, 105, 15, 35, new THREE.MeshStandardMaterial({ color: 0x3b4352, roughness: 0.6, metalness: 0.3 }), { rTop: 16 });
    const cardboard = new THREE.MeshStandardMaterial({ color: 0x8b6a45, roughness: 0.9 });
    this.addBox([92, 0, 158], [125, 30, 194], cardboard);
    this.addBox([106, 30, 158], [111, 30.3, 194], new THREE.MeshStandardMaterial({ color: 0xc9b58f }), { collide: false });
    this.paperBalls = [[40, 120], [-62, 62], [85, 135], [-20, 175]];
    const geo = new THREE.IcosahedronGeometry(3.5, 0);
    for (const [x, z] of this.paperBalls) {
      const m = new THREE.Mesh(geo, this.M.paper);
      m.position.set(x, 3.2, z);
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      m.castShadow = true;
      this.scene.add(m);
      this.addCollider([x - 3.2, 0, z - 3.2], [x + 3.2, 6.4, z + 3.2]);
    }
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 12), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
    pen.rotation.set(Math.PI / 2, 0, 0.7);
    pen.position.set(-35, 0.5, 70);
    pen.castShadow = true;
    this.scene.add(pen);
  }

  buildChair() {
    const cx = -30, cz = 112;
    this.chair = { x: cx, z: cz };
    this.addCyl(cx, 6, cz, 2.5, 40, this.M.metal, { collide: false });
    this.addCollider([cx - 2.5, 0, cz - 2.5], [cx + 2.5, 46, cz + 2.5]);
    this.addCyl(cx, 5.5, cz, 5, 3, this.M.dark, { collide: false });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 28), this.M.dark);
      leg.position.set(cx + Math.sin(a) * 14, 6.5, cz + Math.cos(a) * 14);
      leg.rotation.y = a;
      leg.castShadow = true;
      this.scene.add(leg);
      const wx = cx + Math.sin(a) * 27, wz = cz + Math.cos(a) * 27;
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), this.M.dark);
      wheel.position.set(wx, 2.8, wz);
      wheel.castShadow = true;
      this.scene.add(wheel);
      this.addCollider([wx - 2.8, 0, wz - 2.8], [wx + 2.8, 5.6, wz + 2.8]);
    }
    this.addBox([cx - 25, 45, cz - 24], [cx + 25, 52, cz + 24], this.M.fabric);
    this.addBox([cx - 23, 56, cz + 22], [cx + 23, 106, cz + 28], this.M.fabric, { collide: false });
    this.addBox([cx - 2, 46, cz + 24], [cx + 2, 58, cz + 27], this.M.metal, { collide: false });
  }

  // ---------- monitor ----------
  buildMonitor() {
    this.addBox([-10, DESK_Y, -35], [10, 76.5, -20], this.M.dark);
    this.addBox([-2.5, 76.5, -32], [2.5, 88, -29], this.M.metal);
    this.addBox([-28, 85, -31.5], [28, 119, -28.5], this.M.dark);
    this.addBox([-18, 90, -34], [18, 114, -31.5], this.M.dark, { collide: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(52, 31), new THREE.MeshBasicMaterial({ map: this.screen.texture, toneMapped: false }));
    scr.position.set(0, 102, -28.4);
    this.scene.add(scr);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.2), this.M.cyan);
    led.position.set(24, 85.8, -28.4);
    this.scene.add(led);
  }

  // ---------- PC tower, power button, USB port, steps ----------
  buildTower() {
    this.addBox([-75, DESK_Y, -30], [-53, 117, 14], this.M.dark);
    this.towerLed = new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: 0x00e5ff, emissiveIntensity: 0.0 });
    this.addBox([-56, 92, 14], [-55, 115, 14.3], this.towerLed, { collide: false });
    for (let i = 0; i < 6; i++) this.addBox([-73, 95 + i * 3, 14], [-58, 95.6 + i * 3, 14.2], this.M.plastic, { collide: false, blockCam: false });
    const fan = new THREE.Mesh(new THREE.TorusGeometry(8, 0.6, 8, 32), this.towerLed);
    fan.position.set(-52.8, 100, -12);
    fan.rotation.y = Math.PI / 2;
    this.scene.add(fan);

    this.powerMat = new THREE.MeshStandardMaterial({ color: 0x2a0d12, emissive: 0xff2244, emissiveIntensity: 0.35 });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.5, 24), this.powerMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(-68, 84.6, 14.2);
    this.scene.add(btn);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.18, 8, 24), this.M.metal);
    ring.position.set(-68, 84.6, 14.15);
    this.scene.add(ring);
    this.power = { pos: new V3(-68, 84.6, 14.4) };

    this.addBox([-56.2, 76.5, 13.9], [-53.8, 77.5, 14.15], new THREE.MeshStandardMaterial({ color: 0x050505 }), { collide: false, blockCam: false });
    this.addBox([-55.8, 76.8, 14.0], [-54.2, 77.2, 14.18], new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1d4ed8, emissiveIntensity: 0.6 }), { collide: false, blockCam: false });
    this.port = { pos: new V3(-55, 77, 14.4) };

    // Book stack → sticky pad → eraser: a staircase up to the power button (Checkpoint 1 builds its own)
    if (this.opts.stairs === false) return;
    this.addBox([-74, DESK_Y, 14], [-62, 77.6, 24], new THREE.MeshStandardMaterial({ color: 0x8b2d3a, roughness: 0.8 }), { collide: false });
    this.addBox([-73.6, 77.6, 14.2], [-62.3, 80.2, 23.6], new THREE.MeshStandardMaterial({ color: 0x2d5a8b, roughness: 0.8 }), { collide: false });
    this.addBox([-73.8, 80.2, 14.1], [-62.2, 82.8, 23.8], new THREE.MeshStandardMaterial({ color: 0x3c7a55, roughness: 0.8 }), { collide: false });
    this.addCollider([-74, DESK_Y, 14], [-62, 82.8, 24]);
    this.addBox([-62, DESK_Y, 17], [-56, 80.2, 23], new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.9 }));
    this.addBox([-56, DESK_Y, 19], [-51, 77.6, 23], new THREE.MeshStandardMaterial({ color: 0xf28fb0, roughness: 0.9 }));
    this.addBox([-56.1, 76, 18.9], [-54, 77.7, 23.1], new THREE.MeshStandardMaterial({ color: 0x2d5a8b }), { collide: false, blockCam: false });
  }

  setPower(on) {
    this.powered = on;
    this.powerMat.emissive.set(on ? 0x00e5ff : 0xff2244);
    this.powerMat.emissiveIntensity = on ? 1.6 : 0.35;
    this.towerLed.emissiveIntensity = on ? 1.3 : 0;
  }

  // ---------- keyboard ----------
  buildKeyboard() {
    this.addBox([-16.5, DESK_Y, -1.3], [16.5, 76.2, 9.9], this.M.dark);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(33.2, 0.15, 11.4), this.M.cyanDim);
    glow.position.set(0, 75.1, 4.3);
    this.scene.add(glow);

    const P = 2.6, x0 = -14.3, z0 = 0.5;
    const rows = [
      { keys: 'QWERTYUIOP'.split(''), offset: 0, extra: { label: 'BKSP', text: '⌫ BACK', units: 2 } },
      { keys: 'ASDFGHJKL'.split(''), offset: 0.5, extra: { label: 'ENTER', text: 'ENTER', units: 2 } },
      { keys: 'ZXCVBNM'.split(''), offset: 1 },
    ];
    const side = new THREE.MeshStandardMaterial({ color: 0xb7bdc8, roughness: 0.5 });
    const makeKey = (label, text, cx, cz, w) => {
      const tex = Tex.keycap(text, w > 3 ? 256 : 128, 128);
      const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, 2.2), [side, side, top, side, side, side]);
      const baseY = 76.2 + 0.55;
      mesh.position.set(cx, baseY, cz);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
      const key = { label, mesh, baseY, press: 0 };
      this.keys.push(key);
      key.collider = this.addCollider([cx - w / 2, 76.2, cz - 1.1], [cx + w / 2, 77.3, cz + 1.1], 'key', key);
    };
    rows.forEach((row, r) => {
      const cz = z0 + r * P;
      row.keys.forEach((k, i) => makeKey(k, k, x0 + (row.offset + i) * P, cz, 2.2));
      if (row.extra) {
        const n = row.keys.length;
        const center = row.offset + n + (row.extra.units - 1) / 2;
        makeKey(row.extra.label, row.extra.text, x0 + center * P, cz, row.extra.units * P - 0.4);
      }
    });
    makeKey('SPACE', '', 0, z0 + 3 * P, 5 * P - 0.4);
    this.keyboardTop = new V3(0, 77.3, 4);
  }

  // ---------- mouse (pushable) ----------
  buildMouse() {
    this.addBox([22, DESK_Y, -6], [48, 75.3, 14], new THREE.MeshStandardMaterial({ color: 0x22314a, roughness: 0.9 }));
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.2, 8.8), this.M.plastic);
    base.position.y = 0.6;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), this.M.plastic);
    shell.scale.set(2.8, 1.2, 4.4);
    shell.position.y = 1.2;
    const split = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 4), this.M.dark);
    split.position.set(0, 2.2, -2.2);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 16), this.M.dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 2.35, -1.8);
    this.mouseBtnMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 });
    const decal = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), this.mouseBtnMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(-1.25, 2.08, -2.6);
    [base, shell, split, wheel].forEach((m) => { m.castShadow = true; g.add(m); });
    g.add(decal);
    this.scene.add(g);

    const mouse = {
      group: g,
      pos: new V3(35, 75.3, 4),
      home: new V3(35, 75.3, 4),
      minX: 24.8, maxX: 45.2, minZ: -1.6, maxZ: 9.6,
      click: 0,
      collider: null,
      push: (axis, amt) => {
        const lo = axis === 'x' ? mouse.minX : mouse.minZ, hi = axis === 'x' ? mouse.maxX : mouse.maxZ;
        const before = mouse.pos[axis];
        mouse.pos[axis] = clamp(before + amt, lo, hi);
        mouse.sync();
        return mouse.pos[axis] - before;
      },
      scale: 1,
      sync: () => {
        const k = mouse.scale;
        g.position.copy(mouse.pos);
        g.scale.setScalar(k);
        const c = mouse.collider;
        if (mouse.carried) { c.min.set(9999, 9999, 9999); c.max.set(9999, 9999, 9999); return; }
        c.min.set(mouse.pos.x - 2.8 * k, 75.3, mouse.pos.z - 4.4 * k);
        c.max.set(mouse.pos.x + 2.8 * k, 75.3 + 2.4 * k, mouse.pos.z + 4.4 * k);
      },
    };
    mouse.collider = this.addCollider([0, 0, 0], [0, 0, 0], 'mouse', mouse);
    mouse.sync();
    this.mouse = mouse;
  }

  // ---------- desk props ----------
  buildDeskProps() {
    // Coffee mug — "ATOM" (password clue)
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 10, 40, 1, true),
      new THREE.MeshStandardMaterial({ map: Tex.mug(), roughness: 0.35, side: THREE.DoubleSide }));
    mug.position.set(-32, 80, 10);
    mug.rotation.y = this.opts.mugAway ? 0 : Math.PI; // Checkpoint 1: the word faces the monitor
    mug.castShadow = true;
    this.scene.add(mug);
    this.camBlockers.push(mug);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), new THREE.MeshStandardMaterial({ color: 0x2b170c, roughness: 0.2 }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.set(-32, 83.5, 10);
    this.scene.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.6, 10, 24), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.35 }));
    handle.position.set(-27.2, 80, 10);
    handle.castShadow = true;
    this.scene.add(handle);
    this.addCollider([-36.5, DESK_Y, 5.5], [-27.5, 85, 14.5]);
    this.mugPos = new V3(-32, 76, 10);

    // Pen cup
    this.penCup = this.addCyl(-42, DESK_Y, -12, 4, 11, new THREE.MeshStandardMaterial({ color: 0x30363f, roughness: 0.4, metalness: 0.6 }));
    [[0x1d4ed8, -1, -0.8, 0.15], [0xdc2626, 1.2, 0.4, -0.2], [0x111111, -0.3, 1.2, 0.1], [0x16a34a, 0.8, -1.3, -0.1]].forEach(([c, dx, dz, tilt]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 16, 10), new THREE.MeshStandardMaterial({ color: c }));
      p.position.set(-42 + dx, 89, -12 + dz);
      p.rotation.set(tilt, 0, tilt * 1.4);
      p.castShadow = true;
      this.scene.add(p);
      this.penCup.attach(p);
    });

    // Desk lamp
    this.lampBase = this.addCyl(62, DESK_Y, -30, 8, 1.5, this.M.dark);
    const armMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.4, metalness: 0.5 });
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 34, 10), armMat);
    arm1.position.set(62, 93, -29); arm1.rotation.x = 0.12; arm1.castShadow = true;
    this.scene.add(arm1);
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 24, 10), armMat);
    arm2.position.set(57, 109, -20); arm2.rotation.set(0.9, 0, 0.35); arm2.castShadow = true;
    this.scene.add(arm2);
    const head = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2b303a, side: THREE.DoubleSide }));
    head.position.set(52, 108, -11); head.rotation.x = -0.35;
    this.scene.add(head);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe3b0 }));
    bulb.position.set(52, 105.5, -10.2);
    this.scene.add(bulb);
    this.lampPos = new V3(52, 105, -10);

    // Notebook
    this.addBox([54.5, DESK_Y, -15.5], [69.5, 76.6, 5.5], new THREE.MeshStandardMaterial({ color: 0x334e7a, roughness: 0.8 }));
    this.addBox([54.8, 75.2, -15.3], [69.7, 76.4, 5.3], this.M.paper, { collide: false, blockCam: false });

    // Phase Emitter (foreshadowing Checkpoint 2)
    this.addCyl(36, DESK_Y, -38, 6, 3, this.M.metal, { collide: false });
    this.peMat = new THREE.MeshStandardMaterial({ color: 0x9b5cff, emissive: 0x7a3cff, emissiveIntensity: 1.4, transparent: true, opacity: 0.8, roughness: 0.1 });
    this.addCyl(36, 78, -38, 3.5, 9, this.peMat, { collide: false });
    this.peRings = [];
    const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.35, 8, 32), copper);
      r.rotation.x = Math.PI / 2;
      r.position.set(36, 79.5 + i * 3, -38);
      this.scene.add(r);
      this.peRings.push(r);
    }
    this.addCyl(36, 87, -38, 4.5, 1.5, this.M.metal, { collide: false });
    this.addCollider([30, DESK_Y, -44], [42, 88.5, -32]);

    // VOX smart speaker
    this.addCyl(72, DESK_Y, 22, 5, 4, this.M.fabric);
    this.voxMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.5 });
    const vring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.3, 8, 32), this.voxMat);
    vring.rotation.x = Math.PI / 2;
    vring.position.set(72, 79.1, 22);
    this.scene.add(vring);

    // USB drive
    const usb = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 4), new THREE.MeshStandardMaterial({ color: 0x1f6feb, roughness: 0.4 }));
    const conn = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 1.5), this.M.metal);
    conn.position.z = -2.75;
    this.usbLed = new THREE.MeshStandardMaterial({ color: 0x5fd38a, emissive: 0x5fd38a, emissiveIntensity: 0 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), this.usbLed);
    led.position.set(0, 0.47, 1.4);
    [body, conn, led].forEach((m) => { m.castShadow = true; usb.add(m); });
    usb.position.set(46, 75.45, -12);
    usb.rotation.y = 0.5;
    this.scene.add(usb);
    this.usb = usb;
    this.usbHome = usb.position.clone();
    usb.visible = !!this.opts.cp1Items;

    // Sticky notes (password clues)
    const note = (id, text, color, x, z, rot) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ map: Tex.sticky(text, color), roughness: 0.9 }));
      m.rotation.set(-Math.PI / 2, 0, rot);
      m.position.set(x, 75.04, z);
      m.receiveShadow = true;
      this.scene.add(m);
      this.notes[id] = { mesh: m, pos: new V3(x, 75, z) };
    };
    if (this.opts.cp1Items) {
      note('note1', 'PW reminder!! Shift every letter of my fav word FORWARD by one. A→B ... Z→A — P', '#ffe66d', -8, -15, 0.15);
      note('note2', 'Fav word? It\'s on my lucky mug :)', '#9be7ff', -36, -1, -0.2);
    }

    // Loose paper
    const doc = new THREE.MeshStandardMaterial({ map: Tex.paperDoc(), roughness: 0.95 });
    [[-55, 32, 0.3], [20, 27, -0.15]].forEach(([x, z, r]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(21, 29.7), doc);
      m.rotation.set(-Math.PI / 2, 0, r);
      m.position.set(x, 75.02, z);
      m.receiveShadow = true;
      this.scene.add(m);
    });
  }

  // ---------- the dangling cable ----------
  buildCable() {
    const pts = [
      [5, 82, -33], [20, 75.5, -30], [50, 75.5, -20], [52, 75.5, 0], [58, 75.5, 30], [65, 75.5, 38.6],
      [65, 74.6, 40.8], [65, 72, 41.4], [65, 40, 41.4], [65, 6, 41.4], [65, 1, 42.5], [66, 0.6, 46],
    ].map((p) => new V3(...p));
    const cb = this.opts.cableBottom || 0;
    if (cb) { pts.splice(pts.length - 3, 3, new V3(65, cb + 8, 41.4), new V3(65.2, cb, 41.5)); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.26, 10, false), this.M.cable);
    tube.castShadow = true;
    this.scene.add(tube);
    this.cableRings = [];
    for (let y = Math.max(6, cb + 2); y < 70; y += 6) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 6, 16), this.M.cyan.clone());
      r.rotation.x = Math.PI / 2;
      r.position.set(65, y, 41.4);
      this.scene.add(r);
      this.cableRings.push(r);
    }
    if (cb) {
      this.addBox([63.8, cb - 2.4, 39.4], [66.6, cb, 43.4], this.M.dark, { collide: false });
    } else {
      this.addBox([64, 0, 45], [68, 2.4, 50], this.M.dark);
      this.addBox([64.8, 0.8, 50], [65.4, 1.4, 52], this.M.metal, { collide: false });
      this.addBox([66.6, 0.8, 50], [67.2, 1.4, 52], this.M.metal, { collide: false });
    }
    this.cable = { x: 65, z: 41.4, bottom: cb, top: DESK_Y, side: { x: 0, z: 1 }, mount: new V3(65, DESK_Y, 38.6) };
  }

  // ---------- collectibles / marker / atmosphere ----------
  // Data fragments; each checkpoint passes its own spots.
  buildFragments(spots) {
    const geo = new THREE.OctahedronGeometry(0.55);
    const mat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2 });
    const glowTex = Tex.glow();
    for (const [x, y, z] of spots) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.set(3.2, 3.2, 1);
      m.add(s);
      this.scene.add(m);
      this.fragments.push({ mesh: m, pos: new V3(x, y, z), taken: false });
    }
  }

  buildMarker() {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.95, depthTest: false });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), mat);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 12), mat);
    arrow.rotation.x = Math.PI;
    arrow.position.y = -1.1;
    g.add(gem, arrow);
    g.renderOrder = 999;
    gem.renderOrder = 999; arrow.renderOrder = 999;
    g.visible = false;
    this.scene.add(g);
    this.marker = g;
    this.markerTarget = null;
  }

  setMarker(v) {
    this.markerTarget = v;
    this.marker.visible = !!v;
  }

  buildDust() {
    const n = 600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 300;
      pos[i * 3 + 1] = Math.random() * 160;
      pos[i * 3 + 2] = -50 + Math.random() * 250;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xaac4ff, size: 0.35, transparent: true, opacity: 0.5, depthWrite: false }));
    this.scene.add(this.dust);
  }

  buildLights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0x5a6c99, 0x15151c, 0.7));

    const moon = new THREE.DirectionalLight(0x8fa8ff, 0.5);
    moon.position.set(-80, 260, -260);
    moon.target.position.set(0, 0, 60);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 50, far: 800 });
    moon.shadow.bias = -0.0006;
    s.add(moon, moon.target);

    const fill = new THREE.PointLight(0x4a68c0, 0.55, 520);
    fill.position.set(0, 230, 170);
    s.add(fill);

    const lamp = new THREE.SpotLight(0xffd29a, 1.6, 200, 0.8, 0.55, 1);
    lamp.position.copy(this.lampPos);
    lamp.target.position.set(10, DESK_Y, 5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.001;
    s.add(lamp, lamp.target);

    this.monitorLight = new THREE.PointLight(0x7fb2ff, 0, 140, 1.5);
    this.monitorLight.position.set(0, 100, -18);
    s.add(this.monitorLight);

    this.peLight = new THREE.PointLight(0x9b5cff, 0.9, 50, 2);
    this.peLight.position.set(36, 86, -33);
    s.add(this.peLight);
  }

  // Invisible walls: keep the player in the floor zone and on the desk (except its front edge).
  buildBounds() {
    this.addCollider([this.opts.cupboard ? -42 : -80, 0, 29], [80, 72, 40]); // under the desk (the cupboard builds its own walls)
    this.addCollider([-300, 0, -100], [-125, 400, 300]); // left
    this.addCollider([125, 0, -100], [300, 400, 300]);   // right
    this.addCollider([80, 0, -100], [125, this.opts.openRight ? 72 : 400, 40]); // beside desk (right)
    this.addCollider([-125, 0, -100], [-80, 400, 40]);   // beside desk (left)
    this.addCollider([-300, 0, 195], [300, 400, 300]);   // far side of floor
    this.addCollider([-300, 0, -200], [300, 400, -45]);  // behind the desk
  }

  update(dt) {
    this.t += dt;
    const t = this.t;
    for (const f of this.fragments) {
      if (f.taken) continue;
      f.mesh.rotation.y += dt * 2;
      f.mesh.position.y = f.pos.y + Math.sin(t * 2 + f.pos.x) * 0.2;
    }
    if (this.markerTarget) {
      this.marker.position.set(this.markerTarget.x, this.markerTarget.y + Math.sin(t * 3) * 0.35, this.markerTarget.z);
      this.marker.rotation.y += dt * 2;
    }
    for (const k of this.keys) {
      if (k.press > 0) k.press -= dt;
      const target = k.baseY - (k.press > 0 ? 0.45 : 0);
      k.mesh.position.y += (target - k.mesh.position.y) * Math.min(1, dt * 25);
    }
    const m = this.mouse;
    if (m.click > 0) m.click -= dt;
    this.mouseBtnMat.emissiveIntensity = m.click > 0 ? 3 : 0.6 + Math.sin(t * 4) * 0.3;

    if (!this.peOverride) {
      const base = this.peBase ?? 1.2;
      this.peMat.emissiveIntensity = base + Math.sin(t * 3) * 0.6 * Math.min(1, base);
      this.peLight.intensity = 0.4 + base * 0.3 + Math.sin(t * 3) * 0.35;
    }
    this.peRings.forEach((r, i) => { r.rotation.z += dt * (1 + i * 0.5); if (!this.peRingsFixed) r.position.y = 79.5 + i * 3 + Math.sin(t * 2 + i) * 0.3; });
    this.cableRings.forEach((r, i) => { r.material.emissiveIntensity = 0.6 + Math.max(0, Math.sin(t * 3 - i * 0.6)) * 2; });
    this.voxMat.emissiveIntensity = this.voxSpeaking ? 1 + Math.abs(Math.sin(t * 14)) * 2 : 0.4;
    if (this.screen.usbPlugged) this.usbLed.emissiveIntensity = Math.sin(t * 10) > 0 ? 2 : 0.2;

    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * (0.6 + (i % 5) * 0.15);
      if (y > 160) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.4);
    }
    p.needsUpdate = true;
  }
}
