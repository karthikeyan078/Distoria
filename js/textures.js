// Canvas-generated textures (no image files needed).
const Tex = {
  make(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
  },

  wrapText(g, text, x, y, maxW, lh) {
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line ? line + ' ' + word : word;
        if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += lh; line = word; }
        else line = test;
      }
      g.fillText(line, x, y);
      y += lh;
    }
    return y;
  },

  noise(g, w, h, amt) {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amt;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
  },

  sticky(text, color = '#ffe66d') {
    return this.make(256, 256, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, 0, 40);
      gr.addColorStop(0, 'rgba(0,0,0,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, 40);
      g.fillStyle = '#1f2a44';
      g.font = '600 30px Caveat, cursive';
      g.textBaseline = 'top';
      this.wrapText(g, text, 16, 20, 224, 29);
    });
  },

  keycap(label, w = 128, h = 128) {
    return this.make(w, h, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#eef1f5'); gr.addColorStop(1, '#c4cad5');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#98a1b2'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#1c2333';
      g.font = `bold ${label.length > 1 ? 40 : 70}px "Share Tech Mono", monospace`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, w / 2, h / 2 + 4);
    });
  },

  mug() {
    return this.make(1024, 256, (g, w, h) => {
      g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
      const logo = (cx) => {
        g.save(); g.translate(cx, 88);
        g.strokeStyle = '#2563eb'; g.lineWidth = 5;
        for (let i = 0; i < 3; i++) {
          g.save(); g.rotate(i * Math.PI / 3);
          g.beginPath(); g.ellipse(0, 0, 46, 15, 0, 0, Math.PI * 2); g.stroke();
          g.restore();
        }
        g.fillStyle = '#ef4444'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
        g.restore();
        g.fillStyle = '#1e3a8a';
        g.font = '900 66px Orbitron, sans-serif';
        g.textAlign = 'center';
        g.fillText('ATOM', cx, 200);
      };
      logo(w * 0.5); logo(0); logo(w);
    });
  },

  carpet() {
    return this.make(256, 256, (g, w, h) => {
      g.fillStyle = '#272c38'; g.fillRect(0, 0, w, h);
      this.noise(g, w, h, 26);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
    }, [24, 24]);
  },

  laminate() {
    return this.make(512, 512, (g, w, h) => {
      g.fillStyle = '#c4c9d2'; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.05;
      for (let i = 0; i < 60; i++) {
        g.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#7b8494';
        g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 3);
      }
      g.globalAlpha = 1;
      this.noise(g, w, h, 10);
    }, [2, 1]);
  },

  paperDoc() {
    return this.make(256, 362, (g, w, h) => {
      g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f2a44'; g.fillRect(24, 28, 140, 10);
      g.fillStyle = '#9aa3b2';
      for (let y = 60; y < h - 30; y += 14) g.fillRect(24, y, 150 + Math.random() * 60, 4);
    });
  },

  city() {
    return this.make(1024, 512, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#060b1d'); sky.addColorStop(1, '#1c2752');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#dfe7ff'; g.beginPath(); g.arc(820, 90, 34, 0, Math.PI * 2); g.fill();
      for (let layer = 0; layer < 2; layer++) {
        let x = -20;
        while (x < w) {
          const bw = 40 + Math.random() * 90;
          const bh = (layer ? 140 : 220) + Math.random() * (layer ? 160 : 200);
          g.fillStyle = layer ? '#0a1024' : '#111a36';
          g.fillRect(x, h - bh, bw, bh);
          for (let wy = h - bh + 10; wy < h - 8; wy += 14) {
            for (let wx = x + 6; wx < x + bw - 8; wx += 11) {
              if (Math.random() < (layer ? 0.22 : 0.12)) {
                g.fillStyle = Math.random() < 0.8 ? 'rgba(255,214,140,0.85)' : 'rgba(140,200,255,0.85)';
                g.fillRect(wx, wy, 5, 7);
              }
            }
          }
          x += bw + 4;
        }
      }
    });
  },

  label(text, { w = 256, h = 128, bg = '#1b1f27', fg = '#00e5ff', font = '700 56px Orbitron, sans-serif', border = null } = {}) {
    return this.make(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
      g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = text.split('\n');
      lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (h / (lines.length + 0.5))));
    });
  },

  pcb() {
    return this.make(1024, 1024, (g, w, h) => {
      g.fillStyle = '#0b3a28'; g.fillRect(0, 0, w, h);
      this.noise(g, w, h, 10);
      g.lineCap = 'round';
      for (let i = 0; i < 140; i++) {
        g.strokeStyle = Math.random() < 0.7 ? 'rgba(201,164,72,0.55)' : 'rgba(70,200,160,0.45)';
        g.lineWidth = 2 + Math.random() * 4;
        let x = Math.random() * w, y = Math.random() * h;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 4; s++) {
          if (Math.random() < 0.5) x += (Math.random() - 0.5) * 300; else y += (Math.random() - 0.5) * 300;
          g.lineTo(x, y);
        }
        g.stroke();
        g.fillStyle = 'rgba(220,190,110,0.8)'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(230,240,230,0.5)'; g.font = '28px "Share Tech Mono", monospace';
      g.fillText('QCP-MB rev0.9', 60, 980); g.fillText('C12  R40  U7', 700, 60);
    });
  },

  cork() {
    return this.make(256, 256, (g, w, h) => {
      g.fillStyle = '#a47447'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < 0.5 ? '#7d5531' : '#c49a6c'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
  },

  glow(color = '0,229,255') {
    return this.make(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, `rgba(${color},1)`);
      gr.addColorStop(0.3, `rgba(${color},0.45)`);
      gr.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  },
};
