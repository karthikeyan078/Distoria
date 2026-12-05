// Liyan's skinned character, built from assets/character/liyan.js (converted from Asset/Character/*.fbx).
// If the asset isn't present the game falls back to the code-built Liyan.
// Animation clips available (file names in Asset/Character/Animation):
//   idle, walk, run, jump_start, jump_air, land, climb_up, climb_idle, climb_mount, push, carry_idle, carry_walk,
//   pick_up, press_button, read, hit_reaction, respawn, wake_up, looking_around, celebrate,
//   siphon, pour, beam_pull, hang_drop, fall_loop, plane_ride, electrocuted, knockdown, getup, sneak, put_down,
//   turn_key, shiver, wear_suit
function b64ToTyped(b64, Type) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}

// Skin, cloth and hair textures, shared by every body part (made from the pictures inside SKM_Liyan.fbx).
let liyanMaps = null;
function liyanTextures(D) {
  if (liyanMaps) return liyanMaps;
  const loader = new THREE.TextureLoader();
  const get = (file, color, backup) => {
    // if the file can't be loaded, use the small copy stored with the model
    const t = loader.load('assets/character/' + file, undefined, undefined, () => {
      if (backup) { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = backup; }
    });
    if (color) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  };
  const small = (alpha) => (D.meshes.find((m) => m.map && !!m.alpha === alpha) || {}).map;
  return liyanMaps = { body: get('body.jpg', true, small(false)), hair: get('hair.webp', true, small(true)), normal: get('normal.jpg'), rough: get('rough.jpg') };
}

// The model is stored as loose triangles. Corners that touch share one normal, so the surface looks round, not faceted.
function smoothNormals(pos) {
  const n = pos.length / 3, out = new Float32Array(pos.length), ids = new Uint32Array(n), seen = new Map(), sum = [];
  for (let i = 0; i < n; i++) {
    const k = (Math.round(pos[i * 3] * 200) * 100000 + Math.round(pos[i * 3 + 1] * 200)) * 10000 + Math.round(pos[i * 3 + 2] * 200);
    let id = seen.get(k);
    if (id === undefined) { id = seen.size; seen.set(k, id); sum.push(0, 0, 0); }
    ids[i] = id;
  }
  for (let i = 0; i < n; i += 3) {
    const a = i * 3, b = a + 3, c = a + 6;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const j = ids[i + k] * 3; sum[j] += x; sum[j + 1] += y; sum[j + 2] += z; }
  }
  for (let i = 0; i < n; i++) {
    const j = ids[i] * 3, l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1;
    out[i * 3] = sum[j] / l; out[i * 3 + 1] = sum[j + 1] / l; out[i * 3 + 2] = sum[j + 2] / l;
  }
  return out;
}

// shape(positions, partName): optional, changes the body before it is built (used for Peter)
function buildLiyanRig(shape) {
  const D = window.DISTORIA_LIYAN;
  if (!D) return null;
  const root = new THREE.Group();
  root.name = 'LiyanRig';

  // skeleton
  const bones = D.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.n;
    bone.position.fromArray(b.t); bone.quaternion.fromArray(b.q); bone.scale.fromArray(b.s);
    return bone;
  });
  D.bones.forEach((b, i) => {
    if (b.p >= 0) bones[b.p].add(bones[i]);
    else {
      const holder = new THREE.Object3D();
      new THREE.Matrix4().fromArray(b.w).decompose(holder.position, holder.quaternion, holder.scale);
      holder.add(bones[i]);
      root.add(holder);
    }
  });

  // meshes (one per body part, each with its own partial skeleton over the shared bones)
  const maps = liyanTextures(D);
  const meshes = [];
  for (const m of D.meshes) {
    const g = new THREE.BufferGeometry();
    const pos = b64ToTyped(m.pos, Float32Array);
    if (shape) shape(pos, m.name);
    if (/Shirt/.test(m.name)) { // the part hidden under the jacket would poke through it when he moves
      for (let i = 0; i < pos.length; i += 9) if (pos[i + 1] < 147 && (pos[i + 2] < 3 || Math.abs(pos[i]) > 8.5)) for (let k = 3; k < 9; k++) pos[i + k] = pos[i + k % 3];
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(b64ToTyped(m.uv, Float32Array), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(b64ToTyped(m.si, Uint8Array), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(b64ToTyped(m.sw, Uint8Array), 4, true));
    if (m.idx) g.setIndex(new THREE.BufferAttribute(b64ToTyped(m.idx, m.idx32 ? Uint32Array : Uint16Array), 1));
    if (m.idx) g.computeVertexNormals();
    else g.setAttribute('normal', new THREE.BufferAttribute(smoothNormals(pos), 3));
    const mat = new THREE.MeshStandardMaterial(m.alpha
      ? { map: maps.hair, roughness: 0.55, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }
      : { map: maps.body, normalMap: maps.normal, roughnessMap: maps.rough, roughness: 1 });
    const sm = new THREE.SkinnedMesh(g, mat);
    sm.name = m.name;
    new THREE.Matrix4().fromArray(m.matrixWorld).decompose(sm.position, sm.quaternion, sm.scale);
    const skel = new THREE.Skeleton(m.invBones.map((i) => bones[i]), m.inv.map((a) => new THREE.Matrix4().fromArray(a)));
    sm.bind(skel, new THREE.Matrix4().fromArray(m.bind));
    sm.castShadow = true;
    sm.frustumCulled = false;
    root.add(sm);
    meshes.push(sm);
  }
  root.scale.setScalar(D.unit === 'cm' ? 0.01 : 1);

  // clips
  const clips = {};
  for (const c of D.clips) {
    const tracks = c.tracks.map((t) => {
      const name = bones[t.b].name;
      const times = b64ToTyped(t.t, Float32Array);
      if (t.k === 'q') {
        const raw = b64ToTyped(t.v, Int16Array);
        const v = new Float32Array(raw.length);
        for (let i = 0; i < raw.length; i++) v[i] = raw[i] / 32767;
        return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, v);
      }
      return new THREE.VectorKeyframeTrack(`${name}.position`, times, b64ToTyped(t.v, Float32Array));
    });
    clips[c.name] = new THREE.AnimationClip(c.name, c.d, tracks);
  }
  const anim = new LiyanAnimator(root, clips, bones);
  anim.climbRise = extractRise(clips.climb_up);
  return anim;
}

// climb_up has the climb baked in (hips rise ~111 cm per cycle). Pull that rise out of the clip so it plays
// in place, and return it so the game can move Liyan by exactly that much: hands stay locked on the cable.
function extractRise(clip) {
  if (!clip) return null;
  const tr = clip.tracks.find((t) => /hips.position$/i.test(t.name));
  if (!tr) return null;
  const v = tr.values, y0 = v[1];
  const rise = new Float32Array(tr.times.length);
  for (let i = 0; i < rise.length; i++) { rise[i] = v[i * 3 + 1] - y0; v[i * 3 + 1] = y0; }
  const total = rise[rise.length - 1];
  if (total < 5) return null; // not a root-motion climb
  return { times: tr.times, rise, total, dur: clip.duration };
}

// Find a clip's hips-height curve so jumps and landings can start on the real takeoff/contact frames.
function hipsCurve(clip) {
  const tr = clip.tracks.find((t) => /hips.position$/i.test(t.name));
  if (!tr) return null;
  const ys = [];
  for (let i = 1; i < tr.values.length; i += 3) ys.push(tr.values[i]);
  return { times: tr.times, ys };
}

// which clip each Phase Grip action plays while Liyan stands still (the arms are still aimed by applyGrip)
const GRIP_CLIP = { siphon: 'siphon', hot: 'siphon', pour: 'pour', beam: 'beam_pull' };

// Cross-fading state machine for Liyan's clips.
class LiyanAnimator {
  constructor(root, clips, bones) {
    this.root = root; this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const [n, c] of Object.entries(clips)) this.actions[n] = this.mixer.clipAction(c);
    this.current = null; this.currentName = '';
    this.oneShot = null;
    const find = (suffix) => bones.find((b) => b.name.endsWith(suffix));
    this.bone = {
      lArm: find('LeftArm'), lFore: find('LeftForeArm'), lHand: find('LeftHand'),
      rArm: find('RightArm'), rFore: find('RightForeArm'), rHand: find('RightHand'), spine: find('Spine1'),
    };
    // jump_start: begin at the deepest crouch (the push-off), so the body leaves the ground with the physics
    this.takeoff = 0;
    const js = clips.jump_start && hipsCurve(clips.jump_start);
    if (js) {
      let mi = 0; const lim = Math.floor(js.ys.length * 0.8);
      for (let i = 0; i < lim; i++) if (js.ys[i] < js.ys[mi]) mi = i;
      this.takeoff = js.times[mi];
    }
    // land: play through the impact squash plus a short recovery
    this.landDur = 0.3;
    const ld = clips.land && hipsCurve(clips.land);
    if (ld) {
      let mi = 0; const lim = Math.floor(ld.ys.length * 0.6);
      for (let i = 0; i < lim; i++) if (ld.ys[i] < ld.ys[mi]) mi = i;
      this.landDur = clamp(ld.times[mi] + 0.18, 0.22, 0.6);
    }
    this.aimW = 0; this.lean = 0;
    this.play('idle', 0);
  }

  has(name) { return !!this.actions[name]; }

  play(name, fade = 0.2, timeScale = 1, once = false, start = 0) {
    const a = this.actions[name];
    if (!a) return;
    if (this.currentName === name) { a.timeScale = timeScale; return; }
    a.reset();
    a.time = start;
    a.timeScale = timeScale;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.setEffectiveWeight(1);
    if (this.current && fade > 0) a.crossFadeFrom(this.current, fade, false);
    else if (this.current) this.current.stop();
    a.play();
    this.current = a; this.currentName = name;
  }

  // A one-shot action (press a button, read a note…) that plays for `dur` seconds, then hands back control.
  // start: where in the clip to begin (seconds). air: keep playing while in the air.
  action(name, dur, timeScale = 1, start = 0, air = false) {
    if (!this.has(name)) return false;
    this.oneShot = { name, t: dur, air };
    this.currentName = '';
    this.play(name, 0.15, timeScale, true, start);
    return true;
  }

  update(dt, s) {
    if (this.oneShot) {
      this.oneShot.t -= dt;
      // walking away or jumping cancels a one-shot
      if (this.oneShot.t <= 0 || (s.state === 'normal' && (s.speed > 2 || (!s.onGround && !this.oneShot.air)))) this.oneShot = null;
    }
    if (!this.oneShot) {
      let name = 'idle', ts = 1, start = 0, once = false, fade = 0.2;
      const grip = s.gripAim && s.speed < 2 && s.onGround && s.state === 'normal' && GRIP_CLIP[s.gripAim.mode];
      if (s.riding && this.has('plane_ride')) { name = 'plane_ride'; fade = 0.3; }
      else if (s.state === 'climb' && this.climbRise) {
        name = 'climb_up'; ts = 0; fade = 0.12;
      } else if (s.state === 'climb') {
        name = s.climbing ? 'climb_up' : 'climb_idle';
        ts = s.climbing ? Math.sign(s.climbing) * s.climbSpeed / 2.5 : 1;
      } else if (s.state === 'frozen') name = s.carrying ? 'carry_idle' : 'idle';
      else if (!s.onGround) {
        if (s.hangDrop && this.has('hang_drop')) { name = 'hang_drop'; start = 1; once = true; fade = 0.1; }
        else if (s.vy < -18 && this.has('fall_loop')) { name = 'fall_loop'; fade = 0.35; } // only a real drop falls this fast
        else if (s.vy > 1.5) { name = 'jump_start'; start = this.takeoff; once = true; fade = 0.05; ts = 1.25; }
        else { name = 'jump_air'; fade = 0.25; }
      } else if (s.landT > 0) { name = 'land'; once = true; fade = 0.06; ts = 1.2; }
      else if (grip && this.has(grip)) { name = grip; fade = 0.25; }
      else if (s.sneak && s.speed <= 10.5 && this.has('sneak')) { name = 'sneak'; ts = s.speed > 0.8 ? clamp(s.speed / 5, 0.6, 1.6) : 0; fade = 0.3; } // standing still = holding the crouch
      else if (s.pushing) { name = 'push'; ts = s.speed < 0.5 ? 0 : clamp(s.speed / 4.5, 0.5, 1.6); }
      else if (s.speed > 10.5) { name = 'run'; ts = clamp(s.speed / 12, 0.8, 1.6); }
      else if (s.speed > 0.8) { name = s.carrying ? 'carry_walk' : 'walk'; ts = clamp(s.speed / 6, 0.6, 1.8); }
      else name = s.carrying ? 'carry_idle' : 'idle';
      this.play(name, fade, ts, once, start);
    }
    if (s.state === 'climb' && this.climbRise && this.currentName === 'climb_up') {
      const d = this.climbRise.dur;
      this.actions.climb_up.time = ((s.climbPhase % d) + d) % d;
    }
    this.mixer.update(dt);
    this.applyCarry(dt, s);
    this.applyGrip(dt, s);
  }

  // Carrying: both arms reach straight up and hold the item over his head (the carry clips only bend the arms in front).
  applyCarry(dt, s) {
    this.carryW = clamp((this.carryW || 0) + (s.carrying && !s.gripAim && s.state !== 'climb' ? dt * 6 : -dt * 6), 0, 1);
    if (this.carryW <= 0.001 || !this.root.parent) return;
    const body = this.root.parent, b = this.bone;
    body.updateMatrixWorld(true);
    for (const [arm, fore, hand, x] of [[b.lArm, b.lFore, b.lHand, 0.16], [b.rArm, b.rFore, b.rHand, -0.16]]) {
      if (!arm) continue;
      const target = body.localToWorld(new V3(x, 2.3, 0.04)), sp = arm.getWorldPosition(new V3());
      const want = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), target.sub(sp).normalize());
      arm.quaternion.slerp(arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want), this.carryW);
      if (fore) fore.quaternion.slerp(new THREE.Quaternion(), this.carryW * 0.9);
      if (hand) hand.quaternion.slerp(new THREE.Quaternion(), this.carryW * 0.7);
      arm.updateMatrixWorld(true);
    }
  }

  // Phase Grip pose layered on top of the clip: arm(s) reach toward the target, the body leans.
  applyGrip(dt, s) {
    const aim = s.gripAim;
    this.aimW = clamp(this.aimW + (aim ? dt * 7 : -dt * 5), 0, 1);
    const leanTarget = aim ? (aim.mode === 'siphon' || aim.mode === 'beam' ? -0.14 : aim.mode === 'pour' ? 0.12 : -0.06) : 0;
    this.lean += (leanTarget - this.lean) * Math.min(1, dt * 8);
    this.root.rotation.x = this.lean;
    if (this.aimW <= 0.001 || !this.lastAim && !aim) return;
    if (aim) this.lastAim = aim;
    const target = (aim || this.lastAim).pos;
    this.root.updateMatrixWorld(true);
    const reach = (arm, fore, hand) => {
      if (!arm) return;
      const sp = arm.getWorldPosition(new V3());
      const d = target.clone().sub(sp).normalize();
      const want = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d);
      const local = arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want);
      arm.quaternion.slerp(local, this.aimW);
      if (fore) fore.quaternion.slerp(new THREE.Quaternion(), this.aimW * 0.85);
      if (hand) hand.quaternion.slerp(new THREE.Quaternion(), this.aimW * 0.6);
    };
    const b = this.bone;
    reach(b.lArm, b.lFore, b.lHand);
    if ((aim || this.lastAim).two) reach(b.rArm, b.rFore, b.rHand);
    if (!aim && this.aimW <= 0.001) this.lastAim = null;
  }

  // cumulative rise (cm) at a climb phase (seconds of clip time, may span many cycles, may be negative)
  climbRiseAt(phase) {
    const R = this.climbRise;
    const cyc = Math.floor(phase / R.dur), f = phase - cyc * R.dur;
    const t = R.times, r = R.rise;
    let i = 0;
    while (i < t.length - 2 && t[i + 1] < f) i++;
    const k = clamp((f - t[i]) / Math.max(1e-6, t[i + 1] - t[i]), 0, 1);
    return cyc * R.total + r[i] + (r[i + 1] - r[i]) * k;
  }

  handPos(out) {
    if (!this.bone.lHand) return null;
    this.root.updateMatrixWorld(true);
    return this.bone.lHand.getWorldPosition(out || new V3());
  }
}
