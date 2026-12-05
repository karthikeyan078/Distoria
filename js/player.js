// Liyan: third-person character with simple AABB physics, step-up, climbing and pushing.
// Softer jump: lower gravity, a little "hang" at the apex. Apex is still ~3.3 units (clears the 2.6 steps).
const STEP = 0.65, EPS = 1e-4, GRAVITY = 33, JUMP_V = 14.4;

class Player {
  constructor(scene) {
    this.r = 0.45; this.h = 1.8;
    this.pos = new V3(); this.vel = new V3();
    this.onGround = false; this.ground = null; this.groundedish = false;
    this.airTime = 0; this.peakY = 0; this.coyote = 0; this.pushing = 0;
    this.state = 'normal'; // normal | climb | frozen
    this.facing = Math.PI; this.walkT = 0; this.climbT = 0;
    this.carrying = null; this.cable = null;
    this.onLand = null; this.onMount = null;
    this._b = { min: new V3(), max: new V3() };
    this.model = this.buildModel();
    scene.add(this.model);
    this.landT = 0; this.climbDir = 0;
    // Use the skinned Liyan from Asset/Character when it's available
    try {
      this.rig = buildLiyanRig();
      if (this.rig) {
        this.model.add(this.rig.root);
        [this.legL, this.legR, this.upper].forEach((o) => { o.visible = false; });
      }
    } catch (e) { console.warn('Liyan rig failed to load, using the built-in model.', e); this.rig = null; }
  }

  // Death / respawn presentation. kind: 'zap' (electrocuted) or 'knock' (knocked over)
  // With the skinned Liyan, the electrocuted / knockdown clips do the fall; otherwise the model is tipped over.
  startDeath(kind) {
    const clip = kind === 'zap' ? this.act('electrocuted', 3, 1.8, 3.4) : this.act('knockdown', 3, 1.25, 0.3);
    if (!clip) this.act('hit_reaction', 1.6, kind === 'zap' ? 0.7 : 1.15);
    this.death = { kind, t: 0, clip };
  }
  endDeath() { this.death = null; this.model.rotation.x = 0; this.model.rotation.z = 0; this.model.visible = true; }
  applyDeath(dt) {
    const d = this.death, m = this.model;
    if (!d) return;
    d.t += dt;
    if (d.kind === 'zap') {
      const j = d.t < 1.1 ? 0.07 : 0;
      m.position.x += (Math.random() - 0.5) * j; m.position.z += (Math.random() - 0.5) * j;
      m.rotation.z = Math.sin(d.t * 50) * 0.08 * (d.t < 1.1 ? 1 : 0);
      if (d.t > 0.7 && !d.clip) m.rotation.x = lerp(m.rotation.x, -1.45, 1 - Math.exp(-dt * 6));
    } else if (d.t > 0.35 && !d.clip) {
      m.rotation.x = lerp(m.rotation.x, -1.5, 1 - Math.exp(-dt * 9));
    }
    // decoherence: flicker faster and faster before dissolving
    if (d.t > 0.9 && d.t < 1.5) m.visible = Math.sin(d.t * (40 + d.t * 60)) > -0.2;
  }

  // Play a one-shot animation (press_button, pick_up, read, hit_reaction, celebrate…)
  // start: seconds into the clip; air: keep playing while airborne. Returns false if the clip is missing.
  act(name, dur, timeScale = 1, start = 0, air = false) { return !!this.rig && this.rig.action(name, dur, timeScale, start, air); }

  buildModel() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a37e, roughness: 0.7 });
    const hoodie = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2a2d36, roughness: 0.9 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.9 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.5 });
    const shadowed = (m) => { m.castShadow = true; return m; };

    const limb = (w, h, d, mat) => {
      const pivot = new THREE.Group();
      const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
      m.position.y = -h / 2;
      pivot.add(m);
      return pivot;
    };
    this.legL = limb(0.22, 0.72, 0.24, pants); this.legL.position.set(-0.12, 0.75, 0);
    this.legR = limb(0.22, 0.72, 0.24, pants); this.legR.position.set(0.12, 0.75, 0);
    for (const leg of [this.legL, this.legR]) {
      const s = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.34), shoe));
      s.position.set(0, -0.7, 0.05);
      leg.add(s);
    }
    g.add(this.legL, this.legR);

    const upper = new THREE.Group();
    this.upper = upper;
    const torso = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.28, 4, 12), hoodie));
    torso.position.y = 1.12;
    const hood = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 6, 16), hoodie));
    hood.position.set(0, 1.42, -0.06); hood.rotation.x = Math.PI / 2.4;
    const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), skin));
    head.position.y = 1.62;
    const hairCap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair));
    hairCap.position.set(0, 1.63, -0.02); hairCap.rotation.x = -0.35;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeMat); eyeL.position.set(-0.08, 1.64, 0.2);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
    upper.add(torso, hood, head, hairCap, eyeL, eyeR);

    this.armL = limb(0.15, 0.56, 0.17, hoodie); this.armL.position.set(-0.34, 1.42, 0);
    this.armR = limb(0.15, 0.56, 0.17, hoodie); this.armR.position.set(0.34, 1.42, 0);
    for (const arm of [this.armL, this.armR]) {
      const hand = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skin));
      hand.position.y = -0.6;
      arm.add(hand);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.2), accent); // wrist device
    band.position.y = -0.47;
    this.armL.add(band);
    upper.add(this.armL, this.armR);
    g.add(upper);
    return g;
  }

  box(y = this.pos.y) {
    const b = this._b;
    b.min.set(this.pos.x - this.r, y, this.pos.z - this.r);
    b.max.set(this.pos.x + this.r, y + this.h, this.pos.z + this.r);
    return b;
  }

  static overlap(b, c) {
    return b.min.x < c.max.x - EPS && b.max.x > c.min.x + EPS &&
           b.min.y < c.max.y - EPS && b.max.y > c.min.y + EPS &&
           b.min.z < c.max.z - EPS && b.max.z > c.min.z + EPS;
  }

  fits(y, world) {
    const b = this.box(y);
    for (const c of world.colliders) if (Player.overlap(b, c)) return false;
    return true;
  }

  teleport(p, facing) {
    this.pos.copy(p); this.vel.set(0, 0, 0);
    this.facing = facing; this.peakY = p.y; this.airTime = 0;
    this.onGround = true; this.state = 'normal';
  }

  update(dt, inp, world, camYaw) {
    this.pushing = Math.max(0, this.pushing - dt);
    if (this.state === 'climb') { this.updateClimb(dt, inp); this.animate(dt); return; }
    if (this.state === 'frozen') { this.animate(dt); return; }

    const st = inp.stick; // controller: any direction, any speed
    const f = st ? -st.y : (inp.forward ? 1 : 0) - (inp.back ? 1 : 0);
    const s = st ? st.x : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let mx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s;
    let mz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s;
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }

    let speed = (inp.sprint ? 14 : 9) * (st ? Math.max(0.3, st.m) : 1);
    if (this.carrying && this.carryHeavy) speed *= 0.75;
    if (this.pushing > 0) speed *= 0.55;
    const k = 1 - Math.exp(-(this.onGround ? 14 : 5) * dt);
    this.vel.x += (mx * speed - this.vel.x) * k;
    this.vel.z += (mz * speed - this.vel.z) * k;
    if (len > 0) this.facing = lerpAngle(this.facing, Math.atan2(mx, mz), 1 - Math.exp(-12 * dt));

    this.groundedish = this.onGround || this.coyote > 0;
    const wasGround = this.onGround;
    if (inp.jumpPressed && this.groundedish) {
      this.vel.y = this.carrying && this.carryHeavy ? 11.8 : JUMP_V;
      this.onGround = false; this.coyote = 0; this.groundedish = false;
      Sound.jump();
    }
    const hang = !this.onGround && Math.abs(this.vel.y) < 3.5 ? 0.55 : 1;
    this.vel.y = Math.max(-70, this.vel.y - GRAVITY * hang * dt);

    const maxD = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    const n = Math.min(10, Math.max(1, Math.ceil(maxD / 0.3)));
    const sdt = dt / n;
    for (let i = 0; i < n; i++) {
      this.moveAxis('x', this.vel.x * sdt, world);
      this.moveAxis('z', this.vel.z * sdt, world);
      this.moveY(this.vel.y * sdt, world);
    }

    const g = this.vel.y <= 0 ? this.probeGround(world) : null;
    this.onGround = !!g; this.ground = g;
    if (g) { this.pos.y = g.max.y; this.vel.y = 0; }

    if (this.onGround) {
      // land-down clip only after real drops, never after a normal jump (jump apex is ~3.3)
      if (!wasGround && this.peakY - this.pos.y > 4.5) this.landT = this.rig ? this.rig.landDur : 0.28;
      if (!wasGround && this.peakY - this.pos.y > 14 && this.peakY - this.pos.y <= 28) this.act('getup', 1.1, 1.4, 1); // hard landing: kneel, then stand
      if (!wasGround) this.hangDrop = false;
      if (!wasGround && this.onLand) this.onLand(g, this.airTime, this.peakY - this.pos.y);
      this.airTime = 0; this.coyote = 0.12; this.peakY = this.pos.y;
    } else {
      this.airTime += dt; this.coyote -= dt;
      if (this.pos.y > this.peakY) this.peakY = this.pos.y;
    }
    this.animate(dt);
  }

  moveAxis(axis, d, world) {
    if (!d) return;
    this.pos[axis] += d;
    let b = this.box();
    for (const c of world.colliders) {
      if (!Player.overlap(b, c)) continue;
      const rise = c.max.y - this.pos.y;
      if (rise > 0 && rise <= STEP && this.groundedish) {
        const ok = this.fits(c.max.y, world);
        if (ok) { this.pos.y = c.max.y; b = this.box(); continue; }
        b = this.box();
      }
      if (c.data && c.data.push) {
        const need = d > 0 ? (b.max[axis] - c.min[axis]) + 0.01 : (b.min[axis] - c.max[axis]) - 0.01;
        if (Math.abs(c.data.push(axis, need)) > 0.001) {
          this.pushing = 0.12;
          if (Math.random() < 0.08) Sound.scrape();
        }
        if (!Player.overlap(b, c)) continue;
      }
      this.pos[axis] = d > 0 ? c.min[axis] - this.r - 0.001 : c.max[axis] + this.r + 0.001;
      this.vel[axis] = 0;
      b = this.box();
    }
  }

  moveY(d, world) {
    if (!d) return;
    this.pos.y += d;
    let b = this.box();
    for (const c of world.colliders) {
      if (!Player.overlap(b, c)) continue;
      this.pos.y = d < 0 ? c.max.y : c.min.y - this.h - 0.001;
      this.vel.y = 0;
      b = this.box();
    }
  }

  probeGround(world) {
    const b = this.box();
    let best = null;
    for (const c of world.colliders) {
      if (b.min.x < c.max.x - EPS && b.max.x > c.min.x + EPS && b.min.z < c.max.z - EPS && b.max.z > c.min.z + EPS) {
        const top = c.max.y;
        if (top <= this.pos.y + 0.02 && top >= this.pos.y - 0.06 && (!best || top > best.max.y)) best = c;
      }
    }
    return best;
  }

  // cable: { x, z, bottom, top, side: {x,z} (which side the player hangs on), mount: V3|null }
  startClimb(cable, fromTop = false) {
    const side = cable.side || { x: 0, z: 1 };
    this.state = 'climb'; this.cable = cable;
    this.vel.set(0, 0, 0);
    const y = fromTop ? cable.top - 1.5 : clamp(this.pos.y, cable.bottom, cable.top - 1.5);
    const off = this.rig ? 0.58 : 0.8; // hands (~0.48 forward) wrap the thin cable, chest stays clear of it
    this.pos.set(cable.x + side.x * off, y, cable.z + side.z * off);
    this.climbPhase = 0;
    this.facing = Math.atan2(-side.x, -side.z);
  }

  updateClimb(dt, inp) {
    const c = this.cable, side = c.side || { x: 0, z: 1 };
    const f = (inp.forward ? 1 : 0) - (inp.back ? 1 : 0);
    this.climbDir = f;
    const R = this.rig && this.rig.climbRise;
    if (R) {
      // the animation drives the climb: each pull of the clip lifts Liyan (a bit further than the clip shows,
      // so the arms can play at a calm pace without the climb feeling slow). Shift = faster pace.
      const rate = inp.sprint ? 6.5 : 4.5;
      const PULL = 1.6;
      const old = this.climbPhase || 0;
      this.climbPhase = old + f * rate * dt;
      this.pos.y += (this.rig.climbRiseAt(this.climbPhase) - this.rig.climbRiseAt(old)) * 0.01 * PULL * this.model.scale.y;
      this.climbSpeed = rate * R.total / R.dur * 0.01 * PULL;
    } else {
      this.climbSpeed = inp.sprint ? 12 : 8; // Shift climbs faster
      this.pos.y += f * this.climbSpeed * dt;
    }
    this.climbT += Math.abs(f) * dt * 10;
    if (f !== 0 && Math.random() < dt * 6) Sound.climb();
    if (this.pos.y >= c.top - 1.2) {
      if (c.mount) {
        this.state = 'normal';
        this.pos.copy(c.mount);
        this.vel.set(0, 0, 0);
        this.onGround = true; this.peakY = this.pos.y; this.airTime = 0;
        if (this.onMount) this.onMount(c);
        return;
      }
      this.pos.y = c.top - 1.2;
    }
    if (this.pos.y <= c.bottom) {
      this.pos.y = c.bottom;
      if (f < 0) {
        this.state = 'normal';
        this.pos.x = c.x + side.x * 1.4; this.pos.z = c.z + side.z * 1.4;
        this.peakY = this.pos.y; this.airTime = c.bottom > 0.5 ? 0.01 : 0; this.onGround = c.bottom <= 0.5;
      }
    }
    if (inp.jumpPressed) {
      this.state = 'normal'; this.hangDrop = true; // let go: arms stay up as he drops
      this.vel.set(side.x * 9, 8, side.z * 9);
      this.peakY = this.pos.y; this.airTime = 0.01; this.onGround = false;
    }
  }

  // Protective suit from Checkpoint 2: pen-cap helmet, paper-clip chest plate, sticky-note cape.
  setSuit(on) {
    if (on && !this.suit) {
      const s = new Model().add(new THREE.PlaneGeometry(0.55, 0.7, 1, 6), PAL.mustard, { mat: 'leaf', at: [0, 1.05, -0.3], rot: [0.15, 0, 0] }).build({ cast: false });
      const helmet = Props.penCap().build({ cast: false });
      helmet.position.y = 1.57; helmet.rotation.y = Math.PI; helmet.scale.set(0.3, 0.15, 0.3);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.5 }));
      visor.position.set(0, 1.66, 0.24);
      const plate = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 20), new THREE.MeshStandardMaterial({ color: 0xc0c6d0, metalness: 0.9, roughness: 0.2 }));
      plate.position.set(0, 1.18, 0.27); plate.scale.set(1, 1.5, 1);
      s.add(helmet, visor, plate);
      (this.rig ? this.model : this.upper).add(s);
      this.suit = s;
    } else if (!on && this.suit) {
      this.suit.parent.remove(this.suit);
      this.suit = null;
    }
  }

  // heavy items (the USB stick) slow you down and lower your jump; small parts do not
  carry(obj, rotY = Math.PI / 2, heavy = false) {
    this.carryHeavy = heavy;
    this.carrying = obj;
    this.model.add(obj);
    obj.position.set(0, 2.05, 0);
    obj.rotation.set(0, rotY, 0);
  }

  drop(scene) {
    const o = this.carrying;
    this.carrying = null;
    if (o) scene.add(o);
    return o;
  }

  animate(dt) {
    const m = this.model;
    m.position.copy(this.pos);
    // while gripping and standing still, turn to face the target
    if (this.gripAim && this.state === 'normal' && Math.hypot(this.vel.x, this.vel.z) < 2) {
      this.facing = lerpAngle(this.facing, Math.atan2(this.gripAim.pos.x - this.pos.x, this.gripAim.pos.z - this.pos.z), 1 - Math.exp(-10 * dt));
    }
    m.rotation.y = this.facing;
    this.applyDeath(dt);
    if (this.rig) {
      this.landT = Math.max(0, this.landT - dt);
      this.rig.update(dt, {
        state: this.state, onGround: this.onGround, vy: this.vel.y, speed: Math.hypot(this.vel.x, this.vel.z),
        climbing: this.state === 'climb' ? this.climbDir : 0, climbSpeed: this.climbSpeed || 8, climbPhase: this.climbPhase || 0, carrying: !!this.carrying, pushing: this.pushing > 0, landT: this.landT,
        gripAim: this.gripAim, riding: this.riding, hangDrop: this.hangDrop, sneak: this.sneak,
      });
      return;
    }
    const k = 1 - Math.exp(-dt * 18);

    if (this.state === 'climb') {
      const s = Math.sin(this.climbT);
      this.armL.rotation.x = -2.7 + s * 0.45; this.armR.rotation.x = -2.7 - s * 0.45;
      this.legL.rotation.x = -0.5 + s * 0.4; this.legR.rotation.x = -0.5 - s * 0.4;
      this.upper.position.y = 0;
      return;
    }

    const sp = Math.hypot(this.vel.x, this.vel.z);
    let legA = 0, armA = 0;
    if (this.onGround) {
      this.walkT += dt * sp * 1.15;
      const amp = Math.min(1, sp / 9) * 0.85;
      legA = Math.sin(this.walkT) * amp;
      armA = -legA * 0.9;
      this.upper.position.y = Math.abs(Math.sin(this.walkT)) * 0.05 * Math.min(1, sp / 9) + Math.sin(performance.now() * 0.003) * 0.008;
    } else {
      this.upper.position.y = 0;
    }
    this.legL.rotation.x = lerp(this.legL.rotation.x, this.onGround ? legA : 0.5, k);
    this.legR.rotation.x = lerp(this.legR.rotation.x, this.onGround ? -legA : -0.35, k);
    if (this.carrying) {
      this.armL.rotation.x = lerp(this.armL.rotation.x, -2.9, k);
      this.armR.rotation.x = lerp(this.armR.rotation.x, -2.9, k);
    } else {
      this.armL.rotation.x = lerp(this.armL.rotation.x, this.onGround ? armA : -0.8, k);
      this.armR.rotation.x = lerp(this.armR.rotation.x, this.onGround ? -armA : -0.8, k);
    }
  }
}
