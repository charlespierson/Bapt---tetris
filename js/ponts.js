'use strict';
/* Le relief des circuits (sauf l'aire de jeux, qui a son propre décor dans park.js) : la route qui monte et descend, les remblais et les falaises, et le pont de chaque monde :
   promenade en planches et cordages à la plage, pont de bois au jardin, pont suspendu au canyon, rampe et étage en béton au parking. Les hauteurs utiles au jeu viennent de tracks.js. */
const LAND = { mat: null };
const SPAN = { sand: 'quay', garden: 'wood', dirt: 'hang', parking: 'beton', casse: 'tole' };
/* Matière des remblais : le même sol que le reste du terrain, mais plein (il cache ce qui est derrière). Les images sont posées par refreshTextures. */
function landMat() { return LAND.mat || (LAND.mat = hillSoil(groundSoil(new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x0c0c0c, shininess: 8 })))); }
function landTextures() {
  const L = landMat(), g = groundMat; L.map = g.map; L.normalMap = g.normalMap; L.normalScale.copy(g.normalScale); L.color.copy(g.color); L.userData.rn = g.userData.rn; for (const k in L.userData.u) L.userData.u[k].value = g.userData.u[k].value; L.needsUpdate = true;
}
/* Suites de points de piste qui passent le test, coupées net au bord d'un saut. */
function spans(tr, test) {
  const out = []; for (const [i0, n] of runsOf(tr, test)) { let s = 0; for (let k = 0; k < n; k++) if (tr.lip[(i0 + k) % tr.N]) { out.push([(i0 + s) % tr.N, k - s]); s = k + 1; } out.push([(i0 + s) % tr.N, n - s]); } return out.filter(q => q[1] > 1);
}
/* Largeur du talus au point i : 0 sur le plat et sur les ponts. */
function talusAt(tr, i) { if (tr.T) return 0; if (tr.sy[i] < -.5) return 34; if (tr.pipe[i] > .5 || tr.pipe[(i + 12) % tr.N] >= 1 || tr.pipe[(i - 12 + tr.N) % tr.N] >= 1) return PIPE.R + 215 - tr.half[i]; return tr.relief && (tr.surf[i] === SURF.dirt || tr.surf[i] === SURF.sand) ? tr.sy[i] / tr.talus : 0; }

function buildLand(tr) {
  const kind = tr.def.key === 'garden' ? 'pale' : 'dirt', vLen = tr.L / (2 * Math.round(tr.L / 560)), N = tr.N, dirt = i => tr.surf[i] === SURF.dirt;
  roadMesh = null; LAND.roads = [];
  for (const tar of [0, 1]) { const mine = i => (tr.tar[i] ? 1 : 0) === tar; if (!Array.from({ length: N }, (_, i) => i).some(mine)) continue; const mat = rutMat(new THREE.MeshPhongMaterial({ specular: 0x101010, shininess: 10, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tar ? 'road' : kind, tr.L); mat.userData.ownMap = true; LAND.roads.push([mat, tar]);
  for (const [i0, n] of spans(tr, i => dirt(i) && mine(i) && tr.pipe[i] < 1 && !tr.cave[i] && (tr.sy[i] < -.5 || !onStreet(tr, tr.sx[i], tr.sz[i])))) { const m = own(new THREE.Mesh(ribbon(tr, i0, n, i => [[-tr.rd[i], .7, 0], [tr.rd[i], .7, 1]], vLen), mat), false); m.renderOrder = -3; worldGroup.add(m); roadMesh = roadMesh || m; } }
  if (tr.T) { buildHills(tr); buildSpans(tr); return; }
  // remblais et dunes : une coupe en trapèze, un peu bosselée
  const ends = []; for (const [a0, a] of spans(tr, i => dirt(i) && tr.sy[i] > .6)) {
    const i0 = (a0 - 1 + N) % N, n = a + 1, g = ribbon(tr, i0, n, i => { const y = tr.sy[i], o = y / tr.talus, w = tr.half[i] + 10, b = y > 20 ? (Math.sin(i * .37) + Math.sin(i * .93 + 1) * .6) * Math.min(9, y * .08) : 0; return [[-w - o - 8 - b, -y - 2, 0], [-w - o * .5 - b * .6, -y * .52 - b, 0], [-w, -1.6, 0], [w, -1.6, 0], [w + o * .5 + b * .6, -y * .52 + b, 0], [w + o + 8 + b, -y - 2, 0]]; }, 100), P = g.attributes.position, U = g.attributes.uv;
    const cliff = tr.talus > 1; if (cliff) { const T = P.count / (n + 1); for (let k = 0; k <= n; k++) for (let q = 0; q < T; q++) { const y = tr.sy[(i0 + k) % N], r = Math.hypot(1, 1 / tr.talus) * y; U.setXY(k * T + q, k * tr.L / N / 210 + (q > 2 ? .4 : 0), [0, .5, 1, 1, .5, 0][q] * r / 210); } } else for (let k = 0; k < P.count; k++) U.setXY(k, (P.getX(k) - WW / 2) / GROUND_SIZE + .5, .5 - (P.getZ(k) - WH / 2) / GROUND_SIZE); const m = own(new THREE.Mesh(g, cliff ? rockMat() : landMat()), true); m.renderOrder = -4.5; worldGroup.add(m);
    for (const [i, d] of [[i0, -1], [(i0 + n) % N, 1]]) if (tr.sy[i] > 30) ends.push([i, d]);
  }
  for (const [i, d] of ends) worldGroup.add(cliffEnd(tr, i, d));
  if (tr.def.key === 'dirt') boulders(tr); buildSpans(tr);
}
function rockMat() { return LAND.rock || (LAND.rock = real('rock.jpg', '#a07a58', { side: THREE.DoubleSide, shadowSide: THREE.BackSide, color: 0xe8c8a4 })); }
/* Bout d'un remblai : une paroi de roche, là où la piste passe sur le pont ou s'arrête net. */
function cliffEnd(tr, i, d) {
  const y = tr.sy[i], o = y / tr.talus, w = tr.half[i] + 10, K = 14, H = 6, pos = [], uv = [], idx = [], R = seeded(i), tx = tr.tx[i] * d, tz = tr.tz[i] * d;
  for (let a = 0; a <= H; a++) for (let b = 0; b <= K; b++) { const f = a / H, e = (b / K * 2 - 1) * (w + o * (1 - f)), out = (a === H ? 0 : 5 + R() * 13 * (1 - f * .5)), h = -2 + f * (y + .2); pos.push(tr.sx[i] - tr.tz[i] * e + tx * out, h, tr.sz[i] + tr.tx[i] * e + tz * out); uv.push(e / 210, h / 210); if (a < H && b < K) { const q = a * (K + 1) + b; if (d > 0) idx.push(q, q + K + 2, q + 1, q, q + K + 1, q + K + 2); else idx.push(q, q + 1, q + K + 2, q, q + K + 2, q + K + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return own(new THREE.Mesh(g, rockMat()), true);
}
/* Des rochers à demi enfouis dans les flancs du remblai. */
function boulders(tr) {
  const R = seeded(4111), L = [[], []]; for (let i = 0; i < tr.N; i += 2) { const y = tr.sy[i], o = talusAt(tr, i); if (y < 24) continue; for (const s of [-1, 1]) { const f = .25 + R() * .85, r = 13 + R() * R() * 34, w = (tr.half[i] + 16 + r * .7 + o * f) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (freeGround(tr, x, z, r * 1.3 + 12, y)) L[Math.floor(R() * 2)].push([x, Math.max(0, y * (1 - f)) - r * .3, z, r, R() * 6, (R() - .5) * .6, .8 + R() * .3]); } }
  L.forEach((Q, v) => { if (!Q.length) return; const M = new THREE.InstancedMesh(new THREE.BufferGeometry(), scanMat(v ? 'roc4' : 'roc2'), Q.length); M.userData.keepGeo = true; M.visible = false; M.frustumCulled = false; M.castShadow = M.receiveShadow = true; Q.forEach((q, i) => M.setColorAt(i, _c.setRGB(1.02 * q[6], .74 * q[6], .56 * q[6])));
    scan(v ? 'roc4' : 'roc2', S => { if (!S.geo.boundingBox) S.geo.computeBoundingBox(); const u = 1.5 / S.geo.boundingBox.max.x; M.geometry = S.geo; Q.forEach((q, i) => M.setMatrixAt(i, _m.compose(_p.set(q[0], q[1], q[2]), _q.setFromEuler(_e.set(q[5], q[4], q[5] * .6)), _s.set(q[3] * u, q[3] * u * 1.15, q[3] * u)))); M.instanceMatrix.needsUpdate = true; M.visible = true; }); worldGroup.add(M); });
}

/* ---------- ponts ---------- */
/* Un cordage : un tube fin qui suit une suite de points. */
function ropeBatch() {
  const pos = [], uv = [], nor = [], idx = [], K = 6, A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3();
  return { n: 0,
    add(P, r) { this.n++; let len = 0; for (let k = 0; k < P.length; k++) { const p = P[k], a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)]; if (k) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); A.set(-T.z, 0, T.x); if (A.lengthSq() < .01) A.set(1, 0, 0); A.normalize(); B.crossVectors(T, A);
      const b0 = pos.length / 3; for (let q = 0; q <= K; q++) { const t = q / K * TAU, c = Math.cos(t), s = Math.sin(t), x = A.x * c + B.x * s, y = A.y * c + B.y * s, z = A.z * c + B.z * s; pos.push(p[0] + x * r, p[1] + y * r, p[2] + z * r); nor.push(x, y, z); uv.push(len / (r * 14), q / K); if (k && q < K) { const e = b0 + q, f = e - K - 1; idx.push(f, f + 1, e + 1, f, e + 1, e); } } } },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return own(new THREE.Mesh(g, mat), true); } };
}
/* Une corde qui pend entre deux points. */
function sagged(a, b, d) { const P = []; for (let k = 0; k <= 6; k++) { const f = k / 6; P.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - d * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f]); } return P; }
const TINTS = { quay: [0xffffff, 0xf3ead8, 0xe6d8bf, 0xfff8ea, 0xdccbb0], wood: [0xf6dcb8, 0xe9c79c, 0xfbe6c8, 0xdcb789, 0xf0d2a8], hang: [0xe6c6a0, 0xd3b089, 0xf0d6b4, 0xc49f78, 0xdcbb95], beton: [0xf2efe8, 0xe9e6de, 0xfaf7f0], tole: [0xffffff, 0xe6d6c8, 0xfff2e4, 0xd2c2b4] };
function buildSpans(tr) {
  const st = SPAN[tr.def.key], stone = st === 'beton', plate = st === 'tole', T = TINTS[st], R = seeded(880 + tr.index), N = tr.N, step = tr.L / N, g = worldGroup, m = briMats(), W = tintBatch(stone ? 190 : plate ? 150 : undefined), PT = tintBatch(60), ST = tintBatch(60), RO = ropeBatch(), tint = () => T[Math.floor(R() * T.length)];
  const joint = (x, z, y) => tr.decks.some(c => { for (let j = c.j0; j < Math.min(c.M, c.j1 + 9); j++) if (Math.hypot(c.sx[j] - x, c.sz[j] - z) < c.half + 12 && Math.abs(c.sy[Math.min(j, c.j1)] - y) < 48) return true; return false; });      // là où une planche rejoint le pont, pas de garde-corps
  for (const [i0, n] of spans(tr, i => tr.surf[i] === SURF.wood)) {
    const at = q => (i0 + Math.floor(q) + N) % N, P = (q, w, h) => { const i = at(q), j = (i + 1) % N, f = q - Math.floor(q), L = A => A[i] + (A[j] - A[i]) * f; return [L(tr.sx) - L(tr.tz) * w, L(tr.sy) + h, L(tr.sz) + L(tr.tx) * w]; }, hw = q => tr.half[at(q)], dir = q => Math.atan2(tr.tz[at(q)], tr.tx[at(q)]);
    // une pièce qui suit la courbe du tablier : de q0 à q1 en longueur, de w0 à w1 en largeur, de h0 à h1 en hauteur
    const bar = (B, q0, q1, w0, w1, h0, h1, hex, sd) => { if (w0 > w1) [w0, w1] = [w1, w0]; const f = (q, h) => [P(q, w0, h), P(q, w1, h)], [a0, b0] = f(q0, h0), [a1, b1] = f(q0, h1), [d0, c0] = f(q1, h0), [d1, c1] = f(q1, h1); for (const Q of [[a1, b1, c1, d1], [a0, d0, c0, b0], [c0, d0, d1, c1], [a0, b0, b1, a1], [b0, c0, c1, b1], [d0, a0, a1, d1]]) B.face(Q, hex, sd); };
    const edge = (q, s) => { const p = P(q, s * (hw(q) + 9), 0); return tr.open[at(q)] ? 2 : p[1] > 20 && joint(p[0], p[2], p[1]) ? 1 : 0; };      // 0 : garde-corps ; 1 : une planche arrive là ; 2 : pas de bord, on peut sauter
    // le dessus : des planches une à une, ou des dalles
    const d = stone ? 12 : plate ? 9 : 3.4, c = Math.max(1, Math.round(n / d)), l = n / c, gap = (stone || plate ? 1.6 : st === 'hang' ? 3 : 1.5) / step; for (let k = 0; k < c; k++) { const e = stone ? 0 : R() * 7; bar(W, k * l, (k + 1) * l - gap, -hw(k * l) - (stone ? 16 : 10 + e), hw(k * l) + (stone ? 16 : 17 - e), stone ? -24 : -7, .5 - (stone ? 0 : R() * .6), tint(), R()); }
    // poutres sous le tablier
    if (!stone) for (const w of [-.74, 0, .74]) for (let q = 0; q < n; q += 6) bar(W, q, Math.min(n, q + 6), w * hw(q) - 8, w * hw(q) + 8, -25, -7, 0xb8946c, R());
    // bords
    const D = 9; for (let q = 0; q < n - 1; q += D) { const q1 = Math.min(n, q + D); for (const s of [-1, 1]) {
      const e0 = edge(q, s), e1 = edge(Math.min(n - 1, q1), s), a = dir(q), w = hw(q);
      if (!e0 && !(st === 'hang')) { const p = P(q, s * (w + 9), 0); if (stone) ST.add(p[0], p[1] + 22, p[2], 9, 48, 12, a, 0, 0, 0x9aa1a8, R()); else W.add(p[0], p[1] + 22, p[2], 11, st === 'quay' ? 90 : 88, 11, a, 0, 0, st === 'quay' ? 0xcdb795 : 0xe0bd90, R()); if (st === 'quay') { W.add(p[0], p[1] + 68, p[2], 15, 4, 15, a, 0, 0, 0xf2e6cf, R()); } }
      if (e0 === 2 || e1 === 2) { for (let k = 0; k < 3; k++) bar(PT, q + k * D / 3, Math.min(n, q + (k + 1) * D / 3), s * (w - 3), s * (w + 10), .5, 4.4, k + q / D & 1 ? 0xd8242c : 0xf4f1ea, 0); continue; } if (e0 || e1) continue;
      if (stone) { for (let k = 0; k < 2; k++) bar(PT, q + k * D / 2, q + (k + 1) * D / 2, s * (w + 3), s * (w + 15), .5, 13, k ? 0xe3b021 : 0x26272a, 0); bar(ST, q, q1, s * (w + 1.5), s * (w + 4.5), 25, 32, 0xd3d8dd, 0); bar(ST, q, q1, s * (w - 1), s * (w + 2), 30, 40, 0xc3c9cf, 0); bar(ST, q, q1, s * (w + 1.5), s * (w + 4.5), 38, 46, 0xd3d8dd, 0); }
      else if (plate) { for (const [a, b] of [[24, 30], [50, 57]]) bar(ST, q, q1, s * (w + 6), s * (w + 12), a, b, b > 40 ? 0xd9a514 : 0x8a5a3c, 0); bar(PT, q, q1, s * (w + 1), s * (w + 5), .5, 15, (q / D | 0) & 1 ? 0xe3b021 : 0x26272a, 0); }
      else if (st === 'wood') { bar(W, q, q1, s * (w + 1), s * (w + 16), 62, 69, tint(), R()); bar(W, q, q1, s * (w + 4), s * (w + 9), 30, 42, tint(), R()); bar(W, q, q1, s * (w + 3), s * (w + 9), .5, 15, tint(), R()); }
      else if (st === 'quay') { bar(W, q, q1, s * (w + 3), s * (w + 10), .5, 13, tint(), R()); for (const h of [56, 32]) RO.add(sagged(P(q, s * (w + 9), h), P(q1, s * (hw(q1 - .01) + 9), h), 8), 3.1); }
      else { bar(W, q, q1, s * (w + 3), s * (w + 10), .5, 12, tint(), R()); RO.add(sagged(P(q, s * (w + 14), 40), P(q1, s * (hw(q1 - .01) + 14), 40), 3), 2.4); }
    } }
    // pieds
    for (let q = 12; q < n - 3; q += stone ? 26 : 24) {
      const y = tr.sy[at(q)], a = dir(q), w = hw(q) - (stone ? 26 : 14), L = [-1, 1].map(s => P(q, s * w, 0)), G = L.map(p => soilY(tr, p[0], p[2])), lo = Math.min(...G), ok = L.map((p, k) => y - G[k] > 40 && freeGround(tr, p[0], p[2], 27, y)); if (y - lo > 40) { const p = P(q, 0, 0); W.add(p[0], y - (stone ? 38 : 34), p[2], stone ? 46 : 18, stone ? 30 : 18, 2 * hw(q) + 16, a, 0, 0, stone ? T[0] : 0xc7a27a, R()); }
      L.forEach((p, k) => { if (!ok[k]) return; const b = G[k] - (tr.T ? 14 : 0), h = y - b - (stone ? 50 : 40); if (h < 6) return; if (stone) { const o = own(new THREE.Mesh(new THREE.CylinderGeometry(23, 25, h, 20), LAND.pile || (LAND.pile = real('beton.jpg', '#a9a49a'))), true); o.position.set(p[0], b + h / 2, p[2]); g.add(o); const o2 = own(new THREE.Mesh(new THREE.CylinderGeometry(24.6, 25.6, Math.min(46, h * .5), 20, 1, true), LAND.haz || (LAND.haz = hazardMat())), false); o2.position.set(p[0], b + Math.min(46, h * .5) / 2, p[2]); g.add(o2); } else W.add(p[0], b + h / 2, p[2], 19, h, 19, a + (R() - .5) * .06, 0, 0, st === 'quay' ? 0xb79d7a : 0xc9a47c, R()); });
      if (!stone && ok[0] && ok[1] && y - lo > 96) { const p = P(q, 0, 0), H = Math.min(y - lo - 74, 420), l2 = Math.hypot(2 * w, H); for (const s of [-1, 1]) W.add(p[0], y - 52 - H / 2, p[2], 9, 12, l2, a, 0, s * Math.atan2(H, 2 * w), 0xb8946c, R()); }
    }
    if (st === 'hang') hangCables(tr, P, hw, n, edge, W, RO, R, dir);
    if (stone) for (let q = 10; q < n - 12; q += 26) bar(PT, q, q + 11, -5, 5, .5, 1, 0xdedbd0, 0);
  }
  if (W.n) g.add(W.mesh(stone ? LAND.beton || (LAND.beton = real('beton.jpg', '#a9a49a', { vertexColors: true })) : plate ? LAND.tole || (LAND.tole = real('platelage.jpg', '#7a4a30', { vertexColors: true, roughness: .9, envMapIntensity: .35 })) : m.wood)); if (PT.n) g.add(PT.mesh(LAND.paint || (LAND.paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x222222, shininess: 24 })))); if (ST.n) g.add(ST.mesh(LAND.steel || (LAND.steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .65, envMapIntensity: .9 })))); if (RO.n) g.add(RO.mesh(LAND.rope || (LAND.rope = real('corde.jpg', '#b79c70', { roughness: .95 }))));
}
/* Pont suspendu : deux portiques en rondins à chaque bout, deux gros câbles qui plongent au milieu, des suspentes. */
function hangCables(tr, P, hw, n, edge, W, RO, R, dir) {
  const TOP = 236, LOW = 78, E = 30, h = f => LOW + (TOP - 14 - LOW) * (2 * f - 1) ** 2;
  for (const s of [-1, 1]) {
    const C = []; for (let k = 0; k <= 30; k++) { const f = k / 30, q = 3 + f * (n - 6); C.push(P(q, s * (hw(q) + E - 8), h(f))); } RO.add(C, 5.2);
    for (const [q, b] of [[3, -40], [n - 3, n + 40]]) { const i = P(b, s * (hw(q) + 96), 0), y = Math.max(0, i[1] - 96 * tr.talus * .8); RO.add(sagged(P(q, s * (hw(q) + E - 8), TOP - 14), [i[0], y, i[2]], 6), 5.2); W.add(i[0], y + 8, i[2], 26, 44, 26, dir(q), 0, 0, 0xb08a62, R()); }
    for (let q = 8; q < n - 6; q += 5) { if (edge(q, s)) continue; const f = (q - 3) / (n - 6), a = P(q, s * (hw(q) + E - 8), h(f)), b = P(q, s * (hw(q) + 13), -6); RO.add([a, b], 2); }
  }
  for (const q of [3, n - 3]) {
    const a = dir(q), y = P(q, 0, 0)[1]; for (const s of [-1, 1]) { const p = P(q, s * (hw(q) + E), 0), H = y + TOP; W.add(p[0], H / 2, p[2], 26, H, 26, a, 0, 0, 0xc09a70, R()); W.add(p[0], H + 4, p[2], 36, 8, 36, a, 0, 0, 0xe2c299, R()); }
    const p = P(q, 0, 0); for (const [u, t] of [[TOP - 18, 24], [TOP - 62, 16], [-36, 24]]) W.add(p[0], y + u, p[2], 20, t, 2 * (hw(q) + E) + 40, a, 0, 0, 0xcda77c, R());
  }
}
/* Bandes jaunes et noires au pied des piliers. */
function hazardMat() { const t = canvasTex(256, 64, (c, W, H) => { c.fillStyle = '#e3b021'; c.fillRect(0, 0, W, H); c.fillStyle = '#26272a'; for (let x = -64; x < W + 64; x += 64) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 32, H); c.lineTo(x + 32 + 40, 0); c.lineTo(x + 40, 0); c.fill(); } const R = seeded(8); for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(150,146,138,${.2 + R() * .5})`; const r = 1 + R() * R() * 9; c.fillRect(R() * W, R() * H, r, r * .7); } }); t.wrapS = THREE.RepeatWrapping; return new THREE.MeshPhongMaterial({ map: t, shininess: 14, specular: 0x181818 }); }
