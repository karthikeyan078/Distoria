// Liyan's skinned character, built from assets/character/liyan.js (converted from Asset/Character/*.fbx).
// If the asset isn't present the game falls back to the code-built Liyan.
// Animation clips available (file names in Asset/Character/Animation):
//   idle, walk, run, jump_start, jump_air, land, climb_up, climb_idle, climb_mount, push, carry_idle, carry_walk,
//   pick_up, press_button, read, hit_reaction, respawn, wake_up, looking_around, celebrate
function b64ToTyped(b64, Type) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}

function buildLiyanRig() {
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
  const loader = new THREE.TextureLoader();
  const meshes = [];
  for (const m of D.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b64ToTyped(m.pos, Float32Array), 3));
    if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(b64ToTyped(m.uv, Float32Array), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(b64ToTyped(m.si, Uint8Array), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(b64ToTyped(m.sw, Uint8Array), 4, true));
    if (m.idx) g.setIndex(new THREE.BufferAttribute(b64ToTyped(m.idx, m.idx32 ? Uint32Array : Uint16Array), 1));
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.05 });
    if (m.map) {
      mat.map = loader.load(m.map);
      mat.map.encoding = THREE.sRGBEncoding;
    } else mat.color.setHex(m.color);
    if (m.alpha) { mat.alphaTest = 0.4; mat.side = THREE.DoubleSide; }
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
  action(name, dur, timeScale = 1) {
    if (!this.has(name)) return;
    this.oneShot = { name, t: dur };
    this.currentName = '';
    this.play(name, 0.15, timeScale, true);
  }

  update(dt, s) {
    if (this.oneShot) {
      this.oneShot.t -= dt;
      // walking away or jumping cancels a one-shot
      if (this.oneShot.t <= 0 || (s.state === 'normal' && (s.speed > 2 || !s.onGround))) this.oneShot = null;
    }
    if (!this.oneShot) {
      let name = 'idle', ts = 1, start = 0, once = false, fade = 0.2;
      if (s.state === 'climb' && this.climbRise) {
        name = 'climb_up'; ts = 0; fade = 0.12;
      } else if (s.state === 'climb') {
        name = s.climbing ? 'climb_up' : 'climb_idle';
        ts = s.climbing ? Math.sign(s.climbing) * s.climbSpeed / 2.5 : 1;
      } else if (s.state === 'frozen') name = s.carrying ? 'carry_idle' : 'idle';
      else if (!s.onGround) {
        if (s.vy > 1.5) { name = 'jump_start'; start = this.takeoff; once = true; fade = 0.05; ts = 1.25; }
        else { name = 'jump_air'; fade = 0.25; }
      } else if (s.landT > 0) { name = 'land'; once = true; fade = 0.06; ts = 1.2; }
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
    this.applyGrip(dt, s);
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
