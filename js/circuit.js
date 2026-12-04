// Checkpoint 3: the inside of Peter's PC, built far from the office (origin O) in the same scene.
// A motherboard "landscape": RAM-stick canyons, chip steps, capacitor forest, a heatsink with a spinning fan.
// One side of the metal case, facing the middle: panels, a fan or an air vent, and cable looms.
function caseWall(i) {
  const m = new Model(), z = -52; // nothing low sticks out past 50, where the camera stops
  for (let k = 0; k < 4; k++) m.box(25.4, 45, 1.6, k % 2 ? PAL.slate : 0x4d565e, { at: [-37.5 + k * 25, 0.4, z - 0.4], r: 0.4 });
  m.box(100, 2.6, 2.4, PAL.steel, { at: [0, 0, z + 0.6], mat: 'metal' }).box(100, 1.6, 2, PAL.steel, { at: [0, 41, z + 0.6], mat: 'metal' });
  for (let k = 0; k < 9; k++) for (const y of [5, 38]) m.cyl(0.6, 0.6, 0.4, PAL.brass, { at: [-48 + k * 12, y, z + 0.3], rot: [Math.PI / 2, 0, 0], mat: 'metal' });
  if (i % 2) for (const x of [-24, 24]) { // case fans, like the two behind the tower's glass
    m.ring(12, 1, PAL.charcoal, { at: [x, 24, z + 1.4], seg: 48 }).ring(10.8, 0.28, 0x3fd9d2, { at: [x, 24, z + 2], seg: 48, mat: 'glow' }).cyl(3.2, 3.4, 1.4, PAL.cream, { at: [x, 24, z + 0.6], rot: [Math.PI / 2, 0, 0], seg: 32 });
    for (let k = 0; k < 7; k++) m.box(3.4, 7.4, 0.5, PAL.ink, { c: true, at: [x - Math.sin(k * 0.8976) * 6.8, 24 + Math.cos(k * 0.8976) * 6.8, z + 1], rot: [0, 0, k * 0.8976] });
  } else for (let k = 0; k < 8; k++) m.box(64, 1.3, 0.8, PAL.ink, { at: [0, 14 + k * 2.8, z + 0.5], rot: [0.4, 0, 0], r: 0.4 });
  [PAL.coral, PAL.mustard, PAL.teal, PAL.cream].forEach((c, k) => m.tube([[-49, 35 - k * 1.5, z + 2.4], [-20, 30 - k * 1.4 - i, z + 3], [12, 34 - k * 1.5, z + 2.6], [49, 31 - k * 1.5 + i, z + 2.6]], 0.62, c, { n: 40 }));
  return m;
}

function buildCircuit(world, O) {
  const S = world.scene;
  const M = {
    board: new THREE.MeshStandardMaterial({ map: Tex.board(), roughness: 0.6 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xc9a448, roughness: 0.3, metalness: 0.9 }),
  };
  const N = new Model(); // everything that never moves, in board coordinates
  // Solid block: collision and camera only, the models are drawn over it.
  const B = (x0, y0, z0, x1, y1, z1) => world.ghost(() => world.addBox([O.x + x0, y0, O.z + z0], [O.x + x1, y1, O.z + z1], world.M.dark));
  // A chip filling the same block
  const chip = (x0, z0, x1, z1, h, text) => {
    B(x0, 0, z0, x1, h, z1);
    N.put(Props.microchip(x1 - x0, h, z1 - z0, text), [(x0 + x1) / 2, 0, (z0 + z1) / 2]).shade((x1 - x0) * 1.5, (z1 - z0) * 1.5, [(x0 + x1) / 2, 0.04, (z0 + z1) / 2]);
  };
  const P = (x, y, z) => new V3(O.x + x, y, O.z + z);

  // Board, walls, ceiling
  const board = new THREE.Mesh(new THREE.PlaneGeometry(104, 104), M.board);
  board.rotation.x = -Math.PI / 2;
  board.position.set(O.x, 0.02, O.z);
  board.receiveShadow = true;
  S.add(board);
  world.camBlockers.push(board);
  B(-52, 0, -52, -50, 46, 52); B(50, 0, -52, 52, 46, 52);
  B(-52, 0, -52, 52, 46, -50); B(-52, 0, 50, 52, 46, 52);
  B(-52, 46, -52, 52, 48, 52);
  N.box(104, 2, 104, PAL.charcoal, { at: [0, 46, 0] });
  for (let i = 0; i < 4; i++) N.put(caseWall(i), [0, 0, 0], i * Math.PI / 2);
  // Entry port glow on the west wall
  const port = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 }));
  port.rotation.y = Math.PI / 2;
  port.position.set(O.x - 49.9, 3, O.z + 40);
  S.add(port);
  for (const y of [0, 5.4]) N.box(1.6, 0.8, 10, PAL.steel, { at: [-50.6, y, 40], mat: 'metal' });
  for (const z of [35.4, 44.6]) N.box(1.6, 6, 0.8, PAL.steel, { at: [-50.6, 0, z], mat: 'metal' });

  // RAM sticks (canyon walls)
  [-38, -32, -26, -20].forEach((x, i) => {
    B(x - 1.6, 0, -43, x + 1.6, 2, -5);
    B(x - 0.6, 2, -42, x + 0.6, 13, -6);
    N.put(Props.ram(i % 2 ? PAL.coral : PAL.mustard), [x, 0, -24]).shade(5.4, 42, [x, 0.04, -24]);
  });

  // Big chip (connector 1 sits on top)
  chip(-24, 14, -14, 24, 3, 'PHASE\nCTRL');

  // VRM chip steps up to break 2
  chip(22, -36, 27, -28, 2.5, 'V1');
  chip(27, -36, 32, -28, 5, 'V2');
  chip(32, -36, 40, -28, 7.5, 'VRM');

  // Heatsink + steps; fan on top
  B(-4, 0, -16, 20, 10.8, 8);
  N.put(Props.heatsink(), [8, 0, -4]).shade(34, 34, [8, 0.04, -4]);
  chip(-2, 8, 4, 14, 2.7, 'A');
  chip(4, 8, 10, 14, 5.4, 'B');
  chip(10, 8, 16, 14, 8.1, 'C');
  const hubTop = 12.2;
  world.ghost(() => world.addCyl(O.x + 8, 10.8, O.z - 4, 2.6, 1.4, world.M.dark));
  N.cyl(2.5, 2.6, 1.4, PAL.charcoal, { at: [8, 10.8, -4], seg: 32 }).ring(2.2, 0.12, PAL.mustard, { at: [8, 12.2, -4], rot: [Math.PI / 2, 0, 0] });

  // Capacitor forest
  for (const [x, z, h] of [[26, 10, 8], [32, 10, 9], [38, 10, 7], [26, 18, 9], [38, 18, 8], [29, 26, 7], [35, 26, 9], [44, 14, 8]]) {
    world.ghost(() => world.addCyl(O.x + x, 0, O.z + z, 2.4, h, world.M.dark));
    N.put(Props.capacitor(2.4, h), [x, 0, z], x + z).shade(7.4, 7.4, [x, 0.04, z]);
  }

  // small parts, too low to trip over
  const r = seeded(29), keepClear = [[-44, 40], [-36, 30], [46, -46], [-21, 30], [20, 36], [36, -24], [40, 42], [28, -12], [36, -12], [44, -12]];
  for (let i = 0; i < 130; i++) {
    const x = -48 + r() * 96, z = -48 + r() * 96, turn = r() < 0.5 ? 0 : Math.PI / 2;
    if (keepClear.some(([a, b]) => Math.hypot(x - a, z - b) < 5.5)) continue;
    N.put(new Model().box(1.5, 0.28, 0.8, [PAL.ink, PAL.sand, PAL.charcoal][i % 3], { r: 0.06 }).box(0.3, 0.3, 0.84, PAL.steel, { at: [-0.65, 0, 0], r: 0.06 }).box(0.3, 0.3, 0.84, PAL.steel, { at: [0.65, 0, 0], r: 0.06 }), [x, 0.02, z], turn);
  }

  // Power-switch button and the hanging cable above it
  const btnMat = new THREE.MeshStandardMaterial({ color: 0x3a0d16, emissive: 0xff2244, emissiveIntensity: 0.6 });
  world.place(Props.powerSwitch(btnMat), [O.x + 20, 0, O.z + 36]);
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
  chip(-18, 26, -10, 34, 9, 'QCP\nCORE');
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

  world.place(N, [O.x, 0, O.z], 0, { cast: false });

  // Lights
  [[-30, 30, 0x00e5ff], [25, 25, 0x9b5cff], [10, -20, 0x00e5ff], [-30, -25, 0x5fd38a]].forEach(([x, z, c]) => {
    const l = new THREE.PointLight(c, 1.3, 90, 1.4);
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
