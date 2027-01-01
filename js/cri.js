'use strict';
/* Le cri de victoire : deux secondes et demie enregistrées par le joueur, qu'on entend juste après le POWWW quand il éclate un adversaire. Sa tête crie en même temps.
   L'enregistrement reste sur l'appareil ; en ligne, il n'est envoyé qu'aux joueurs de la partie, avec leur tête (voir netCard dans net.js).
   Il est gardé comme les bruitages du jeu (un octet par point, 16 000 points par seconde) : tous les téléphones savent le relire. */
Object.assign(TXT.fr, { criL: 'Mon cri de victoire', criHow: 'Il part juste après le POWWW quand tu éclates un adversaire.', criRec: 'Enregistrer', criRe: 'Refaire', criStop: 'C\'est bon', criPlay: 'Écouter', criDel: 'Supprimer', criGo: 'Vas-y, crie !', criQuiet: 'Je n\'ai rien entendu. Rapproche-toi du micro et crie plus fort !', fx_normal: 'Ma voix', fx_aigu: 'Souris', fx_grave: 'Ogre', fx_robot: 'Robot' });
Object.assign(TXT.en, { criL: 'My victory shout', criHow: 'It plays right after the POWWW when you wreck an opponent.', criRec: 'Record', criRe: 'Record again', criStop: 'Done', criPlay: 'Listen', criDel: 'Delete', criGo: 'Go on, shout!', criQuiet: 'I didn\'t hear anything. Get closer to the microphone and shout louder!', fx_normal: 'My voice', fx_aigu: 'Mouse', fx_grave: 'Ogre', fx_robot: 'Robot' });
const CRI_HZ = 16000, CRI_MAX = 2.5, CRI_LEN = Math.ceil(CRI_HZ * CRI_MAX / 3) * 4, CRI_FX = ['normal', 'aigu', 'grave', 'robot'], CRI_RATE = { normal: 1, aigu: 1.55, grave: .68, robot: 1 };
const goodCri = v => typeof v === 'string' && v.length > 400 && v.length <= CRI_LEN && v.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : '', goodFx = e => CRI_FX.includes(e) ? e : 'normal';
const CRI = { bufs: new Map(), last: new Map(), now: null, rec: null, n: 0 };

/* Le son décodé, et sa force image par image (50 par seconde) pour la bouche. */
function criBuf(v) {
  let q = CRI.bufs.get(v); if (q || !v || !actx) return q || null; const b = atob(v), B = actx.createBuffer(1, b.length, CRI_HZ), D = B.getChannelData(0), W = CRI_HZ / 50; for (let i = 0; i < b.length; i++) { const u = b.charCodeAt(i) / 127.5 - 1; D[i] = Math.sign(u) * (Math.pow(256, Math.abs(u)) - 1) / 255; }
  const E = []; let top = .01; for (let i = 0; i < D.length; i += W) { let s = 0; const n = Math.min(W, D.length - i); for (let k = 0; k < n; k++) s += D[i + k] * D[i + k]; s = Math.sqrt(s / n); top = Math.max(top, s); E.push(s); } q = { B, E: E.map(e => Math.min(1, e / top * 1.25)) }; if (CRI.bufs.size > 9) CRI.bufs.delete(CRI.bufs.keys().next().value); CRI.bufs.set(v, q); return q;
}
/* Joue un cri. out : où l'envoyer. Rend { E, t0, rate, end } pour faire bouger la bouche. */
function criSound(v, fx, vol, delay, out) {
  const q = criBuf(v); if (!q) return null; const s = actx.createBufferSource(), g = actx.createGain(), t = actx.currentTime + delay, rate = CRI_RATE[fx] || 1; s.buffer = q.B; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (fx === 'robot') { const m = actx.createGain(), o = actx.createOscillator(), d = actx.createDelay(.1), w = actx.createGain(); m.gain.value = 0; o.type = 'square'; o.frequency.value = 62; o.connect(m.gain); g.connect(m); d.delayTime.value = .019; w.gain.value = .55; m.connect(out); m.connect(d); d.connect(w); w.connect(out); o.start(t); o.stop(t + q.B.duration + .1); } else g.connect(out);
  s.start(t); return { s, E: q.E, t0: t, rate, end: t + q.B.duration / rate };
}
function criMouth(K) { if (!K || !actx) return 0; const t = actx.currentTime; if (t < K.t0 || t > K.end) return 0; return K.E[Math.floor((t - K.t0) * K.rate * 50)] || 0; }
/* La voiture by vient d'éclater lost : sa tête rit, et son cri part après le POWWW. Les autres joueurs l'entendent aussi, un peu moins fort. */
function criWin(by, lost) {
  if (!by.pl) return; const F = FACES[by.id], C = cardOf(by.id); if (F) F.ha = 2.6; if (!C || !C.v || !audible()) return; const t = actx.currentTime; if (t - (CRI.last.get(by.id) || -9) < 2.2) return; CRI.last.set(by.id, t);
  const own = views.some(V => V.p >= 0 && viewCar(V) === by), cine = !!(POW.on && POW.on.by === by), hit = lost && lost.human && !lost.net; const K = criSound(C.v, C.e, own || hit ? 1.5 : .8, cine ? .85 : own ? .7 : .25, cineGain); if (F) F.cry = K;
}

/* ---------- l'enregistrement ---------- */
/* Coupe les silences, met au bon niveau et range en un octet par point. */
function criPack(L, hz) {
  let n = 0; for (const a of L) n += a.length; const D = new Float32Array(n); let o = 0; for (const a of L) { D.set(a, o); o += a.length; }
  const W = Math.round(hz * .01), lev = []; let m = 0; for (const v of D) m += v; m /= Math.max(1, n); for (let i = 0; i + W <= n; i += W) { let s = 0; for (let k = 0; k < W; k++) s += (D[i + k] - m) * (D[i + k] - m); lev.push(Math.sqrt(s / W)); }
  const top = Math.max(0, ...lev); if (top < .012) return ''; const th = Math.max(top * .09, .004); let a = lev.findIndex(v => v > th), b = lev.length - 1; while (b > a && lev[b] < th) b--; a = Math.max(0, a - 3) * W; b = Math.min(n, Math.min((b + 12) * W, a + CRI_MAX * hz)); if (b - a < hz * .12) return '';
  let pk = .001; for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(D[i] - m)); const k = hz / CRI_HZ, N = Math.min(Math.floor((b - a) / k), Math.floor(CRI_LEN / 4) * 3), fade = CRI_HZ * .02; let t = '';
  for (let i = 0; i < N; i++) { const u0 = a + i * k, u1 = Math.min(n, u0 + k); let s = 0, c = 0; for (let j = Math.floor(u0); j < u1 || !c; j++) { s += D[Math.min(n - 1, j)] - m; c++; } const x = Math.tanh(s / c / pk * 2.1) / Math.tanh(2.1) * .96 * Math.min(1, i / fade * 2, (N - i) / fade), q = Math.sign(x) * Math.log(1 + 255 * Math.abs(x)) / Math.log(256); t += String.fromCharCode(Math.round((clamp(q, -1, 1) + 1) * 127.5)); }
  return btoa(t);
}
async function criStart() {
  criStop(true); criHush(); const id = CRI.n, p = profP, md = navigator.mediaDevices; initAudio(); if (!md || !md.getUserMedia || !actx) { renderCri('micNone'); return; } const R = CRI.rec = { on: false, L: [], t: 0, lv: 0 }; renderCri(); let st = null;
  try { st = await md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true }, video: false }); } catch (e) { if (id === CRI.n) { CRI.rec = null; renderCri(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'micNo' : 'micNone'); } return; }
  if (id !== CRI.n || CRI.rec !== R) { for (const t of st.getTracks()) t.stop(); return; }      // fenêtre fermée entre-temps
  R.st = st; R.p = p; const s = R.src = actx.createMediaStreamSource(st), q = R.q = actx.createScriptProcessor(2048, 1, 1); R.on = true; R.t0 = actx.currentTime + .12;      // on saute le clic du doigt sur l'écran
  q.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); if (CRI.rec !== R || actx.currentTime < R.t0) return; R.L.push(new Float32Array(d)); R.t += d.length / actx.sampleRate; let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); R.lv = Math.max(m, R.lv * .8); const b = $('cri-bar'); if (b) { b.style.width = Math.min(100, R.t / CRI_MAX * 100) + '%'; b.parentNode.style.setProperty('--lv', Math.min(1, R.lv * 1.6).toFixed(2)); } if (R.t >= CRI_MAX) criStop(); };
  s.connect(q); q.connect(actx.destination); renderCri();
}
/* Fin de l'enregistrement. drop : on abandonne. */
function criStop(drop) {
  CRI.n++; const R = CRI.rec; CRI.rec = null; if (!R) return; if (R.q) { R.q.onaudioprocess = null; try { R.src.disconnect(); R.q.disconnect(); } catch (e) {} } if (R.st) for (const t of R.st.getTracks()) t.stop(); if (drop) return;
  const v = goodCri(criPack(R.L, actx.sampleRate)); if (!v) { renderCri('criQuiet'); return; } PROF[R.p].v = v; saveProf(R.p); renderCri(); criHear();
}
function criHush() { if (CRI.now) try { CRI.now.s.stop(); } catch (e) {} CRI.now = null; }
/* L'écoute dans le profil : directement dans le haut-parleur, même si le son du jeu est coupé. */
function criHear() { initAudio(); const C = PROF[profP]; criHush(); if (C.v && actx) CRI.now = criSound(C.v, C.e, .9, .05, actx.destination); }
function renderCri(msg) {
  const box = $('pf-cri'); if (!box) return; const C = PROF[profP], R = CRI.rec, b = (act, txt, cls) => `<button type="button" class="${cls || 'ghost'}" data-pf="${act}">${txt}</button>`;
  box.innerHTML = R ? (R.on ? `<div class="crirec"><b>${T('criGo')}</b><i><u id="cri-bar"></u></i></div><div class="row">${b('cri-stop', T('criStop'), 'go')}</div>` : `<div class="wait left" role="status">${T('micWait')}</div>`)
    : `<div class="row">${C.v ? b('cri-play', T('criPlay'), 'go') : ''}${b('cri-rec', svg(MIC_SVG) + `<span>${T(C.v ? 'criRe' : 'criRec')}</span>`, C.v ? 'ghost icb' : 'go icb')}${C.v ? b('cri-del', T('criDel')) : ''}</div>${C.v ? `<div class="seg hats">${CRI_FX.map(e => `<button type="button" data-pf="cri-fx" data-v="${e}" aria-pressed="${e === C.e}">${T('fx_' + e)}</button>`).join('')}</div>` : ''}<div class="wait left">${T('criHow')}</div>` + (msg ? `<div class="wait left bad" role="status">${T(msg)}</div>` : '');
}
function criClick(a, v) { const C = PROF[profP]; if (a === 'cri-rec') criStart(); else if (a === 'cri-stop') criStop(); else if (a === 'cri-play') criHear(); else if (a === 'cri-del') { criHush(); C.v = ''; saveProf(profP); renderCri(); } else if (a === 'cri-fx') { C.e = goodFx(v); saveProf(profP); renderCri(); criHear(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden && CRI.rec) { criStop(true); renderCri(); } });      // pas de micro ouvert derrière une autre appli
