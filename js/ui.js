// DOM HUD: objectives, timer, energy/detection meters, inventory, dialogue, prompts, notes, journal and menus.
class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.$ = $;
    this.el = {
      hud: $('hud'), timer: $('timer'), frags: $('fragments'), prompt: $('prompt'),
      vox: $('vox'), voxWho: $('vox-who'), voxText: $('vox-text'), toast: $('toast'), subtitle: $('subtitle'),
      flash: $('flash'), noteCard: $('note-card'), journal: $('journal'), jlist: $('journal-list'),
      energy: $('energy-bar'),
      detect: $('detect-bar'), inventory: $('inventory'),
    };
    this.voxQ = []; this.voxBusy = false; this.voxInt = null; this.voxWait = null;
    this.lastTasks = ''; this.lastPrompt = null; this.lastInv = ''; this.toastTimer = null;
    this.onVox = null; this.voxCur = null; this.voxHeld = false;
    Voice.onToggle = (on) => { this.toast(on ? 'Voice on' : 'Voice off'); Menu.refresh(); };
    Settings.onChange = (k) => {
      if (k === 'card') this.showCard();
      if (k === 'keys') { this.lastPrompt = null; this.showCard(); this.guideKeys(); }
      if (k === 'speakSteps' && !Settings.get(k)) this.dropGuideVoice();
    };
    Pad.onChange = () => { this.lastPrompt = null; this.showCard(); this.guideKeys(); };
    this.guideKeys();
    this.journalOpen = false;
  }

  show(id) { this.$(id).classList.remove('hidden'); }
  hide(id) { this.$(id).classList.add('hidden'); }

  setCheckpoint(n, title) {
    this.n = n;
    this.$('cp-pips').innerHTML = [1, 2, 3, 4, 5].map((i) => `<i class="${i < n ? 'ok' : i === n ? 'on' : ''}"></i>`).join('');
    document.querySelectorAll('#hud [data-i]').forEach((el) => { el.innerHTML = icon(el.dataset.i); });
    document.title = `Distoria · Checkpoint ${n}: ${title}`;
    this.setInventory([]); this.setEnergy(null);
  }

  // Only the current task is shown: its name, how far along it is, and what to do next.
  setTasks(tasks) {
    const i = Math.max(0, tasks.findIndex((t) => t.state === 'active')), t = tasks[i], left = t.subs.find(([, ok]) => !ok);
    this.taskStep = left ? left[0] : '';
    const key = t.title + tasks.map((x) => x.state).join() + this.taskStep;
    if (key === this.lastTasks) return;
    this.lastTasks = key;
    this.$('cp-label').textContent = `Task ${i + 1} of ${tasks.length}`;
    this.$('task-pips').innerHTML = tasks.map((x) => `<i class="${x.state === 'done' ? 'ok' : x.state === 'active' ? 'on' : ''}"></i>`).join('');
    this.$('cp-title').textContent = t.title.replace(/^[^·]*· /, '');
    this.showCard();
  }

  // sec = null hides the countdown; a string shows a custom readout (e.g. "62%")
  setTimer(sec, label) {
    const c = this.$('clock'), off = sec === null && !label;
    c.classList.toggle('hidden', off);
    if (off) return;
    c.firstElementChild.textContent = !label ? 'Time left' : label.title === 'PE CHARGE' ? 'Emitter charge' : 'Restoration';
    this.el.timer.textContent = label ? label.value : fmtTime(sec);
    this.el.timer.classList.toggle('danger', label ? !!label.danger : sec < 120);
  }

  setFragments(n, total) { this.el.frags.textContent = `${n} / ${total}`; }

  setEnergy(v) {
    const t = v === null ? 'No suit' : Math.round(v) + '%';
    if (t === this.lastEnergy) return;
    this.lastEnergy = t;
    this.$('energy-num').textContent = t;
    this.el.energy.style.width = clamp(v || 0, 0, 100) + '%';
    this.$('vitals').classList.toggle('low', v !== null && v < 30);
    this.$('vitals').classList.toggle('nosuit', v === null);
  }

  setDetect(v) {
    this.$('detect-text').textContent = v > 0.7 ? 'Spotted' : v > 0.02 ? 'Being noticed' : 'Hidden';
    this.$('vitals').classList.toggle('seen', v > 0.02);
    this.el.detect.style.width = clamp(v * 100, 0, 100) + '%';
  }

  // four quick slots
  setInventory(list) {
    const pic = (l) => icon(/cap/i.test(l) ? 'cap' : /note/i.test(l) ? 'note' : /clip/i.test(l) ? 'clip' : /chip/i.test(l) ? 'chip' : 'bag');
    const html = [0, 1, 2, 3].map((i) => (list[i] ? `<span class="full" title="${escapeHtml(list[i])}">${pic(list[i])}</span>` : '<span></span>')).join('');
    if (html === this.lastInv) return;
    this.lastInv = html;
    this.el.inventory.innerHTML = html;
  }

  prompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    if (text) {
      const m = Pad.text(text).match(/^\[(.*?)\] (.*)/);
      this.el.prompt.innerHTML = m ? `<kbd>${escapeHtml(m[1])}</kbd>${escapeHtml(m[2])}` : escapeHtml(text);
      this.el.prompt.classList.remove('hidden');
    }
    else this.el.prompt.classList.add('hidden');
  }

  vox(text, who = 'VOX') {
    this.voxQ.push({ text: Pad.text(text), who, said: text }); // said: the words of the recording, when the screen shows button names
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
    const stale = this.voxCur && this.voxCur.who === 'GUIDE';
    if (text && Settings.get('speakSteps') && Voice.audible) this.vox(text, 'GUIDE');
    if (stale) this.nextVox();
  }
  showCard() {
    const full = this.guideText && Settings.get('card');
    this.$('guide-text').textContent = Pad.text(full ? this.guideText : this.taskStep) || '';
    this.$('guide-keys').classList.toggle('hidden', !full);
  }
  dropGuideVoice() {
    this.voxQ = this.voxQ.filter((v) => v.who !== 'GUIDE');
    if (this.voxCur && this.voxCur.who === 'GUIDE') { Voice.stop(); this.nextVox(); }
  }
  repeatGuide() { if (this.guideText && !(this.voxCur && this.voxCur.who === 'GUIDE') && !this.voxQ.some((v) => v.who === 'GUIDE')) this.vox(this.guideText, 'GUIDE'); }
  guideKeys() { this.$('guide-keys').innerHTML = Pad.active ? '<kbd>D-pad up</kbd>Show the way <kbd>Down</kbd>Hear again' : `<kbd>${Settings.keyName(Settings.keyOf('hint'))}</kbd>Show the way <kbd>G</kbd>Hear again`; }

  nextVox() {
    const item = this.voxQ.shift();
    this.voxCur = item || null;
    if (!item) {
      this.voxBusy = false;
      this.el.vox.classList.add('hidden');
      if (this.onVox) this.onVox(false);
      return;
    }
    const { text, who, said } = item;
    this.voxBusy = true;
    this.el.vox.classList.toggle('hidden', who === 'GUIDE' && Settings.get('card')); // instructions are already on the card
    this.el.vox.classList.toggle('peter', who === 'PETER');
    this.el.voxWho.textContent = who === 'PETER' ? 'Peter' : who === 'LIYAN' ? 'Liyan' : who === 'GUIDE' ? 'Instruction' : who === 'STORY' ? 'Story' : 'VOX, office assistant';
    if (this.onVox) this.onVox(who === 'VOX');
    Voice.speak(text, who, () => this.nextVox(), said); // moves on only when the line has been heard (or read)
    const shown = Lang.letters(Lang.say(text));
    let i = 0;
    this.el.voxText.textContent = '';
    clearInterval(this.voxInt);
    this.voxInt = setInterval(() => {
      i += 2;
      this.el.voxText.textContent = shown.slice(0, i).join('');
      if (i % 6 === 0 && !Voice.audible) Sound.voice();
      if (i >= shown.length) clearInterval(this.voxInt);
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
    text = Pad.text(text);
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

  showPause(on) {
    const o = Sound.out(); if (o) { if (on) o.ctx.suspend(); else o.ctx.resume(); } // music and effects wait too
    Voice.setPaused(on);
    if (on) Menu.open('pause'); else Menu.close();
  }

  // buttons: [{ label, onClick, ghost }]
  showEnd(title, text, stats, buttons) {
    this.holdVox(true);
    Voice.speak(text, 'STORY');
    this.el.hud.classList.add('hidden');
    this.prompt(null);
    Menu.open('end', { title, text, stats, buttons });
  }
}
