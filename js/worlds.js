'use strict';
/* Les surprises de chaque monde : la marée de la plage, les arroseurs du jardin, les rochers du canyon, les caddies du parking, et la chambre d'enfant de l'arène.
   Comme dans life.js, tout ce qui bouge tout seul est calculé à partir de l'heure de la course (lifeT) : en ligne, chaque appareil voit la même chose au même moment. */

/* ---------- où sont-ils à l'instant t ? ---------- */
const MV = { x: 0, z: 0, y: 0, a: 0, vx: 0, vz: 0, lat: 0, i: 0, roll: 0, on: true };
/* Un caddie va et vient le long de la piste en zigzaguant ; un rocher traverse la piste en rebondissant, puis se fait attendre. */
function moverAt(m, t) {
  const tr = track, N = tr.N, step = tr.L / N;
  if (m.kind === 'cart') {
    const D = m.n * step, T = 2 * D / m.v, w = TAU * (t / T + m.ph), s = D * (.5 - .5 * Math.cos(w)), v = D * .5 * Math.sin(w) * TAU / T, q = s / step, i = (m.i0 + Math.floor(q)) % N, j = (i + 1) % N, f = q - Math.floor(q);
    const lat = 80 * Math.sin(s / 250 + m.k * 2.1), sl = 80 / 250 * Math.cos(s / 250 + m.k * 2.1), tx = tr.tx[i] + (tr.tx[j] - tr.tx[i]) * f, tz = tr.tz[i] + (tr.tz[j] - tr.tz[i]) * f;
    MV.x = tr.sx[i] + (tr.sx[j] - tr.sx[i]) * f - tz * lat; MV.z = tr.sz[i] + (tr.sz[j] - tr.sz[i]) * f + tx * lat; MV.y = 0; MV.a = Math.atan2(tz + tx * sl, tx - tz * sl); MV.vx = (tx - tz * sl) * v; MV.vz = (tz + tx * sl) * v; MV.lat = lat; MV.i = i; MV.roll = s / 7; MV.on = !(m.hit && t >= m.hit.t && t - m.hit.t < 4);
    return MV;
  }
  const W = tr.half[m.i] + 130, go = 3.1, u = ((t / m.T + m.ph) % 1 + 1) % 1 * m.T, on = u < go, d = m.back ? -1 : 1, lat = d * (-W + 2 * W * Math.min(1, u / go)), along = m.off * lat / W, v = on ? d * 2 * W / go : 0;
  MV.x = m.x - m.sa * lat + m.ca * along; MV.z = m.z + m.ca * lat + m.sa * along; MV.y = m.r * .92 + 62 * Math.abs(Math.cos(Math.PI * lat / (tr.half[m.i] + 8))); MV.a = m.a + Math.PI / 2; MV.vx = -m.sa * v; MV.vz = m.ca * v; MV.lat = lat; MV.i = m.i; MV.roll = lat / m.r; MV.on = on; return MV;
}
/* L'arroseur balaie la piste d'un côté à l'autre. */
function jetAng(j, t) { return j.a0 + (j.a1 - j.a0) * (.5 - .5 * Math.cos(t / j.T * TAU + j.k)); }
/* Le bord de l'eau : la marée monte et redescend, avec le va-et-vient des vagues. */
function tideEdge(t) { const T = track.tide; return T.low + (T.high - T.low) * (.5 - .5 * Math.cos(t / T.T * TAU)) + 15 * Math.sin(t * 1.25); }
function swash(x, t) { return 13 * Math.sin(x / 210 + t * 1.1) + 8 * Math.sin(x / 87 - t * 1.7); }
function waterDepth(x, z, t) { return clamp((z - tideEdge(t) - swash(x, t)) / 230, 0, 1); }

/* ---------- ce qu'ils font aux voitures ---------- */
function resetSurprises() { for (const m of track.movers) m.hit = null; }
function kickCart(m, vx, vz) {
  const W = moverAt(m, lifeT); m.hit = { t: lifeT, x: W.x, z: W.z, a: W.a, vx, vz, vy: 210 + Math.min(260, Math.hypot(vx, vz) * .45), rx: rnd(12), rz: rnd(16), ry: rnd(9) };
  puff(W.x, 30, W.z, 0xffffff, 8, 170, 4, .4, 140, 500); puff(W.x, 30, W.z, 0xffd24a, 7, 190, 3, .35, 140, 700); if (inSight(W.x, W.z)) sfx.cart();
}
/* Effets sur une voiture simulée ici. */
function surpriseCar(c, dt) {
  const tr = track; if (c.wet > 0) c.wet -= dt; if (c.drops > 0) c.drops -= dt;
  for (let k = 0; k < tr.movers.length; k++) {
    const m = tr.movers[k], W = moverAt(m, lifeT), near = c.mnear || (c.mnear = []), N = near[k] || (near[k] = { on: false, hit: 0 }); if (N.hit > 0) N.hit -= dt;
    if (!W.on || c.y > W.y + m.r + 20) { N.on = false; continue; } const dx = c.x - W.x, dz = c.z - W.z, dist = Math.hypot(dx, dz); if (dist > 420) { N.on = false; continue; }
    if (m.kind === 'cart') {
      carBox(c, BA); BC.x = W.x; BC.z = W.z; BC.c = Math.cos(W.a); BC.s = Math.sin(W.a); BC.hl = 36; BC.hw = 23;
      if (c.y < 60 && boxHit(BA, BC)) {
        const rel = (c.vx - W.vx) * OV.nx + (c.vz - W.vz) * OV.nz, px = OV.px, pz = OV.pz, vx = c.vx * .95 + OV.nx * 130, vz = c.vz * .95 + OV.nz * 130; N.hit = 1.5; kickCart(m, vx, vz); netEv('k', k, vx, vz);
        c.vx -= OV.nx * rel * .3; c.vz -= OV.nz * rel * .3; c.cleanT = 0; if (rel > 150) damageCar(c, 3 + rel * .012, px, pz); say(c, 'cart'); if (c.human) { sfx.crash(); shake = Math.max(shake, .16); } continue;
      }
    } else if (W.y - m.r < c.y + 34 && carDist(c, W.x, W.z) < m.r * .82) {
      const nx = -OV.nx, nz = -OV.nz, o = Math.min(m.r * .82 - OV.d, 14), px = OV.px, pz = OV.pz; c.x += nx * o; c.z += nz * o;
      if (N.hit <= 0) { N.hit = 1.2; const rel = Math.hypot(c.vx - W.vx, c.vz - W.vz); bounceOff(c, nx, nz, px, pz); const v = Math.hypot(W.vx, W.vz) || 1; toss(c, W.vx / v, W.vz / v, 200, 230); damageCar(c, 6 + rel * .012, px, pz); c.cleanT = 0; say(c, 'rock'); if (c.human) { sfx.crash(); shake = Math.max(shake, .3); } }
    }
    const close = dist < 175; if (close && !N.on) N.on = true; else if (!close && N.on) { N.on = false; if (N.hit <= 0 && Math.hypot(c.vx, c.vz) > 260 && gstate === 'race') { stats.near++; figure(c, 'near'); } }
  }
  for (const j of tr.jets) {
    const dx = c.x - j.x, dz = c.z - j.z; if (c.y > 70 || Math.abs(dx) > j.len + 60 || Math.abs(dz) > j.len + 60) continue;
    const a = jetAng(j, lifeT), ca = Math.cos(a), sa = Math.sin(a), u = dx * ca + dz * sa, w = Math.abs(-dx * sa + dz * ca); if (u < 60 || u > j.len + 40 || w > 40 + u * .05) continue;
    if (!(c.wet > .2)) { if (c.human) sfx.splash(); if (!(simTime - (c.jetT === undefined ? -9 : c.jetT) < 5)) { say(c, 'spray'); c.gauge = Math.min(1, c.gauge + .08); } c.jetT = simTime; }
    c.wet = 1.1; c.drops = Math.max(c.drops || 0, 1.6); c.mud = Math.max(0, c.mud - dt * 2); washPoops(c); if (!c.air) { c.vx += ca * 330 * dt; c.vz += sa * 330 * dt; } if (Math.random() < dt * 50) puff(c.x + rnd(60), c.y + 34, c.z + rnd(60), 0xe9f6ff, 1, 90, 6, .45, 130, 600, .7);
  }
}
/* Freinage et adhérence dans la mer. Retourne la profondeur (0 : au sec). */
function tideCar(c, dt, sp) {
  if (!track.tide || c.air) return 0; const d = waterDepth(c.x, c.z, lifeT); if (d <= 0) return 0;
  if (sp > 90) { c.mud = Math.max(0, c.mud - dt * .9); washPoops(c); splash(c, null, dt * (.5 + 1.6 * d), sp); if (d > .12 && sp > 260) c.drops = Math.max(c.drops || 0, 1.1); }
  if (d > .3 && !(simTime - (c.seaT === undefined ? -99 : c.seaT) < 12)) { c.seaT = simTime; say(c, 'tide'); } return d;
}
/* L'ordinateur contourne ce qui arrive : il prévoit où ce sera quand il y passera. */
function aiSurprise(c, want) {
  const tr = track, N = tr.N, step = tr.L / N, sp = Math.max(240, Math.hypot(c.vx, c.vz));
  for (const m of tr.movers) {
    let W = moverAt(m, lifeT); if (m.kind === 'cart') { let d = (W.i - c.prog + N) % N; if (d > 85 || d < 2 || !W.on) continue; const va = W.vx * tr.tx[W.i] + W.vz * tr.tz[W.i], eta = d * step / Math.max(120, sp - va); if (eta > 1.6) continue; W = moverAt(m, lifeT + eta); }
    else { const d = (m.i - c.prog + N) % N; if (d > 75 || d < 1) continue; W = moverAt(m, lifeT + d * step / sp); if (!W.on || W.y - m.r > 45 || Math.abs(W.lat) > tr.half[m.i]) continue; }
    if (Math.abs(W.lat - want) < 104) want = W.lat + (W.lat > (m.kind === 'rock' ? want : 0) ? -118 : 118);
  }
  if (tr.tide) { const i = (c.prog + 18) % N, e = tideEdge(lifeT + .4) - 55, z = tr.sz[i] + tr.tx[i] * want; if (z > e && Math.abs(tr.tx[i]) > .5) want = Math.max(-tr.rd[i], Math.min(tr.rd[i], (e - tr.sz[i]) / tr.tx[i])); }
  return want;
}

/* ---------- ce qu'on voit ---------- */
const SP = { g: null, sea: null, foam: null, carts: [], rocks: [], jets: [] };
function quads(list) { const pos = [], uv = [], idx = []; for (const q of list) { const b = pos.length / 3; for (const p of q.p) pos.push(...p); uv.push(0, 0, q.u, 0, q.u, q.v, 0, q.v); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/* Un caddie : une corbeille de fil d'acier, un châssis, quatre roulettes, une poignée rouge. */
function cartModel() {
  const wire = matCache.cartWire || (matCache.cartWire = (() => { const t = canvasTex(64, 64, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#e8ebf0'; for (let i = 0; i < 4; i++) { c.fillRect(i * 16, 0, 5, H); c.fillRect(0, i * 16, W, 4); } c.fillStyle = 'rgba(70,76,88,.9)'; for (let i = 0; i < 4; i++) { c.fillRect(i * 16 + 4, 0, 2, H); c.fillRect(0, i * 16 + 3, W, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshLambertMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide }); })());
  const A = [[-34, 34, -22], [34, 38, -17], [34, 38, 17], [-34, 34, 22]], B = [[-40, 70, -25], [42, 64, -20], [42, 64, 20], [-40, 70, 25]], s = [];      // fond et bord de la corbeille
  s.push({ p: [A[0], A[1], A[2], A[3]], u: 4, v: 2 }); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; s.push({ p: [A[k], A[n], B[n], B[k]], u: k % 2 ? 2 : 4, v: 2 }); }
  const g = new THREE.Group(), basket = new THREE.Mesh(quads(s), wire), st = lam(0xaeb4bf), P = new THREE.Group(), rod = (a, b, r, m) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = cylMesh(r, r, 1, 6, m || st, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.scale.y = d.length(); q.quaternion.setFromUnitVectors(_up, d.normalize()); P.add(q); };
  for (let k = 0; k < 4; k++) rod(B[k], B[(k + 1) % 4], 1.7); for (const z of [-1, 1]) { rod([-36, 12, 20 * z], [32, 12, 15 * z], 1.8); rod([-36, 12, 20 * z], [-38, 70, 24 * z], 1.8); rod([-20, 12, 19 * z], [20, 36, 17 * z], 1.6); rod([-38, 70, 24 * z], [-52, 78, 24 * z], 1.8); rod([32, 12, 15 * z], [30, 36, 16 * z], 1.6); }
  rod([-52, 78, -26], [-52, 78, 26], 3, lam(0xe0262b)); rod([-36, 12, -20], [-36, 12, 20], 1.6); rod([32, 12, -15], [32, 12, 15], 1.6);
  for (const [x, z] of [[-34, -20], [-34, 20], [31, -15], [31, 15]]) { const w = cylMesh(5.5, 5.5, 4, 12, lam(0x23262e), x, 5.5, z); w.rotation.x = Math.PI / 2; P.add(w); }
  const M = merged(P); M.userData.own = true; basket.userData.own = true; basket.castShadow = true; g.add(M, basket); return g;
}
/* Un rocher : une boule cabossée, couverte de l'argile fendue du décor. */
function rockModel(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 9), P = g.attributes.position, R = seeded(seed), W = [], sum = new Map(), key = i => Math.round(P.getX(i) * 20) + ',' + Math.round(P.getY(i) * 20) + ',' + Math.round(P.getZ(i) * 20), K = []; for (let k = 0; k < 9; k++) W.push([R() * 6 - 3, R() * 6 - 3, R() * 6 - 3, R() * TAU, .35 + R() * .5]);
  for (let i = 0; i < P.count; i++) K.push(key(i)); const uv = [], nor = [], A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r; let k = 0; for (const w of W) k += Math.sin(x * w[0] + y * w[1] + z * w[2] + w[3]) * w[4]; const f = 1 + .075 * Math.round(k * 2.2) / 2.2 - .045 * Math.abs(Math.sin(x * 9 + y * 7) * Math.sin(z * 8 - y * 5)); P.setXYZ(i, x * r * f, y * r * f * .95, z * r * f); }
  for (let i = 0; i < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1).sub(A); D.fromBufferAttribute(P, i + 2).sub(A); B.cross(D); const ax = Math.abs(B.x), ay = Math.abs(B.y), az = Math.abs(B.z), m = ax > ay && ax > az ? 0 : ay > az ? 1 : 2; for (let k = i; k < i + 3; k++) { const x = P.getX(k) / 95, y = P.getY(k) / 95, z = P.getZ(k) / 95; uv.push(...(m === 0 ? [z, y] : m === 1 ? [x + .3, z] : [x + .6, y])); const s = sum.get(K[k]) || new THREE.Vector3(); s.add(B); sum.set(K[k], s); } }
  for (const k of K) { A.copy(sum.get(k)).normalize(); nor.push(A.x, A.y, A.z); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xe0a07c, map: matTex('rock.jpg', '#a07a58'), normalMap: matNor('rock.jpg', 3), roughness: .9 })); m.castShadow = true; m.receiveShadow = true; m.userData.own = true; return m;
}
function jetModel(j) {
  const g = new THREE.Group(), base = merged(grp(cylMesh(13, 17, 8, 12, lam(0x2b3040), 0, 4, 0), cylMesh(4, 4, 40, 10, lam(0xf6b40e), 0, 26, 0), cylMesh(8, 8, 12, 12, lam(0x2fb26a), 0, 50, 0))); base.userData.own = true; g.add(base);
  const head = new THREE.Group(), noz = cylMesh(4, 5, 30, 10, lam(0xe5383b), 14, 58, 0); noz.rotation.z = -1.05; head.add(noz); g.add(head);
  const tex = matCache.jetTex || (matCache.jetTex = (() => { const t = canvasTex(256, 64, (c, W, H) => { const R = seeded(17); c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(214,238,252,.38)'; c.fillRect(0, 0, W, H); for (let k = 0; k < 150; k++) { const x = R() * W, y = R() * H, l = 20 + R() * 90; c.fillStyle = R() < .7 ? 'rgba(255,255,255,.6)' : 'rgba(140,196,230,.45)'; c.fillRect(x, y, l, 1 + R() * 3); c.fillRect(x - W, y, l, 1 + R() * 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
  const S = 22, K = 10, pos = [], uv = [], idx = []; for (let k = 0; k <= S; k++) { const f = k / S, x = 26 + (j.len - 26) * f, y = 66 + 250 * f - 314 * f * f, r = 2.4 + 27 * f * f; for (let q = 0; q <= K; q++) { const a = q / K * TAU; pos.push(x + Math.sin(a) * r * .3, Math.max(1.5, y + Math.sin(a) * r * .8), Math.cos(a) * r); uv.push(f * 3.2, q / K); } if (k < S) for (let q = 0; q < K; q++) { const b = k * (K + 1) + q; idx.push(b, b + 1, b + K + 2, b, b + K + 2, b + K + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const water = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false })); water.userData.own = true; water.renderOrder = 5; head.add(water); g.position.set(j.x, 0, j.z); return { g, head, j, tex, t: 0 };
}
/* La mer : une nappe dont le bord avance et recule, plus foncée au large, et un ruban d'écume. */
const SEAX = [-26000, -9000, -3000, -900], SEAZ = [[0, .9, .2], [34, 1.6, .42], [90, 2.8, .6], [180, 5, .74], [300, 8, .85], [480, 11, .93], [900, 13, .97], [2400, 14, 1], [7000, 14, 1], [30000, 14, 1]];
for (let x = -300; x <= WW + 300; x += 100) SEAX.push(x); SEAX.push(WW + 900, WW + 3000, WW + 9000, WW + 26000);
function buildSea(tr) {
  const n = SEAX.length, m = SEAZ.length, pos = new Float32Array(n * m * 3), uv = new Float32Array(n * m * 2), col = new Float32Array(n * m * 4), nor = new Float32Array(n * m * 3), idx = [], c0 = new THREE.Color(0x86b0a0), c1 = new THREE.Color(0x2f7f8c), c2 = new THREE.Color(0x1b5674);
  for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) { const i = b * n + a, f = Math.min(1, SEAZ[b][0] / 900); _c.copy(c0).lerp(c1, Math.min(1, f * 2.6)).lerp(c2, Math.max(0, f * 1.4 - .4)); col.set([_c.r, _c.g, _c.b, SEAZ[b][2]], i * 4); nor[i * 3 + 1] = 1; if (a < n - 1 && b < m - 1) idx.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  const M = new THREE.Mesh(g, seaMat()); M.frustumCulled = false; M.userData.own = true; M.renderOrder = 3; M.receiveShadow = true;
  const k = FOAMZ.length, fp = new Float32Array(n * k * 3), fu = new Float32Array(n * k * 2), fc = new Float32Array(n * k * 4).fill(1), fi = []; for (let b = 0; b < k; b++) for (let a = 0; a < n; a++) { const i = b * n + a; fc[i * 4 + 3] = FOAMZ[b][2]; if (a < n - 1 && b < k - 1) fi.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(fp, 3)); f.setAttribute('uv', new THREE.BufferAttribute(fu, 2)); f.setAttribute('color', new THREE.BufferAttribute(fc, 4)); f.setIndex(fi);
  const F = new THREE.Mesh(f, foamMat()); F.frustumCulled = false; F.userData.own = true; F.renderOrder = 4;
  // sable mouillé que la mer vient de quitter
  const z0 = tr.tide.high - 90, wg = quads([{ p: [[-26000, .5, z0], [-26000, .5, 30000], [WW + 26000, .5, 30000], [WW + 26000, .5, z0]], u: 1, v: 1 }, { p: [[-26000, .5, z0 - 150], [-26000, .5, z0], [WW + 26000, .5, z0], [WW + 26000, .5, z0 - 150]], u: 1, v: 1 }]); wg.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, .3, 1, 1, 1, .3, 1, 1, 1, .3, 1, 1, 1, .3, 1, 1, 1, 0, 1, 1, 1, .3, 1, 1, 1, .3, 1, 1, 1, 0], 4));
  const wet = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0x5a3f22, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); wet.frustumCulled = false; wet.userData.own = true; wet.renderOrder = 1; SP.g.add(wet, M, F); SP.sea = M; SP.foam = F;
}
function syncSea() {
  const t = lifeT, e = tideEdge(t), n = SEAX.length, P = SP.sea.geometry.attributes.position, U = SP.sea.geometry.attributes.uv, Q = SP.foam.geometry.attributes.position, V = SP.foam.geometry.attributes.uv;
  for (let a = 0; a < n; a++) {
    const x = SEAX[a], w = Math.abs(x - WW / 2) < WW ? swash(x, t) : 0;
    for (let b = 0; b < SEAZ.length; b++) { const i = b * n + a, q = SEAZ[b], z = e + q[0] + w * Math.max(0, 1 - q[0] / 500), k = Math.min(1, q[0] / 220) * (q[0] < 3000 ? 1 : 0); P.setXYZ(i, x, q[1] + k * (1.7 * Math.sin(x / 75 + t * 2.1 + z / 60) + 1.2 * Math.sin(z / 48 - t * 1.6)), z); U.setXY(i, x / 420 + t * .012, z / 420 - t * .02); }
    for (let b = 0; b < FOAMZ.length; b++) { const i = b * n + a, q = FOAMZ[b], far = q[0] > 120, z = e + q[0] + w * (far ? .55 + .5 * Math.sin(x / 640 + t * .5) : 1) + (far ? 26 * Math.sin(x / 420 - t * .35) : 0); Q.setXYZ(i, x, q[1] + (far ? 1.6 : 0), z); V.setXY(i, x / 270 + (far ? .4 : 0), z / 270 - t * (far ? .05 : .015)); }
  }
  P.needsUpdate = U.needsUpdate = Q.needsUpdate = V.needsUpdate = true;
}
/* La chambre : un grand tapis ovale posé sur le parquet, bordé d'un galon. */
function buildArena(tr) {
  const Y = tr.LY, R = Y.rz, hx = Y.rx - Y.rz, shape = r => { const s = new THREE.Shape(); s.absarc(hx, 0, r, -Math.PI / 2, Math.PI / 2, false); s.absarc(-hx, 0, r, Math.PI / 2, Math.PI * 1.5, false); return s; };
  const lay = (r0, r1, y, mat, tile) => { const s = shape(r1); if (r0) s.holes.push(shape(r0)); const g = new THREE.ShapeGeometry(s, 40), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / tile, P.getY(i) / tile); g.rotateX(-Math.PI / 2); const m = own(new THREE.Mesh(g, mat), false); m.position.set(Y.cx, y, Y.cz); worldGroup.add(m); return m; }, off = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k });
  const rug = lay(0, R + 22, .7, new THREE.MeshPhongMaterial(Object.assign({ color: 0xffffff, specular: 0x060606, shininess: 4 }, off(2))), 560); lay(R - 44, R - 26, 1, new THREE.MeshLambertMaterial(Object.assign({ color: 0xf6b40e }, off(3))), 100); lay(R + 12, R + 40, .8, new THREE.MeshLambertMaterial(Object.assign({ color: 0xe5383b }, off(3))), 100); return rug;
}
function arenaTextures(tr) {
  const im = IMG.road[tr.index], m = roadMesh.material; m.color.set(im ? 0xffffff : tr.def.theme.road); if (im && !m.map) { const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; m.map = t; m.needsUpdate = true; } relief(m, 'road' + tr.index, im, 3, .9);
}
/* Les jouets géants autour du tapis. */
function arenaSpots(tr, R, put, art) {
  const Y = tr.LY, spots = []; for (let k = 0; k < 900 && spots.length < 30; k++) {
    const near = spots.length < 15, a = R() * TAU, r = near ? 270 + R() * 260 : 700 + R() * 1500, x = Y.cx + Math.cos(a) * (Y.rx + r), z = Y.cz + Math.sin(a) * (Y.rz + r), ki = Math.floor(R() * art.length), sc = near ? .8 + R() * .3 : 1.1 + R() * .7, w = art[ki].h * sc * art[ki].ar; if (spots.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .5 + 90)) continue; spots.push([x, z, w]); put(x, z, ki, sc);
  }
}
function buildSurprises(tr) {
  SP.g = new THREE.Group(); worldGroup.add(SP.g); SP.sea = SP.foam = null; SP.carts = []; SP.rocks = []; SP.jets = [];
  if (tr.tide) buildSea(tr);
  for (const m of tr.movers) { const o = m.kind === 'cart' ? cartModel() : rockModel(m.r, 60 + m.k); SP.g.add(o); (m.kind === 'cart' ? SP.carts : SP.rocks).push({ m, o }); }
  for (const j of tr.jets) { const J = jetModel(j); SP.g.add(J.g); SP.jets.push(J); }
}
function syncSurprises(tr, dt) {
  if (!SP.g || SP.g.parent !== worldGroup) return; if (SP.sea) syncSea();
  for (const { m, o } of SP.carts) {
    const h = m.hit, q = h ? lifeT - h.t : -1;
    if (h && q >= 0 && q < 4) {                    // le caddie percuté s'envole, retombe, puis on le remet sur sa route
      const f = 1 - Math.exp(-1.5 * q), y = h.vy * q - GRAV / 2 * q * q, lie = Math.min(1, q / .5); o.visible = q < 3.8 || Math.floor(q * 20) % 2 === 0; o.position.set(h.x + h.vx * f / 1.5, Math.max(18 * lie, y), h.z + h.vz * f / 1.5); const s = Math.min(q, .9); o.rotation.set(Math.PI / 2 * lie + h.rx * Math.max(0, .5 - q), -h.a + h.ry * s, h.rz * Math.max(0, .5 - q), 'YXZ');
    } else { const W = moverAt(m, lifeT); o.visible = true; o.position.set(W.x, 0, W.z); o.rotation.set(0, -W.a, 0, 'YXZ'); }
  }
  for (const { m, o } of SP.rocks) {
    const W = moverAt(m, lifeT); if (IMG.ground[2] && !o.material.map) { const t = new THREE.Texture(IMG.ground[2]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, .8); t.needsUpdate = true; o.material.map = t; o.material.needsUpdate = true; }
    if (W.on && !o.visible && inSight(m.x, m.z)) sfx.rumble(); o.visible = W.on; if (!W.on) continue; o.position.set(W.x, W.y, W.z); _q.setFromAxisAngle(_p.set(m.ca, 0, m.sa), W.roll); o.quaternion.copy(_q);
    const low = W.y - m.r < 10; if (low && !m.down && inSight(W.x, W.z)) { puff(W.x, 6, W.z, 0xd98a5a, 9, 170, 12, .7, 50, 40, .6); sfx.thud(); } m.down = low; if (low && Math.random() < dt * 30) puff(W.x, 6, W.z, 0xd98a5a, 1, 60, 10, .6, 40, 20, .5);
  }
  for (const J of SP.jets) {
    const a = jetAng(J.j, lifeT); J.head.rotation.y = -a; J.tex.offset.x = -(simTime * 1.7 % 1); if ((J.t -= dt) > 0 || !inSight(J.j.x, J.j.z)) continue; J.t = .035;
    const u = J.j.len * (.9 + Math.random() * .12); puff(J.j.x + Math.cos(a) * u + rnd(40), 5, J.j.z + Math.sin(a) * u + rnd(40), 0xeaf6ff, 1, 70, 10, .5, 70, 200, .5);
  }
}
/* Gouttes d'eau sur l'écran, après une vague ou un jet d'eau. */
let dropArt = null;
function drawDrops(c, V, car) {
  if (!(car.drops > 0)) return; if (!dropArt) { dropArt = document.createElement('canvas'); dropArt.width = dropArt.height = 96; const x = dropArt.getContext('2d'); let g = x.createRadialGradient(48, 54, 6, 48, 48, 40); g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(.72, 'rgba(225,243,255,.2)'); g.addColorStop(.93, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(48, 48, 41, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(35, 32, 9, 5, -.7, 0, TAU); x.fill(); }
  const k = clamp(car.drops, 0, 1), R = seeded(car.id * 7 + 5), S = Math.min(V.w, V.h) * .1; c.save(); c.globalAlpha = k * .9;
  for (let i = 0; i < 26; i++) { const x = R() * V.w, y0 = R() * V.h, s = S * (.25 + R() * R() * .9), y = y0 + (1.6 - car.drops) * s * (.4 + R() * 1.6); if (Math.abs(x - V.w / 2) < V.w * .13 && Math.abs(y - V.h * .6) < V.h * .16) continue; c.drawImage(dropArt, x - s / 2, y - s * .6, s, s * 1.2); }
  c.restore();
}
