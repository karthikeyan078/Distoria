// The trailer's edit: shots in order, voice lines, music and title text. Used by shots.js (pictures) and encode.html (sound, text, video).
// film: [scene number in prologue.js (from 0), start, end] in that scene's own seconds. job: which game page films the shot.
// speed: slow motion (0.6 = everything moves at 60%, so the shot lasts longer). len: a game shot's length on screen, in seconds.
// fade: [in, out] seconds of fade from / to black at the shot's edges (none = a hard cut).
window.TRAILER = {
  fps: 30, width: 1920, height: 1080, // the video
  render: [2560, 1440],               // the game draws this big, then it is scaled down: smoother edges
  bitrate: 20e6,
  blur: 0.1, // depth of field: 0 = everything sharp, 1 = the opening film's soft look
  shots: [
    // the office at night
    { name: 'env1', film: [0, 1.2, 3.6], speed: 0.6, fade: [1.4, 0.6] },
    { name: 'env2', film: [0, 8.4, 10.8], speed: 0.6, fade: [0.6, 0.6] },
    { name: 'env3', film: [0, 19.2, 21.6], speed: 0.6, fade: [0.6, 0] },
    // the story
    { name: 'machine', film: [1, 5.9, 9.0], speed: 0.75 },
    { name: 'accident', film: [4, 0.2, 3.4], speed: 0.8, flash: true },
    { name: 'wake', film: [5, 2.2, 6.2], speed: 0.8, fade: [0.7, 0.6] },
    { name: 'clock', film: [6, 0.6, 3.2], speed: 0.8, fade: [0.6, 0] },
    { name: 'shoe', film: [6, 9.6, 14.0], speed: 0.85, fade: [0, 0.5] },
    // the game
    { name: 'grip', job: 'cp1', len: 3.0, speed: 0.7 },
    { name: 'cat', job: 'cp2', len: 3.2, speed: 0.7 },
    { name: 'drone', job: 'cp4', len: 3.2, speed: 0.75 },
    { name: 'plane', job: 'cp4', len: 2.4, speed: 0.6, fade: [0, 0.5] },
    { name: 'title', job: 'menu', len: 4.0, speed: 0.6, fade: [1.0, 1.4] },
  ],
  // [shot, seconds into it, voice file id, who, English line]. The Tamil line comes from js/lang-ta.js.
  voice: [
    ['env1', 0.9, '84fef8ad', 'LIYAN', 'Every night, this office goes quiet.'],
    ['env3', 0.5, '51cc4880', 'LIYAN', 'But someone here has a secret.'],
    ['machine', 0.1, 'fdcd083d', 'LIYAN', 'It’s a machine.'],
    ['machine', 1.5, 'bbcfaa84', 'LIYAN', 'It can make anything small.'],
    ['wake', 0.4, '3fc6f20d', 'LIYAN', 'When I opened my eyes, the whole room was giant.'],
    ['clock', 0.0, '2a05f814', 'VOX', 'Warning. At sunrise, this change becomes permanent.'],
    ['shoe', 1.0, 'f9c70908', 'LIYAN', 'If the sun comes up, I stay this small. Forever.'],
    ['grip', 0.9, '39f5316d', 'LIYAN', 'But there is one way back.'],
    ['drone', 0.4, 'ba16320c', 'LIYAN', 'All the way up there. Before the sun comes up.'],
  ],
  // [shot, seconds into it, kind, ...]: kinds from Score in js/audio.js, or 'sfx' + a Sound function name
  music: [
    ['env1', 0, 'pad', [55, 82.4, 110, 130.8], 8], ['env1', 1.2, 'piano', 659.3], ['env1', 2.8, 'piano', 523.3],
    ['env2', 0, 'pad', [43.65, 87.3, 130.8, 174.6], 7], ['env2', 0.6, 'piano', 493.9], ['env2', 2.2, 'piano', 440],
    ['env3', 0, 'pad', [36.7, 73.4, 110, 174.6], 6], ['env3', 0.8, 'piano', 349.2], ['env3', 2.4, 'piano', 329.6],
    ['machine', 0, 'pad', [55, 110, 164.8, 220], 6], ['machine', 0.05, 'riser', 0.6], ['machine', 0.67, 'boom'], ['machine', 0.67, 'sfx', 'beam'],
    ['accident', 0, 'boom'], ['accident', 0, 'sfx', 'thunder'], ['accident', 0.1, 'pad', [32.7, 65.4, 69.3, 98], 5], ['accident', 2.8, 'heart'], ['accident', 3.6, 'heart'],
    ['wake', 0, 'pad', [55, 110, 130.8, 164.8], 9], ['wake', 0.7, 'piano', 659.3], ['wake', 2.4, 'piano', 523.3], ['wake', 4.0, 'piano', 440],
    ['clock', 0, 'pad', [38.9, 77.8, 116.5, 185], 5],
    ['shoe', 0, 'pad', [41.2, 61.7, 123.5, 164.8], 6.5], ['shoe', 0.5, 'piano', 493.9], ['shoe', 2.4, 'piano', 392],
    ['shoe', 0.94, 'sfx', 'hit'], ['shoe', 1.95, 'sfx', 'hit'], ['shoe', 2.96, 'sfx', 'hit'], ['shoe', 3.98, 'sfx', 'hit'], ['shoe', 4.99, 'sfx', 'hit'],
    // the chase: a heartbeat pulse with a hit on every cut
    ['grip', 0, 'boom'], ['grip', 0, 'pad', [55, 110, 164.8, 261.6], 12.5], ['grip', 0.3, 'sfx', 'gripPop'],
    ['cat', 0, 'boom'], ['cat', 1.8, 'sfx', 'hiss'],
    ['drone', 0, 'boom'], ['drone', 1.4, 'sfx', 'droneBeep'], ['drone', 1.9, 'sfx', 'droneBeep'], ['drone', 2.3, 'sfx', 'droneBeep'], ['drone', 2.6, 'sfx', 'droneBeep'], ['drone', 2.85, 'sfx', 'droneBeep'],
    ['plane', 0, 'boom'], ['plane', 0.05, 'sfx', 'whoosh'], ['plane', 0.4, 'riser', 2.0],
    ['title', 0, 'boom'], ['title', 0, 'pad', [43.65, 87.3, 130.8, 220], 5], ['title', 0.1, 'piano', 880], ['title', 0.8, 'piano', 659.3], ['title', 1.5, 'piano', 523.3],
  ],
  pulse: ['grip', 'title', 0.55], // heartbeat from the start of one shot to the start of another, every n seconds
  title: {
    en: { name: 'DISTORIA', sub: 'QUANTUM SHRINK', soon: 'COMING SOON' },
    ta: { name: 'DISTORIA', sub: 'QUANTUM SHRINK', soon: 'விரைவில்' },
  },
};
