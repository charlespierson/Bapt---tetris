'use strict';
/* Rouler sur les parois. Dans un tuyau, la voiture n'est plus posée sur un sol plat : on connaît son avancée u et son angle ph autour du tuyau (0 = en bas, π = au plafond, positif à droite).
   Pendant le calcul d'un pas, la paroi est « déroulée » à plat : la voiture y roule comme sur une route, avec les mêmes réglages. Ensuite on l'enroule pour savoir où elle est vraiment.
   La vitesse la plaque contre le béton ; trop lente, elle glisse vers le bas ou se décroche du plafond.
   c.tube = { q : tuyau, u, ph, b : cap par rapport à l'axe, vs et ve : vitesse le long du tuyau et autour } */
const TB = { x: 0, y: 0, z: 0, tx: 1, tz: 0, a: 0, i: 0, R: 195, p: 0 };      // R : rayon à cet endroit ; p : pente de l'axe
/* L'axe du tuyau à la distance u de son entrée (u peut dépasser : on suit alors la piste). */
function tubeAt(tr, q, u) {
  const f = u * tr.N / tr.L, k = Math.floor(f), w = f - k, N = tr.N, i = ((q.i0 + k) % N + N) % N, j = (i + 1) % N; TB.i = i;
  TB.x = tr.sx[i] + (tr.sx[j] - tr.sx[i]) * w; TB.z = tr.sz[i] + (tr.sz[j] - tr.sz[i]) * w; TB.y = tr.sy[i] + (tr.sy[j] - tr.sy[i]) * w; TB.R = tr.pr[i] + (tr.pr[j] - tr.pr[i]) * w; { const a = (i - 3 + N) % N, b = (j + 3) % N; TB.p = (tr.sy[b] - tr.sy[a]) * N / (7 * tr.L); }
  const x = tr.tx[i] + (tr.tx[j] - tr.tx[i]) * w, z = tr.tz[i] + (tr.tz[j] - tr.tz[i]) * w, l = Math.hypot(x, z) || 1; TB.tx = x / l; TB.tz = z / l; TB.a = Math.atan2(TB.tz, TB.tx); return TB;
}
function tubeFind(tr, i) { for (const q of tr.pipes) if ((i - q.i0 + tr.N) % tr.N <= q.n) return q; return null; }
/* Courbure de la piste au point i (positive : elle tourne à droite). */
function tubeBend(tr, i) { const N = tr.N, p = (i - 6 + N) % N, q = (i + 6) % N; return Math.atan2(tr.tx[p] * tr.tz[q] - tr.tz[p] * tr.tx[q], tr.tx[p] * tr.tx[q] + tr.tz[p] * tr.tz[q]) * N / (12 * tr.L); }
/* Repli : position, cap et vitesse réels d'après le tuyau. */
function tubePose(c) {
  const T = c.tube, s = Math.sin(T.ph), k = Math.cos(T.ph); tubeAt(track, T.q, T.u); const R = T.R = TB.R; T.p = TB.p; T.a0 = TB.a; T.tx = TB.tx; T.tz = TB.tz;
  c.x = T.x = TB.x - TB.tz * R * s; c.z = T.z = TB.z + TB.tx * R * s; c.y = c.gy = TB.y + R * (1 - k);
  c.a = T.a = TB.a + Math.atan2(Math.sin(T.b) * k, Math.cos(T.b)); c.vx = T.px = TB.tx * T.vs - TB.tz * T.ve * k; c.vz = T.pz = TB.tz * T.vs + TB.tx * T.ve * k; T.vy = T.ve * s;
}
/* Dépli : cap et vitesse à plat, pour le calcul du pas. */
function tubeFlat(c) { const T = c.tube; c.a = T.a0 + T.b; c.vx = T.tx * T.vs - T.tz * T.ve; c.vz = T.tz * T.vs + T.tx * T.ve; }
function tubeRead(c) { const T = c.tube; T.b = wrapPi(c.a - T.a0); T.vs = c.vx * T.tx + c.vz * T.tz; T.ve = -c.vx * T.tz + c.vz * T.tx; }
/* Tangage et roulis de la voiture sur la paroi. */
const tubePitch = T => Math.asin(clamp(Math.sin(T.b) * Math.sin(T.ph), -1, 1)) + (T.p || 0) * Math.cos(T.b), tubeRoll = T => Math.atan2(-Math.cos(T.b) * Math.sin(T.ph), Math.cos(T.ph));

/* Début d'un pas : on tient compte de ce qui a poussé ou freiné la voiture depuis le précédent, ou on la fait entrer dans le tuyau. */
function tubeIn(c) {
  const tr = track, T = c.tube; if (T) {
    if (c.loop || c.cut || c.dead > 0 || c.out) { c.tube = null; return; } const k = Math.cos(T.ph), dx = c.x - T.x, dz = c.z - T.z, vx = c.vx - T.px, vz = c.vz - T.pz;
    if (c.air) { tubeOff(c); return; }      // soufflée par une explosion
    T.u += dx * T.tx + dz * T.tz; T.ph = wrapPi(T.ph + (-dx * T.tz + dz * T.tx) * k / (T.R || PIPE.R)); T.vs += vx * T.tx + vz * T.tz; T.ve += (-vx * T.tz + vz * T.tx) * k; T.b = wrapPi(T.b + wrapPi(c.a - T.a)); tubeFlat(c); return;
  }
  if (!tr.pipes.length || c.air || c.loop || c.cut || c.dead > 0 || c.out || tr.pipe[c.prog] < .999) return; const q = tubeFind(tr, c.prog); if (!q) return;
  const i = c.prog, u = (i - q.i0 + tr.N) % tr.N * tr.L / tr.N + (c.x - tr.sx[i]) * tr.tx[i] + (c.z - tr.sz[i]) * tr.tz[i]; if (u < 0 || u > q.len) return;
  tubeAt(tr, q, u); const lat = clamp(-(c.x - TB.x) * TB.tz + (c.z - TB.z) * TB.tx, -TB.R * .9, TB.R * .9), ph = Math.asin(lat / TB.R), k = Math.cos(ph), rel = wrapPi(c.a - TB.a);
  c.tube = { q, u, ph, b: Math.atan2(Math.sin(rel), Math.cos(rel) * k), vs: c.vx * TB.tx + c.vz * TB.tz, ve: (-c.vx * TB.tz + c.vz * TB.tx) / k, vy: 0, a0: TB.a, tx: TB.tx, tz: TB.tz, R: TB.R, p: TB.p, tot: 0, top: false, plan: 0, dir: 1, fly: false };
  c.ramp = null; c.onDeck = false; if (c.auto) { const r = Math.random(), T = c.tube; T.plan = r < .34 ? 0 : r < .7 ? 1 : r < .86 ? 2 : 3; T.dir = lat ? Math.sign(lat) : Math.random() < .5 ? -1 : 1; T.fly = Math.random() < .3; } tubeFlat(c);
}
/* La vitesse suffit-elle à tenir sur la paroi ? Sinon la voiture se décroche et retombe. */
function tubeHold(c) {
  tubeRead(c); const T = c.tube, g = track.grav, sp = Math.hypot(T.vs, T.ve), stick = g * 1.9 * clamp((sp - 180) / 320, 0, 1) * (c.spinOut > 0 ? .3 : 1); GND.off = false; c.ramp = null; c.onDeck = false;
  if (Math.abs(T.ph) > 1.15 && g * Math.cos(T.ph) + T.ve * T.ve / T.R + stick < 0) { tubeFall(c, false); return; }
  c.vy = 0; c.air = c.jumped = false; c.airT = 0; c.pitchG = c.rollG = 0; c.slope = (T.p || 0) * Math.cos(T.b); c.gy0 = null;      // un tunnel qui descend fait prendre de la vitesse
}
/* La pesanteur ramène vers le bas, d'autant moins qu'on va vite (vf, vl : vitesse vers l'avant et vers la droite de la voiture). */
function tubePull(c, sp) { const g = track.grav * (1 - .9 * clamp((sp - 190) / 230, 0, 1)); return -g * Math.sin(c.tube.ph); }
/* Le plus grand angle entre le nez de la voiture et l'axe du tunnel. */
const TUBE_MAX = .95;
/* Avance sur la paroi déroulée. Dans une courbe, la voiture continue tout droit : elle monte d'elle-même vers l'extérieur. */
function tubeMove(c, dt) {
  tubeRead(c); const T = c.tube, tr = track, q = T.q, R = T.R = tubeAt(tr, q, T.u).R, k = Math.cos(T.ph), lat = R * Math.sin(T.ph), a0 = T.a0; tubeAt(tr, q, T.u); T.u += T.vs * dt / Math.max(.4, 1 - tubeBend(tr, TB.i) * lat); tubeAt(tr, q, T.u);
  const da = wrapPi(TB.a - a0) * k, vs = T.vs; T.vs += T.ve * da; T.ve -= vs * da; T.b = wrapPi(T.b - da); let d = T.ve * dt / R;
  if (q.calm && T.vs > 0) { const f = clamp((T.u - q.len + 950) / 300, 0, 1), o = Math.abs(T.ph) - .55; if (f > 0 && o > 0) d -= Math.sign(T.ph) * Math.min(o, 2.5 * f * dt); }      // un virage ou un obstacle attend juste derrière la sortie : la paroi ramène doucement en bas
  T.ph = wrapPi(T.ph + d); T.tot += d;
  { const o = Math.abs(T.b) - TUBE_MAX; if (o > 0 && !(c.spinOut > 0)) T.b -= Math.sign(T.b) * Math.min(o, (4.5 + 4 * o) * dt); }      // on ne peut pas faire demi-tour dans un tunnel sans s'en rendre compte : le nez revient toujours vers la sortie
  if (!T.top && Math.abs(T.ph) > 2.55) { T.top = true; figure(c, 'ceil'); if (c.human) sfx.whoosh(); } if (Math.abs(T.tot) >= TAU) { T.tot -= Math.sign(T.tot) * TAU; T.top = false; figure(c, 'spin'); }
  for (const p of q.pads) if (Math.abs(T.u - p.u) < 52 && Math.abs(wrapPi(T.ph - p.ph)) * R < 50) { if (c.boost < .4 && c.human) sfx.pad(); c.boost = Math.max(c.boost, .95); c.boostPow = Math.max(c.boostPow, 1.9); }
  const s = Math.sin(T.ph); c.x = TB.x - TB.tz * R * s; c.z = TB.z + TB.tx * R * s; c.y = c.gy = TB.y + R * (1 - Math.cos(T.ph));
}
/* Fin d'un pas : on enroule, et on voit si la voiture est sortie du tuyau. */
function tubeOut(c) {
  const T = c.tube; if (!T) return; if (c.dead > 0 || c.out || c.loop || c.carry) { c.tube = null; return; }
  if (T.u >= 0 && T.u <= T.q.len) { tubePose(c); return; } if (Math.abs(T.ph) > .72) { tubeFall(c, true); return; } tubePose(c); c.tube = null; c.vy = 0; c.gy0 = null; c.vg = 0;
}
/* La voiture quitte la paroi alors qu'elle est penchée ou à l'envers : elle se retourne en tombant et retombe sur ses roues. out : elle sort par le bout du tuyau. */
function tubeFall(c, out) {
  const T = c.tube; tubePose(c); const R = T.R, s = Math.sin(T.ph), g = track.grav, turn = Math.abs(T.ph); tubeOff(c); c.vy = clamp(T.ve * s, -260, 200) - (out ? 60 : 0);
  const lat = (R - 16) * s, h = Math.max(0, c.y - TB.y - pipeDip(Math.min(Math.abs(lat), 110), R)), t = Math.max(.12, (c.vy + Math.sqrt(Math.max(0, c.vy * c.vy + 2 * g * h))) / g), vl = clamp(T.ve * Math.cos(T.ph) * .3, -80, 80) - Math.sign(lat) * Math.max(0, Math.abs(lat) - 60) / t;
  c.vx = TB.tx * T.vs - TB.tz * vl; c.vz = TB.tz * T.vs + TB.tx * vl; c.flipA = { k: 'tube', from: c.tumble, t: 0, T: clamp(t * .85, .16, 1.1), ok: out && turn > 1.9 }; if (c.human && turn > 1.2) sfx.whoosh();
}
/* Passe de la paroi au vol, sans que la voiture bouge à l'écran : sa position se compte désormais autour de son milieu, 16 au-dessus des roues. */
function tubeOff(c) {
  const T = c.tube, s = Math.sin(T.ph), k = Math.cos(T.ph), r = tubeAt(track, T.q, T.u).R - 16; c.x = TB.x - TB.tz * r * s; c.z = TB.z + TB.tx * r * s; c.y = Math.max(TB.y + TB.R - r * k - 16, c.air ? TB.y + 2 : TB.y);
  c.tumble = tubeRoll(T); if (Math.abs(T.ph) < .3) c.tumble = 0; c.flip = 0; c.pitchV = c.rollV = 0; c.gy0 = null; c.vg = 0; c.air = c.jumped = true; c.airT = 0; c.drift = c.driftT = 0; c.tube = null;
}
const tubeFlying = c => c.air && !!c.flipA && c.flipA.k === 'tube';

/* ---------- conduite ---------- */
/* Braquage pour rejoindre l'angle w : on vise un cap d'autant plus incliné qu'on en est loin. */
function tubeSteer(c, w) { const T = c.tube, d = wrapPi(w - T.ph), way = wrapPi(c.a - T.a0); return clamp((clamp(d * 1.15, -.72, .72) - way) * 3, -1, 1); }
/* Ce que vise l'aide au pilotage : garder la hauteur choisie tant qu'on tourne, puis redescendre doucement sur le chemin lumineux quand on lâche la direction ; redescendre aussi avant la sortie si un virage la suit. */
function tubeKeep(c) { const T = c.tube, left = T.q.len - T.u; return T.q.calm && left < (Math.abs(T.ph) > 1.4 ? 1000 : 600) ? clamp(T.ph, -.5, .5) : simTime - (T.hold === undefined ? -9 : T.hold) < .9 ? T.ph : T.ph - clamp(T.ph, -.6, .6); }
/* Ce que vise un ordinateur : rester en bas, grimper sur un côté, rouler au plafond ou faire des tours complets, selon son humeur à l'entrée. */
function tubeWish(c) {
  const T = c.tube, q = T.q, left = q.len - T.u, sp = Math.hypot(c.vx, c.vz); let w = c.aiOff / 150;
  if (left < (Math.abs(T.ph) > 1.4 ? 1000 : 560) && (q.calm || !T.fly)) return clamp(T.ph, -.4, .4);
  if (sp > 400 && T.plan === 3) return T.ph + T.dir * .8; if (sp > 400 && T.plan) { w = T.dir * (T.plan === 1 ? 1.3 : 2.95); for (const p of q.pads.concat(q.boxes)) { const d = p.u - T.u; if (d > 40 && d < 700 && Math.abs(p.ph - w) < .75) { w = p.ph; break; } } }
  for (const o of cars) { const S = o.tube; if (o === c || !S || S.q !== q) continue; const du = S.u - T.u, dp = wrapPi(S.ph - T.ph); if (du > 20 && du < 260 && Math.abs(dp) < .42 && S.vs < T.vs) { w = T.ph - (dp >= 0 ? .6 : -.6); break; } }      // quelqu'un devant : on passe à côté
  return w;
}
/* Où poser une huile, une mine ou un missile lancé depuis la paroi : ils retombent au fond du tuyau. */
function tubeLow(c, x, z) { const T = c.tube; if (!T) return [x, z, c.gy]; tubeAt(track, T.q, T.u); const lat = -(x - TB.x) * TB.tz + (z - TB.z) * TB.tx, m = Math.min(105, TB.R * .6), d = lat - clamp(lat, -m, m); return [x + TB.tz * d, z - TB.tx * d, TB.y]; }

/* ---------- deux voitures dans le même tuyau : le choc se calcule sur la paroi déroulée ---------- */
const T1 = {}, T2 = {};
function tubeHit(a, b) {
  const A = a.tube, B = b.tube, R = (A.R + B.R) / 2 || PIPE.R, du = B.u - A.u, dw = wrapPi(B.ph - A.ph) * R; if (Math.hypot(du, dw) > 118) return; const box = (T, u, w, o) => { o.x = u; o.z = w; o.c = Math.cos(T.b); o.s = Math.sin(T.b); o.hl = CAR_HL; o.hw = CAR_HW; return o; };
  if (!boxHit(box(A, 0, 0, T1), box(B, du, dw, T2))) return; const nx = OV.nx, nz = OV.nz, px = OV.px, pz = OV.pz, ma = !a.net, mb = !b.net, push = Math.min(OV.d, 9) / (ma && mb ? 2 : 1);
  if (ma) { A.u -= nx * push; A.ph = wrapPi(A.ph - nz * push / R); } if (mb) { B.u += nx * push; B.ph = wrapPi(B.ph + nz * push / R); }
  const rel = (B.vs - A.vs) * nx + (B.ve - A.ve) * nz; if (rel < 0) {
    a.bumpT = b.bumpT = simTime; const jv = rel * .9, ka = a.shield > 0 ? .3 : b.shield > 0 ? 1.7 : 1, kb = b.shield > 0 ? .3 : a.shield > 0 ? 1.7 : 1, kick = (c, T, m, k, ox, oz) => { T.vs += nx * m * k; T.ve += nz * m * k; c.spin = clamp(c.spin + clamp((ox * nz - oz * nx) * m * .00016, -3, 3), -5, 5); };
    if (ma) kick(a, A, jv, ka, px, pz); if (mb) kick(b, B, -jv, kb, px - du, pz - dw);
    if (rel < -110) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; puff(x, (a.y + b.y) / 2 + 12, z, 0xffffff, 5, 130, 3, .3, 100, 500); if (rel < -160) { const d = Math.min(9, (-rel - 160) * .036 + 1.6); damageCar(a, d, x, z, b); damageCar(b, d, x, z, a); } if (a.human || b.human) { rel < -210 ? sfx.crash() : sfx.bump(); shake = Math.max(shake, .1); } }
  }
  for (const c of [a, b]) if (!c.net && c.tube && c.dead <= 0) { c.tube.u = clamp(c.tube.u, 0, c.tube.q.len); tubePose(c); }
}

/* ---------- voiture distante : son angle et son cap arrivent par le réseau ---------- */
function tubeRemote(c, n, dt, age, live, k) {
  const tr = track, q = n.ph > -5 ? tubeFind(tr, c.prog) : null; if (!q) { if (c.tube) { c.tube = null; c.rollV = wrapPi(c.rollV); } return false; }
  let T = c.tube; if (!T || T.q !== q) T = c.tube = { q, u: 0, ph: n.ph, b: n.tb, vs: 0, ve: 0, vy: 0, tot: 0 }; const w = n.wp || 0; T.ph = wrapPi(T.ph + w * dt * live + wrapPi(n.ph + w * age - T.ph) * k); T.b = wrapPi(T.b + wrapPi(n.tb - T.b) * k);
  let b = 1e18, i = c.prog; for (let d = -14; d <= 40; d++) { const j = ((c.prog + d) % tr.N + tr.N) % tr.N, e = (tr.sx[j] - c.x) ** 2 + (tr.sz[j] - c.z) ** 2; if (e < b) { b = e; i = j; } }
  const vx = c.vx, vz = c.vz; T.u = clamp(((i - q.i0 + tr.N * 1.5) % tr.N - tr.N / 2) * tr.L / tr.N + (c.x - tr.sx[i]) * tr.tx[i] + (c.z - tr.sz[i]) * tr.tz[i], 0, q.len); T.vs = vx * tr.tx[i] + vz * tr.tz[i]; T.ve = w * tr.pr[i] * live; tubePose(c); c.vx = vx; c.vz = vz; c.ramp = null; c.pitchG = c.rollG = c.slope = 0; return true;
}

/* ---------- affichage ---------- */
/* Au ralenti, on dessine la voiture là où elle est entre deux pas. */
function tubeAhead(c, q) { const T = c.tube; T.u1 = T.u; T.ph1 = T.ph; T.u += T.vs * q; T.ph += T.ve * q / (T.R || PIPE.R); tubeAt(track, T.q, T.u); const s = Math.sin(T.ph) * TB.R; c.x = TB.x - TB.tz * s; c.z = TB.z + TB.tx * s; c.y = TB.y + TB.R * (1 - Math.cos(T.ph)); }
function tubeBack(c) { const T = c.tube; if (T && T.u1 !== undefined) { T.u = T.u1; T.ph = T.ph1; T.u1 = undefined; } }
/* La caméra suit la voiture autour du tuyau : c'est le tunnel qui semble tourner. w = part de cette vue dans l'image, montée et descendue en douceur. */
const _tp = new THREE.Vector3(), _tl = new THREE.Vector3(), _tu = new THREE.Vector3();
/* La voiture serait-elle bien placée dans l'image si l'on tournait le regard vers elle d'une part k ? */
const _tc = new THREE.Vector3(), _td = new THREE.Vector3(), _tf = new THREE.Vector3(), _tr = new THREE.Vector3();
function tubeSees(cam, c, k) {
  _tc.set(c.x, c.y, c.z); _tf.copy(_tl).lerp(_tc, k).sub(_tp).normalize(); _tr.crossVectors(_tf, _tu).normalize(); _td.copy(_tc).sub(_tp); const z = _td.dot(_tf), t = Math.tan(cam.fov * Math.PI / 360) * z; if (z <= 0) return false;
  return Math.abs(_td.dot(_tr)) < .4 * t * cam.aspect && _td.dot(_tr.cross(_tf)) > -.5 * t;
}
function tubeCam(V, c, dt, snap, dist, h, ahead, lx, ly, lz) {
  const st = V.st, T = c.tube, cam = V.cam, ez = r => snap ? 1 : 1 - Math.exp(-dt * r);
  if (T) { if (!(st.tw > .02)) { st.tp = 0; st.tb = 0; } st.tq = T.q; st.tw = (st.tw || 0) + (1 - (st.tw || 0)) * ez(6); st.tp += wrapPi(T.ph - st.tp) * ez(5.5); st.tb += (clamp(Math.sin(T.b), -.8, .8) - st.tb) * ez(4); }
  else { if (!st.tw) return; const F = c.flipA, up = tubeFlying(c) ? wrapPi(-c.tumble) : 0; st.tw *= 1 - ez(tubeFlying(c) ? 1.6 : 4.5); st.tp += wrapPi(up - st.tp) * ez(6); st.tb *= 1 - ez(4); if (st.tw < .004 || snap || !st.tq) { st.tw = 0; return; } }
  const tr = track, q = st.tq, N = tr.N, i = c.prog, u = T ? T.u : ((i - q.i0 + N * 1.5) % N - N / 2) * tr.L / N + (c.x - tr.sx[i]) * tr.tx[i] + (c.z - tr.sz[i]) * tr.tz[i], dir = !T && Math.cos(st.a - tubeAt(tr, q, u).a) < 0 ? -1 : 1, w = st.tw, R = tubeAt(tr, q, u).R, base = T ? 0 : c.y - TB.y - R * (1 - Math.cos(st.tp));
  const at = (uu, p, r, o) => { tubeAt(tr, q, uu); r *= TB.R / R; const s = Math.sin(p) * r; return o.set(TB.x - TB.tz * s, TB.y + TB.R - Math.cos(p) * r + (T ? 0 : base * .5), TB.z + TB.tx * s); }, sh = st.tb * .5 / R;
  at(u - dir * dist, st.tp - sh * dist, Math.max(12, R - h), _tp); ahead += T ? 90 : 0; at(u + dir * ahead, st.tp + sh * ahead, R - 26, _tl);      // dans un tunnel, on regarde plus loin dans le virage
  tubeAt(tr, q, u); const s = Math.sin(st.tp), k = Math.cos(st.tp); _tu.set(TB.tz * s, k, -TB.tx * s);
  if (T) { let a = 0, b = 1; if (!tubeSees(cam, c, 0)) { for (let n = 0; n < 7; n++) { const m = (a + b) / 2; if (tubeSees(cam, c, m)) b = m; else a = m; } _tl.lerp(_tc, b); } }      // jamais au point de perdre la voiture au bord de l'image
  cam.position.lerp(_tp, w); _tl.set(lx + (_tl.x - lx) * w, ly + (_tl.y - ly) * w, lz + (_tl.z - lz) * w); cam.up.set(_tu.x * w, 1 - w + _tu.y * w, _tu.z * w); if (cam.up.lengthSq() < .01) cam.up.copy(_tu); cam.up.normalize(); cam.lookAt(_tl);
}
