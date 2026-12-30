'use strict';
/* La vie de l'aire de jeux : passants, pigeons, tourniquet, balançoire, planche à bascule, et la main d'enfant qui repose les voitures.
   Tout ce qui bouge tout seul est calculé à partir de l'heure de la course (lifeT) : en ligne, chaque appareil voit la même chose au même moment. */
let lifeT = 0, birds = [];
/* Les oiseaux de chaque monde : le mot affiché, leur teinte (par rapport au pigeon gris) et leur taille. */
const BIRDS = [{ say: 'gulls', tint: [1.4, 1.39, 1.38], s: 1.12 }, { say: 'birds', tint: [1.12, 1.02, .92], s: 1 }, { say: 'crows', tint: [.3, .29, .33], s: 1.2 }, { say: 'birds', tint: [1, 1, 1], s: 1 }, { say: 'birds', tint: [1, 1, 1], s: 1 }, { say: 'birds', tint: [1, 1, 1], s: 1 }];
/* Les passants (leurs mesures sont dans foulees.js). Chacun suit une boucle allongée : il traverse la piste, fait demi-tour en quelques petits pas sur un arc de cercle, et revient à côté de ses traces.
   La cadence est régulière ; quand il ralentit, ses pas raccourcissent (amp) : les pieds ne glissent jamais sur le sol. */
const WLOOP = 240, walkR = F => 58 * F.k;                  // walkR : rayon du demi-tour
function walkLoop(w) {
  const F = FOLK[w.who], r = walkR(F), D = w.z1 - w.z0 - 2 * r, arc = Math.PI * r, tot = 2 * (D + arc), S = F.S * F.k, M = 1200, slow = s => { s = (s % (D + arc) + D + arc) % (D + arc); const e = 150, q = s < D ? Math.min(s, D - s) : -Math.min(s - D, D + arc - s), t = clamp((q + 30) / e, 0, 1); return .56 + .36 * t * t * (3 - 2 * t); };
  let n = 0; for (let i = 0; i < M; i++) n += tot / M / (slow((i + .5) * tot / M) * S); const N = Math.max(1, Math.round(n)), k = n / N, L = [];      // nombre entier de foulées par boucle : la longueur des pas s'ajuste un peu
  let s = 0, p = 0, i = 0; const ds = tot / M, put = (s, q) => { const h = s >= D + arc, u = h ? s - D - arc : s, g = h ? -1 : 1, t = Math.max(0, u - D) / r; L.push({ s, h, x: w.x - g * r * Math.cos(t), z: h ? w.z1 - r - Math.min(u, D) - Math.sin(t) * r : w.z0 + r + Math.min(u, D) + Math.sin(t) * r, a: (h ? -Math.PI / 2 : Math.PI / 2) - t, amp: q }); };
  while (L.length < WLOOP) { const q = slow(s + ds / 2) * k, dp = ds / (q * S) / N; while (L.length < WLOOP && L.length / WLOOP <= p + dp) put(s + ds * (L.length / WLOOP - p) / dp, q); p += dp; s = Math.min(tot - 1e-6, s + ds); if (++i > M * 2) put(tot - 1e-6, q); }
  // où il s'arrête, des deux côtés : hors de la piste, presque tourné vers elle, à l'instant de la foulée où ses pieds sont côte à côte
  const n2 = F.l.length, gap = g => { const q = g % 1 * n2, a = Math.floor(q) % n2, b = (a + 1) % n2, m = q - Math.floor(q), f = T => T[a][0] + (T[b][0] - T[a][0]) * m; return Math.abs(f(F.l) - f(F.r)); };
  const G = [0, .5].map(h => { let g0 = h, e = 1e9; for (let g = h; g < h + .5; g += 1 / 96) if (gap(g) < e) { e = gap(g); g0 = g; } return g0; });
  const stop = h => { let u = 0, e = 1e9; for (let m = 0; m < N; m++) for (const g of G) { const v = (m + g) / N % 1, q = L[Math.floor(v * WLOOP) % WLOOP], d = Math.abs((q.s - (h ? D + arc : 0) - D) / arc - .6); if (q.h === h && d < e) { e = d; u = v; } } return u; };
  return { L, N, per: N * (F.ad ? 1.5 : 1.3), uA: stop(false), uB: stop(true) };
}
/* Un passant traverse, puis attend longtemps au bord avant de revenir : une traversée toutes les CROSS secondes. Quand ils sont deux sur un circuit, c'est chacun son tour. */
const CROSS = 34, CROSS0 = 15, EASE_W = .9;
/* Place prise par un passant, bras compris : de chaque côté de son chemin, et au-delà des points de demi-tour. */
function reachOf(w) { const F = FOLK[w.who]; return { x: walkR(F) + F.rx * F.k, z: Math.max(F.rz * F.k - walkR(F), F.rx * F.k * .8) }; }
const WK = { x: 0, z: 0, a: 0, g: 0, amp: 1, feet: [{ x: 0, z: 0, h: 0 }, { x: 0, z: 0, h: 0 }] };
/* Où est le passant w à l'instant t, et où sont ses pieds ? */
function walkerAt(w, t) {
  const F = FOLK[w.who], o = w.loop || (w.loop = walkLoop(w)), k = F.k; let q0 = ((t - CROSS0 - CROSS * (w.k || 0) / 2) / CROSS % 2 + 2) % 2; const back = q0 >= 1, from = back ? o.uA : o.uB, len = (((back ? o.uB : o.uA) - from) % 1 + 1) % 1 * o.per, tm = (q0 % 1) * CROSS, end = len + EASE_W;
  let rest = 0, d = len; if (tm < end) { d = tm < EASE_W ? tm * tm / 2 / EASE_W : tm < len ? tm - EASE_W / 2 : len - (end - tm) ** 2 / 2 / EASE_W; const v = clamp(Math.min(tm, end - tm) / EASE_W, 0, 1); rest = 1 - v * v * (3 - 2 * v); } else rest = 1;      // il démarre et s'arrête en douceur
  const u = (from + d / o.per) % 1, e = u * WLOOP, i0 = Math.floor(e) % WLOOP, A = o.L[i0], B = o.L[(i0 + 1) % WLOOP], m = e - Math.floor(e);
  WK.x = A.x + (B.x - A.x) * m; WK.z = A.z + (B.z - A.z) * m; WK.a = A.a + wrapPi(B.a - A.a) * m; WK.amp = (A.amp + (B.amp - A.amp) * m) * (1 - rest); WK.g = u * o.N % 1;
  const n = F.l.length, ca = Math.cos(WK.a), sa = Math.sin(WK.a), q = WK.g * n, i = Math.floor(q) % n, j = (i + 1) % n, f = q - Math.floor(q);
  for (let s = 0; s < 2; s++) { const T = s ? F.r : F.l, fo = (T[i][0] + (T[j][0] - T[i][0]) * f) * k * WK.amp, si = (s ? F.x : -F.x) * k, H = WK.feet[s]; H.x = WK.x + ca * fo - sa * si; H.z = WK.z + sa * fo + ca * si; H.h = (T[i][1] + (T[j][1] - T[i][1]) * f) * k * WK.amp; }
  return WK;
}
/* Le siège de la balançoire : décalage en travers de la piste, hauteur, vitesse. */
const SW = { z: 0, y: 0, v: 0, th: 0 };
function swingAt(s, t) { const p = t / s.T * TAU; SW.th = s.amp * Math.sin(p); SW.z = s.L * Math.sin(SW.th); SW.y = s.top - s.L * Math.cos(SW.th); SW.v = s.L * Math.cos(SW.th) * s.amp * Math.cos(p) * TAU / s.T; return SW; }

function resetLife() {
  lifeT = 0; birds = []; const R = seeded(77);
  for (const w of track.saws) w.tilt = 1;
  (track.flocks || []).forEach((f, k) => { for (let i = 0; i < f.n; i++) { const a = R() * TAU, r = 30 + R() * 95; birds.push({ hx: f.x + f.ca * Math.cos(a) * r * 1.5 - f.sa * Math.sin(a) * r, hz: f.z + f.sa * Math.cos(a) * r * 1.5 + f.ca * Math.sin(a) * r, x: 0, y: 0, z: 0, a: R() * TAU, fly: 0, ph: R() * 9, k, vx: 0, vz: 0, s: .9 + R() * .25 }); } });
  for (const b of birds) { b.x = b.hx; b.z = b.hz; }
}
/* Avance du monde : appelée une fois par pas de simulation. */
function stepLife(dt) {
  const tr = track; if (gstate === 'race') lifeT = raceTime; else if (gstate === 'countdown') lifeT = -countT; else lifeT += dt;
  if (!tr.relief) return;
  // planche à bascule : elle penche du côté le plus chargé ; une voiture qui arrive compte déjà, pour trouver l'entrée au sol
  for (const w of tr.saws) {
    let m = -30; for (const c of cars) { if (c.dead > 0 || Math.abs(c.x - w.x) + Math.abs(c.z - w.z) > 800 || c.y > 170) continue; const a = (c.x - w.x) * w.ca + (c.z - w.z) * w.sa, l = -(c.x - w.x) * w.sa + (c.z - w.z) * w.ca; if (Math.abs(l) > w.w + 20 || a < -w.hl - 190 || a > w.hl - 8) continue; m += a < -w.hl ? -w.hl * 1.4 : a; }
    const to = m > 0 ? -1 : 1, st = dt / .16; w.tilt += clamp(to - w.tilt, -st, st);
  }
  // pigeons : ils picorent et ne s'envolent qu'au dernier moment ; on peut leur foncer dedans (plumes, et du boost), mais ils se vengent. Ils reviennent quand la voie est libre
  for (const b of birds) {
    let near = null, d = 1e9; for (const c of cars) { if (c.dead > 0) continue; const q = Math.hypot(c.x - b.x, c.z - b.z) + Math.abs(c.y - (b.fly ? 0 : b.y)) * 2; if (q < d) { d = q; near = c; } }
    if (!b.fly) {
      const v = near ? Math.hypot(near.vx, near.vz) : 0, dx = near ? b.x - near.x : 0, dz = near ? b.z - near.z : 0, ahead = v > 60 ? (dx * near.vx + dz * near.vz) / v : 0, off = v > 60 ? Math.abs(dx * near.vz - dz * near.vx) / v : 1e9;
      if (near && v > 60 && (d < 66 + b.ph * 5 || (ahead > 0 && off < 58 && ahead < 60 + v * .1 + b.ph * 6))) {
        b.fly = .01; const a = Math.atan2(b.z - near.z, b.x - near.x) + rnd(1.4); b.a = a; b.vx = Math.cos(a) * (150 + b.ph * 12) + near.vx * .45; b.vz = Math.sin(a) * (150 + b.ph * 12) + near.vz * .45; b.up = 1;
        if (off < 58 && ahead > -40) {             // en plein dedans : il part devant la voiture dans un nuage de plumes
          b.vx = near.vx * .95 + Math.cos(a) * 130; b.vz = near.vz * .95 + Math.sin(a) * 130; b.up = 2.6; if (near.human) scareBirds(near);
          for (let i = 0; i < 5; i++) clod(b.x + rnd(16), 16 + Math.random() * 20, b.z + rnd(16), near.vx * .55 + rnd(220), 90 + Math.random() * 190, near.vz * .55 + rnd(220), 2.2 + Math.random() * 2.6, 1.5, i % 3 ? 0xdfe3ea : 0x8e97a6, 95, 2.2);
        }
        if (near.human && lifeT - (near.flapT || -9) > .5) { near.flapT = lifeT; sfx.flap(); }
      } else if (Math.random() < dt * .12) b.a += rnd(2.4);
    } else {
      b.fly += dt; const t = b.fly;
      if (t < 5.2) { b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.min(520, 40 + 230 * t) * Math.min(1, t * 2.2 * (b.up || 1)); b.a = Math.atan2(b.vz, b.vx); const k = Math.exp(-.25 * dt); b.vx *= k; b.vz *= k; }
      else {                                      // retour en vol plané jusqu'à sa place, si personne n'est là
        const dx = b.hx - b.x, dz = b.hz - b.z, q = Math.hypot(dx, dz); if (q > 14) { const s = Math.min(330, 90 + q * .9); b.x += dx / q * s * dt; b.z += dz / q * s * dt; b.a = Math.atan2(dz, dx); }
        const low = q < 500 && cars.some(c => c.dead <= 0 && Math.hypot(c.x - b.hx, c.z - b.hz) < 330); b.y += ((low ? 260 : Math.min(420, q * .62)) - b.y) * Math.min(1, dt * 2.4); if (q < 16 && b.y < 5) { b.y = 0; b.x = b.hx; b.z = b.hz; b.fly = 0; }
      }
    }
  }
}
/* Un joueur a foncé dans un pigeon : la volée donne du boost, puis se venge de temps en temps : une crotte sur l'écran, deux si on en a vraiment bousculé beaucoup. */
function scareBirds(c) {
  if (gstate !== 'race' || c.finished) return; const fresh = !(lifeT - (c.birdT === undefined ? -9 : c.birdT) < 6); if (fresh) { c.birdT = lifeT; c.birdN = 0; c.gauge = Math.min(1, c.gauge + .2); say(c, BIRDS[track.index].say); }
  if (fresh) { c.birdMad = !(lifeT - (c.poopT === undefined ? -99 : c.poopT) < 28); if (c.birdMad) c.poopT = lifeT; }      // une vengeance toutes les 28 secondes au plus
  const n = ++c.birdN; if (c.birdMad && (n === 1 || n === 5)) addPoop(c, n === 1 ? .6 : 1);
}
/* Une crotte sur l'écran : wait = délai avant l'impact, x et y = endroit (part de l'écran), s = taille, v = image, t = temps depuis l'impact. Elle tombe sur un côté : la route reste visible au milieu. */
function addPoop(c, wait) {
  const o = c.poops[c.poops.length - 1], left = o ? o.x > .5 : Math.random() < .5; c.poops.push({ wait, x: left ? .15 + Math.random() * .12 : .73 + Math.random() * .12, y: .2 + Math.random() * .26, s: .85 + Math.random() * .3, v: Math.floor(Math.random() * 4), rot: rnd(.35), t: 0, end: 2 + Math.random() * .4 });
}
function stepPoops(c, dt) {
  for (const p of c.poops) {
    if (p.wait > 0) { if ((p.wait -= dt) <= .28 && !p.seen) { p.seen = true; clod(c.x + c.vx * .4 + rnd(60), c.y + 260, c.z + c.vz * .4 + rnd(60), c.vx * .9, -260, c.vz * .9, 4.5, .6, 0xf6f4ea, 700); } if (p.wait <= 0 && c.human) sfx.splat(); }
    else p.t += dt;
  }
  if (c.poops.length && c.poops[0].t > c.poops[0].end) c.poops = c.poops.filter(p => p.t < p.end);
}
/* L'eau (flaque, cascade) rince l'écran. */
function washPoops(c) { for (const p of c.poops) if (p.wait <= 0) p.end = Math.min(p.end, p.t + .5); }
/* Tout ce qui agit sur une voiture simulée ici : le plateau qui tourne, les pieds des passants, le siège de la balançoire. */
function lifeCar(c, dt) {
  const tr = track; if (!tr.relief) return; const low = c.y - c.gy < 30;
  const D = tr.disc;
  if (D && c.y < 70) {
    const dx = c.x - D.x, dz = c.z - D.z, r = Math.hypot(dx, dz);
    if (r < D.R && !c.air) { c.x -= dz * D.w * dt; c.z += dx * D.w * dt; c.a += D.w * dt; }
    if (r < 130 && carDist(c, D.x, D.z) < D.hub) { const o = D.hub - OV.d, nx = -OV.nx, nz = -OV.nz, px = OV.px, pz = OV.pz; c.x += nx * o; c.z += nz * o; const v = wallBounce(c, nx, nz, px, pz); if (v > 170 && c.wallCd <= 0) { c.wallCd = .2; c.cleanT = 0; if (c.human) sfx.bump(); if (v > 230) damageCar(c, 1.5 + (v - 230) * .03, px, pz); } }
  }
  if (tr.walkers.length && c.gy < 40) for (let k = 0; k < tr.walkers.length; k++) {
    const w = tr.walkers[k]; if (Math.abs(c.x - w.x) > 420) continue; const W = walkerAt(w, lifeT), sh = FOLK[w.who], near = c.near || (c.near = []), N = near[k] || (near[k] = { on: false, hit: 0, side: 0, between: false });
    if (Math.abs(c.z - W.z) > 420) { N.on = false; continue; }
    if (N.hit > 0) N.hit -= dt; carBox(c, BA); let touched = false;
    for (const F of W.feet) {
      if (F.h > c.y + 40) continue; BC.x = F.x; BC.z = F.z; BC.c = Math.cos(W.a); BC.s = Math.sin(W.a); BC.hl = sh.hl * sh.k; BC.hw = sh.hw * sh.k; if (!boxHit(BA, BC)) continue;
      const nx = -OV.nx, nz = -OV.nz, dd = OV.d, d = Math.min(dd, c.air ? 8 : 12), px = OV.px, pz = OV.pz; c.x += nx * d; c.z += nz * d; BA.x = c.x; BA.z = c.z; touched = true;
      if (c.wallCd > 0 || trackHit(tr, c.x, c.z, c.prog, c.gy).m > -52) { const g = (c.x - W.x) * tr.tx[c.prog] + (c.z - W.z) * tr.tz[c.prog] < 0 ? -1 : 1, q = 420 * dt * g; c.x += tr.tx[c.prog] * q; c.z += tr.tz[c.prog] * q; BA.x = c.x; BA.z = c.z;
        if (dd > 7 && !(N.kick > lifeT - 1 && N.kick <= lifeT)) { N.kick = lifeT; const v0 = (c.vx * tr.tx[c.prog] + c.vz * tr.tz[c.prog]) * g; toss(c, tr.tx[c.prog] * g, tr.tz[c.prog] * g, clamp(330 - v0, 0, 330), 210); puff(c.x, c.y + 14, c.z, 0xffffff, 6, 140, 4, .3, 120, 400); } }   // coincée entre un pied et le bord : un petit coup de pied la fait sauter plus loin
      // la voiture ne rebondit pas en arrière : un petit bond de côté, dans le dos du passant s'il y a la place, puis elle repart avec presque tout son élan
      const v = Math.max(0, -(c.vx * nx + c.vz * nz)), tx = tr.tx[c.prog], tz = tr.tz[c.prog]; if (N.hit <= 0) { const g = -Math.cos(W.a) * tz + Math.sin(W.a) * tx > 0 ? -1 : 1, free = k => trackHit(tr, F.x - tz * k * 110, F.z + tx * k * 110, c.prog, c.gy).m < -34; N.go = free(g) || !free(-g) ? g : -g; N.v = clamp(Math.hypot(c.vx, c.vz), 120, 620); if (v > 90 && !c.air) { c.vy = Math.max(c.vy, 170); c.y += 1; c.air = c.jumped = true; c.airT = 0; } }
      c.vx += nx * v; c.vz += nz * v; N.slide = .16; { const l = -c.vx * tz + c.vz * tx, q = N.go * Math.max(N.go * l, 340) - l; c.vx -= tz * q; c.vz += tx * q; }
      if (v > 120 && N.hit <= 0) { puff(px, 20, pz, 0xffffff, 5, 130, 3, .3, 110, 500); c.cleanT = 0; if (v > 230) { say(c, 'ouch'); damageCar(c, 1.5 + v * .008, px, pz); } if (c.human) { sfx.ouch(!!sh.ad); shake = Math.max(shake, .14); } N.hit = 1.2; }
    }
    if (touched) N.hit = Math.max(N.hit, 1.2);
    if (!touched && N.slide > 0 && (N.slide -= dt) <= 0 && N.hit > 0) { const tx = tr.tx[c.prog], tz = tr.tz[c.prog], f = Math.cos(c.a) * tx + Math.sin(c.a) * tz < 0 ? -1 : 1, l = (-c.vx * tz + c.vz * tx) * .25, u = f * Math.max(f * (c.vx * tx + c.vz * tz), N.v * .8); c.vx = tx * u - tz * l; c.vz = tz * u + tx * l; }      // la voie est libre : elle retrouve son élan
    // frôler un passant sans le toucher remplit la jauge ; passer entre ses jambes déclenche un turbo
    const A = W.feet[0], B = W.feet[1], ex = B.x - A.x, ez = B.z - A.z, el = Math.hypot(ex, ez), side = Math.sign((c.x - A.x) * ez - (c.z - A.z) * ex), al = ((c.x - A.x) * ex + (c.z - A.z) * ez) / (el || 1), close = Math.hypot(c.x - W.x, c.z - W.z) < 150;
    if (close && N.side && side !== N.side && al > 0 && al < el && el > 90) N.between = true; N.side = side;
    if (close && !N.on) { N.on = true; N.between = false; } else if (!close && N.on) {
      N.on = false; if (N.hit <= 0 && Math.hypot(c.vx, c.vz) > 260 && gstate === 'race') { stats.near++; if (N.between) { c.boost = Math.max(c.boost, .9); c.boostPow = Math.max(c.boostPow, 1.9); figure(c, 'legs'); if (c.human) sfx.nitro(true); } else figure(c, 'near'); }
    }
  }
  const f = tr.LY.fall;                          // la cascade : une douche qui recharge un peu la jauge
  const fa = f ? (f.a || 0) * Math.PI / 180 : 0, fu = f ? Math.cos(fa) * (c.x - f.x) + Math.sin(fa) * (c.z - f.z) : 0, fw = f ? -Math.sin(fa) * (c.x - f.x) + Math.cos(fa) * (c.z - f.z) : 0;
  if (f && c.y < 150 && Math.abs(fu) < 30 && Math.abs(fw) < f.w / 2 + 25 && !(c.showerT > lifeT - 3 && c.showerT <= lifeT)) {
    c.showerT = lifeT; c.mud = 0; washPoops(c); c.gauge = Math.min(1, c.gauge + .12); say(c, 'shower'); for (let k = 0; k < 14; k++) puff(c.x + rnd(40), c.y + 40, c.z + rnd(40), 0xe9f6ff, 1, 150, 6, .5, 160, 700, .75); if (c.human) sfx.splash();
  }
  const s = tr.swing;
  if (s && c.gy < 40 && Math.abs(c.x - s.x) < s.w / 2 + 60 && Math.abs(c.z - s.z) < 420) {
    if (c.swT > 0) c.swT -= dt; const q = swingAt(s, lifeT), dz = c.z - (s.z + q.z);
    if (!(c.swT > 0) && Math.abs(dz) < 60 && q.y < c.y + 46 && c.inv <= 0) {
      c.swT = 1.4; const g = q.v < 0 ? -1 : 1, k = Math.min(1, Math.abs(q.v) / 620); c.vx *= .8; toss(c, 0, g, 150 + 330 * k, 170 + 190 * k); damageCar(c, 5 + 6 * k, c.x, c.z - g * 35); puff(c.x, c.y + 24, c.z, 0xffffff, 7, 170, 4, .35, 130, 500); say(c, 'swing'); if (c.human) { sfx.crash(); shake = Math.max(shake, .25); }
    }
  }
}
/* L'ordinateur prévoit où seront les pieds d'un passant quand il y arrivera, et vise l'autre côté. Retourne le décalage à viser. */
function aiAvoidWalkers(c, want) {
  const tr = track, sp = Math.max(220, Math.hypot(c.vx, c.vz));
  for (const w of tr.walkers) {
    let i = -1; for (let d = 3; d < 60; d++) { const j = (c.prog + d) % tr.N; if (Math.abs(tr.sx[j] - w.x) < 6 && tr.sy[j] < 40) { i = j; if (tr.sz[j] < w.z0 || tr.sz[j] > w.z1) i = -1; break; } } if (i < 0) continue;
    const eta = Math.hypot(tr.sx[i] - c.x, tr.sz[i] - c.z) / sp; let W = walkerAt(w, lifeT + eta); W = walkerAt(w, lifeT + eta + (W.x - w.x) * tr.tx[i] / sp); const lat = (W.z - tr.sz[i]) * tr.tx[i]; if (Math.abs(lat - want) < 105) want = lat + (lat > 0 ? -112 : 112);
  }
  return want;
}

/* ---------- la main d'enfant ----------
   Une voiture coincée, tombée ou détruite est reprise par une main géante, qui la repose un peu plus haut sur la piste.
   carry = { t, T, wait (temps avant que la main apparaisse), p0, p1 : départ et arrivée, drop : la main descend du ciel avec une voiture réparée }. */
/* Un passant est-il, ou sera-t-il dans les deux secondes, là où la main doit descendre ? */
function walkerNear(x, z) {
  return track.walkers.some(w => { const R = reachOf(w); if (Math.abs(x - w.x) > R.x + HAND_R) return false; for (let t = 0; t <= 2.1; t += .35) if (Math.abs(walkerAt(w, lifeT + t).z - z) < R.z + HAND_R) return true; return false; });
}
/* À cheval sur un tremplin, ou si près que le pouce de la main le toucherait ? */
function rampNear(tr, x, z) { return tr.humps.some(b => Math.hypot(x - b.x, z - b.z) < b.R + 40) || tr.ramps.some(r => { const dx = x - r.x, dz = z - r.z, u = dx * r.ca + dz * r.sa; return u > -70 && u < r.len + 70 && Math.abs(-dx * r.sa + dz * r.ca) < r.w / 2 + 78; }); }
function respawnSpot(c, far) {
  const tr = track, N = tr.N; let j = c.prog, x = c.x, z = c.z, base = far || 0;
  if (tr.arena) {                                // dans l'arène : l'endroit le plus éloigné des autres
    const Y = tr.LY; let best = -1; for (let k = 0; k < 18; k++) { const t = Math.random() * TAU, f = .35 + Math.random() * .5, X = Y.cx + Math.cos(t) * Y.rx * f, Z = Y.cz + Math.sin(t) * Y.rz * f, d = Math.min(700, ...cars.map(o => o === c || o.dead > 0 && !o.carry ? 1e4 : Math.hypot((o.carry ? o.carry.p1.x : o.x) - X, (o.carry ? o.carry.p1.z : o.z) - Z)), ...tr.bumpers.map(b => (Math.hypot(b.x - X, b.z - Z) - b.r) * 3), ...tr.humps.map(b => (Math.hypot(b.x - X, b.z - Z) - b.R) * 3)) + Math.random(); if (d > best) { best = d; x = X; z = Z; } }
    j = nearestOn(tr, x, z).i; return { j, x, z, y: 0, a: Math.atan2(Y.cz - z, Y.cx - x) };
  } while (tr.noSpawn && tr.noSpawn[(c.prog - base + N) % N] && base < 400 + (far || 0)) base++;
  // la première place libre : au milieu, sur les côtés, sinon un peu plus en arrière
  search: for (let back = base; back < base + 60; back += 15) for (const w of spawnLats(tr, (c.prog - back + 2 * N) % N)) {
    const q = (c.prog - back + 2 * N) % N, by = besideLoop(q); if ((by && w) || (tr.noSpawn && tr.noSpawn[q])) continue; const sl = by || clamp(w, -tr.half[q] + 50, tr.half[q] - 50), X = tr.sx[q] - tr.tz[q] * sl, Z = tr.sz[q] + tr.tx[q] * sl; if (tr.sy[q] < 60 && (walkerNear(X, Z) || rampNear(tr, X, Z))) continue; j = q; x = X; z = Z;
    if (!cars.some(o => o !== c && Math.abs(o.y - tr.sy[j]) < 90 && ((o.dead <= 0 && Math.hypot(o.x - x, o.z - z) < 122) || (o.carry && Math.hypot(o.carry.p1.x - x, o.carry.p1.z - z) < 122)))) break search;
  }
  return { j, x, z, y: groundY(tr, x, z, j), a: Math.atan2(tr.tz[j], tr.tx[j]) };
}
/* La main peut-elle prendre la voiture là où elle est et la porter jusqu'à p1 sans rien traverser ? Sinon la voiture disparaît dans un nuage, et la main la rapporte du ciel. */
function openSky(c, p1) {
  const tr = track; if (!tr.relief) { for (let k = 0; k <= 8; k++) if (underArch(tr, c.x + (p1.x - c.x) * k / 8, c.z + (p1.z - c.z) * k / 8)) return false; return true; } const i = nearestOn(tr, c.x, c.z, c.y).i; if (NEAR.d > tr.half[i] - 62 || walkerNear(c.x, c.z)) return false;      // tout au bord : la main serait dans les plantes
  for (let k = 0; k <= 8; k++) { const f = k / 8; if (overhead(tr, c.x + (p1.x - c.x) * f, c.z + (p1.z - c.z) * f, c.y + (p1.y - c.y) * f)) return false; } return true;
}
function pickUp(c, drop, wait, far) {
  if (c.carry) return; const p1 = respawnSpot(c, far), sky = !drop && !openSky(c, p1); if (sky) { puff(c.x, c.y + 20, c.z, 0xffffff, 12, 130, 11, .6, 90, -40); drop = true; } c.boost = 0; c.shield = 0; c.spinOut = 0; c.vx = c.vz = c.vy = 0; c.cut = null; c.loop = null; c.drift = 0; c.flipA = null; c.flip = 0;
  c.carry = { t: 0, T: drop ? 1.15 : 1.75, wait: wait || 0, drop: !!drop, fix: !!drop && !sky, p0: { x: c.x, y: c.y, z: c.z, a: c.a }, p1, tum: wrapPi(c.tumble) }; c.dead = c.carry.T + c.carry.wait;
}
/* Position de la voiture portée. u = avancement de 0 à 1. */
function stepCarry(c, dt) {
  const k = c.carry; if (k.wait > 0) { k.wait -= dt; return; } if (k.t === 0 && c.human) sfx.whoosh(); k.t += dt; c.gy0 = null; c.tumble = k.tum * Math.max(0, 1 - k.t * 2.5); c.tumbleRate = 0; c.air = false;
  if (k.gone) { const u = clamp((k.t - .4) / 1.4, 0, 1); c.y = k.p0.y + 950 * u * u; if (k.t > k.T) c.carry = null; return; }      // éliminé : la main l'emporte vers le ciel
  const ez = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  if (k.drop) { const u = ez(k.t / 1); c.x = k.p1.x; c.z = k.p1.z; c.a = k.p1.a; c.y = k.p1.y + 620 * (1 - u) + 10; }
  else { const u = ez((k.t - .38) / 1.05), up = Math.sin(Math.PI * clamp((k.t - .34) / 1.2, 0, 1)); c.x = k.p0.x + (k.p1.x - k.p0.x) * u; c.z = k.p0.z + (k.p1.z - k.p0.z) * u; c.a = k.p0.a + wrapPi(k.p1.a - k.p0.a) * u; c.y = k.p0.y + (k.p1.y + 8 - k.p0.y) * u + 210 * up; }
  if (c.dead <= dt && cars.some(o => o !== c && o.dead <= 0 && Math.abs(o.y - k.p1.y) < 60 && Math.hypot(o.x - k.p1.x, o.z - k.p1.z) < 105) && k.t < k.T + 1.4) c.dead = dt * 1.5;   // une voiture passe juste dessous : la main attend
}
