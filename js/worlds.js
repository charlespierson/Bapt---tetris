'use strict';
/* Les surprises de chaque monde : la marée de la plage et les arroseurs du jardin. (L'arène est dans arenes.js.)
   Comme dans life.js, tout ce qui bouge tout seul est calculé à partir de l'heure de la course (lifeT) : en ligne, chaque appareil voit la même chose au même moment. */

/* L'arroseur balaie la piste d'un côté à l'autre. */
function jetAng(j, t) { return j.a0 + (j.a1 - j.a0) * (.5 - .5 * Math.cos(t / j.T * TAU + j.k)); }
/* Le bord de l'eau : la marée monte et redescend, avec le va-et-vient des vagues. */
function tideEdge(t) { const T = track.tide; return T.low + (T.high - T.low) * (.5 - .5 * Math.cos(t / T.T * TAU)) + 15 * Math.sin(t * 1.25); }
function swash(x, t) { return 13 * Math.sin(x / 210 + t * 1.1) + 8 * Math.sin(x / 87 - t * 1.7); }
function waterDepth(x, z, t) { return clamp((z - tideEdge(t) - swash(x, t)) / 230, 0, 1); }

/* ---------- ce qu'ils font aux voitures ---------- */
/* Effets sur une voiture simulée ici. */
function surpriseCar(c, dt) {
  const tr = track; if (c.wet > 0) c.wet -= dt; if (c.drops > 0) c.drops -= dt;
  for (const j of tr.jets) {
    const dx = c.x - j.x, dz = c.z - j.z; if (c.y > 70 || Math.abs(dx) > j.len + 60 || Math.abs(dz) > j.len + 60) continue;
    const a = jetAng(j, lifeT), ca = Math.cos(a), sa = Math.sin(a), u = dx * ca + dz * sa, w = Math.abs(-dx * sa + dz * ca); if (u < 60 || u > j.len + 40 || w > 40 + u * .05) continue;
    if (!(c.wet > .2)) { if (c.human) sfx.splash(); if (!(simTime - (c.jetT === undefined ? -9 : c.jetT) < 5)) { say(c, 'spray'); c.gauge = Math.min(1, c.gauge + .08); } c.jetT = simTime; }
    c.wet = 1.1; c.drops = Math.max(c.drops || 0, 1.6); c.mud = Math.max(0, c.mud - dt * 2); if (!c.air) { c.vx += ca * 330 * dt; c.vz += sa * 330 * dt; } if (Math.random() < dt * 50) puff(c.x + rnd(60), c.y + 34, c.z + rnd(60), 0xe9f6ff, 1, 90, 6, .45, 130, 600, .7);
  }
}
/* Freinage et adhérence dans la mer. Retourne la profondeur (0 : au sec). */
function tideCar(c, dt, sp) {
  if (!track.tide || c.air) return 0; const d = waterDepth(c.x, c.z, lifeT); if (d <= 0) return 0;
  if (sp > 90) { c.mud = Math.max(0, c.mud - dt * .9); if (d > .12 && sp > 260) c.drops = Math.max(c.drops || 0, 1.1); }
  if (d > .3 && !(simTime - (c.seaT === undefined ? -99 : c.seaT) < 12)) { c.seaT = simTime; say(c, 'tide'); } return d;
}
/* L'ordinateur reste au sec quand la marée monte. */
function aiTide(c, want) {
  const tr = track, i = (c.prog + 18) % tr.N, e = tideEdge(lifeT + .4) - 55, z = tr.sz[i] + tr.tx[i] * want; return z > e && Math.abs(tr.tx[i]) > .5 ? Math.max(-tr.rd[i], Math.min(tr.rd[i], (e - tr.sz[i]) / tr.tx[i])) : want;
}

/* ---------- ce qu'on voit ---------- */
const SP = { g: null, sea: null, foam: null, jets: [] };
function quads(list) { const pos = [], uv = [], idx = []; for (const q of list) { const b = pos.length / 3; for (const p of q.p) pos.push(...p); uv.push(0, 0, q.u, 0, q.u, q.v, 0, q.v); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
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
function buildSurprises(tr) {
  SP.g = new THREE.Group(); worldGroup.add(SP.g); SP.sea = SP.foam = null; SP.jets = [];
  if (tr.tide) buildSea(tr);
  for (const j of tr.jets) { const J = jetModel(j); SP.g.add(J.g); SP.jets.push(J); }
}
function syncSurprises(tr, dt) {
  if (!SP.g || SP.g.parent !== worldGroup) return; if (SP.sea) syncSea();
  for (const J of SP.jets) {
    const a = jetAng(J.j, lifeT); J.head.rotation.y = -a; J.tex.offset.x = -(simTime * 1.7 % 1); if ((J.t -= dt) > 0 || !inSight(J.j.x, J.j.z)) continue; J.t = .035;
    const u = J.j.len * (.9 + Math.random() * .12); puff(J.j.x + Math.cos(a) * u + rnd(40), 5, J.j.z + Math.sin(a) * u + rnd(40), 0xeaf6ff, 1, 70, 10, .5, 70, 200, .5);
  }
}
/* Gouttes d'eau sur l'écran, après une vague ou un jet d'eau. */
let dropArt = null;
function drawDrops(c, V, car) {
  if (!(car.drops > 0) || (PHOTO.q && PHOTO.ok && renderer.capabilities.isWebGL2)) return; if (!dropArt) { dropArt = document.createElement('canvas'); dropArt.width = dropArt.height = 96; const x = dropArt.getContext('2d'); let g = x.createRadialGradient(48, 54, 6, 48, 48, 40); g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(.72, 'rgba(225,243,255,.2)'); g.addColorStop(.93, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(48, 48, 41, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(35, 32, 9, 5, -.7, 0, TAU); x.fill(); }
  const k = clamp(car.drops, 0, 1), R = seeded(car.id * 7 + 5), S = Math.min(V.w, V.h) * .1; c.save(); c.globalAlpha = k * .9;
  for (let i = 0; i < 26; i++) { const x = R() * V.w, y0 = R() * V.h, s = S * (.25 + R() * R() * .9), y = y0 + (1.6 - car.drops) * s * (.4 + R() * 1.6); if (Math.abs(x - V.w / 2) < V.w * .13 && Math.abs(y - V.h * .6) < V.h * .16) continue; c.drawImage(dropArt, x - s / 2, y - s * .6, s, s * 1.2); }
  c.restore();
}
