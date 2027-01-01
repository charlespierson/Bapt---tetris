'use strict';
/* Ce qui donne son caractère à chaque circuit : les immeubles de la ville, les haies du jardin, le phare de la plage, le pont de conteneurs de la casse.
   lieuPlan dit d'abord où ils se trouvent, pour que rien ne pousse dessous ; buildLieu les construit. */
const SITE = { flat: [] };

/* Emplacements pris : rectangles [x, z, demi-longueur, demi-largeur, cos, sin]. */
function lieuPlan(tr) {
  if (tr.pris) return tr.pris; const L = tr.pris = [], box = (x, z, hl, hw, a) => L.push([x, z, hl, hw, Math.cos(a || 0), Math.sin(a || 0)]), LY = tr.LY;
  for (const b of LY.blocs || []) box((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[1] - b[0]) / 2, (b[3] - b[2]) / 2);
  tr.gares = LY.town ? gares(tr) : []; for (const g of tr.gares) box(g.x, g.z, g.hl, g.hw, g.a);
  if (LY.phare) box(LY.phare[0], LY.phare[1], 250, 250); for (const c of LY.caisses || []) box(c[0], c[1], (c[5] || 600) + 20, (c[6] || 244) + 16, c[2] * Math.PI / 180); return L;
}
/* (x, z) tombe-t-il sur un de ces emplacements, à m près ? */
function pris(tr, x, z, m) { for (const q of lieuPlan(tr)) { const dx = x - q[0], dz = z - q[1]; if (Math.abs(dx * q[4] + dz * q[5]) < q[2] + m && Math.abs(-dx * q[5] + dz * q[4]) < q[3] + m) return true; } return false; }
function buildLieu(tr) {
  SITE.flat = []; if (tr.arena || !tr.T) return; lieuPlan(tr); if (tr.LY.town) buildTown(tr); if (tr.LY.phare) buildPhare(tr); if (tr.LY.caisses) buildCaisses(tr);
}
/* Vue de dessus : les immeubles s'aplatissent, pour ne jamais cacher la route. */
function lieuView(top) { for (const o of SITE.flat) o.scale.y = top ? o.userData.low : 1; }

/* ---------- murs d'images ---------- */
/* Des murs verticaux où l'image garde sa taille : (x0, z0) → (x1, z1), vu de dehors de gauche à droite ; de y0 à y1. tw, th : taille d'un carreau d'image ; v0 : où commence l'image, en bas. */
function wallBatch() {
  const P = [], N = [], U = [], C = [], I = [], col = new THREE.Color(); return { n: 0,
    wall(x0, z0, x1, z1, y0, y1, tw, th, v0, hex, u0) { const b = P.length / 3, l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, k = Math.max(1, Math.round(l / tw * 2)) / 2, u = u0 || 0; col.set(hex || 0xffffff); P.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0); for (let q = 0; q < 4; q++) { N.push(nx, 0, nz); C.push(col.r, col.g, col.b); } const va = v0 || 0, vb = va + (y1 - y0) / th; U.push(u, va, u + k, va, u + k, vb, u, vb); I.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++; },
    /* les quatre murs d'un rectangle tourné de a ; low : le petit côté d'où sort la route reste ouvert jusqu'à cette hauteur */
    tour(x, z, hl, hw, a, y0, y1, tw, th, v0, hex, low) { const c = Math.cos(a), s = Math.sin(a), p = (u, w) => [x + c * u - s * w, z + s * u + c * w], Q = [p(-hl, hw), p(hl, hw), p(hl, -hw), p(-hl, -hw)]; Q.forEach((A, i) => { const B = Q[(i + 1) % 4]; if (low && i === 3) { if (y1 > low + 8) this.wall(A[0], A[1], B[0], B[1], low, y1, tw, th, v0 + (low - y0) / th, hex, i * .5); return; } this.wall(A[0], A[1], B[0], B[1], y0, y1, tw, th, v0, hex, i * .5); }); },
    mesh(mat, cast) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return own(new THREE.Mesh(g, mat), cast !== false); } };
}
const townMats = () => SITE.M || (SITE.M = {
  brique: real('facade-brique.jpg', '#a2452c', { vertexColors: true, roughness: .84 }), crepi: real('facade-crepi.jpg', '#e6dcc4', { vertexColors: true, roughness: .9 }), verre: new THREE.MeshStandardMaterial({ map: matTex('facade-verre.jpg', '#27414c'), vertexColors: true, roughness: .12, metalness: .35, envMapIntensity: 1 }),
  vitrine: new THREE.MeshStandardMaterial({ map: matTex('vitrines.jpg', '#3a3a34'), vertexColors: true, roughness: .5, emissiveMap: matTex('vitrines.jpg', '#3a3a34'), emissive: 0x3a3026, envMapIntensity: .6 }), etage: real('etage.jpg', '#a8a59c', { vertexColors: true, roughness: .92, side: THREE.DoubleSide }), toit: real('beton.jpg', '#a9a49a', { vertexColors: true, roughness: .95 }), slab: real('slab.jpg', '#b4b0a6', { vertexColors: true }) });
/* Par façade : largeur et hauteur réelles de l'image, hauteur d'un étage. */
const FACADE = { brique: [580, 1160, 580], crepi: [870, 1160, 580], verre: [1500, 1500, 500], etage: [3552, 1360, 680] }, RDC = 640;

/* ---------- la ville ---------- */
/* Un immeuble : [x0, x1, z0, z1, façade, étages au-dessus des boutiques, teinte] ; « etage » : un parking à niveaux, dont la dalle du haut peut porter la route (étages : sa hauteur). */
function buildTown(tr) {
  const m = townMats(), g = new THREE.Group(), R = seeded(4242), fix = { etage: wallBatch(), roof: tintBatch(306), slab: tintBatch(250) }, step = tr.L / tr.N;
  for (const [x0, x1, z0, z1, st, fl, hex] of tr.LY.blocs) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, hl = (x1 - x0) / 2, hw = (z1 - z0) / 2, [tw, th, fh] = FACADE[st]; fix.slab.add(x, 3, z, 2 * hl + 76, 9, 2 * hw + 76, 0, 0, 0, 0xffffff, R());      // le trottoir
    if (st === 'etage') { const n = Math.max(1, Math.round(fl / 680)); fix.etage.tour(x, z, hl, hw, 0, 0, fl, tw, fl / n * 2, n % 2 ? .5 : 0); fix.roof.add(x, fl - 5, z, 2 * hl, 10, 2 * hw, 0, 0, 0, 0xd8d4ca, R()); continue; }
    const B = { [st]: wallBatch(), vitrine: wallBatch(), toit: tintBatch(306) }, G = new THREE.Group(), H = RDC + fl * fh, c = hex || 0xffffff;
    B.vitrine.tour(x, z, hl, hw, 0, 0, RDC, 1650, RDC, 0); B[st].tour(x, z, hl, hw, 0, RDC, H, tw, th, st === 'verre' ? 0 : .02, c); const T = B.toit; T.add(x, RDC + 6, z, 2 * hl + 26, 22, 2 * hw + 26, 0, 0, 0, 0xe2ddd0, R()); T.add(x, H + 4, z, 2 * hl, 8, 2 * hw, 0, 0, 0, 0x8d8a84, R());
    for (const [dx, dz, l, w] of [[0, hw, 2 * hl + 44, 26], [0, -hw, 2 * hl + 44, 26], [hl, 0, 26, 2 * hw + 44], [-hl, 0, 26, 2 * hw + 44]]) { T.add(x + dx, H + 18, z + dz, l, 44, w, 0, 0, 0, 0xd6d0c2, R()); T.add(x + dx * 1.005, H - 12, z + dz * 1.005, l + 16, 14, w + 22, 0, 0, 0, 0xefe9da, R()); }      // corniche et acrotère
    for (let k = 0; k < 5; k++) { const a = 60 + R() * 130, b = 60 + R() * 130, h = 60 + R() * 110; T.add(x + (R() - .5) * (2 * hl - 300), H + h / 2, z + (R() - .5) * (2 * hw - 260), a, h, b, 0, 0, 0, R() < .5 ? 0xb9bdc0 : 0x9a6a52, R()); }      // édicules et cheminées
    for (const k in B) if (B[k].n) G.add(B[k].mesh(m[k])); G.userData.low = .05; SITE.flat.push(G); g.add(G);
  }
  // les gares : un bâtiment posé sur chaque bout de tunnel, tant que le tube dépasse du sol
  for (const q of tr.gares) {
    const W = wallBatch(), T = tintBatch(306), G = new THREE.Group(), c = Math.cos(q.a), s = Math.sin(q.a); W.tour(q.x, q.z, q.hl, q.hw, q.a, 0, q.h, 1776, q.h * 2, .5, 0, q.low); T.add(q.x, q.h + 5, q.z, 2 * q.hl + 30, 12, 2 * q.hw + 30, q.a, 0, 0, 0xcfcabd, .2); for (const e of [-1, 1]) T.add(q.x - s * e * q.hw, q.h + 26, q.z + c * e * q.hw, 2 * q.hl + 30, 52, 24, q.a, 0, 0, 0xe0dccf, .4);
    for (let k = -2; k < 3; k++) T.add(q.x + c * k * q.hl * .36, q.h + 44, q.z + s * k * q.hl * .36, 120, 66, 150, q.a, 0, 0, 0xaeb3b6, .1 * k + .5); G.add(W.mesh(m.etage), T.mesh(m.toit)); G.userData.low = .05; SITE.flat.push(G); g.add(G);
  }
  if (fix.etage.n) g.add(fix.etage.mesh(m.etage)); g.add(fix.roof.mesh(m.toit), fix.slab.mesh(m.slab, false)); worldGroup.add(g);
}
/* Où faut-il une gare ? À chaque bout de tunnel enterré, sur la longueur où le haut du tube est encore au-dessus du sol. */
function gares(tr) {
  const out = []; for (const q of tr.pipes) if (q.bury) for (const d of [1, -1]) {
    const i0 = d > 0 ? q.i0 : (q.i0 + q.n) % tr.N, c = tr.tx[i0] * d, s = tr.tz[i0] * d; let far = 0, w0 = 0, w1 = 0, h = 0; for (let k = 0; k < q.n * .45; k++) { const i = (i0 + d * k + tr.N) % tr.N, R = tr.pr[i], top = tr.sy[i] + 2 * R; if (top < -24) break; const dx = tr.sx[i] - tr.sx[i0], dz = tr.sz[i] - tr.sz[i0], u = dx * c + dz * s, w = -dx * s + dz * c; far = Math.max(far, u); w0 = Math.min(w0, w - R); w1 = Math.max(w1, w + R); h = Math.max(h, top); }
    const u0 = 24, u1 = far + 120, w = (w0 + w1) / 2, hw = (w1 - w0) / 2 + 96; out.push({ x: tr.sx[i0] + c * (u0 + u1) / 2 - s * w, z: tr.sz[i0] + s * (u0 + u1) / 2 + c * w, hl: (u1 - u0) / 2, hw, h: h + 96, low: 2 * tr.pr[i0] + 84, a: Math.atan2(s, c) });
  } return out;
}

/* ---------- les haies du jardin ---------- */
const haieMat = () => SITE.H || (SITE.H = (() => { const m = real('haie.jpg', '#3f6b2a', { roughness: .78, envMapIntensity: .35, color: 0xd2dcb8 }); m.onBeforeCompile = sh => { sh.uniforms.uTall = DECOR.uTall; sh.vertexShader = 'attribute float aH; uniform float uTall; varying float vH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y -= aH * (1.0 - uTall) * 1.1; vH = aH;'); sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.5 + 0.5 * smoothstep(-10.0, 120.0, vH);'); }; return m; })());
/* Deux murs de buis taillés qui suivent la route ; là où deux allées se côtoient, une seule haie les sépare. */
function buildHedges(tr) {
  const N = tr.N, step = tr.L / N, T = 74, seen = new Map(), key = (x, z) => Math.floor(x / 90) + ',' + Math.floor(z / 90), P = [], U = [], A = [], I = [], W = tr.wood, L = T + 26;
  const busy = (x, z, tag) => { const a = Math.floor(x / 90), b = Math.floor(z / 90); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of seen.get(i + ',' + j) || []) if (Math.abs(q[2] - tag) > 30 && Math.hypot(q[0] - x, q[1] - z) < L) return true; return false; };
  const ok = (i, s) => { const w = (tr.half[i] + 46 + T / 2) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (tr.pipe[i] > .02 || tr.pipe[(i + 14) % N] >= 1 || tr.pipe[(i - 14 + N) % N] >= 1 || tr.lip[i] || tr.lip[(i + 3) % N] || tr.lip[(i - 3 + N) % N]) return null; if (trackHit(tr, x, z).m < T / 2 + 26 || flyGap(tr, x, z) < T || nearStreet(tr, x, 130, z) || tr.arches.some(q => Math.hypot(q.x - x, q.z - z) < 46) || tr.jets.some(q => Math.hypot(q.x - x, q.z - z) < 120) || x < -200 || z < -200 || busy(x, z, i + s * 1e5)) return null; return [x, z]; };
  const put = (i, s, k0, first) => {                  // une coupe de la haie : six points, un peu irréguliers
    const a = tr.half[i] + 46, j = k0 * step, y = soilY(tr, tr.sx[i] - tr.tz[i] * (a + T / 2) * s, tr.sz[i] + tr.tx[i] * (a + T / 2) * s), H = 148 + 7 * Math.sin(j / 340 + s), b = P.length / 3; let v = 0, pw = 0, ph = -12; for (const [w, h] of [[0, -12], [-2, 56], [1, H - 12], [13, H], [T - 13, H], [T - 1, H - 12], [T + 2, 56], [T, -12]]) { const n = 9 * (bossN(j / 46 + w * .03, h / 46, 3) - .5) + 5 * (bossN(j / 19, h / 19 + w * .05, 5) - .5), e = (a + w + (w < T / 2 ? -n : n)) * s; P.push(tr.sx[i] - tr.tz[i] * e, y + h + (h > 100 ? n * .8 : 0), tr.sz[i] + tr.tx[i] * e); v += Math.hypot(w - pw, h - ph); pw = w; ph = h; U.push(j / 250, v / 250); A.push(h); }
    if (!first) for (let q = 0; q < 7; q++) { const c = b + q, d = c - 8; if (s > 0) I.push(d, d + 1, c + 1, d, c + 1, c); else I.push(d, c + 1, d + 1, d, c, c + 1); } return b;
  };
  const cap = (b, s, e) => { const c = P.length / 3; for (let q = 0; q < 8; q++) { P.push(P[3 * (b + q)], P[3 * (b + q) + 1], P[3 * (b + q) + 2]); U.push([0, 0, 0, 13, T - 13, T, T, T][q] / 250, Math.max(0, A[b + q]) / 250); A.push(A[b + q]); } const F = [0, 6, 7, 0, 1, 6, 1, 5, 6, 1, 2, 5, 2, 4, 5, 2, 3, 4]; for (let k = 0; k < 18; k += 3) if (s * e > 0) I.push(c + F[k], c + F[k + 1], c + F[k + 2]); else I.push(c + F[k], c + F[k + 2], c + F[k + 1]); };      // le bout taillé à plat
  for (const s of [-1, 1]) for (let i0 = 0; i0 < N; i0++) { let n = 0; if (!ok(i0, s)) continue; while (i0 + n < N && ok(i0 + n, s)) n++; if (n > 14) { let b = 0; for (let k = 0, f = true; k < n; k = k === n - 1 ? n : Math.min(n - 1, k + 3)) { const i = i0 + k; b = put(i, s, i, f); if (f) cap(b, s, -1); f = false; const q = ok(i, s); if (q) { const c = key(q[0], q[1]); if (!seen.has(c)) seen.set(c, []); seen.get(c).push([q[0], q[1], i + s * 1e5]); } } cap(b, s, 1); } i0 += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); worldGroup.add(own(new THREE.Mesh(g, haieMat()), true)); tr.haies = seen;
}

/* ---------- le phare de la plage ---------- */
function buildPhare(tr) {
  const [x, z] = tr.LY.phare, y = Math.min(soilY(tr, x, z), soilY(tr, x + 150, z), soilY(tr, x - 150, z), soilY(tr, x, z + 150), soilY(tr, x, z - 150)) - 20, G = new THREE.Group(), H = 1320, put = (geo, mat, h, cast) => { const o = own(new THREE.Mesh(geo, mat), cast !== false); o.position.y = h; G.add(o); return o; }, white = real('beton.jpg', '#eeeae0', { color: 0xfffdf6, roughness: .8 }), red = real('beton.jpg', '#b3261e', { color: 0xd23a2c, roughness: .72 }), iron = pbr(0x23272b, .45, .6);
  white.userData.keepMap = red.userData.keepMap = true; put(new THREE.CylinderGeometry(214, 236, 190, 8), real('pierre.jpg', '#b9b0a0', { flatShading: true }), 95); put(new THREE.CylinderGeometry(226, 226, 16, 8), white, 196);
  for (let k = 0; k < 6; k++) { const r = f => 150 - 62 * f, a = k / 6, b = (k + 1) / 6; put(new THREE.CylinderGeometry(r(b), r(a), H / 6, 40, 1, true), k % 2 ? red : white, 190 + (k + .5) * H / 6); }
  const win = new THREE.BoxGeometry(34, 62, 12); for (let k = 0; k < 5; k++) for (const e of [0, 1, 2]) { const a = e * TAU / 3 + k * .7, f = (k + .5) / 6, r = 150 - 62 * f, o = put(win, iron, 190 + f * H, false); o.position.x = Math.sin(a) * r; o.position.z = Math.cos(a) * r; o.rotation.y = a; }
  const top = 190 + H; put(new THREE.CylinderGeometry(142, 92, 40, 32), white, top + 16); put(new THREE.CylinderGeometry(146, 146, 10, 32), iron, top + 40); const P = []; for (let k = 0; k < 20; k++) { const a = k * TAU / 20; P.push([Math.cos(a) * 138, top + 74, Math.sin(a) * 138]); } const rail = new THREE.Group(); for (const p of P) { const o = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 62, 6), lam(0x23272b)); o.position.set(...p); rail.add(o); } for (const h of [58, 104]) { const o = new THREE.Mesh(new THREE.TorusGeometry(138, 3.4, 6, 40).rotateX(Math.PI / 2), lam(0x23272b)); o.position.y = top + h; rail.add(o); } const rm = merged(rail); rm.userData.own = true; G.add(rm);
  put(new THREE.CylinderGeometry(66, 66, 118, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfe0e6, roughness: .08, metalness: .2, transparent: true, opacity: .42, side: THREE.DoubleSide, envMapIntensity: 1 }), top + 104, false); put(new THREE.SphereGeometry(28, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }), top + 104, false); put(new THREE.CylinderGeometry(68, 68, 12, 32), iron, top + 48); put(new THREE.SphereGeometry(78, 28, 12, 0, TAU, 0, Math.PI / 2), red, top + 162); put(new THREE.SphereGeometry(12, 14, 10), iron, top + 244);
  const d = put(new THREE.BoxGeometry(86, 150, 20), real('bois.jpg', '#5a4630', { color: 0x4a7a86 }), 84); d.position.z = 224; G.position.set(x, y, z); worldGroup.add(G); DECOR.top.push(G);
}

/* ---------- le pont de conteneurs ---------- */
/* [x, z, cap en degrés, niveaux, teinte] : des conteneurs à demi-hauteur, comme ceux où l'on jette la ferraille. */
function buildCaisses(tr) {
  const W = wallBatch(), B = tintBatch(150), R = seeded(771), m = SITE.C || (SITE.C = real('conteneur.jpg', '#9a9a96', { vertexColors: true, roughness: .62, metalness: .2, envMapIntensity: .5 })), H = 292, col = [0xc8452c, 0x2f6ea8, 0x3f8f58, 0xd99a24, 0xb9bdbd, 0x8a3a5a];
  for (const [x, z, deg, n, c, L = 600, D = 244] of tr.LY.caisses) for (let k = 0; k < n; k++) {
    const a = deg * Math.PI / 180 + (k ? (R() - .5) * .05 : 0), h = soilY(tr, x, z) + k * (H + 6), hex = col[(c + k * 2) % 6], ca = Math.cos(a), sa = Math.sin(a); W.tour(x, z, L, D, a, h + 3, h + H, 1200, H, 0, hex); B.add(x, h + H + 1, z, 2 * L, 6, 2 * D, a, 0, 0, hex, .3); for (const e of [-1, 1]) for (const f of [-1, 1]) B.add(x + ca * e * (L - 9) - sa * f * (D - 9), h + H / 2, z + sa * e * (L - 9) + ca * f * (D - 9), 26, H + 8, 26, a, 0, 0, new THREE.Color(hex).multiplyScalar(.7).getHex(), .6);
  }
  worldGroup.add(W.mesh(m), B.mesh(LAND.tole || (LAND.tole = real('platelage.jpg', '#7a4a30', { vertexColors: true, roughness: .9, envMapIntensity: .35 }))));
}
