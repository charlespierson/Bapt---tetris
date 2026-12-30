'use strict';
/* Sons du jeu. Le moteur est celui d'une petite voiture électrique de course : il siffle, monte avec la vitesse, s'emballe quand les roues ne touchent plus le sol et se tait à l'arrêt.
   Moteur, atterrissage, boost, départ et cadeaux ont été choisis à l'écoute par le joueur. Les enregistrements viennent de sons.js ; le reste est synthétisé. */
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
  actx = ctx; masterGain = actx.createGain(); masterGain.gain.value = soundOn ? .5 : 0; const lim = actx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .16; worldLP = actx.createBiquadFilter(); worldLP.type = 'lowpass'; worldLP.frequency.value = 20000; worldLP.Q.value = .3; cineGain = actx.createGain(); cineGain.gain.value = masterGain.gain.value; masterGain.connect(worldLP); worldLP.connect(lim); cineGain.connect(lim); lim.connect(actx.destination);
  noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const k in SONS) { const b = atob(SONS[k]), B = SND[k] = actx.createBuffer(1, b.length, SONS_HZ), D = B.getChannelData(0); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i) / 127.5 - 1; D[i] = Math.sign(v) * (Math.pow(256, Math.abs(v)) - 1) / 255; } }
  for (let k = 0; k < 4; k++) engines.push(makeEngine(k));
}
/* Le moteur, choisi à l'oreille par le joueur sur une page d'écoute : la boucle « moteur » (note de base à 648 Hz) et, dessous, une onde ronde (600 Hz) qui tient la note. La vitesse de lecture fait la hauteur.
   Le panoramique au centre enlève 3 dB : on les rend à la voiture du joueur. HUM_UP : hauteur choisie (+20 %). HUM_VOL : volume choisi (130 %, sur un moteur ramené au même niveau que les autres essais). */
const HUM = 648, HUM2 = 600, HUM_UP = 1.2, HUM_VOL = 1.3 * .955;
function humBuf(k) {
  const n = 24000, B = actx.createBuffer(1, n, n), D = B.getChannelData(0), W = TAU / n; let seed = 91 + k * 37; const rd = () => (seed = seed * 16807 % 2147483647) / 2147483647, slow = [];
  for (let q = 0; q < 2; q++) { const a = new Float32Array(n); for (let u = 0; u < 5; u++) { const f = 2 + Math.floor(rd() * 40), p = rd() * TAU, v = .5 + rd(); for (let i = 0; i < n; i++) a[i] += Math.sin(W * f * i + p) * v; } slow.push(a); }
  [1, .3, .2, .07, .05].forEach((v, h) => { const m = h + 1, p = rd() * TAU; for (let i = 0; i < n; i++) D[i] += v * (1 + .1 * slow[1][i]) * Math.sin(W * HUM2 * m * i + p + slow[0][i] * .07 * Math.sqrt(m)); });
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(D[i])); for (let i = 0; i < n; i++) D[i] /= top; return B;
}
function loopOf(buf, to, vol) { const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = vol; s.connect(g); g.connect(to); s.start(0, Math.random() * buf.duration); return { s, g: g.gain, r: s.playbackRate }; }
function makeEngine(k) {
  const lp = actx.createBiquadFilter(), pk = actx.createBiquadFilter(), g = actx.createGain(), pan = actx.createStereoPanner ? actx.createStereoPanner() : null; lp.type = 'lowpass'; lp.frequency.value = 5000; lp.Q.value = .5; pk.type = 'peaking'; pk.frequency.value = 1600; pk.Q.value = .8; pk.gain.value = 5; g.gain.value = 0;
  pk.connect(lp); lp.connect(g); if (pan) { g.connect(pan); pan.connect(masterGain); } else g.connect(masterGain); return { a: loopOf(SND.moteur, pk, .9), b: loopOf(humBuf(k), pk, .16), lp, g: g.gain, pan, sp: 0, ld: 0, f: 300, t: 0, st: 0, stT: 0, blip: 1 + Math.random() };
}
let duckK = 1; function duckGame(k) { duckK = k; if (masterGain) masterGain.gain.value = cineGain.gain.value = soundOn ? .5 * k : 0; }
function setSound(on) { soundOn = on; duckGame(duckK); for (const a of VOX.outs.values()) a.muted = !on; }
function audible() { return actx && typeof gstate !== 'undefined' && (gstate !== 'menu' || garageOpen); }
function tone(f0, f1, dur, type, vol, delay) {
  if (!audible()) return;
  const t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, f0, f1, vol, type, delay, att) {
  if (!audible()) return;
  const t = actx.currentTime + (delay || 0), n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; f.type = type || 'bandpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  if (att) { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); } else g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(masterGain); n.start(t); n.stop(t + dur + .02);
}
/* Choc de la petite coque en plastique : cinq enregistrements, hauteur et force un peu différentes à chaque fois. */
function clack(vol, rate, which, delay) {
  if (!audible() || !SND.choc0) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = SND['choc' + (which === undefined ? Math.floor(Math.random() * 5) : which)]; s.playbackRate.value = (rate || 1) * (.9 + Math.random() * .22); g.gain.value = vol; s.connect(g); g.connect(masterGain); s.start(actx.currentTime + (delay || 0));
}
/* Un enregistrement joué une fois (atterrissage, souffle du boost), adouci au-dessus de « top » Hz s'il est donné. */
function play(name, vol, rate, delay, top) {
  if (!audible() || !SND[name]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = SND[name]; s.playbackRate.value = rate; g.gain.value = vol; if (top) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = top; f.Q.value = .5; s.connect(f); f.connect(g); } else s.connect(g); g.connect(masterGain); s.start(actx.currentTime + (delay || 0));
}
/* Une lame de xylophone : la note et ses deux partiels, qui s'éteignent plus vite. */
function bell(f, dur, vol, delay) { for (const [m, a, k] of [[1, 1, 1], [3.93, .35, .35], [9.5, .12, .12]]) tone(f * m, f * m, dur * k, 'sine', vol * .75 * a, delay); }
/* Plusieurs lames à la suite : tout le jeu joue dans la même gamme (sol majeur), rien ne sonne faux quand deux sons se croisent. SCALE : cinq notes qui vont toujours ensemble. */
const lames = (F, step, dur, vol, delay) => F.forEach((f, i) => bell(f, dur, vol, (delay || 0) + i * step));
const SCALE = [587, 659, 784, 880, 988, 1175, 1319, 1568, 1760, 1976, 2349];
/* Klaxon : deux notes un peu rauques, étouffées comme derrière une calandre. */
function honk(f, vol, delay) {
  if (!audible()) return; const t = actx.currentTime + delay, lp = actx.createBiquadFilter(), g = actx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 2.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + .13); g.gain.linearRampToValueAtTime(0, t + .18); lp.connect(g); g.connect(masterGain);
  for (const m of [1, 1.26, 1.005]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * m; o.connect(lp); o.start(t); o.stop(t + .2); }
}
const sfx = {
  splash: () => { noise(.35, 2600, 700, .3); noise(.2, 900, 300, .25, 'lowpass', .05); }, flap: () => { for (let i = 0; i < 7; i++) noise(.05, 900, 500, .22, 'bandpass', i * .075); tone(420, 330, .16, 'sine', .08, .1); },
  splat: () => { noise(.16, 900, 160, .7, 'lowpass'); tone(240, 85, .12, 'sine', .35); }, wrong: () => lames([587, 440], .15, .28, .3),
  ouch: low => { const k = low ? .55 : 1; tone(620 * k, 880 * k, .09, 'triangle', .3); tone(880 * k, 480 * k, .22, 'triangle', .3, .09); tone(150, 50, .14, 'sine', .4); }, whoosh: () => noise(.6, 300, 1500, .22),
  slide: () => noise(.22, 700, 1500, .16),
  drift: l => lames([SCALE[2 * l - 2] || 587, SCALE[2 * l] || 784], .06, .22, .22),
  beep: () => bell(784, .35, .32), go: () => { bell(1175, .6, .3); bell(1568, .6, .22); },
  box: () => [784, 988, 1175, 1568].forEach((f, i) => bell(f, .35, .24, i * .07)),
  itemReady: () => { bell(1175, .3, .24); bell(1760, .4, .24, .08); },
  nitro: h => { const k = h ? 1 : .3; play('boost', .42 * k, .8, 0, 6500); tone(95, 50, .3, 'sine', .4 * k); noise(.7, 350, 1100, .3 * k, 'bandpass', 0, .05); }, pad: () => { noise(.3, 500, 1900, .2, 'bandpass', 0, .04); lames([784, 988, 1175], .045, .2, .16); },
  bump: () => { clack(.75, 1.05); tone(190, 80, .07, 'sine', .25); }, crash: () => { clack(1.15, .92, 2 + Math.floor(Math.random() * 2)); clack(.6, 1.2, 4, .07); tone(170, 60, .1, 'sine', .4); },
  jump: () => noise(.3, 500, 1100, .13, 'bandpass', 0, .08), land: () => { play('saut1', 1.1, .95); play('saut0', .4, 1.2, .13); tone(105, 48, .13, 'sine', .4); },
  finish: () => { lames([784, 988, 1175, 1568], .11, .4, .26); lames([1175, 1976], 0, .7, .18, .44); },
  lastLap: () => lames([1175, 1175, 1568], .14, .35, .28),
  missile: () => { noise(.55, 2600, 500, .36, 'bandpass', 0, .02); tone(900, 300, .45, 'sine', .1); },
  explode: () => { noise(.7, 900, 60, .9, 'lowpass'); tone(90, 30, .5, 'sine', .8); },
  boing: () => { tone(220, 660, .08, 'sine', .4); tone(660, 330, .2, 'triangle', .3, .07); },
  drop: () => { tone(420, 170, .13, 'sine', .3); noise(.06, 1400, 500, .14); }, spin: () => noise(.5, 900, 2400, .25),
  shield: () => { tone(400, 1200, .3, 'sine', .25); tone(600, 1800, .3, 'sine', .15, .05); }, shieldPop: () => { tone(1400, 300, .2, 'sine', .3); noise(.15, 3000, 800, .2); },
  shock: () => { tone(80, 400, .35, 'sawtooth', .35); noise(.5, 200, 2400, .4); },
  loop: () => { lames(SCALE, .075, .3, .15); noise(.9, 400, 1500, .1, 'bandpass', 0, .3); }, repair: () => [659, 880, 1109].forEach((f, i) => bell(f, .3, .26, i * .08)),
  full: () => lames([784, 1175, 1568], .08, .3, .24),
  cut: () => { lames([784, 988, 1175, 1568, 1976], .05, .3, .22); noise(.6, 600, 4000, .35); }, deny: () => lames([330, 247], .14, .22, .4),
  coin: n => { const i = n % 6; bell(SCALE[4 + i], .16, .2); bell(SCALE[5 + i], .3, .2, .06); }, trick: n => { const i = Math.min(8, n); lames([SCALE[i], SCALE[i + 1], SCALE[i + 2]], .06, .26, .24); },
  slow: () => { tone(420, 60, .9, 'sine', .3); noise(.9, 1600, 120, .25, 'lowpass'); }, out: () => lames([784, 659, 587, 440, 392], .15, .35, .28), cart: () => { for (let i = 0; i < 6; i++) { const f = 900 + Math.random() * 1500; tone(f, f * .99, .22, 'sine', .1, i * .045); tone(f * 2.76, f * 2.7, .12, 'sine', .07, i * .045); } noise(.3, 3800, 900, .3); },
  horn: l => { for (const d of [0, .22]) honk(l ? 392 : 440, .1, d); }, rumble: () => noise(.9, 130, 70, .6, 'lowpass'), thud: () => { tone(90, 34, .25, 'sine', .5); noise(.18, 300, 90, .35, 'lowpass'); }, prank: k => { if (k === 'jam') for (let i = 0; i < 7; i++) noise(.035 + Math.random() * .05, 1200 + Math.random() * 2600, 900 + Math.random() * 1500, .34, 'bandpass', i * .06); else if (k === 'battery') { lames([784, 659, 587, 494, 392, 294], .1, .22, .26); tone(420, 60, .75, 'sine', .16); } else lames([587, 784, 988, 784, 587], .075, .22, .26); }, tick: () => bell(1568, .07, .13),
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
    const v = Math.hypot(c.vx, c.vz) * SPD * (c.uT || 1), a = clamp((v - e.sp) / dt / 480, -1, 1); e.sp = v; e.ld += (a - e.ld) * Math.min(1, dt * 7); const fly = c.air && !c.loop, boost = c.boost > 0, wheel = v + (fly ? 210 : 0) + clamp((c.slip || 0) - 60, 0, 260) * .5 * SPD;
    if (!race && (e.blip -= dt) < 0) e.blip = .9 + Math.random() * 1.6; const blip = !race && e.blip < .16 ? .55 : 0;                                                       // sur la grille : petits coups de gaz
    const x = Math.min(1.35, wheel / 760), goal = (340 + 880 * Math.pow(x, .85) + (boost ? 170 : 0) + 90 * Math.max(0, e.ld) + blip * 330) * HUM_UP * (1 + k * .023); e.f = goal;
    const on = clamp(v / 60, 0, 1), push = Math.max(0, e.ld), drop = Math.max(0, -e.ld); let g = Math.max(on * (.1 + .07 * push + (boost ? .05 : 0) + (fly ? .03 : 0) - .05 * drop), blip * .12) * HUM_VOL * (c.human && e.pan ? Math.SQRT2 : 1), pan = 0, far = 0;
    if (!c.human) { let d = 1e9, w = null; for (const m of me) { const q = Math.hypot(c.x - m.x, c.z - m.z); if (q < d) { d = q; w = m; } } far = clamp(d / 1100, 0, 1); g *= .8 / (1 + (d / 260) * (d / 260)); if (w && me.length === 1) pan = clamp((-(c.x - w.x) * Math.sin(w.a) + (c.z - w.z) * Math.cos(w.a)) / 260, -.8, .8); }
    else { if (me.length > 1) g *= .8; if (!c.air) { const s = clamp(v / 700, 0, 1); if (s > roll) { roll = s; hard = !!soilOf(c).hard; } } const st = c.steerV || 0; if (!c.auto && Math.abs(st - e.st) > .3 && t - e.stT > .13) { servo(Math.min(1, Math.abs(st - e.st))); e.st = st; e.stT = t; } }
    e.a.r.setTargetAtTime(goal / HUM, t, .04); e.b.r.setTargetAtTime(goal / HUM2, t, .04); e.a.g.setTargetAtTime(.7 + .3 * push, t, .06); e.lp.frequency.setTargetAtTime((2600 + 3600 * x + 1500 * push) * (1 - .6 * far), t, .07); e.g.setTargetAtTime(g, t, .05); if (e.pan) e.pan.pan.setTargetAtTime(pan, t, .06);
  }
  if (rollNode || roll > 0) rollSound(race ? roll : 0, hard);
}
document.addEventListener('visibilitychange', () => { if (actx) try { document.hidden ? actx.suspend() : actx.resume(); } catch (e) {} });
