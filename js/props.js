// Office props in the "stylized miniature adventure" style: chunky rounded shapes, warm muted colours,
// and one bright accent colour for anything the player can use. Every prop stands on y = 0.
const PAL = {
  cream: 0xf1e6d2, beige: 0xdcc8a8, sand: 0xc4aa84, wood: 0xc08a56, walnut: 0x80563a, steel: 0x98a1a6, slate: 0x58626a, charcoal: 0x343a40, ink: 0x22262b,
  teal: 0x2f8f8a, coral: 0xea6a4c, mustard: 0xefb93a, sage: 0x8fa582, navy: 0x3d5470, brick: 0xa8483c, pink: 0xf08fa6, leaf: 0x5c9150, paper: 0xfaf4e6, brass: 0xd0a04a,
};

Object.assign(Tex, {
  // Tiling wood grain, near-white so the model's own colour tints it.
  wood() {
    return this.make(1024, 1024, (g, w, h) => {
      g.fillStyle = '#e9dccb'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 190; i++) {
        const y0 = Math.random() * h, a = 3 + Math.random() * 12, p = Math.random() * 6.28, f = 1 + Math.floor(Math.random() * 2);
        g.strokeStyle = Math.random() < 0.6 ? `rgba(120,78,45,${0.05 + Math.random() * 0.16})` : `rgba(255,248,232,${0.1 + Math.random() * 0.25})`;
        g.lineWidth = 1 + Math.random() * 5;
        for (const off of [-h, 0, h]) {
          g.beginPath();
          for (let x = 0; x <= w; x += 16) g.lineTo(x, off + y0 + Math.sin((x / w) * 6.283 * f + p) * a);
          g.stroke();
        }
      }
      for (let i = 0; i < 5; i++) { // painted knots
        const x = 100 + Math.random() * (w - 200), y = 60 + Math.random() * (h - 120);
        for (let k = 5; k > 0; k--) { g.strokeStyle = `rgba(105,64,36,${0.1 + (5 - k) * 0.05})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, k * 12, k * 4, 0, 0, 7); g.stroke(); }
      }
    }, [1, 1]);
  },
  // Carpet: short soft tufts in every direction, like felt seen from very close.
  loops() {
    return this.make(1024, 1024, (g, w, h) => {
      g.fillStyle = '#c9bfb0'; g.fillRect(0, 0, w, h);
      g.lineCap = 'round';
      for (let i = 0; i < 15000; i++) {
        const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = 6 + Math.random() * 12, t = i / 15000;
        const v = 168 + t * 50 + Math.random() * 28, dx = Math.cos(a) * l, dy = Math.sin(a) * l;
        g.strokeStyle = `rgba(${v},${v - 7},${v - 18},0.75)`; g.lineWidth = 2.5 + Math.random() * 3;
        for (const ox of [0, x > w - 20 ? -w : x < 20 ? w : null]) for (const oy of [0, y > h - 20 ? -h : y < 20 ? h : null]) {
          if (ox === null || oy === null) continue;
          g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + dx * 0.5 - dy * 0.3, y + oy + dy * 0.5 + dx * 0.3, x + ox + dx, y + oy + dy); g.stroke();
        }
      }
    }, [1, 1]);
  },
  report() {
    return this.make(1024, 1448, (g, w, h) => {
      g.fillStyle = '#f6efe0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3d5470'; g.fillRect(70, 70, w - 140, 12); g.font = '900 54px Orbitron, sans-serif'; g.fillText('INCIDENT REPORT', 70, 160);
      g.fillStyle = '#c4473a'; g.font = '700 30px Orbitron, sans-serif'; g.fillText('PHASE EMITTER  /  BUILD 0.9.3', 70, 212);
      g.fillStyle = '#54504a'; g.font = '30px "Share Tech Mono", monospace';
      this.wrapText(g, `Test 41: paperclip shrank to 2 percent of its size and came back unharmed.
 
Test 42: coffee mug shrank. The coffee did not. Desk cleaned.
 
Test 43: lens cracked again. One shard is missing. If you find it, do NOT touch it with bare hands.
 
Test 44: the cat walked into the beam. Four minutes small, then normal. She is fine. She is angry.
 
Next step: save the calibration file before anyone stays late at this desk.`, 70, 300, w - 150, 42);
      g.strokeStyle = '#2f8f8a'; g.lineWidth = 7; g.beginPath(); g.moveTo(80, 1290); g.bezierCurveTo(140, 1190, 180, 1350, 230, 1270); g.bezierCurveTo(270, 1210, 290, 1330, 390, 1260); g.stroke();
    });
  },
  weave() {
    return this.make(256, 256, (g, w, h) => {
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const v = 212 + ((x + y) % 2) * 20 + Math.random() * 14; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 8, y * 8, 7, 7); }
    }, [14, 14]);
  },
  softBox() {
    return this.make(128, 128, (g, w) => {
      const img = g.createImageData(w, w);
      const f = (v) => smooth(clamp(Math.min(v, w - 1 - v) / (w * 0.3), 0, 1));
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255 * f(x) * f(y); }
      g.putImageData(img, 0, 0);
    });
  },
  keyTop(text, { bg = '#f3e9d6', fg = '#2b211a', w = 160, h = 160 } = {}) {
    return this.make(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.roundRect(w * 0.09, h * 0.07, w * 0.82, h * 0.8, 22); g.fill();
      g.fillStyle = fg; g.font = `700 ${text.length > 1 ? 40 : 96}px Orbitron, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 2);
    });
  },
  // Only the side facing the monitor has the word on it.
  mugPrint() {
    return this.make(2048, 512, (g, w, h) => {
      g.fillStyle = '#f7efdf'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2f8f8a'; g.fillRect(0, h - 54, w, 54);
      g.translate(w / 2, 165);
      g.strokeStyle = '#ea6a4c'; g.lineWidth = 11;
      for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, 0, 108, 34, 0, 0, 7); g.stroke(); g.restore(); }
      g.fillStyle = '#efb93a'; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill();
      g.fillStyle = '#3d5470'; g.font = '900 136px Orbitron, sans-serif'; g.textAlign = 'center'; g.fillText('ATOM', 0, 248);
    });
  },
  poster(kind) {
    return this.make(512, 720, (g, w, h) => {
      const col = { atom: ['#2f6f78', '#f7e6c4'], off: ['#d9674a', '#fff3dc'], team: ['#e8b548', '#3d3a38'] }[kind];
      g.fillStyle = col[0]; g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = col[1]; g.lineWidth = 14; g.strokeRect(24, 24, w - 48, h - 48);
      g.save(); g.translate(w / 2, 265);
      if (kind === 'atom') { for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, 0, 150, 48, 0, 0, 7); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); }
      else if (kind === 'off') { g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 110, -1, Math.PI + 1); g.stroke(); g.beginPath(); g.moveTo(0, -145); g.lineTo(0, -20); g.stroke(); }
      else { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-110 + i * 110, -50, 38, 0, 7); g.fill(); g.beginPath(); g.ellipse(-110 + i * 110, 75, 50, 70, 0, Math.PI, 0); g.fill(); } }
      g.restore();
      g.textAlign = 'center'; g.font = '900 46px Orbitron, sans-serif';
      ({ atom: ['THINK SMALL.', 'DREAM BIG.'], off: ['TURN IT OFF', 'AND ON AGAIN'], team: ['ONE TEAM', 'ONE BUILD'] }[kind]).forEach((t, i) => g.fillText(t, w / 2, 545 + i * 62));
    });
  },
  whiteboard() {
    return this.make(1024, 576, (g, w, h) => {
      g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
      g.font = '600 52px Caveat, cursive'; g.lineWidth = 5; g.lineCap = 'round';
      const box = (x, y, t, c) => { g.strokeStyle = g.fillStyle = c; g.beginPath(); g.roundRect(x, y, 190, 84, 12); g.stroke(); g.textAlign = 'center'; g.fillText(t, x + 95, y + 56); };
      g.fillStyle = '#3d5470'; g.fillText('SPRINT 12: Phase Emitter', 50, 70);
      box(60, 130, 'laser', '#c4473a'); box(330, 130, 'lens', '#2f8f8a'); box(600, 130, 'coils x3', '#3d5470');
      g.strokeStyle = '#444'; for (const x of [256, 526]) { g.beginPath(); g.moveTo(x, 172); g.lineTo(x + 66, 172); g.lineTo(x + 50, 160); g.moveTo(x + 66, 172); g.lineTo(x + 50, 184); g.stroke(); }
      g.textAlign = 'left'; g.fillStyle = '#c4473a'; g.fillText('DO NOT demo on people!!', 60, 300);
      g.fillStyle = '#3d5470'; ['- fix calibration file', '- buy cat food', '- call Liyan back?'].forEach((t, i) => g.fillText(t, 80, 375 + i * 62));
      g.strokeStyle = '#2f8f8a'; g.beginPath(); g.moveTo(600, 520); g.lineTo(600, 300); g.moveTo(600, 520); g.lineTo(960, 520); g.stroke();
      g.strokeStyle = '#c4473a'; g.beginPath(); g.moveTo(610, 330); g.bezierCurveTo(700, 340, 760, 500, 950, 508); g.stroke();
    });
  },
  clock() { // 11:47
    return this.make(256, 256, (g) => {
      g.translate(128, 128); g.fillStyle = '#fbf3e2'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill();
      g.strokeStyle = '#343a40'; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(0, -112); g.lineTo(0, -96); g.stroke(); g.restore(); }
      const hand = (a, l, w, c) => { g.save(); g.rotate(a); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 12); g.lineTo(0, -l); g.stroke(); g.restore(); };
      hand((11 + 47 / 60) * Math.PI / 6, 58, 12, '#343a40'); hand(47 * Math.PI / 30, 88, 8, '#343a40'); hand(1.1, 92, 3, '#ea6a4c');
    });
  },
  deskPad() {
    return this.make(1024, 788, (g, w, h) => {
      g.fillStyle = '#35566b'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 4;
      for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.2 + i * 62 + Math.sin(x / 130 + i * 0.5) * 34); g.stroke(); }
      g.setLineDash([16, 10]); g.strokeStyle = '#efb93a'; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32);
      g.fillStyle = 'rgba(247,230,196,0.85)'; g.font = '900 54px Orbitron, sans-serif'; g.fillText('QCP LABS', 56, h - 56);
    });
  },
  codeScreen(hue) {
    return this.make(512, 300, (g, w, h) => {
      g.fillStyle = '#16202b'; g.fillRect(0, 0, w, h);
      for (let y = 24; y < h - 14; y += 18) { let x = 24 + Math.floor(Math.random() * 4) * 22; while (x < w * 0.8) { const l = 16 + Math.random() * 70; g.fillStyle = `hsl(${hue + Math.random() * 70},55%,62%)`; g.fillRect(x, y, l, 7); x += l + 10; if (Math.random() < 0.35) break; } }
    });
  },
});

// Small repeatable "random" so the office looks the same every time.
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const Props = {
  // ---------- things Liyan can shrink and grow (bright colours) ----------
  eraser() {
    const m = new Model().box(5, 2.6, 4, PAL.pink, { r: 0.55, seg: 2, mat: 'matte' });
    m.box(3, 2.64, 4.08, PAL.paper, { at: [0.75, -0.02, 0], r: 0.45, seg: 2 }).box(0.5, 2.68, 4.12, PAL.navy, { at: [-0.5, -0.04, 0], r: 0.4 }).box(0.5, 2.68, 4.12, PAL.teal, { at: [2, -0.04, 0], r: 0.4 });
    return m;
  },
  notePad() {
    const m = new Model();
    for (let i = 0; i < 6; i++) m.box(5 - (i % 2) * 0.12, 0.45, 5, i % 2 ? 0xf2cf52 : PAL.mustard, { at: [0, i * 0.43, 0], rot: [0, (i % 3 - 1) * 0.025, 0], r: 0.06, mat: 'matte' });
    return m.pic(4.8, 4.8, Tex.sticky('TODO:\n1. coffee\n2. fix emitter\n3. sleep?', '#f7cf4e'), { at: [0, 2.62, 0], rot: [-Math.PI / 2, 0, 0.02] });
  },
  tapeDispenser() {
    const m = new Model().box(6, 1.5, 6, PAL.teal, { r: 0.5, seg: 2 });
    for (const x of [-2.4, 2.4]) m.box(1.2, 3.9, 5.2, PAL.teal, { at: [x, 0, -0.3], r: 0.55, seg: 2 });
    m.cyl(1.85, 1.85, 3, 0xf2dfae, { at: [0, 2.05, -0.4], rot: [0, 0, Math.PI / 2], c: true, b: 0.1, seg: 32, mat: 'gloss' }).cyl(0.9, 0.9, 3.5, PAL.cream, { at: [0, 2.05, -0.4], rot: [0, 0, Math.PI / 2], c: true });
    m.box(3.2, 0.06, 2.6, 0xf2dfae, { at: [0, 2.9, 1.5], rot: [0.55, 0, 0], mat: 'gloss', r: 0.02 }).box(3.4, 0.9, 0.3, PAL.steel, { at: [0, 1.4, 2.6], mat: 'metal' });
    for (let i = -4; i <= 4; i++) m.add(new THREE.ConeGeometry(0.17, 0.4, 4), PAL.steel, { at: [i * 0.36, 2.45, 2.6], mat: 'metal' });
    return m;
  },
  stapler() {
    const m = new Model().box(3, 0.6, 10, PAL.charcoal, { r: 0.25 }).box(1.6, 0.3, 2, PAL.steel, { at: [0, 0.55, 3.4], mat: 'metal' });
    m.box(2.2, 0.7, 8.6, PAL.steel, { at: [0, 1.15, 0], mat: 'metal' }).box(2.8, 1.3, 9.6, PAL.coral, { at: [0, 1.7, 0], r: 0.55, seg: 3 });
    return m.cyl(0.5, 0.5, 3, PAL.steel, { at: [0, 1.3, -4], rot: [0, 0, Math.PI / 2], c: true, mat: 'metal' }).box(1.4, 0.06, 4, PAL.cream, { at: [0, 2.97, 0.5], r: 0.03 });
  },
  coin() {
    return new Model().cyl(1.6, 1.6, 0.42, PAL.brass, { b: 0.06, seg: 36, mat: 'metal' }).ring(1.38, 0.1, 0xe7be6a, { at: [0, 0.42, 0], rot: [Math.PI / 2, 0, 0], mat: 'metal' })
      .add(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 6), 0xe7be6a, { at: [0, 0.44, 0], mat: 'metal' });
  },
  paperBall(d, seed = 1) {
    const g = new THREE.IcosahedronGeometry(d / 2, 5), P = g.attributes.position, v = new V3(), r = seeded(seed * 131 + 7);
    const cuts = [...Array(26)].map(() => ({ n: new V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: (0.74 + r() * 0.2) * d / 2 }));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      let k = 1, near = 9;
      for (const c of cuts) { const t = v.dot(c.n); if (t <= 0) continue; const f = c.d / t; if (f < k) { near = k - f; k = f; } else near = Math.min(near, f - k); }
      v.multiplyScalar(k + (near < 0.05 ? 0.06 : 0));
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); // not indexed: every fold gets a crisp facet
    return new Model().add(g, PAL.paper, { at: [0, d / 2 - d * 0.04, 0], mat: 'matte', g: 0.3 });
  },
  book(w, h, d, color, band = PAL.cream) {
    const t = h * 0.11;
    const m = new Model().box(w - 0.3, h - t * 2, d - 0.4, PAL.paper, { at: [0.1, t, 0], r: 0.04, mat: 'matte' });
    for (const y of [0, h - t]) m.box(w, t, d, color, { at: [0, y, 0], r: t * 0.4 });
    m.box(t * 1.4, h, d, color, { at: [-w / 2 + t * 0.5, 0, 0], r: t * 0.6 });
    return m.box(0.1, h * 0.5, d * 0.3, band, { at: [-w / 2 - 0.05, h * 0.25, 0], r: 0.02 });
  },
  penCup() {
    const m = new Model();
    m.lathe([[0, 0], [3.6, 0], [3.9, 0.25], [4, 0.6], [4, 10.6], [3.9, 10.9], [3.7, 11], [3.5, 10.8], [3.5, 1], [0, 1]], PAL.mustard, { seg: 40 });
    for (const y of [2, 8.6]) m.ring(4, 0.16, PAL.cream, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], seg: 40 });
    const pen = (c, x, z, rx, rz, pencil) => {
      const p = new Model().cyl(0.45, 0.45, 13, c, { seg: pencil ? 6 : 14, b: 0.05 });
      if (pencil) p.cyl(0.46, 0.46, 1, PAL.steel, { at: [0, 13, 0], mat: 'metal' }).cyl(0.42, 0.42, 1, PAL.pink, { at: [0, 14, 0], b: 0.2 });
      else p.cyl(0.4, 0.48, 1.6, PAL.ink, { at: [0, 13, 0] }).box(0.2, 3, 0.2, PAL.steel, { at: [0.55, 11, 0], mat: 'metal' });
      for (const q of p.parts) { q.geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))); q.geo.translate(x, 1.4, z); m.parts.push(q); }
    };
    pen(0x3566b8, -1, -0.8, 0.12, 0.13); pen(PAL.coral, 1.2, 0.4, -0.1, -0.16); pen(0xf0b63a, -0.3, 1.2, 0.1, 0.06, true); pen(PAL.leaf, 0.8, -1.3, -0.1, -0.1);
    return m;
  },
  usb() { // lies along z with the plug at -z, centred on the body
    return new Model().box(1.8, 0.9, 4, PAL.coral, { c: true, r: 0.3, seg: 2 }).box(1.2, 0.45, 1.6, PAL.steel, { c: true, at: [0, 0, -2.7], mat: 'metal', r: 0.04 })
      .box(0.25, 0.1, 0.3, PAL.ink, { c: true, at: [-0.28, 0.2, -2.9] }).box(0.25, 0.1, 0.3, PAL.ink, { c: true, at: [0.28, 0.2, -2.9] })
      .box(1.2, 0.06, 1.6, PAL.cream, { c: true, at: [0, 0.45, -0.4] }).ring(0.4, 0.12, PAL.steel, { at: [0, 0, 2.2], rot: [Math.PI / 2, 0, 0], mat: 'metal' });
  },

  // ---------- on Peter's desk ----------
  mug() {
    const m = new Model();
    m.lathe([[0, 0], [3.4, 0], [4, 0.3], [4.3, 0.9], [4.46, 2], [4.46, 9.3], [4.4, 9.8], [4.2, 10], [4, 9.8], [3.95, 9], [3.9, 1.4], [0, 1.2]], PAL.cream, { seg: 48, mat: 'gloss', g: 0.12 });
    const side = new THREE.CylinderGeometry(4.49, 4.49, 7.3, 64, 1, true);
    m.add(side, 0xffffff, { at: [0, 5.4, 0], g: 0, mat: new THREE.MeshStandardMaterial({ map: Tex.mugPrint(), roughness: 0.25 }) });
    m.add(new THREE.CircleGeometry(3.95, 36), 0x4a2a17, { at: [0, 8.2, 0], rot: [-Math.PI / 2, 0, 0], mat: 'gloss', g: 0 }).ring(3.7, 0.12, 0x8a5a35, { at: [0, 8.2, 0], rot: [Math.PI / 2, 0, 0] });
    return m.tube([[4.3, 7.9, 0], [6.2, 8.2, 0], [7.4, 6.6, 0], [7.1, 4, 0], [5.6, 2.7, 0], [4.3, 2.9, 0]], 0.62, PAL.teal, { sides: 12, n: 30, mat: 'gloss' });
  },
  lamp() { // same joints as before: base at 0,0 · shade over (-10, 33, 19)
    const m = new Model().cyl(7.6, 8, 1.5, PAL.teal, { seg: 40, b: 0.4 }).cyl(2, 2.6, 1.6, PAL.brass, { at: [0, 1.4, 0], mat: 'metal' });
    const a = new V3(0, 2.6, 0), b = new V3(3, 31, 3), c = new V3(-10, 36.6, 18);
    const rod = (p, q, off) => m.tube([[p.x, p.y, p.z + off], [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2 + off], [q.x, q.y, q.z + off]], 0.5, PAL.teal, { sides: 10 });
    for (const o of [-0.9, 0.9]) { rod(a, b, o); rod(b, c, o); }
    for (const p of [a, b, c]) m.cyl(1.3, 1.3, 3.4, PAL.brass, { at: [p.x, p.y, p.z], rot: [Math.PI / 2, 0, 0], c: true, mat: 'metal' });
    m.tube([[1, 6, 2], [3, 18, 4.4], [3, 29, 5]], 0.22, PAL.steel, { mat: 'metal' });
    m.lathe([[1.4, 5], [2.4, 4.8], [3, 4], [6.6, -2.6], [6.9, -3.2], [6.4, -3], [2.6, 3.6], [0, 4]], PAL.teal, { at: [-10, 33, 19], rot: [-0.25, 0, 0.12], seg: 36, mat: 'leaf' });
    return m.ball(2.2, 0xffe9bf, { at: [-10, 31.6, 19], mat: 'glow', g: 0 });
  },
  monitor() { // screen surface is added by the world; neck at z = 0
    const m = new Model().box(21, 1.5, 15, PAL.steel, { at: [0, 0, 3], r: 0.7, seg: 2 }).box(5, 12, 2.6, PAL.steel, { at: [0, 1, 0], r: 0.8, seg: 2 });
    m.box(56, 34, 3, PAL.charcoal, { at: [0, 10, 0.5], r: 1.3, seg: 3 }).box(38, 24, 3.6, PAL.slate, { at: [0, 15, -2], r: 1.6, seg: 2 });
    for (let i = 0; i < 9; i++) m.box(22, 0.5, 0.3, PAL.ink, { at: [0, 29 + i * 0.95, -3.8] });
    m.box(6, 1.6, 2, PAL.charcoal, { at: [0, 43.8, 0.8], r: 0.6, seg: 2 }).cyl(0.45, 0.45, 0.3, PAL.ink, { at: [0, 44.6, 1.8], rot: [Math.PI / 2, 0, 0], mat: 'gloss' });
    m.box(9, 0.5, 0.2, PAL.sand, { at: [0, 10.5, 2], r: 0.1 });
    return m.tube([[2, 6, -1.6], [5, 3, -3], [3, 0.4, -5], [12, 0.35, -8]], 0.35, PAL.ink, { n: 30 });
  },
  tower() { // centre of the base; 22 x 42 x 44, front at z = 22, window on +x
    const m = new Model().box(22, 41.4, 44, PAL.slate, { at: [0, 0.6, 0], r: 1.1, seg: 2 });
    for (const [x, z] of [[-9, -19], [9, -19], [-9, 19], [9, 19]]) m.box(2.6, 0.7, 4, PAL.ink, { at: [x, 0, z] });
    // front: cream panel, wooden strip, vent slots
    m.box(19.6, 39.4, 0.5, PAL.cream, { at: [0, 1.6, 21.9], r: 0.2 }).box(3, 38.4, 0.4, PAL.wood, { at: [-7.6, 2.1, 22.05], r: 0.12, mat: 'wood', grain: true });
    for (let i = 0; i < 10; i++) m.box(10.5, 0.7, 0.22, PAL.slate, { at: [1.8, 17.5 + i * 1.6, 22.12], r: 0.1 });
    m.box(10.5, 3, 0.25, PAL.charcoal, { at: [1.8, 35.5, 22.12], r: 0.2 }).cyl(0.5, 0.5, 0.2, PAL.coral, { at: [-1.6, 37, 22.2], rot: [Math.PI / 2, 0, 0] });
    for (const x of [1.4, 3.4]) m.cyl(0.42, 0.42, 0.2, PAL.ink, { at: [x, 2.3, 22.1], rot: [Math.PI / 2, 0, 0] }).ring(0.5, 0.1, x < 2 ? PAL.leaf : PAL.pink, { at: [x, 2.3, 22.2] });
    // glass side: dark inside with parts showing
    m.box(0.3, 34, 36, PAL.ink, { at: [10.95, 4, 0], r: 0.1 }).box(0.9, 4, 24, PAL.charcoal, { at: [11.1, 15, -3], r: 0.3 }).box(0.95, 0.8, 20, PAL.brass, { at: [11.15, 16.6, -3], mat: 'metal' });
    for (let i = 0; i < 4; i++) m.box(0.7, 9, 0.7, i % 2 ? PAL.teal : PAL.steel, { at: [11.1, 23.5, -2.9 + i * 1.1] });
    for (const z of [-17, 17]) for (const y of [5.6, 36.4]) m.cyl(0.6, 0.6, 0.5, PAL.steel, { at: [11, y, z], rot: [0, 0, -Math.PI / 2], mat: 'metal' });
    for (let i = 0; i < 12; i++) m.box(15, 0.14, 0.6, PAL.ink, { at: [0, 41.95, -14 + i * 1.6], r: 0.05 });
    return m;
  },
  mouse() { // 5.6 x 2.4 x 8.8
    const m = new Model().cyl(1, 1, 0.8, PAL.charcoal, { s: [2.62, 1, 4.15], b: 0.1, seg: 32 });
    const g = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, Math.sign(P.getX(i)) * Math.pow(Math.abs(P.getX(i)), 0.75) * 2.75, Math.pow(P.getY(i), 0.62) * 1.75, Math.sign(P.getZ(i)) * Math.pow(Math.abs(P.getZ(i)), 0.78) * 4.35);
    g.computeVertexNormals();
    m.add(g, PAL.cream, { at: [0, 0.45, 0], g: 0.15, s: [1, 1.08, 1] });
    m.box(0.14, 0.7, 3.6, PAL.slate, { at: [0, 1.7, -2.2] }).box(5.2, 0.12, 0.12, PAL.slate, { at: [0, 2.28, -0.3], r: 0.04 });
    return m.cyl(0.55, 0.55, 0.5, PAL.coral, { at: [0, 2.2, -2], rot: [0, 0, Math.PI / 2], c: true });
  },
  emitter() { // the Phase Emitter: brass and steel around a glowing core (core and rings are live parts)
    const m = new Model().cyl(5.4, 6, 1.4, PAL.charcoal, { seg: 8 }).cyl(4.6, 5.2, 1.7, PAL.steel, { at: [0, 1.3, 0], mat: 'metal' });
    m.cyl(3.6, 4.5, 1.6, PAL.steel, { at: [0, 12, 0], mat: 'metal' });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; m.tube([[Math.cos(a) * 5.1, 2, Math.sin(a) * 5.1], [Math.cos(a) * 5.7, 7.5, Math.sin(a) * 5.7], [Math.cos(a) * 4, 12.8, Math.sin(a) * 4]], 0.34, PAL.brass, { mat: 'metal' }); }
    return m.tube([[-4, 1, -2], [-7, 0.4, -4], [-6, 0.4, 3], [-9, 0.4, 5]], 0.3, PAL.coral, { n: 30 }).box(3, 0.9, 0.2, PAL.mustard, { at: [0, 0.3, 5.5] });
  },
  speaker() {
    return new Model().cyl(4.5, 5, 4, PAL.slate, { seg: 40, b: 0.8, mat: 'fabric' }).cyl(3.9, 3.9, 0.2, PAL.cream, { at: [0, 3.95, 0], seg: 36 }).box(1, 0.1, 0.25, PAL.slate, { at: [-1.2, 4.12, 0] }).box(1, 0.1, 0.25, PAL.slate, { at: [1.2, 4.12, 0] }).box(0.25, 0.1, 1, PAL.slate, { at: [1.2, 4.12, 0] });
  },
  notebook() {
    const m = Props.book(15, 1.6, 21, PAL.navy, PAL.mustard).box(0.8, 1.64, 21.1, PAL.coral, { at: [5, -0.02, 0], r: 0.05 });
    return m.pic(8, 3.4, Tex.label('PETER\nLAB NOTES', { bg: '#faf4e6', fg: '#3d5470', font: '700 40px Orbitron, sans-serif' }), { at: [-0.8, 1.62, -4], rot: [-Math.PI / 2, 0, 0] });
  },
  duck() { // every programmer needs one
    const m = new Model().ball(2.3, PAL.mustard, { at: [0, 1.7, 0], s: [1, 0.78, 1.2] }).ball(1.45, PAL.mustard, { at: [0, 4.1, 1.1] });
    m.ball(0.7, PAL.coral, { at: [0, 3.9, 2.5], s: [1, 0.45, 1] }).add(new THREE.ConeGeometry(0.9, 1.8, 12), PAL.mustard, { at: [0, 2.6, -2.5], rot: [-0.9, 0, 0] });
    for (const s of [-1, 1]) m.ball(0.2, PAL.ink, { at: [s * 0.62, 4.5, 2.2], mat: 'gloss' }).ball(1.2, 0xe2a52c, { at: [s * 1.9, 1.9, -0.3], s: [0.4, 0.7, 1.2] });
    return m;
  },
  cactus() {
    const m = new Model().lathe([[0, 0], [2.4, 0], [2.6, 0.2], [3.1, 4], [3.4, 4.2], [3.4, 5], [3, 5], [2.9, 4.4], [0, 4.4]], PAL.coral, { seg: 28 }).cyl(2.9, 2.9, 0.2, 0x5b4030, { at: [0, 4.3, 0], mat: 'matte' });
    const g = new THREE.SphereGeometry(2.3, 40, 18), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const k = 1 + Math.cos(Math.atan2(P.getZ(i), P.getX(i)) * 10) * 0.07; P.setXYZ(i, P.getX(i) * k, P.getY(i) * 1.3, P.getZ(i) * k); }
    g.computeVertexNormals();
    return m.add(g, PAL.leaf, { at: [0, 6.8, 0], mat: 'matte', g: 0.35 }).ball(0.7, PAL.pink, { at: [0.3, 9.8, 0.2], s: [1, 0.7, 1] });
  },

  // ---------- furniture ----------
  chair(detail = true) { // seat 45–52, five wheels at radius 27
    const m = new Model();
    m.cyl(4.2, 5.4, 4.4, PAL.charcoal, { at: [0, 5, 0] }).cyl(2.5, 2.9, 20, PAL.charcoal, { at: [0, 8, 0] }).cyl(1.5, 1.5, 20, PAL.steel, { at: [0, 26, 0], mat: 'metal' }).box(20, 3, 24, PAL.charcoal, { at: [0, 42.4, 0], r: 1 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3, s = Math.sin(a), c = Math.cos(a);
      m.box(4.4, 2.4, 24, PAL.steel, { at: [s * 14.5, 5.1, c * 14.5], rot: [0, a, 0], r: 1, seg: 2, mat: 'metal' }).cyl(0.9, 0.9, 4, PAL.steel, { at: [s * 26, 3.4, c * 26], mat: 'metal' });
      for (const o of detail ? [-1.45, 1.45] : [0]) { // twin wheels with hubs
        const x = s * 27 + c * o, z = c * 27 - s * o;
        m.cyl(2.75, 2.75, 1.7, PAL.ink, { at: [x, 2.75, z], rot: [0, a, Math.PI / 2], c: true, b: 0.5, seg: detail ? 26 : 12 });
        if (detail) m.cyl(1.3, 1.3, 1.9, PAL.sand, { at: [x, 2.75, z], rot: [0, a, Math.PI / 2], c: true, seg: 16 });
      }
      m.add(new THREE.SphereGeometry(3, 20, 8, 0, 6.283, 0, 1.2), PAL.charcoal, { at: [s * 27, 2.9, c * 27] });
    }
    m.box(50, 7.5, 48, 0x66858c, { at: [0, 44.7, 0], r: 3.4, seg: 4, mat: 'fabric' });
    m.box(46, 50, 7, 0x66858c, { at: [0, 56, 25], rot: [0.06, 0, 0], r: 3.3, seg: 4, mat: 'fabric' }).box(7, 22, 2.6, PAL.charcoal, { at: [0, 42, 29], r: 1 });
    for (const s of [-1, 1]) m.box(3, 18, 5, PAL.charcoal, { at: [s * 27, 48, 2], r: 1 }).box(6, 3, 26, PAL.ink, { at: [s * 27, 65, 0], r: 1.4, seg: 2 });
    return m.tube([[20, 44, 6], [30, 43.5, 8], [33, 43.5, 8]], 0.6, PAL.ink);
  },
  bin() {
    const m = new Model().lathe([[0, 0], [13.6, 0], [14.4, 0.6], [16, 33], [16.6, 34], [16.4, 35], [15.4, 34.8], [13.6, 2], [0, 1.6]], PAL.sage, { seg: 40, mat: 'leaf' });
    for (const y of [9, 17, 25]) m.ring(14.5 + y * 0.045, 0.35, 0x7b926f, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], seg: 40 });
    [[-5, 27, 3, 9], [6, 28, -3, 10], [1, 31, 6, 8], [-3, 30, -7, 8]].forEach(([x, y, z, d], i) => m.put(Props.paperBall(d, i + 3), [x, y, z]));
    return m.pic(12, 12, Tex.label('♻', { w: 128, h: 128, bg: '#8fa582', fg: '#f1e6d2', font: '90px sans-serif' }), { at: [0, 17, 15.55], rot: [-0.05, 0, 0] });
  },
  carton(w, h, d, text = 'FRAGILE') {
    const m = new Model().box(w, h, d, 0xc79a66, { r: 0.5, mat: 'matte' }).box(5, h + 0.16, d + 0.2, 0xe7cf9f, { at: [0, -0.04, 0], r: 0.4 });
    return m.pic(w * 0.32, w * 0.16, Tex.label(text, { bg: '#faf4e6', fg: '#a8483c', font: '900 44px Orbitron, sans-serif' }), { at: [-w * 0.28, h * 0.6, d / 2 + 0.15] });
  },
  plant(s = 1) {
    const r = seeded(7), m = new Model().lathe([[0, 0], [15, 0], [16, 1], [20, 34], [21, 35], [21, 38], [19, 38], [18.4, 35], [0, 34]], PAL.cream, { seg: 36, mat: 'matte' }).ring(17.8, 0.9, PAL.coral, { at: [0, 18, 0], rot: [Math.PI / 2, 0, 0], seg: 36 });
    m.cyl(18, 18, 1, 0x5b4030, { at: [0, 34, 0], mat: 'matte' });
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, len = 42 + r() * 34, up = 0.25 + (i / 22) * 0.75;
      m.add(kitGeo.leaf(len, 13 + r() * 6, 0.3), [0x5c9150, 0x6fa35a, 0x4c8050][i % 3], { at: [Math.sin(a) * 4, 35, Math.cos(a) * 4], rot: [0, a, 0], mat: 'leaf', g: 0.35, s: [1, 1 + up * 1.7, 1.1 - up * 0.45] });
    }
    return s === 1 ? m : new Model().put(m, [0, 0, 0], 0, s);
  },
  binders(w, rnd) { // a row of ring binders standing along x
    const m = new Model(), cols = [PAL.brick, PAL.navy, PAL.mustard, PAL.sage, PAL.teal, PAL.sand, PAL.slate];
    let x = 0;
    while (x < w - 7) {
      const t = 4.5 + rnd() * 2.5, h = 27 + rnd() * 5, c = cols[Math.floor(rnd() * cols.length)];
      if (rnd() < 0.12) { x += 8; continue; }
      m.box(t, h, 22, c, { at: [x + t / 2, 0, 0], r: 0.5 }).box(t * 0.6, 8, 0.3, PAL.cream, { at: [x + t / 2, h * 0.55, 11] }).add(new THREE.CircleGeometry(0.9, 10), PAL.steel, { at: [x + t / 2, 5, 11.1] });
      x += t + 0.4;
    }
    return m;
  },
  bookshelf(w, h, seed = 3) {
    const r = seeded(seed), m = new Model(), rows = Math.round(h / 44);
    for (const x of [-w / 2 + 1.5, w / 2 - 1.5]) m.box(3, h, 30, PAL.wood, { at: [x, 0, 0], mat: 'wood', grain: true });
    m.box(w - 4, h - 2, 1.5, PAL.walnut, { at: [0, 1, -14], mat: 'wood' });
    for (let i = 0; i <= rows; i++) m.box(w - 4, 3, 29, PAL.wood, { at: [0, i * ((h - 3) / rows), 0], mat: 'wood' });
    for (let i = 0; i < rows; i++) {
      const y = 3 + i * ((h - 3) / rows);
      if (i === 1) m.put(Props.plant(0.3), [w * 0.3, y, 0]).put(Props.binders(w * 0.6, r), [-w / 2 + 5, y, 1]);
      else if (i === rows - 1) m.put(Props.carton(26, 20, 22, 'CABLES'), [-w * 0.28, y, 1]).put(Props.duck(), [w * 0.1, y, 2], 0.4, 2.4).put(Props.binders(w * 0.25, r), [w * 0.22, y, 1]);
      else m.put(Props.binders(w - 10, r), [-w / 2 + 5, y, 1]);
    }
    return m;
  },
  cabinet(color = PAL.sand) { // filing cabinet 48 x 105 x 46
    const m = new Model().box(48, 105, 46, color, { r: 1.2, seg: 2 });
    for (let i = 0; i < 3; i++) m.box(44, 31, 1, color, { at: [0, 4 + i * 33.5, 23], r: 0.5 }).box(14, 1.6, 2.4, PAL.steel, { at: [0, 25 + i * 33.5, 24.4], mat: 'metal' }).box(10, 4, 0.4, PAL.cream, { at: [0, 16 + i * 33.5, 23.9] });
    return m;
  },
  partition(w, h, color = 0x9aa894) { // cubicle screen, centred
    const m = new Model().box(w, h, 4, color, { at: [0, 4, 0], r: 1.2, mat: 'fabric' }).box(w + 1, 3, 5, PAL.steel, { at: [0, h + 2, 0], r: 1 });
    for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) m.box(3, h + 4, 5, PAL.steel, { at: [x, 0, 0], r: 0.8 });
    return m;
  },
  // A colleague's desk: 160 wide, sitter at +z.
  workstation(screenMat, seed = 1) {
    const r = seeded(seed * 97 + 5), m = new Model().box(160, 3, 78, PAL.wood, { at: [0, 72, 0], mat: 'wood', r: 0.8 });
    for (const x of [-76, 76]) m.box(4, 72, 70, PAL.steel, { at: [x, 0, 0], r: 0.6 });
    m.put(Props.cabinet(PAL.cream), [52, 0, 4], 0, 0.67);
    for (const x of seed % 2 ? [-32, 28] : [0]) m.put(Props.monitor(), [x, 75, -20]).add(new THREE.PlaneGeometry(52, 31), 0xffffff, { at: [x, 102, -17.9], g: 0, mat: screenMat });
    m.box(42, 1.6, 13, PAL.cream, { at: [0, 75, 12], r: 0.5 });
    for (let k = 0; k < 4; k++) m.box(39, 0.9, 2.1, PAL.slate, { at: [0, 76.5, 8 + k * 2.7] });
    m.put(Props.mouse(), [32, 75, 12]).put(Props.penCup(), [-62, 75, -10]).put(Props.cactus(), [64, 75, -18], 0, 1.3).put(Props.book(16, 3, 22, [PAL.brick, PAL.teal, PAL.navy][seed % 3]), [-50, 75, 14], 0.3 + r());
    m.put(Props.chair(false), [-8 + r() * 20, 0, 66], r() * 1.2 - 0.6);
    return m.shade(170, 90, [0, 0.1, 0]);
  },
  cooler() {
    const m = new Model().box(32, 95, 32, PAL.cream, { r: 2, seg: 2 }).box(24, 26, 2, PAL.slate, { at: [0, 58, 15.6], r: 1 }).box(22, 2, 8, PAL.steel, { at: [0, 56, 18] });
    for (const [x, c] of [[-5, 0x4a8fd0], [5, PAL.coral]]) m.cyl(1.4, 1.4, 5, c, { at: [x, 72, 18] });
    return m.lathe([[0, 0], [5, 0], [6, 6], [13, 10], [14, 14], [14, 24], [13.4, 25], [14, 26], [14, 40], [12, 44], [0, 45]], 0x9fd3ea, { at: [0, 94, 0], mat: 'gloss' });
  },
  printer() {
    const m = new Model().box(60, 62, 54, PAL.cream, { r: 2, seg: 2 }).box(64, 34, 58, PAL.slate, { at: [0, 62, 0], r: 3, seg: 2 }).box(40, 3, 30, PAL.cream, { at: [0, 96, -6] }).box(44, 8, 4, PAL.ink, { at: [0, 74, 28] });
    for (const y of [8, 26, 44]) m.box(54, 15, 1, PAL.beige, { at: [0, y, 27] }).box(16, 2, 2, PAL.slate, { at: [0, y + 10, 27.6] });
    return m.box(30, 0.6, 20, PAL.paper, { at: [0, 76, 36], rot: [0.12, 0, 0] }).box(12, 1, 8, 0x7fe0d0, { at: [20, 96, 20], mat: 'glow' });
  },
  rack() { // server rack 70 x 200 x 60; lights are added by the world
    const m = new Model().box(70, 200, 60, PAL.charcoal, { r: 1.5 });
    for (let i = 0; i < 15; i++) m.box(60, 10.6, 1.4, i % 4 === 3 ? PAL.slate : PAL.ink, { at: [0, 8 + i * 12.4, 30], r: 0.4 });
    return m;
  },
  door() {
    const m = new Model().box(104, 214, 6, PAL.walnut, { r: 1, mat: 'wood', grain: true }).box(90, 204, 5, PAL.wood, { at: [0, 2, 2], mat: 'wood', grain: true, r: 0.6 }).box(22, 90, 1, 0x9fc0c4, { at: [22, 90, 4.6], mat: 'gloss' });
    return m.cyl(2, 2, 7, PAL.steel, { at: [-36, 102, 4], rot: [Math.PI / 2, 0, 0], mat: 'metal' }).box(14, 2, 2, PAL.steel, { at: [-31, 101, 10], mat: 'metal' });
  },
  backpack() {
    const m = new Model().box(34, 46, 18, PAL.navy, { r: 7, seg: 4, mat: 'fabric' }).box(27, 22, 7, 0x4d6888, { at: [0, 4, 9], r: 3, seg: 3, mat: 'fabric' });
    return m.tube([[-13, 16, 12.6], [0, 17, 12.9], [13, 16, 12.6]], 0.4, PAL.brass, { mat: 'metal' }).tube([[-6, 44, 0], [-4, 52, 0], [4, 52, 0], [6, 44, 0]], 1.2, PAL.mustard);
  },

  // ---------- little things on the floor ----------
  paperclip(color = PAL.steel) {
    return new Model().tube([[-0.35, 0.1, 0.9], [-0.35, 0.1, -0.9], [0, 0.1, -1.3], [0.35, 0.1, -0.9], [0.35, 0.1, 1.1], [0, 0.12, 1.55], [-0.6, 0.14, 1.1], [-0.6, 0.12, -0.9], [-0.15, 0.1, -1.65], [0.6, 0.1, -1.1], [0.6, 0.1, 0.6]], 0.07, color, { mat: 'metal', n: 60, sides: 6 });
  },
  pencil() { // lies along x
    const R = [0, 0, Math.PI / 2], m = new Model().cyl(0.5, 0.5, 13, PAL.mustard, { at: [6.5, 0.46, 0], rot: R, seg: 6, b: 0.03 });
    return m.cyl(0.1, 0.5, 1.8, 0xe8c79a, { at: [-6.5, 0.46, 0], rot: R, seg: 6, b: 0 }).cyl(0, 0.16, 0.5, PAL.ink, { at: [-8, 0.46, 0], rot: R, b: 0 }).cyl(0.52, 0.52, 1.1, PAL.steel, { at: [7.6, 0.46, 0], rot: R, mat: 'metal' }).cyl(0.48, 0.48, 1, PAL.pink, { at: [8.6, 0.46, 0], rot: R });
  },
};
