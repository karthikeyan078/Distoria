// Films one part of a video inside the game page (render.js adds this script when the link has ?trailer=JOB).
// It stops the game's own loop, steps time exactly one frame at a time, places the camera, and sends every frame to render.js.
// The edit (which shots, how long) comes from edit.js or gameplay.js; how each shot is filmed is in SHOTS below.
(() => {
  const Q = new URLSearchParams(location.search), JOB = Q.get('trailer'), PREVIEW = Q.has('preview');
  const T = window.TRAILER, FPS = T.fps, DT = 1 / FPS, [RW, RH] = T.render || [T.width, T.height];
  const frames = (s) => Math.round((s.film ? (s.film[2] - s.film[1]) / (s.speed || 1) : s.len) * FPS); // same count as encode.html
  let now = 1e5;
  performance.now = () => now;                 // every animation in the game reads this clock
  window.requestAnimationFrame = () => 0;      // the game's loop stops after its first frame; frames are drawn below
  window.FILM_MAX_PIXELS = RW * RH;            // full resolution for the film look
  const post = (path, body) => fetch(path, { method: 'POST', body });
  const log = (s) => post('/log', `[${JOB}] ${s}`);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const v = (p) => (typeof p === 'function' ? p() : Array.isArray(p) ? new V3(...p) : p.clone());
  const ease = (k) => k * k * (3 - 2 * k);

  let L, P, G, look, out, g;
  async function grab(shot, n, total) {
    if (PREVIEW && ![0, total >> 1, total - 1].includes(n)) return;
    g.drawImage(L.renderer.domElement, 0, 0, RW, RH); // straight after drawing, before the picture is cleared
    const b = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.97));
    await post(`/frame?shot=${shot}&n=${n}${PREVIEW ? '&preview=1' : ''}`, b);
  }

  // camera: { from, to, look, look2, fov, focus, focus2, rack: [start, length] (0..1 of the shot), blur }. Points can be functions.
  function camera(c, k) {
    const C = L.camera, e = ease(Math.min(k, 1));
    C.position.copy(v(c.from)).lerp(v(c.to || c.from), e);
    C.position.x += Math.sin(now * 0.0009) * 0.03; C.position.y += Math.sin(now * 0.0011 + 2) * 0.025; // hand-held
    C.lookAt(v(c.look).lerp(v(c.look2 || c.look), e));
    if (C.fov !== c.fov) { C.fov = c.fov; C.updateProjectionMatrix(); }
    const r = c.rack ? ease(Math.min(1, Math.max(0, (k - c.rack[0]) / c.rack[1]))) : 0;
    look.focus = C.position.distanceTo(v(c.focus)) * (1 - r) + (c.focus2 ? C.position.distanceTo(v(c.focus2)) * r : 0);
    look.blur = Math.min(c.blur ?? 1, T.blur);
  }

  // One gameplay shot: before(k) sets up controls, the game updates at the shot's speed (slow motion),
  // after(k) places the camera, then the frame is filmed.
  async function shoot(shot, before, after) {
    const n = frames(shot), dt = DT * (shot.speed || 1);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      now += dt * 1000;
      if (before) before(k);
      L.update(dt); L.input.endFrame();
      after(k);
      look.render(L.scene, L.camera);
      await grab(shot.name, i, n);
    }
    log(`${shot.name}: ${n} frames`);
  }

  async function play(task) {
    Object.entries({ intro: false, brief: false, card: false, speakSteps: false, marker: false }).forEach(([k, val]) => Settings.set(k, val));
    L.startTask = task; L.start(task > 1);
    for (let i = 0; i < 300 && L.mode !== 'play'; i++) { now += DT * 1000; L.update(DT); }
    for (let i = 0; i < 20; i++) { now += DT * 1000; L.update(DT); } // let things settle
    L.invuln = 1e9; // nothing catches Liyan while filming
  }
  const stick = (dx, dz, m, sprint) => { // walk in a world direction, as if with a controller stick
    L.input.stick = m ? { x: 0, y: -1, m } : null;
    L.camCtl.yaw = Math.atan2(-dx, -dz);
    if (sprint) L.input.down.add('ShiftLeft'); else L.input.down.delete('ShiftLeft');
  };
  const head = (o, y = 1.5) => () => o.pos.clone().add(new V3(0, y, 0));
  const at = (x, y, z) => () => P.pos.clone().add(new V3(x, y, z)); // a point that follows Liyan
  const item = (name) => G.items.find((i) => i.name === name);
  // hold a Phase Grip button on one object for the whole shot
  async function grip(s, target, button, cam) {
    G.pick = () => target;
    L.input.down.add(button);
    await shoot(s, null, cam);
    L.input.down.delete(button); delete G.pick;
  }

  // which task each game page starts at
  const PAGES = { cp1: 2, cp2: 1, cp3: 2, cp4: 2, cp5: 2 };

  const SHOTS = {
    // ---------- Checkpoint 1 ----------
    async grip(s) { // the Phase Grip drains the computer mouse; the camera racks from Liyan to the shrinking mouse
      const mouse = item('Mouse');
      P.teleport(new V3(35, 75, 17), Math.PI);
      await grip(s, mouse, 'Mouse2', (k) => camera({ from: [39.6, 76.5, 22.6], to: [38.4, 76.3, 20.8], look: [35, 76.9, 11], look2: [34.6, 77, 7], fov: 38, focus: head(P, 1.4), focus2: () => G.center(mouse), rack: [0.25, 0.35], blur: 1.3 }, k));
    },
    async grow(s) { // pouring mass into the sticky-note pad: it grows into a tower
      const pad = item('Sticky-note pad');
      G.units = 12;
      P.teleport(new V3(-60, 75, 31), Math.PI);
      await grip(s, pad, 'Mouse0', (k) => camera({ from: [-52.5, 76.3, 37.5], to: [-54.5, 76.4, 35.5], look: [-59, 77.5, 24], look2: [-60, 80, 20], fov: 44, focus: () => G.center(pad), blur: 1 }, k));
      G.units = 0;
    },
    async climb(s) { // up the hanging cable to the desk
      P.teleport(new V3(65, 18, 43), Math.PI);
      P.startClimb(L.world.cable);
      L.input.down.add('KeyW');
      await shoot(s, null, (k) => camera({ from: at(4.5, 0.4, 5.5), to: at(3.2, 0.2, 4.2), look: at(0, 1.8, 0), look2: at(0, 3.2, 0), fov: 46, focus: head(P, 1.2), blur: 1 }, k));
      L.input.down.delete('KeyW'); P.state = 'normal';
    },
    async sweepy(s) { // Sweepy hunts Liyan across the carpet
      const S = L.sweepy;
      P.teleport(new V3(70, 0, 98), 0);
      S.pos.set(70, 0, 70); S.heading = 0;
      await shoot(s, () => { stick(0, 1, 1, true); S.mode = 'chase'; S.modeT = 99; }, (k) => camera({ from: at(-5, 1.2, 13), to: at(-3.4, 0.9, 9), look: () => P.pos.clone().lerp(S.pos, 0.35).add(new V3(0, 2.6, 0)), fov: 42, focus: head(P, 1), blur: 0.9 }, k));
      stick(0, 0, 0);
    },

    // ---------- Checkpoint 2 ----------
    async cat(s) { // Qubit patrols the desk; Liyan sneaks past in front. She turns, and her eyes go red.
      const C = L.cat;
      C.pos.set(-30, 75, 31); C.wp = 1; C.heading = Math.PI / 2; C.state = 'patrol'; C.pause = 0; C.tame = false;
      P.teleport(new V3(2, 75, 23), Math.PI / 2);
      await shoot(s, (k) => { stick(1, 0, 0.3); if (k > 0.5 && C.state !== 'alert') C.state = 'alert'; }, (k) => {
        if (k > 0.5) C.detect = Math.min(0.95, (k - 0.5) * 3);
        camera({ from: [26, 76.4, 24.5], to: [24, 76.6, 25], look: [0, 84, 29], look2: [-4, 86, 30], fov: 54, focus: head(P, 1.2), focus2: () => C.pos.clone().add(new V3(0, 22, 0)), rack: [0.45, 0.3], blur: 1.3 }, k);
      });
      stick(0, 0, 0);
    },

    // ---------- Checkpoint 3: inside the PC ----------
    async board(s) { // walking out onto the glowing motherboard
      P.teleport(L.C.start.clone(), Math.PI / 2);
      await shoot(s, () => stick(1, 0, 0.6), (k) => camera({ from: () => new V3(P.pos.x + 7, 2.6, 52), to: () => new V3(P.pos.x + 4, 2.1, 49), look: at(1.5, 1.2, 0), fov: 50, focus: head(P, 1), blur: 0.8 }, k));
      stick(0, 0, 0);
    },

    // ---------- Checkpoint 4 ----------
    async drone(s) { // the security drone's light slides over Liyan, frozen in a crouch
      const D = L.drone;
      D.y = 20; D.path = [new V3(-2, 0, 100), new V3(95, 0, 100)]; D.pos.set(-2, 20, 100); D.wp = 1; D.yaw = Math.PI / 2; // lower than in the game, so both fit the picture
      P.teleport(new V3(30, 0, 102), -Math.PI / 2);
      const DP = () => D.group.position.clone();
      await shoot(s, null, (k) => {
        D.detect = Math.max(0, Math.min(0.9, (k - 0.35) * 1.6));
        camera({ from: [47, 1.4, 114], to: [44, 1.7, 112], look: [20, 12, 100], look2: [22, 11, 100], fov: 54, focus: DP, focus2: head(P, 1), rack: [0.55, 0.3], blur: 0.9 }, k);
      });
    },
    async plane(s) { // the paper plane launch, filmed from beside it
      G.units = 7;
      P.teleport(L.launchPos.clone(), -Math.PI / 2);
      L.startAim();
      L.input.pressed.add('Space');
      let last = null;
      await shoot(s, null, (k) => {
        const f = L.flight;
        if (f) last = { p: f.pos.clone(), n: f.vel.clone().normalize() };
        if (!last) last = { p: L.launchPos.clone(), n: new V3(1, 0.3, 0).normalize() };
        const side = new V3(last.n.z, 0, -last.n.x).normalize();
        camera({ from: last.p.clone().addScaledVector(side, 6).addScaledVector(last.n, 3.5).add(new V3(0, 1.6, 0)), look: last.p.clone().addScaledVector(last.n, 1.2), fov: 44, focus: last.p, blur: 0.8 }, k);
      });
    },

    // ---------- Checkpoint 5 ----------
    async hand(s) { // Peter is back: his giant hand comes down, and Liyan runs
      L.startPeter();
      L.peterT = 1e9; // only this one attempt
      L.attempts = 1; // the next one reaches for Liyan, not the plug
      P.teleport(new V3(40, 75, 4), Math.PI / 4);
      L.nextAttempt();
      await shoot(s, (k) => stick(0.6, 1, k > 0.4 ? 1 : 0, true), (k) => camera({ from: [49, 76.2, 17], to: [48.5, 76.3, 16.5], look: [41, 80.5, 5], look2: [44, 78.5, 10], fov: 60, focus: head(P, 1), blur: 0.8 }, k));
      stick(0, 0, 0);
    },
  };

  const JOBS = {
    // cuts from the opening film (prologue.js)
    async film() {
      Settings.set('intro', true);
      L.startTask = 1; L.start(false);
      const F = L.film;
      for (const s of T.shots.filter((x) => x.film)) {
        const [si, t0] = s.film, n = frames(s), dt = DT * (s.speed || 1);
        while (F.i < si || (F.i === si && F.t < t0 - 1e-6)) { now += DT * 1000; L.update(DT); }
        for (let i = 0; i < n; i++) {
          if (i) { now += dt * 1000; L.update(dt); }
          F.look.blur = Math.min(F.look.blur, T.blur); F.look.fade = 0; // sharp, and the fades are added in encode.html
          L.draw();
          await grab(s.name, i, n);
        }
        log(`${s.name}: ${n} frames`);
      }
    },
    // the main menu's view: Liyan on the desk at night, under the title
    async menu() {
      let t = 1.6;
      for (const s of T.shots.filter((x) => x.job === 'menu')) {
        const n = frames(s), dt = DT * (s.speed || 1);
        for (let i = 0; i < n; i++) {
          now += dt * 1000; t += dt;
          L.screen.update(dt); L.world.update(dt); L.film.menu(t, dt);
          L.film.look.blur = Math.min(L.film.look.blur, T.blur); L.film.look.fade = 0;
          L.draw();
          await grab(s.name, i, n);
        }
        log(`${s.name}: ${n} frames`);
      }
    },
  };
  // every game page: start at its task, then film its shots in the order of the edit
  for (const page in PAGES) JOBS[page] = async () => {
    await play(PAGES[page]);
    for (const s of T.shots.filter((x) => x.job === page)) await SHOTS[s.name](s);
  };

  (async () => {
    try {
      while (!window.distoria || !document.getElementById('loading').classList.contains('hidden')) await sleep(100);
      await sleep(500);
      L = distoria.level; P = L.player; G = L.grip;
      Voice.speak = (text, who, done) => { if (done) done(); }; // voices are added later, in encode.html
      Voice.setPaused = () => {};
      L.renderer.setPixelRatio(1); L.renderer.setSize(RW, RH);
      L.camera.aspect = RW / RH; L.camera.updateProjectionMatrix();
      look = new FilmLook(L.renderer); look.fade = 0;
      out = document.createElement('canvas'); out.width = RW; out.height = RH; g = out.getContext('2d');
      await JOBS[JOB]();
      await post('/done', JOB);
    } catch (e) {
      await post('/done', `ERROR ${JOB}: ${e.stack}`);
    }
  })();
})();
