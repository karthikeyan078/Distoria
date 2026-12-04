// Checkpoint 3: the inside of Peter's PC, built far from the office (origin O) in the same scene.
// A motherboard "landscape": RAM-stick canyons, chip steps, capacitor forest, a heatsink with a spinning fan.
function buildCircuit(world, O) {
  const S = world.scene;
  const M = {
    board: new THREE.MeshStandardMaterial({ map: Tex.pcb(), roughness: 0.6, metalness: 0.1, emissive: 0x0a2a1e, emissiveIntensity: 0.4 }),
    chip: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.35, metalness: 0.2 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xc9a448, roughness: 0.3, metalness: 0.9 }),
    ram: new THREE.MeshStandardMaterial({ color: 0x0f4d33, roughness: 0.5 }),
    heat: new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: 0.25, metalness: 0.9 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x1d3f8a, roughness: 0.3, metalness: 0.4 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.6, metalness: 0.5 }),
  };
  const B = (x0, y0, z0, x1, y1, z1, mat, opts) => world.addBox([O.x + x0, y0, O.z + z0], [O.x + x1, y1, O.z + z1], mat, opts);
  const P = (x, y, z) => new V3(O.x + x, y, O.z + z);

  // Board, walls, ceiling
  const board = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), M.board);
  board.rotation.x = -Math.PI / 2;
  board.position.set(O.x, 0.02, O.z);
  board.receiveShadow = true;
  S.add(board);
  world.camBlockers.push(board);
  B(-52, 0, -52, -50, 46, 52, M.wall); B(50, 0, -52, 52, 46, 52, M.wall);
  B(-52, 0, -52, 52, 46, -50, M.wall); B(-52, 0, 50, 52, 46, 52, M.wall);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(104, 104), M.wall);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(O.x, 46, O.z);
  S.add(ceil);
  world.camBlockers.push(ceil);
  // Entry port glow on the west wall
  const port = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 }));
  port.rotation.y = Math.PI / 2;
  port.position.set(O.x - 49.9, 3, O.z + 40);
  S.add(port);

  // RAM sticks (canyon walls)
  for (const x of [-38, -32, -26, -20]) {
    B(x - 1.6, 0, -43, x + 1.6, 2, -5, M.chip, { cast: false });
    B(x - 0.6, 2, -42, x + 0.6, 13, -6, M.ram);
    for (let z = -40; z < -8; z += 6) {
      B(x - 1.0, 4, z, x + 1.0, 7, z + 4, M.chip, { collide: false, blockCam: false });
    }
    B(x - 0.65, 2, -42, x + 0.65, 2.6, -6, M.pin, { collide: false, blockCam: false });
  }

  // Big chip (connector 1 sits on top)
  B(-24, 0, 14, -14, 3, 24, M.chip);
  for (let i = 0; i < 8; i++) {
    B(-24 + i * 1.25 + 0.2, 0, 13.2, -24 + i * 1.25 + 0.8, 1, 14, M.pin, { collide: false, blockCam: false });
    B(-24 + i * 1.25 + 0.2, 0, 24, -24 + i * 1.25 + 0.8, 1, 24.8, M.pin, { collide: false, blockCam: false });
  }

  // VRM chip steps up to break 2
  B(22, 0, -36, 27, 2.5, -28, M.chip);
  B(27, 0, -36, 32, 5, -28, M.chip);
  B(32, 0, -36, 40, 7.5, -28, M.chip);

  // Heatsink + steps; fan on top
  B(-4, 0, -16, 20, 2, 8, M.heat, { collide: false });
  for (let i = 0; i < 7; i++) B(-3.5 + i * 3.5, 2, -16, -2.3 + i * 3.5, 10.8, 8, M.heat, { collide: false });
  B(-4, 10, -16, 20, 10.8, 8, M.heat, { collide: false });
  world.addCollider([O.x - 4, 0, O.z - 16], [O.x + 20, 10.8, O.z + 8]);
  B(-2, 0, 8, 4, 2.7, 14, M.chip);
  B(4, 0, 8, 10, 5.4, 14, M.chip);
  B(10, 0, 8, 16, 8.1, 14, M.chip);
  const hubTop = 12.2;
  world.addCyl(O.x + 8, 10.8, O.z - 4, 2.6, 1.4, M.chip);

  // Capacitor forest
  for (const [x, z, h] of [[26, 10, 8], [32, 10, 9], [38, 10, 7], [26, 18, 9], [38, 18, 8], [29, 26, 7], [35, 26, 9], [44, 14, 8]]) {
    world.addCyl(O.x + x, 0, O.z + z, 2.4, h, M.cap);
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.3, 24), M.heat);
    top.rotation.x = -Math.PI / 2;
    top.position.set(O.x + x, h + 0.02, O.z + z);
    S.add(top);
  }

  // Power-switch button and the hanging cable above it
  const btnMat = new THREE.MeshStandardMaterial({ color: 0x3a0d16, emissive: 0xff2244, emissiveIntensity: 0.6 });
  const btn = world.addCyl(O.x + 20, 0, O.z + 36, 3, 1, btnMat, { collide: false });
  const btnLabel = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshBasicMaterial({ map: Tex.label('PWR', { bg: '#3a0d16', fg: '#ffd0d8' }), transparent: true }));
  btnLabel.rotation.x = -Math.PI / 2;
  btnLabel.position.set(O.x + 20, 1.03, O.z + 36);
  S.add(btnLabel);
  const button = { pos: P(20, 1, 36), mat: btnMat, collider: world.addCollider([O.x + 17, 0, O.z + 33], [O.x + 23, 1, O.z + 39], 'pad') };
  const cableMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 43.5, 10), world.M.cable);
  cableMesh.position.set(O.x + 20, 2.5 + 43.5 / 2, O.z + 34.2);
  S.add(cableMesh);
  const cable = { x: O.x + 20, z: O.z + 34.2, bottom: 2.5, top: 26, side: { x: 0, z: 1 }, mount: null };

  // Trace lines from each break to the CPU (red while broken)
  const traceMat = () => new THREE.MeshStandardMaterial({ color: 0x400010, emissive: 0xff2a4a, emissiveIntensity: 1.2 });
  const trace = (pts, mat) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, len), mat);
      m.position.set(O.x + (ax + bx) / 2, 0.06, O.z + (az + bz) / 2);
      m.rotation.y = Math.atan2(bx - ax, bz - az);
      S.add(m);
    }
  };
  // Repair sites: 1 on top of a tall chip (reach it with a grown + Locked bead),
  // 2 behind a wall of swollen capacitors, 3 on the CPU fan's hub.
  B(-18, 0, 26, -10, 9, 34, M.chip);
  const breaks = [
    { id: 1, pos: P(-14, 9, 30), path: [[-14, 25], [-14, 12], [-4, 12]] },
    { id: 2, pos: P(36, 0, -24), path: [[36, -24], [36, -20], [20, -20]] },
    { id: 3, pos: P(8, 12.2, -4), path: [[20, -4], [20, 2], [16, 2]] },
  ];
  for (const b of breaks) {
    b.mat = traceMat();
    trace(b.path, b.mat);
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.7 }));
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(b.pos.x, b.pos.y + 0.05, b.pos.z);
    S.add(scorch);
    b.led = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff2a4a, emissive: 0xff2a4a, emissiveIntensity: 2 }));
    b.led.position.set(b.pos.x + 1.6, b.pos.y + 0.6, b.pos.z);
    S.add(b.led);
    b.fixed = false;
  }
  const otherTraces = [[[-44, 40], [-30, 40], [-30, 30]], [[40, 40], [40, 30], [20, 30]], [[44, -44], [44, -38]], [[-44, -10], [-40, -10]]];
  const calmMat = new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: 0x00e5ff, emissiveIntensity: 0.25 });
  otherTraces.forEach((p) => trace(p, calmMat));

  // Connectors (gold jumpers) and tape
  const connector = (x, y, z) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 2.6), new THREE.MeshStandardMaterial({ color: 0x111317 }));
    const pinA = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), M.pin); pinA.position.set(-0.4, -0.7, 0);
    const pinB = pinA.clone(); pinB.position.x = 0.4;
    const gold = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.6), M.pin); gold.position.y = 0.5;
    g.add(body, pinA, pinB, gold);
    g.position.set(O.x + x, y + 0.9, O.z + z);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    S.add(g);
    return g;
  };
  const connectors = [connector(-19, 3, 19), connector(32, 0, 14), connector(8, hubTop, -4)];
  const tape = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.5, 10, 20), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.4 }));
  tape.rotation.x = Math.PI / 2;
  tape.position.set(O.x - 34, 0.5, O.z + 31);
  S.add(tape);

  // Lights
  [[-30, 30, 0x00e5ff], [25, 25, 0x9b5cff], [10, -20, 0x00e5ff], [-30, -25, 0x5fd38a]].forEach(([x, z, c]) => {
    const l = new THREE.PointLight(c, 0.9, 80, 1.6);
    l.position.set(O.x + x, 30, O.z + z);
    S.add(l);
  });

  return {
    O, start: P(-44, 0, 40), breaks, connectors, tapeMesh: tape, button, cable, cableMesh, hubTop,
    fanCenter: P(8, 0, -4), calmMat,
    cells: [P(0, 0.8, -30), P(-10, 0.8, 0)],
    fragments: [[O.x - 44, 1.6, O.z - 44], [O.x + 44, 1.6, O.z + 44], [O.x + 30, 8.8, O.z - 33], [O.x - 29, 1.6, O.z - 40], [O.x, 1.6, O.z + 44]],
  };
}
