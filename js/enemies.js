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
    if (this.blocked(nx, nz)) {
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

    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0xc9853f, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x8a5526, roughness: 0.9 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf2e6d6, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), fur);
    body.scale.set(8, 8, 17); body.position.set(0, 16, 0);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), white);
    chest.scale.set(6, 6, 5); chest.position.set(0, 15, 12);
    const head = new THREE.Group(); head.position.set(0, 25, 17);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), fur);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), white); muzzle.position.set(0, -2.2, 5.6);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd46a7e })); nose.position.set(0, -0.8, 7.6);
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x7dff7a, emissive: 0x7dff7a, emissiveIntensity: 1.2 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), this.eyeMat); eyeL.position.set(-2.6, 1.2, 5.6);
    const eyeR = eyeL.clone(); eyeR.position.x = 2.6;
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3), pupilMat); pL.position.set(-2.6, 1.2, 6.85);
    const pR = pL.clone(); pR.position.x = 2.6;
    const earGeo = new THREE.ConeGeometry(2.4, 5, 4);
    const earL = new THREE.Mesh(earGeo, fur); earL.position.set(-3.8, 6, -0.5); earL.rotation.z = 0.3;
    const earR = new THREE.Mesh(earGeo, fur); earR.position.set(3.8, 6, -0.5); earR.rotation.z = -0.3;
    head.add(skull, muzzle, nose, eyeL, eyeR, pL, pR, earL, earR);
    this.head = head;
    this.legs = [];
    for (const [x, z] of [[-4, 10], [4, 10], [-4, -10], [4, -10]]) {
      const pivot = new THREE.Group(); pivot.position.set(x, 13, z);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.4, 13, 10), z > 0 ? white : fur);
      leg.position.y = -6.5;
      pivot.add(leg);
      this.legs.push(pivot);
      g.add(pivot);
    }
    this.tail = [];
    let parent = g, prevZ = -16;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 18 : 0, i === 0 ? prevZ : -3.2);
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.5 - i * 0.12, 10, 8), i % 2 ? dark : fur);
      m.scale.set(1, 1, 1.6);
      seg.add(m);
      parent.add(seg);
      parent = seg;
      this.tail.push(seg);
    }
    for (let i = 0; i < 3; i++) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.9, 6, 24, Math.PI), dark);
      stripe.position.set(0, 16, -4 + i * 6); stripe.rotation.y = Math.PI / 2; stripe.rotation.z = Math.PI / 2;
      stripe.scale.set(1, 1.05, 1);
      g.add(stripe);
    }
    g.add(body, chest, head);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.group = g;
    scene.add(g);
  }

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
          this.head.rotation.y = Math.sin(this.lookT * 1.5) * 0.7;
        } else {
          const t = this.path[this.wp];
          const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
          this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-5 * dt));
          if (d < 1) { this.wp = (this.wp + 1) % this.path.length; this.pause = 1.6; this.lookT = 0; }
          else { const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; moving = true; }
          this.head.rotation.y *= 0.9;
        }
      } else if (this.state === 'investigate') {
        const dx = this.invPos.x - this.pos.x, dz = this.invPos.z - this.pos.z, d = Math.hypot(dx, dz);
        this.heading = lerpAngle(this.heading, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt));
        if (d > 14) { const st = Math.min(d - 14, 16 * dt); this.pos.x += dx / d * st; this.pos.z += dz / d * st; moving = true; }
        else { this.invT += dt; this.head.rotation.y = Math.sin(this.invT * 4) * 0.4; if (this.invT > 2.8) { this.state = 'patrol'; this.pause = 0.5; } }
        if (this.detect > 0.5) this.state = 'alert';
      } else if (this.state === 'trapped') {
        this.head.rotation.y = Math.sin(performance.now() * 0.006) * 0.6;
        this.detect = 0;
      } else if (this.state === 'friendly') {
        this.detect = 0;
      } else if (this.state === 'alert') {
        this.heading = lerpAngle(this.heading, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z), 1 - Math.exp(-3 * dt));
        this.head.rotation.y *= 0.85;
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

    this.walkT += dt * (moving ? 9 : 0);
    this.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(this.walkT + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 : 0; });
    const t = performance.now() * 0.002;
    this.tail.forEach((s, i) => { s.rotation.x = i === 0 ? -0.9 : 0.25; s.rotation.y = Math.sin(t * (this.state === 'alert' ? 6 : 2) + i * 0.6) * 0.3; });
    const hostile = this.detect;
    this.eyeMat.color.setRGB(lerp(0.49, 1, hostile), lerp(1, 0.16, hostile), lerp(0.48, 0.29, hostile));
    this.eyeMat.emissive.copy(this.eyeMat.color);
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
    const g = new THREE.Group();
    const shell = new THREE.MeshStandardMaterial({ color: 0xdfe4ec, roughness: 0.35, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), shell); body.scale.set(1, 0.6, 1);
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2 });
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.6, 20), this.eyeMat); eye.position.y = -2.9;
    g.add(body, eye);
    this.rotors = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 7), dark);
      arm.position.set(Math.sin(a) * 5, 0.5, Math.cos(a) * 5); arm.rotation.y = a;
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.15, 16), new THREE.MeshStandardMaterial({ color: 0x9aa3b0, transparent: true, opacity: 0.45 }));
      rotor.position.set(Math.sin(a) * 8.5, 1.2, Math.cos(a) * 8.5);
      g.add(arm, rotor);
      this.rotors.push(rotor);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.coneMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(this.r, this.y - 3, 32, 1, true), this.coneMat);
    cone.position.y = -(this.y - 3) / 2 - 3;
    g.add(cone);
    this.spotMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.22, depthWrite: false });
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(this.r, 40), this.spotMat);
    this.spot.rotation.x = -Math.PI / 2;
    scene.add(this.spot);
    this.group = g;
    scene.add(g);
  }

  update(dt, player, level) {
    this.lure = this.lure && this.lure.t > 0 ? this.lure : null;
    if (this.lure) this.lure.t -= dt;
    const t = this.lure ? this.lure.get() : this.path[this.wp];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 1 && !this.lure) this.wp = (this.wp + 1) % this.path.length;
    else { const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; }
    this.group.position.set(this.pos.x, this.y + Math.sin(performance.now() * 0.002) * 1.2, this.pos.z);
    this.group.rotation.y = Math.atan2(dx, dz);
    this.rotors.forEach((r) => { r.rotation.y += dt * 40; });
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
