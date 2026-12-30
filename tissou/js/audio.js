'use strict';
/* Sons et petite musique synthétisés (aucun fichier audio), et voix du navigateur pour dire les consignes. */
let actx = null, master = null, musicBus = null, noiseBuf = null;
const snd = { sound: true, music: true, voice: true };

function initAudio() {
  if (actx) { try { actx.resume(); } catch (e) {} return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC();
    master = actx.createGain(); master.gain.value = snd.sound ? .6 : 0; master.connect(actx.destination);
    musicBus = actx.createGain(); musicBus.gain.value = snd.music ? 1 : 0; musicBus.connect(master);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
}
function applySound() {
  if (master) master.gain.value = snd.sound ? .6 : 0;
  if (musicBus) musicBus.gain.value = snd.music ? 1 : 0;
  if (!snd.sound || !snd.voice) hush();
}

function tone(f0, f1, dur, type, vol, delay) {
  if (!actx) return;
  const t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, f0, f1, vol, type, delay) {
  if (!actx) return;
  const t = actx.currentTime + (delay || 0), n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; f.type = type || 'bandpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + .02);
}

const sfx = {
  jump: () => tone(300, 640, .17, 'triangle', .2),
  jump2: () => { tone(460, 920, .13, 'triangle', .18); tone(690, 1380, .1, 'sine', .1, .05); },
  land: () => { tone(120, 50, .12, 'sine', .3); noise(.1, 400, 150, .12); },
  boing: () => { tone(200, 720, .1, 'sine', .35); tone(720, 360, .25, 'triangle', .25, .08); },
  coin: n => { const k = 1 + .05 * (n % 6); tone(990 * k, 990 * k, .06, 'square', .1); tone(1480 * k, 1480 * k, .16, 'square', .1, .06); },
  mush: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.02, .16, 'triangle', .2, i * .07)),
  flower: () => { tone(880, 880, .12, 'sine', .22); tone(1175, 1175, .12, 'sine', .2, .09); tone(1568, 1568, .22, 'sine', .18, .18); },
  // le gros caca : un prout qui pétarade
  poop: () => { for (let i = 0; i < 7; i++) tone(125 - i * 7 + Math.random() * 22, 80 - i * 4, .075, 'sawtooth', .3, i * .058); noise(.42, 260, 90, .22, 'lowpass'); },
  heart: () => { tone(660, 660, .14, 'sine', .25); tone(880, 880, .26, 'sine', .25, .12); },
  stomp: () => { tone(520, 140, .14, 'square', .16); noise(.12, 1400, 300, .2); },
  ouch: () => { tone(620, 880, .08, 'triangle', .28); tone(880, 400, .24, 'triangle', .28, .08); tone(150, 55, .14, 'sine', .3); },
  web: () => { noise(.16, 900, 3800, .16); tone(700, 1700, .11, 'sine', .14); },
  wrap: () => { for (let i = 0; i < 4; i++) noise(.07, 1800 + i * 500, 900, .16, 'bandpass', i * .05); tone(900, 480, .2, 'triangle', .16, .08); },
  grr: () => { tone(150, 95, .22, 'sawtooth', .1); tone(158, 88, .22, 'square', .05, .02); },
  buzz: () => { for (let i = 0; i < 5; i++) tone(310 + (i % 2) * 34, 300, .07, 'sawtooth', .07, i * .07); },
  hop: () => { tone(880, 1320, .12, 'sine', .2); tone(1320, 1760, .16, 'sine', .16, .1); },
  splash: () => { noise(.35, 2400, 600, .28); noise(.22, 800, 260, .22, 'lowpass', .05); },
  dizzy: () => [660, 590, 520, 440, 370].forEach((f, i) => tone(f, f * .94, .16, 'triangle', .2, i * .11)),
  ready: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, f, .16, 'square', .14, i * .11)),
  win: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, i === 6 ? .5 : .15, 'square', .15, i * .13)); [262, 330, 392].forEach(f => tone(f, f, .7, 'triangle', .12, .78)); },
  click: () => tone(700, 900, .06, 'triangle', .16),
};

/* Petite musique de fond : une ritournelle originale, jouée en croches. 0 = silence. */
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const MELODY = [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 0, 72, 0, 0, 0, 76, 0, 79, 0, 84, 81, 79, 0, 81, 0, 79, 76, 74, 0, 0, 0,
  72, 0, 76, 0, 79, 76, 72, 0, 74, 0, 77, 0, 81, 0, 79, 0, 76, 0, 79, 0, 84, 0, 81, 79, 76, 0, 74, 0, 72, 0, 0, 0];
const BASS = [48, 55, 43, 50, 45, 52, 41, 43, 48, 55, 50, 53, 45, 52, 43, 48];
let musicTimer = null, nextT = 0, mStep = 0;
function mnote(f, t, dur, type, vol) {
  const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + .03);
}
function pumpMusic() {
  if (!actx || actx.state !== 'running' || !snd.music || !snd.sound) return;
  if (nextT < actx.currentTime) nextT = actx.currentTime + .05;
  while (nextT < actx.currentTime + .4) {
    const m = MELODY[mStep % MELODY.length];
    if (m) mnote(NOTE(m), nextT, .25, 'triangle', .045);
    if (mStep % 4 === 0) mnote(NOTE(BASS[(mStep / 4 | 0) % BASS.length]), nextT, .55, 'sine', .075);
    nextT += .27; mStep++;
  }
}
function startMusic() { if (!actx || musicTimer) return; nextT = actx.currentTime + .15; mStep = 0; musicTimer = setInterval(pumpMusic, 120); }
function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

/* Voix : la synthèse vocale du navigateur, en français quand l'appareil en propose une. */
let frVoice = null;
function pickVoice() {
  try { const vs = window.speechSynthesis.getVoices(); frVoice = vs.find(v => /^fr[-_]FR/i.test(v.lang)) || vs.find(v => /^fr/i.test(v.lang)) || null; } catch (e) {}
}
if ('speechSynthesis' in window) { pickVoice(); try { window.speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) {} }
function say(text, urgent) {
  if (!snd.voice || !snd.sound || !('speechSynthesis' in window)) return;
  try {
    const s = window.speechSynthesis;
    if (s.speaking || s.pending) { if (!urgent) return; s.cancel(); }
    if (!frVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; if (frVoice) u.voice = frVoice; u.rate = .95; u.pitch = 1.25;
    s.speak(u);
  } catch (e) {}
}
function hush() { try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {} }

document.addEventListener('visibilitychange', () => { if (actx) try { document.hidden ? actx.suspend() : actx.resume(); } catch (e) {} if (document.hidden) hush(); });
