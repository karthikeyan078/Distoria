// The gameplay video: short captions over slow, sharp gameplay shots (render with: node tools/trailer/render.js --edit gameplay).
// Same format as edit.js. caption: [English, Tamil], shown big at the bottom of the picture.
window.TRAILER = {
  output: 'Gameplay', // Promo/Distoria_Gameplay_EN.mp4 and _TA.mp4
  fps: 30, width: 1920, height: 1080,
  render: [2560, 1440],
  bitrate: 20e6,
  blur: 0.1,
  shots: [
    { name: 'late', film: [0, 8.4, 10.8], speed: 0.6, fade: [1.2, 0.4], caption: ['LIYAN STAYED LATE.', 'லியான் லேட்டா இருந்தான்.'] },
    { name: 'tiny', film: [5, 10.4, 13.0], speed: 0.8, fade: [0.4, 0], caption: ['NOW: 1.8 CM TALL.', 'இப்போ: 1.8 செ.மீ உயரம்.'] },
    { name: 'grip', job: 'cp1', len: 3.0, speed: 0.7, caption: ['SHRINK IT.', 'சின்னதாக்கு.'] },
    { name: 'grow', job: 'cp1', len: 3.0, speed: 0.7, caption: ['GROW IT.', 'பெரிசாக்கு.'] },
    { name: 'climb', job: 'cp1', len: 3.0, speed: 0.7, caption: ['CLIMB.', 'ஏறு.'] },
    { name: 'sweepy', job: 'cp1', len: 2.8, speed: 0.7, caption: ['RUN.', 'ஓடு.'] },
    { name: 'cat', job: 'cp2', len: 3.2, speed: 0.7, caption: ['HIDE.', 'ஒளிஞ்சுக்கோ.'] },
    { name: 'board', job: 'cp3', len: 3.2, speed: 0.7, caption: ['BREAK INTO THE MACHINE.', 'மெஷினுக்குள்ள நுழை.'] },
    { name: 'drone', job: 'cp4', len: 3.2, speed: 0.75, caption: ['DON’T MOVE.', 'அசையாதே.'] },
    { name: 'plane', job: 'cp4', len: 2.4, speed: 0.6, caption: ['FLY.', 'பற.'] },
    { name: 'hand', job: 'cp5', len: 3.6, speed: 0.7, fade: [0, 0.5], caption: ['DO NOT GET CAUGHT.', 'மாட்டிக்காதே.'] },
    { name: 'title', job: 'menu', len: 4.0, speed: 0.6, fade: [1.0, 1.4] },
  ],
  voice: [],
  music: [
    ['late', 0, 'pad', [55, 82.4, 110, 130.8], 8], ['late', 1.0, 'piano', 659.3], ['late', 2.6, 'piano', 523.3],
    ['tiny', 0, 'boom'], ['tiny', 0.2, 'piano', 329.6], ['tiny', 0, 'pad', [41.2, 82.4, 123.5, 164.8], 4],
    ['grip', 0, 'boom'], ['grip', 0, 'pad', [55, 110, 164.8, 261.6], 9.5], ['grip', 0.3, 'sfx', 'gripPop'],
    ['grow', 0, 'boom'], ['grow', 0.3, 'sfx', 'gripPop'], ['climb', 0, 'boom'],
    ['sweepy', 0, 'boom'], ['sweepy', 0.2, 'sfx', 'alarm'],
    ['cat', 0, 'boom'], ['cat', 0, 'pad', [49, 98, 146.8, 233], 9.8], ['cat', 1.8, 'sfx', 'hiss'],
    ['board', 0, 'boom'], ['board', 0.2, 'sfx', 'power'],
    ['drone', 0, 'boom'], ['drone', 1.4, 'sfx', 'droneBeep'], ['drone', 1.9, 'sfx', 'droneBeep'], ['drone', 2.3, 'sfx', 'droneBeep'], ['drone', 2.6, 'sfx', 'droneBeep'], ['drone', 2.85, 'sfx', 'droneBeep'],
    ['plane', 0, 'boom'], ['plane', 0.05, 'sfx', 'whoosh'], ['plane', 0, 'pad', [55, 110, 164.8, 261.6], 6.2],
    ['hand', 0, 'boom'], ['hand', 0, 'sfx', 'thunder'], ['hand', 1.6, 'riser', 2.0],
    ['title', 0, 'boom'], ['title', 0, 'pad', [43.65, 87.3, 130.8, 220], 5], ['title', 0.1, 'piano', 880], ['title', 0.8, 'piano', 659.3], ['title', 1.5, 'piano', 523.3],
  ],
  pulse: ['grip', 'title', 0.55],
  title: {
    en: { name: 'DISTORIA', sub: 'QUANTUM SHRINK', soon: 'COMING SOON' },
    ta: { name: 'DISTORIA', sub: 'QUANTUM SHRINK', soon: 'விரைவில்' },
  },
};
