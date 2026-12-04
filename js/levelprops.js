// Props for Checkpoints 2 to 5, in the same style as props.js. Every prop stands on y = 0.
Object.assign(Tex, {
  // Circuit board: bold painted traces, solder dots and white print.
  board() {
    return this.make(2048, 2048, (g, w, h) => {
      const r = seeded(41);
      g.fillStyle = '#1d5a4c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,70,62,0.35)' : 'rgba(52,122,98,0.22)'; g.fillRect(r() * w, r() * h, 40 + r() * 200, 40 + r() * 160); }
      g.lineCap = g.lineJoin = 'round';
      for (let i = 0; i < 120; i++) { // bundles of parallel traces with 45 degree corners
        const n = 1 + Math.floor(r() * 4), x = r() * w, y = r() * h, a = 80 + r() * 320, b = 40 + r() * 160, sx = r() < 0.5 ? 1 : -1, sy = r() < 0.5 ? 1 : -1, turn = r() < 0.5;
        for (let k = 0; k < n; k++) {
          const o = k * 15, p = [[0, o], [a, o], [a + b, o + b], [a + b * 2, o + b]].map(([u, v]) => (turn ? [x + v * sx, y + u * sy] : [x + u * sx, y + v * sy]));
          g.strokeStyle = i % 5 ? '#3f8f74' : '#c39a4e'; g.lineWidth = 6;
          g.beginPath(); p.forEach(([u, v]) => g.lineTo(u, v)); g.stroke();
          for (const [u, v] of [p[0], p[3]]) { g.fillStyle = '#d8b15f'; g.beginPath(); g.arc(u, v, 10, 0, 7); g.fill(); g.fillStyle = '#12382f'; g.beginPath(); g.arc(u, v, 4, 0, 7); g.fill(); }
        }
      }
      g.fillStyle = g.strokeStyle = 'rgba(241,230,210,0.75)'; g.lineWidth = 4; g.font = '700 26px "Share Tech Mono", monospace';
      for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.strokeRect(x, y, 46, 24); g.fillText('RCUL'[i % 4] + Math.floor(r() * 90 + 10), x, y - 8); }
      g.font = '900 64px Orbitron, sans-serif'; g.fillText('QCP-MB  REV 0.9', 90, h - 70);
    });
  },
  chipTop(text) {
    return this.make(256, 256, (g, w, h) => {
      g.fillStyle = '#2b3036'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#454d55'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#efb93a'; g.beginPath(); g.arc(42, 42, 11, 0, 7); g.fill();
      g.fillStyle = '#cfc6b4'; g.textAlign = 'center'; g.font = '900 40px Orbitron, sans-serif';
      text.split('\n').forEach((t, i, a) => g.fillText(t, w / 2, h / 2 + 14 + (i - (a.length - 1) / 2) * 50));
    });
  },
  rulerTop() {
    return this.make(1024, 222, (g, w, h) => {
      g.fillStyle = '#efb93a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#343a40'; g.font = '700 46px Orbitron, sans-serif'; g.textAlign = 'center';
      for (let i = 1; i < 60; i++) { const x = i * w / 60, l = i % 5 ? 36 : 70; g.fillRect(x - 2, 0, 4, l); if (i % 5 === 0) g.fillText(i / 5, x, 124); }
    });
  },
  lunch() { // the photo of Peter and Liyan
    return this.make(384, 288, (g, w, h) => {
      g.fillStyle = '#faf4e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9a765'; g.fillRect(18, 18, w - 36, 200);
      g.fillStyle = '#80563a'; g.fillRect(18, 182, w - 36, 36);
      [[135, '#f1e6d2', '#5b3d28', 1], [245, '#3d5470', '#2b211a', 0]].forEach(([x, coat, hair, specs]) => {
        g.fillStyle = coat; g.beginPath(); g.ellipse(x, 196, 46, 60, 0, Math.PI, 0); g.fill();
        g.fillStyle = hair; g.beginPath(); g.arc(x, 96, 33, 0, 7); g.fill();
        g.fillStyle = '#e2b08a'; g.beginPath(); g.arc(x, 106, 28, 0, 7); g.fill();
        g.strokeStyle = '#2b211a'; g.lineWidth = 4; g.beginPath(); g.arc(x, 112, 12, 0.3, 2.8); g.stroke();
        for (const o of [-10, 10]) { g.beginPath(); g.arc(x + o, 100, specs ? 8 : 2, 0, 7); g.stroke(); }
      });
      g.fillStyle = '#3d5470'; g.font = '600 44px Caveat, cursive'; g.textAlign = 'center'; g.fillText('Peter + L., team lunch', w / 2, 262);
    });
  },
});

Object.assign(Props, {
  // ---------- Checkpoint 2: the shield, and Qubit ----------
  penCap() { // 1.8 x 3 x 1.8
    return new Model().lathe([[0, 0.4], [0.74, 0.4], [0.76, 0], [0.88, 0], [0.9, 0.1], [0.88, 0.5], [0.74, 2.3], [0.62, 2.75], [0.36, 2.95], [0, 3]], 0x3566b8, { seg: 28, mat: 'gloss' })
      .ring(0.87, 0.06, PAL.cream, { at: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0] }).box(0.3, 1.9, 0.12, PAL.steel, { at: [0, 0.7, 0.96], mat: 'metal' }).box(0.3, 0.2, 0.45, PAL.steel, { at: [0, 2.4, 0.8], mat: 'metal' }).ball(0.16, PAL.steel, { at: [0, 0.8, 0.93], mat: 'metal' });
  },
  stickyNote() { // 2.2 x 0.12 x 2.2, one corner lifting
    const g = new THREE.PlaneGeometry(2.2, 2.2, 8, 8), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setZ(i, 0.04 + Math.pow(clamp((P.getX(i) - P.getY(i)) / 2.2, 0, 1), 3) * 0.4);
    g.computeVertexNormals();
    return new Model().add(g, PAL.mustard, { rot: [-Math.PI / 2, 0, 0], mat: 'leaf', g: 0 }).box(1.4, 0.02, 0.12, PAL.navy, { at: [-0.1, 0.04, -0.4] }).box(1, 0.02, 0.12, PAL.navy, { at: [-0.3, 0.04, 0] });
  },
  catBowl() { // radius 5, 0.8 high, full of kibble
    const r = seeded(17), m = new Model().lathe([[0, 0], [4.5, 0], [4.8, 0.2], [5, 0.75], [4.9, 0.9], [4.6, 0.85], [4.4, 0.5], [0, 0.45]], PAL.teal, { seg: 40, mat: 'gloss' }).ring(4.78, 0.09, PAL.cream, { at: [0, 0.4, 0], rot: [Math.PI / 2, 0, 0], seg: 40 });
    for (let i = 0; i < 90; i++) { const a = i * 2.4, d = Math.sqrt(i / 90) * 4; m.cyl(0.36, 0.36, 0.22, [0xa8683a, 0x8f5430, 0xc08048][i % 3], { at: [Math.cos(a) * d, 0.46 + r() * 0.08, Math.sin(a) * d], rot: [r() * 0.5, 0, r() * 0.5], seg: 8, mat: 'matte' }); }
    return m;
  },
  binderClip() { // 3 x 2.4 x 2
    const m = new Model().box(3, 0.2, 1.7, PAL.charcoal, { r: 0.08 });
    for (const s of [-1, 1]) {
      m.box(3, 1.7, 0.16, PAL.charcoal, { at: [0, 0.05, s * 0.82], rot: [-s * 0.46, 0, 0], r: 0.06 });
      m.tube([[-0.7, 1.5, s * 0.12], [-0.45, 2, s * 0.5], [-0.3, 2.3, s * 0.8], [0.3, 2.3, s * 0.8], [0.45, 2, s * 0.5], [0.7, 1.5, s * 0.12]], 0.08, PAL.steel, { mat: 'metal', n: 30 });
    }
    return m;
  },
  padStack(w, h) { // a thick block of sticky notes
    const m = new Model(), n = Math.round(h / 0.43);
    for (let i = 0; i < n; i++) m.box(w - (i % 2) * 0.12, h / n, w, i % 2 ? 0xf2cf52 : PAL.mustard, { at: [0, i * h / n, 0], rot: [0, (i % 3 - 1) * 0.02, 0], r: 0.06, mat: 'matte' });
    return m;
  },
  powerCell() { // centred, 1.6 tall
    return new Model().cyl(0.45, 0.45, 1.6, PAL.charcoal, { c: true, seg: 20 }).cyl(0.465, 0.465, 0.85, 0x7dffb0, { at: [0, -0.05, 0], c: true, b: 0.02, seg: 20, mat: 'glow' }).cyl(0.2, 0.2, 0.25, PAL.brass, { at: [0, 0.78, 0], mat: 'metal' })
      .box(0.1, 0.42, 0.06, PAL.ink, { at: [0, -0.05, 0.45], c: true }).box(0.36, 0.1, 0.06, PAL.ink, { at: [0, -0.05, 0.45], c: true });
  },
  // Qubit, in parts so she can walk: body, head (pivot at the neck), leg (pivot at the hip), tail piece.
  cat: {
    fur: 0xeeaa66, dark: 0xa8622e, white: 0xf6eadb,
    body() {
      const { fur, dark, white } = this, m = new Model();
      m.limb([[0, 17, -17, 5], [0, 16.6, -11, 7.6], [0, 15.6, -2, 7.5], [0, 16, 7, 7.4], [0, 18.5, 13, 6.2], [0, 22, 16, 4.8]], fur, { sides: 30, n: 64, mat: 'matte', g: 0.12 });
      m.paint((x, y, z) => [white, smooth(clamp((12.5 - y) / 2.5, 0, 1)) + smooth(clamp((z - 13) / 4, 0, 1)) * smooth(clamp((21 - y) / 3, 0, 1))]);
      m.paint((x, y, z) => [dark, smooth(clamp(Math.sin(z * 1.15 + Math.abs(x) * 0.35) * 3 - 1.2, 0, 1)) * smooth(clamp((y - 14.5) / 3, 0, 1)) * (z < 11 ? 0.9 : 0)]);
      m.ring(5.6, 0.7, PAL.pink, { at: [0, 20.6, 14.9], rot: [Math.PI / 2 + 0.62, 0, 0], seg: 40 }); // collar with a tag, like the one on the key
      return m.cyl(1.3, 1.3, 0.35, PAL.brass, { at: [0, 16, 20.2], rot: [Math.PI / 2 - 0.3, 0, 0], mat: 'metal' });
    },
    head() {
      const { fur, dark, white } = this, m = new Model();
      m.ball(7, fur, { s: [1.06, 0.92, 0.95], seg: 40, mat: 'matte', g: 0.15 });
      m.paint((x, y, z) => [dark, y > 2.2 && z > -5 ? smooth(clamp(Math.cos(x * 2.2) * 4 - 2.9, 0, 1)) * smooth(clamp((y - 2.2) / 1.5, 0, 1)) : 0]);
      for (const s of [-1, 1]) {
        m.ball(2.6, white, { at: [s * 1.6, -2.5, 5.2], s: [1, 0.8, 0.9], mat: 'matte', g: 0.1 });
        const ear = new THREE.ConeGeometry(2.9, 5.6, 18);
        m.add(ear, fur, { at: [s * 4.2, 6.6, -0.6], rot: [0, 0, -s * 0.32], s: [1, 1, 0.5], mat: 'matte', g: 0 }).add(new THREE.ConeGeometry(1.9, 4, 18), 0xe9a39a, { at: [s * 4.15, 6.3, 0.35], rot: [0.05, 0, -s * 0.32], s: [1, 1, 0.4], mat: 'matte', g: 0 });
        for (let i = 0; i < 3; i++) m.tube([[s * 2.6, -2.2 - i * 0.5, 6.8], [s * 6, -1.8 - i * 0.9, 7.4], [s * 10, -2.4 - i * 1.5, 6.2]], 0.07, PAL.paper, { sides: 5 });
      }
      m.ball(1.5, white, { at: [0, -4.4, 4.6], s: [1.2, 0.8, 1], mat: 'matte' });
      return m.ball(0.85, 0xd9707c, { at: [0, -1.1, 7.2], s: [1.2, 0.75, 0.7] });
    },
    leg(front) {
      const { fur, white } = this, m = new Model();
      m.limb(front ? [[0, 5, -0.5, 4], [0, -2, 0.2, 2.9], [0, -6, 0.4, 2.1], [0, -10.8, 0, 1.75]] : [[0, 4, -0.5, 4.6], [0, -2.5, 1, 3.3], [0, -6.5, -1.4, 1.9], [0, -11, -0.4, 1.7]], fur, { sides: 18, mat: 'matte', g: 0.1 });
      m.paint((x, y) => [white, smooth(clamp((-6 - y) / 1.5, 0, 1))]);
      m.ball(2.2, white, { at: [0, -11.6, 0.9], s: [0.95, 0.62, 1.25], mat: 'matte' });
      for (const o of [-0.7, 0.7]) m.box(0.1, 0.8, 0.3, 0xcdb9a4, { at: [o, -11.9, 3.4] });
      return m;
    },
    tail(i) { return new Model().ball(2 - i * 0.12, i === 5 ? this.white : i % 2 ? this.dark : this.fur, { s: [1, 1, 1.45], mat: 'matte', g: 0.1 }); },
  },

  // ---------- Checkpoint 3: inside the PC ----------
  microchip(w, h, d, text = 'QCP\n0.9') {
    const m = new Model(), n = Math.floor(d / 1.3), top = Math.min(w, d) * 0.8;
    m.box(w, h, d, 0x4a535c, { r: 0.22, seg: 2 });
    for (let y = 2.5; y < h - 1; y += 2.5) m.box(w + 0.06, 0.16, d + 0.06, PAL.teal, { at: [0, y, 0], r: 0.04 }); // tall chips are stacked layers
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const z = (i - (n - 1) / 2) * 1.25;
      m.box(0.5, 0.18, 0.5, PAL.steel, { at: [s * (w / 2 + 0.2), 0.8, z], mat: 'metal', r: 0.05 }).box(0.16, 0.95, 0.5, PAL.steel, { at: [s * (w / 2 + 0.42), 0, z], mat: 'metal', r: 0.05 }).box(0.5, 0.08, 0.6, PAL.brass, { at: [s * (w / 2 + 0.6), 0, z], mat: 'metal', r: 0.03 });
    }
    return m.pic(top, top, Tex.chipTop(text), { at: [0, h + 0.015, 0], rot: [-Math.PI / 2, 0, 0], rough: 0.6 });
  },
  ram(color = PAL.teal) { // in its socket: 3.2 x 13 x 38, along z
    const m = new Model().box(3.2, 2, 38, PAL.charcoal, { r: 0.3 }).box(1.1, 10.6, 36, 0x2c7a62, { at: [0, 2, 0], r: 0.15 }).box(1.2, 0.7, 35, PAL.brass, { at: [0, 2, 0], mat: 'metal', r: 0.05 });
    m.box(1.3, 1.5, 36.2, color, { at: [0, 11.5, 0], r: 0.35 });
    for (let i = 0; i < 6; i++) m.box(1.9, 4.6, 4, PAL.ink, { at: [0, 4.6, -14.6 + i * 5.85], r: 0.14 }).box(1.94, 0.4, 1.6, PAL.sand, { at: [0, 7.6, -14.6 + i * 5.85], r: 0.05 });
    for (let i = 0; i < 12; i++) m.box(1.34, 0.5, 0.6, PAL.sand, { at: [0, 3.2, -16.5 + i * 3], r: 0.05 });
    for (const z of [-18.3, 18.3]) m.box(2.4, 4.4, 0.9, PAL.cream, { at: [0, 1.2, z], r: 0.3 });
    return m;
  },
  // Standing capacitor. sleeve: its own material, so a level can recolour it. swollen: the top has bulged.
  capacitor(r, h, sleeve, swollen) {
    const m = new Model();
    m.lathe([[0, 0], [r * 0.9, 0], [r * 0.97, 0.15], [r * 0.97, 0.6], [r * 0.9, 0.85], [r, 1.15], [r, h - 0.45], [r * 0.95, h - 0.15], [r * 0.82, h - 0.1]], 0xffffff, { seg: 32, mat: sleeve || KitMat.capBlue });
    m.add(new THREE.CylinderGeometry(r * 1.012, r * 1.012, h - 2, 8, 1, true, 0.2, 0.8), PAL.cream, { at: [0, h / 2 + 0.2, 0], g: 0 });
    for (let y = 2; y < h - 1.4; y += 1.5) m.box(r * 0.3, 0.22, 0.1, PAL.navy, { at: [Math.sin(0.6) * r * 1.01, y, Math.cos(0.6) * r * 1.01], rot: [0, 0.6, 0] });
    m.add(new THREE.SphereGeometry(r * 0.86, 28, 8, 0, 6.2832, 0, Math.PI / 2), PAL.steel, { at: [0, h - 0.12, 0], s: [1, swollen ? 0.4 : 0.1, 1], mat: 'metal', g: 0 });
    for (const a of [0, Math.PI / 2]) m.box(r * 1.1, 0.05, 0.12, PAL.charcoal, { at: [0, h - 0.12 + r * (swollen ? 0.33 : 0.07), 0], rot: [0, a + 0.5, 0], r: 0.02 });
    return m;
  },
  coinCell() { // 4 x 0.8 x 4
    return new Model().cyl(1.85, 2, 0.8, PAL.steel, { seg: 40, b: 0.12, mat: 'metal' }).ring(1.6, 0.06, 0xc6cdd0, { at: [0, 0.8, 0], rot: [Math.PI / 2, 0, 0], mat: 'metal', seg: 40 })
      .box(1, 0.06, 0.26, PAL.coral, { at: [0, 0.79, -0.5], r: 0.03 }).box(0.26, 0.06, 1, PAL.coral, { at: [0, 0.79, -0.5], r: 0.03 }).pic(1.9, 0.6, Tex.label('CR2032', { w: 256, h: 80, bg: '#a9b1b5', fg: '#343a40', font: '700 46px Orbitron, sans-serif' }), { at: [0, 0.815, 0.75], rot: [-Math.PI / 2, 0, 0] });
  },
  solderBead() { // 3 x 3 x 3, flat enough on top to stand on
    return new Model().box(3, 3, 3, 0xc3cbd2, { r: 1.05, seg: 5, mat: 'gloss', g: 0.3 }).ball(0.5, 0xffffff, { at: [-0.75, 2.45, 0.9], s: [1, 0.5, 0.8], mat: 'gloss' }).cyl(1.7, 1.9, 0.12, PAL.brass, { mat: 'metal' });
  },
  heatsink() { // 24 x 10.8 x 24
    const m = new Model().box(24, 2, 24, PAL.brass, { mat: 'metal', r: 0.3 }).box(24, 0.8, 24, PAL.charcoal, { at: [0, 10, 0], r: 0.25 });
    for (let i = 0; i < 15; i++) m.box(0.5, 8.2, 23.6, PAL.steel, { at: [-11.2 + i * 1.6, 1.9, 0], r: 0.08 });
    for (const z of [-7, 0, 7]) m.tube([[-11.4, 1.4, z], [-12.5, 3, z], [-12.5, 7, z], [-11.4, 8.6, z]], 0.65, 0xc9774a, { mat: 'metal' }).tube([[11.4, 1.4, z], [12.5, 3, z], [12.5, 7, z], [11.4, 8.6, z]], 0.65, 0xc9774a, { mat: 'metal' });
    for (const x of [-10.6, 10.6]) for (const z of [-10.6, 10.6]) m.cyl(0.7, 0.7, 0.16, PAL.brass, { at: [x, 10.75, z], mat: 'metal' });
    return m;
  },
  fanBlade(len) { // along +z from the hub; 2.6 wide
    const g = kitGeo.box(2.6, 0.45, len, 0.2, 4), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) - Math.pow(P.getX(i) / 1.3, 2) * 0.22 + P.getX(i) * -0.36);
    g.computeVertexNormals();
    return new Model().add(g, PAL.cream, { at: [0, 0.6, len / 2], g: 0.1 }).box(2.3, 0.5, 0.9, PAL.coral, { at: [0, 0.6, len - 1], rot: [0, 0, -0.35], c: true });
  },
  powerSwitch(lit) { // radius 3, 1 high; lit: the button's own glowing material
    return new Model().cyl(3.5, 3.8, 0.5, PAL.steel, { seg: 40, mat: 'metal' }).cyl(2.9, 3, 1, 0xffffff, { seg: 40, mat: lit })
      .ring(1.2, 0.2, PAL.cream, { at: [0, 1.02, 0], rot: [-Math.PI / 2, 0, 2.27], arc: 4.9, s: [1, 1, 0.3] }).box(0.36, 0.08, 1.5, PAL.cream, { at: [0, 1, -0.9], r: 0.03 });
  },

  // ---------- Checkpoint 4: the heist ----------
  key() { // flat: ring at the top, teeth towards +x, centred on the shaft
    const m = new Model().ring(1.5, 0.36, PAL.brass, { at: [0, 2.6, 0], mat: 'metal', tube: 14 }).cyl(0.34, 0.34, 4.1, PAL.brass, { at: [0, -2.4, 0], mat: 'metal' }).cyl(0.55, 0.55, 0.35, PAL.brass, { at: [0, 0.85, 0], mat: 'metal' });
    m.box(1.3, 0.6, 0.36, PAL.brass, { at: [0.75, -2.2, 0], mat: 'metal' }).box(0.95, 0.5, 0.36, PAL.brass, { at: [0.6, -1.25, 0], mat: 'metal' });
    m.tube([[0.2, 4, 0], [0.5, 4.7, 0.1], [1.3, 4.5, 0.1], [1.7, 3.6, 0]], 0.07, PAL.steel, { mat: 'metal' });
    return m.cyl(0.95, 0.95, 0.2, PAL.pink, { at: [1.8, 2.8, 0], rot: [Math.PI / 2, 0, 0], c: true, seg: 24 });
  },
  paperPlane() { // nose towards +z, centred; 4.6 x 6
    const m = new Model(), tri = (pts, c) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p[0] / 5, p[2] / 5]), 2));
      g.computeVertexNormals();
      m.add(g, c, { mat: 'leaf', g: 0 });
    };
    for (const s of [-1, 1]) {
      tri([[s * 0.16, 0, 3], [s * 2.4, 0.42, -3], [s * 0.16, 0, -3]], PAL.paper);                // wing
      tri([[s * 0.14, 0.03, 3], [s * 1.15, 0.26, -0.6], [s * 0.14, 0.05, -3]], 0xe9dfc9);         // folded layer
      tri([[s * 1.75, 0.36, -1.3], [s * 2.4, 0.46, -3], [s * 1.75, 0.35, -3]], PAL.coral);        // painted tips
      tri([[s * 0.16, 0, 3], [0, -1.1, -2.7], [s * 0.16, 0, -3]], 0xddd2ba);                      // keel
    }
    return m;
  },
  ruler() { // 12 x 0.4 x 2.6, centred
    return new Model().box(12, 0.4, 2.6, PAL.mustard, { c: true, r: 0.08 }).pic(11.8, 2.5, Tex.rulerTop(), { at: [0, 0.21, 0], rot: [-Math.PI / 2, 0, 0] });
  },
  tapeRoll() { // 5 x 2.4 x 5
    return new Model().lathe([[1.6, 0.1], [2.4, 0], [2.5, 0.1], [2.5, 2.3], [2.4, 2.4], [1.6, 2.3]], PAL.coral, { seg: 40, mat: 'gloss' }).lathe([[1.45, 0], [1.7, 0], [1.7, 2.4], [1.45, 2.4], [1.45, 0]], 0xc79a66, { seg: 36, mat: 'leaf' }).box(0.12, 2.3, 1.5, 0xd2553a, { at: [2.48, 0.05, 0.7], rot: [0, -0.25, 0], r: 0.03 });
  },
  floorVent() { // 16 x 0.6 x 10
    const m = new Model().box(15, 0.12, 9, 0xffa45c, { mat: 'glow', g: 0 });
    for (const s of [-1, 1]) m.box(16, 0.6, 1, PAL.steel, { at: [0, 0, s * 4.5], r: 0.15 }).box(1, 0.6, 10, PAL.steel, { at: [s * 7.5, 0, 0], r: 0.15 });
    for (let i = 0; i < 13; i++) m.box(0.5, 0.5, 8.4, PAL.slate, { at: [-6.3 + i * 1.05, 0.06, 0], rot: [0, 0, 0.35], r: 0.08 });
    return m;
  },
  corkboard() { // 30 x 35 x 1.4, centred, facing +z
    const m = new Model().box(30, 35, 0.8, PAL.sand, { c: true }).pic(28.4, 33.4, Tex.cork(), { at: [0, 0, 0.43] });
    for (const s of [-1, 1]) m.box(31.4, 1.6, 1.6, PAL.walnut, { c: true, at: [0, s * 17, 0.1], mat: 'wood' }).box(1.6, 35, 1.6, PAL.walnut, { c: true, at: [s * 15, 0, 0.1], mat: 'wood', grain: true });
    const pin = (x, y, c) => m.ball(0.55, c, { at: [x, y, 1], mat: 'gloss' });
    m.pic(8, 8, Tex.sticky('\nVet: Qubit, Monday!', '#f2a0b0'), { at: [-9, -8.5, 0.5], rot: [0, 0, 0.06] }).pic(7, 7, Tex.sticky('\nKey stays HERE', '#bfe3a0'), { at: [8.5, -9, 0.5], rot: [0, 0, -0.08] });
    pin(-9, -5.4, PAL.teal); pin(8.5, -6.2, PAL.coral);
    return m;
  },
  safeChip(serial) { // 3 x 4 x 0.4; children[0] is the board
    const m = new Model().box(3, 4, 0.4, 0x2c7a62, { r: 0.12 }).box(1.7, 1.5, 0.3, PAL.ink, { at: [0, 2.15, 0.28], r: 0.08 }).box(1.1, 0.14, 0.32, PAL.mustard, { at: [0, 3.2, 0.3], r: 0.03 });
    for (let i = 0; i < 6; i++) m.box(0.3, 0.6, 0.46, PAL.brass, { at: [-1.1 + i * 0.44, 0.04, 0], mat: 'metal', r: 0.04 });
    return m.add(new THREE.PlaneGeometry(2.7, 0.95), 0xffffff, { at: [0, 1.35, 0.23], g: 0, mat: new THREE.MeshBasicMaterial({ map: Tex.label(serial, { w: 256, h: 88, bg: '#f1e6d2', fg: '#22262b', font: '700 46px "Share Tech Mono", monospace' }) }) });
  },
  chipRack() { // 30 x 1.5 x 4, five slots
    const m = new Model().box(30, 1.2, 4, PAL.walnut, { r: 0.25, mat: 'wood' });
    for (const z of [-0.75, 0.95]) m.box(29, 1.5, 0.7, PAL.wood, { at: [0, 0, z], r: 0.15, mat: 'wood' });
    for (let i = 0; i < 5; i++) m.box(3.4, 0.1, 0.5, PAL.brass, { at: [-12 + i * 6, 1.2, 1.75], mat: 'metal' });
    return m;
  },
  springClip() { // 30 x 0.8 x 1
    const m = new Model().box(28.6, 0.5, 0.8, PAL.coral, { at: [0, 0.1, 0], r: 0.2, seg: 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.ring(0.36, 0.09, PAL.steel, { at: [s * (13.8 + i * 0.28), 0.42, 0], rot: [0, Math.PI / 2, 0], mat: 'metal', seg: 16 });
    return m;
  },
  cupboardDoor() { // 34 x 21.5 x 0.8, hinge at x = 0, lock at 18, 11
    const m = new Model().box(34, 21.5, 0.8, PAL.sage, { at: [17, 0, 0], r: 0.35, seg: 2 });
    m.cyl(1.75, 1.75, 0.3, PAL.brass, { at: [18, 11, 0.35], rot: [Math.PI / 2, 0, 0], mat: 'metal', seg: 32 }).ring(1.75, 0.16, 0xe7be6a, { at: [18, 11, 0.6], mat: 'metal' });
    m.cyl(0.42, 0.42, 0.08, PAL.ink, { at: [18, 11.35, 0.64], rot: [Math.PI / 2, 0, 0] }).box(0.36, 1.2, 0.08, PAL.ink, { at: [18, 10.2, 0.68], r: 0.03 });
    for (const y of [3, 17]) m.box(2.4, 2, 0.5, PAL.brass, { at: [1, y, 0.35], mat: 'metal' });
    return m.box(9, 3.6, 0.3, PAL.paper, { at: [27, 15.4, 0.35] }).box(6, 0.5, 0.3, PAL.coral, { at: [27, 17, 0.42] });
  },
  drone() { // centred on the body; the eye and rotors are live parts
    const m = new Model().ball(5, PAL.cream, { s: [1, 0.58, 1], seg: 36, g: 0.3 }).cyl(5.06, 5.06, 0.7, PAL.teal, { c: true, seg: 40 }).cyl(2.5, 2.2, 0.8, PAL.charcoal, { at: [0, -3.2, 0], seg: 28 });
    m.cyl(0.14, 0.14, 2.6, PAL.steel, { at: [-1.4, 2.4, -2], mat: 'metal' }).ball(0.4, PAL.coral, { at: [-1.4, 5.2, -2], mat: 'glow' }).box(3.4, 0.3, 1.4, PAL.coral, { at: [0, 2.75, 0], r: 0.12 });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
      m.box(1.1, 0.8, 5, PAL.slate, { at: [s * 6, 0.1, c * 6], rot: [0, a, 0], r: 0.3 }).cyl(0.7, 0.9, 1.5, PAL.charcoal, { at: [s * 8.5, -0.2, c * 8.5] });
      m.ring(3.2, 0.3, i < 2 ? PAL.coral : PAL.cream, { at: [s * 8.5, 1.1, c * 8.5], rot: [Math.PI / 2, 0, 0] });
    }
    return m;
  },

  // ---------- Checkpoint 5: the finale ----------
  plug() { // 3 x 2 x 4, prongs towards -z
    const m = new Model().box(3, 2, 2.9, PAL.coral, { at: [0, 0, 0.1], r: 0.5, seg: 3 }).box(2.2, 1.5, 0.5, PAL.charcoal, { at: [0, 0.25, -1.4], r: 0.12 });
    for (const x of [-0.6, 0.6]) m.box(0.26, 0.6, 1.1, PAL.brass, { at: [x, 0.7, -1.9], mat: 'metal', r: 0.06 });
    for (let i = 0; i < 3; i++) m.cyl(0.5 - i * 0.07, 0.5 - i * 0.07, 0.24, PAL.ink, { at: [0, 1, 1.5 + i * 0.3], rot: [Math.PI / 2, 0, 0] });
    return m;
  },
  hardback() { // 9 x 2.6 x 7
    return Props.book(9, 2.6, 7, PAL.teal, PAL.mustard).pic(5.6, 3.6, Tex.label('QUANTUM\nFOR CATS', { bg: '#2f8f8a', fg: '#f7e6c4', font: '900 40px Orbitron, sans-serif' }), { at: [0.2, 2.615, 0], rot: [-Math.PI / 2, 0, 0] });
  },
  chipSlot() { // holder on the emitter's side; opening towards -x
    return new Model().box(1.6, 4.6, 5, PAL.charcoal, { at: [0.9, 0, 0], r: 0.3 }).box(4, 1, 2, PAL.brass, { at: [3, 0.4, 0], mat: 'metal' }).box(4, 1, 2, PAL.brass, { at: [3, 3.2, 0], mat: 'metal' });
  },
  hand() { // palm down, fingers towards -z, wrist at z = 9
    const skin = 0xdba882, m = new Model();
    m.limb([[0, 3.6, 10, 3.2], [0, 3.8, 5, 4.2], [0, 3.4, -1, 4.8], [0, 3, -5, 4]], skin, { s: [1.35, 0.62, 1], sides: 26, at: [0, 1.2, 0], g: 0.15, mat: 'matte' });
    [[-4.7, 7.6], [-1.6, 9.6], [1.6, 9], [4.5, 6.6]].forEach(([x, l], i) => {
      const w = i === 3 ? 1.15 : 1.4;
      m.limb([[x * 0.92, 3.2, -2, w * 1.1], [x, 4, -5.5, w * 1.08], [x * 1.08, 3.2, -5 - l * 0.55, w], [x * 1.1, 1.3, -5 - l, w * 0.85]], skin, { sides: 16, g: 0.15, mat: 'matte' });
      m.ball(0.8, 0xf2cdb4, { at: [x * 1.1, 2.1, -5.2 - l], s: [0.9, 0.35, 1.1], rot: [0.75, 0, 0], mat: 'matte', g: 0 });
    });
    m.limb([[4.4, 3, 5, 2], [7.4, 2.8, 1, 1.75], [8.6, 1.9, -3, 1.4]], skin, { sides: 16, g: 0.15, mat: 'matte' }).ball(0.9, 0xf2cdb4, { at: [8.7, 2.9, -3.1], s: [0.8, 0.35, 1.1], rot: [0.3, 0, 0], mat: 'matte', g: 0 });
    return m.cyl(5, 4.7, 3.4, 0xeef2f4, { at: [0, 3.5, 9], rot: [Math.PI / 2, 0, 0], seg: 28, mat: 'fabric' }).cyl(4.7, 4.5, 1.2, 0x9fb4c8, { at: [0, 3.5, 8.2], rot: [Math.PI / 2, 0, 0], seg: 28, mat: 'fabric' });
  },
});
KitMat.capBlue = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3d6fb0).convertSRGBToLinear(), roughness: 0.35 });
