// Peter's monitor: a tiny fake OS drawn onto a canvas and used as a texture.
// States: code, beam, off, static, boot, login, welcome, pe, desktop, folder, copying, done, terminal, message.
// Desktop behaviour (icons / folder rows / click actions) comes from a per-checkpoint config.
const PASSWORD = 'BUPN'; // "ATOM" shifted forward by one letter

const SCREEN_CODE = [
  '// QCP — Quantum Compression Program  v0.9.3-unstable',
  'import { PhaseEmitter } from "./hardware/pe";',
  'const field = new CompressionField({ ratio: 0.024 });',
  '',
  'function compress(target) {',
  '  const lattice = scan(target, RES.MAX);',
  '  lattice.forEach(a => a.phase += PE.freq * dt);',
  '  return field.fold(lattice, Math.PI / QUBITS);',
  '}',
  '',
  'while (PE.online) {',
  '  const subject = sensor.detect();',
  '  if (subject) compress(subject);   // TODO: safety lock??',
  '  feedback += server.link.echo();',
  '}',
  'WARN  calibration offset unbounded',
  'ERROR 0x5HR1NK feedback loop exceeds tolerance',
];

const SCREEN_CFG = {
  // Checkpoint 1: find "Calibrated Files", copy calibration_core.qcf to USB
  cp1: {
    icons: [
      { id: 'bin', label: 'Recycle Bin', x: 40, y: 30, kind: 'bin' },
      { id: 'notes', label: 'notes.txt', x: 40, y: 160, kind: 'file' },
      { id: 'qcp', label: 'QCP.exe', x: 40, y: 290, kind: 'exe' },
      { id: 'projects', label: 'Projects', x: 190, y: 30, kind: 'folder' },
      { id: 'old', label: 'Calibration_OLD', x: 465, y: 250, kind: 'folder' },
      { id: 'music', label: 'Music', x: 880, y: 40, kind: 'folder' },
      { id: 'calib', label: 'Calibrated Files', x: 880, y: 420, kind: 'folder' },
    ],
    onIcon(id, s) {
      switch (id) {
        case 'calib':
          s.openFolder('Calibrated Files', [
            { id: 'file', name: 'calibration_core.qcf', size: '2.4 MB', kind: 'qcf' },
            { id: 'readme', name: 'readme_peter.txt', size: '1 KB', kind: 'file' },
            { id: 'log', name: 'emitter_log.csv', size: '88 KB', kind: 'file' },
          ]);
          s.onEvent('open-folder');
          break;
        case 'old': s.showPopup('Calibration_OLD', 'This folder is empty.\n(Last modified 3 days ago)'); s.onEvent('open-decoy'); break;
        case 'bin': s.showPopup('Recycle Bin', 'Contains 1 item:\n"ethics_review_DRAFT.docx"'); break;
        case 'notes': s.showPopup('notes.txt', '- buy cat food\n- fix PE frequency drift (4.7 GHz?)\n- test QCP on something bigger than a paperclip'); break;
        case 'qcp': s.showPopup('QCP.exe', 'Quantum Compression Program is RUNNING.\nProcess locked by SYSTEM.'); s.glitch = 1; break;
        case 'projects': s.showPopup('Projects', 'Access restricted.\nSandbox lock engaged by QCP.exe'); break;
        case 'music': s.showPopup('Music', 'lofi_beats_to_compress_matter_to.mp3'); break;
      }
    },
    onRow(id, s) {
      if (id === 'file') {
        if (!s.usbPlugged) { s.showPopup('No drive found', 'Insert an external drive to copy\ncalibration_core.qcf'); s.onEvent('need-usb'); }
        else { s.setState('copying'); s.copyP = 0; s.onEvent('copy-start'); }
      } else if (id === 'readme') {
        s.showPopup('readme_peter.txt', "If you're reading this, the QCP test ran. Don't panic.\nThe calibration file restores original mass-state.\n— P\n(note to self: don't tell L. yet)");
      } else if (id === 'log') {
        s.showPopup('emitter_log.csv', 'File partially corrupted.\n▓▓ freq drift 4.7 GHz ▓▓ PE UNSTABLE ▓▓');
        s.glitch = 0.8;
      }
    },
  },

  // Checkpoint 5: move the calibration file into PE_Control, then RUN it from the terminal
  cp5: {
    icons: [
      { id: 'usb', label: 'USB (E:)', x: 40, y: 30, kind: 'drive' },
      { id: 'system', label: 'System', x: 40, y: 170, kind: 'folder' },
      { id: 'temp', label: 'Temp', x: 260, y: 300, kind: 'folder' },
      { id: 'recovery', label: 'Recovery', x: 520, y: 60, kind: 'folder' },
      { id: 'pe', label: 'PE_Control', x: 880, y: 420, kind: 'folder' },
      { id: 'terminal', label: 'Terminal', x: 880, y: 60, kind: 'exe' },
    ],
    onIcon(id, s) {
      if (id === 'usb') {
        s.openFolder('USB_DRIVE (E:)', s.moved ? [] : [{ id: 'file', name: 'calibration_core.qcf', size: '2.4 MB', kind: 'qcf' }]);
        s.onEvent('open-usb');
      } else if (id === 'terminal') {
        if (!s.moved) s.showPopup('Terminal', 'No calibration program installed.\nMove calibration_core.qcf into the right folder first.');
        else { s.setState('terminal'); s.term = ['Q·OS terminal — PE_Control linked', 'type RUN and press ENTER']; s.cmd = ''; s.onEvent('terminal-open'); }
      } else if (s.selected) {
        if (id === 'pe') { s.moved = true; s.selected = null; s.showPopup('Moved', 'calibration_core.qcf → PE_Control'); s.onEvent('moved'); }
        else { s.showPopup('Wrong folder', `The emitter can't read calibration data from "${id}".`); s.onEvent('wrong-folder'); }
      } else if (id === 'pe') {
        s.openFolder('PE_Control', [{ id: 'pecfg', name: 'pe_driver.sys', size: '640 KB', kind: 'file' }].concat(s.moved ? [{ id: 'cal', name: 'calibration_core.qcf', size: '2.4 MB', kind: 'qcf' }] : []));
      } else {
        s.showPopup(id, 'Nothing useful in here.');
      }
    },
    onRow(id, s) {
      if (id === 'file') {
        s.selected = 'calibration_core.qcf';
        s.setState('desktop');
        s.onEvent('selected');
      }
    },
  },
};

class ComputerScreen {
  constructor(cfg = SCREEN_CFG.cp1) {
    this.cfg = cfg;
    this.W = 1040; this.H = 620;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W; this.canvas.height = this.H;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.encoding = THREE.sRGBEncoding;

    this.state = 'code'; this.t = 0; this.stateT = 0;
    this.glitch = 0; this.password = ''; this.errorT = 0;
    this.cursor = { x: this.W / 2, y: this.H / 2 };
    this.popup = null; this.popupT = 0; this.copyP = 0;
    this.usbPlugged = false; this.alarm = false; this.hover = null;
    this.selected = null; this.moved = false;
    this.term = []; this.cmd = '';
    this.pe = { freq: 3.2, status: 'DRIFT DETECTED', alert: false };
    this.message = '';
    this.acc = 1; this.onEvent = () => {};

    this.icons = cfg.icons;
    this.win = { x: 170, y: 80, w: 700, h: 430 };
    this.rows = []; this.folderTitle = '';
    this.wallpaper = this.makeWallpaper();
    this.scan = this.makeScanlines();
  }

  get interactive() { return ['desktop', 'folder', 'copying', 'done'].includes(this.state); }

  setState(s) { this.state = s; this.stateT = 0; this.popup = null; this.acc = 1; }

  openFolder(title, rows) { this.folderTitle = title; this.rows = rows; this.setState('folder'); }

  setCursorNorm(nx, ny) {
    this.cursor.x = 30 + clamp(nx, 0, 1) * (this.W - 60);
    this.cursor.y = 30 + clamp(ny, 0, 1) * (this.H - 100);
  }

  typeKey(label) {
    this.acc = 1;
    if (this.state === 'login') {
      if (label === 'BKSP') this.password = this.password.slice(0, -1);
      else if (label === 'ENTER') this.submit();
      else if (label.length === 1 && this.password.length < 12) this.password += label;
    } else if (this.state === 'terminal') {
      if (label === 'BKSP') this.cmd = this.cmd.slice(0, -1);
      else if (label === 'ENTER') {
        this.term.push('> ' + this.cmd);
        this.onEvent('command', this.cmd);
        this.cmd = '';
      } else if (label === 'SPACE') this.cmd += ' ';
      else if (label.length === 1 && this.cmd.length < 16) this.cmd += label;
    }
  }

  get typed() { return this.state === 'terminal' ? this.cmd : this.password; }

  submit() {
    if (this.password === PASSWORD) { this.setState('welcome'); this.onEvent('login-ok'); }
    else { this.errorT = 2.5; this.password = ''; this.glitch = 0.6; this.onEvent('login-fail'); }
  }

  showPopup(title, text) {
    this.popup = { title, text }; this.popupT = 7; this.acc = 1;
    this.onEvent('popup', this.popup);
  }

  hitTest() {
    if (this.popup) return null;
    const { x, y } = this.cursor;
    const inR = (rx, ry, rw, rh) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
    if (this.state === 'desktop') {
      for (const ic of this.icons) if (inR(ic.x, ic.y, 110, 115)) return { type: 'icon', id: ic.id };
    } else if (this.state === 'folder') {
      const w = this.win;
      if (inR(w.x + 16, w.y + 56, 110, 36)) return { type: 'back', id: 'back' };
      for (let i = 0; i < this.rows.length; i++) {
        if (inR(w.x + 16, w.y + 110 + i * 64, w.w - 32, 56)) return { type: 'row', id: this.rows[i].id };
      }
    }
    return null;
  }

  // Returns false if the screen isn't accepting clicks.
  click() {
    if (!this.interactive) return false;
    this.acc = 1;
    if (this.popup) { this.popup = null; return true; }
    const h = this.hitTest();
    if (!h) return true;
    if (this.state === 'desktop') this.cfg.onIcon(h.id, this);
    else if (this.state === 'folder') {
      if (h.id === 'back') this.setState('desktop');
      else this.cfg.onRow(h.id, this);
    }
    return true;
  }

  update(dt) {
    this.t += dt; this.stateT += dt;
    this.errorT = Math.max(0, this.errorT - dt);
    if (!['code', 'beam', 'static'].includes(this.state)) this.glitch = Math.max(0, this.glitch - dt * 1.5);
    if (this.popup) { this.popupT -= dt; if (this.popupT <= 0) this.popup = null; }

    if (this.state === 'boot' && this.stateT > 3.5) { this.setState(this.afterBoot || 'login'); this.onEvent('boot-done'); }
    if (this.state === 'welcome' && this.stateT > 1.6) this.setState('desktop');
    if (this.state === 'copying') {
      this.copyP = Math.min(1, this.copyP + dt / 6);
      if (Math.random() < dt * 1.5) this.glitch = 0.5;
      if (this.copyP >= 1) { this.setState('done'); this.onEvent('copy-done'); }
    }
    this.hover = this.interactive ? this.hitTest() : null;

    this.acc += dt;
    if (this.acc >= 1 / 30) {
      this.acc = 0;
      this.draw();
      this.texture.needsUpdate = true;
    }
  }

  // ---------- drawing ----------
  makeWallpaper() {
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(this.W * 0.65, this.H * 0.4, 50, this.W * 0.5, this.H * 0.5, this.W * 0.8);
    gr.addColorStop(0, '#4a58c8'); gr.addColorStop(0.5, '#27307a'); gr.addColorStop(1, '#141a44');
    g.fillStyle = gr; g.fillRect(0, 0, this.W, this.H);
    g.strokeStyle = 'rgba(120,180,255,0.07)'; g.lineWidth = 1;
    for (let x = 0; x < this.W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.H); g.stroke(); }
    for (let y = 0; y < this.H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(this.W, y); g.stroke(); }
    g.save(); g.translate(this.W * 0.68, this.H * 0.4); g.strokeStyle = 'rgba(0,229,255,0.25)'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, 0, 150, 48, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
    g.restore();
    g.fillStyle = 'rgba(200,220,255,0.18)'; g.font = '20px "Share Tech Mono", monospace';
    g.fillText('QUANTUM COMPRESSION // BUILD 0.9.3-unstable', 330, this.H - 70);
    return c;
  }

  makeScanlines() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 4;
    const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, 4, 1);
    return this.g.createPattern(c, 'repeat');
  }

  draw() {
    const g = this.g, W = this.W, H = this.H;
    g.save();
    switch (this.state) {
      case 'off': this.drawOff(); break;
      case 'code': this.drawCode(); break;
      case 'beam': this.drawCode(); this.drawBeam(); break;
      case 'static': this.drawStatic(); break;
      case 'boot': this.drawBoot(); break;
      case 'login': this.drawLogin(); break;
      case 'welcome': this.drawWelcome(); break;
      case 'pe': this.drawPE(); break;
      case 'terminal': this.drawTerminal(); break;
      case 'message': this.drawMessage(); break;
      default: this.drawDesktop();
    }
    if (['folder', 'copying', 'done'].includes(this.state)) this.drawFolder();
    if (this.state === 'copying') this.drawCopy();
    if (this.state === 'done') this.drawDone();
    if (this.popup) this.drawPopup();
    if (this.interactive) this.drawCursor();
    g.restore();

    if (this.state !== 'off') {
      const gl = Math.max(this.glitch, 0.05 + (Math.random() < 0.03 ? 0.3 : 0));
      this.drawGlitch(gl);
      g.fillStyle = this.scan; g.fillRect(0, 0, W, H);
      if (this.alarm && this.state !== 'static') {
        const a = 0.35 + 0.35 * Math.sin(this.t * 6);
        g.strokeStyle = `rgba(255,40,70,${a})`; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16);
      }
    }
  }

  drawOff() {
    const g = this.g;
    g.fillStyle = '#040508'; g.fillRect(0, 0, this.W, this.H);
    const gr = g.createLinearGradient(0, 0, this.W, this.H);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, this.W, this.H);
  }

  drawStatic() {
    const g = this.g;
    g.fillStyle = '#111'; g.fillRect(0, 0, this.W, this.H);
    for (let i = 0; i < 500; i++) {
      const v = Math.floor(Math.random() * 200);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * this.W, Math.random() * this.H, 4 + Math.random() * 30, 2 + Math.random() * 4);
    }
    g.fillStyle = '#ff4d6d'; g.font = '700 34px Orbitron, sans-serif'; g.textAlign = 'center';
    if (Math.floor(this.t * 2) % 2 === 0) g.fillText('SIGNAL LOST', this.W / 2, this.H / 2);
    g.textAlign = 'left';
  }

  drawCode() {
    const g = this.g;
    g.fillStyle = '#03080a'; g.fillRect(0, 0, this.W, this.H);
    g.font = '22px "Share Tech Mono", monospace';
    const lh = 30, total = SCREEN_CODE.length * lh;
    const off = (this.t * 40) % total;
    for (let rep = 0; rep < 3; rep++) {
      SCREEN_CODE.forEach((line, i) => {
        const y = 40 + i * lh + rep * total - off;
        if (y < -lh || y > this.H + lh) return;
        g.fillStyle = line.startsWith('ERROR') ? '#ff4d6d' : line.startsWith('WARN') ? '#ffc23d' : line.startsWith('//') ? '#4f7f6a' : '#3cff9e';
        g.fillText(line, 30, y);
      });
    }
  }

  drawBeam() {
    const g = this.g;
    const r = Math.min(900, this.stateT * 420);
    const gr = g.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.max(1, r));
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(160,240,255,0.9)'); gr.addColorStop(1, 'rgba(0,229,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, this.W, this.H);
  }

  drawBoot() {
    const g = this.g, W = this.W, H = this.H;
    g.fillStyle = '#05070d'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#00e5ff'; g.font = '900 64px Orbitron, sans-serif'; g.textAlign = 'center';
    g.fillText('Q·OS', W / 2, H / 2 - 20);
    g.font = '20px "Share Tech Mono", monospace'; g.fillStyle = '#8aa0b8';
    g.fillText('recovering from unexpected shutdown…', W / 2, H / 2 + 30);
    const p = clamp(this.stateT / 3.3, 0, 1);
    g.strokeStyle = '#2c3a52'; g.lineWidth = 2; g.strokeRect(W / 2 - 200, H / 2 + 60, 400, 14);
    g.fillStyle = '#00e5ff'; g.fillRect(W / 2 - 198, H / 2 + 62, 396 * p, 10);
    g.textAlign = 'left';
  }

  drawLogin() {
    const g = this.g, W = this.W, H = this.H;
    g.drawImage(this.wallpaper, 0, 0);
    g.fillStyle = 'rgba(5,8,20,0.3)'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#3a4a7a'; g.beginPath(); g.arc(W / 2, 170, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = '700 58px Orbitron, sans-serif'; g.fillText('P', W / 2, 192);
    g.font = '30px "Share Tech Mono", monospace'; g.fillText('Peter', W / 2, 280);
    const fx = W / 2 - 230, fy = 310;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(fx, fy, 460, 70);
    g.fillStyle = '#111827'; g.font = '700 44px "Share Tech Mono", monospace'; g.textAlign = 'left';
    const shown = this.password.split('').join(' ');
    g.fillText(shown, fx + 20, fy + 50);
    if (Math.floor(this.t * 2) % 2 === 0) g.fillRect(fx + 24 + g.measureText(shown).width, fy + 14, 4, 44);
    g.textAlign = 'center';
    g.font = '20px "Share Tech Mono", monospace';
    if (this.errorT > 0) { g.fillStyle = '#ff4d6d'; g.fillText('Incorrect password. Try again.', W / 2, fy + 120); }
    else { g.fillStyle = '#c3d0e0'; g.fillText('Type password · ← BACK to erase · ENTER to sign in', W / 2, fy + 120); }
    g.textAlign = 'left';
  }

  drawWelcome() {
    const g = this.g;
    g.drawImage(this.wallpaper, 0, 0);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 48px Orbitron, sans-serif';
    g.fillText('Welcome, Peter', this.W / 2, this.H / 2);
    g.textAlign = 'left';
  }

  drawPE() {
    const g = this.g, W = this.W, H = this.H, pe = this.pe;
    g.fillStyle = '#060a14'; g.fillRect(0, 0, W, H);
    g.fillStyle = pe.alert ? '#3a0d16' : '#0d1b2e'; g.fillRect(0, 0, W, 60);
    g.fillStyle = pe.alert ? '#ff4d6d' : '#00e5ff'; g.font = '700 28px Orbitron, sans-serif';
    g.fillText('PE_CONTROL · PHASE EMITTER', 24, 40);
    g.strokeStyle = 'rgba(120,180,255,0.12)'; g.lineWidth = 1;
    for (let x = 40; x < W - 40; x += 40) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 460); g.stroke(); }
    g.strokeStyle = pe.alert ? '#ff4d6d' : '#9b5cff'; g.lineWidth = 4; g.beginPath();
    for (let x = 0; !pe.coils && x <= W - 80; x += 4) {
      const jit = pe.alert ? (Math.random() - 0.5) * 60 : 0;
      const y = 280 + Math.sin(x * 0.012 * pe.freq + this.t * 6) * 120 * (0.8 + 0.2 * Math.sin(this.t)) + jit;
      if (x === 0) g.moveTo(40 + x, y); else g.lineTo(40 + x, y);
    }
    g.stroke();
    if (pe.coils) {
      // three coil waves: dashed = target chord, solid = current
      pe.coils.forEach((c, i) => {
        const y0 = 150 + i * 120;
        g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(40, y0 - 50, W - 80, 100);
        g.fillStyle = '#8aa0b8'; g.font = '18px "Share Tech Mono", monospace'; g.fillText(`COIL ${i + 1}`, 48, y0 - 30);
        if (!c.dead && c.target) {
          const d = c.target - c.s;
          g.fillStyle = c.ok ? '#5fd38a' : '#ffc23d'; g.font = '16px "Share Tech Mono", monospace';
          g.fillText(c.ok ? 'IN TUNE' : d > 0 ? 'POUR ▲' : 'SIPHON ▼', 48, y0 - 8);
        }
        const wave = (f, col, dash) => {
          g.setLineDash(dash ? [10, 8] : []); g.strokeStyle = col; g.lineWidth = dash ? 2 : 4; g.beginPath();
          for (let x = 0; x <= W - 200; x += 4) { const y = y0 + Math.sin(x * 0.02 * f + this.t * 4) * 34; if (x === 0) g.moveTo(140 + x, y); else g.lineTo(140 + x, y); }
          g.stroke(); g.setLineDash([]);
        };
        if (!c.dead) { if (c.target) wave(1 / c.target, 'rgba(0,229,255,0.7)', true); wave(1 / c.s, c.ok ? '#5fd38a' : pe.alert ? '#ff4d6d' : '#ffc23d', false); }
        else { g.fillStyle = '#5fd38a'; g.fillText('OFFLINE', 140, y0 + 6); }
      });
    }
    g.fillStyle = '#fff'; g.font = '40px "Share Tech Mono", monospace';
    if (!pe.coils) g.fillText(`${pe.freq.toFixed(2)} GHz`, 40, 530);
    g.fillStyle = pe.alert ? '#ff4d6d' : '#ffc23d'; g.font = '26px "Share Tech Mono", monospace';
    g.fillText('STATUS: ' + pe.status, 420, 530);
  }

  drawTerminal() {
    const g = this.g;
    g.fillStyle = '#020604'; g.fillRect(0, 0, this.W, this.H);
    g.font = '30px "Share Tech Mono", monospace';
    const lines = this.term.slice(-12);
    lines.forEach((l, i) => { g.fillStyle = l.startsWith('ERR') ? '#ff4d6d' : '#3cff9e'; g.fillText(l, 30, 50 + i * 40); });
    g.fillStyle = '#fff';
    const y = 50 + lines.length * 40;
    g.fillText('> ' + this.cmd + (Math.floor(this.t * 2) % 2 ? '_' : ''), 30, y);
  }

  drawMessage() {
    const g = this.g;
    g.fillStyle = '#05070d'; g.fillRect(0, 0, this.W, this.H);
    g.fillStyle = '#ffc23d'; g.font = '700 26px Orbitron, sans-serif'; g.fillText('INCOMING MESSAGE · PETER', 40, 60);
    g.fillStyle = '#e8eef8'; g.font = '28px "Share Tech Mono", monospace';
    Tex.wrapText(g, this.message.slice(0, Math.floor(this.stateT * 28)), 40, 120, this.W - 80, 40);
  }

  drawIcon(kind, x, y) {
    const g = this.g;
    if (kind === 'folder') {
      g.fillStyle = '#e9b949'; g.fillRect(x, y + 10, 30, 12);
      g.fillStyle = '#f7cf5e'; g.fillRect(x, y + 18, 64, 44);
    } else if (kind === 'exe') {
      g.fillStyle = '#7a1f3a'; g.fillRect(x + 4, y + 4, 56, 56);
      g.fillStyle = '#ff4d6d'; g.font = '900 36px Orbitron, sans-serif'; g.textAlign = 'center'; g.fillText('Q', x + 32, y + 46); g.textAlign = 'left';
    } else if (kind === 'drive') {
      g.fillStyle = '#1f6feb'; g.fillRect(x + 6, y + 18, 52, 30);
      g.fillStyle = '#9aa3b2'; g.fillRect(x + 20, y + 8, 24, 10);
      g.fillStyle = '#5fd38a'; g.fillRect(x + 48, y + 40, 6, 4);
    } else if (kind === 'bin') {
      g.fillStyle = '#9aa3b2'; g.beginPath(); g.moveTo(x + 12, y + 14); g.lineTo(x + 52, y + 14); g.lineTo(x + 46, y + 62); g.lineTo(x + 18, y + 62); g.fill();
      g.fillRect(x + 8, y + 8, 48, 5);
    } else if (kind === 'qcf') {
      g.fillStyle = '#00e5ff'; g.fillRect(x + 10, y + 4, 44, 56);
      g.fillStyle = '#05303a'; g.font = '700 14px Orbitron, sans-serif'; g.fillText('QCF', x + 16, y + 38);
    } else {
      g.fillStyle = '#eef1f5'; g.fillRect(x + 12, y + 4, 40, 56);
      g.fillStyle = '#9aa3b2'; for (let i = 0; i < 5; i++) g.fillRect(x + 18, y + 16 + i * 8, 28, 3);
    }
  }

  drawDesktop() {
    const g = this.g, W = this.W, H = this.H;
    g.drawImage(this.wallpaper, 0, 0);
    for (const ic of this.icons) {
      const hov = this.state === 'desktop' && this.hover && this.hover.id === ic.id;
      if (hov) { g.fillStyle = 'rgba(0,229,255,0.25)'; g.fillRect(ic.x, ic.y, 110, 115); g.strokeStyle = '#00e5ff'; g.lineWidth = 2; g.strokeRect(ic.x, ic.y, 110, 115); }
      this.drawIcon(ic.kind, ic.x + 23, ic.y + 8);
      g.font = '17px "Share Tech Mono", monospace'; // after the icon, which may change the font
      g.fillStyle = '#fff'; g.textAlign = 'center';
      const words = ic.label.length > 12 ? ic.label.split(/[ _]/) : [ic.label];
      words.forEach((wd, i) => g.fillText(wd, ic.x + 55, ic.y + 90 + i * 18));
      g.textAlign = 'left';
    }
    g.fillStyle = 'rgba(8,12,24,0.92)'; g.fillRect(0, H - 44, W, 44);
    g.fillStyle = '#00e5ff'; g.fillRect(14, H - 34, 24, 24);
    g.fillStyle = '#fff'; g.font = '18px "Share Tech Mono", monospace';
    g.fillText('11:58 PM', W - 110, H - 16);
    const blink = Math.floor(this.t * 2) % 2 === 0;
    g.fillStyle = blink ? '#ff4d6d' : '#7a1f3a'; g.beginPath(); g.arc(W - 280, H - 22, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffb3c1'; g.fillText('QCP.exe running', W - 268, H - 16);
    if (this.usbPlugged) { g.fillStyle = '#5fd38a'; g.fillText('USB (E:)', W - 400, H - 16); }
    if (this.selected) {
      g.fillStyle = '#00e5ff'; g.fillText('Holding: ' + this.selected + ' (click a folder)', 60, H - 16);
    }
  }

  drawFolder() {
    const g = this.g, w = this.win;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, this.W, this.H - 44);
    g.fillStyle = '#121a2e'; g.fillRect(w.x, w.y, w.w, w.h);
    g.strokeStyle = '#2f4166'; g.lineWidth = 2; g.strokeRect(w.x, w.y, w.w, w.h);
    g.fillStyle = '#1b2742'; g.fillRect(w.x, w.y, w.w, 44);
    this.drawIcon('folder', w.x + 12, w.y + 2);
    g.fillStyle = '#fff'; g.font = '22px "Share Tech Mono", monospace'; g.fillText(this.folderTitle, w.x + 86, w.y + 30);
    const hb = this.hover && this.hover.id === 'back';
    g.fillStyle = hb ? '#00e5ff' : '#24345a'; g.fillRect(w.x + 16, w.y + 56, 110, 36);
    g.fillStyle = hb ? '#031018' : '#fff'; g.font = '20px "Share Tech Mono", monospace'; g.fillText('← Back', w.x + 30, w.y + 81);
    if (!this.rows.length) { g.fillStyle = '#8aa0b8'; g.fillText('(empty)', w.x + 30, w.y + 150); }
    this.rows.forEach((r, i) => {
      const ry = w.y + 110 + i * 64;
      const hov = this.hover && this.hover.id === r.id;
      g.fillStyle = hov ? 'rgba(0,229,255,0.22)' : 'rgba(255,255,255,0.03)'; g.fillRect(w.x + 16, ry, w.w - 32, 56);
      if (hov) { g.strokeStyle = '#00e5ff'; g.strokeRect(w.x + 16, ry, w.w - 32, 56); }
      g.save(); g.translate(w.x + 24, ry + 4); g.scale(0.75, 0.75); this.drawIcon(r.kind, 0, 0); g.restore();
      g.fillStyle = r.kind === 'qcf' ? '#00e5ff' : '#fff'; g.font = '22px "Share Tech Mono", monospace'; g.fillText(r.name, w.x + 90, ry + 36);
      g.fillStyle = '#8aa0b8'; g.fillText(r.size, w.x + w.w - 130, ry + 36);
    });
  }

  drawCopy() {
    const g = this.g, x = 300, y = 230, w = 440, h = 160;
    g.fillStyle = '#0d1424'; g.fillRect(x, y, w, h); g.strokeStyle = '#00e5ff'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    g.fillStyle = '#fff'; g.font = '20px "Share Tech Mono", monospace';
    g.fillText('Copying calibration_core.qcf', x + 20, y + 40);
    g.fillStyle = '#8aa0b8'; g.fillText('→ USB_DRIVE (E:)', x + 20, y + 68);
    g.strokeStyle = '#2c3a52'; g.strokeRect(x + 20, y + 95, w - 40, 22);
    g.fillStyle = '#00e5ff'; g.fillRect(x + 22, y + 97, (w - 44) * this.copyP, 18);
    g.fillStyle = '#fff'; g.fillText(Math.floor(this.copyP * 100) + '%', x + w - 70, y + 145);
  }

  drawDone() {
    const g = this.g, x = 270, y = 230, w = 500, h = 140;
    g.fillStyle = '#0b1f17'; g.fillRect(x, y, w, h); g.strokeStyle = '#5fd38a'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    g.fillStyle = '#5fd38a'; g.font = '700 30px Orbitron, sans-serif'; g.textAlign = 'center';
    g.fillText('✔ COPY COMPLETE', x + w / 2, y + 60);
    g.fillStyle = '#dfe9f5'; g.font = '20px "Share Tech Mono", monospace';
    g.fillText('calibration_core.qcf → USB (E:)', x + w / 2, y + 100);
    g.textAlign = 'left';
  }

  drawPopup() {
    const g = this.g, x = 290, y = 170, w = 460, h = 250;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, this.W, this.H);
    g.fillStyle = '#0d1424'; g.fillRect(x, y, w, h); g.strokeStyle = '#ffc23d'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    g.fillStyle = '#1b2742'; g.fillRect(x, y, w, 40);
    g.fillStyle = '#ffc23d'; g.font = '20px "Share Tech Mono", monospace'; g.fillText(this.popup.title, x + 14, y + 27);
    g.fillStyle = '#fff'; g.font = '20px "Share Tech Mono", monospace';
    Tex.wrapText(g, this.popup.text, x + 18, y + 72, w - 36, 26);
    g.fillStyle = '#8aa0b8'; g.font = '16px "Share Tech Mono", monospace'; g.fillText('click to close', x + w - 140, y + h - 14);
  }

  drawCursor() {
    const g = this.g, { x, y } = this.cursor;
    g.save(); g.translate(x, y); g.scale(1.6, 1.6);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(6, 17); g.lineTo(10, 26); g.lineTo(14, 24); g.lineTo(10, 16); g.lineTo(17, 16); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke();
    if (this.selected) { g.fillStyle = '#00e5ff'; g.fillRect(14, 18, 16, 20); }
    g.restore();
  }

  drawGlitch(amount) {
    if (amount <= 0.01) return;
    const g = this.g;
    const n = Math.floor(2 + amount * 14);
    for (let i = 0; i < n; i++) {
      const sy = Math.random() * this.H, sh = 3 + Math.random() * 28 * amount;
      const dx = (Math.random() - 0.5) * 90 * amount;
      g.drawImage(this.canvas, 0, sy, this.W, sh, dx, sy, this.W, sh);
    }
    if (amount > 0.3) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,40,90' : '0,229,255'},${0.15 * amount})`;
      g.fillRect(0, Math.random() * this.H, this.W, 10 + Math.random() * 40);
    }
  }
}
