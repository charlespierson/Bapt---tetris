'use strict';
/* Ce qui bouge tout seul sur les circuits : tourniquet, planche à bascule, cascade, et la main d'enfant qui repose les voitures.
   Tout est calculé à partir de l'heure de la course (lifeT) : en ligne, chaque appareil voit la même chose au même moment. */
let lifeT = 0;

function resetLife() { lifeT = 0; resetDog(); for (const w of track.saws) w.tilt = 1; }
/* Avance du monde : appelée une fois par pas de simulation. */
function stepLife(dt) {
  const tr = track; if (gstate === 'race') lifeT = raceTime; else if (gstate === 'countdown') lifeT = -countT; else lifeT += dt;
  if (!tr.relief) return;
  // planche à bascule : elle penche du côté le plus chargé ; une voiture qui arrive compte déjà, pour trouver l'entrée au sol
  for (const w of tr.saws) {
    let m = -30; for (const c of cars) { if (c.dead > 0 || Math.abs(c.x - w.x) + Math.abs(c.z - w.z) > 800 || c.y > 170) continue; const a = (c.x - w.x) * w.ca + (c.z - w.z) * w.sa, l = -(c.x - w.x) * w.sa + (c.z - w.z) * w.ca; if (Math.abs(l) > w.w + 20 || a < -w.hl - 190 || a > w.hl - 8) continue; m += a < -w.hl ? -w.hl * 1.4 : a; }
    const to = m > 0 ? -1 : 1, st = dt / .16; w.tilt += clamp(to - w.tilt, -st, st);
  }
}
/* Tout ce qui agit sur une voiture simulée ici : le plateau qui tourne et la cascade. */
function lifeCar(c, dt) {
  const tr = track; if (!tr.relief) return; if (c.bitT > 0) bittenCar(c, dt); const low = c.y - c.gy < 30;
  const D = tr.disc;
  if (D && c.y < 70) {
    const dx = c.x - D.x, dz = c.z - D.z, r = Math.hypot(dx, dz);
    if (r < D.R && !c.air) { c.x -= dz * D.w * dt; c.z += dx * D.w * dt; c.a += D.w * dt; }
    if (r < 130 && carDist(c, D.x, D.z) < D.hub) { const o = D.hub - OV.d, nx = -OV.nx, nz = -OV.nz, px = OV.px, pz = OV.pz; c.x += nx * o; c.z += nz * o; const v = wallBounce(c, nx, nz, px, pz); if (v > 170 && c.wallCd <= 0) { c.wallCd = .2; c.cleanT = 0; if (c.human) sfx.bump(); if (v > 230) damageCar(c, 1.5 + (v - 230) * .03, px, pz); } }
  }
  const f = tr.LY.fall;                          // la cascade : une douche qui recharge un peu la jauge
  const fa = f ? (f.a || 0) * Math.PI / 180 : 0, fu = f ? Math.cos(fa) * (c.x - f.x) + Math.sin(fa) * (c.z - f.z) : 0, fw = f ? -Math.sin(fa) * (c.x - f.x) + Math.cos(fa) * (c.z - f.z) : 0;
  if (f && c.y < 150 && Math.abs(fu) < 30 && Math.abs(fw) < f.w / 2 + 25 && !(c.showerT > lifeT - 3 && c.showerT <= lifeT)) {
    c.showerT = lifeT; c.mud = 0; c.drops = Math.max(c.drops || 0, 1.6); c.gauge = Math.min(1, c.gauge + .12); say(c, 'shower'); for (let k = 0; k < 14; k++) puff(c.x + rnd(40), c.y + 40, c.z + rnd(40), 0xe9f6ff, 1, 150, 6, .5, 160, 700, .75); if (c.human) sfx.splash();
  }
}

/* ---------- la main d'enfant ----------
   Une voiture coincée, tombée ou détruite est reprise par une main géante, qui la repose un peu plus haut sur la piste.
   carry = { t, T, wait (temps avant que la main apparaisse), p0, p1 : départ et arrivée, drop : la main descend du ciel avec une voiture réparée }. */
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
    const q = (c.prog - back + 2 * N) % N, by = besideLoop(q); if ((by && w) || (tr.noSpawn && tr.noSpawn[q])) continue; const sl = by || clamp(w, -tr.half[q] + 50, tr.half[q] - 50), X = tr.sx[q] - tr.tz[q] * sl, Z = tr.sz[q] + tr.tx[q] * sl; if ((tr.T || tr.sy[q] < 60) && rampNear(tr, X, Z)) continue; j = q; x = X; z = Z;
    if (!cars.some(o => o !== c && Math.abs(o.y - tr.sy[j]) < 90 && ((o.dead <= 0 && Math.hypot(o.x - x, o.z - z) < 122) || (o.carry && Math.hypot(o.carry.p1.x - x, o.carry.p1.z - z) < 122)))) break search;
  }
  return { j, x, z, y: groundY(tr, x, z, j), a: Math.atan2(tr.tz[j], tr.tx[j]) };
}
/* La main peut-elle prendre la voiture là où elle est et la porter jusqu'à p1 sans rien traverser ? Sinon la voiture disparaît dans un nuage, et la main la rapporte du ciel. */
function openSky(c, p1) {
  const tr = track; if (!tr.relief) { for (let k = 0; k <= 8; k++) if (underArch(tr, c.x + (p1.x - c.x) * k / 8, c.z + (p1.z - c.z) * k / 8)) return false; return true; } const i = nearestOn(tr, c.x, c.z, c.y).i; if (NEAR.d > tr.half[i] - 62) return false;      // tout au bord : la main serait dans les plantes
  for (let k = 0; k <= 8; k++) { const f = k / 8; if (overhead(tr, c.x + (p1.x - c.x) * f, c.z + (p1.z - c.z) * f, c.y + (p1.y - c.y) * f)) return false; } return true;
}
function pickUp(c, drop, wait, far) {
  if (c.carry) return; const p1 = respawnSpot(c, far), sky = !drop && !openSky(c, p1); if (sky) { puff(c.x, c.y + 20, c.z, 0xffffff, 12, 130, 11, .6, 90, -40); drop = true; } c.boost = 0; c.shield = 0; c.spinOut = 0; c.vx = c.vz = c.vy = 0; c.cut = null; c.loop = c.tube = null; c.drift = 0; c.flipA = null; c.flip = 0;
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
