// Enemies from the GDD: the floor cleaner (Sweepy), the office cat, and the flying security robot.
// All three are "friendly turned hostile": calm cyan/green lights that turn red when they lock on.

// ---------- Sweepy: robot vacuum (Checkpoints 1, 4) ----------
class Sweepy {
  constructor(scene, world, opts = {}) {
    this.R = 17;
    this.pos = (opts.start || new V3(70, 0, 120)).clone();
    this.heading = Math.random() * Math.PI * 2;
    this.mode = 'wander'; this.modeT = 2; this.turnT = 2; this.detect = 0;
    this.lanes = opts.lanes || null; this.wp = 0; this.heard = 0;
    this.bounds = opts.bounds || { minX: -125 + 18, maxX: 125 - 18, minZ: 61, maxZ: 195 - 18 };
    this.obstacles = [
      { x: world.chair.x, z: world.chair.z, r: 28 },
      { x: -110, z: 105, r: 16 },
      { x: 108, z: 176, r: 24 },
      ...(opts.lanes ? [] : world.paperBalls.map(([x, z]) => ({ x, z, r: 3.5 }))),
    ];

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x30353f, roughness: 0.35, metalness: 0.4 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x4a5160, roughness: 0.3, metalness: 0.3 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 6.5, 48), bodyMat);
    body.position.y = 3.8;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.5, 0.6, 48), topMat);
    top.position.y = 7.3;
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(17.3, 17.3, 2.4, 48, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x15181d, side: THREE.DoubleSide }));
    bumper.position.y = 3;
    this.ledMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.4, 8, 48), this.ledMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 7.65;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 2, 24), bodyMat);
    turret.position.set(0, 8.6, -6);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 0.4), this.ledMat);
    eye.position.set(0, 5, 17.1);
    this.brushes = [];
    for (const side of [-1, 1]) {
      const b = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const bristle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0x8892a6 }));
        bristle.position.z = 3;
        const holder = new THREE.Group();
        holder.rotation.y = (i / 3) * Math.PI * 2;
        holder.add(bristle);
        b.add(holder);
      }
      b.position.set(side * 11, 0.4, 11);
      this.brushes.push(b);
      g.add(b);
    }
    [body, top, turret].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    g.add(body, top, bumper, ring, turret, eye);
    this.group = g;
    g.position.copy(this.pos);
    g.rotation.y = this.heading;
    scene.add(g);
    world.camBlockers.push(body);
    this.ring = ring; this.eye = eye; this.bump = 0;
    Models.get('sweeper', (g) => this.useModel(g.scene));
    if (this.lanes) {
      // clean stripes on the dusty carpet show where Sweepy drives
      const mat = new THREE.MeshBasicMaterial({ color: opts.laneColor ?? 0x55627a, transparent: true, opacity: opts.laneColor ? 0.12 : 0.35, depthWrite: false });
      for (let i = 0; i < this.lanes.length; i++) {
        const a = this.lanes[i], b = this.lanes[(i + 1) % this.lanes.length];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(30, len + 30), mat);
        m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
        m.position.set((a.x + b.x) / 2, 0.04, (a.z + b.z) / 2);
        scene.add(m);
      }
      this.pos.set(this.lanes[0].x, 0, this.lanes[0].z);
      this.wp = 1;
    }
  }

  // The robot vacuum model: same size as the code-built Sweepy (34 across), front towards +z.
  useModel(m) {
    const old = this.group.children.slice();
    const wrap = this.wrap = new THREE.Group();
    m.scale.setScalar(34 / 0.322);
    wrap.add(m);
    this.group.add(wrap);
    const part = (n) => m.getObjectByName(n);
    const spin = (n) => (part(n) ? Models.pivot(m, part(n)) : null);
    this.parts = {
      side: [spin('Brush1_6'), spin('Brush2_7')],
      roller: spin('Brush3_8'),
      lidar: spin('Lidar1_10'),
      caster: spin('Wheel1_11'),
      tyres: spin('Object_30'),
    };
    // the old shapes go, except the invisible body (it still blocks the camera) and the warning lights
    old.forEach((o) => { if (o !== this.ring) o.visible = false; });
    this.ring.geometry.dispose();
    this.ring.geometry = new THREE.TorusGeometry(16.1, 0.35, 8, 64); // a light band round the side
    this.ring.position.y = 6.6;
    const dot = part('Object_24'); // the lidar's tiny red light
    if (dot) { dot.material = this.ledMat; dot.scale.setScalar(2.5); }
  }

  // Wheels roll with the distance driven, brushes always sweep, the lidar spins faster when it hunts.
  animateModel(dt, moved) {
    const p = this.parts, hunt = this.mode === 'chase';
    p.side.forEach((b, i) => { if (b) b.rotation.y += dt * (i ? -16 : 16) * (hunt ? 1.6 : 1); });
    if (p.roller) p.roller.rotation.x += dt * 22;
    if (p.lidar) p.lidar.rotation.y += dt * (hunt ? 14 : 5);
    if (p.tyres) p.tyres.rotation.x += moved / 3.85;
    if (p.caster) p.caster.rotation.x += moved / 1.6;
    // bump: rock back and reverse a little, then carry on
    this.bump = Math.max(0, this.bump - dt);
    const b = this.bump / 0.45, t = performance.now() * 0.001;
    this.wrap.position.z = -Math.sin(b * Math.PI) * 2.2;
    this.wrap.rotation.x = -Math.sin(b * Math.PI) * 0.06 + Math.sin(t * 23) * 0.004; // and a faint motor hum
    this.wrap.rotation.z = Math.sin(t * 17) * 0.004;
  }

  // Grip noise nearby: Sweepy's glitching sensor reads it as dirt and hunts.
  hear(pos, r, level) {
    if (Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z) < r + 22 && pos.y < 8 && this.mode !== 'chase') {
      this.mode = 'chase'; this.modeT = 4.5;
      Sound.alarm();
      if (level.onSweepyAlert) level.onSweepyAlert();
    }
  }

  blocked(x, z) {
    const b = this.bounds;
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
    for (const o of this.obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + this.R) return true;
    return false;
  }

  nearestLane() {
    let best = 0, bd = Infinity;
    this.lanes.forEach((p, i) => { const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  update(dt, player, level) {
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const onFloor = player.pos.y < 2.5 && player.state !== 'frozen';
    this.modeT -= dt;
    let spd = 10;

    if (this.mode === 'wander' && this.lanes) {
      const t = this.lanes[this.wp];
      const tx = t.x - this.pos.x, tz = t.z - this.pos.z;
      if (Math.hypot(tx, tz) < 3) this.wp = (this.wp + 1) % this.lanes.length;
      this.heading = lerpAngle(this.heading, Math.atan2(tx, tz), 1 - Math.exp(-4 * dt));
      if (onFloor && d < 30 && this.modeT <= 0 && level.invuln <= 0 && Math.abs(lerpAngle(0, Math.atan2(dx, dz) - this.heading, 1)) < 0.5) {
        this.mode = 'chase'; this.modeT = 3.5; Sound.alarm(); if (level.onSweepyAlert) level.onSweepyAlert();
      }
    } else if (this.mode === 'wander') {
      this.turnT -= dt;
      if (this.turnT < 0) { this.heading += (Math.random() - 0.5) * 1.8; this.turnT = 1.5 + Math.random() * 2.5; }
      if (onFloor && d < 55 && this.modeT <= 0 && level.invuln <= 0) {
        this.mode = 'chase'; this.modeT = 3.5;
        Sound.alarm();
        if (level.onSweepyAlert) level.onSweepyAlert();
      }
    } else {
      this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-3 * dt));
      spd = 12.5;
      if (this.modeT <= 0 || !onFloor) { this.mode = 'wander'; this.modeT = 4; if (this.lanes) this.wp = this.nearestLane(); }
    }

    const nx = this.pos.x + Math.sin(this.heading) * spd * dt;
    const nz = this.pos.z + Math.cos(this.heading) * spd * dt;
    const before = this.pos.clone();
    if (this.blocked(nx, nz)) {
      if (this.bump <= 0 && this.mode === 'wander') this.bump = 0.45;
      if (this.mode === 'wander' && this.lanes) {
        this.wp = (this.wp + 1) % this.lanes.length;
      } else if (this.mode === 'wander') {
        const b = this.bounds;
        this.heading = Math.atan2((b.minX + b.maxX) / 2 - this.pos.x, (b.minZ + b.maxZ) / 2 - this.pos.z) + (Math.random() - 0.5) * 1.6;
      } else {
        const b = this.bounds;
        if (!this.blocked(nx, this.pos.z)) this.pos.x = nx;
        else if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;
        this.pos.x = clamp(this.pos.x, b.minX, b.maxX);
        this.pos.z = clamp(this.pos.z, b.minZ, b.maxZ);
      }
    } else {
      this.pos.x = nx; this.pos.z = nz;
    }

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    this.brushes.forEach((b, i) => { b.rotation.y += dt * (i ? -14 : 14); });
    if (this.parts) this.animateModel(dt, this.pos.distanceTo(before));
    const hostile = this.mode === 'chase';
    this.ledMat.color.set(hostile ? 0xff2a4a : 0x00e5ff);
    this.ledMat.emissive.set(hostile ? 0xff2a4a : 0x00e5ff);
    this.ledMat.emissiveIntensity = hostile ? 1.5 + Math.abs(Math.sin(performance.now() * 0.015)) * 2 : 1.4;

    Sound.setVacuum(clamp(1 - d / 160, 0, 1) * (player.pos.y < 40 ? 0.4 : 0.12));

    if (onFloor && level.invuln <= 0 && d < this.R + player.r) level.respawn('sweepy');
  }
}

// ---------- Office cat (Checkpoint 2): patrols, sees with a vision cone, pounces ----------
class Cat {
  constructor(scene, world, opts) {
    this.world = world;
    this.path = opts.path;
    this.y = opts.y ?? DESK_Y;
    this.speed = opts.speed || 8;
    this.range = opts.range || 46;
    this.fov = opts.fov || 0.6;
    this.pos = this.path[0].clone();
    this.wp = 1; this.state = 'patrol'; this.pause = 0; this.detect = 0;
    this.heading = Math.atan2(this.path[1].x - this.pos.x, this.path[1].z - this.pos.z);
    this.active = true; this.walkT = 0; this.ray = new THREE.Raycaster(); this.lookT = 0;

    const g = new THREE.Group(), C = Props.cat, part = (m) => m.build({ cast: false });
    const head = this.head = part(C.head());
    head.position.set(0, 25, 17);
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x7dff7a, emissive: 0x7dff7a, emissiveIntensity: 0.9, roughness: 0.2 });
    const pupil = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const x of [-2.9, 2.9]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), this.eyeMat), slit = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), pupil);
      eye.position.set(x, 1, 5.1); slit.position.set(x * 1.03, 1, 6.45); slit.scale.set(0.8, 1.45, 0.6);
      head.add(eye, slit);
    }
    this.legs = [];
    for (const [x, z] of [[-4, 10], [4, 10], [-4, -10], [4, -10]]) {
      const pivot = part(C.leg(z > 0));
      pivot.position.set(x, 13, z);
      this.legs.push(pivot);
      g.add(pivot);
    }
    this.tail = [];
    let parent = g;
    for (let i = 0; i < 6; i++) {
      const seg = part(C.tail(i));
      seg.position.set(0, i === 0 ? 18 : 0, i === 0 ? -19 : -3.2);
      parent.add(seg);
      parent = seg;
      this.tail.push(seg);
    }
    g.add(part(C.body().shade(22, 46, [0, 0.1, 0])), head);
    this.group = g;
    scene.add(g);
    Models.get('cat', (gl) => this.useModel(gl));
  }

  // The cat model and its walk cycle; head turns, tail swish and glowing eyes are added on top in code.
  useModel(gl) {
    const m = gl.scene, k = 0.65;
    m.scale.setScalar(k);
    m.position.z = -18.3 * k; // the model's middle on the cat's position, head towards +z
    const clip = gl.animations[0];
    if (!clip) return;
    // walk in place: drop any track that slides the whole cat forward
    clip.tracks = clip.tracks.filter((t) => !/^(walk|fst)\.position/.test(t.name));
    this.group.children.forEach((o) => { o.visible = false; });
    this.group.add(m);
    this.group.updateMatrixWorld(true);
    const mixer = new THREE.AnimationMixer(m), stand = mixer.clipAction(this.standClip(m, clip)), walk = mixer.clipAction(clip);
    walk.play();
    const bone = (n) => m.getObjectByName(n);
    stand.play(); stand.setEffectiveWeight(0);
    const eyes = m.getObjectByName('0002_pet_s_4cat_Black_1');
    if (eyes) {
      eyes.material = eyes.material.clone();
      eyes.material.emissiveMap = eyes.material.map;
      this.eyeMat = eyes.material; // the code below colours it: green when calm, red when she has seen you
    }
    this.model = { mixer, walk, stand, head: bone('cat_bip-Head'), neck: bone('cat_bip-Neck'), tail: ['cat_bip-Tail', 'cat_bip-Tail1', 'cat_bip-Tail2', 'cat_bip-Tail3'].map(bone).filter(Boolean), spine: bone('cat_bip-Spine1') };
  }

  // The standing pose: the model's own rest pose, with all four legs straight under her (any frame of the walk has
  // a leg reaching forward or a paw in the air). Must run before the mixer first moves the bones.
  standClip(m, clip) {
    const tracks = clip.tracks.map((tr) => {
      const [node, prop] = tr.name.split('.'), o = m.getObjectByName(node);
      return new tr.constructor(tr.name, [0], o ? o[prop].toArray() : Array.from(tr.values.slice(0, tr.getValueSize())));
    });
    return new THREE.AnimationClip('stand', 1, tracks);
  }

  // speed: how fast she is moving (0 = standing)
  animateModel(dt, speed) {
    const M = this.model, now = performance.now() * 0.001, up = new V3(0, 1, 0);
    // walk cycle at the speed she really moves (her paws travel STRIDE units a second at normal speed, so they never slide).
    // When she stops, she blends into the standing pose with all four paws down.
    const STRIDE = 37;
    if (speed > 0.5) M.walk.timeScale = M.walk.timeScale + (Math.max(0.15, speed / STRIDE) - M.walk.timeScale) * Math.min(1, dt * 6);
    M.walkW = clamp((M.walkW ?? 1) + (speed > 0.5 ? dt : -dt) * 4, 0, 1);
    M.walk.setEffectiveWeight(M.walkW);
    M.stand.setEffectiveWeight(1 - M.walkW);
    // Undo last frame's extra turns (breathing, tail, head) first: while she stands still the pose doesn't change,
    // so the mixer doesn't rewrite these bones, and the turns would pile up frame after frame.
    if (M.saved) M.saved.forEach(([b, q]) => b.quaternion.copy(q));
    M.mixer.update(dt);
    M.saved = [M.head, M.neck, M.spine, ...M.tail].filter(Boolean).map((b) => [b, b.quaternion.clone()]);
    this.headYaw = (this.headYaw || 0) + (this.head.rotation.y - (this.headYaw || 0)) * Math.min(1, dt * 3); // the head eases after, never snaps
    Models.turnBone(M.head, up, clamp(this.headYaw / 0.55, -1, 1) * THREE.MathUtils.degToRad(1)); // looking around: a 1 degree tilt at most
    const fast = this.state === 'trapped' ? 10 : this.state === 'alert' || this.state === 'investigate' ? 7 : 2.2;
    M.tail.forEach((b, i) => Models.turnBone(b, up, Math.sin(now * fast + i * 0.7) * (0.18 + i * 0.05)));
    if (!speed) Models.turnBone(M.spine, new V3(1, 0, 0).applyAxisAngle(up, this.heading), Math.sin(now * 2.4) * 0.015); // breathing
    if (this.state === 'trapped') Models.turnBone(M.spine, new V3(1, 0, 0).applyAxisAngle(up, this.heading), Math.sin(now * 43) * 0.012); // trembling
    if (this.state === 'pounce') Models.turnBone(M.spine, new V3(1, 0, 0).applyAxisAngle(up, this.heading), -0.25 * Math.sin(Math.min(1, this.pt) * Math.PI)); // stretch out mid-leap
  }

  sneakNear(P) { return this.active && !this.tame && Math.abs(P.pos.y - this.y) < 20 && Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z) < 70; }

  canSee(player) {
    const eye = new V3(this.pos.x + Math.sin(this.heading) * 20, this.y + 26, this.pos.z + Math.cos(this.heading) * 20);
    const target = new V3(player.pos.x, player.pos.y + 1.2, player.pos.z);
    const to = target.clone().sub(eye);
    const dist = to.length();
    if (dist > this.range) return false;
    const ang = Math.abs(lerpAngle(0, Math.atan2(to.x, to.z) - this.heading, 1));
    if (ang > this.fov) return false;
    this.ray.set(eye, to.normalize());
    this.ray.far = dist;
    const hits = this.ray.intersectObjects(this.world.camBlockers, false);
    return !(hits.length && hits[0].distance < dist - 0.6);
  }

  flee(to) { this.state = 'flee'; this.fleeTo = to.clone(); this.detect = 0; }

  // Expansions thump, snaps pop: Qubit goes to investigate the sound.
  hear(pos, r) {
    if (!this.active || this.state === 'pounce' || this.state === 'flee' || this.state === 'trapped') return;
    if (Math.abs(pos.y - this.y) > 25) return;
    if (Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z) > r * 1.6 + 10) return;
    this.state = 'investigate'; this.invPos = pos.clone(); this.invT = 0;
    if (this.onInvestigate) this.onInvestigate(pos);
    if (r >= 40) Sound.meow();
  }

  update(dt, player, level) {
    if (!this.active) { this.detect = 0; return; }
    const playerHere = player.state !== 'frozen' && level.invuln <= 0 && Math.abs(player.pos.y - this.y) < 20;
    let moving = false;

    if (this.state === 'flee') {
      const dx = this.fleeTo.x - this.pos.x, dz = this.fleeTo.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
      this.pos.x += (dx / (d || 1)) * 22 * dt; this.pos.z += (dz / (d || 1)) * 22 * dt;
      this.pos.y = this.y + Math.max(0, Math.sin(clamp(1 - d / 40, 0, 1) * Math.PI)) * 10;
      moving = true;
      if (d < 2) { this.active = false; this.group.visible = false; }
    } else {
      const seen = !this.tame && playerHere && !['trapped', 'friendly'].includes(this.state) && this.canSee(player);
      const near = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      if (seen) this.detect = Math.min(1, this.detect + dt * (near < 22 ? 2.4 : 1.25));
      else this.detect = Math.max(0, this.detect - dt * 0.45);

      if (this.state === 'patrol') {
        if (this.detect > 0.3) { this.state = 'alert'; Sound.meow(); }
        else if (this.pause > 0) {
          this.pause -= dt; this.lookT += dt;
          this.head.rotation.y = Math.sin(this.lookT * 0.7) * 0.55;
        } else {
          const t = this.path[this.wp];
          const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
          this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-2.5 * dt));
          if (d < 1) { this.wp = (this.wp + 1) % this.path.length; this.pause = 1.6; this.lookT = 0; }
          else { const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; moving = true; }
          this.head.rotation.y *= Math.exp(-2 * dt);
        }
      } else if (this.state === 'investigate') {
        const dx = this.invPos.x - this.pos.x, dz = this.invPos.z - this.pos.z, d = Math.hypot(dx, dz);
        this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-3 * dt));
        if (d > 14) { const st = Math.min(d - 14, 16 * dt); this.pos.x += dx / d * st; this.pos.z += dz / d * st; moving = true; }
        else { this.invT += dt; this.head.rotation.y = Math.sin(this.invT * 1.6) * 0.35; if (this.invT > 2.8) { this.state = 'patrol'; this.pause = 0.5; } }
        if (this.detect > 0.5) this.state = 'alert';
      } else if (this.state === 'trapped') {
        this.head.rotation.y = Math.sin(performance.now() * 0.0022) * 0.5;
        this.detect = 0;
      } else if (this.state === 'friendly') {
        this.detect = 0;
      } else if (this.state === 'alert') {
        this.heading = lerpAngle(this.heading, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z), 1 - Math.exp(-3 * dt));
        this.head.rotation.y *= Math.exp(-3 * dt);
        if (this.detect >= 1) {
          this.state = 'pounce'; this.pt = 0; this.from = this.pos.clone();
          this.to = new V3(player.pos.x - Math.sin(this.heading) * 12, this.y, player.pos.z - Math.cos(this.heading) * 12);
          Sound.hiss();
        } else if (this.detect < 0.05) this.state = 'patrol';
      } else if (this.state === 'pounce') {
        this.pt += dt / 0.45;
        const k = Math.min(1, this.pt);
        this.pos.lerpVectors(this.from, this.to, k);
        this.pos.y = this.y + Math.sin(k * Math.PI) * 12;
        if (this.pt >= 1) {
          this.pos.y = this.y;
          this.state = 'patrol'; this.detect = 0; this.pause = 2;
          level.respawn('cat');
        }
      }
      // Touching the cat = caught
      if (!this.tame && !['pounce', 'trapped', 'friendly'].includes(this.state) && playerHere && near < 13) { this.detect = 1; this.state = 'alert'; }
    }

    const mv = this.lastPos ? Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z) / Math.max(dt, 1e-4) : 0;
    this.lastPos = (this.lastPos || new V3()).copy(this.pos);
    if (this.model) this.animateModel(dt, moving ? mv : 0);
    this.walkT += dt * (moving ? 9 : 0);
    this.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(this.walkT + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 : 0; });
    const t = performance.now() * 0.002;
    this.tail.forEach((s, i) => { s.rotation.x = i === 0 ? -0.9 : 0.25; s.rotation.y = Math.sin(t * (this.state === 'alert' ? 6 : 2) + i * 0.6) * 0.3; });
    const hostile = this.detect;
    this.eyeMat.color.setRGB(lerp(0.49, 1, hostile), lerp(1, 0.16, hostile), lerp(0.48, 0.29, hostile));
    this.eyeMat.emissive.copy(this.eyeMat.color);
    if (this.model) { this.eyeMat.color.set(0xffffff); this.eyeMat.emissiveIntensity = 0.35 + hostile * 1.6; }
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
  }
}

// ---------- Flying security robot (Checkpoint 4): spotlight that detects MOVEMENT ----------
class Drone {
  constructor(scene, opts) {
    this.path = opts.path; this.y = opts.y || 55; this.speed = opts.speed || 10; this.r = opts.r || 14;
    this.pos = this.path[0].clone(); this.pos.y = this.y;
    this.wp = 1; this.detect = 0; this.beepT = 0;
    const g = Props.drone().build({ cast: false });
    this.oldParts = g.children.slice();
    this.yaw = 0; this.tilt = 0; this.scanT = Math.random() * 6;
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2 });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 14), this.eyeMat);
    eye.position.y = -3.1; eye.scale.y = 0.6;
    g.add(eye);
    this.rotors = [];
    const blade = new THREE.MeshStandardMaterial({ color: 0xc7cdd2, roughness: 0.4, transparent: true, opacity: 0.6 });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, rotor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.7), blade);
      rotor.position.set(Math.sin(a) * 8.5, 1.3, Math.cos(a) * 8.5);
      g.add(rotor);
      this.rotors.push(rotor);
    }
    this.coneMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(this.r, this.y - 3, 32, 1, true), this.coneMat);
    cone.position.y = -(this.y - 3) / 2 - 3;
    g.add(cone);
    this.spotMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.22, depthWrite: false });
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(this.r, 40), this.spotMat);
    this.spot.rotation.x = -Math.PI / 2;
    scene.add(this.spot);
    this.group = g; this.eye = eye;
    scene.add(g);
    Models.get('drone', (gl) => this.useModel(gl.scene));
  }

  // The drone model, scaled to the code-built one and turned so its camera faces forward (+z).
  useModel(m) {
    const wrap = this.wrap = new THREE.Group();
    m.scale.setScalar(1.15);
    m.rotation.y = -Math.PI / 2;
    wrap.add(m);
    this.group.add(wrap);
    this.group.updateMatrixWorld(true);
    [...this.oldParts, ...this.rotors].forEach((o) => { o.visible = false; });
    this.rotors = [1, 2, 3, 4].map((i) => m.getObjectByName('Rotor' + i)).filter(Boolean).map((r) => {
      const hub = r.children.find((c) => /metal/.test(c.name)) || r;
      const p = Models.pivot(m, r, m.worldToLocal(new THREE.Box3().setFromObject(hub).getCenter(new V3())));
      // faint disc where the blades blur
      const disc = new THREE.Mesh(new THREE.CircleGeometry(4.7, 32), new THREE.MeshBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.8;
      p.add(disc);
      return p;
    });
    const cam = m.getObjectByName('Camera');
    if (cam) {
      this.cam = Models.pivot(m, cam);
      this.eye.geometry.dispose();
      this.eye.geometry = new THREE.SphereGeometry(0.62, 20, 14);
      this.eye.scale.set(0.45, 1, 1);
      this.eye.position.set(0.5, 0, 0);
      this.cam.add(this.eye); // the glowing lens turns with the camera
    }
    const red = m.getObjectByName('Drone_shd_red_0');
    if (red) { red.material = red.material.clone(); this.stripe = red.material; }
  }

  // Rotors spin, the body leans into its flight, the camera sweeps side to side and locks on when it sees you.
  animateModel(dt, player, speed) {
    const t = performance.now() * 0.001, alert = this.detect;
    this.rotors.forEach((r, i) => { r.rotation.y += dt * (i % 2 ? -46 : 46) * (1 + alert * 0.4); });
    this.tilt += ((speed > 1 ? 0.14 : 0) - this.tilt) * Math.min(1, dt * 3);
    this.wrap.rotation.x = this.tilt + Math.sin(t * 1.7) * 0.025;
    this.wrap.rotation.z = Math.sin(t * 1.3) * 0.035 + (alert > 0.6 ? Math.sin(t * 40) * 0.05 : 0); // shudders when it's about to catch you
    if (this.cam) {
      // turn the camera toward Liyan (0 = straight ahead), or sweep slowly while it patrols
      const toP = lerpAngle(0, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.yaw, 1);
      const want = alert > 0.05 ? clamp(toP, -1.4, 1.4) : Math.sin((this.scanT += dt) * 0.9) * 0.7;
      this.cam.rotation.y += (want - this.cam.rotation.y) * Math.min(1, dt * (alert > 0.05 ? 8 : 2));
    }
    if (this.stripe) {
      this.stripe.emissive.copy(this.eyeMat.color);
      this.stripe.emissiveIntensity = alert > 0.05 ? (Math.sin(t * 18) > 0 ? 0.9 : 0.15) : 0.12;
    }
  }

  sneakNear(P) { return P.pos.y < 6 && Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z) < this.r + 22; }

  update(dt, player, level) {
    this.lure = this.lure && this.lure.t > 0 ? this.lure : null;
    if (this.lure) this.lure.t -= dt;
    const t = this.lure ? this.lure.get() : this.path[this.wp];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 1 && !this.lure) this.wp = (this.wp + 1) % this.path.length;
    else { const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; }
    this.group.position.set(this.pos.x, this.y + Math.sin(performance.now() * 0.002) * 1.2, this.pos.z);
    if (d > 0.5) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-3 * dt)); // turn smoothly at corners
    this.group.rotation.y = this.yaw;
    if (this.wrap) this.animateModel(dt, player, d > 1 ? this.speed : 0);
    else this.rotors.forEach((r) => { r.rotation.y += dt * 40; });
    this.spot.position.set(this.pos.x, 0.08, this.pos.z);

    const inside = player.pos.y < 6 && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < this.r;
    const moving = Math.hypot(player.vel.x, player.vel.z) > 1.2 || player.state === 'climb';
    if (inside && moving && level.invuln <= 0 && player.state !== 'frozen') this.detect = Math.min(1, this.detect + dt * 2.2);
    else this.detect = Math.max(0, this.detect - dt * (inside ? 0.25 : 0.8));
    this.beepT -= dt;
    if (this.detect > 0.05 && this.beepT <= 0) { Sound.droneBeep(); this.beepT = 0.5 - this.detect * 0.35; }
    const c = this.detect > 0.05 ? (this.detect > 0.6 ? 0xff2a4a : 0xffc23d) : 0x00e5ff;
    this.eyeMat.color.set(c); this.eyeMat.emissive.set(c); this.coneMat.color.set(c); this.spotMat.color.set(c);
    if (this.detect >= 1) { this.detect = 0; Sound.alarm(); level.respawn('drone'); }
  }
}
