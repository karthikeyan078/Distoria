// DOM HUD: objectives, timer, energy/detection meters, inventory, dialogue, prompts, notes, journal and menus.
class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.$ = $;
    this.el = {
      hud: $('hud'), tasks: $('task-list'), timer: $('timer'), frags: $('fragments'), prompt: $('prompt'),
      vox: $('vox'), voxWho: $('vox-who'), voxText: $('vox-text'), toast: $('toast'), subtitle: $('subtitle'),
      flash: $('flash'), noteCard: $('note-card'), journal: $('journal'), jlist: $('journal-list'),
      pause: $('pause'), energyWrap: $('energy-wrap'), energy: $('energy-bar'), detectWrap: $('detect-wrap'),
      detect: $('detect-bar'), inventory: $('inventory'),
    };
    this.voxQ = []; this.voxBusy = false; this.voxInt = null; this.voxWait = null;
    this.lastTasks = ''; this.lastPrompt = null; this.lastInv = ''; this.toastTimer = null;
    this.onVox = null; this.voxCur = null; this.voxHeld = false;
    Voice.onToggle = (on) => { this.toast(on ? 'Voice on' : 'Voice off'); this.guideKeys(); Settings.render(); };
    Settings.onChange = (k) => {
      if (k === 'card') this.showCard();
      if (k === 'speakSteps' && !Settings.get(k)) this.dropGuideVoice();
    };
    this.guideKeys();
    this.journalOpen = false;
  }

  show(id) { this.$(id).classList.remove('hidden'); }
  hide(id) { this.$(id).classList.add('hidden'); }

  setCheckpoint(n, title) {
    this.$('cp-label').textContent = `CHECKPOINT ${n}`;
    this.$('cp-title').textContent = title;
    document.title = `Distoria · Checkpoint ${n}: ${title}`;
  }

  setTasks(tasks) {
    const html = tasks.map((t) => {
      const subs = `<ul>${t.subs.map(([text, ok]) => `<li class="${ok ? 'ok' : ''}">${escapeHtml(text)}</li>`).join('')}</ul>`;
      return `<li class="${t.state}"><div class="t">${escapeHtml(t.title)}</div>${t.state === 'active' ? subs : ''}</li>`;
    }).join('');
    if (html !== this.lastTasks) { this.el.tasks.innerHTML = html; this.lastTasks = html; }
  }

  // sec = null hides the countdown; a string shows a custom readout (e.g. "62%")
  setTimer(sec, label) {
    const wrap = this.el.timer.previousElementSibling;
    if (sec === null && !label) { this.el.timer.style.display = 'none'; wrap.style.display = 'none'; return; }
    this.el.timer.style.display = ''; wrap.style.display = '';
    if (label) { wrap.textContent = label.title; this.el.timer.textContent = label.value; this.el.timer.classList.toggle('danger', !!label.danger); return; }
    wrap.textContent = 'FIELD STABILITY';
    this.el.timer.textContent = fmtTime(sec);
    this.el.timer.classList.toggle('danger', sec < 120);
  }

  setFragments(n, total) { this.el.frags.textContent = `◆ ${n} / ${total} voice logs`; }

  setEnergy(v) {
    this.el.energyWrap.classList.toggle('hidden', v === null);
    if (v !== null) {
      this.el.energy.style.width = clamp(v, 0, 100) + '%';
      this.el.energy.classList.toggle('low', v < 30);
    }
  }

  setDetect(v) {
    this.el.detectWrap.classList.toggle('hidden', !(v > 0.02));
    this.el.detect.style.width = clamp(v * 100, 0, 100) + '%';
  }

  setInventory(list) {
    const html = list.map((l) => `<span>${escapeHtml(l)}</span>`).join('');
    if (html === this.lastInv) return;
    this.lastInv = html;
    this.el.inventory.innerHTML = html;
    this.el.inventory.classList.toggle('hidden', !list.length);
  }

  prompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    if (text) { this.el.prompt.textContent = text; this.el.prompt.classList.remove('hidden'); }
    else this.el.prompt.classList.add('hidden');
  }

  vox(text, who = 'VOX') {
    this.voxQ.push({ text, who });
    if (!this.voxBusy && !this.voxHeld) this.nextVox();
  }

  // A cutscene takes over the voice: the interrupted line is said again afterwards.
  holdVox(on) {
    if (on === this.voxHeld) return;
    this.voxHeld = on;
    if (!on) { if (!this.voxBusy) this.nextVox(); return; }
    if (this.voxCur) this.voxQ.unshift(this.voxCur);
    this.voxCur = null; this.voxBusy = false;
    clearInterval(this.voxInt);
    Voice.stop();
    this.el.vox.classList.add('hidden');
  }

  // The instruction card: stays up until the step is done, and is read aloud once.
  guide(text) {
    this.voxQ = this.voxQ.filter((v) => v.who !== 'GUIDE'); // drop instructions that are out of date
    this.guideText = text;
    this.showCard();
    this.$('guide-text').textContent = text || '';
    const stale = this.voxCur && this.voxCur.who === 'GUIDE';
    if (text && Settings.get('speakSteps') && Voice.audible) this.vox(text, 'GUIDE');
    if (stale) this.nextVox();
  }
  showCard() { this.$('guide').classList.toggle('hidden', !this.guideText || !Settings.get('card')); }
  dropGuideVoice() {
    this.voxQ = this.voxQ.filter((v) => v.who !== 'GUIDE');
    if (this.voxCur && this.voxCur.who === 'GUIDE') { Voice.stop(); this.nextVox(); }
  }
  repeatGuide() { if (this.guideText && !(this.voxCur && this.voxCur.who === 'GUIDE') && !this.voxQ.some((v) => v.who === 'GUIDE')) this.vox(this.guideText, 'GUIDE'); }
  guideKeys() { this.$('guide-keys').textContent = `[G] hear again · [V] voice ${Voice.on ? 'off' : 'on'} · [H] show the way`; }

  nextVox() {
    const item = this.voxQ.shift();
    this.voxCur = item || null;
    if (!item) {
      this.voxBusy = false;
      this.el.vox.classList.add('hidden');
      if (this.onVox) this.onVox(false);
      return;
    }
    const { text, who } = item;
    this.voxBusy = true;
    this.el.vox.classList.toggle('hidden', who === 'GUIDE' && Settings.get('card')); // instructions are already on the card
    this.el.vox.classList.toggle('peter', who === 'PETER');
    this.el.voxWho.textContent = who === 'PETER' ? 'PETER · VOICE LOG' : who === 'LIYAN' ? 'LIYAN' : who === 'GUIDE' ? 'INSTRUCTION' : who === 'STORY' ? 'STORY' : 'VOX · OFFICE AI';
    if (this.onVox) this.onVox(who === 'VOX');
    Voice.speak(text, who, () => this.nextVox()); // moves on only when the line has been heard (or read)
    let i = 0;
    this.el.voxText.textContent = '';
    clearInterval(this.voxInt);
    this.voxInt = setInterval(() => {
      i += 2;
      this.el.voxText.textContent = text.slice(0, i);
      if (i % 6 === 0 && !Voice.audible) Sound.voice();
      if (i >= text.length) clearInterval(this.voxInt);
    }, 28);
  }

  subtitle(text) {
    if (text) { this.el.subtitle.textContent = text; this.show('subtitle'); }
    else this.hide('subtitle');
  }

  flash(color, opacity, ms) {
    const f = this.el.flash;
    f.style.transition = `opacity ${ms}ms ease`;
    f.style.background = color;
    f.style.opacity = opacity;
  }

  toast(text, ms = 2800) {
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), Math.max(ms, Voice.readTime(text) * 1000));
  }

  showNote(title, bodyHtml, color) {
    this.el.noteCard.innerHTML = `<div class="note-title">${escapeHtml(title)}</div><div class="note-body">${bodyHtml}</div>`;
    this.el.noteCard.style.background = color;
    this.show('note-overlay');
  }
  hideNote() { this.hide('note-overlay'); }

  addJournal(text) {
    const empty = this.el.jlist.querySelector('.empty');
    if (empty) empty.remove();
    const li = document.createElement('li');
    li.textContent = text;
    this.el.jlist.appendChild(li);
  }

  toggleJournal(force) {
    this.journalOpen = force ?? !this.journalOpen;
    this.el.journal.classList.toggle('hidden', !this.journalOpen);
  }

  showPause(on) { if (!on) Settings.close(); Voice.setPaused(on); this.el.pause.classList.toggle('hidden', !on); }

  // buttons: [{ label, onClick, ghost }]
  showEnd(title, text, stats, buttons) {
    this.holdVox(true);
    Voice.speak(text, 'STORY');
    this.$('end-title').textContent = title;
    this.$('end-text').textContent = text;
    this.$('end-stats').innerHTML = stats.map(([k, v]) => `<div>${escapeHtml(k)}</div><div>${escapeHtml(v)}</div>`).join('');
    const wrap = this.$('end-buttons');
    wrap.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.className = 'btn' + (b.ghost ? ' btn-ghost' : '');
      el.textContent = b.label;
      el.onclick = b.onClick;
      wrap.appendChild(el);
    }
    this.el.hud.classList.add('hidden');
    this.prompt(null);
    this.show('end-screen');
  }
}
