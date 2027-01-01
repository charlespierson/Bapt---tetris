'use strict';
/* Les objets de la piste, en volume et en vraies matières : portiques en treillis d'aluminium, panneaux lumineux, pièces d'or, cadeaux, caisses, bidons, pneus, mines, looping, barrières, fanions.
   Tout est décoratif : les dimensions utiles au jeu (collisions, passages) sont celles de world.js et tracks.js. */
const WIND = { value: 0 }, COOK = {}, MATIM = {};

/* ---------- images de matières (assets/mat) ----------
   Une couleur unie en attendant le fichier ; then(image) sert à en tirer le relief. */
function onMat(file, then) {
  const q = MATIM[file] || (MATIM[file] = { im: null, L: [] }); if (q.im) { then(q.im); return; } q.L.push(then); if (q.L.length > 1) return;
  const im = new Image(), free = hold(); im.onload = () => { free(); q.im = im; for (const f of q.L.splice(0)) f(im); }; im.onerror = free; im.src = 'assets/mat/' + file;
}
function blankTex(css) { const t = canvasTex(4, 4, c => { c.fillStyle = css; c.fillRect(0, 0, 4, 4); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function matTex(file, css) { const k = 'mt' + file; if (matCache[k]) return matCache[k]; const t = matCache[k] = blankTex(css); onMat(file, im => { t.image = im; t.needsUpdate = true; }); return t; }
/* Matières photographiées sur de vraies surfaces : leur relief a été relevé en même temps que leur couleur. */
const REALMAT = new Set(['bois', 'traverse', 'brique', 'beton', 'vibreur', 'turbo', 'contreplaque', 'pierre', 'rock', 'slab', 'corde', 'gradin', 'tole', 'rouille', 'ferraille', 'platelage', 'bac', 'facade-brique', 'facade-crepi', 'haie', 'conteneur', 'etage'].map(n => n + '.jpg'));
const real = (file, css, o) => new THREE.MeshStandardMaterial(Object.assign({ map: matTex(file, css), normalMap: matNor(file), roughness: .85 }, o));
function matNor(file, force, n) {
  if (REALMAT.has(file)) return matTex(file.replace('.jpg', '_n.jpg'), 'rgb(128,128,255)');
  const k = 'mn' + file; if (matCache[k]) return matCache[k]; const t = matCache[k] = blankTex('rgb(128,128,255)'); onMat(file, im => { t.image = normalOf(file, im, n || 256, force).image; t.needsUpdate = true; }); return t; }
const alu = () => pbr(0xc4cad3, .33, .82), dark = () => pbr(0x1b1d23, .45, .25), chrome = () => pbr(0xd4d9e0, .16, .95), rubber = () => pbr(0x1d1e22, .86, 0);

/* ---------- formes ---------- */
/* Boîte aux arêtes arrondies (rayon r). */
function rbox(w, h, d, r, k) {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, D = [w, h, d], map = (t, L) => { const a = Math.abs(t), q = a > .45 ? L / 2 : a > .25 ? L / 2 - r * .42 : L / 2 - r; return Math.sign(t) * q; }, F = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)].map((t, a) => map(t, D[a])), q = p.map((v, a) => Math.max(-D[a] / 2 + r, Math.min(D[a] / 2 - r, v))), e = p.map((v, a) => v - q[a]), l = Math.hypot(...e) || 1, f = F[Math.floor(i / 36)];
    P.setXYZ(i, q[0] + e[0] / l * r, q[1] + e[1] / l * r, q[2] + e[2] / l * r); N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); U.setXY(i, (map(U.getX(i) - .5, D[f[0]]) / D[f[0]] + .5) * (k || 1), (map(U.getY(i) - .5, D[f[1]]) / D[f[1]] + .5) * (k || 1));
  }
  g.clearGroups(); return g;
}
function put(G, geo, mat, x, y, z, cast) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = cast !== false; m.receiveShadow = true; G.add(m); return m; }
function lathe(pts, seg) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || 24); }
function rod(G, a, b, r, mat, seg) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = put(G, new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg || 6, 1, true), mat, 0, 0, 0); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(_up, B.sub(A).normalize()); return m; }
/* Poutre en treillis de section carrée s, du point a au point b (droite le long d'un axe). */
function truss(G, a, b, s, mat) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = b.map((v, i) => (v - a[i]) / L), u = d[1] > .5 ? [1, 0, 0] : [0, 1, 0], v = d[1] > .5 ? [0, 0, 1] : [1, 0, 0], n = Math.max(2, Math.round(L / (s * 1.25))), at = (t, p, q) => a.map((c, i) => c + d[i] * t + u[i] * p * s / 2 + v[i] * q * s / 2), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const c of C) rod(G, at(0, ...c), at(L, ...c), s * .085, mat, 6); for (let k = 0; k < n; k++) for (let f = 0; f < 4; f++) { const p = C[(f + k) % 4], q = C[(f + k + 1) % 4]; rod(G, at(k * L / n, ...(k % 2 ? q : p)), at((k + 1) * L / n, ...(k % 2 ? p : q)), s * .05, mat, 4); }
}
/* Fabrique une fois un objet composé, une pièce par matière ; les suivants partagent les mêmes formes. */
function cook(key, make) {
  if (!COOK[key]) { const g = make(new THREE.Group()); fuse(g); g.updateMatrixWorld(true); COOK[key] = []; g.traverse(o => { if (o.isMesh) COOK[key].push([o.geometry, o.material, o.matrixWorld.clone(), o.castShadow, o.renderOrder]); }); }
  const G = new THREE.Group(); for (const [geo, mat, mx, cast, ro] of COOK[key]) { const m = new THREE.Mesh(geo, mat); m.applyMatrix4(mx); m.castShadow = cast; m.receiveShadow = cast; m.renderOrder = ro; m.userData.fused = true; G.add(m); } return G;
}
function eclairPath(c, x, y, s) { c.beginPath(); c.moveTo(x + 2 * s, y - 9 * s); c.lineTo(x - 5 * s, y + s); c.lineTo(x - .5 * s, y + s); c.lineTo(x - 2 * s, y + 9 * s); c.lineTo(x + 5 * s, y - s); c.lineTo(x + .5 * s, y - s); c.closePath(); }
function checks(c, x, y, w, h, n, m) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { c.fillStyle = (i + j) % 2 ? '#14161c' : '#f6f6f1'; c.fillRect(x + i * w / n, y + j * h / m, w / n + .5, h / m + .5); } }
/* Toile imprimée : de légers plis qui accrochent la lumière. */
function clothNor() { return matCache.clothN || (matCache.clothN = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = seeded(61); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); x.filter = 'blur(5px)'; for (let k = 0; k < 26; k++) { const a = R() * 256, b = R() * 256, l = 60 + R() * 120, w = 5 + R() * 13, t = (R() - .5) * .7 + (R() < .6 ? 1.57 : 0); x.save(); x.translate(a, b); x.rotate(t); x.fillStyle = R() < .5 ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.4)'; for (const ox of [-256, 0, 256]) x.fillRect(ox - l / 2, -w / 2, l, w); x.restore(); } return normalOf('cloth', c, 256, 2.6); })()); }

/* ---------- arche d'arrivée ---------- */
const ARCHC = [['#e02a30', '#8d1016', 0xd8262c], ['#2467e6', '#12357f', 0x2467e6], ['#1fa65a', '#0d5b2f', 0x1fa65a]];
function makeArch(A, k) {
  const [c1, c2, hex] = ARCHC[k % 3], W = 2 * A.w - 26, top = A.h + 17;
  const banner = matCache['ban' + k % 3] || (matCache['ban' + k % 3] = new THREE.MeshStandardMaterial({ roughness: .62, normalMap: clothNor(), normalScale: new THREE.Vector2(.55, .55), map: canvasTex(2048, 224, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c1); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.10)'; for (let i = -2; i < 24; i++) { c.beginPath(); c.moveTo(i * 96, h); c.lineTo(i * 96 + 48, h); c.lineTo(i * 96 + 138, 0); c.lineTo(i * 96 + 90, 0); c.closePath(); c.fill(); }
    checks(c, 0, 0, 260, h, 6, 5); checks(c, w - 260, 0, 260, h, 6, 5); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(260, 0, 10, h); c.fillRect(w - 270, 0, 10, h);
    c.font = 'italic 900 138px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,26,.85)'; c.lineWidth = 20; c.strokeText('MINI BOLIDES', w / 2, h / 2 + 8); c.fillStyle = '#fff'; c.fillText('MINI BOLIDES', w / 2, h / 2 + 8);
    for (const x of [372, w - 372]) { c.fillStyle = '#ffd23a'; c.strokeStyle = 'rgba(8,12,26,.85)'; c.lineWidth = 12; eclairPath(c, x, h / 2, 8.6); c.stroke(); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 8; c.strokeRect(0, 0, w, h); for (let x = 24; x < w; x += 80) for (const y of [15, h - 15]) { c.fillStyle = '#cfd4da'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.fillStyle = '#22252c'; c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill(); }
  }) }));
  const sleeve = matCache['slv' + k % 3] || (matCache['slv' + k % 3] = new THREE.MeshStandardMaterial({ roughness: .6, normalMap: clothNor(), normalScale: new THREE.Vector2(.4, .4), map: canvasTex(128, 1024, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c1); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(0, 0, w, h); checks(c, 0, 0, w, 96, 4, 3); checks(c, 0, h - 96, w, 96, 4, 3); c.fillStyle = '#fff'; c.fillRect(0, 96, w, 7); c.fillRect(0, h - 103, w, 7); c.save(); c.translate(w / 2 + 4, h / 2); c.rotate(-Math.PI / 2); c.font = 'italic 900 92px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = 'rgba(8,12,26,.8)'; c.lineWidth = 13; c.lineJoin = 'round'; c.strokeText('BOLIDES', 0, 0); c.fillStyle = '#fff'; c.fillText('BOLIDES', 0, 0); c.restore(); c.fillStyle = '#ffd23a'; eclairPath(c, w / 2, 176, 6); c.fill(); }) }));
  const haz = hazMat(), lens = basic(0xfff4d2, 1);
  const g = cook('arch' + k % 3 + '_' + Math.round(A.w) + '_' + A.h, G => {
    for (const s of [-1, 1]) {
      const z = s * A.w, sh = A.h * .66; truss(G, [0, 12, z], [0, top + 9, z], 20, alu()); put(G, rbox(23, sh, 23, 1.6), sleeve, 0, 20 + sh / 2, z);
      put(G, rbox(74, 13, 50, 3), rubber(), 0, 6.5, z + s * 6); put(G, rbox(75, 4, 51, 1.8, 2), haz, 0, 9, z + s * 6); for (const e of [-1, 1]) { rod(G, [e * 31, 12, z + s * 6], [e * 8, 92, z], 1.6, alu(), 6); put(G, new THREE.CylinderGeometry(3, 3, 5, 10), chrome(), e * 31, 14, z + s * 6); }
      put(G, rbox(26, 5, 26, 1.4), dark(), 0, top + 12, z);
    }
    truss(G, [0, top, -A.w], [0, top, A.w], 17, alu());
    for (const s of [-1, 1]) { const q = new THREE.PlaneGeometry(W, 58, 40, 4), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, Math.sin(x * .055) * 1.3 * (.5 - y / 58) + Math.sin(x * .021 + 1) * 1.6); P.setY(i, y - 2.2 * (1 - 4 * x * x / W / W) * (.5 - y / 58)); } q.computeVertexNormals(); const m = put(G, q, banner, s * 7.5, A.h - 17, 0); m.rotation.y = s * Math.PI / 2; }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = (i - 1.5) * W * .27, l = put(G, new THREE.CylinderGeometry(4.6, 3.4, 11, 12), dark(), s * 15, top - 5, z); l.rotation.z = s * .75; const e = put(G, new THREE.CylinderGeometry(4, 4, 1, 12), lens, s * 18.4, top - 8.7, z, false); e.rotation.z = s * .75; }
    return G;
  });
  /* posée sur la route, même en hauteur ; là où le sol descend plus bas, un plot porte le pied */
  const y = A.y || 0; if (A.soil) A.soil.forEach((h, j) => { const s = j ? 1 : -1, d = y - h; if (d > 3) { const m = new THREE.Mesh(rbox(72, d + 14, 50, 2), matCache.plot || (matCache.plot = real('beton.jpg', '#a19c92', { roughness: .92 }))); m.position.set(0, -(d + 14) / 2 + 2, s * (A.w + 6)); m.castShadow = m.receiveShadow = true; g.add(m); } });
  g.position.set(A.x, y, A.z); g.rotation.y = -A.a; return g;
}
/* Bandes jaunes et noires des pieds et des protections. */
function hazMat() { return matCache.haz || (matCache.haz = new THREE.MeshStandardMaterial({ roughness: .5, map: (() => { const t = canvasTex(128, 128, (c, W) => { c.fillStyle = '#f7c021'; c.fillRect(0, 0, W, W); c.fillStyle = '#17181c'; for (let k = -2; k < 4; k++) { c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64 + 32, 0); c.lineTo(k * 64 + 160, 128); c.lineTo(k * 64 + 128, 128); c.closePath(); c.fill(); } const R = seeded(14); for (let q = 0; q < 160; q++) { c.fillStyle = R() < .5 ? 'rgba(90,70,40,.18)' : 'rgba(255,255,255,.14)'; c.fillRect(R() * W, R() * W, 1 + R() * 9, 1 + R() * 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })() })); }

/* ---------- portique d'un raccourci : écran à diodes et rampes lumineuses (rouge ou vert selon la jauge) ---------- */
function makeGate(tr, cu) {
  const W2 = gateHalf(tr, cu), j = cu.gate, a = Math.atan2(cu.tz[j], cu.tx[j]), lightMat = new THREE.MeshBasicMaterial({ color: 0xff4b4b }), L = 2 * W2, pw = (L - 14) * 1.25, pct = Math.round(cu.cost * 100);
  const halo = new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, alphaMap: matCache.barGlow || (matCache.barGlow = canvasTex(64, 64, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#000'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'multiply'; const q = c.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#000'); q.addColorStop(.12, '#fff'); q.addColorStop(.88, '#fff'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, W, H); })) }); halo.color = lightMat.color;
  const led = matCache['led' + pct] || (matCache['led' + pct] = new THREE.MeshBasicMaterial({ map: canvasTex(640, 200, (c, W, H) => {
    c.fillStyle = '#070a12'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffc62e'; c.shadowColor = '#ff9a1e'; c.shadowBlur = 22; eclairPath(c, 100, H / 2, 8.4); c.fill(); c.fillStyle = '#ffffff'; c.shadowColor = '#7fb6ff'; c.font = `900 ${pct > 99 ? 134 : 150}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pct + '%', W / 2 + (pct > 99 ? 76 : 60), H / 2 + 10); c.shadowBlur = 0;
    c.fillStyle = 'rgba(4,6,12,.62)'; for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 1.8, H); for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 1.8); }) }));
  const g = cook('gate' + Math.round(W2) + '_' + pct, G => {
    for (const s of [-1, 1]) { const z = s * W2; put(G, rbox(13, 268, 13, 2), pbr(0x2a2e38, .38, .55), 0, 134, z); put(G, rbox(17, 58, 17, 2, 1), hazMat(), 0, 36, z); put(G, rbox(38, 5, 38, 1.4), dark(), 0, 2.5, z); for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(G, new THREE.CylinderGeometry(2.2, 2.2, 3, 6), chrome(), p * 14, 6, z + q * 14); put(G, rbox(16, 6, 16, 1.4), alu(), 0, 270, z); }
    put(G, rbox(17, 82, pw + 10, 4), pbr(0x14161c, .5, .3), 0, 226, 0); for (const s of [-1, 1]) { const m = put(G, new THREE.PlaneGeometry(pw - 4, 68), led, s * 8.8, 226, 0, false); m.rotation.y = s * Math.PI / 2; }
    for (const y of [270.5, 181.5]) put(G, rbox(12, 6, L + 6, 1.6), alu(), 0, y + (y > 200 ? 5 : -5), 0); return G;
  });
  for (const y of [269, 184]) { const t = put(g, new THREE.CylinderGeometry(3.6, 3.6, L + 2, 10).rotateX(Math.PI / 2), lightMat, 0, y, 0, false); t.userData.own = true; t.receiveShadow = false; const h = put(g, new THREE.PlaneGeometry(L + 60, 44), halo, 0, y, 0, false); h.rotation.y = Math.PI / 2; h.userData.own = true; h.receiveShadow = false; h.renderOrder = 7; }
  g.position.set(cu.sx[j], cu.fly ? cu.sy[j] : 0, cu.sz[j]); g.rotation.y = -a; return { g, lightMat };
}
/* Les portiques des raccourcis passent au vert pour le joueur dont la jauge de boost est pleine. */
function setGates(full) { for (const g of gateVis) g.lightMat.color.set(full ? 0x35d873 : 0xff4b4b); }

/* ---------- pièces, colis mystère, cadeaux ---------- */
/* Une vraie pièce de laiton patiné : listel, éclair et grènetis gravés, tranche cannelée. */
function coinVis() {
  const geo = geoCache.coin2 || (geoCache.coin2 = (() => { const g = new THREE.CylinderGeometry(13, 13, 2.2, 32).rotateX(Math.PI / 2), U = g.attributes.uv, n = 33 * 2; for (let i = 0; i < n; i++) U.setXY(i, U.getX(i) * 3, i < 33 ? .998 : .985); g.clearGroups(); return g; })());
  if (matCache.gold) return [geo, matCache.gold]; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#7c7c7c'; x.fillRect(0, 0, n, n); for (let k = 0; k < n; k += 8) { x.fillStyle = '#fff'; x.fillRect(k, 0, 4, 5); }
  x.fillStyle = '#e8e8e8'; x.beginPath(); x.arc(128, 128, 122, 0, TAU); x.fill(); x.fillStyle = '#6a6a6a'; x.beginPath(); x.arc(128, 128, 109, 0, TAU); x.fill(); x.fillStyle = '#cfcfcf'; for (let k = 0; k < 44; k++) { const a = k / 44 * TAU; x.beginPath(); x.arc(128 + Math.cos(a) * 101, 128 + Math.sin(a) * 101, 3.6, 0, TAU); x.fill(); }
  x.filter = 'blur(1.2px)'; x.fillStyle = '#e4e4e4'; eclairPath(x, 128, 128, 8.4); x.fill(); x.filter = 'none';
  const map = canvasTex(n, n, q => { const R = seeded(71); q.fillStyle = '#c39a4e'; q.fillRect(0, 0, n, n); q.globalAlpha = .5; q.globalCompositeOperation = 'multiply'; q.filter = 'blur(3px)'; q.drawImage(c, 0, 0); q.filter = 'none'; q.globalCompositeOperation = 'source-over'; for (let k = 0; k < 260; k++) { q.globalAlpha = .04 + R() * .12; q.fillStyle = R() < .6 ? '#4a3212' : '#f3dca0'; q.beginPath(); q.ellipse(R() * n, R() * n, 1 + R() * 14, 1 + R() * 5, R() * 3, 0, TAU); q.fill(); } });
  matCache.gold = new THREE.MeshStandardMaterial({ map, normalMap: normalOf('coin', c, n, 2.4), color: 0xffe2ae, roughness: .42, metalness: .5, emissive: 0x2c1a04 }); return [geo, matCache.gold];
}
/* Le colis mystère : un vrai carton d'emballage, posé au sol, tamponné d'un gros point d'interrogation. */
function makeBoxVis() {
  const ink = matCache.qInk || (matCache.qInk = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: canvasTex(256, 256, (c, W) => {
    c.clearRect(0, 0, W, W); c.fillStyle = c.strokeStyle = 'rgba(28,20,14,.9)'; c.lineWidth = 11; c.strokeRect(30, 30, W - 60, W - 60); c.font = '900 176px "Arial Black", Impact, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 128, 138);
    c.globalCompositeOperation = 'destination-out'; const R = seeded(83); for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(0,0,0,${.15 + R() * .5})`; c.beginPath(); c.ellipse(R() * W, R() * W, .6 + R() * 5, .5 + R() * 2, R() * 3, 0, TAU); c.fill(); } }) }));
  const g = new THREE.Group(), box = scanMesh('carton', 30); g.add(box); const sheet = geoCache.qSheet || (geoCache.qSheet = new THREE.PlaneGeometry(21, 21));
  scan('carton', q => { const b = q.geo.boundingBox, k = 30 / b.max.y, X = b.max.x * k, Z = b.max.z * k; for (const [x, z, a] of [[0, Z, 0], [X, 0, Math.PI / 2], [0, -Z, Math.PI], [-X, 0, -Math.PI / 2]]) { const m = new THREE.Mesh(sheet, ink); m.position.set(x * .985, 14.5, z * .985); m.rotation.y = a; m.receiveShadow = true; m.renderOrder = 1; g.add(m); } }); return g;
}
/* À l'abri (souterrain, tuyau), un colis ne prend ni neige ni pluie. */
function dryBox(vis) { scan('carton', () => vis.traverse(o => { if (!o.isMesh || o.material.userData.dry) return; const k = 'dry' + o.material.uuid; if (!matCache[k]) { matCache[k] = dryMat(o.material.clone()); matCache[k].userData.dry = true; } o.material = matCache[k]; })); }
/* Ruban : une bande souple de largeur w le long d'une courbe (points [x, y, z]), tendue dans la direction side. */
function strap(pts, side, w) {
  const C = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = 22, P = [], U = [], I = []; for (let k = 0; k <= n; k++) { const q = C.getPoint(k / n); for (const s of [-1, 1]) { P.push(q.x + side[0] * s * w / 2, q.y, q.z + side[1] * s * w / 2); U.push(k / n, s * .5 + .5); } if (k < n) { const a = k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/* Cadeau de réparation : papier vert étoilé, ruban de satin rouge, étiquette à clé plate. */
function makeGiftVis() {
  return cook('gift', G => {
    const paper = new THREE.MeshStandardMaterial({ map: matTex('gift.jpg', '#0f7a46'), normalMap: matNor('gift.jpg', 1.2), normalScale: new THREE.Vector2(.5, .5), roughness: .42 }), satin = new THREE.MeshStandardMaterial({ color: 0xa8141e, roughness: .36, metalness: .05, side: THREE.DoubleSide });
    const badge = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: .5, roughness: .6, map: canvasTex(256, 256, c => { c.fillStyle = '#b08a3a'; c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 110, 0, TAU); c.fill(); c.translate(128, 128); c.rotate(Math.PI / 4); c.fillStyle = '#0f8d4a'; c.fillRect(-17, -52, 34, 104); for (const s of [-1, 1]) { c.beginPath(); c.arc(0, s * 55, 36, 0, TAU); c.fill(); } c.fillStyle = '#fff'; for (const s of [-1, 1]) c.fillRect(-13, s > 0 ? 54 : -98, 26, 44); }) });
    put(G, rbox(34, 28, 34, 1.8, .5), paper, 0, -1, 0); put(G, rbox(38, 8, 38, 1.8, .55), paper, 0, 15, 0); for (const r of [0, 1]) { put(G, rbox(r ? 7.5 : 34.9, 28.4, r ? 34.9 : 7.5, .8), satin, 0, -1, 0); put(G, rbox(r ? 8 : 38.8, 8.7, r ? 38.8 : 8, .8), satin, 0, 15, 0); }
    for (const [a, L, H] of [[.35, 17, 13], [Math.PI + .35, 17, 13], [1.95, 13, 11], [Math.PI + 1.95, 13, 11]]) { const x = Math.cos(a), z = Math.sin(a); put(G, strap([[0, 19.6, 0], [x * L * .55, 19.6 + H * .85, z * L * .55], [x * L, 19.6 + H * .8, z * L], [x * L * 1.02, 19.6 + H * .28, z * L * 1.02], [x * L * .5, 20.2, z * L * .5], [0, 20, 0]], [-z, x], 7), satin); }
    for (const a of [2.6, 5.4]) { const x = Math.cos(a), z = Math.sin(a); put(G, strap([[0, 20, 0], [x * 9, 21, z * 9], [x * 19, 19.8, z * 19], [x * 23, 14, z * 23]], [-z, x], 6.5), satin); } const knot = put(G, new THREE.SphereGeometry(4.6, 14, 10), satin, 0, 22, 0); knot.scale.set(1.1, .85, 1.1);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, m = put(G, new THREE.PlaneGeometry(19, 19), badge, Math.sin(a) * 17.9, -2, Math.cos(a) * 17.9, false); m.rotation.y = a; } return G;
  });
}

/* ---------- mines, missiles, flaques d'huile ---------- */
function makeMineVis() {
  const g = cook('mine', G => {
    const steel = pbr(0x3a3e48, .36, .72); put(G, lathe([[0, 0], [18.5, 0], [19, 1.2], [18.6, 3.4], [16.6, 4.4], [15.6, 7.4], [12, 9.6], [7, 10.4], [0, 10.6]], 32), steel); put(G, new THREE.TorusGeometry(17.7, 1.25, 8, 36).rotateX(Math.PI / 2), pbr(0xf2b61c, .4, .1), 0, 4, 0); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; put(G, new THREE.CylinderGeometry(1.5, 1.8, 2.4, 6), chrome(), Math.cos(a) * 13.4, 9.2, Math.sin(a) * 13.4); }
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; rod(G, [Math.cos(a) * 9, 9, Math.sin(a) * 9], [Math.cos(a) * 12.5, 18, Math.sin(a) * 12.5], .7, chrome(), 5); put(G, new THREE.SphereGeometry(1.5, 8, 6), pbr(0xd8262c, .3, 0), Math.cos(a) * 12.5, 18, Math.sin(a) * 12.5); } put(G, lathe([[5.6, 10], [5.9, 12.2], [5.1, 12.6]], 20), chrome()); return G;
  });
  const light = sphMesh(5, basic(0xff2a2a, 1), 0, 12, 0), h = new THREE.Sprite(matCache.mineGlow || (matCache.mineGlow = new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3020, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); h.scale.setScalar(7); light.add(h); g.add(light); g.userData.light = light; return g;
}
/* Halo rond, pour les lampes. */
function glowTex() { return matCache.glowTex || (matCache.glowTex = canvasTex(64, 64, (c, w) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); })); }
function makeMissileVis(hex) {
  const geo = geoCache['rocket' + hex] || (geoCache['rocket' + hex] = (() => {
    const G = new THREE.Group(), white = lam(0xf2f3f4), col = lam(hex), black = lam(0x1c1e24), turn = (g, m) => { const o = put(G, g, m); o.rotation.z = -Math.PI / 2; return o; };
    turn(lathe([[4.3, -14], [4.7, -11], [4.7, 8]], 18), white); turn(lathe([[4.7, 8], [4.75, 10.5]], 18), black); turn(lathe([[4.7, 10.5], [4.3, 14.5], [3.3, 18.5], [1.8, 21.6], [0, 23]], 18), col); turn(lathe([[4.78, -6], [4.78, -3]], 18), col); turn(lathe([[2.2, -17.5], [3.5, -17.5], [2.8, -14], [4.3, -14]], 16), black);
    const s = new THREE.Shape(); [[-14, 4], [-3, 4], [-9, 11.5], [-16, 12.5]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); for (let k = 0; k < 4; k++) { const f = put(G, new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }).translate(0, 0, -.55), col); f.rotation.x = k * Math.PI / 2 + Math.PI / 4; } return mergeGeo(G); })());
  const m = new THREE.Mesh(geo, vcMat()); m.castShadow = true; return grp(m);
}
/* Tache au contour irrégulier (rayon 1) ; edge : largeur du fondu au bord. */
function blotGeo(seed, edge) {
  const k = 'blot' + seed + '_' + edge; if (geoCache[k]) return geoCache[k]; const P = [0, 0, 0], C = [1, 1, 1, 1], U = [.5, .5], I = [], n = 44, r = a => 1 + .11 * Math.sin(a * 2 + seed) + .08 * Math.sin(a * 3 + seed * 2.3) + .05 * Math.sin(a * 7 + seed);
  for (const [f, al] of [[1 - edge, 1], [1, 0]]) for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = r(a) * f; P.push(Math.cos(a) * q, 0, Math.sin(a) * q); C.push(1, 1, 1, al); U.push(.5 + Math.cos(a) * q * .45, .5 + Math.sin(a) * q * .45); }
  for (let i = 0; i < n; i++) { I.push(0, i + 2, i + 1); const a = 1 + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return geoCache[k] = g;
}
const wetMat = o => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, o));
/* Huile : un film noir et brillant, irisé comme un arc-en-ciel sale. */
function oilMat() { return matCache.oilM || (matCache.oilM = wetMat({ roughness: .06, metalness: .35, opacity: .93, envMapIntensity: 1.3, map: canvasTex(256, 256, (c, W) => { c.fillStyle = '#0d0d11'; c.fillRect(0, 0, W, W); c.globalCompositeOperation = 'screen'; const R = seeded(29); for (let k = 0; k < 9; k++) { const x = 40 + R() * 176, y = 40 + R() * 176, r = 30 + R() * 60; for (const [f, col] of [[1, 'rgba(120,40,160,.32)'], [.8, 'rgba(30,90,190,.32)'], [.62, 'rgba(20,150,110,.3)'], [.45, 'rgba(190,150,30,.3)'], [.3, 'rgba(190,60,60,.28)']]) { c.strokeStyle = col; c.lineWidth = r * .16; c.beginPath(); c.ellipse(x, y, r * f, r * f * .7, k, 0, TAU); c.stroke(); } } }) })); }
function makeOilVis(r) { const m = new THREE.Mesh(blotGeo(3, .06), oilMat()); m.scale.set(r, 1, r); m.renderOrder = 2; m.receiveShadow = true; return m; }
function makeHazard(h) {
  const g = new THREE.Group(), add = (geo, mat, s, y, o) => { const m = new THREE.Mesh(geo, mat); m.scale.set(h.r * s * 1.1, 1, h.r * s * .92); m.position.y = y; m.renderOrder = o; m.receiveShadow = true; g.add(m); return m; }, seed = Math.round(h.x + h.z) % 9 + 1; g.position.set(h.x, 0, h.z); g.rotation.y = seed;
  if (h.kind === 'oil') { add(blotGeo(seed, .5), matCache.oilRim || (matCache.oilRim = new THREE.MeshBasicMaterial({ color: 0x0b0b0e, vertexColors: true, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 1.16, .9, 1); add(blotGeo(seed, .06), oilMat(), 1, 1.2, 2); return g; }
  add(blotGeo(seed, .4), matCache.wetRim || (matCache.wetRim = new THREE.MeshBasicMaterial({ color: 0x2e1c0d, vertexColors: true, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 1.28, .9, 1);
  add(blotGeo(seed, .07), h.kind === 'mud' ? matCache.mudM || (matCache.mudM = wetMat({ color: 0x3d2817, roughness: .42, normalMap: matNor('pierre.jpg'), envMapIntensity: .4 })) : matCache.waterM || (matCache.waterM = wetMat({ color: 0x2c4c58, roughness: .03, metalness: .3, opacity: .78, envMapIntensity: 1.5 })), 1, 1.2, 2); return g;
}

/* ---------- objets à renverser ---------- */
function makePropVis(kind) {
  if (kind === 'tyre') { const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const m = scanMesh('pneu', 11); m.position.set((k - 1) * 1.5, k * 10.6, (k % 2) * 1.2); m.rotation.y = k * 1.9; g.add(m); } return g; }
  if (kind === 'amphora') return cook('amphore', amphoraMesh);
  if (kind === 'puck') return cook('palet', puckMesh);
  if (kind === 'ball' && track.index === ARENA_I) return cook('cuir', leatherBall);
  if (kind === 'barrel') { const g = new THREE.Group(); g.add(scanMesh('baril', 34)); return g; }
  return cook('prop' + kind, G => {
    if (kind === 'ball') { const t = canvasTex(512, 256, (c, W, H) => { const C = ['#e12b30', '#f7f6f1', '#2263dd', '#f7f6f1', '#f6b40e', '#f7f6f1']; for (let k = 0; k < 6; k++) { c.fillStyle = C[k]; c.fillRect(k * W / 6, 0, W / 6 + 1, H); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(k * W / 6, 0, 2, H); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(k * W / 6 + 2, 0, 2, H); } c.fillStyle = '#f7f6f1'; c.fillRect(0, 0, W, 15); c.fillRect(0, H - 15, W, 15); }); put(G, new THREE.SphereGeometry(30, 32, 20), new THREE.MeshStandardMaterial({ map: t, roughness: .2, envMapIntensity: 1.1 })); }
    else if (kind === 'cone') { const o = pbr(0xf4600c, .5, 0), w = pbr(0xf6f6f2, .28, .1), at = y => 9.6 - y * .262; put(G, new THREE.BoxGeometry(27, 3.4, 27), rubber(), 0, 1.7, 0); put(G, lathe([[11.4, 3.2], [10.4, 3.6], [at(4), 5.4], [at(9), 10]], 14), o); put(G, lathe([[at(9), 10], [at(15), 16]], 14), w); put(G, lathe([[at(15), 16], [at(19), 20]], 14), o); put(G, lathe([[at(19), 20], [at(23), 24]], 14), w); put(G, lathe([[at(23), 24], [2.7, 29], [2.2, 30.6], [1.4, 30.2], [1.6, 26]], 14), o); }
    else if (kind === 'crate') { put(G, rbox(33, 33, 33, 1.1), new THREE.MeshStandardMaterial({ map: matTex('crate.jpg', '#a98a62'), normalMap: matNor('crate.jpg', 2.4), roughness: .72 }), 0, 16.5, 0); }
    return G;
  });
}

/* ---------- plots rebondissants ---------- */
/* Deux vrais pneus empilés, peints en rouge et blanc comme au bord des circuits. */
function makeBumper(b) {
  const g = new THREE.Group(), paint = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: .62 }), cap = new THREE.Group(), ring = new THREE.Group(), low = new THREE.Mesh(new THREE.BufferGeometry(), matCache.tyreW || (matCache.tyreW = paint(0xcfcabd))), top = new THREE.Mesh(low.geometry, paint(0xa3201c)); low.visible = top.visible = false; top.material.userData.own = true;
  scan('pneu', q => { for (const m of [low, top]) { m.geometry = q.geo; m.visible = true; m.castShadow = m.receiveShadow = true; m.scale.set(.42, .42, .42); m.material.normalMap = q.nor; m.material.aoMap = null; m.material.needsUpdate = true; } top.position.y = 15.4; top.rotation.y = 1.3; });
  cap.material = top.material; ring.add(low, top, cap); g.add(ring); g.position.set(b.x, 0, b.z); return { g, ring, cap };
}

/* ---------- barrières ---------- */
/* Barre moulée de longueur 1 : dessus arrondi, à étirer pour chaque bloc. */
function barGeo() {
  if (geoCache.bar) return geoCache.bar; const S = [[-.5, -.5], [.34, -.5], [.5, -.3], [.5, .3], [.34, .5], [-.5, .5]], P = [], U = [], I = []; let v = 0;      // coupe : [hauteur, largeur]
  for (let q = 0; q < S.length - 1; q++) { const a = S[q], b = S[q + 1], y0 = P.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [x, p, w] of [[-.5, a, v], [.5, a, v], [.5, b, v + l], [-.5, b, v + l]]) { P.push(x, p[0], p[1]); U.push(x * 1.6, w * .28); } I.push(y0, y0 + 2, y0 + 1, y0, y0 + 3, y0 + 2); v += l; }
  for (const x of [-.5, .5]) { const b = P.length / 3; for (const p of S) { P.push(x, p[0], p[1]); U.push(p[1] * .25, p[0] * .25); } for (let q = 1; q < S.length - 1; q++) if (x > 0) I.push(b, b + q, b + q + 1); else I.push(b, b + q + 1, b + q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return geoCache.bar = g;
}
/* Une vraie matière par décor : planches grises de bord de mer, briques, traverses de chemin de fer, bordures de béton peintes, cubes de bois peints. Chaque pièce montre un autre morceau de l'image. */
const BARS = { bois: ['bois.jpg', '#9a9282', 1, .9, .25], brique: ['brique.jpg', '#a8664e', .9, .92, .37], traverse: ['traverse.jpg', '#4c423a', 1, .88, .25], beton: ['vibreur.jpg', '#b0aca4', .8, .85, .5], palis: ['bois.jpg', '#9a9282', 1, .8, .25], tole: ['ferraille.jpg', '#8a6a55', .8, .62, .5] };
const barKind = tr => tr.arena ? 'palis' : ['bois', 'brique', 'traverse', 'beton', 'bois', 'palis', 'tole'][tr.index] || 'bois';
function barMat(kind, hex) {
  const k = 'bar' + kind + (hex || ''); if (matCache[k]) return matCache[k]; const [f, css, n, rough, step] = BARS[kind], m = matCache[k] = real(f, css, { roughness: rough, normalScale: new THREE.Vector2(n, n), color: hex || 0xffffff });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vUv.y *= ${kind === 'beton' ? '.6' : '.92'};\n #ifdef USE_INSTANCING\n vec2 pq = instanceMatrix[3].xz; vUv += vec2(fract(pq.x * .0137 + pq.y * .0071), floor(fract(pq.x * .0531 + pq.y * .0377) * ${(1 / step).toFixed(3)}) * ${step.toFixed(3)});\n #endif`); }; m.customProgramCacheKey = () => 'bar' + kind; return m;
}
/* Rondins de l'aire de jeux : bois veiné avec son relief, bouts sciés aux cernes visibles. */
function logGeo() { if (geoCache.log) return geoCache.log; const g = new THREE.CylinderGeometry(.5, .5, 1, 12, 1), U = g.attributes.uv; for (let i = 0; i < 26; i++) { const u = U.getX(i); U.setXY(i, U.getY(i) * .9, u * .75); } g.rotateZ(Math.PI / 2); return geoCache.log = g; }
function logMat() {
  return matCache.log || (matCache.log = [new THREE.MeshStandardMaterial({ map: matTex('log.jpg', '#a9763f'), normalMap: matNor('log.jpg', 2.6), color: 0xd8c4ae, roughness: .74 }), ...[0, 1].map(() => matCache.logEnd || (matCache.logEnd = new THREE.MeshStandardMaterial({ roughness: .8, map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#d2a66c'; c.fillRect(0, 0, W, H); const R = seeded(6); for (let r = 4; r < 64; r += 3 + R() * 3) { c.strokeStyle = `rgba(112,68,30,${.25 + R() * .4})`; c.lineWidth = 1 + R() * 1.6; c.beginPath(); c.ellipse(64 + R() * 2, 64 + R() * 2, r, r * .97, 0, 0, TAU); c.stroke(); } c.strokeStyle = 'rgba(70,38,14,.6)'; c.lineWidth = 1.6; for (let k = 0; k < 5; k++) { const a = R() * TAU; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.stroke(); } }) })))]);
}

/* ---------- looping : du contreplaqué cintré sur des tasseaux, bordé de bois ---------- */
let loopVis = [];
/* Une bande épaisse (dessus rayé, dessous nervuré) entre deux rebords. Il devient translucide quand il se trouve entre la caméra et la voiture du joueur. */
function makeLoop(L) {
  const S = 96, hw = L.hw, top = [], bot = [], uv = [], idx = [], rdx = [], lp = [], rp = [], ribs = new THREE.Group();
  for (let k = 0; k <= S; k++) {
    const th = k / S * TAU; loopPose(L, th, 0, _lp); const ox = -_lp.ux * 5, oy = -_lp.uy * 5, oz = -_lp.uz * 5;
    if (k % 6 === 3) { const m = new THREE.Mesh(geoCache.box || (geoCache.box = new THREE.BoxGeometry(1, 1, 1)), lam(0xffffff)); m.scale.set(4, 6, hw * 2 + 6); m.position.set(_lp.x + ox * 1.7, Math.max(3, _lp.y + oy * 1.7), _lp.z + oz * 1.7); _m.makeBasis(_s.set(_lp.fx, _lp.fy, _lp.fz), _p.set(_lp.ux, _lp.uy, _lp.uz), new THREE.Vector3().crossVectors(_s, _p)); m.quaternion.setFromRotationMatrix(_m); ribs.add(m); }
    for (const w of [-hw, hw]) {
      loopPoint(L, th, w, _lp); top.push(_lp.x, _lp.y, _lp.z); bot.push(_lp.x + ox, Math.max(.4, _lp.y + oy), _lp.z + oz);
      loopPoint(L, th, w + Math.sign(w) * 2, _lp); (w < 0 ? lp : rp).push(new THREE.Vector3(_lp.x - ox * .5, Math.max(1.5, _lp.y - oy * .5), _lp.z - oz * .5));
    }
    uv.push(0, k / 12, 1, k / 12); if (k < S) { const q = k * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); rdx.push(q, q + 3, q + 1, q, q + 2, q + 3); }
  }
  const geo = (p, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const P = (f, css, o) => real(f, css, Object.assign({ roughness: .78 }, o));
  const mats = [P('contreplaque.jpg', '#b8986e', { side: THREE.DoubleSide }), P('contreplaque.jpg', '#b8986e', { side: THREE.DoubleSide, color: 0xb9a892 }), P('traverse.jpg', '#4c423a'), P('bois.jpg', '#9a9282')], out = grp(new THREE.Mesh(geo(top, idx), mats[0]), new THREE.Mesh(geo(bot, rdx), mats[1]), new THREE.Mesh(mergeGeo(ribs), mats[3]));
  for (const pts of [lp, rp]) out.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, 4.6, 8, false), mats[2]));
  out.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.own = true; } }); loopVis.push({ L, mats, a: 1 }); return out;
}

/* ---------- bord de piste : piquets, corde, rubalise, cônes ---------- */
/* L : points [x, z, i, côté] posés le long des lignes droites. Des piquets de bois reliés par une corde (ou un ruban de chantier) ; des cônes sur le bitume. */
function edgeMarks(tr, L, every) {
  if (!L.length) return; const cone = tr.def.style === 'asphalt', R = seeded(91);
  if (cone) { makePropVis('cone'); for (const [geo, mat, mx, cast] of COOK.propcone) { const M = own(new THREE.InstancedMesh(geo.clone(), mat, L.length), cast); M.frustumCulled = false; L.forEach(([x, z, , , y], k) => M.setMatrixAt(k, _m.compose(_p.set(x, y || 0, z), _q.setFromEuler(_e.set(0, k * 2.4, 0)), _s.setScalar(1.5)).multiply(mx))); worldGroup.add(M); } return; }
  const H = 58, tape = tr.def.deco === 'dirt' || tr.def.deco === 'casse', g = new THREE.CylinderGeometry(2.9, 3.3, H + 8, 9, 1), U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const u = U.getX(i); U.setXY(i, U.getY(i) * .8, u * .24); } g.clearGroups(); g.translate(0, H / 2 - 4, 0);
  const S = own(new THREE.InstancedMesh(g, real('bois.jpg', '#9a9282', { roughness: .92 }), L.length), true, false); S.frustumCulled = false; const top = L.map(([x, z, , , y = 0], k) => { const a = (R() - .5) * .12, b = (R() - .5) * .12, h = .9 + R() * .16; S.setMatrixAt(k, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(a, R() * 6, b)), _s.set(1, h, 1))); S.setColorAt(k, _c.setScalar(.82 + R() * .3)); return [x - b * H * .8, y + H * .84 * h, z + a * H * .8]; }); worldGroup.add(S);
  const P = [], N = [], T = [], I = [], F = [], seg = 9, near = new Map(); L.forEach((q, k) => near.set(q[2] + '_' + q[3], k));
  L.forEach((q, k) => {                                        // entre deux piquets voisins : une chaînette
    const o = near.get((q[2] + every) % tr.N + '_' + q[3]); if (o === undefined) return; const A = top[k], B = top[o], d = Math.hypot(B[0] - A[0], B[2] - A[2]); if (d > 460) return; const sag = d * (.045 + R() * .03), nx = (B[2] - A[2]) / d, nz = -(B[0] - A[0]) / d, base = P.length / 3, W = tape ? 2 : 5;
    for (let j = 0; j <= seg; j++) { const t = j / seg, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), z = A[2] + (B[2] - A[2]) * t; for (let w = 0; w < W; w++) { if (tape) { const tw = Math.sin(t * 9 + k) * .9; P.push(x + nx * (w - .5) * 7 * Math.sin(tw), y + (w - .5) * 7 * Math.cos(tw), z + nz * (w - .5) * 7 * Math.sin(tw)); N.push(nx * Math.cos(tw), -Math.sin(tw), nz * Math.cos(tw)); F.push(4 * t * (1 - t)); T.push(d * t / 26, w); } else { const a = w / 4 * TAU, c = Math.cos(a), s = Math.sin(a); P.push(x + nx * c * 1.25, y + s * 1.25, z + nz * c * 1.25); N.push(nx * c, s, nz * c); F.push(t * (1 - t)); T.push(d * t / 20, w / 4 * .5); } } }
    for (let j = 0; j < seg; j++) for (let w = 0; w < W - 1; w++) { const a = base + j * W + w; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  });
  if (!I.length) return; const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); r.setAttribute('aFree', new THREE.Float32BufferAttribute(F, 1)); r.setIndex(I);
  worldGroup.add(own(new THREE.Mesh(r, tape ? tapeMat() : ropeMat()), true, false));
}
/* Ce qui pend entre les piquets bouge avec le vent, d'autant plus qu'on est loin des attaches. */
function windy(m, amp) { m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.vertexShader = 'uniform float uWind; attribute float aFree;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n { float w = uWind * 3.1 + position.x * .011 + position.z * .013; transformed += aFree * vec3(sin(w), .45 * sin(w * 1.7 + 1.), cos(w * .8)) * ${amp.toFixed(1)}; }`); }; m.customProgramCacheKey = () => 'windy' + amp; return m; }
const ropeMat = () => matCache.ropeM || (matCache.ropeM = windy(real('corde.jpg', '#a38a66', { roughness: .95 }), 6));
const tapeMat = () => matCache.tapeM || (matCache.tapeM = windy(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .38, map: (() => { const t = canvasTex(128, 32, (c, W, H) => { c.fillStyle = '#e9e6de'; c.fillRect(0, 0, W, H); c.fillStyle = '#c0231f'; for (const x of [-32, 32, 96]) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 32, H); c.lineTo(x + 64, 0); c.lineTo(x + 32, 0); c.closePath(); c.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; })() }), 13));
/* Panneau de virage : tôle pliée réfléchissante, dos en métal nu, quatre rivets. */
function chevronMat(s) {
  return matCache['chev' + s] || (matCache['chev' + s] = new THREE.MeshStandardMaterial({ roughness: .32, metalness: .15, map: canvasTex(512, 512, (c, W) => {
    const H = 250; c.fillStyle = '#f7f6f1'; c.fillRect(0, 0, W, H); c.save(); if (s > 0) { c.translate(W, 0); c.scale(-1, 1); } const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e8323a'); g.addColorStop(1, '#bf1620'); c.fillStyle = g; for (const x of [44, 186, 328]) { c.beginPath(); c.moveTo(x, 26); c.lineTo(x + 66, 26); c.lineTo(x + 140, H / 2); c.lineTo(x + 66, H - 26); c.lineTo(x, H - 26); c.lineTo(x + 74, H / 2); c.closePath(); c.fill(); } c.restore();
    c.strokeStyle = '#16181e'; c.lineWidth = 13; c.strokeRect(8, 8, W - 16, H - 16); for (const x of [30, W - 30]) for (const y of [30, H - 30]) { c.fillStyle = '#8d939c'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.fillStyle = '#e6e9ee'; c.beginPath(); c.arc(x - 2, y - 2, 5, 0, TAU); c.fill(); }
    const R = seeded(52); for (let k = 0; k < 90; k++) { c.fillStyle = R() < .6 ? 'rgba(80,60,40,.10)' : 'rgba(255,255,255,.12)'; c.fillRect(R() * W, R() * H, 4 + R() * 30, 1 + R() * 2); } c.fillStyle = '#8b9199'; c.fillRect(0, 256, W, 256); for (let k = 0; k < 500; k++) { c.fillStyle = R() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)'; c.fillRect(R() * W, 256 + R() * 256, 20 + R() * 90, 1); } for (const y of [300, 452]) { c.fillStyle = '#656b74'; c.fillRect(0, y, W, 16); c.fillStyle = '#b9bfc7'; c.fillRect(0, y, W, 3); } }) }));
}
function chevronGeo() { if (geoCache.chevG) return geoCache.chevG; const g = new THREE.BoxGeometry(104, 50, 2.6), U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const f = Math.floor(i / 4), u = U.getX(i), v = U.getY(i); if (f === 4 || f === 5) U.setXY(i, u, f === 4 ? .512 + v * .488 : .02 + v * .45); else U.setXY(i, .3 + u * .02, .2 + v * .02); } g.clearGroups(); return geoCache.chevG = g; }
