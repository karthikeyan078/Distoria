// PHASE GRIP — Liyan's quantum ability.
// Siphon (hold right mouse) pulls mass out of the targeted object: it shrinks, the units go into the gauntlet.
// Pour (hold left mouse) pushes stored units into the target: it grows. Mass is conserved.
// F = snap release (target returns to its rest size with a pop), R = Lock (keep its current size).
// Hot units come from energy sources (arcs, coils) and must be dumped into a grounded object before they zap you.
const GRIP_RATE = 1.6;      // units per second
const GRIP_RANGE = 15;      // world units from Liyan's chest

class GripSystem {
  constructor(level) {
    this.level = level;
    this.items = [];
    this.meshes = [];
    this.enabled = false;
    this.capacity = 3; this.units = 0;
    this.hot = 0; this.hotT = 0; this.hotLimit = 8;
    this.locks = 0; this.canLock = false;
    this.decay = 0;           // seconds for an altered object to drift back (0 = never)
    this.decayZone = null;    // fn(pos) -> bool, where decay applies
    this.target = null; this.action = null; this.sfxT = 0;
    this.ray = new THREE.Raycaster();
    this.beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3()]),
      new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    this.beam.frustumCulled = false; this.beam.visible = false;
    level.scene.add(this.beam);
    this.tubeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    this.tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 1, 10, 1, true), this.tubeMat);
    this.tube.visible = false; this.tube.frustumCulled = false;
    level.scene.add(this.tube);
    this.handGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: 0x00e5ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.handGlow.visible = false;
    level.scene.add(this.handGlow);
    this.wobbling = null;
    this.box = new THREE.Box3Helper(new THREE.Box3(), 0x00e5ff);
    this.box.visible = false;
    level.scene.add(this.box);
    this.el = {
      cross: document.getElementById('crosshair'), tip: document.getElementById('grip-tip'),
      gauntlet: document.getElementById('gauntlet'), cells: document.getElementById('g-cells'), locks: document.getElementById('g-locks'),
    };
    this.lastCells = '';
  }

  // opts: { name, mass, min, max, collider, collide, pivot, rest, energy, grounded, conductive, onChange, carry, immovable }
  add(obj, opts = {}) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const pivot = opts.pivot ? opts.pivot.clone() : new V3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    const it = {
      obj, name: opts.name || 'Object', base: opts.mass ?? 1, minS: opts.min ?? 0.25, maxS: opts.max ?? 2.5,
      s: 1, rest: 1, locked: false, pivot, off: obj.position.clone().sub(pivot), baseScale: obj.scale.clone(),
      energy: !!opts.energy, grounded: !!opts.grounded, conductive: !!opts.conductive, onChange: opts.onChange,
      onSiphon: opts.onSiphon, immovable: !!opts.immovable, tag: opts.tag, spec: opts.spec, reach: opts.reach, collider: null,
      beamMode: opts.beamMode, twoHand: !!opts.twoHand, rate: opts.rate ?? 1, aimRadius: opts.aimRadius || 0,
    };
    if (opts.collider) it.collider = opts.collider;
    else if (opts.collide !== false && !it.energy) it.collider = this.level.world.addCollider([box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z]);
    if (it.collider) {
      it.cMin = it.collider.min.clone().sub(pivot);
      it.cMax = it.collider.max.clone().sub(pivot);
      it.collider.grip = it;
    }
    obj.traverse((o) => { if (o.isMesh) { o.userData.grip = it; this.meshes.push(o); } });
    this.items.push(it);
    if (opts.scale && opts.scale !== 1) { this.setScale(it, opts.scale); it.rest = opts.scale; }
    return it;
  }

  remove(it) {
    this.items = this.items.filter((x) => x !== it);
    this.meshes = this.meshes.filter((m) => m.userData.grip !== it);
    if (this.target === it) this.target = null;
  }

  get mass() { return 0; }
  massOf(it) { return it.base * it.s; }

  setScale(it, s) {
    s = clamp(s, it.minS, it.maxS);
    it.s = s;
    it.obj.scale.copy(it.baseScale).multiplyScalar(s);
    it.obj.position.copy(it.pivot).addScaledVector(it.off, s);
    if (it.collider) {
      it.collider.min.copy(it.pivot).addScaledVector(it.cMin, s);
      it.collider.max.copy(it.pivot).addScaledVector(it.cMax, s);
      this.resolvePlayer(it);
    }
    if (it.onChange) it.onChange(it);
  }

  // Move an item (e.g. after carrying) so its bottom-centre sits at p.
  moveTo(it, p) {
    it.pivot.copy(p);
    this.setScale(it, it.s);
  }

  resolvePlayer(it) {
    const P = this.level.player;
    if (P.state === 'climb') return;
    const b = P.box(), c = it.collider;
    if (!Player.overlap(b, c)) return;
    if (c.max.y - P.pos.y < 4) { P.pos.y = c.max.y; P.vel.y = Math.max(0, P.vel.y); return; }
    const dx1 = c.max.x - b.min.x, dx2 = b.max.x - c.min.x, dz1 = c.max.z - b.min.z, dz2 = b.max.z - c.min.z;
    const m = Math.min(dx1, dx2, dz1, dz2);
    if (m === dx1) P.pos.x += dx1 + 0.01; else if (m === dx2) P.pos.x -= dx2 + 0.01;
    else if (m === dz1) P.pos.z += dz1 + 0.01; else P.pos.z -= dz2 + 0.01;
  }

  distTo(it) {
    const P = this.level.player.pos;
    const c = new V3(P.x, P.y + 1, P.z);
    if (it.collider) {
      const cl = c.clone().clamp(it.collider.min, it.collider.max);
      return cl.distanceTo(c);
    }
    const p = new V3(); it.obj.getWorldPosition(p);
    return p.distanceTo(c);
  }

  pick() {
    if (this.forceTarget) return this.forceTarget; // debug/test hook
    const cam = this.level.camera;
    this.ray.setFromCamera({ x: 0, y: 0 }, cam);
    this.ray.far = 80;
    // aim assist: items with an aimRadius (ring-shaped coils) win if the crosshair passes near their centre
    let best = null, bestD = Infinity;
    for (const it of this.items) {
      if (!it.aimRadius || it.carried || it.locked || !this.isVisible(it.obj)) continue;
      const c = this.center(it);
      const d = this.ray.ray.distanceToPoint(c);
      if (d < it.aimRadius && d < bestD && this.distTo(it) <= (it.reach || GRIP_RANGE)) { best = it; bestD = d; }
    }
    if (best) return best;
    const hits = this.ray.intersectObjects(this.meshes.filter((m) => m.visible && this.isVisible(m)), false);
    for (const h of hits) {
      const it = h.object.userData.grip;
      if (it && !it.carried && this.distTo(it) <= (it.reach || GRIP_RANGE)) return it;
    }
    return null;
  }

  isVisible(m) { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; }

  center(it) {
    if (it.collider) return it.collider.min.clone().add(it.collider.max).multiplyScalar(0.5);
    const p = new V3(); it.obj.getWorldPosition(p); return p;
  }

  noise(it, r) { this.level.noise(this.center(it), r); }

  update(dt, input) {
    const show = this.enabled && this.level.mode === 'play';
    this.el.cross.classList.toggle('hidden', !show);
    this.el.gauntlet.classList.toggle('hidden', !show);
    this.beam.visible = false; this.box.visible = false; this.tube.visible = false; this.handGlow.visible = false;
    this.level.player.gripAim = null;
    this.updateBounce(dt);
    if (!show) { this.el.tip.classList.add('hidden'); return; }
    const L = this.level;
    const blocked = L.overlay || L.minigame || L.controlOverride || L.player.state === 'frozen';

    // hot units burn
    if (this.hot > 0.01) {
      this.hotT += dt;
      if (this.hotT > this.hotLimit) { this.hot = 0; this.hotT = 0; L.hurt(45, 'zap'); L.ui.toast('The hot units discharged through you! Dump them into something grounded next time.'); }
    } else { this.hot = 0; this.hotT = 0; }

    // decay of altered objects
    if (this.decay > 0) {
      for (const it of this.items) {
        if (it.locked || it.energy || Math.abs(it.s - it.rest) < 0.001) continue;
        if (this.decayZone && !this.decayZone(it.pivot)) continue;
        const step = dt / this.decay * Math.max(1, Math.abs(it.s - it.rest));
        this.setScale(it, it.s > it.rest ? Math.max(it.rest, it.s - step) : Math.min(it.rest, it.s + step));
      }
    }

    let t = blocked ? null : this.pick();
    const siphon = !blocked && (input.down.has('Mouse2') || input.down.has('KeyX'));
    const pour = !blocked && !siphon && (input.down.has('Mouse0') || input.down.has('KeyC'));
    // keep hold of the target while the button is down, so it can't shrink out from under the crosshair
    const h = this.held;
    if (!blocked && (siphon || pour)) {
      const gone = h && !this.items.includes(h); // used up (e.g. a drained coil): wait for a fresh click, don't jump to its neighbour
      if (gone) t = null;
      else if (h && h !== t && !h.carried && this.isVisible(h.obj)
        && this.ray.ray.distanceToPoint(this.center(h)) < 3 && this.distTo(h) <= (h.reach || GRIP_RANGE)) t = h;
      if (!gone) this.held = t;
    } else this.held = null;
    this.target = t;
    let acting = null;

    if (t) {
      if (siphon) acting = this.doSiphon(t, dt);
      else if (pour) acting = this.doPour(t, dt);
      if (!blocked && input.consume('KeyF')) this.snap(t);
      if (!blocked && input.consume('KeyR')) this.lock(t);
    } else if (!blocked) {
      if (input.consume('KeyR') && this.canLock) L.ui.toast('Aim at an object to Lock it.');
    }

    // visuals
    if (t) {
      const c = this.center(t);
      if (t.collider) this.box.box.set(t.collider.min, t.collider.max);
      else this.box.box.setFromObject(t.obj);
      this.box.visible = true;
      this.box.material.color.set(t.locked ? 0xffc23d : t.energy ? 0xff8a3d : 0x00e5ff);
      if (acting) {
        const P = L.player;
        const mode = t.beamMode || acting;
        P.gripAim = { pos: c, mode, two: !!t.twoHand };
        const hand = (P.rig && P.rig.handPos()) || P.pos.clone().add(new V3(0, 1.2, 0));
        const col = mode === 'beam' ? 0xffffff : acting === 'hot' ? 0xff8a3d : acting === 'siphon' ? 0x00e5ff : 0x7dffb0;
        const pos = this.beam.geometry.attributes.position;
        pos.setXYZ(0, hand.x, hand.y, hand.z); pos.setXYZ(1, c.x, c.y, c.z); pos.needsUpdate = true;
        this.beam.material.color.set(col);
        this.beam.visible = true;
        // glowing tube between hand and target, pulsing
        const d = c.clone().sub(hand), len = d.length();
        this.tube.position.copy(hand).addScaledVector(d, 0.5);
        this.tube.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize());
        const pulse = 1 + Math.sin(performance.now() * 0.03) * 0.25;
        this.tube.scale.set(pulse * (mode === 'beam' ? 3 : 1), len, pulse * (mode === 'beam' ? 3 : 1));
        this.tubeMat.color.set(col);
        this.tube.visible = true;
        this.handGlow.position.copy(hand);
        this.handGlow.material.color.set(col);
        this.handGlow.scale.setScalar((mode === 'beam' ? 3 : 1.3) * pulse);
        this.handGlow.visible = true;
        // motes stream INTO the hand when siphoning, OUT of it when pouring
        const inward = acting !== 'pour';
        for (let k = 0; k < 3; k++) {
          const u = Math.random();
          const from = inward ? c.clone().lerp(hand, u * 0.3) : hand.clone().lerp(c, u * 0.3);
          const to = inward ? hand : c;
          const life = 0.28 + Math.random() * 0.1;
          L.fx.emit(from.add(new V3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)), to.clone().sub(from).multiplyScalar(1 / life), col, life);
        }
        // the target wobbles while its mass changes
        if (!t.energy && (acting === 'siphon' || acting === 'pour')) { this.wobbling = t; t.obj.scale.multiplyScalar(1 + Math.sin(performance.now() * 0.05) * 0.03); }
      }
      const sTxt = t.energy ? 'ENERGY' : `${(t.base * t.s).toFixed(1)}u · ${t.s.toFixed(2)}×`;
      const tags = [t.locked ? 'LOCKED' : '', t.grounded ? 'GROUNDED' : '', t.spec ? `spec ${t.spec}` : ''].filter(Boolean).join(' · ');
      this.el.tip.innerHTML = `<b>${escapeHtml(t.name)}</b> ${sTxt}${tags ? `<br><span>${tags}</span>` : ''}`;
      this.el.tip.classList.remove('hidden');
    } else this.el.tip.classList.add('hidden');
    this.actedLastFrame = !!(t && acting && (acting === 'siphon' || acting === 'pour'));
    this.renderGauntlet();
  }

  updateBounce(dt) {
    if (this.wobbling && !this.actedLastFrame) {
      const t = this.wobbling; this.wobbling = null;
      t.bounce = 0.45;
    }
    for (const it of this.items) {
      if (!it.bounce || it.carried) continue;
      it.bounce = Math.max(0, it.bounce - dt);
      const k = it.bounce / 0.45;
      it.obj.scale.copy(it.baseScale).multiplyScalar(it.s * (1 + Math.sin((1 - k) * 22) * 0.08 * k));
    }
  }

  doSiphon(t, dt) {
    const L = this.level;
    if (t.energy) {
      const room = this.capacity - this.units - this.hot;
      if (room <= 0.01) { L.ui.toast('Gauntlet full. Pour something out first.', 1500); return null; }
      const amt = Math.min(GRIP_RATE * dt, room);
      const got = t.onSiphon ? t.onSiphon(amt, dt) : amt;
      if (got > 0) { this.hot += got; this.tick('hot'); }
      return 'hot';
    }
    if (t.locked) { L.ui.toast(`${t.name} is Locked.`, 1200); return null; }
    if (t.immovable) { L.ui.toast(`${t.name} won't budge — it's anchored.`, 1500); return null; }
    const room = this.capacity - this.units - this.hot;
    const avail = t.base * (t.s - t.minS);
    const amt = Math.min(GRIP_RATE * t.rate * dt, room, avail);
    if (amt <= 0.0005) { L.ui.toast(room <= 0.01 ? 'Gauntlet full. Pour some mass out first.' : `${t.name} can't shrink any further.`, 1200); return null; }
    this.setScale(t, t.s - amt / t.base);
    this.units += amt;
    this.tick('siphon', t);
    return 'siphon';
  }

  doPour(t, dt) {
    const L = this.level;
    if (this.hot > 0.01 && t.grounded) {
      this.hot = Math.max(0, this.hot - GRIP_RATE * 2 * dt);
      this.tick('ground', t);
      if (this.hot <= 0.01) L.ui.toast('Hot units grounded safely.', 1500);
      return 'hot';
    }
    if (t.energy) { L.ui.toast('You can only siphon energy, not pour into it.', 1500); return null; }
    if (t.locked) { L.ui.toast(`${t.name} is Locked.`, 1200); return null; }
    if (t.immovable) { L.ui.toast(`${t.name} won't budge — it's anchored.`, 1500); return null; }
    if (this.units <= 0.0005) { L.ui.toast(this.hot > 0 ? 'Only hot units stored. Pour them into something GROUNDED.' : 'No stored mass. Siphon something first (hold right mouse).', 1500); return null; }
    const amt = Math.min(GRIP_RATE * t.rate * dt, this.units, t.base * (t.maxS - t.s));
    if (amt <= 0.0005) { L.ui.toast(`${t.name} can't grow any larger.`, 1200); return null; }
    this.setScale(t, t.s + amt / t.base);
    this.units -= amt;
    this.tick('pour', t);
    return 'pour';
  }

  tick(kind, t) {
    this.sfxT -= 1 / 60;
    if (this.sfxT > 0) return;
    this.sfxT = 0.11;
    if (kind === 'siphon') { Sound.gripSiphon(t.s); this.noise(t, 14); }
    else if (kind === 'pour') { Sound.gripPour(t.s); this.noise(t, 22); }
    else if (kind === 'hot') Sound.crackle();
    else if (kind === 'ground') Sound.gripSiphon(0.5);
  }

  snap(t) {
    if (t.energy || t.locked) return;
    const delta = t.base * (t.s - t.rest);
    if (Math.abs(delta) < 0.01) { this.level.ui.toast(`${t.name} is already at rest size.`, 1200); return; }
    let target = t.rest;
    if (delta < 0) {
      const give = Math.min(this.units, -delta);
      this.units -= give;
      target = t.s + give / t.base;
    } else {
      this.units = Math.min(this.capacity - this.hot, this.units + delta);
    }
    this.setScale(t, target);
    Sound.gripPop();
    this.level.fx.burst(this.center(t), 24, 0x00e5ff, 9, 0.4);
    this.noise(t, 70);
  }

  lock(t) {
    const L = this.level;
    if (!this.canLock) return;
    if (t.energy || t.locked) return;
    if (this.locks <= 0) { L.ui.toast('No Lock charges. Siphon a coin-cell battery to get more.'); Sound.error(); return; }
    this.locks--;
    t.locked = true;
    Sound.unlock();
    L.fx.burst(this.center(t), 30, 0xffc23d, 6, 0.6);
    L.ui.toast(`${t.name} Locked at ${t.s.toFixed(2)}×`, 1800);
    if (L.onLock) L.onLock(t);
  }

  renderGauntlet() {
    const cells = [];
    for (let i = 0; i < this.capacity; i++) {
      const fill = clamp(this.units - i, 0, 1);
      const hotFill = clamp(this.units + this.hot - i, 0, 1) - fill;
      cells.push(`<i style="--f:${(fill * 100).toFixed(0)}%;--h:${((fill + hotFill) * 100).toFixed(0)}%"></i>`);
    }
    const html = cells.join('');
    if (html !== this.lastCells) { this.el.cells.innerHTML = html; this.lastCells = html; }
    this.el.locks.textContent = this.canLock ? `LOCK ×${this.locks}` : '';
    this.el.gauntlet.classList.toggle('hot', this.hot > 0.01);
  }
}

// Build a simple grippable prop. pos = bottom-centre. shape: 'box' | 'cyl' | 'ball' | 'disc'
function gripProp(level, { name, shape = 'box', size = [2, 2, 2], pos, color = 0x9aa3b0, mass = 1, mat, emissive, model, ...opts }) {
  const [w, h, d] = size;
  if (model) { // a detailed prop; size is still what you collide with
    const g = level.world.place(model.shade(w * 1.35, d * 1.35, [0, 0.03, 0]), pos);
    const collider = opts.collide === false ? null : level.world.addCollider([pos[0] - w / 2, pos[1], pos[2] - d / 2], [pos[0] + w / 2, pos[1] + h, pos[2] + d / 2]);
    return Object.assign(level.grip.add(g, { name, mass, pivot: new V3(...pos), collider, ...opts }), { mesh: g });
  }
  let geo;
  if (shape === 'cyl' || shape === 'disc') geo = new THREE.CylinderGeometry(w / 2, w / 2, h, 24);
  else if (shape === 'ball') geo = new THREE.IcosahedronGeometry(w / 2, 1);
  else geo = new THREE.BoxGeometry(w, h, d);
  const material = mat || new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: shape === 'disc' ? 0.8 : 0.1, emissive: emissive || 0x000000, emissiveIntensity: emissive ? 0.6 : 0 });
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos[0], pos[1] + h / 2, pos[2]);
  m.castShadow = true; m.receiveShadow = true;
  level.scene.add(m);
  const it = level.grip.add(m, { name, mass, pivot: new V3(pos[0], pos[1], pos[2]), ...opts });
  it.mesh = m;
  return it;
}
