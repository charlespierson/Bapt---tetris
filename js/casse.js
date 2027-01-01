'use strict';
/* La casse automobile : murs d'épaves, cubes de ferraille, clôture de tôle, pelle à aimant… et le doberman, enchaîné au bord de la ligne droite du milieu.
   Le chien vit sa vie sur chaque appareil ; en ligne, c'est l'appareil du joueur qui décide si sa voiture est mordue. Les modèles sont dans gens/casse.js, les sons dans gens/chien.js : on ne les lit que sur ce circuit. */
const CAS = { g: null, dog: null, hung: null, ok: false, L: null, snd: false };
/* Appelle then quand les modèles sont lus. */
function casseReady(then) {
  if (CAS.ok) { then(); return; } if (CAS.L) { CAS.L.push(then); return; } CAS.L = [then]; const free = hold(), s = document.createElement('script');
  s.onload = () => { s.remove(); CAS.ok = true; free(); const L = CAS.L; CAS.L = null; for (const f of L) f(); }; s.onerror = () => { s.remove(); free(); CAS.L = null; }; s.src = 'js/gens/casse.js'; document.head.appendChild(s);
}
function buildCasse(tr) {
  CAS.g = CAS.dog = CAS.hung = null; if (tr.def.deco !== 'casse') return; const g = CAS.g = new THREE.Group(); worldGroup.add(g); casseFence(g); casseOil(tr, g);
  const P = cassePlan(tr); CAS.taken = P.taken; casseTyres(tr, g, P); if (tr.LY.dog) dogYard(tr, g); casseReady(() => { if (CAS.g !== g) return; casseWrecks(g, P); casseCrane(g, P); if (tr.LY.dog) dogBody(tr, g); });
}

/* ---------- où poser les épaves ---------- */
const WREK = 1.9, BALK = .74;                     // échelles : une épave fait 800 de long, un cube de ferraille 300
/* Un rectangle (demi-longueur hl, demi-largeur hw, tourné de a) est-il libre, à m du bord de la piste ? */
function casseFree(tr, x, z, a, hl, hw, m) {
  if (tr.T && (pris(tr, x, z, hw + 60) || [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([p, q]) => Math.abs(landY(tr, x + p * hl * Math.cos(a) - q * hw * Math.sin(a), z + p * hl * Math.sin(a) + q * hw * Math.cos(a))) > 46))) return false; const c = Math.cos(a), s = Math.sin(a), D = tr.LY.dog, n = Math.ceil(hl / 95), k = Math.ceil(hw / 95); if (D && Math.hypot(x - D.x, z - D.z) < D.r + 60 + hw) return false; if (tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 80 + hw)) return false;
  for (let i = -n; i <= n; i++) for (let j = -k; j <= k; j++) { if (Math.abs(i) < n && Math.abs(j) < k) continue; const u = i / n * hl, w = j / k * hw, px = x + c * u - s * w, pz = z + s * u + c * w; if (D && Math.hypot(px - D.x, pz - D.z) < D.r + 60) return false; if (!openGround(tr, px, pz, m)) return false; } return true;
}
/* Hauteur permise : vue de dessus, la caméra est inclinée ; ce qui se trouve au sud d'une piste ne doit pas la cacher. */
function casseHigh(tr, x, z, hw) { for (let d = 0; d < 700; d += 28) { const h = trackHit(tr, x, z - hw - d); if (h.m < 0) return (d + 70) / .71; } return 900; }
/* Le plan de la casse, toujours le même : épaves empilées le long de la piste, puis des allées de voitures et de cubes au milieu du terrain. */
function cassePlan(tr) {
  const R = seeded(6061), step = tr.L / tr.N, W = [], B = [], taken = [], near = (x, z, r) => taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r), HL = 412, HW = 172, CR = { x: tr.LY.grue[0], z: tr.LY.grue[1], a: Math.PI };
  taken.push([CR.x, CR.z, 640]);
  const pile = (x, z, a, most) => {                   // une pile : des voitures aplaties, une plus fraîche au-dessus
    const H = casseHigh(tr, x, z, HW), n = 1 + Math.floor(R() * most); let y = 0; for (let k = 0; k < n; k++) { const v = R() < .4 ? 'berline' : R() < .62 ? 'compacte' : 'fourgon', full = v === 'berline' ? 240 : v === 'compacte' ? 300 : 306, top = k === n - 1, sq = top && R() < .6 ? .82 + R() * .18 : .42 + R() * .26, h = full * sq; if (y + h > H) { if (k) break; if (h > H + 60) return false; } W.push([v, x + (R() - .5) * 26, y + h / 2 - 6, z + (R() - .5) * 26, a + (R() - .5) * .13 + (R() < .5 ? Math.PI : 0), sq, k ? (R() - .5) * .05 : 0, R()]); y += h * .93; } return true; };
  const cubes = (x, z, a, len, most) => {               // un mur de cubes
    const c = Math.cos(a), s = Math.sin(a), H = casseHigh(tr, x, z, 90), n = Math.max(1, Math.min(most, Math.floor(H / 144))), m = Math.floor(len / 292); for (let r = 0; r < n; r++) for (let k = 0; k < m - (r > 1 ? 1 : 0); k++) { if (r && R() < .16 * r) continue; const u = (k - (m - 1) / 2 + (r % 2 ? .5 : 0) * (r > 1 ? 0 : .3)) * 292 + (R() - .5) * 12, w = (R() - .5) * 18; B.push([x + c * u - s * w, 68 + r * 137, z + s * u + c * w, a + (R() - .5) * .1 + (R() < .5 ? Math.PI : 0), R() < .5 ? 1 : -1, R()]); } };
  // au bord de la piste
  for (const s of [-1, 1]) for (let q = 40, was = -1e9; q < tr.N; q += 3) {
    if ((q - was) * step < 850) continue; const i = q % tr.N, w = (tr.half[i] + talusAt(tr, i) + 74 + HW + R() * 34) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w, a = Math.atan2(tr.tz[i], tr.tx[i]); if (near(x, z, 330) || !casseFree(tr, x, z, a, HL, HW, 54)) continue;
    if (R() < .3) cubes(x, z, a, 800, 4); else if (!pile(x, z, a, 5)) cubes(x, z, a, 800, 1); taken.push([x, z, 330]); was = q;
  }
  // les allées
  for (let z = 760; z < WH - 260; z += 205) for (let x = 500; x < WW - 300; x += 110) { if (near(x, z, 400) || !casseFree(tr, x, z, 0, HL, HW, 66)) continue; if (R() < .42) cubes(x, z, 0, 800, 3); else pile(x, z, 0, 4); taken.push([x, z, 470]); x += 700; }
  // sous le tablier de tôle : des cubes de ferraille le portent
  for (const [i0, n] of runsOf(tr, i => tr.surf[i] === SURF.wood)) for (let k = 6; k < n; k += 24) { const i = (i0 + k) % tr.N, h = tr.sy[i] - 44; if (h < 24) continue; for (const w of [-.52, .02, .55]) if (freeGround(tr, tr.sx[i] - tr.tz[i] * w * tr.half[i], tr.sz[i] + tr.tx[i] * w * tr.half[i], 190, tr.sy[i])) B.push([tr.sx[i] - tr.tz[i] * w * tr.half[i], h / 2, tr.sz[i] + tr.tx[i] * w * tr.half[i], Math.atan2(tr.tz[i], tr.tx[i]) + Math.PI / 2 + (R() - .5) * .3, 1, R(), h / 137]); }
  return { W, B, CR, taken };
}
/* Beaucoup de fois le même objet : regroupés par tranches de terrain, pour ne dessiner que celles qu'on regarde. L : [x, matrice, couleur]. */
function casseMany(g, geo, mat, L, cast) {
  const C = new Map(); for (const q of L) { const k = Math.floor(q[0] / 1900) * 2 + (q[3] > WH / 2 ? 1 : 0); if (!C.has(k)) C.set(k, []); C.get(k).push(q); }
  if (!geo.boundingSphere) geo.computeBoundingSphere(); const S = geo.boundingSphere; for (const Q of C.values()) {
    const G = new THREE.BufferGeometry(); G.setIndex(geo.index); for (const n in geo.attributes) G.setAttribute(n, geo.attributes[n]); const M = own(new THREE.InstancedMesh(G, mat, Q.length), cast !== false), b = new THREE.Box3(), v = new THREE.Vector3(); let r = 0;
    Q.forEach((q, i) => { M.setMatrixAt(i, q[1]); if (q[2]) M.setColorAt(i, q[2]); v.copy(S.center).applyMatrix4(q[1]); b.expandByPoint(v); r = Math.max(r, S.radius * q[1].getMaxScaleOnAxis()); }); G.boundingSphere = new THREE.Sphere(b.getCenter(new THREE.Vector3()), b.getSize(v).length() / 2 + r); g.add(M);
  }
}
const mat4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
/* La peinture d'une épave change d'une voiture à l'autre ; la rouille et les trous noirs restent. */
function wreckMat(n) {
  const m = scanMat(n, { roughness: .72, side: THREE.DoubleSide }), red = n === 'compacte' ? '1.0' : '0.0'; if (m.userData.casse) return m; m.userData.casse = true; m.customProgramCacheKey = () => 'epave' + red;
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `{ vec3 q = diffuseColor.rgb; float a = max(q.r, max(q.g, q.b)), b = min(q.r, min(q.g, q.b)), k = ${red} > 0.5 ? smoothstep(0.5, 0.72, (a - b) / max(a, 0.02)) * smoothstep(0.1, 0.3, a) : smoothstep(0.22, 0.5, a);
    #ifdef USE_COLOR
    diffuseColor.rgb = ${red} > 0.5 ? mix(q * 0.9, vec3(a) * vColor * 1.25, k) : q * mix(vec3(0.95), vColor, k);
    #endif
    }`); }; return m;
}
const EPAVES = [0xb8302a, 0x3f6f96, 0xcfcac0, 0x4d7a58, 0xd2a63a, 0x7d8a94, 0x9a4b2a, 0x5b7f8f, 0xe0d8c4, 0x8c3a44], FADED = [0xffffff, 0xf2d9b8, 0xc9dcc4, 0xf0c0a4, 0xb9cbe0, 0xe6e0d2];
function casseWrecks(g, P) {
  for (const n of ['berline', 'compacte', 'fourgon']) scan(n, q => { if (CAS.g !== g) return; casseMany(g, q.geo, wreckMat(n), P.W.filter(w => w[0] === n).map(([, x, y, z, a, sq, tip, t]) => [x, mat4(x, y, z, tip, -a, tip * .6, WREK, WREK * sq, WREK * (1.03 - (1 - sq) * .06)), new THREE.Color(n === 'compacte' ? EPAVES[Math.floor(t * EPAVES.length)] : FADED[Math.floor(t * FADED.length)]), z])); });
  scan('balle', q => { if (CAS.g !== g) return; casseMany(g, q.geo, scanMat('balle', { roughness: .7 }), P.B.map(([x, y, z, a, f, t, h]) => [x, mat4(x, y, z, f < 0 ? Math.PI : 0, -a, 0, BALK, BALK * (h === undefined ? .9 : h * .9), BALK * .98), new THREE.Color().setScalar(.82 + t * .42), z])); });
}

/* ---------- clôture, sol, pneus ---------- */
/* Des tôles ondulées dépareillées sur des poteaux, tout autour. Au nord, le nom de la maison peint à la main. */
function casseFence(g) {
  const R = seeded(404), T = [tintBatch(230), tintBatch(230)], PO = tintBatch(90), E = 430, L = 124, tone = [[0xffffff, 0xdcc4b0, 0xffe2cc, 0xc4a898], [0xffffff, 0xa9c0cc, 0xc6d2bc, 0xe8d2a4, 0xc0c6cc]];
  for (const [x0, z0, x1, z1] of [[-E, -E, WW + E, -E], [WW + E, -E, WW + E, WH + E], [WW + E, WH + E, -E, WH + E], [-E, WH + E, -E, -E]]) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.round(d / L), ux = (x1 - x0) / d, uz = (z1 - z0) / d, a = Math.atan2(uz, ux); for (let k = 0; k < n; k++) { const u = (k + .5) * d / n, x = x0 + ux * u, z = z0 + uz * u, b = R() < .56 ? 0 : 1, h = 236 + (R() - .5) * 34, C = tone[b]; T[b].add(x + uz * (k % 2 ? 4 : 0), soilY(track, x, z) + h / 2 - 12, z - ux * (k % 2 ? 4 : 0), d / n + 9, h, 3, a + (R() - .5) * .02, (R() - .5) * .035, 0, C[Math.floor(R() * C.length)], R()); if (k % 3 === 0) PO.add(x0 + ux * k * d / n - uz * 9, soilY(track, x, z) + 118, z0 + uz * k * d / n + ux * 9, 12, 262, 12, a, 0, 0, 0xb8a898, R()); } }
  g.add(T[0].mesh(real('tole.jpg', '#5a3022', { vertexColors: true, roughness: .74, side: THREE.DoubleSide })), T[1].mesh(real('bac.jpg', '#7d8080', { vertexColors: true, roughness: .5, metalness: .25, side: THREE.DoubleSide })), PO.mesh(real('rouille.jpg', '#6a3a22', { vertexColors: true, roughness: .8 })));
  const t = canvasTex(1024, 256, (c, W, H) => { c.fillStyle = '#e8dfc8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#b3261e'; c.lineWidth = 12; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#b3261e'; c.font = '900 168px "Arial Black", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CASSE AUTO', W / 2, H / 2 + 10, W - 90); const Q = seeded(5); c.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 900; k++) { const r = Q() * Q() * 15; c.fillStyle = Q() < .5 ? `rgba(110,58,28,${.15 + Q() * .5})` : `rgba(232,223,200,${Q() * .7})`; c.beginPath(); c.ellipse(Q() * W, Q() * H, r, r * (.4 + Q()), 0, 0, TAU); c.fill(); } for (let k = 0; k < 26; k++) { const x = Q() * W, l = 30 + Q() * 150, G = c.createLinearGradient(0, 0, 0, l); G.addColorStop(0, 'rgba(104,50,22,.55)'); G.addColorStop(1, 'rgba(104,50,22,0)'); c.fillStyle = G; c.fillRect(x, 0, 3 + Q() * 9, l); } });
  for (const x of [1900, 3400]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1180, 295), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(x, soilY(track, x, -E) + 222, -E + 16); m.material.userData.ownMap = x > 3000; g.add(own(m, true)); }
}
/* Des années d'huile de vidange : taches sombres sur la terre, et quelques-unes sur la piste. */
function casseOil(tr, g) {
  const t = canvasTex(256, 256, (c, W, H) => { const R = seeded(12); for (let k = 0; k < 46; k++) { const a = R() * TAU, d = R() * R() * 84, r = 10 + R() * 44, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, G = c.createRadialGradient(x, y, 0, x, y, Math.min(r, 124 - d)); G.addColorStop(0, `rgba(16,13,11,${.16 + R() * .2})`); G.addColorStop(.7, 'rgba(18,15,12,.1)'); G.addColorStop(1, 'rgba(18,15,12,0)'); c.fillStyle = G; c.fillRect(0, 0, W, H); } });
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .34, envMapIntensity: .7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.userData.ownMap = true; const R = seeded(77), L = [];
  for (let k = 0; k < 900 && L.length < 150; k++) { const x = R() * WW, z = R() * WH, r = 60 + R() * R() * 230, h = trackHit(tr, x, z), i = h.mi, on = h.m < 20; if (on && (L.length % 3 || Math.abs(tr.sy[i]) > .5 || tr.pipe[i] > 0 || tr.surf[i] !== SURF.dirt)) continue; if (tr.T && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].some(([p, q]) => Math.abs(soilY(tr, x + p * r, z + q * r)) > 1)) continue; L.push([x, mat4(x, 1.15, z, 0, R() * 6, 0, on ? r * .6 : r, 1, (on ? .6 : 1) * r * (.6 + R() * .4)), null, z]); }
  const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); casseMany(g, q, m, L, false); g.children.forEach(o => { if (o.material === m) o.renderOrder = -1; });
}
/* Des pneus : en piles à l'extérieur des virages, et quelques-uns oubliés. */
function casseTyres(tr, g, P) {
  const geo = lathe([[31, -16], [50, -20], [60, -9], [60, 9], [50, 20], [31, 16], [27, 0], [31, -16]], 12), R = seeded(909), L = [], pile = (x, z, n) => { for (let k = 0; k < n; k++) L.push([x, mat4(x + (R() - .5) * 13, 19 + k * 37, z + (R() - .5) * 13, (R() - .5) * .08, R() * 6, (R() - .5) * .08, 1, 1, 1), new THREE.Color().setScalar(.8 + R() * .5), z]); };
  for (let i = 0; i < tr.N; i += 7) { const b = bendAt(tr, i); if (Math.abs(b) < 1 / 1300 || Math.abs(tr.sy[i]) > 1) continue; const w = -(tr.half[i] + 86) * Math.sign(b), x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (R() < .24 || !openGround(tr, x, z, 62) || P.W.concat(P.B.map(q => [0, q[0], 0, q[2]])).some(q => Math.hypot(q[1] - x, q[3] - z) < 190 && !(Math.abs(q[1] - x) > 470))) continue; pile(x, z, casseHigh(tr, x, z, 60) > 260 ? 2 + Math.floor(R() * 4) : 1 + Math.floor(R() * 2)); }
  for (let k = 0; k < 700 && L.length < 230; k++) { const x = R() * WW, z = -120 + R() * (WH + 240); if (!openGround(tr, x, z, 74) || P.taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 90)) continue; const D = tr.LY.dog; if (D && Math.hypot(D.x - x, D.z - z) < D.r + 90) continue; pile(x, z, R() < .6 ? 1 : 3); }
  casseMany(g, geo, matCache.pneuM || (matCache.pneuM = new THREE.MeshStandardMaterial({ color: 0x2b2b2d, roughness: .92, side: THREE.DoubleSide })), L);
}
/* La pelle à aimant, juchée sur son tas de ferraille ; une voiture se balance sous l'aimant. */
function casseCrane(g, P) {
  const C = P.CR, K = 2.75, H = 150, n = 30, m = 9, pos = [], uv = [], idx = [], R = seeded(31); for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const a = k / n * TAU, f = j / m, e = Math.max(0, 1 - f * f * f * 1.02), w = 1 + .12 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 7), x = Math.cos(a) * 520 * f * w, z = Math.sin(a) * 250 * f * w, y = j === m ? -6 : H * Math.min(1, e * 1.7) + (f > .55 ? (R() - .5) * 26 : 0); pos.push(C.x + 160 + x, y, C.z + z); uv.push(x / 260, z / 260 + y / 260); if (j && k) { const q = j * (n + 1) + k; idx.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); g.add(own(new THREE.Mesh(G, real('ferraille.jpg', '#7a6a60', { roughness: .8, side: THREE.DoubleSide })), true));
  const o = scanMesh('grue', 0, { roughness: .6 }); o.userData.keepGeo = true; o.scale.setScalar(K); o.position.set(C.x, H + .595 * 222 * K - 6, C.z); g.add(o); const h = CAS.hung = new THREE.Group(); h.position.set(C.x - .81 * 222 * K, H + .2 * 222 * K - 4, C.z); g.add(h);
  const c = new THREE.Mesh(new THREE.BufferGeometry(), wreckMat('berline')); scan('berline', q => { c.geometry = q.geo; }); c.userData.keepGeo = true; c.scale.set(WREK * .92, WREK * .92, WREK * .92); c.position.y = -.285 * 222 * WREK * .92; c.castShadow = true; h.add(c);
}

/* ---------- le doberman ----------
   Le modèle est une statue ; on lui donne ici un squelette : [parent, x, hauteur, avancée] dans les unités du modèle (pattes à -0,82). */
const DOGK = 142, BONES = { hanche: [null, 0, .1, -.55], torse: ['hanche', 0, .1, .2], cou: ['torse', 0, .2, .42], tete: ['cou', 0, .5, .58], gueule: ['tete', 0, .47, .67], queue: ['hanche', 0, .28, -.72], avG: ['torse', .15, -.12, .38], avG2: ['avG', .15, -.55, .39], avD: ['torse', -.15, -.12, .38], avD2: ['avD', -.15, -.55, .39], arG: ['hanche', .17, 0, -.6], arG2: ['arG', .17, -.27, -.52], arG3: ['arG2', .17, -.5, -.85], arD: ['hanche', -.17, 0, -.6], arD2: ['arD', -.17, -.27, -.52], arD3: ['arD2', -.17, -.5, -.85] }, BONE = Object.keys(BONES);
const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* À quels os tient chaque point de la peau ? */
function dogSkin(src) {
  const P = src.attributes.position, n = P.count, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (const a of ['normal', 'uv']) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i) / 222, z = P.getZ(i) / 222, W = {}, S = x > 0 ? 'G' : 'D', ax = Math.abs(x); let y = P.getY(i) / 222; if (ax < .075 && z < -.28 && z > -.66) y = Math.max(y, -.38 - z * .6); let left = 1; const give = (b, w) => { w *= left; if (w > 0) { W[b] = (W[b] || 0) + w; left -= w; } };
    const fr = sst(-.12, -.3, y) * sst(.13, .23, z) * (1 - sst(.62, .72, z)) * sst(.015, .08, ax), hd = sst(.14, -.16, y) * sst(-.28, -.42, z) * sst(.02, .09, ax), t = (y - .2) * .7 + (z - .42) * .72, nk = z > .2 && y > -.05 ? sst(-.05, .1, t) : 0, hh = nk > .5 ? sst(.2, .33, t) : 0;
    if (hh) give('gueule', hh * sst(.475, .45, y) * sst(.62, .69, z)); give('tete', hh); give('cou', nk); give('queue', sst(-.68, -.76, z) * sst(.18, .27, y)); if (fr) { const l = sst(-.48, -.6, y); give('av' + S + '2', fr * l); give('av' + S, fr); } if (hd) { give('ar' + S + '3', hd * sst(-.44, -.56, y)); give('ar' + S + '2', hd * sst(-.2, -.34, y)); give('ar' + S, hd); } give('torse', sst(-.28, .16, z)); give('hanche', 1);
    const L = Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((v, q) => v + q[1], 0); L.forEach(([b, w], k) => { si[4 * i + k] = BONE.indexOf(b); sw[4 * i + k] = w / s; }); pos[3 * i] = x * DOGK; pos[3 * i + 1] = (y + .825) * DOGK; pos[3 * i + 2] = z * DOGK;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
}
function dogBody(tr, g) {
  scan('chien', q => {
    if (CAS.g !== g) return; const D = CAS.dog, geo = D && (CAS.skin || (CAS.skin = dogSkin(q.geo))), B = {}, L = []; if (!D) return; for (const n of BONE) { const [p, x, y, z] = BONES[n], b = B[n] = new THREE.Bone(), o = p ? BONES[p] : [0, 0, -.825, 0]; b.position.set((x - o[1]) * DOGK, (y - o[2]) * DOGK, (z - o[3]) * DOGK); b.rotation.order = 'YXZ'; if (p) B[p].add(b); L.push(b); }
    const m = matCache.dogM || (matCache.dogM = dryMat(new THREE.MeshStandardMaterial({ map: q.map, skinning: true, roughness: .42, envMapIntensity: .8 }))), M = new THREE.SkinnedMesh(geo, m); M.add(B.hanche); M.updateMatrixWorld(true); M.bind(new THREE.Skeleton(L), new THREE.Matrix4()); M.frustumCulled = false; M.castShadow = M.receiveShadow = true; M.userData.keepGeo = true; D.B = B; D.root = new THREE.Group(); D.root.add(M); g.add(D.root); D.base = B.hanche.position.clone(); dogPose(D, 0);
  });
}
/* La niche, le piquet, la chaîne, la gamelle, et sur le sol la limite de la chaîne, tracée à la bombe par le patron : au-delà, on est tranquille. */
function dogYard(tr, g) {
  const Y = tr.LY.dog, R = seeded(66), W = tintBatch(), T = tintBatch(200), nx = Y.x, nz = Y.z + 250, w = 250, l = 270, h = 176; const D = CAS.dog = { Y, m: 'dodo', t: 0, k: 0, x: Y.x, z: Y.z + 60, a: -Math.PI / 2, v: 0, y: 0, cd: 0, ph: 0, bark: 9, fur: 0, pose: {}, look: 0, who: null, out: 0 };
  for (let k = 0; k < 7; k++) { const y = (k + .5) * h / 7; for (const s of [-1, 1]) W.add(nx + s * w / 2, y, nz, 7, h / 7 - 1.5, l, 0, 0, 0, WOODS[k % 5], R()); W.add(nx, y, nz + l / 2, w, h / 7 - 1.5, 7, 0, 0, 0, WOODS[(k + 2) % 5], R()); if (k > 4) W.add(nx, y, nz - l / 2, w, h / 7 - 1.5, 7, 0, 0, 0, WOODS[(k + 1) % 5], R()); else for (const s of [-1, 1]) W.add(nx + s * (w / 2 - 30), y, nz - l / 2, 60, h / 7 - 1.5, 7, 0, 0, 0, WOODS[(k + 3) % 5], R()); }
  W.add(nx, 4, nz, w, 7, l, 0, 0, 0, 0xa08a70, .3); for (const s of [-1, 1]) T.add(nx + s * w * .29, h + 42, nz - 8, w * .74, 4, l + 70, 0, -s * .55, 0, s > 0 ? 0xffffff : 0xe0c8b4, .2 + s * .1); for (const e of [-1, 1]) for (let k = 0; k < 4; k++) W.add(nx, h + 10 + k * 19, nz + e * (l / 2 - 1), w * (1 - k * .24), 18, 6, 0, 0, 0, WOODS[k], R());
  g.add(W.mesh(briMats().wood), T.mesh(real('tole.jpg', '#5a3022', { vertexColors: true, roughness: .74, side: THREE.DoubleSide })));
  const st = pbr(0x6d6a66, .45, .7), pole = put(g, new THREE.CylinderGeometry(7, 8, 60, 12), st, Y.x, 28, Y.z); pole.userData.own = true; const bowl = own(new THREE.Mesh(lathe([[0, 5], [22, 5], [26, 18], [29, 18], [33, 0]], 28), pbr(0xa9adb2, .3, .85)), true); bowl.position.set(nx + 185, 1, nz - 110); g.add(bowl);
  const bone = pbr(0xe6dcc6, .7, 0); for (const [x, z, a] of [[nx - 170, nz - 150, .5], [nx + 90, nz - 210, 2.1]]) { const b = new THREE.Group(); const c = own(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 44, 10), bone), true); c.rotation.z = Math.PI / 2; b.add(c); for (const s of [-1, 1]) for (const e of [-1, 1]) { const q = own(new THREE.Mesh(new THREE.SphereGeometry(8, 12, 9), bone), true); q.position.set(s * 24, 0, e * 6.4); b.add(q); } b.position.set(x, 7, z); b.rotation.y = a; g.add(b); }
  // terre battue par ses allées et venues, et le trait de peinture
  const r = Y.r, t = canvasTex(1024, 1024, (c, S) => { const Q = seeded(8), G = c.createRadialGradient(512, 512, 60, 512, 512, 496); G.addColorStop(0, 'rgba(46,34,24,.62)'); G.addColorStop(.72, 'rgba(46,34,24,.4)'); G.addColorStop(.92, 'rgba(40,29,20,.55)'); G.addColorStop(1, 'rgba(40,29,20,0)'); c.fillStyle = G; c.fillRect(0, 0, S, S); c.lineCap = 'round'; for (let k = 0; k < 420; k++) { const a = Q() * TAU, d = 90 + Math.sqrt(Q()) * 380, x = 512 + Math.cos(a) * d, y = 512 + Math.sin(a) * d, b = a + (Q() - .5) * .9; c.strokeStyle = Q() < .5 ? 'rgba(22,15,10,.34)' : 'rgba(168,140,108,.26)'; c.lineWidth = 1.5; for (let q = -1; q < 2; q++) { c.beginPath(); c.moveTo(x + q * 5, y); c.lineTo(x + q * 5 + Math.cos(b) * 22, y + Math.sin(b) * 22); c.stroke(); } }
    c.strokeStyle = '#f2c21c'; c.lineWidth = 17; c.lineCap = 'butt'; c.setLineDash([62, 34]); c.beginPath(); c.arc(512, 512, 486, 0, TAU); c.stroke(); c.setLineDash([]); c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 3600; k++) { const a = Q() * TAU, d = 474 + Q() * 26; c.fillStyle = `rgba(0,0,0,${.2 + Q() * .6})`; c.beginPath(); c.ellipse(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, 1 + Q() * Q() * 9, 1 + Q() * 3, a, 0, TAU); c.fill(); } });
  const m = flatMesh(t, r * 2 * 512 / 486, r * 2 * 512 / 486, Y.x, Y.z, 0, 1.5); m.material.userData.ownMap = true; m.material.depthWrite = false; dryMat(m.material); m.receiveShadow = true; m.renderOrder = -1; g.add(m);
  // panneau : une tête de chien, pas besoin de mots
  const s = canvasTex(256, 232, (c, S, H) => { const tri = (d, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(128, 8 + d * 2); c.lineTo(250 - d * 1.75, 224 - d); c.lineTo(6 + d * 1.75, 224 - d); c.closePath(); c.fill(); }; c.fillStyle = '#1c1b19'; c.lineJoin = 'round'; tri(0, '#1c1b19'); tri(11, '#f2c21c'); c.fillStyle = '#1c1b19'; c.beginPath(); c.moveTo(98, 212); c.lineTo(92, 170); c.lineTo(66, 178); c.lineTo(58, 168); c.lineTo(84, 158); c.lineTo(60, 156); c.lineTo(56, 142); c.lineTo(92, 124); c.lineTo(112, 112); c.lineTo(116, 78); c.lineTo(134, 104); c.lineTo(142, 84); c.lineTo(152, 114); c.lineTo(166, 150); c.lineTo(182, 212); c.closePath(); c.fill(); c.fillStyle = '#f2c21c'; c.beginPath(); c.ellipse(108, 128, 5, 3.4, .3, 0, TAU); c.fill(); for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(64 + k * 7, 157); c.lineTo(70 + k * 7, 157); c.lineTo(67 + k * 7, 164); c.fill(); } });
  for (const [x, a] of [[Y.x + 470, .5], [Y.x - 560, -.5]]) { let z = 0; { const i = nearestOn(tr, x, Y.z - 470, 0).i; z = tr.sz[i] + tr.half[i] + 46; } const q = own(new THREE.Mesh(new THREE.PlaneGeometry(132, 120), new THREE.MeshStandardMaterial({ map: s, alphaTest: .5, transparent: false, side: THREE.DoubleSide, roughness: .5 })), true); q.position.set(x, 150, z); q.rotation.y = Math.PI + a; if (a > 0) q.material.userData.ownMap = true; g.add(q); const p = put(g, new THREE.CylinderGeometry(3.4, 3.4, 190, 8), st, x, 95, z + 3); p.userData.own = true; }
  D.links = own(new THREE.InstancedMesh(new THREE.TorusGeometry(6.2, 1.9, 6, 12), pbr(0x8d8b88, .35, .85), 44), true); D.links.frustumCulled = false; g.add(D.links);
  // réveillé, il met le sol en alerte : une lueur rouge le suit et bat plus vite quand il charge
  { const t = canvasTex(256, 256, c => { const G = c.createRadialGradient(128, 128, 10, 128, 128, 126); G.addColorStop(0, 'rgba(255,40,24,.95)'); G.addColorStop(.45, 'rgba(255,26,16,.5)'); G.addColorStop(1, 'rgba(255,16,10,0)'); c.fillStyle = G; c.fillRect(0, 0, 256, 256); }), q = own(new THREE.Mesh(new THREE.PlaneGeometry(430, 430), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })), true); q.material.userData.ownMap = true; q.rotation.x = -Math.PI / 2; q.renderOrder = 1; q.visible = false; D.glow = q; D.gk = 0; g.add(q); }
  casseSounds();
}

/* ---------- ce que fait le chien ---------- */
function resetDog() { const D = CAS.dog; if (D) Object.assign(D, { m: 'dodo', t: 0, x: D.Y.x, z: D.Y.z + 60, a: -Math.PI / 2, v: 0, vx: 0, vz: 0, cd: 0, bark: 9, who: null }); }
/* Longueur utile : le collier ne va pas plus loin que la chaîne, la gueule dépasse un peu. */
const DOGR = Y => Y.r - 78;
/* Une explosion près de lui : il file dans sa niche. */
function dogScare(x, z, r) { const D = CAS.dog; if (!D || !CAS.g || Math.hypot(D.x - x, D.z - z) > r) return; D.m = 'peur'; D.t = 0; D.who = null; dogShout('ouaf3', .7, 1.55); }
function stepDog(dt) {
  const D = CAS.dog; if (!D || track.def.deco !== 'casse' || !D.B) return; const Y = D.Y, R = DOGR(Y), rest = { x: Y.x, z: Y.z + 60 }; D.t += dt; D.cd -= dt; D.bark += dt;
  // quelle voiture l'intéresse : la plus proche, parmi celles qui arrivent
  let who = null, bd = 1e9; for (const c of cars) { if (c.out || c.parked || c.dead > 0 || c.carry || c.finished && !c.auto || c.y > 150 || c.ghost || simTime < (c.dogT || 0)) continue; const lx = c.x + c.vx * .35, lz = c.z + c.vz * .35, d = Math.min(Math.hypot(c.x - Y.x, c.z - Y.z), Math.hypot(lx - Y.x, lz - Y.z)); if (d < bd && trackSide(c)) { bd = d; who = c; } }
  if (gstate === 'countdown') who = null; const near = who && bd < Y.wake; let to = null, top = 0, face = null;
  if (D.m === 'dodo') { if (near && D.t > .4) { D.m = 'guet'; D.t = 0; dogShout('grogne', .75, 1); } }
  else if (D.m === 'guet') {
    to = rest; top = 300; if (near) face = who; if (near && D.t > .3 && D.bark > .62) dogBark(D); if (!near && D.t > 4) { D.m = 'dodo'; D.t = 0; } else if (near) D.t = Math.min(D.t, 3);
    if (near && D.t > .28 && D.cd <= 0) { const T = dogMeet(who, D, R); if (T) { D.m = 'charge'; D.t = 0; D.who = who; dogShout('ouaf1', .9, .92); D.bark = 0; } else if (bd < Y.r + 330) { D.m = 'tire'; D.t = -.35; D.bark = .2; dogShout('ouaf1', .9, .92); } }      // hors d'atteinte : il bondit quand même, et la chaîne le retient
  } else if (D.m === 'charge') {
    const c = D.who, T = c && !c.out && c.dead <= 0 && dogMeet(c, D, R + 40); if (!T || D.t > 1.7) { D.m = 'tire'; D.t = 0; dogShout('chaine', .8, 1); }
    else { to = T; top = 1020; face = c; const mx = D.x + Math.cos(D.a) * 96, mz = D.z + Math.sin(D.a) * 96; if (c.y - c.gy < 40 && Math.hypot(c.x - mx, c.z - mz) < 74 && Math.hypot(c.x - Y.x, c.z - Y.z) < Y.r + 34) dogBite(D, c); }
  } else if (D.m === 'mord') { const c = D.who; if (c && c.dead <= 0 && D.t < .55 && Math.hypot(c.x - D.x, c.z - D.z) < 230) { face = c; const d = Math.hypot(c.x - D.x, c.z - D.z) || 1; to = { x: c.x - (c.x - D.x) / d * 100, z: c.z - (c.z - D.z) / d * 100 }; top = 420; } else { D.m = 'tire'; D.t = 0; D.cd = .9; } }
  else if (D.m === 'tire') {                      // au bout de sa chaîne, il aboie après celui qui s'en va
    if (near) { face = who; const d = bd || 1, u = R / Math.max(d, 1); to = { x: Y.x + (who.x - Y.x) * u, z: Math.min(Y.z + 60, Y.z + (who.z - Y.z) * u) }; top = 860; const T = D.cd <= 0 && dogMeet(who, D, R); if (T) { D.m = 'charge'; D.t = 0; D.who = who; } } if (D.bark > .5) dogBark(D); if (D.t > (near ? .9 : .5)) { D.m = 'guet'; D.t = 0; D.cd = Math.max(D.cd, .25); }
  } else if (D.m === 'peur') { to = { x: Y.x, z: Y.z + 235 }; top = 700; if (D.t > 4.5) { D.m = 'guet'; D.t = 1; D.cd = .5; } }
  // la course : il accélère fort, ralentit en arrivant, et la chaîne l'arrête net
  let vx = 0, vz = 0; if (to) { const dx = to.x - D.x, dz = to.z - D.z, d = Math.hypot(dx, dz), v = Math.min(top, d * 9); if (d > 6) { vx = dx / d * v; vz = dz / d * v; } } const k = 1 - Math.exp(-dt * (D.m === 'charge' ? 11 : 8)); D.vx = (D.vx || 0) + (vx - (D.vx || 0)) * k; D.vz = (D.vz || 0) + (vz - (D.vz || 0)) * k; D.x += D.vx * dt; D.z += D.vz * dt; D.v = Math.hypot(D.vx, D.vz);
  { const dx = D.x - Y.x, dz = D.z - Y.z, d = Math.hypot(dx, dz); D.taut = d > R - 6; if (d > R) { D.x = Y.x + dx / d * R; D.z = Y.z + dz / d * R; if ((D.m === 'charge' || D.m === 'tire') && D.v > 420 && D.bark > .3 && !D.snap) { D.snap = 1; dogShout('chaine', .8, 1.1); } } else D.snap = 0; }
  const want = face && (D.m !== 'guet' || D.v < 60) ? Math.atan2(face.z + face.vz * .08 - D.z, face.x + face.vx * .08 - D.x) : D.v > 40 ? Math.atan2(D.vz, D.vx) : D.m === 'dodo' || D.m === 'peur' ? -Math.PI / 2 : D.a, tn = 11 * dt; D.a += clamp(wrapPi(want - D.a), -tn, tn);
}
/* Est-elle sur la ligne droite du chien (et pas sur la piste d'à côté) ? */
function trackSide(c) { const Y = CAS.dog.Y; return !c.cut && c.z < Y.z + 40 && c.z > Y.z - 860; }
/* Où l'attraper ? Le point de sa route qu'il peut atteindre à temps sans dépasser la chaîne ; rien si elle passe trop loin. */
function dogMeet(c, D, R) {
  const Y = D.Y; for (let t = .04; t < .75; t += .07) { const x = c.x + c.vx * t, z = c.z + c.vz * t, d = Math.hypot(x - Y.x, z - Y.z); if (d > R + 92) continue; const dx = x - D.x, dz = z - D.z, l = Math.hypot(dx, dz) || 1; if (l - 100 > 930 * t + 60) continue; const u = Math.max(0, l - 96) / l, px = D.x + dx * u, pz = D.z + dz * u; return { x: px, z: pz }; } return null;
}
function dogBite(D, c) {
  D.m = 'mord'; D.t = 0; c.dogT = simTime + 3.2; dogShout('mord', 1, 1); dogShout('grogne', .8, 1.25); if (c.net) return; const mx = c.x + (D.x - c.x) * .3, mz = c.z + (D.z - c.z) * .3;
  if (c.inv > 0) return; if (c.shield > 0) { damageCar(c, 8, mx, mz); return; }      // le bouclier lui casse les dents
  const fast = c.boost > 0; if (c.uA !== 0) damageCar(c, fast ? 5 : 10, mx, mz); if (c.dead > 0) return; if (c.human) { shake = Math.max(shake, .3); sfx.crash && sfx.crash(); } for (let k = 0; k < 7; k++) clod(mx + rnd(20), c.y + 26, mz + rnd(20), rnd(260), 120 + Math.random() * 200, rnd(260), 2 + Math.random() * 3, .8, k & 1 ? 0x2a2a2c : 0x8d8b88, 700); say(c, 'croc'); if (!fast) c.bitT = .5;      // en plein boost, il ne peut pas la retenir
}
/* La voiture mordue : retenue une demi-seconde, secouée, puis relâchée vers le milieu de la piste. */
function bittenCar(c, dt) {
  if (!(c.bitT > 0)) return; const D = CAS.dog; c.bitT -= dt; if (!D || c.dead > 0) { c.bitT = 0; return; } const k = Math.exp(-dt * 8.5); c.vx *= k; c.vz *= k; c.a += Math.sin(simTime * 42) * dt * 4.2; if (c.bitT <= 0) { const d = Math.hypot(c.x - D.x, c.z - D.z) || 1; c.vx += (c.x - D.x) / d * 150; c.vz += (c.z - D.z) / d * 150; }
}
/* L'ordinateur connaît le chien : il se range de l'autre côté. De temps en temps, il l'oublie. */
function aiDog(tr, c, want) {
  const Y = tr.LY.dog, i = (c.prog + 26) % tr.N, d = Math.hypot(tr.sx[i] - Y.x, tr.sz[i] - Y.z), e = Math.hypot(c.x - Y.x, c.z - Y.z); if (Math.min(d, e) > Y.r + 420 || tr.sz[c.prog] > Y.z) { c.aiDog = undefined; return want; } if (c.aiDog === undefined) c.aiDog = Math.random() < .16 * lvl().err; return c.aiDog ? want : Math.max(want, 66 + (c.id % 3) * 14);
}

/* ---------- sons ---------- */
function casseSounds() {
  if (CAS.snd || !actx) return; CAS.snd = true; const s = document.createElement('script'); s.src = 'js/gens/chien.js'; s.onerror = () => s.remove();
  s.onload = () => { s.remove(); for (const k of Object.keys(CHIEN_MP3)) { const b = atob(CHIEN_MP3[k]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); actx.decodeAudioData(a.buffer, B => { SND['c_' + k] = B; }, () => {}); } }; document.head.appendChild(s);
}
/* Un son du chien : d'autant plus fort que la voiture d'un joueur est près. */
function dogShout(name, vol, rate) {
  const D = CAS.dog; if (!D || gstate === 'menu') return; let v = 0; for (const c of cars) if (c.human) v = Math.max(v, 1 - Math.hypot(c.x - D.x, c.z - D.z) / 1500); if (v <= .02) return; if (!CAS.snd) { casseSounds(); return; }
  const B = SND['c_' + name]; if (!audible() || !B) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = B; s.playbackRate.value = (rate || 1) * (.94 + Math.random() * .12); g.gain.value = vol * 1.5 * v * v; s.connect(g); g.connect(masterGain); s.start();
}
function dogBark(D) { D.bark = -Math.random() * .22; dogShout('ouaf' + (1 + Math.floor(Math.random() * 3)), .95, 1); }

/* ---------- les gestes ---------- */
/* Attitudes : angles des os (en avant = négatif pour une patte, positif = tête qui baisse), hauteur et assiette du corps. */
const POSES = {
  debout: { y: 0, p: 0, cou: 0, tete: 0, gueule: -.4, avG: 0, avG2: 0, arG: 0, arG2: 0, arG3: 0, queue: .1 },
  dodo: { y: -.542, p: 0, cou: .88, tete: -.32, gueule: -.43, avG: -1.2, avG2: -.36, arG: -1.1, arG2: 1.35, arG3: -1.65, queue: .7 },
  guet: { y: -.02, p: -.03, cou: -.06, tete: .1, gueule: -.26, avG: .03, avG2: 0, arG: .07, arG2: 0, arG3: 0, queue: -.35 },
  tire: { y: -.03, p: -.44, cou: .4, tete: .34, gueule: -.2, avG: -.35, avG2: .75, arG: .32, arG2: .16, arG3: .02, queue: -.3 },
  mord: { y: -.1, p: .3, cou: .82, tete: -.42, gueule: -.36, avG: -1.35, avG2: 1.65, arG: -.24, arG2: 0, arG3: -.05, queue: -.5 },
  course: { y: -.04, p: .02, cou: .44, tete: .08, gueule: -.2, avG: 0, avG2: 0, arG: 0, arG2: 0, arG3: 0, queue: .35 },
};
function dogPose(D, dt) {
  const B = D.B, V = D.pose, run = clamp((D.v - 90) / 260, 0, 1), walk = clamp(D.v / 90, 0, 1), up = D.taut && (D.m === 'tire' || D.m === 'charge') && D.v < 260, T = POSES[D.m === 'dodo' ? 'dodo' : D.m === 'mord' ? 'mord' : up ? 'tire' : run > .4 ? 'course' : D.m === 'guet' || D.m === 'tire' || D.m === 'charge' ? 'guet' : 'debout'], k = dt ? 1 - Math.exp(-dt * (D.m === 'dodo' ? 5 : 15)) : 1; for (const n in T) V[n] = (V[n] || 0) + (T[n] - (V[n] || 0)) * k;
  D.ph += dt * (6 + D.v * .0225); const w = D.ph, gal = run, amp = (.42 + .5 * gal) * walk, bk = D.bark < .24 && D.bark > -.22 ? Math.max(0, Math.sin(clamp((D.bark + .22 - (D.bark < 0 ? .22 : 0)) / .24, 0, 1) * Math.PI)) : 0, t = simTime, sh = D.m === 'mord' ? Math.sin(t * 34) : 0, br = Math.sin(t * (D.m === 'dodo' ? 1.7 : 5.2)) * .5 + .5;
  // galop : les deux pattes de devant puis les deux de derrière, à peine décalées ; au pas, en diagonale
  const F = (b, s) => { const o = gal > .5 ? (s > 0 ? 0 : .55) + (b ? Math.PI * .95 : 0) : (s > 0 ? 0 : Math.PI) + (b ? Math.PI * .5 : 0), q = Math.sin(w + o), lift = Math.max(0, Math.cos(w + o)); return [q * amp, lift * walk * (.7 + .7 * gal)]; };
  for (const [S, s] of [['G', 1], ['D', -1]]) { const [f, fl] = F(0, s), [h, hl] = F(1, s), paw = up ? Math.sin(t * 15 + (s > 0 ? 0 : 2)) * .3 : 0; B['av' + S].rotation.x = V.avG - f - fl * .3 + paw; B['av' + S + '2'].rotation.x = V.avG2 + fl * 1.05 + Math.abs(paw) * .6; B['ar' + S].rotation.x = V.arG - h * .95 - hl * .35; B['ar' + S + '2'].rotation.x = V.arG2 + hl * .95; B['ar' + S + '3'].rotation.x = V.arG3 - hl * .8 + h * .25; }
  const hop = gal * Math.abs(Math.sin(w * .5 + .6)) * .11, flex = gal * Math.sin(w + .4) * .13; B.hanche.position.set(0, D.base.y + (V.y + hop + (D.m === 'dodo' ? br * .008 : 0) + bk * .03) * DOGK, D.base.z); B.hanche.rotation.set(V.p + flex, 0, 0); B.torse.rotation.x = -flex * 1.7 - bk * .05; B.torse.scale.setScalar(1 + (D.m === 'dodo' ? .012 : .008) * br);
  if (up || D.m === 'mord') for (const S of ['G', 'D']) B['ar' + S].rotation.x -= V.p; B.cou.rotation.set(V.cou - bk * .3 + flex * .6 - hop, sh * .34, 0); B.tete.rotation.set(V.tete + bk * .12 - flex * .4, sh * .3, sh * .18); B.gueule.rotation.x = Math.min(.1, V.gueule + bk * .5 + (D.m === 'charge' ? .18 : 0) + (D.m === 'guet' && !bk ? .02 * Math.sin(t * 40) : 0)); B.queue.rotation.set(V.queue, Math.sin(t * (D.m === 'dodo' ? 1 : 13)) * (D.m === 'dodo' ? .05 : .22), 0);
}
/* À chaque image : le chien, sa chaîne, la voiture sous l'aimant. */
function syncCasse(tr, dt) {
  if (tr.def.deco !== 'casse' || !CAS.g) return; if (CAS.hung) { const h = CAS.hung; h.rotation.set(Math.sin(lifeT * .9) * .05, .5 + Math.sin(lifeT * .23) * .35, Math.sin(lifeT * .74 + 1) * .06); }
  const D = CAS.dog; if (!D || !D.root) return; const Y = D.Y, on = views.some(V => Math.hypot(V.cam.position.x - D.x, V.cam.position.z - D.z) < 4200); D.root.visible = D.links.visible = on; if (!on) { D.glow.visible = false; return; }
  { const w = { guet: .5, charge: 1, tire: .8, mord: 1 }[D.m] || 0, G = D.glow; D.gk += (w - D.gk) * Math.min(1, dt * 9); G.visible = D.gk > .02; if (G.visible) { G.position.set(D.x, 3, D.z); G.material.opacity = D.gk * (calm() ? .8 : .72 + .28 * Math.sin(simTime * (w === 1 ? 26 : 11))); G.scale.setScalar(.8 + .35 * D.gk); } }
  dogPose(D, Math.min(dt, .05));
  // il saute par-dessus la bordure
  const u = (D.z - (Y.z - 200)) / 78, hop = D.v > 80 ? 62 * Math.exp(-u * u) : 14 * Math.exp(-u * u); D.root.position.set(D.x, hop, D.z); D.root.rotation.y = Math.PI / 2 - D.a; D.root.updateMatrixWorld(true);
  const C = _s.set(0, .15 * DOGK - (.2 * DOGK), (.6 - .42) * DOGK).applyMatrix4(D.B.cou.matrixWorld), n = D.links.count, x0 = Y.x, z0 = Y.z, y0 = 46, dx = C.x - x0, dz = C.z - z0, d = Math.hypot(dx, dz), full = Y.r - 60, slack = clamp(1 - d / full, 0, 1), ux = d > 1 ? dx / d : 1, uz = d > 1 ? dz / d : 0, cx = C.x, cy = C.y, cz = C.z; let px = x0, py = y0, pz = z0; const P = [];
  for (let k = 0; k <= n; k++) { const f = k / n, sag = (18 + 340 * Math.sqrt(slack)) * f * (1 - f) * 2, wig = Math.sin(f * 9.4) * 74 * Math.sqrt(slack) * Math.sin(f * Math.PI); P.push([x0 + (cx - x0) * f - uz * wig, Math.max(2.4, y0 + (cy - y0) * f - sag), z0 + (cz - z0) * f + ux * wig]); }
  for (let k = 0; k < n; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; _q.setFromUnitVectors(_xx, _yy.set((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l)); if (k & 1) _q.multiply(_q90); D.links.setMatrixAt(k, _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _cs.set(Math.max(.75, l / 10.4), .72, 1))); } D.links.instanceMatrix.needsUpdate = true;
}
const _xx = new THREE.Vector3(1, 0, 0), _yy = new THREE.Vector3(), _cs = new THREE.Vector3(), _q90 = new THREE.Quaternion().setFromAxisAngle(_xx, Math.PI / 2);
