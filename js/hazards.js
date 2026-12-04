// Effects and environmental hazards: sparks/bolts (FX), electric fields, arc strikes, the CPU fan, pushable objects.

// ---------- FX: pooled spark particles, lightning bolts, telegraph rings ----------
class FX {
  constructor(scene) {
    this.scene = scene;
    this.N = 700;
    this.pos = new Float32Array(this.N * 3).fill(-9999);
    this.col = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3);
    this.life = new Float32Array(this.N);
    this.grav = new Float32Array(this.N);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.6, map: Tex.glow('255,255,255'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.bolts = [];
    this.rings = [];
  }

  burst(p, n = 30, color = 0xffd27a, speed = 12, life = 0.6) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.N;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2, u = Math.random() * 0.9 + 0.1;
      this.vel[i * 3] = Math.cos(a) * speed * (1 - u * 0.5);
      this.vel[i * 3 + 1] = speed * u;
      this.vel[i * 3 + 2] = Math.sin(a) * speed * (1 - u * 0.5);
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.life[i] = life * (0.5 + Math.random() * 0.5);
      this.grav[i] = 1;
    }
  }

  // one particle with an exact velocity and no gravity (grip streams, rematerialising)
  emit(p, v, color = 0x00e5ff, life = 0.4) {
    const c = new THREE.Color(color);
    const i = this.next; this.next = (this.next + 1) % this.N;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.life[i] = life; this.grav[i] = 0;
  }

  bolt(from, to, color = 0xc9a6ff, life = 0.18) {
    const pts = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n);
      if (i > 0 && i < n) p.add(new V3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2));
      pts.push(p);
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending }));
    this.scene.add(line);
    this.bolts.push({ line, life });
  }

  ring(p, r, color = 0xff2a4a) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, p.y + 0.06, p.z);
    this.scene.add(m);
    return m;
  }

  removeRing(m) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }

  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.vel[i * 3 + 1] -= 30 * dt * this.grav[i];
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) { this.scene.remove(b.line); b.line.geometry.dispose(); b.line.material.dispose(); this.bolts.splice(i, 1); }
    }
  }
}

// ---------- Electric field: drains suit energy (or zaps instantly without a suit) ----------
class ElectricField {
  constructor(scene, fx, { center, radius, height = 16, rate = 10, color = 0x9b5cff }) {
    this.fx = fx; this.center = center.clone(); this.radius = radius; this.height = height; this.rate = rate;
    this.mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40, 1, true), this.mat);
    this.mesh.position.set(center.x, center.y + height / 2, center.z);
    this.ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.4, radius, 64), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(center.x, center.y + 0.07, center.z);
    scene.add(this.mesh, this.ring);
    this.t = 0; this.boltT = 0; this.crackT = 0;
    this.color = color;
    this.setActive(true);
  }

  setActive(v) { this.active = v; this.mesh.visible = v; this.ring.visible = v; }

  setColor(c) { this.color = c; this.mat.color.set(c); this.ringMat.color.set(c); }

  contains(p) {
    return Math.hypot(p.x - this.center.x, p.z - this.center.z) < this.radius && p.y > this.center.y - 1.5 && p.y < this.center.y + this.height;
  }

  update(dt, player, level) {
    if (!this.active) return;
    this.t += dt;
    this.mat.opacity = 0.07 + Math.abs(Math.sin(this.t * 7)) * 0.06 + (Math.random() < 0.05 ? 0.1 : 0);
    this.boltT -= dt;
    if (this.boltT <= 0) {
      this.boltT = 0.12 + Math.random() * 0.3;
      const a = Math.random() * Math.PI * 2, r = Math.random() * this.radius;
      const p = new V3(this.center.x + Math.cos(a) * r, this.center.y + 0.3, this.center.z + Math.sin(a) * r);
      this.fx.bolt(p, p.clone().add(new V3((Math.random() - 0.5) * 4, 2 + Math.random() * 4, (Math.random() - 0.5) * 4)), this.color, 0.1);
    }
    if (!level.minigame && this.contains(player.pos)) {
      level.drain(this.rate * dt, 'zap');
      this.crackT -= dt;
      if (this.crackT <= 0) { Sound.crackle(); this.crackT = 0.15; }
    }
  }
}

// ---------- Arc storm: telegraphed lightning strikes near the player ----------
class ArcStorm {
  constructor(fx, { source, center, radius, y = DESK_Y, interval = 2.2, damage = 30 }) {
    this.fx = fx; this.source = source; this.center = center; this.radius = radius; this.y = y;
    this.interval = interval; this.damage = damage;
    this.active = false; this.timer = 1.5; this.strikes = [];
  }

  update(dt, player, level) {
    if (this.active && !level.minigame) {
      this.timer -= dt;
      if (this.timer <= 0 && Math.abs(player.pos.y - this.y) < 6) {
        this.timer = this.interval * (0.7 + Math.random() * 0.6);
        const p = new V3(player.pos.x + (Math.random() - 0.5) * 6, this.y, player.pos.z + (Math.random() - 0.5) * 6);
        const off = new V3(p.x - this.center.x, 0, p.z - this.center.z);
        if (off.length() > this.radius) off.setLength(this.radius);
        p.set(this.center.x + off.x, this.y, this.center.z + off.z);
        this.strikes.push({ p, t: 1.1, ring: this.fx.ring(p, 2.6) });
      }
    }
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.t -= dt;
      s.ring.material.opacity = 0.4 + Math.abs(Math.sin(s.t * 18)) * 0.5;
      if (s.t <= 0) {
        this.fx.removeRing(s.ring);
        this.strikes.splice(i, 1);
        if (!this.active) continue;
        this.fx.bolt(this.source, s.p, 0xe0c8ff, 0.25);
        this.fx.burst(s.p.clone().add(new V3(0, 0.3, 0)), 40, 0xc9a6ff, 14, 0.5);
        Sound.thunder();
        if (Math.hypot(player.pos.x - s.p.x, player.pos.z - s.p.z) < 2.8 && Math.abs(player.pos.y - s.p.y) < 3) level.hurt(this.damage, 'arc');
      }
    }
  }

  clear() { this.strikes.forEach((s) => this.fx.removeRing(s.ring)); this.strikes = []; }
}

// ---------- CPU fan: spinning blades you must time your way past ----------
class FanHazard {
  constructor(scene, world, { center, y, radius = 11, blades = 3, speed = 1.6 }) {
    this.center = center; this.y = y; this.radius = radius; this.n = blades; this.speed = speed; this.rot = 0; this.hub = 2.7;
    const g = new THREE.Group();
    g.position.set(center.x, y, center.z);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.4, metalness: 0.3 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1 });
    for (let i = 0; i < blades; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / blades) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, radius - this.hub), bladeMat);
      blade.position.set(0, 0.6, this.hub + (radius - this.hub) / 2);
      blade.rotation.z = 0.35;
      blade.castShadow = true;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, radius - this.hub), glow);
      edge.position.set(1.3, 0.6, this.hub + (radius - this.hub) / 2);
      holder.add(blade, edge);
      g.add(holder);
    }
    this.group = g;
    scene.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.4, 0.3, 8, 48), new THREE.MeshStandardMaterial({ color: 0x3a404c }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(center.x, y + 0.6, center.z);
    scene.add(ring);
  }

  update(dt, player, level) {
    this.rot += dt * this.speed;
    this.group.rotation.y = this.rot;
    const dx = player.pos.x - this.center.x, dz = player.pos.z - this.center.z;
    const d = Math.hypot(dx, dz);
    if (d < this.hub + 0.3 || d > this.radius + 0.5) return;
    if (player.pos.y > this.y + 1.2 || player.pos.y + player.h < this.y + 0.2) return;
    const pa = Math.atan2(dx, dz);
    const half = Math.atan2(1.3 + player.r, d) + 0.05;
    for (let i = 0; i < this.n; i++) {
      const ba = this.rot + (i / this.n) * Math.PI * 2;
      if (Math.abs(lerpAngle(0, pa - ba, 1)) < half) { level.hurt(100, 'fan'); return; }
    }
  }
}

// ---------- Pushable object along one axis (the pen in Checkpoint 5) ----------
// Creates a collider whose data.push(axis, amt) is called by the player when walking into it.
function makePushable(world, { mesh, size, pos, axis, min, max, onMove }) {
  const obj = {
    mesh, pos: pos.clone(), size,
    collider: world.addCollider([0, 0, 0], [0, 0, 0], 'push'),
    push(a, amt) {
      if (a !== axis) return 0;
      const before = obj.pos[axis];
      obj.pos[axis] = clamp(before + amt, min, max);
      obj.sync();
      if (onMove) onMove(obj);
      return obj.pos[axis] - before;
    },
    sync() {
      mesh.position.copy(obj.pos);
      obj.collider.min.set(obj.pos.x - size.x / 2, obj.pos.y, obj.pos.z - size.z / 2);
      obj.collider.max.set(obj.pos.x + size.x / 2, obj.pos.y + size.y, obj.pos.z + size.z / 2);
    },
  };
  obj.collider.data = obj;
  obj.sync();
  return obj;
}
