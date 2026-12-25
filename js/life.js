'use strict';
/* La vie de l'aire de jeux : passants, pigeons, tourniquet, balançoire, planche à bascule, et la main d'enfant qui repose les voitures.
   Tout ce qui bouge tout seul est calculé à partir de l'heure de la course (lifeT) : en ligne, chaque appareil voit la même chose au même moment. */
let lifeT = 0, birds = [];
/* Trajectoire des pieds pendant une foulée, relevée sur l'animation : [avance, hauteur] ; x = écart au milieu ; S = distance parcourue en une foulée. */
const GAIT = {"boy":{"l":[[67,4],[65,3],[59,0],[52,0],[44,0],[35,0],[27,0],[20,0],[13,0],[7,0],[1,0],[-6,0],[-13,0],[-22,0],[-31,0],[-39,0],[-46,3],[-44,12],[-30,16],[-7,10],[21,5]],"r":[[-10,0],[-13,0],[-20,0],[-26,0],[-34,0],[-40,1],[-44,10],[-38,16],[-24,15],[-2,7],[25,1],[49,3],[66,3],[65,1],[57,1],[48,0],[38,0],[30,0],[22,0],[15,0],[8,0]],"x":12,"S":149},"dad":{"l":[[101,9],[96,6],[86,2],[74,0],[58,0],[41,0],[25,0],[12,0],[0,0],[-12,0],[-24,0],[-36,0],[-51,0],[-67,1],[-83,2],[-97,4],[-106,12],[-99,28],[-73,35],[-32,24],[19,12]],"r":[[-41,1],[-47,2],[-59,3],[-71,4],[-83,5],[-93,8],[-97,21],[-85,32],[-59,31],[-20,18],[29,6],[72,5],[102,4],[101,1],[87,0],[69,0],[50,0],[34,0],[20,0],[7,0],[-7,0]],"x":11,"S":283}};
const WSC = { boy: 1.15, dad: 1.35 }, SHOE = { boy: { hl: 43, hw: 19 }, dad: { hl: 55, hw: 21 } }, WTURN = 1.5;   // des géants : l'enfant et l'adulte sont un peu agrandis
const WK = { x: 0, z: 0, a: 0, g: 0, move: 0, feet: [{ x: 0, z: 0, h: 0 }, { x: 0, z: 0, h: 0 }] };
/* Où est le passant w à l'instant t ? Il traverse, fait demi-tour, revient. */
function walkerAt(w, t) {
  const D = w.z1 - w.z0, G = GAIT[w.who], k = WSC[w.who], n = Math.round(D / (G.S * k)), half = D / w.v + WTURN, per = 2 * half; let u = ((t / per + w.ph) % 1 + 1) % 1 * per;
  const back = u >= half; if (back) u -= half; const walk = Math.min(1, u * w.v / D), turn = Math.max(0, (u - D / w.v) / WTURN), e = turn * turn * (3 - 2 * turn);
  WK.x = w.x; WK.z = back ? w.z1 - D * walk : w.z0 + D * walk; WK.a = (back ? -Math.PI / 2 : Math.PI / 2) + Math.PI * e; WK.move = turn > 0 ? 0 : 1;
  WK.g = ((walk * n + turn) % 1 + 1) % 1; const ca = Math.cos(WK.a), sa = Math.sin(WK.a), q = WK.g * 21, i = Math.floor(q) % 21, j = (i + 1) % 21, f = q - Math.floor(q);
  for (let s = 0; s < 2; s++) { const T = s ? G.r : G.l, fo = (T[i][0] + (T[j][0] - T[i][0]) * f) * k, si = (s ? G.x : -G.x) * k, F = WK.feet[s]; F.x = WK.x + ca * fo - sa * si; F.z = WK.z + sa * fo + ca * si; F.h = (T[i][1] + (T[j][1] - T[i][1]) * f) * k; }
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
  // pigeons : ils picorent, s'envolent à l'approche d'une voiture, reviennent quand la voie est libre
  for (const b of birds) {
    let near = null, d = 1e9; for (const c of cars) { if (c.dead > 0) continue; const q = Math.hypot(c.x - b.x, c.z - b.z) + Math.abs(c.y - (b.fly ? 0 : b.y)) * 2; if (q < d) { d = q; near = c; } }
    if (!b.fly) {
      if (near && d < 175 + b.ph * 9 && Math.hypot(near.vx, near.vz) > 60) {
        b.fly = .01; const a = Math.atan2(b.z - near.z, b.x - near.x) + rnd(1.4); b.a = a; b.vx = Math.cos(a) * (150 + b.ph * 12) + near.vx * .45; b.vz = Math.sin(a) * (150 + b.ph * 12) + near.vz * .45;
        if (near.human && lifeT - (near.birdT || -9) > 4) { near.birdT = lifeT; near.gauge = Math.min(1, near.gauge + .12); say(near, 'birds'); sfx.flap(); }
        if (Math.random() < .5) puff(b.x, 22, b.z, 0xe9ecf2, 1, 50, 3.4, .9, 60, 20);
      } else if (Math.random() < dt * .12) b.a += rnd(2.4);
    } else {
      b.fly += dt; const t = b.fly;
      if (t < 5.2) { b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.min(520, 40 + 230 * t) * Math.min(1, t * 2.2); b.a = Math.atan2(b.vz, b.vx); const k = Math.exp(-.25 * dt); b.vx *= k; b.vz *= k; }
      else {                                      // retour en vol plané jusqu'à sa place, si personne n'est là
        const dx = b.hx - b.x, dz = b.hz - b.z, q = Math.hypot(dx, dz); if (q > 14) { const s = Math.min(330, 90 + q * .9); b.x += dx / q * s * dt; b.z += dz / q * s * dt; b.a = Math.atan2(dz, dx); }
        const low = q < 500 && cars.some(c => c.dead <= 0 && Math.hypot(c.x - b.hx, c.z - b.hz) < 330); b.y += ((low ? 260 : Math.min(420, q * .62)) - b.y) * Math.min(1, dt * 2.4); if (q < 16 && b.y < 5) { b.y = 0; b.x = b.hx; b.z = b.hz; b.fly = 0; }
      }
    }
  }
}
/* Tout ce qui agit sur une voiture simulée ici : le plateau qui tourne, les pieds des passants, le siège de la balançoire. */
function lifeCar(c, dt) {
  const tr = track; if (!tr.relief) return; const low = c.y - c.gy < 30;
  const D = tr.disc;
  if (D && c.y < 70) {
    const dx = c.x - D.x, dz = c.z - D.z, r = Math.hypot(dx, dz);
    if (r < D.R && !c.air) { c.x -= dz * D.w * dt; c.z += dx * D.w * dt; c.a += D.w * dt; }
    if (r < 130 && carDist(c, D.x, D.z) < D.hub) { const o = D.hub - OV.d, nx = -OV.nx, nz = -OV.nz, px = OV.px, pz = OV.pz; c.x += nx * o; c.z += nz * o; const v = bounceOff(c, nx, nz, px, pz); if (v > 170 && c.wallCd <= 0) { c.wallCd = .2; c.cleanT = 0; if (c.human) sfx.bump(); if (v > 300) damageCar(c, 2); } }
  }
  if (tr.walkers.length && c.gy < 40) for (let k = 0; k < tr.walkers.length; k++) {
    const w = tr.walkers[k]; if (Math.abs(c.x - w.x) > 330) continue; const W = walkerAt(w, lifeT), sh = SHOE[w.who], near = c.near || (c.near = []), N = near[k] || (near[k] = { on: false, hit: 0, side: 0, between: false });
    if (Math.abs(c.z - W.z) > 420) { N.on = false; continue; }
    if (N.hit > 0) N.hit -= dt; carBox(c, BA); let touched = false;
    for (const F of W.feet) {
      if (F.h > c.y + 40) continue; BC.x = F.x; BC.z = F.z; BC.c = Math.cos(W.a); BC.s = Math.sin(W.a); BC.hl = sh.hl; BC.hw = sh.hw; if (!boxHit(BA, BC)) continue;
      const nx = -OV.nx, nz = -OV.nz, dd = OV.d, d = Math.min(dd, c.air ? 8 : 12), px = OV.px, pz = OV.pz; c.x += nx * d; c.z += nz * d; BA.x = c.x; BA.z = c.z; touched = true;
      if (c.wallCd > 0 || trackHit(tr, c.x, c.z, c.prog, c.gy).m > -52) { const g = (c.x - W.x) * tr.tx[c.prog] + (c.z - W.z) * tr.tz[c.prog] < 0 ? -1 : 1, q = 420 * dt * g; c.x += tr.tx[c.prog] * q; c.z += tr.tz[c.prog] * q; BA.x = c.x; BA.z = c.z;
        if (dd > 7 && !(N.kick > lifeT - 1 && N.kick <= lifeT)) { N.kick = lifeT; const v0 = (c.vx * tr.tx[c.prog] + c.vz * tr.tz[c.prog]) * g; toss(c, tr.tx[c.prog] * g, tr.tz[c.prog] * g, clamp(330 - v0, 0, 330), 210); puff(c.x, c.y + 14, c.z, 0xffffff, 6, 140, 4, .3, 120, 400); } }   // coincée entre un pied et le bord : un petit coup de pied la fait sauter plus loin
      const v = bounceOff(c, nx, nz, px, pz);
      if (v > 120 && N.hit <= 0) { puff(px, 20, pz, 0xffffff, 5, 130, 3, .3, 110, 500); c.cleanT = 0; if (v > 230) { damageCar(c, 2 + v * .008); say(c, 'ouch'); } if (c.human) { sfx.ouch(w.who === 'dad'); shake = Math.max(shake, .14); } N.hit = 1.2; }
    }
    if (touched) N.hit = Math.max(N.hit, 1.2);
    // frôler un passant sans le toucher remplit la jauge ; passer entre ses jambes déclenche un turbo
    const A = W.feet[0], B = W.feet[1], ex = B.x - A.x, ez = B.z - A.z, el = Math.hypot(ex, ez), side = Math.sign((c.x - A.x) * ez - (c.z - A.z) * ex), al = ((c.x - A.x) * ex + (c.z - A.z) * ez) / (el || 1), close = Math.hypot(c.x - W.x, c.z - W.z) < 150;
    if (close && N.side && side !== N.side && al > 0 && al < el && el > 90) N.between = true; N.side = side;
    if (close && !N.on) { N.on = true; N.between = false; } else if (!close && N.on) {
      N.on = false; if (N.hit <= 0 && Math.hypot(c.vx, c.vz) > 260 && gstate === 'race') { stats.near++; if (N.between) { c.boost = Math.max(c.boost, .9); c.boostPow = Math.max(c.boostPow, 1.9); say(c, 'legs'); if (c.human) sfx.nitro(true); } else { c.gauge = Math.min(1, c.gauge + .12); say(c, 'near'); if (c.human) sfx.itemReady(); } }
    }
  }
  const f = tr.LY.fall;                          // la cascade : une douche qui recharge un peu la jauge
  if (f && c.y < 150 && Math.abs(c.x - f.x) < 30 && Math.abs(c.z - f.z) < f.w / 2 + 25 && !(c.showerT > lifeT - 3 && c.showerT <= lifeT)) {
    c.showerT = lifeT; c.gauge = Math.min(1, c.gauge + .12); say(c, 'shower'); for (let k = 0; k < 14; k++) puff(c.x + rnd(40), c.y + 40, c.z + rnd(40), 0xe9f6ff, 1, 150, 6, .5, 160, 700, .75); if (c.human) sfx.splash();
  }
  const s = tr.swing;
  if (s && c.gy < 40 && Math.abs(c.x - s.x) < s.w / 2 + 60 && Math.abs(c.z - s.z) < 420) {
    if (c.swT > 0) c.swT -= dt; const q = swingAt(s, lifeT), dz = c.z - (s.z + q.z);
    if (!(c.swT > 0) && Math.abs(dz) < 60 && q.y < c.y + 46 && c.inv <= 0) {
      c.swT = 1.4; const g = q.v < 0 ? -1 : 1, k = Math.min(1, Math.abs(q.v) / 620); c.vx *= .8; toss(c, 0, g, 150 + 330 * k, 170 + 190 * k); damageCar(c, 4 + 5 * k); puff(c.x, c.y + 24, c.z, 0xffffff, 7, 170, 4, .35, 130, 500); say(c, 'swing'); if (c.human) { sfx.crash(); shake = Math.max(shake, .25); }
    }
  }
}
/* L'ordinateur prévoit où seront les pieds d'un passant quand il y arrivera, et vise l'autre côté. Retourne le décalage à viser. */
function aiAvoidWalkers(c, want) {
  const tr = track, sp = Math.max(220, Math.hypot(c.vx, c.vz));
  for (const w of tr.walkers) {
    let i = -1; for (let d = 3; d < 60; d++) { const j = (c.prog + d) % tr.N; if (Math.abs(tr.sx[j] - w.x) < 6 && tr.sy[j] < 40) { i = j; if (tr.sz[j] < w.z0 || tr.sz[j] > w.z1) i = -1; break; } } if (i < 0) continue;
    const eta = Math.hypot(tr.sx[i] - c.x, tr.sz[i] - c.z) / sp, W = walkerAt(w, lifeT + eta), lat = (W.z - tr.sz[i]) * tr.tx[i]; if (Math.abs(lat - want) < 105) want = lat + (lat > 0 ? -112 : 112);
  }
  return want;
}

/* ---------- la main d'enfant ----------
   Une voiture coincée, tombée ou détruite est reprise par une main géante, qui la repose un peu plus haut sur la piste.
   carry = { t, T, wait (temps avant que la main apparaisse), p0, p1 : départ et arrivée, drop : la main descend du ciel avec une voiture réparée }. */
function respawnSpot(c) {
  const tr = track, N = tr.N; let j = c.prog, x = c.x, z = c.z, base = 0; while (tr.noSpawn && tr.noSpawn[(c.prog - base + N) % N] && base < 400) base++;
  // la première place libre : au milieu, sur les côtés, sinon un peu plus en arrière
  search: for (let back = base; back < base + 60; back += 15) for (const w of [0, 85, -85]) {
    const q = (c.prog - back + 2 * N) % N, by = besideLoop(q); if ((by && w) || (tr.noSpawn && tr.noSpawn[q])) continue; j = q; const sl = by || clamp(w, -tr.half[j] + 50, tr.half[j] - 50); x = tr.sx[j] - tr.tz[j] * sl; z = tr.sz[j] + tr.tx[j] * sl;
    if (!cars.some(o => o !== c && Math.abs(o.y - tr.sy[j]) < 90 && ((o.dead <= 0 && Math.hypot(o.x - x, o.z - z) < 122) || (o.carry && Math.hypot(o.carry.p1.x - x, o.carry.p1.z - z) < 122)))) break search;
  }
  return { j, x, z, y: groundY(tr, x, z, j), a: Math.atan2(tr.tz[j], tr.tx[j]) };
}
function pickUp(c, drop, wait) {
  if (c.carry) return; const p1 = respawnSpot(c); c.boost = 0; c.shield = 0; c.spinOut = 0; c.vx = c.vz = c.vy = 0; c.cut = null; c.loop = null; c.drift = 0;
  c.carry = { t: 0, T: drop ? 1.15 : 1.75, wait: wait || 0, drop: !!drop, p0: { x: c.x, y: c.y, z: c.z, a: c.a }, p1, tum: wrapPi(c.tumble) }; c.dead = c.carry.T + c.carry.wait;
}
/* Position de la voiture portée. u = avancement de 0 à 1. */
function stepCarry(c, dt) {
  const k = c.carry; if (k.wait > 0) { k.wait -= dt; return; } if (k.t === 0 && c.human) sfx.whoosh(); k.t += dt; c.gy0 = null; c.tumble = k.tum * Math.max(0, 1 - k.t * 2.5); c.tumbleRate = 0; c.air = false;
  const ez = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  if (k.drop) { const u = ez(k.t / 1); c.x = k.p1.x; c.z = k.p1.z; c.a = k.p1.a; c.y = k.p1.y + 620 * (1 - u) + 10; }
  else { const u = ez((k.t - .38) / 1.05), up = Math.sin(Math.PI * clamp((k.t - .34) / 1.2, 0, 1)); c.x = k.p0.x + (k.p1.x - k.p0.x) * u; c.z = k.p0.z + (k.p1.z - k.p0.z) * u; c.a = k.p0.a + wrapPi(k.p1.a - k.p0.a) * u; c.y = k.p0.y + (k.p1.y + 8 - k.p0.y) * u + 210 * up; }
  if (c.dead <= dt && cars.some(o => o !== c && o.dead <= 0 && Math.abs(o.y - k.p1.y) < 60 && Math.hypot(o.x - k.p1.x, o.z - k.p1.z) < 105) && k.t < k.T + 1.4) c.dead = dt * 1.5;   // une voiture passe juste dessous : la main attend
}
