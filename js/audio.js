'use strict';
/* Sons synthétisés (aucun fichier audio). */
let actx = null, masterGain = null, noiseBuf = null, soundOn = true;
const engines = [];

function initAudio() {
  if (actx) { try { actx.resume(); } catch (e) {} return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); masterGain = actx.createGain(); masterGain.gain.value = soundOn ? .5 : 0; masterGain.connect(actx.destination);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (let k = 0; k < 4; k++) { const o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(masterGain); o.start(); engines.push({ o, g }); }
  } catch (e) { actx = null; }
}
let duckK = 1; function duckGame(k) { duckK = k; if (masterGain) masterGain.gain.value = soundOn ? .5 * k : 0; }
function setSound(on) { soundOn = on; duckGame(duckK); for (const a of VOX.outs.values()) a.muted = !on; }
function audible() { return actx && typeof gstate !== 'undefined' && gstate !== 'menu'; }
function tone(f0, f1, dur, type, vol, delay) {
  if (!audible()) return;
  const t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, f0, f1, vol, type, delay) {
  if (!audible()) return;
  const t = actx.currentTime + (delay || 0), n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; f.type = type || 'bandpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(masterGain); n.start(t); n.stop(t + dur + .02);
}
const sfx = {
  splash: () => { noise(.35, 2600, 700, .3); noise(.2, 900, 300, .25, 'lowpass', .05); }, flap: () => { for (let i = 0; i < 7; i++) noise(.05, 900, 500, .22, 'bandpass', i * .075); tone(420, 330, .16, 'sine', .08, .1); },
  splat: () => { noise(.16, 900, 160, .7, 'lowpass'); tone(240, 85, .12, 'sine', .35); }, wrong: () => { tone(392, 392, .11, 'square', .14); tone(294, 294, .16, 'square', .14, .13); },
  ouch: low => { const k = low ? .55 : 1; tone(620 * k, 880 * k, .09, 'triangle', .3); tone(880 * k, 480 * k, .22, 'triangle', .3, .09); tone(150, 50, .14, 'sine', .4); }, whoosh: () => noise(.6, 300, 1500, .22),
  slide: () => noise(.22, 700, 1500, .16),
  drift: l => tone(520 + 260 * l, 780 + 340 * l, .1, 'triangle', .2),
  beep: () => tone(440, 440, .14, 'square', .18), go: () => tone(880, 880, .4, 'square', .2),
  box: () => { tone(660, 990, .09, 'triangle', .25); tone(990, 1320, .09, 'triangle', .22, .08); },
  itemReady: () => { tone(880, 880, .07, 'square', .15); tone(1320, 1320, .12, 'square', .15, .07); },
  nitro: h => noise(.75, 500, 3200, h ? .4 : .12), pad: () => tone(300, 900, .25, 'sawtooth', .16),
  bump: () => tone(150, 50, .14, 'sine', .5), crash: () => { noise(.22, 1800, 200, .4); tone(120, 40, .2, 'sine', .5); },
  jump: () => tone(260, 640, .22, 'triangle', .22), land: () => { tone(110, 40, .18, 'sine', .55); noise(.15, 320, 150, .22); },
  finish: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .18, 'square', .18, i * .12)),
  lastLap: () => { tone(988, 988, .1, 'square', .18); tone(988, 988, .1, 'square', .18, .16); },
  missile: () => { noise(.5, 2500, 600, .3); tone(900, 300, .45, 'sawtooth', .12); },
  explode: () => { noise(.7, 900, 60, .9, 'lowpass'); tone(90, 30, .5, 'sine', .8); },
  boing: () => { tone(220, 660, .08, 'sine', .4); tone(660, 330, .2, 'triangle', .3, .07); },
  drop: () => tone(500, 200, .15, 'triangle', .25), spin: () => noise(.5, 900, 2400, .25),
  shield: () => { tone(400, 1200, .3, 'sine', .25); tone(600, 1800, .3, 'sine', .15, .05); }, shieldPop: () => { tone(1400, 300, .2, 'sine', .3); noise(.15, 3000, 800, .2); },
  shock: () => { tone(80, 400, .35, 'sawtooth', .35); noise(.5, 200, 2400, .4); },
  loop: () => tone(200, 1100, .9, 'sine', .22), repair: () => [660, 880, 1100].forEach((f, i) => tone(f, f, .08, 'triangle', .25, i * .07)),
  full: () => { tone(660, 660, .09, 'triangle', .22); tone(990, 990, .09, 'triangle', .22, .09); tone(1320, 1320, .16, 'triangle', .22, .18); },
  cut: () => { tone(300, 1500, .5, 'sawtooth', .2); noise(.6, 600, 4000, .35); }, deny: () => { tone(220, 160, .18, 'square', .22); tone(160, 110, .25, 'square', .22, .16); },
  coin: n => { const k = 1 + .04 * (n % 6); tone(990 * k, 990 * k, .06, 'square', .12); tone(1480 * k, 1480 * k, .14, 'square', .12, .06); }, trick: n => { const f = 520 * Math.pow(1.19, n); tone(f, f * 1.5, .1, 'triangle', .22); tone(f * 1.5, f * 2, .13, 'triangle', .2, .08); },
  slow: () => { tone(420, 60, .9, 'sine', .3); noise(.9, 1600, 120, .25, 'lowpass'); }, out: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, f * .97, .2, 'sawtooth', .16, i * .15)); }, cart: () => { for (let i = 0; i < 5; i++) tone(1500 + Math.random() * 1600, 700, .09, 'square', .1, i * .05); noise(.3, 3800, 900, .3); },
  horn: l => { for (const d of [0, .2]) { tone(l ? 392 : 440, l ? 392 : 440, .14, 'square', .1, d); tone(l ? 494 : 554, l ? 494 : 554, .14, 'square', .08, d); } }, rumble: () => noise(.9, 130, 70, .6, 'lowpass'), thud: () => { tone(90, 34, .25, 'sine', .5); noise(.18, 300, 90, .35, 'lowpass'); }, prank: k => { if (k === 'jam') for (let i = 0; i < 6; i++) tone(300 + Math.random() * 1700, 200 + Math.random() * 1700, .06, 'square', .12, i * .055); else if (k === 'battery') tone(900, 90, .7, 'sawtooth', .18); else { tone(280, 700, .18, 'triangle', .3); tone(700, 420, .25, 'triangle', .3, .18); } }, tick: () => tone(1200, 1200, .04, 'square', .1),
  wreck: () => { noise(1, 1200, 50, .9, 'lowpass'); tone(200, 30, .8, 'sawtooth', .4); }, part: () => { noise(.18, 2500, 500, .35); tone(300, 90, .15, 'square', .2); },
};
/* Vent : il monte avec la vitesse. */
let windNode = null;
function windSound(k) {
  if (!actx) return; const t = actx.currentTime;
  if (!windNode) { if (k <= 0) return; const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(masterGain); n.start(); windNode = { f, g }; }
  windNode.g.gain.setTargetAtTime(.2 * k * k, t, .12); windNode.f.frequency.setTargetAtTime(380 + 1500 * k, t, .15);
}
/* Bruit continu des roues qui glissent : souffle sourd dans le sable, râpeux dans la terre, crissement sur un sol dur. */
let slideNode = null;
function slideSound(level, kind) {
  if (!actx) return;
  if (!slideNode) { if (level <= 0) return; const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(masterGain); n.start(); slideNode = { f, g }; }
  const t = actx.currentTime; slideNode.g.gain.setTargetAtTime(level * (kind === 'hard' ? .1 : .3), t, .05); slideNode.f.frequency.setTargetAtTime(kind === 'hard' ? 2300 : kind === 'sand' ? 620 + 500 * level : 950 + 700 * level, t, .06); slideNode.f.Q.setTargetAtTime(kind === 'hard' ? 9 : .8, t, .05);
}
function engineSound(list, live) {
  if (!actx) return; const t = actx.currentTime;
  for (let k = 0; k < engines.length; k++) {
    const c = list[k], e = engines[k]; if (!c) { e.g.gain.setTargetAtTime(0, t, .1); continue; }
    e.o.frequency.setTargetAtTime(70 + Math.hypot(c.vx, c.vz) * .46 * (.5 + .5 * SPD) + (c.boost > 0 ? 70 : 0) + k * 7, t, .05);
    e.g.gain.setTargetAtTime(live && c.dead <= 0 ? (c.human ? .045 : .01) : 0, t, .1);
  }
}
document.addEventListener('visibilitychange', () => { if (actx) try { document.hidden ? actx.suspend() : actx.resume(); } catch (e) {} });
