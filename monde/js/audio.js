'use strict';
/* Mon Petit Monde — bruitages et berceuse synthétisés (aucun fichier audio), et la voix qui raconte. */
let actx = null, master = null, musicBus = null, noiseBuf = null;
const snd = { music: true, voice: true };

function initAudio() {
  if (actx) { try { if (actx.state !== 'running') actx.resume(); } catch (e) {} return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC();
    master = actx.createGain(); master.gain.value = .6; master.connect(actx.destination);
    musicBus = actx.createGain(); musicBus.gain.value = snd.music ? 1 : 0; musicBus.connect(master);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
}
function applySound() { if (musicBus) musicBus.gain.value = snd.music ? 1 : 0; if (!snd.voice) hush(); }

function tone(f0, f1, dur, type, vol, delay) {
  if (!actx) return;
  const t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .03);
}
function noise(dur, f0, f1, vol, type, delay) {
  if (!actx) return;
  const t = actx.currentTime + (delay || 0), n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; f.type = type || 'bandpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + .03);
}
/* Une note de clochette : une sinusoïde et deux harmoniques qui s'éteignent plus vite. */
function bell(f, vol, dur, delay) {
  tone(f, f, dur, 'sine', vol, delay); tone(f * 2, f * 2, dur * .6, 'sine', vol * .3, delay); tone(f * 3.01, f * 3.01, Math.min(.25, dur), 'sine', vol * .1, delay);
}

/* Gamme à cinq notes : n'importe quel enchaînement sonne juste, même quand on touche partout. */
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const sfx = {
  tap: () => tone(620, 780, .05, 'sine', .1),
  boing: () => { tone(260, 880, .2, 'sine', .2); tone(880, 520, .16, 'sine', .1, .2); },                  // une voiture décolle du tremplin
  brush: () => noise(.09, 3200, 1700, .09, 'bandpass'),                                                    // la brosse à dents qui frotte
  splash: () => { noise(.4, 1600, 400, .16, 'lowpass'); bell(1318.51, .08, .4, .12); },                    // on rince
  pop: n => { const f = PENTA[(n || 0) % PENTA.length]; tone(f * .5, f, .09, 'sine', .2); bell(f, .13, .5, .07); },
  poof: () => { noise(.28, 900, 220, .2, 'lowpass'); tone(260, 120, .16, 'sine', .12); },
  jingle: () => { for (let i = 0; i < 4; i++) { bell(2093, .05, .22, i * .11); bell(2637, .04, .2, i * .11 + .03); } },
  hoho: () => { for (let i = 0; i < 3; i++) tone(196 - i * 14, 150 - i * 10, .2, 'triangle', .2, i * .24); },
  bloom: () => { bell(659.25, .11, .4); bell(987.77, .09, .5, .09); },
  gem: n => { const f = PENTA[2 + (n % 5)]; bell(f, .17, .7); bell(f * 1.5, .11, .7, .1); },
  giggle: () => [1175, 1397, 1175, 1568].forEach((f, i) => tone(f, f * 1.06, .07, 'sine', .12, i * .075)),
  nope: () => { tone(392, 370, .13, 'sine', .15); tone(330, 300, .2, 'sine', .15, .14); },
  munch: () => { for (let i = 0; i < 3; i++) { noise(.07, 1500, 700, .15, 'bandpass', i * .17); tone(210, 150, .06, 'sine', .1, i * .17); } },
  coucou: () => { tone(880, 880, .16, 'sine', .2); tone(698.46, 698.46, .26, 'sine', .2, .19); },
  note: i => bell(PENTA[i % PENTA.length], .2, 1.1),
  link: i => bell(PENTA[(i + 3) % PENTA.length] * 2, .07, .5),
  hop: () => tone(420, 760, .1, 'sine', .12),
  whoosh: () => noise(.4, 500, 2600, .07, 'bandpass'),
  plop: () => { tone(500, 180, .12, 'sine', .2); bell(1046.5, .12, .6, .1); },
  star: () => [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => bell(f, .15, i === 4 ? 1.2 : .45, i * .11)),
  fanfare: () => {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => bell(f, .15, i === 7 ? 1.4 : .4, i * .13));
    [261.63, 329.63, 392].forEach(f => tone(f, f, 1.2, 'triangle', .07, 1.0));
  },
  boom: i => { noise(.5, 2400, 300, .14, 'lowpass'); bell(PENTA[i % PENTA.length], .12, .9, .02); },
  toc: n => { const f = [330, 392, 440, 494, 587][(n || 0) % 5]; tone(f * 2, f, .06, 'triangle', .25); noise(.05, 2400, 900, .12, 'bandpass'); },   // un morceau de bois qu'on pose
  zoom: () => { tone(160, 520, .45, 'sawtooth', .04); tone(320, 1040, .45, 'sine', .05); },                                                  // le petit moteur électrique qui démarre
  honk: i => { const f = [392, 466, 523][(i || 0) % 3]; tone(f, f, .11, 'triangle', .2); tone(f, f, .2, 'triangle', .2, .15); },
  knock: () => { for (let i = 0; i < 3; i++) { tone(190, 110, .06, 'triangle', .3, i * .17); noise(.045, 2000, 700, .14, 'bandpass', i * .17); } },   // trois coups de marteau
  fire: () => { noise(.7, 300, 2200, .1, 'bandpass'); tone(180, 420, .5, 'sine', .08); sfx.crackle(); },                                       // le feu qui prend
  crackle: () => { for (let i = 0; i < 6; i++) noise(.03, 2600 + Math.random() * 2000, 900, .1 + Math.random() * .08, 'bandpass', Math.random() * .5); },
  ding: () => { bell(2093, .2, 1.3); bell(2637, .1, 1.1, .02); },                                                                             // la sonnette du four, la guimauve dorée
  tick: () => tone(1250, 1250, .03, 'square', .035),
  pour: () => { noise(.38, 2600, 800, .1, 'bandpass'); tone(420, 200, .14, 'sine', .14, .3); },
  stir: n => { const f = PENTA[(n || 0) % 5]; tone(f, f * .8, .07, 'triangle', .16); noise(.06, 1500, 900, .06, 'bandpass'); },                 // la cuillère en bois contre le saladier
  door: () => { tone(150, 95, .13, 'triangle', .26); bell(783.99, .1, .5, .12); bell(1046.5, .1, .7, .24); },
  page: () => { noise(.24, 1100, 3800, .09, 'bandpass'); tone(900, 1100, .05, 'sine', .05, .16); },
};

/* Berceuse de fond : une petite valse originale, toute douce. 0 = silence. Six croches par mesure. */
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const MELODY = [
  72, 0, 76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 76, 0, 72, 0, 67, 0, 0, 0, 0, 0,
  72, 0, 76, 0, 79, 0, 84, 0, 81, 0, 79, 0, 76, 0, 74, 0, 76, 0, 72, 0, 0, 0, 0, 0,
  81, 0, 79, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 74, 0, 0, 0, 0, 0,
  72, 0, 76, 0, 79, 0, 81, 0, 84, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0, 0, 0];
const BASS = [48, 45, 41, 43, 48, 45, 43, 48, 41, 48, 43, 43, 48, 45, 43, 48];
const CHORD = [[64, 67], [64, 69], [65, 69], [62, 67], [64, 67], [64, 69], [62, 67], [64, 67], [65, 69], [64, 67], [62, 67], [62, 65], [64, 67], [64, 69], [62, 67], [64, 67]];
let musicTimer = null, nextT = 0, mStep = 0;
function mnote(f, t, dur, type, vol) {
  const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + .03);
}
function pumpMusic() {
  if (!actx || actx.state !== 'running' || !snd.music) return;
  if (nextT < actx.currentTime) nextT = actx.currentTime + .05;
  while (nextT < actx.currentTime + .5) {
    const bar = (mStep / 6 | 0) % BASS.length, beat = mStep % 6, m = MELODY[mStep % MELODY.length];
    if (m) mnote(NOTE(m), nextT, .7, 'sine', .05);
    if (beat === 0) mnote(NOTE(BASS[bar]), nextT, 1.3, 'sine', .07);
    if (beat === 2 || beat === 4) for (const n of CHORD[bar]) mnote(NOTE(n), nextT, .5, 'triangle', .012);
    nextT += .3; mStep++;
  }
}
function startMusic() { if (!actx || musicTimer) return; nextT = actx.currentTime + .2; mStep = 0; musicTimer = setInterval(pumpMusic, 150); }

/* La voix. Dans l'application Android, c'est le petit module natif « Voix » qui parle (la vue web d'Android
   n'a pas de synthèse vocale) ; partout ailleurs, la synthèse vocale du navigateur, en français si l'appareil en a une. */
let nativeVoice = !!(window.Capacitor && typeof window.Capacitor.nativePromise === 'function');
let frVoice = null;
function pickVoice() {
  try { const vs = window.speechSynthesis.getVoices(); frVoice = vs.find(v => /^fr[-_]FR/i.test(v.lang)) || vs.find(v => /^fr/i.test(v.lang)) || null; } catch (e) {}
}
if ('speechSynthesis' in window) { pickVoice(); try { window.speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) {} }
const canSpeak = () => nativeVoice || 'speechSynthesis' in window;
function callNative(method, args) {
  try { window.Capacitor.nativePromise('Voix', method, args).catch(() => { nativeVoice = false; }); } catch (e) { nativeVoice = false; }
}
/* urgent : coupe ce qui se dit et parle tout de suite. Sinon la phrase attend son tour (et se tait s'il y a déjà la queue). */
function say(text, urgent) {
  if (!snd.voice || !text) return;
  if (nativeVoice) { callNative('dire', { texte: text, vider: !!urgent }); return; }
  if (!('speechSynthesis' in window)) return;
  try {
    const s = window.speechSynthesis;
    if (urgent) s.cancel(); else if (s.pending) return;
    if (!frVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; if (frVoice) u.voice = frVoice; u.rate = .92; u.pitch = 1.2;
    s.speak(u);
  } catch (e) {}
}
function hush() {
  if (nativeVoice) { callNative('chut', {}); return; }
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
}

document.addEventListener('visibilitychange', () => { if (actx) try { document.hidden ? actx.suspend() : actx.resume(); } catch (e) {} if (document.hidden) hush(); });
