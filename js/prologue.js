// The opening film: what happened before the game starts. Full-size people in the real office, told by Liyan.
// Each scene has its own camera cuts, music and a few spoken lines with silence between them.
class Prologue {
  constructor(level) {
    this.L = level; this.i = -1; this.t = 0;
    const S = level.scene, P = level.player;
    this.look = new FilmLook(level.renderer);
    this.liyan = { g: P.model, rig: P.rig };
    this.peter = this.buildPeter();
    this.duck = Props.duck().shade(8, 9, [0, 0.2, 0]).build({ cast: false });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 5), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    // the sky at sunrise, over the night window
    const sky = Tex.make(1024, 512, (g, w, h) => {
      const c = g.createLinearGradient(0, 0, 0, h);
      c.addColorStop(0, '#3b4a86'); c.addColorStop(0.45, '#e08a5a'); c.addColorStop(0.8, '#ffd08a');
      g.fillStyle = c; g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(620, 370, 10, 620, 370, 330);
      r.addColorStop(0, '#fffbe6'); r.addColorStop(0.16, '#fff0b8'); r.addColorStop(1, 'rgba(255,170,80,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.fillStyle = '#4a2f3c'; const n = seeded(5);
      for (let x = 0; x < w; x += 60) { const t = 60 + n() * 170; g.fillRect(x, h - t, 52 + n() * 16, t); }
    });
    this.dawn = new THREE.Mesh(new THREE.PlaneGeometry(320, 170), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(1.6, 1.5, 1.4), fog: false }));
    this.dawn.position.set(0, 185, -58.6);
    for (const o of [this.peter.g, this.duck, this.beam, this.dawn]) { o.visible = false; S.add(o); }
    this.scenes = this.buildScenes();
  }

  // Peter: older, with a broader jaw, a beard, glasses, brown hair and a white lab coat.
  buildPeter() {
    const g = new THREE.Group(), jaw = (y) => Math.exp(-Math.pow((y - 156) / 4.5, 2));
    const rig = buildLiyanRig((p, part) => {
      if (!/Body|Hair|lash/.test(part)) return;
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 148 && Math.abs(p[i]) < 14) {
        const y = p[i + 1];
        p[i] *= 1 + 0.1 * jaw(y);
        if (p[i + 2] > 12.6) p[i + 2] += (p[i + 2] - 12.6) * 0.28 * Math.exp(-Math.pow((y - 162) / 3, 2)); // longer nose
      }
    });
    if (!rig) return { g, rig };
    const dye = { Suit: [0xeef2f4, 7], Pants: [0x8d7a63, 3.2], Tie: [0x8f2f2a, 4], Shirt: [0xdde6ee, 5] };
    rig.root.traverse((o) => {
      if (!o.isMesh) return;
      const part = o.name.split('_')[1], m = o.material;
      if (dye[part]) { // re-dye the cloth, keeping its folds and seams
        const c = new THREE.Color(dye[part][0]).convertSRGBToLinear(), k = dye[part][1].toFixed(1);
        m.onBeforeCompile = (s) => {
          s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
            diffuseColor.rgb = vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}) * clamp(0.45 + sqrt(dot(diffuseColor.rgb, vec3(0.33))) * ${k} * 0.35, 0.3, 1.15);`);
        };
        m.customProgramCacheKey = () => 'dye' + part;
      }
      if (part === 'Hair') m.color.setRGB(3.4, 2.3, 1.5);
      if (part === 'Body') { // beard
        const P = o.geometry.attributes.position, col = new Float32Array(P.count * 3).fill(1);
        for (let i = 0; i < P.count; i++) {
          const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i);
          if (y < 149 || y > 166 || x > 10 || z < 1) continue;
          const top = x < 2.6 ? 160.2 : lerp(157.6, 164, smooth(clamp((x - 3.2) / 4, 0, 1)));
          let k = smooth(clamp((top - y) / 1.4, 0, 1)) * smooth(clamp((y - 150.5) / 2.5, 0, 1));
          k *= smooth(clamp(Math.hypot(x / 2.7, (y - 158) / 0.95) * 2 - 1.6, 0, 1)); // not on the lips
          const n = k * (0.72 + 0.12 * Math.sin(x * 9 + y * 7));
          col[i * 3] = 1 - n * 0.72; col[i * 3 + 1] = 1 - n * 0.83; col[i * 3 + 2] = 1 - n * 0.88;
        }
        o.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
        m.vertexColors = true;
      }
    });
    // glasses, placed on the face of the unposed model and then fixed to the head
    const D = window.DISTORIA_LIYAN, head = D.bones.findIndex((b) => /Head$/.test(b.n)), body = D.meshes.find((m) => /Body/.test(m.name));
    const bone = rig.root.getObjectByName(D.bones[head].n), spec = new THREE.Group();
    const frame = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.6 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfdcff, roughness: 0.02, metalness: 0.6, transparent: true, opacity: 0.14, depthWrite: false });
    const add = (geo, mat, x, y, z, ry = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.y = ry; spec.add(q); };
    for (const s of [-1, 1]) {
      add(new THREE.TorusGeometry(2.5, 0.2, 10, 40), frame, s * 3.25, 164.8, 13.3, s * 0.16);
      add(new THREE.CircleGeometry(2.4, 32), glass, s * 3.25, 164.8, 13.3, s * 0.16);
      add(new THREE.BoxGeometry(0.25, 0.4, 12), frame, s * 6.9, 165.4, 7, s * -0.13);
    }
    add(new THREE.BoxGeometry(1.8, 0.3, 0.3), frame, 0, 165.3, 13.6);
    new THREE.Matrix4().fromArray(body.inv[body.invBones.indexOf(head)]).decompose(spec.position, spec.quaternion, spec.scale);
    bone.add(spec);
    g.add(rig.root);
    return { g, rig };
  }

  // ----- actors -----
  put(a, x, z, facing, size = 97) {
    a.g.visible = true;
    a.g.position.set(x, 0, z); a.g.rotation.set(0, facing, 0); a.g.scale.setScalar(size);
  }
  play(a, clip, speed = 1, start = 0, once = false) { if (a.rig) { a.rig.oneShot = null; a.rig.currentName = ''; a.rig.play(clip, 0.3, speed, once, start); } }
  head(a) {
    if (!a.rig) return a.g.position.clone().add(new V3(0, a.g.scale.x * 1.65, 0));
    a.bone = a.bone || a.rig.root.getObjectByProperty('isBone', true) && (() => { let h; a.rig.root.traverse((o) => { if (o.isBone && /Head$/.test(o.name)) h = o; }); return h; })();
    return a.bone.getWorldPosition(new V3()).add(new V3(0, a.g.scale.x * 0.07, 0));
  }
  // along a path of [x, z] points at walking speed; true when there
  walk(a, pts, t) {
    let d = t * 75;
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], len = Math.hypot(x1 - x0, z1 - z0);
      if (d < len) {
        a.g.position.set(lerp(x0, x1, d / len), 0, lerp(z0, z1, d / len));
        const to = Math.atan2(x1 - x0, z1 - z0);
        a.g.rotation.y = t < 0.1 ? to : lerpAngle(a.g.rotation.y, to, 0.08);
        return false;
      }
      d -= len;
    }
    const [x, z] = pts[pts.length - 1];
    a.g.position.set(x, 0, z);
    return true;
  }
  shoot(from, to, r) {
    const b = this.beam, d = to.clone().sub(from);
    b.visible = true;
    b.position.copy(from).addScaledVector(d, 0.5);
    b.scale.set(r, d.length(), r);
    b.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
  }
  at(t, fn) { const k = this.i + ':' + t; if (this.t >= t && !this.done.has(k)) { this.done.add(k); fn(); } }

  // ----- camera: slow move between two places, a lens (fov), and what is in focus -----
  // c: { from, to, look, look2, fov, focus, focus2, rack: [start, length], blur }
  shot(c, t, len) {
    const cam = this.L.camera, v = (p) => (Array.isArray(p) ? new V3(...p) : p);
    const r = Math.min(t / len, 1.2), k = r < 1 ? r * r * (3 - 2 * r) * 0.35 + r * 0.65 : r, far = v(c.from).distanceTo(v(c.look)), T = this.clock;
    cam.position.copy(v(c.from)).lerp(v(c.to), k);
    // a hand-held camera is never perfectly still
    cam.position.x += (Math.sin(T * 0.9) + Math.sin(T * 1.7 + 1) * 0.5) * far * 0.0016;
    cam.position.y += (Math.sin(T * 1.1 + 2) + Math.sin(T * 2.1) * 0.4) * far * 0.0014;
    const aim = v(c.look).clone().lerp(v(c.look2 || c.look), smooth(clamp(k, 0, 1)));
    cam.lookAt(aim);
    cam.rotateZ((c.roll || 0) + Math.sin(T * 0.6) * 0.002);
    this.lens(c.fov);
    const u = c.rack ? smooth(clamp((t - c.rack[0]) / c.rack[1], 0, 1)) : 0, dist = (p) => cam.position.distanceTo(v(p));
    this.look.focus = c.focus2 ? lerp(dist(c.focus), dist(c.focus2), u) : dist(c.focus || aim);
    this.look.blur = c.blur ?? 1;
  }
  lens(fov) { const c = this.L.camera; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } }
  // lights: key and rim are [x, y, z, power, colour]
  lit(key, rim, power = 1.5) { this.key = key; this.rim = rim; this.power = power; }

  // say: [when, who, line]. A line never interrupts the one before it. music: see Score in audio.js.
  buildScenes() {
    const L = this.L, W = L.world, { peter, liyan, duck } = this;
    const core = new V3(36, 84, -38), COOL = 0x8fb8ff, WARM = 0xffb070, PURPLE = 0xb48cff, GREEN = 0x7affc0;
    const until = (t, cuts) => { let from = 0; for (const [end, fn] of cuts) { if (t < end || end === cuts[cuts.length - 1][0]) { fn(t - from, end - from); return; } from = end; } };
    return [
      { // the office at night: a slow tour that ends at the secret machine
        min: 25, fadeIn: 3.5,
        say: [[4, 'LIYAN', 'Every night, this office goes quiet.'], [8.8, 'LIYAN', 'Everyone goes home.'], [12.8, 'LIYAN', 'But someone here has a secret.'], [20.5, 'LIYAN', 'And it never sleeps.']],
        music: [[0, 'pad', [55, 82.4, 110, 130.8], 13], [3, 'piano', 659.3], [4.5, 'piano', 523.3], [6, 'piano', 493.9], [9, 'piano', 440], [10, 'pad', [43.65, 87.3, 130.8, 174.6], 12], [13, 'piano', 523.3], [14.5, 'piano', 440], [17, 'pad', [36.7, 73.4, 110, 174.6], 11], [18.5, 'piano', 349.2], [20, 'piano', 329.6], [22, 'boom']],
        start: () => { L.screen.setState('code'); },
        run: (t) => until(t, [
          [7.8, (u, n) => { this.shot({ from: [-30, 205, -10], to: [-10, 165, 150], look: [10, 200, -60], look2: [10, 120, -60], fov: 42, blur: 0.4 }, u, n); this.lit([-60, 120, 60, 0.3, COOL], [0, 110, 10, 0.5, 0x7cc4ff], 1.2); }],
          [12, (u, n) => { this.shot({ from: [250, 168, 420], to: [120, 160, 420], look: [40, 112, 120], look2: [-10, 112, 120], fov: 42, focus: [40, 110, 230], blur: 0.5 }, u, n); this.lit([60, 190, 300, 0.7, COOL], [0, 120, 20, 0.8, 0x7cc4ff], 2); }],
          [17, (u, n) => { this.shot({ from: [-205, 168, 300], to: [-222, 160, 276], look: [-348, 172, 272], look2: [-348, 164, 268], fov: 46, blur: 0.8 }, u, n); this.lit([-270, 210, 300, 0.9, COOL], [-280, 120, 210, 0.7, WARM], 1.2); }],
          [25, (u, n) => { this.shot({ from: [66, 100, 50], to: [56, 86, 2], look: [20, 78, 0], look2: core, fov: 34, focus: [40, 76, 4], focus2: core, rack: [3.5, 2.5], blur: 1.4 }, u, n); this.lit([60, 110, 20, 0.35, COOL], [10, 100, -30, 0.35, WARM], 1.5 + u * 0.22 + Math.sin(t * 3) * 0.4); }],
        ]),
      },
      { // the project: it makes things small, and big again
        min: 16.5,
        say: [[0.8, 'LIYAN', 'It’s a machine.'], [3.4, 'LIYAN', 'It can make anything small.'], [10.2, 'LIYAN', 'And it can bring it back.']],
        music: [[0, 'pad', [55, 110, 164.8, 220], 11], [5, 'riser', 1.6], [6.6, 'boom'], [9, 'pad', [65.4, 130.8, 196, 329.6], 9], [12.6, 'piano', 784], [13.8, 'piano', 659.3], [15, 'piano', 523.3]],
        start: () => { duck.visible = true; duck.position.set(20, 75, -14); duck.rotation.y = 0.45; },
        run: (t) => {
          const k = smooth(clamp((t - 6.6) / 2, 0, 1)) - smooth(clamp((t - 12.6) / 2, 0, 1)), s = lerp(1.5, 0.12, k), d = new V3(20, 75 + 2.6 * s, -14);
          const fire = (t > 6.4 && t < 8.8) || (t > 12.4 && t < 14.8);
          duck.scale.setScalar(s); duck.position.y = 75 - 0.12 * s;
          this.at(6.4, () => Sound.beam()); this.at(12.4, () => Sound.beam());
          if (t < 3.2) this.shot({ from: [54, 88, -6], to: [47, 87, -14], look: core, fov: 30, focus: core, blur: 1.4, roll: -0.03 }, t, 3.2);
          else this.shot({ from: [23, 82, 15], to: [21.5, 77.8, 0], look: [24, 80, -18], look2: [22, 77, -14], fov: 34, focus: d, blur: 1.5 }, t - 3.2, 13);
          this.lit([8, 92, 4, 0.35, WARM], [40, 92, -30, 0.3, PURPLE], fire ? 3.5 : 1.6);
          if (fire) this.shoot(core, d, 0.35 + Math.sin(t * 40) * 0.1); else this.beam.visible = false;
        },
      },
      { // Peter
        min: 24,
        say: [[1.5, 'LIYAN', 'This is Peter. We work together.'], [5.6, 'LIYAN', 'He built it, all alone, at night.'], [9.6, 'PETER', 'Test nineteen. It works... But it isn’t safe. Not yet.'], [18.2, 'LIYAN', 'That night, Peter went home. And he left it running.']],
        music: [[0, 'pad', [43.65, 87.3, 130.8, 220], 13], [1, 'piano', 440], [2.4, 'piano', 523.3], [5.5, 'piano', 493.9], [11.5, 'pad', [36.7, 73.4, 146.8, 174.6], 14], [17, 'piano', 349.2], [20, 'piano', 329.6], [21.2, 'heart'], [22.5, 'heart']],
        start: () => { duck.visible = false; this.put(peter, 40, 66, Math.PI); this.play(peter, 'press_button', 0.06, 0.35); },
        run: (t) => {
          const h = this.head(peter);
          if (t > 17) { this.at(17, () => { this.put(peter, 44, 72, 0); this.play(peter, 'walk', 0.6); }); this.walk(peter, [[44, 72], [200, 205], [335, 285]], t - 16.5); }
          until(t, [
            [5.2, (u, n) => { this.shot({ from: [178, 142, 4], to: [150, 138, 8], look: [36, 126, 22], fov: 40, focus: core, focus2: h, rack: [1.4, 1.8], blur: 1.3 }, u, n); this.lit([26, 120, -20, 1.5, PURPLE], [90, 190, 110, 1.2, COOL], 3.5); }],
            [9.5, (u, n) => {
              this.at(5.2, () => { this.play(peter, 'idle', 0.4); if (peter.rig) peter.rig.mixer.update(0.5); });
              this.shot({ from: [h.x - 14, h.y - 8, h.z - 54], to: [h.x - 9, h.y - 6, h.z - 46], look: [h.x - 3, h.y - 2.5, h.z], fov: 33, focus: [h.x, h.y, h.z - 8], blur: 1.6 }, u, n);
              this.lit([h.x - 26, h.y - 18, h.z - 34, 1.1 + Math.sin(t * 3) * 0.1, PURPLE], [h.x + 34, h.y + 24, h.z + 26, 1.8, COOL], 3);
            }],
            [17, (u, n) => { // over his shoulder, to the machine
              this.shot({ from: [h.x + 40, h.y + 12, h.z + 56], to: [h.x + 42, h.y + 6, h.z + 46], look: [38, 108, -30], fov: 36, focus: h, focus2: core, rack: [1, 1.6], blur: 1.3 }, u, n);
              this.lit([h.x + 30, h.y + 30, h.z + 40, 0.9, COOL], [h.x - 20, h.y - 30, h.z - 50, 1.2, PURPLE], 3 + Math.sin(t * 6) * 0.6);
            }],
            [20.6, (u, n) => { this.shot({ from: [-4, 128, 10], to: [6, 126, 20], look: [100, 130, 110], look2: [170, 132, 185], fov: 36, focus: h, blur: 1.2 }, u, n); this.lit([60, 190, 60, 0.9, COOL], [250, 200, 250, 1.8, GREEN], 2); }],
            [24, (u, n) => { this.shot({ from: [66, 86, 2], to: [54, 85, -10], look: [35, 85, -38], fov: 30, focus: core, blur: 1.5, roll: -0.03 }, u, n); this.lit([60, 100, 0, 0.35, COOL], [10, 100, -30, 0.5, WARM], 2.8 + Math.sin(t * 7) * 1.3); }],
          ]);
        },
      },
      { // Liyan
        min: 15.5,
        say: [[1.2, 'LIYAN', 'And that’s me. Liyan.'], [4.4, 'LIYAN', 'I only wanted to finish my work. I needed his computer for five minutes.'], [12, 'LIYAN', 'Wait... what is that light?']],
        music: [[0, 'pad', [41.2, 82.4, 123.5, 196], 12], [0.8, 'piano', 493.9], [2.2, 'piano', 392], [6, 'piano', 329.6], [10.5, 'pad', [38.9, 77.8, 116.5, 155.6], 8], [11.5, 'riser', 4]],
        start: () => { peter.g.visible = false; this.put(liyan, 230, 235, Math.PI); this.play(liyan, 'walk', 0.6); },
        run: (t) => {
          if (this.walk(liyan, [[230, 235], [200, 205], [62, 92], [40, 72]], t + 0.2)) this.at(0, () => { this.play(liyan, 'idle', 0.5); });
          const h = this.head(liyan);
          if (t > 3.7) liyan.g.rotation.y = Math.PI;
          until(t, [
            [4.2, (u, n) => { this.shot({ from: [-66, 142, -14], to: [-56, 142, -6], look: [h.x, h.y - 12, h.z], fov: 27, focus: h, blur: 1.4 }, u, n); this.lit([40, 170, 60, 1.3, COOL], [230, 210, 190, 1.6, GREEN], 1.5); }],
            [10.5, (u, n) => { this.shot({ from: [h.x - 20, h.y - 3, h.z - 58], to: [h.x - 13, h.y - 2, h.z - 48], look: [h.x - 3, h.y - 2.5, h.z], fov: 33, focus: [h.x, h.y, h.z - 8], blur: 1.6 }, u, n); this.lit([h.x - 30, h.y - 10, h.z - 40, 1.2, 0x8fe6ff], [h.x + 36, h.y + 24, h.z + 26, 1.3, COOL], 1.5); }],
            [15.5, (u, n) => { // behind him: the machine wakes up
              const p = 1.5 + u * 0.7 + (Math.sin(t * 17) > 0.3 ? u * 0.25 : 0);
              this.shot({ from: [h.x + 42, h.y + 12, h.z + 56], to: [h.x + 44, h.y + 3, h.z + 38], look: [38, 110, -30], look2: [37, 98, -36], fov: 36, focus: h, focus2: core, rack: [1, 1.5], blur: 1.3 }, u, n);
              this.lit([h.x + 30, h.y + 30, h.z + 40, 0.8, COOL], [36, 104, -10, 0.5 + u * 0.35, PURPLE], p);
              this.at(12, () => Sound.staticBurst(3, 0.1));
            }],
          ]);
        },
      },
      { // the accident: no words
        min: 9, cut: true, say: [], music: [[0, 'boom'], [0.2, 'pad', [32.7, 65.4, 69.3, 98], 7], [7.4, 'heart'], [8.6, 'heart']],
        start: () => { this.put(liyan, 40, 72, Math.PI); this.play(liyan, 'hit_reaction', 0.5, 0, true); Sound.beam(); Sound.thunder(); L.screen.setState('beam'); L.ui.flash('#dff6ff', 0.9, 40); },
        run: (t) => {
          this.at(0.2, () => L.ui.flash('#dff6ff', 0, 900));
          const k = smooth(clamp((t - 1.2) / 4.4, 0, 1)), size = 97 * Math.pow(1 / 97, Math.pow(k, 1.4)), x = 40, z = lerp(72, 92, k);
          liyan.g.scale.setScalar(size);
          liyan.g.position.z = z;
          // the camera follows him down to the floor
          const c = L.camera, m = smooth(clamp((t - 1.7) / 4.6, 0, 1)), n = smooth(clamp((t - 0.6) / 2, 0, 1)), shake = size > 45 ? 0.9 : 0;
          c.position.set(lerp(170 - t * 2, x + 2.6, m) + Math.sin(t * 43) * shake, lerp(138, 1.5, m) + Math.sin(t * 51) * shake, lerp(70, z + 4.2, m));
          c.lookAt(lerp(38, x, n), lerp(124, size * 0.95 + 14 * size / 97, n), lerp(36, z, n));
          this.lens(lerp(54, 42, m));
          this.look.focus = c.position.distanceTo(new V3(x, size * 0.9, z)); this.look.blur = lerp(0.7, 1.3, m);
          this.lit([x + 10 + size * 0.5, 4 + size * 1.5, z + 6 + size * 0.2, 1.1, 0x9fdcff], [x - 20, 20 + size * 1.4, z - 30, size > 45 ? 2 : 0.4, 0x60b0ff], size > 45 ? 5 : 1.2);
          if (size > 45) this.shoot(core, new V3(x, Math.max(size * 1.2, 84), z - 8), 1.2 + Math.sin(t * 40) * 0.35); else this.beam.visible = false;
          if (size > 5) for (let i = 0; i < 3; i++) L.fx.emit(new V3(x + (Math.random() - 0.5) * size * 0.5, Math.random() * size * 1.8, z + (Math.random() - 0.5) * size * 0.5), new V3(0, size * 0.3, 0), 0x7fe0ff, 0.6);
        },
      },
      { // he wakes up
        min: 14, fadeIn: 2, hold: 1,
        say: [[2.2, 'LIYAN', 'When I opened my eyes, the whole room was giant.'], [7.4, 'LIYAN', 'No... The room was the same.'], [10.8, 'LIYAN', 'I was tiny.']],
        music: [[1, 'pad', [55, 110, 130.8, 164.8], 15], [3, 'piano', 659.3], [5, 'piano', 523.3], [9, 'piano', 440], [11, 'boom'], [11.2, 'piano', 329.6]],
        start: () => { L.screen.setState('off'); this.put(liyan, 14, 132, Math.PI, 1); this.play(liyan, 'wake_up', 0.35, 0, true); },
        run: (t) => {
          const { x, z } = liyan.g.position;
          this.at(6.4, () => this.play(liyan, 'looking_around', 0.7));
          until(t, [
            [7, (u, n) => { this.shot({ from: [x + 3.6, 0.5, z - 2.6], to: [x + 3, 0.9, z - 3.2], look: [x, 0.8, z], look2: [x, 1.4, z], fov: 40, focus: [x, 1, z], blur: 1.2 }, u, n); this.lit([x + 4, 4, z - 5, 0.9, COOL], [x - 5, 5, z + 6, 1.2, 0xbfe0ff], 1.2); }],
            [14, (u, n) => { this.shot({ from: [x - 1, 1.6, z + 3.6], to: [x - 5, 5, z + 26], look: [x, 1.4, z - 2], look2: [x + 4, 22, z - 40], fov: 46, focus: [x, 1.2, z], blur: 0.5 }, u, n); this.lit([x - 3, 5, z + 4, 0.9, COOL], [x + 8, 9, z - 12, 1.2, 0xbfe0ff], 1.2); }],
          ]);
        },
      },
      { // what happens if he fails: the next morning
        min: 16,
        say: [[0.6, 'VOX', 'Warning. At sunrise, this change becomes permanent.'], [6, 'LIYAN', 'If the sun comes up, I stay this small. Forever.'], [11.8, 'LIYAN', 'And nobody will ever find me.']],
        music: [[0, 'pad', [38.9, 77.8, 116.5, 185], 8], [5.2, 'pad', [41.2, 61.7, 123.5, 164.8], 13], [6, 'piano', 493.9], [8, 'piano', 392], [14, 'piano', 329.6], [16, 'piano', 246.9]],
        start: () => { this.play(liyan, 'looking_around', 0.6); },
        run: (t) => {
          if (t < 5.2) {
            this.shot({ from: [-150, 205, 40], to: [-168, 218, 10], look: [-205, 235, -57], fov: 30, blur: 1 }, t, 5.2); // the clock
            this.lit([-170, 240, 0, 0.8, COOL], [-240, 200, -20, 0.6, 0xff5a4a], 1.2);
            return;
          }
          this.at(5.2, () => { this.morning(true); this.put(liyan, 60, 161, 0.4, 1); this.play(liyan, (liyan.rig && liyan.rig.has('shiver')) ? 'shiver' : 'looking_around', 1); this.put(peter, 330, 146, -Math.PI / 2); this.play(peter, 'walk', 0.6); });
          const u = t - 5.2;
          peter.g.position.x = 330 - Math.max(0, u - 3.2) * 72;
          [5.2, 6.06, 6.92, 7.78, 8.64].forEach((s) => this.at(5.2 + s, () => Sound.hit()));
          const quake = u > 5.2 && u < 9.4 ? Math.max(0, 0.14 - ((u - 5.2) % 0.86) * 0.4) * Math.sin(u * 60) : 0;
          this.shot({ from: [61.5, 1 + quake, 167], to: [62.5, 0.8 + quake, 169.5], look: [60.5, 3, 160], look2: [58, 6, 150], fov: 50, focus: [60, 1.2, 161], blur: 0.35 }, u, 12.8);
          this.lit([40, 70, 100, 1.4, 0xffa050], [90, 60, 110, 1, 0xffc890], 1);
        },
      },
      { // the way back
        min: 24, fadeIn: 1.5,
        say: [[1.4, 'LIYAN', 'But there is one way back.'], [4.4, 'LIYAN', 'The machine made me small. It can make me big again.'], [10, 'LIYAN', 'It only needs one file. And that file is locked inside Peter’s computer.'], [17.4, 'LIYAN', 'All the way up there. Before the sun comes up.']],
        music: [[0, 'pad', [43.65, 87.3, 130.8, 220], 9], [2, 'piano', 523.3], [3.5, 'piano', 659.3], [5, 'piano', 784], [8, 'pad', [49, 98, 146.8, 246.9], 9], [10, 'piano', 587.3], [12, 'piano', 493.9], [16, 'pad', [55, 110, 164.8, 261.6], 12], [17, 'piano', 659.3], [18.5, 'piano', 784], [19.4, 'riser', 1.8], [21.2, 'boom'], [21.3, 'piano', 880]],
        start: () => { this.morning(false); peter.g.visible = false; this.put(liyan, 14, 132, Math.PI, 1); this.play(liyan, 'idle', 0.6); },
        run: (t) => {
          const { x, z } = liyan.g.position;
          until(t, [
            [4.2, (u, n) => { this.shot({ from: [x - 2.4, 1.35, z - 2.4], to: [x - 1.8, 1.4, z - 2], look: [x, 1.28, z], fov: 30, focus: [x, 1.6, z], blur: 1.2 }, u, n); this.lit([x - 4, 3, z - 5, 1, COOL], [x + 4, 5, z + 5, 1.3, 0xbfe0ff], 1.2); }],
            [9.8, (u, n) => { this.shot({ from: [62, 90, 6], to: [50, 88, -10], look: core, fov: 32, focus: core, blur: 1.4 }, u, n); this.lit([60, 100, 0, 0.4, COOL], [10, 100, -30, 0.5, WARM], 2.2 + Math.sin(t * 2) * 0.6); }],
            [17, (u, n) => { // up the cable to the computer
              this.shot({ from: [84, 6, 84], to: [30, 118, 72], look: [62, 20, 40], look2: [-18, 98, -16], fov: 44, blur: 0.6 }, u, n);
              this.lit([60, 60 + u * 8, 90, 0.8, COOL], [-30, 120, 30, 0.9, 0x7cc4ff], 1.5);
            }],
            [24, (u, n) => { this.shot({ from: [x - 1.5, 0.7, z + 4.5], to: [x - 3.5, 0.7, z + 11], look: [x, 1.6, z - 2], look2: [x + 5, 10, z - 25], fov: 48, focus: [x, 1.2, z], blur: 0.5 }, u, n); this.lit([x - 3, 5, z + 4, 0.9, COOL], [x + 8, 9, z - 12, 1.2, 0xbfe0ff], 1.2); }],
          ]);
          this.at(21.2, () => document.getElementById('film-title').classList.add('on'));
        },
      },
    ];
  }

  // Sunrise outside the window (and back to night).
  morning(on) {
    const W = this.L.world, S = this.L.scene;
    if (!this.night) this.night = { moon: W.key.color.clone(), power: W.key.intensity, bg: S.background.clone(), fog: S.fog.color.clone() };
    const n = this.night;
    this.dawn.visible = on;
    W.key.color.copy(on ? new THREE.Color(1, 0.5, 0.2) : n.moon); W.key.intensity = on ? 2.4 : n.power;
    S.background.copy(on ? new THREE.Color(0.25, 0.12, 0.06) : n.bg); S.fog.color.copy(on ? new THREE.Color(0.25, 0.12, 0.06) : n.fog);
  }

  // ----- playing -----
  next() {
    this.i++; this.t = 0; this.out = 0; this.line = 0; this.talking = null;
    this.beam.visible = false;
    const s = this.scene = this.scenes[this.i];
    if (!s) return;
    s.start();
    Score.play(s.music);
  }

  talk() {
    const s = this.scene, l = s.say[this.line];
    if (this.talking || !l || this.t < l[0]) return;
    this.line++;
    const id = this.talking = {};
    this.L.ui.subtitle(l[2]);
    Score.duck(true);
    Voice.speak(l[2], l[1], () => {
      if (this.talking !== id) return;
      this.talking = null;
      this.L.ui.subtitle(null);
      Score.duck(false);
    });
  }

  // Behind the main menu: Liyan on the desk at night, between the keyboard and the lamp.
  menu(t, dt) {
    const L = this.L, a = this.liyan, x = 25, z = 17.5;
    if (!this.menuOn) {
      this.menuOn = true; this.clock = 0;
      this.shadows(true);
      this.put(a, x, z, -0.55, 1);
      this.play(a, 'looking_around', 0.45);
      L.player.pos.set(x, 75, z); // lights and shadow follow him
      L.world.peOverride = true;
      L.screen.setState('code');
    }
    this.clock += dt;
    a.g.position.y = 75.05;
    if (a.rig) a.rig.mixer.update(dt);
    this.look.fade = clamp(1 - t / 1.5, 0, 1);
    const s = Math.sin(t * 0.12);
    this.shot({ from: [23.6 + s * 0.4, 76.3, 22.6], to: [23.6, 76.3, 22.6], look: [22.1 + s * 0.15, 77.3, 10], fov: 44, focus: [x, 76.5, z], blur: 0.5 }, 0, 1);
    this.lit([x - 1, 79, z + 6, 0.8, 0xffd0a0], [4, 92, 2, 0.8, 0x6fc8ff], 2 + Math.sin(t * 1.4) * 0.4);
    this.light();
  }

  // returns true when the film is over
  update(dt) {
    if (this.i < 0) {
      this.done = new Set(); this.clock = 0;
      this.liyan.g.visible = false; // he was standing on the desk behind the main menu
      document.body.classList.add('brief', 'film');
      this.L.sweepy.group.visible = false;
      this.L.world.peOverride = true;
      this.shadows(true);
      Voice.preload(this.scenes.flatMap((s) => s.say.map((l) => [l[2], l[1]])));
      this.next();
    } else { this.t += dt; this.clock += dt; }
    this.talk();
    // a scene ends when its time is up and everything has been said
    const s = this.scene, over = this.t >= s.min && !this.talking && this.line >= s.say.length, hard = (this.scenes[this.i + 1] || {}).cut;
    if (over) { this.out += dt; if (this.out > (hard ? 0 : 0.8)) this.next(); }
    if (!this.scene) return true;
    for (const a of [this.liyan, this.peter]) if (a.rig && a.g.visible) { a.rig.root.rotation.x = 0; a.rig.mixer.update(dt); a.g.updateMatrixWorld(true); }
    this.scene.run(this.t);
    const hold = this.scene.hold || 0, edge = this.scene.cut ? 0.01 : this.scene.fadeIn || 0.8;
    this.look.fade = clamp(Math.max(1 - (this.t - hold) / edge, this.out / 0.7), 0, 1);
    return false;
  }

  shadows(on) {
    for (const a of [this.liyan, this.peter]) a.g.traverse((o) => { if (o.isMesh) o.castShadow = on && !/lash/.test(o.name); });
    this.L.world.shadowLights.forEach((l) => { l.shadow.needsUpdate = true; });
  }

  // Film lighting: borrows three of the game's lights. Runs after the world has updated them.
  light() {
    if (!this.key) return;
    const W = this.L.world;
    for (const [l, [x, y, z, power, color]] of [[W.shardLight, this.key], [W.monitorLight, this.rim]]) {
      this.keep = this.keep || new Map();
      if (!this.keep.has(l)) this.keep.set(l, { p: l.position.clone(), c: l.color.clone(), d: l.distance });
      l.position.set(x, y, z); l.intensity = power; l.color.set(color).convertSRGBToLinear(); l.distance = y > 30 ? 190 : 40;
    }
    W.peMat.emissiveIntensity = this.power; W.peLight.intensity = this.power * 0.5;
    this.tick = (this.tick || 0) + 1;
    W.shadowLights[this.tick % 4 === 0 ? 0 : 1].shadow.needsUpdate = this.tick % 2 === 0; // one shadow at a time, to keep it smooth
  }

  draw() { this.look.render(this.L.scene, this.L.camera); }

  // Draw one hidden frame while the game loads, so the film starts smoothly.
  warm() {
    this.shadows(true);
    this.draw();
    this.shadows(false);
  }

  end() {
    this.scene = this.key = null;
    const W = this.L.world, m = this.L.player.model;
    if (this.night) this.morning(false);
    Score.stop();
    for (const o of [this.peter.g, this.duck, this.beam, this.dawn]) this.L.scene.remove(o);
    for (const [l, k] of this.keep || []) { l.position.copy(k.p); l.color.copy(k.c); l.distance = k.d; }
    document.body.classList.remove('brief', 'film');
    document.getElementById('film-title').classList.remove('on');
    this.L.sweepy.group.visible = true;
    W.peOverride = false;
    this.shadows(false);
    this.look.dispose();
    this.lens(60);
    m.scale.setScalar(1);
    if (this.liyan.rig) this.liyan.rig.currentName = '';
  }
}
