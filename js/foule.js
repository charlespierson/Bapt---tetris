'use strict';
/* Les voix du public, et le son du « POWWW ». Les enregistrements (js/gens/public.js) se chargent après le reste, une seule fois.
   Dans l'arène : un brouhaha continu, des encouragements, des « olé ! », des applaudissements, et des « oooh ! » quand ça cogne vraiment. Sur les circuits, quelques curieux seulement réagissent aux gros coups. */
const FOULE = { ok: false, ask: false, bed: null, next: 0, last: [], mute: false, quiet: 0 };
let worldLP = null, cineGain = null;                   // tout le jeu passe par worldLP ; ce qui doit rester net pendant le ralenti passe par cineGain
function loadFoule() {
  if (FOULE.ask || !actx) return; FOULE.ask = true; const s = document.createElement('script'); s.src = 'js/gens/public.js'; s.onerror = () => s.remove();
  s.onload = () => { s.remove(); const L = Object.keys(PUBLIC_MP3); let left = L.length; for (const k of L) { const b = atob(PUBLIC_MP3[k]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); delete PUBLIC_MP3[k]; const end = () => { if (!--left) FOULE.ok = true; }; actx.decodeAudioData(a.buffer, B => { SND['p_' + k] = k === 'ambiance' ? seamless(B) : B; end(); }, end); } }; document.head.appendChild(s);
}
/* Une boucle sans couture : la fin se fond dans le début. */
function seamless(B) {
  const r = B.sampleRate, cut = Math.round(r * .06), X = Math.round(r * 1.2), n = B.length - 2 * cut - X, O = actx.createBuffer(1, n, r), S = B.getChannelData(0), D = O.getChannelData(0); for (let i = 0; i < n; i++) D[i] = S[cut + i]; for (let i = 0; i < X; i++) { const u = i / X; D[i] = S[cut + i] * Math.sqrt(u) + S[cut + n + i] * Math.sqrt(1 - u); } return O;
}
/* Joue une voix du public. pan : de quel côté de la tribune ; clear : reste net pendant le ralenti. */
function shout(name, vol, rate, delay, pan, clear) {
  const B = SND['p_' + name]; if (!audible() || !B) return null; const s = actx.createBufferSource(), g = actx.createGain(), t = actx.currentTime + (delay || 0); s.buffer = B; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); let o = g; if (pan && actx.createStereoPanner) { o = actx.createStereoPanner(); o.pan.value = clamp(pan, -.8, .8); g.connect(o); } o.connect(clear ? cineGain : masterGain); s.start(t); return s;
}
const oneOf = (n, k) => n + Math.floor(Math.random() * k);
/* Le public réagit. kind : 1 K.-O., 2 gros impact, 3 victoire, 4 belle figure (voir crowdHit). */
function crowdSound(kind, k) {
  if (!FOULE.ok || !audible()) return; const t = actx.currentTime, was = FOULE.last[kind] || -9, A = track.arena ? 1 : .42, cine = !!POW.on, p = rnd(.5); if (t - was < [0, .5, 2.2, 4, 2.5][kind]) return;
  if (kind === 1) { FOULE.last[1] = FOULE.last[2] = t; shout(oneOf('oh', 3), 1.1 * A, cine ? .84 : .97 + rnd(.05), cine ? .3 : .12, p, cine); shout(oneOf('rugi', 2), 1.15 * A, 1 + rnd(.05), cine ? POW_T - POW_BACK - .1 : 1, -p, cine); if (track.arena) shout(oneOf('bravo', 2), .5, 1, cine ? POW_T + .6 : 2.4, 0); FOULE.next = Math.max(FOULE.next, t + 7); }
  else if (kind === 2) { if (k < .5 && Math.random() < .5) return; FOULE.last[2] = t; shout(oneOf('oh', 3), (.35 + .55 * k) * A, 1.02 + rnd(.07), .1, p); FOULE.next = Math.max(FOULE.next, t + 4); }
  else if (kind === 3) { FOULE.last[3] = t; shout('rugi1', .95 * A, 1, 0, 0); shout('bravo0', .85 * A, 1, .5, 0); shout('encore0', .6 * A, 1, 2.2, 0); }
  else { FOULE.last[4] = t; if (Math.random() < .65) shout(oneOf('ole', 2), .6 * A, 1 + rnd(.04), .1, p); else shout('bravo1', .55 * A, 1.03, .1, p); FOULE.next = Math.max(FOULE.next, t + 5); }
}
/* À chaque image : le brouhaha suit l'humeur des gradins, et de temps en temps une tribune encourage ou applaudit. */
function crowdLoop() {
  if (!actx) return; if (gstate === 'countdown' || gstate === 'race') loadFoule(); if (!FOULE.ok) return; const t = actx.currentTime, here = track.arena && audible() && gstate !== 'menu';
  if (!FOULE.bed) { if (!here) return; FOULE.bed = loopOf(SND.p_ambiance, masterGain, 0); }
  FOULE.bed.g.setTargetAtTime(here ? .42 + .4 * AR.u.uCheer.value : 0, t, here ? .5 : .25);
  if (here && gstate === 'race' && t > FOULE.next) { FOULE.next = t + 7 + Math.random() * 8; const v = .55 + .3 * AR.cheer, r = Math.random(), me = cars.find(c => c.human && !c.out); if (r < .62) shout(oneOf('encore', 2), v, .97 + Math.random() * .08, 0, rnd(.7)); else shout(oneOf('bravo', 2), v, .98 + Math.random() * .06, 0, rnd(.7)); if (me && me.hp < 45) crowdCheer(.45); else crowdCheer(.25); }
}
/* Le monde s'étouffe pendant le ralenti et revient d'un coup. */
function muffle(k) { const m = k < .3 ? 2 : k < .9 ? 1 : 0; if (m === FOULE.mute || !worldLP) return; FOULE.mute = m; const t = actx.currentTime, f = worldLP.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(m === 2 ? 380 : m ? 1100 : 20000, t, m ? .05 : .16); }
/* Le K.-O. : le boum, la voix du speaker, puis le souffle du temps qui repart. */
function powSound(cine, n) {
  if (!FOULE.ok) { noise(.9, 1200, 50, .9, 'lowpass'); tone(110, 28, .8, 'sine', .9); return; }
  shout('boum', cine ? 1.25 : .8, 1, 0, 0, true); shout('voix', cine ? 1.15 : .95, 1 + .05 * (Math.min(n, 4) - 1), cine ? .13 : .04, 0, true); if (cine) shout('retour', .8, 1, POW_T - POW_BACK - 1.55, 0, true);
}
