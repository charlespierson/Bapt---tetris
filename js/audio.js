'use strict';
/* Sons du jeu. Les moteurs imitent ceux des vraies voitures télécommandées : un petit moteur électrique siffle entre 700 et 2 100 Hz environ, son énergie est dans les aigus (rien de grave),
   il monte avec la vitesse, s'emballe quand les roues ne touchent plus le sol et se tait à l'arrêt. Les chocs, le roulement et le frottement viennent de sons.js ; le reste est synthétisé. */
let actx = null, masterGain = null, noiseBuf = null, soundOn = true;
const engines = [], SND = {};

function initAudio() {
  if (actx) { try { actx.resume(); } catch (e) {} return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    setupAudio(new AC());
  } catch (e) { actx = null; }
}
function setupAudio(ctx) {
  actx = ctx; masterGain = actx.createGain(); masterGain.gain.value = soundOn ? .5 : 0; const lim = actx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .16; masterGain.connect(lim); lim.connect(actx.destination);
  noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const k in SONS) { const b = atob(SONS[k]), B = SND[k] = actx.createBuffer(1, b.length, SONS_HZ), D = B.getChannelData(0); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i) / 127.5 - 1; D[i] = Math.sign(v) * (Math.pow(256, Math.abs(v)) - 1) / 255; } }
  for (let k = 0; k < 4; k++) engines.push(makeEngine(k));
}
/* Le sifflement du moteur, une seconde qui boucle, avec sa note de base à 996 Hz (la vitesse de lecture fait la hauteur) : harmoniques légèrement instables, grain des charbons et battement des pignons. */
const WHINE = 996, WHINE_H = [.5, .74, .66, .42, .4, .22, .2, .12];
function whineBuf(k) {
  const n = 24000, B = actx.createBuffer(1, n, n), D = B.getChannelData(0), W = TAU / n; let seed = 91 + k * 37; const rd = () => (seed = seed * 16807 % 2147483647) / 2147483647, slow = [];
  for (let q = 0; q < 3; q++) { const a = new Float32Array(n), L = [0, 1, 2, 3, 4].map(() => [2 + Math.floor(rd() * 46), rd() * TAU, .5 + rd()]); for (let i = 0; i < n; i++) for (const [f, p, v] of L) a[i] += Math.sin(W * f * i + p) * v; slow.push(a); }
  WHINE_H.forEach((v, h) => { const m = h + 1, p = rd() * TAU, a = slow[h % 3], b = slow[(h + 1) % 3]; for (let i = 0; i < n; i++) D[i] += v * (1 + .1 * b[i]) * Math.sin(W * WHINE * m * i + p + a[i] * .16 * Math.sqrt(m)); });
  const p = rd() * TAU; let top = 0; for (let i = 0; i < n; i++) { D[i] *= 1 + .16 * Math.cos(W * WHINE / 6 * i) + .14 * Math.cos(W * (19 + k * 2) * i + p); top = Math.max(top, Math.abs(D[i])); } for (let i = 0; i < n; i++) D[i] /= top; return B;
}
function loopOf(buf, to, vol) { const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = vol; s.connect(g); g.connect(to); s.start(0, Math.random() * buf.duration); return { s, g: g.gain, r: s.playbackRate }; }
function makeEngine(k) {
  const lp = actx.createBiquadFilter(), hp = actx.createBiquadFilter(), g = actx.createGain(), pan = actx.createStereoPanner ? actx.createStereoPanner() : null; lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = .4; hp.type = 'highpass'; hp.frequency.value = 700; g.gain.value = 0;
  hp.connect(lp); lp.connect(g); if (pan) { g.connect(pan); pan.connect(masterGain); } else g.connect(masterGain); return { a: loopOf(whineBuf(k), hp, .8), b: loopOf(SND.moteur, hp, .3), lp, g: g.gain, pan, sp: 0, ld: 0, f: 300, t: 0, st: 0, stT: 0, blip: 1 + Math.random() };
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
/* Choc de la petite coque en plastique : cinq enregistrements, hauteur et force un peu différentes à chaque fois. */
function clack(vol, rate, which, delay) {
  if (!audible() || !SND.choc0) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = SND['choc' + (which === undefined ? Math.floor(Math.random() * 5) : which)]; s.playbackRate.value = (rate || 1) * (.9 + Math.random() * .22); g.gain.value = vol; s.connect(g); g.connect(masterGain); s.start(actx.currentTime + (delay || 0));
}
const sfx = {
  splash: () => { noise(.35, 2600, 700, .3); noise(.2, 900, 300, .25, 'lowpass', .05); }, flap: () => { for (let i = 0; i < 7; i++) noise(.05, 900, 500, .22, 'bandpass', i * .075); tone(420, 330, .16, 'sine', .08, .1); },
  splat: () => { noise(.16, 900, 160, .7, 'lowpass'); tone(240, 85, .12, 'sine', .35); }, wrong: () => { tone(392, 392, .11, 'square', .14); tone(294, 294, .16, 'square', .14, .13); },
  ouch: low => { const k = low ? .55 : 1; tone(620 * k, 880 * k, .09, 'triangle', .3); tone(880 * k, 480 * k, .22, 'triangle', .3, .09); tone(150, 50, .14, 'sine', .4); }, whoosh: () => noise(.6, 300, 1500, .22),
  slide: () => noise(.22, 700, 1500, .16),
  drift: l => tone(520 + 260 * l, 780 + 340 * l, .1, 'triangle', .2),
  beep: () => { tone(1175, 1175, .13, 'square', .09); tone(2350, 2350, .13, 'sine', .07); }, go: () => { tone(1760, 1760, .42, 'square', .1); tone(3520, 3520, .42, 'sine', .07); },
  box: () => { tone(660, 990, .09, 'triangle', .25); tone(990, 1320, .09, 'triangle', .22, .08); },
  itemReady: () => { tone(880, 880, .07, 'square', .15); tone(1320, 1320, .12, 'square', .15, .07); },
  nitro: h => noise(.75, 500, 3200, h ? .4 : .12), pad: () => tone(300, 900, .25, 'sawtooth', .16),
  bump: () => { clack(.75, 1.05); tone(190, 80, .07, 'sine', .25); }, crash: () => { clack(1.15, .92, 2 + Math.floor(Math.random() * 2)); clack(.6, 1.2, 4, .07); tone(170, 60, .1, 'sine', .4); },
  jump: () => noise(.22, 420, 1300, .12), land: () => { clack(.6, .72, 1); clack(.4, .95, 4, .03); tone(150, 60, .1, 'sine', .4); noise(.12, 900, 300, .14); },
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
  wreck: () => { noise(.8, 1200, 60, .7, 'lowpass'); for (let i = 0; i < 5; i++) clack(1.1 - i * .15, .8 + i * .1, i, i * .09); }, part: () => { clack(.95, 1.15, 3); clack(.55, 1.35, 4, .12); },
};
/* Vent : il monte avec la vitesse. */
let windNode = null;
function windSound(k) {
  if (!actx) return; const t = actx.currentTime;
  if (!windNode) { if (k <= 0) return; const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(masterGain); n.start(); windNode = { f, g }; }
  windNode.g.gain.setTargetAtTime(.2 * k * k, t, .12); windNode.f.frequency.setTargetAtTime(380 + 1500 * k, t, .15);
}
/* Bruit continu des roues : elles roulent sur la terre et les gravillons, et raclent quand elles glissent (crissement sur un sol dur). */
let slideNode = null, rollNode = null;
function slideSound(level, kind) {
  if (!actx) return;
  if (!slideNode) { if (level <= 0) return; const f = actx.createBiquadFilter(), g = actx.createGain(), h = actx.createBiquadFilter(), hg = actx.createGain(), n = actx.createBufferSource(); f.type = 'lowpass'; f.frequency.value = 6000; g.gain.value = 0; f.connect(g); g.connect(masterGain); const s = loopOf(SND.sol, f, 1); n.buffer = noiseBuf; n.loop = true; h.type = 'bandpass'; h.Q.value = 9; h.frequency.value = 2300; hg.gain.value = 0; n.connect(h); h.connect(hg); hg.connect(masterGain); n.start(); slideNode = { f, g, s, hg, h }; }
  const t = actx.currentTime, hard = kind === 'hard'; slideNode.g.gain.setTargetAtTime(hard ? level * .08 : level * .42, t, .05); slideNode.hg.gain.setTargetAtTime(hard ? level * .12 : 0, t, .04); slideNode.h.frequency.setTargetAtTime(1900 + 700 * level, t, .06); slideNode.s.r.setTargetAtTime((kind === 'sand' ? .55 : .8) + .35 * level, t, .06); slideNode.f.frequency.setTargetAtTime(kind === 'sand' ? 2400 : 6500, t, .06);
}
function rollSound(level, hard) {
  if (!rollNode) { if (level <= 0) return; const f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'lowpass'; f.frequency.value = 3000; g.gain.value = 0; f.connect(g); g.connect(masterGain); rollNode = { f, g, s: loopOf(SND.sol, f, 1) }; }
  const t = actx.currentTime; rollNode.g.gain.setTargetAtTime(level * (hard ? .04 : .12), t, .07); rollNode.f.frequency.setTargetAtTime(hard ? 1300 : 1500 + 3200 * level, t, .1); rollNode.s.r.setTargetAtTime(.6 + .6 * level, t, .1);
}
/* Le petit servo qui tourne les roues avant : « zzt ». */
function servo(d) {
  const t = actx.currentTime, len = .04 + .06 * d, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(290, t); o.frequency.linearRampToValueAtTime(350, t + len); f.type = 'bandpass'; f.frequency.value = 2700; f.Q.value = 1.6;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .006); g.gain.setValueAtTime(.13, t + len); g.gain.linearRampToValueAtTime(0, t + len + .012); o.connect(f); f.connect(g); g.connect(masterGain); o.start(t); o.stop(t + len + .03);
}
/* À chaque image : hauteur, force et place dans l'espace de chaque moteur, par rapport au joueur le plus proche. */
function engineSound(list, live) {
  if (!actx) return; const t = actx.currentTime, race = live && gstate === 'race'; let roll = 0, hard = false; const me = list.filter(c => c && c.human);
  for (let k = 0; k < engines.length; k++) {
    const c = list[k], e = engines[k], dt = clamp(t - e.t, .004, .2); e.t = t; if (!c || !live || c.dead > 0) { e.g.setTargetAtTime(0, t, .06); e.sp = e.ld = 0; continue; }
    const v = Math.hypot(c.vx, c.vz) * SPD, a = clamp((v - e.sp) / dt / 700, -1, 1); e.sp = v; e.ld += (a - e.ld) * Math.min(1, dt * 7); const fly = c.air && !c.loop, boost = c.boost > 0, wheel = v + (fly ? 210 : 0) + clamp((c.slip || 0) - 60, 0, 260) * .5 * SPD;
    if (!race && (e.blip -= dt) < 0) e.blip = .9 + Math.random() * 1.6; const blip = !race && e.blip < .16 ? .55 : 0;                                                       // sur la grille : petits coups de gaz
    const x = Math.min(1.35, wheel / 760), goal = (330 + 1500 * Math.pow(x, .82) + (boost ? 260 : 0) + 160 * Math.max(0, e.ld) + blip * 900) * (1 + k * .023) * (1 + (Math.random() - .5) * .012); e.f = goal;
    const on = clamp(v / 60, 0, 1), push = Math.max(0, e.ld), drop = Math.max(0, -e.ld); let g = Math.max(on * (.1 + .075 * push + (boost ? .05 : 0) + (fly ? .035 : 0) - .045 * drop), blip * .13), pan = 0, far = 0;
    if (!c.human) { let d = 1e9, w = null; for (const m of me) { const q = Math.hypot(c.x - m.x, c.z - m.z); if (q < d) { d = q; w = m; } } far = clamp(d / 1100, 0, 1); g *= .8 / (1 + (d / 260) * (d / 260)); if (w && me.length === 1) pan = clamp((-(c.x - w.x) * Math.sin(w.a) + (c.z - w.z) * Math.cos(w.a)) / 260, -.8, .8); }
    else { if (me.length > 1) g *= .8; if (!c.air) { const s = clamp(v / 700, 0, 1); if (s > roll) { roll = s; hard = !!soilOf(c).hard; } } const st = c.steerV || 0; if (!c.auto && Math.abs(st - e.st) > .3 && t - e.stT > .13) { servo(Math.min(1, Math.abs(st - e.st))); e.st = st; e.stT = t; } }
    e.a.r.setTargetAtTime(goal / WHINE, t, .035); e.b.r.setTargetAtTime(.55 + .55 * x, t, .05); e.a.g.setTargetAtTime(.75 + .25 * push, t, .06); e.b.g.setTargetAtTime(.16 + .16 * push + .22 * drop, t, .06); e.lp.frequency.setTargetAtTime((4600 + 5600 * x) * (1 - .72 * far) * (.8 + .3 * push), t, .06); e.g.setTargetAtTime(g, t, .05); if (e.pan) e.pan.pan.setTargetAtTime(pan, t, .06);
  }
  if (rollNode || roll > 0) rollSound(race ? roll : 0, hard);
}
document.addEventListener('visibilitychange', () => { if (actx) try { document.hidden ? actx.suspend() : actx.resume(); } catch (e) {} });
