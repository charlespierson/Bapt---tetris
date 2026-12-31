'use strict';
/* Les arènes : un amphithéâtre romain inspiré de celui de Nîmes (il n'en est pas la copie exacte). Un ovale de sable, un mur de pierre, deux étages de gradins, une galerie d'arcades en partie ruinée,
   quatre portes, des bannières au crocodile et au palmier, et des milliers de spectateurs filmés qui applaudissent, se lèvent et crient quand ça casse. Au centre, la statue de bronze.
   Tout ce qui est derrière la palissade est décoratif : la limite de jeu est l'ovale de tracks.js (rx, rz).
   Une position dans les gradins se donne par (t, d) : t = angle autour du centre, d = distance derrière le mur. */
const AR = { S: 176, tile: 300, rows: 8, up: 7, h: 36, dep: 62, y0: 112, d0: 78, wedges: 20, m: 62, cheer: 0, t: 0, u: { map: { value: null }, uT: { value: 0 }, uCheer: { value: 0 }, uE0: { value: new THREE.Vector4() }, uE1: { value: new THREE.Vector4() } }, ok: false };
AR.y1 = AR.y0 + AR.rows * AR.h; AR.d1 = AR.d0 + AR.rows * AR.dep + 66; AR.y2 = AR.y1 + 98; AR.d2 = AR.d1 + 14; AR.y3 = AR.y2 + AR.up * AR.h; AR.d3 = AR.d2 + AR.up * AR.dep + 70;
const COURSE = [0, .163, .318, .474, .63, .747, .861, 1];      // hauteur des rangs de pierre dans la photo (depuis le haut)
const EDGE = { x: 0, z: 0, nx: 0, nz: 0 };
/* Point situé à d derrière le mur, dans la direction t ; (nx, nz) : vers l'extérieur. */
function rimAt(Y, t, d) { if (Y.round) return rimRound(Y, t, d); const c = Math.cos(t), s = Math.sin(t); let nx = c / Y.rx, nz = s / Y.rz; const l = Math.hypot(nx, nz); nx /= l; nz /= l; EDGE.nx = nx; EDGE.nz = nz; EDGE.x = Y.cx + Y.rx * c + nx * d; EDGE.z = Y.cz + Y.rz * s + nz * d; return EDGE; }
/* n angles régulièrement espacés le long de l'ovale à la distance d. */
function rimSteps(Y, n, d) {
  const M = 2400, L = [0]; let p = rimAt(Y, 0, d), x = p.x, z = p.z; for (let k = 1; k <= M; k++) { p = rimAt(Y, k / M * TAU, d); L.push(L[k - 1] + Math.hypot(p.x - x, p.z - z)); x = p.x; z = p.z; }
  const T = []; for (let k = 0, j = 0; k <= n; k++) { const s = L[M] * k / n; while (j < M - 1 && L[j + 1] < s) j++; T.push((j + (s - L[j]) / Math.max(1e-6, L[j + 1] - L[j])) / M * TAU); } T.len = L[M]; return T;
}
/* Accumule des morceaux de pierre dans une seule forme : position, normale, image, teinte. */
function stoneBag() {
  const P = [], N = [], U = [], C = [], I = []; const B = {
    /* Bande qui fait le tour : du profil (d0, y0) au profil (d1, y1) ; v0, v1 : partie de la photo ; c0, c1 : clarté à chaque bord. */
    ring(Y, T, d0, y0, d1, y1, v0, v1, c0, c1, tint, wob) { const open = B.doors && d0 <= AR.d0 && d1 <= AR.d0;
      const n = T.length - 1, b = P.length / 3, L = Math.hypot(d1 - d0, y1 - y0), a = -(y1 - y0) / L, q = (d1 - d0) / L, reps = Math.max(1, Math.round((T.len + TAU * d0) / AR.tile)); let u = 0, px, pz;
      for (let k = 0; k <= n; k++) for (const [d, y, v, c] of [[d0, y0, v0, c0], [d1, y1, v1, c1]]) { const r = rimAt(Y, T[k], d), g = c * (1 + (wob || .1) * (Math.sin(T[k] * 23 + y * .021) * .5 + Math.sin(T[k] * 61 + y * .07 + 2) * .35 + Math.sin(T[k] * 7 + 1 + y * .004) * .5)); P.push(r.x, y, r.z); N.push(r.nx * a, q, r.nz * a); U.push(k / n * reps, v); C.push(g * tint[0], g * tint[1], g * tint[2]); if (k < n && d === d0 && y === y0 && !(open && B.doors.some(q => { const m = (T[k] + T[k + 1]) / 2, w = Math.abs(Math.atan2(Math.sin(m - q), Math.cos(m - q))); return w * Math.hypot(Y.rx * Math.sin(q), Y.rz * Math.cos(q)) < 96; }))) { const i = b + k * 2; I.push(i, i + 2, i + 1, i + 2, i + 3, i + 1); } }
    },
    /* Une forme quelconque, placée par une matrice ; k : échelle de la photo ; col(x, y, z) : teinte. */
    add(geo, mx, k, col) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, b = P.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mx);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = typeof col === 'function' ? col(v.x, v.y, v.z) : col || 1; C.push(...(c.length ? c : [c, c, c])); v.applyMatrix4(mx); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u.getX(i) * k, u.getY(i) * k); I.push(b + i); } if (g !== geo) g.dispose();
    },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return own(new THREE.Mesh(g, mat), false, true); },
  }; return B;
}
/* Repère posé dans les gradins : x le long du mur, y vers le haut, z vers le sable. */
function rimFrame(Y, t, d, y) { const r = rimAt(Y, t, d); return new THREE.Matrix4().makeBasis(new THREE.Vector3(-r.nz, 0, r.nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-r.nx, 0, -r.nz)).setPosition(r.x, y, r.z); }
/* Mur percé d'une arche : largeur W, hauteur H, ouverture w, naissance de l'arc à h, épaisseur e. */
function archGeo(W, H, w, h, e, seg) {
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-w / 2, 0); s.lineTo(-w / 2, h); s.absarc(0, h, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: seg || 10 });
}
/* Morceau de galerie écroulée : profil haché. */
function ruinGeo(W, R, e) { const s = new THREE.Shape(), n = 7; s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); let h = 40 + R() * 120; for (let k = 0; k <= n; k++) { const x = W / 2 - W * k / n; s.lineTo(x, h); h = Math.max(14, Math.min(178, h + (R() - .5) * 74)); s.lineTo(x - W / n * .3, h); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }); }
const stoneMat = () => matCache.gradin || (matCache.gradin = real('gradin.jpg', '#a79070', { roughness: .95, vertexColors: true, envMapIntensity: .25, normalScale: new THREE.Vector2(.9, .9) }));

function buildArena(tr) {
  const Y = tr.LY, R = seeded(4711), T = rimSteps(Y, AR.S, 300), A = AR, B = stoneBag(), warm = [1, .985, .95], grey = [.94, .93, .92], pale = [1.06, 1.03, .98];
  T.len -= TAU * 300;
  const course = k => { const q = ((k % 7) + 7) % 7; return [1 - COURSE[q + 1], 1 - COURSE[q]]; }, wall = (d, y0, y1, c0, c1, k0, tint) => { const n = Math.max(1, Math.round((y1 - y0) / 42)); for (let i = 0; i < n; i++) { const [a, b] = course(k0 - i), f = i / n, g = (i + 1) / n; B.ring(Y, T, d, y0 + (y1 - y0) * f, d, y0 + (y1 - y0) * g, a, b, c0 + (c1 - c0) * Math.sqrt(f), c0 + (c1 - c0) * Math.sqrt(g), tint || warm); } };
  const gates = B.doors = [0, .25, .5, .75].map(f => f * TAU);
  // le mur au bord du sable, son couronnement, puis les gradins du bas
  wall(30, 0, A.y0, .62, 1, 3); B.ring(Y, T, 30, A.y0, 22, A.y0 + 3, .7, .72, .6, .7, warm); B.ring(Y, T, 22, A.y0 + 3, 22, A.y0 + 17, .55, .62, 1, 1.05, pale); B.ring(Y, T, 22, A.y0 + 17, 44, A.y0 + 17, .1, .2, 1.1, 1.05, pale); B.ring(Y, T, 44, A.y0 + 17, 44, A.y0, .3, .36, .9, .7, warm); B.ring(Y, T, 44, A.y0, A.d0, A.y0, .1, .22, .7, .62, warm);
  const steps = (d0, y0, n, k0) => { for (let k = 0; k < n; k++) { const d = d0 + k * A.dep, y = y0 + k * A.h, [a, b] = course(k * 3 + k0), [p, q] = course(k * 5 + 1 + k0); B.ring(Y, T, d, y, d, y + A.h - 4, a, b, .5, .82, warm, .16); B.ring(Y, T, d, y + A.h - 4, d + 4, y + A.h, b - .02, b, .98, 1.12, pale, .1); B.ring(Y, T, d + 4, y + A.h, d + A.dep, y + A.h, p, q, 1.08, .52, grey, .16); } };
  steps(A.d0, A.y0, A.rows, 0); { const d = A.d0 + A.rows * A.dep; B.ring(Y, T, d, A.y1, A.d1, A.y1, .16, .36, .95, .5, grey); } wall(A.d1, A.y1, A.y2, .55, 1, 5); B.ring(Y, T, A.d1, A.y2, A.d2, A.y2, .5, .55, 1.1, .8, pale); steps(A.d2, A.y2, A.up, 2);
  { const d = A.d2 + A.up * A.dep; B.ring(Y, T, d, A.y3, A.d3 + 60, A.y3, .16, .4, .95, .7, grey); B.ring(Y, T, A.d3 + 60, A.y3, A.d3 + 60, 0, 0, 5, .9, .5, warm); }

  // escaliers entre les secteurs : une demi-marche devant chaque gradin
  const cut = rimSteps(Y, A.wedges, 300).slice(0, A.wedges), step = new THREE.BoxGeometry(70, A.h / 2, 34);
  for (const t of cut) for (const [d0, y0, n] of [[A.d0, A.y0, A.rows], [A.d2, A.y2, A.up]]) for (let k = 0; k < n; k++) B.add(step, rimFrame(Y, t, d0 + k * A.dep - 17, y0 + k * A.h + A.h / 4), .3, (x, y) => y > 0 ? 1.12 : .7);
  // portes voûtées (vomitoires) dans le mur du milieu, au centre de chaque secteur
  const W = rimSteps(Y, A.wedges * 2, 300), door = archGeo(92, 92, 50, 44, 16, 8), sombre = new THREE.PlaneGeometry(52, 72).translate(0, 36, 1); const holes = [];
  for (let k = 0; k < A.wedges; k++) { const t = W[k * 2 + 1]; B.add(door, rimFrame(Y, t, A.d1, A.y1), 1 / A.tile, (x, y) => .82 + y / 500); holes.push(rimFrame(Y, t, A.d1, A.y1)); }
  // galerie d'arcades tout en haut, écroulée par endroits
  const n = 76, G = rimSteps(Y, n, A.d3), w = G.len / n + 1.5, bay = archGeo(w, 176, w * .66, 74, 46, 9), corn = new THREE.BoxGeometry(w + 1, 13, 62), light = (x, y) => .74 + y / 560; let whole = [];
  for (let k = 0; k < n; k++) { const t = (G[k] + G[k + 1]) / 2, broken = Math.sin(k * .41 + 1.2) + .7 * Math.sin(k * .93 + .4) > .82, M = rimFrame(Y, t, A.d3 + 46, A.y3); if (broken) { const g = ruinGeo(w, R, 46); B.add(g, M, 1 / A.tile, light); g.dispose(); } else { B.add(bay, M, 1 / A.tile, light); B.add(corn, rimFrame(Y, t, A.d3 + 23, A.y3 + 182), .6, 1.06); whole.push(k); } }
  // les quatre grandes portes : un porche de pierre qui avance dans les gradins, avec sa tribune
  const PW = 352, PH = 250, porch = archGeo(PW, PH, 184, 84, 262, 14), cap = new THREE.BoxGeometry(PW + 22, 16, 30), par = new THREE.BoxGeometry(PW, 30, 14);
  for (const t of gates) { B.add(porch, rimFrame(Y, t, 276, 0), 1 / A.tile, (x, y, z) => (.66 + Math.min(.4, y / 320)) * (Math.abs(x) < 93 && y < 178 ? .55 + z / 700 : 1)); B.add(cap, rimFrame(Y, t, 18, PH - 6), .5, 1.1); B.add(par, rimFrame(Y, t, 26, PH + 15), .5, 1.02); }

  const S = B.mesh(stoneMat()); S.castShadow = true; worldGroup.add(S); for (const g of [step, door, bay, corn, porch, cap, par]) g.dispose();
  // l'ombre des couloirs derrière les portes, et les vantaux de bois
  const noir = own(new THREE.InstancedMesh(sombre, new THREE.MeshBasicMaterial({ color: 0x0d0a07 }), holes.length), false, false); holes.forEach((m, k) => noir.setMatrixAt(k, m)); noir.frustumCulled = false; worldGroup.add(noir);
  const leaf = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(186, 186).translate(0, 91, 0), new THREE.MeshStandardMaterial({ map: matTex('porte.jpg', '#6d3a30'), roughness: .8, envMapIntensity: .3 }), 4), false, true); gates.forEach((t, k) => leaf.setMatrixAt(k, rimFrame(Y, t, 74, 0))); leaf.frustumCulled = false; worldGroup.add(leaf);

  buildBanners(Y, G, whole, gates, PW); buildCrowd(Y, cut, W, gates, PW, R); return buildSand(tr);
}
/* Le sable : ratissé, creusé par les roues, une ligne de craie qui fait le tour. */
function buildSand(tr) {
  const Y = tr.LY, NR = 16, NT = 120, P = [], U = [], E = [], I = [], X = Y.rx + 34, Z = Y.rz + 34;
  for (let r = 0; r <= NR; r++) for (let k = 0; k <= NT; k++) { const f = 1 - Math.pow(1 - r / NR, 1.5), a = k / NT * TAU, c = Math.cos(a), s = Math.sin(a), x = X * f * c, z = Z * f * s; P.push(x, 0, z); U.push(x / 620, z / 620); E.push((1 - f) / Math.hypot(c / X, s / Z)); if (r < NR && k < NT) { const b = r * (NT + 1) + k; I.push(b, b + 1, b + NT + 2, b, b + NT + 2, b + NT + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const m = sandMat(false), M = own(new THREE.Mesh(g, m), false, true); M.position.set(Y.cx, .7, Y.cz); worldGroup.add(M); buildHumps(tr); return M;
}
/* La matière du sable ; hump : la même, en terre battue plus rousse, tassée par les roues sur le haut (vH = hauteur sur la bosse, de 0 à 1). */
function sandMat(hump) {
  const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x080705, shininess: 5, polygonOffset: true, polygonOffsetFactor: hump ? -3 : -2, polygonOffsetUnits: hump ? -3 : -2, side: THREE.DoubleSide });
  if (hump) m.customProgramCacheKey = () => 'bosse';
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float aE; varying float vE;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vE = aE;');
    sh.fragmentShader = 'varying float vE;\n' + SOIL_V + `float hz(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float vz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1.0, 0.0)), f.x), mix(hz(i + vec2(0.0, 1.0)), hz(i + 1.0), f.x), f.y); }\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
    { vec2 w = vUv * 620.0; vec3 far = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vUv * 0.31 + 0.17).rgb; float l = dot(far, vec3(0.3333)) / 0.535, big = vz(w * 0.0036) * 0.6 + vz(w * 0.0091 + 7.0) * 0.4;
      diffuseColor.rgb *= clamp(l, 0.6, 1.4) * (0.86 + 0.26 * big);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.70, 0.60), smoothstep(0.52, 0.80, vz(w * 0.0052 + 31.0)) * 0.5);      // sable humide, plus roux
      float ruts = vz(vec2(vE * 0.05, w.x * 0.0016 + w.y * 0.0016)) * smoothstep(120.0, 260.0, vE) * smoothstep(900.0, 420.0, vE); diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.55, 0.85, ruts) * smoothstep(0.42, 0.66, vz(w * 0.0044 + 13.0));      // traces de roues qui suivent l'ovale
      float ln = smoothstep(7.5, 5.5, abs(vE - 214.0 + (vz(w * 0.02) - 0.5) * 5.0)) * smoothstep(0.18, 0.55, vz(w * 0.06) * 0.65 + vz(w * 0.21) * 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.90, 0.84), ln * 0.75);      // craie
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.84) * mix(0.62, 1.0, smoothstep(10.0, 120.0, vE)); }
    #endif` + (hump ? HUMP_FS : '')).replace('#include <normal_fragment_maps>', SOIL_N);
    if (hump) { sh.vertexShader = 'attribute vec3 aH; varying vec3 vH;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vH = aH;'); sh.fragmentShader = 'varying vec3 vH;\n' + sh.fragmentShader; }
  };
  return m;
}
const HUMP_FS = `
    #ifdef USE_MAP
    { vec2 w = vUv * 620.0; float rad = length(vH.xy), n1 = vz(w * 0.013 + 3.0), n2 = vz(w * 0.05 + 9.0), n3 = vz(w * 0.22), body = smoothstep(0.02, 0.30, vH.z + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08);
      vec3 clay = diffuseColor.rgb * mix(vec3(0.70, 0.50, 0.36), vec3(0.80, 0.60, 0.45), n1) * (0.86 + 0.24 * n3);
      float worn = smoothstep(0.62, 0.97, vH.z + (n2 - 0.5) * 0.18); clay = mix(clay, diffuseColor.rgb * vec3(0.98, 0.84, 0.70), worn * 0.7);      // sommet poli et blanchi par les roues
      float tr0 = 0.0; for (int k = 0; k < 4; k++) { float a = float(k) * 0.785 + 0.35, off = dot(vH.xy, vec2(-sin(a), cos(a))) + 0.05 * sin(dot(vH.xy, vec2(cos(a), sin(a))) * 4.0 + float(k)); tr0 = max(tr0, smoothstep(0.055, 0.03, abs(abs(off) - 0.13)) * smoothstep(0.35, 0.6, vz(w * 0.02 + float(k) * 7.0) * 0.6 + n3 * 0.4)); }
      clay *= 1.0 - 0.20 * tr0;      // traces de pneus qui passent par le sommet, dans tous les sens
      diffuseColor.rgb = mix(diffuseColor.rgb, clay, body); diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.0, 0.05, vH.z) * smoothstep(0.22, 0.06, vH.z); }      // pied de la bosse un peu plus sombre
    #endif`;
/* Les bosses de l'arène : des dômes de terre battue, avec quelques mottes et cailloux au pied. */
function buildHumps(tr) {
  const Y = tr.LY, X = Y.rx + 34, Z = Y.rz + 34, NR = 26, NT = 64, P = [], N = [], U = [], E = [], H = [], I = [], R = seeded(91);
  for (const b of tr.humps) {
    const o = P.length / 3; for (let r = 0; r <= NR; r++) for (let k = 0; k <= NT; k++) {
      const f = r / NR, a = k / NT * TAU, c = Math.cos(a), s = Math.sin(a), x = b.x + c * f * b.R, z = b.z + s * f * b.R, sl = b.h * Math.PI / 2 / b.R * Math.sin(Math.PI * f), l = Math.hypot(1, sl), h = .5 + .5 * Math.cos(Math.PI * f), dx = x - Y.cx, dz = z - Y.cz, t = Math.hypot(dx / X, dz / Z) || .001, d = Math.hypot(dx, dz) || 1;
      P.push(x, b.h * h + 1.1, z); N.push(c * sl / l, 1 / l, s * sl / l); U.push(dx / 620, dz / 620); E.push((1 - t) * d / t); H.push(c * f, s * f, h); if (r < NR && k < NT) { const q = o + r * (NT + 1) + k; I.push(q, q + 1, q + NT + 2, q, q + NT + 2, q + NT + 1); } }
  }
  const g = new THREE.BufferGeometry(); for (const [n, A, k] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aE', E, 1], ['aH', H, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(A, k)); g.setIndex(I);
  const M = own(new THREE.Mesh(g, sandMat(true)), true, true); worldGroup.add(M); tr.humpMesh = M;
  // mottes et cailloux roulés au pied
  const n = 30, S = new THREE.IcosahedronGeometry(1, 1), q = S.attributes.position; for (let i = 0; i < q.count; i++) { const k = .74 + .4 * Math.abs(Math.sin(q.getX(i) * 7.1 + q.getY(i) * 5.3) * Math.cos(q.getZ(i) * 6.7)); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * .7, q.getZ(i) * k); } S.computeVertexNormals();
  const C = own(new THREE.InstancedMesh(S, new THREE.MeshStandardMaterial({ color: 0xffffff, map: matTex('rock.jpg', '#8a6a4c'), roughness: .95, envMapIntensity: .3 }), n * tr.humps.length), true, true); let i = 0;
  for (const b of tr.humps) for (let k = 0; k < n; k++) { const a = R() * TAU, d = b.R * (.86 + R() * .2), s = 2 + R() * R() * 7, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; C.setMatrixAt(i, _m.compose(_p.set(x, humpY(tr, x, z) + s * .35, z), _q.setFromEuler(_e.set(R() * .6, R() * TAU, R() * .6)), _s.set(s, s, s * (.8 + R() * .5)))); C.setColorAt(i++, _c.setRGB(1.15 + R() * .3, .92 + R() * .2, .72 + R() * .18)); }
  C.frustumCulled = false; worldGroup.add(C);
}
function arenaTextures(tr) {
  const im = IMG.road[tr.index]; for (const m of [roadMesh.material, tr.humpMesh.material]) { m.color.set(im ? 0xffffff : tr.def.theme.road); if (im && !m.map) { const t = m === roadMesh.material ? new THREE.Texture(im) : roadMesh.material.map; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; m.map = t; m.needsUpdate = true; } relief(m, 'road' + tr.index, im, 3, .8); }
}
/* Bannières : au-dessus des arcades, sur les grandes portes. Elles ondulent. */
function buildBanners(Y, G, whole, gates, PW) {
  const L = []; whole.forEach((k, i) => { if (i % 4 === 1) L.push([G[k], AR.d3 + 4, AR.y3 + 330, 92, 184, 1]); }); for (const t of gates) for (const s of [-1, 1]) { const r = rimAt(Y, t, 0), q = Math.hypot(Y.rx * Math.sin(t), Y.rz * Math.cos(t)); L.push([t + s * 134 / q, 8, 226, 62, 128, 0]); }
  const g = new THREE.PlaneGeometry(1, 1, 5, 9).translate(0, -.5, 0), m = new THREE.MeshStandardMaterial({ map: matTex('banniere.jpg', '#7d1a26'), roughness: .8, envMapIntensity: .3, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.uT = AR.u.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float ph = instanceMatrix[3].x * 0.013 + instanceMatrix[3].z * 0.017, a = -position.y; transformed.z += (sin(uT * 2.1 + ph + position.y * 5.0 + position.x * 2.0) * 0.16 + sin(uT * 1.1 + ph * 2.0) * 0.10) * a * (instanceMatrix[1].y > 150.0 ? 60.0 : 8.0); }'); };
  const M = own(new THREE.InstancedMesh(g, m, L.length), false, false), F = L.filter(q => q[5]), H = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(3.4, 5, 340, 8).translate(0, 170, 0), pbr(0x5a4632, .8, 0), F.length), false, false), V = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(2.6, 2.6, 112, 6).rotateZ(Math.PI / 2), pbr(0x5a4632, .8, 0), F.length), false, false); M.frustumCulled = H.frustumCulled = V.frustumCulled = false;
  L.forEach(([t, d, y, w, h], k) => M.setMatrixAt(k, rimFrame(Y, t, d - 6, y).scale(_s.set(w, h, 1)))); F.forEach(([t, d], k) => { H.setMatrixAt(k, rimFrame(Y, t, d, AR.y3)); V.setMatrixAt(k, rimFrame(Y, t, d - 5, AR.y3 + 332)); }); worldGroup.add(M, H, V);
}
/* Le public : 24 personnes filmées sur fond vert, 18 images chacune. Une personne = un rectangle qui se tourne un peu vers la caméra ; la carte graphique choisit le geste et l'image.
   Planche (assets/t5/props.webp, 4096 x 2048) : 6 rangs de 40 cases « debout » (1 image pour se lever, 6 pour crier les bras en l'air, 3 pour se prendre la tête), puis 4 rangs de 48 cases « assis » (4 images pour regarder, 4 pour applaudir).
   uE0, uE1 : les deux derniers événements (x, z, heure, sorte + force) ; chacun réagit un peu après, selon sa distance et son tempérament. Sortes : 1 K.-O. (choc, cris de joie, applaudissements), 2 gros impact (choc puis applaudissements), 3 victoire, 4 applaudissements. */
const CROWD_VS = `uniform float uT, uCheer; uniform vec4 uE0, uE1; uniform float uDebout; attribute vec4 iA; attribute vec4 iB; varying vec2 vUv, vUw; varying float vMix; varying vec3 vL, vDye;
#include <fog_pars_vertex>
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
/* Geste (0 regarde, 1 applaudit, 2 crie debout, 3 sous le choc ; -1 : rien) et temps écoulé depuis son début ; z : temps restant. */
vec3 react(vec4 e, float r) {
  if (e.w <= 0.0) return vec3(-1.0, 0.0, 0.0);
  float kind = floor(e.w), s = fract(e.w) * 1.02, t = uT - e.z - distance(iA.xz, e.xy) / 3200.0 - r * 0.3, m = hash(iB.y * 3.1 + e.z), q = hash(iB.y * 7.7 + e.z); if (t < 0.0) return vec3(-1.0, 0.0, 0.0);
  float a, b, c; bool joins = m < 0.3 + 0.7 * s;
  if (kind < 1.5) { a = joins ? 0.9 + 0.7 * q : 0.0; b = a + (joins ? 1.6 + 3.2 * s * q : 0.0); c = b + 1.5 + 3.0 * r; }
  else if (kind < 2.5) { a = joins ? 0.8 + 1.3 * q : 0.0; b = a; c = b + (r < 0.6 ? 0.6 + 2.0 * r : 0.0); }
  else if (kind < 3.5) { a = 0.0; b = joins ? 1.5 + 4.5 * s * q : 0.0; c = b + 1.0 + 3.0 * r; }
  else { a = 0.0; b = 0.0; c = joins ? 1.0 + 2.6 * q : 0.0; }
  if (t < a) return vec3(3.0, t, b > a ? 9.0 : a - t); if (t < b) return vec3(2.0, a > 0.0 ? 9.0 : t, b - t); if (t < c) return vec3(1.0, t - b, c - t); return vec3(-1.0, 0.0, 0.0);
}
void main() {
  float r = iB.y, k = uT * 0.21 + r * 7.0, m = hash(floor(k) * 12.9 + r * 78.2), ola = step(0.62, fract(uT / 47.0)) * step(0.985, sin(iA.w - uT * 0.75 - r * 0.12));
  vec3 g = react(uE1, r); if (g.x < 0.0) g = react(uE0, r); if (g.x < 0.0) { float up = max(step(m, 0.03 + 0.85 * uCheer), ola); g = vec3(up > 0.5 ? 2.0 : m < 0.2 + uCheer ? 1.0 : 0.0, fract(k) / 0.21, (1.0 - fract(k)) / 0.21); if (ola > 0.5) g.yz = vec2(9.0); }
  float f, n0, n1; bool stand = g.x > 1.5 || uDebout > 0.5;
  if (uDebout > 0.5 && g.x < 1.5) { n0 = n1 = 0.0; f = 0.0; } else
  if (g.x < 0.5) { f = uT * 0.8 + r * 37.0; float j = mod(floor(f), 6.0), i = mod(j + 1.0, 6.0); n0 = j < 3.5 ? j : 6.0 - j; n1 = i < 3.5 ? i : 6.0 - i; f = smoothstep(0.55, 1.0, fract(f)); }
  else if (g.x < 1.5) { f = uT * (13.0 + 5.0 * r) + r * 37.0; n0 = 4.0 + mod(floor(f), 4.0); n1 = 4.0 + mod(floor(f) + 1.0, 4.0); f = fract(f); }
  else if (min(g.y, g.z) < 0.13) { n0 = n1 = 0.0; f = 0.0; }
  else if (g.x < 2.5) { f = uT * (10.0 + 5.0 * r) + r * 37.0; n0 = 1.0 + mod(floor(f), 6.0); n1 = 1.0 + mod(floor(f) + 1.0, 6.0); f = fract(f); }
  else { f = uT * 2.6 + r * 37.0; float j = mod(floor(f), 4.0), i = mod(j + 1.0, 4.0); n0 = 7.0 + (j < 2.5 ? j : 4.0 - j); n1 = 7.0 + (i < 2.5 ? i : 4.0 - i); f = fract(f); }
  vec2 size = (stand ? vec2(70.2, 155.0) : vec2(50.4, 100.3)) * iB.z, cell = stand ? vec2(1.0 / 40.0, 226.0 / 2048.0) : vec2(1.0 / 48.0, 170.0 / 2048.0); float per = stand ? 10.0 : 8.0, cols = stand ? 40.0 : 48.0, top = stand ? 0.0 : 1356.0 / 2048.0;
  float jump = g.x > 1.5 && g.x < 2.5 ? abs(sin(uT * (5.2 + r * 2.0) + r * 40.0)) * (2.0 + 9.0 * hash(r * 5.0)) : 0.0;
  vec2 to = cameraPosition.xz - iA.xz, f0 = vec2(cos(iA.w), sin(iA.w)); float turn = clamp(atan(to.x * f0.y - to.y * f0.x, -dot(to, f0)), -0.9, 0.9), ct = cos(turn), st = sin(turn); vec2 fw = vec2(f0.x * ct - f0.y * st, f0.y * ct + f0.x * st);
  vec3 p = iA.xyz + vec3(-fw.y, 0.0, fw.x) * position.x * size.x + vec3(0.0, position.y * size.y + jump - 1.0, 0.0);
  vec2 u = vec2(0.5 + position.x * (hash(r * 17.0) < 0.5 ? -0.97 : 0.97), 1.0 - 0.99 * position.y - 0.005); float c0 = iB.x * per + n0, c1 = iB.x * per + n1;
  vUv = (vec2(mod(c0, cols), floor(c0 / cols)) + u) * cell; vUv.y = 1.0 - vUv.y - top; vUw = (vec2(mod(c1, cols), floor(c1 / cols)) + u) * cell; vUw.y = 1.0 - vUw.y - top; vMix = f;
  float h = hash(r * 31.0), white = iB.x < 7.5 ? 0.62 : 0.3; vDye = h < white ? vec3(1.0) : (0.6 + 0.4 * cos(6.2832 * (vec3(0.0, 0.35, 0.67) + hash(r * 53.0)))) * mix(0.55, 1.05, hash(r * 91.0));
  vL = vec3(iB.w) * mix(0.58, 1.06, smoothstep(0.0, stand ? 0.35 : 0.62, position.y));
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const CROWD_FS = `uniform sampler2D map; varying vec2 vUv, vUw; varying float vMix; varying vec3 vL, vDye;
#include <fog_pars_fragment>
void main() {
  vec4 c = mix(texture2D(map, vUv), texture2D(map, vUw), vMix); float a = clamp((c.a - 0.42) / max(fwidth(c.a), 0.02) + 0.5, 0.0, 1.0); if (a < 0.1) discard;
  float d = smoothstep(0.93, 0.85, c.a) * smoothstep(0.62, 0.72, c.a) * smoothstep(0.35, 0.6, min(c.r, min(c.g, c.b))); gl_FragColor = vec4(c.rgb * mix(vec3(1.0), vDye, d) * vL, a);
  #include <fog_fragment>
}`;
function buildCrowd(Y, cut, W, gates, PW, R) {
  const A = [], C = [], sit = (t, d, y, romain) => { const r = rimAt(Y, t, d), sun = .80 + .20 * Math.max(0, -(r.nx * SUNX + r.nz * SUNZ)); A.push(r.x, y, r.z, Math.atan2(r.nz, r.nx)); C.push(romain ? 16 + Math.floor(R() * 8) : R() < .12 ? 16 + Math.floor(R() * 8) : Math.floor(R() * 16), R(), .92 + R() * .16, sun * (.9 + R() * .16)); };
  const near = (t, x, z, w) => { const r = rimAt(Y, t, 0); return Math.abs((r.x - x) * r.nz - (r.z - z) * r.nx) < w; };
  for (const [d0, y0, n, fill, low] of [[AR.d0, AR.y0, AR.rows, .93, 1], [AR.d2, AR.y2, AR.up, .8, 0]]) for (let k = 0; k < n; k++) {
    const d = d0 + k * AR.dep, T = rimSteps(Y, Math.round((10870 + TAU * d) / 45), d), seat = T.length - 1; const stairs = cut.map(t => { const r = rimAt(Y, t, d); return [r.x, r.z]; }), G = gates.map(t => { const r = rimAt(Y, t, d); return [r.x, r.z]; });
    for (let q = 0; q < seat; q++) { const t = T[q] + (T[q + 1] - T[q]) * (.5 + (R() - .5) * .3), hole = .5 + .5 * Math.sin(t * 9 + k * .7 + n) * Math.sin(t * 5.3 + 2); if (R() > fill * (.82 + .2 * hole)) continue; const r = rimAt(Y, t, d); if (stairs.some(s => Math.hypot(s[0] - r.x, s[1] - r.z) < 56) || (low && k < 4 && G.some(s => Math.hypot(s[0] - r.x, s[1] - r.z) < PW / 2 + 30))) continue; sit(t, d - 21 + (R() - .5) * 5, y0 + k * AR.h); }
  }
  for (const t of gates) for (let k = -4; k <= 4; k++) { const q = Math.hypot(Y.rx * Math.sin(t), Y.rz * Math.cos(t)); sit(t + (k + (R() - .5) * .3) * 37 / q, 52 + (k & 1) * 30, 250, true); }      // la tribune des Romains, au-dessus de chaque porte
  crowdMesh(A, C);
}
/* A : place et orientation de chacun (x, y, z, angle), C : sa personne, son hasard, sa taille, sa lumière ; debout : un public debout, qui ne s'assoit jamais. */
function crowdMesh(A, C, debout) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = A.length / 4;
  const u = THREE.UniformsUtils.clone(THREE.UniformsLib.fog); Object.assign(u, AR.u, { uDebout: { value: debout ? 1 : 0 } }); const M = AR.pub = own(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: CROWD_VS, fragmentShader: CROWD_FS, fog: true, side: THREE.DoubleSide, alphaToCoverage: true, extensions: { derivatives: true } })), false, false); M.frustumCulled = false; M.visible = false; worldGroup.add(M); AR.n = A.length / 4;
}
/* Le public s'enflamme (k de 0 à 1), puis se calme. */
function crowdCheer(k) { if (track.arena) AR.cheer = Math.min(1, Math.max(AR.cheer, k)); }
/* Il se passe quelque chose en (x, z). kind : 1 K.-O., 2 gros impact, 3 victoire, 4 belle figure ; k : force de 0 à 1. Les gradins réagissent de proche en proche, avec le son. */
const HIT_RANK = [0, 4, 2, 3, 1];
function crowdHit(kind, x, z, k) {
  if (!track.arena) { crowdSound(kind, k); return; } const E = AR.u.uE1.value, age = AR.t - E.z, was = Math.floor(E.w); if (was && HIT_RANK[was] > HIT_RANK[kind] && age < 3.5 && age >= 0) return;
  if (!(was === kind && age < .6 && age >= 0)) { AR.u.uE0.value.copy(E); E.set(x, z, AR.t, kind + clamp(k, .02, .98)); } crowdSound(kind, k);
}
/* dt : temps du jeu. Le public garde son horloge : pendant un grand ralenti, on le voit encore bouger. */
function syncArena(tr, dt) {
  if (!tr.arena) return; const real = dt / (SPD * TS.k); AR.t += real * Math.max(TS.k, .5); if (AR.t > 900) { AR.t -= 900; AR.u.uE0.value.z -= 900; AR.u.uE1.value.z -= 900; } AR.u.uT.value = AR.t;
  AR.cheer = Math.max(0, AR.cheer - real * .3); AR.u.uCheer.value += (AR.cheer - AR.u.uCheer.value) * Math.min(1, real * 5);
}

/* ---------- ce qui est sur le sable ---------- */
/* Tronçon de colonne romaine cannelée, cassé en biais, cerclé de pneus : c'est lui qui renvoie les voitures. */
function columnGeo(h, seed) {
  const R = seeded(seed), F = 20, S = F * 4, N = 7, P = [], U = [], C = [], I = [], a0 = R() * TAU; for (let k = 0; k <= N; k++) for (let q = 0; q <= S; q++) { const a = q / S * TAU, fl = Math.abs(Math.sin(a * F / 2)), r = (27 - 2.4 * k / N) * (.92 + .08 * Math.sqrt(fl)), top = h * (.86 + .14 * Math.cos(a - a0)) + (k === N ? Math.sin(a * 5 + seed) * 5 + (R() - .5) * 5 : 0), y = 16 + (top - 16) * k / N; P.push(Math.cos(a) * r, y, Math.sin(a) * r); U.push(q / S * 1.2, y / 170); const c = (.7 + .3 * fl) * (k ? .78 + .3 * k / N : .6); C.push(c * 1.04, c, c * .95); if (k < N && q < S) { const b = k * (S + 1) + q; I.push(b, b + S + 1, b + 1, b + 1, b + S + 1, b + S + 2); } }
  const c0 = P.length / 3, l = N * (S + 1); P.push(0, h * .86, 0); U.push(.5, .5); C.push(1, .97, .92); for (let q = 0; q <= S; q++) { P.push(P[(l + q) * 3], P[(l + q) * 3 + 1], P[(l + q) * 3 + 2]); U.push(.5 + P[(l + q) * 3] / 150, .5 + P[(l + q) * 3 + 2] / 150); C.push(1.05, 1.02, .96); if (q < S) I.push(c0, c0 + q + 2, c0 + q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const marble = () => matCache.marbre || (matCache.marbre = real('beton.jpg', '#cfc3ab', { color: 0xe9dcc0, roughness: .9, vertexColors: true, envMapIntensity: .3 }));
function makeColumn(b) {
  const v = makeBumper(b), h = b.h || 190; v.g.add(own(new THREE.Mesh(columnGeo(h, Math.round(b.x + b.z)), marble()), true)); v.big = 1;
  scan('pneu', q => { const bb = q.geo.boundingBox, k = b.r / ((bb.max.x - bb.min.x) / 2), kz = b.r / ((bb.max.z - bb.min.z) / 2); for (const m of v.ring.children) if (m.isMesh) { m.rotation.y = 0; m.scale.set(k, .5, kz); m.position.x = -k * (bb.max.x + bb.min.x) / 2; m.position.z = -kz * (bb.max.z + bb.min.z) / 2; } v.ring.children[1].position.y = 18; }); return v;
}
/* La statue : le crocodile de bronze sur son socle. Le modèle arrive après coup ; en attendant, un simple socle rond. */
function makeStatue(b) {
  const g = new THREE.Group(), r = b.r, wait = own(new THREE.Mesh(lathe([[r, 0], [r, 14], [r * .93, 22], [r * .93, 78], [r, 88], [r, 98], [0, 98]], 40), matCache.socle || (matCache.socle = real('gradin.jpg', '#a79070', { roughness: .95, envMapIntensity: .25 }))), true), cap = { material: { emissive: { setScalar() {} } } }, ring = new THREE.Group(); g.add(wait, ring); g.position.set(b.x, 0, b.z);
  loadGen('croco', () => scan('croco', q => { q.geo.computeBoundingBox(); const bb = q.geo.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, m = new THREE.Mesh(q.geo, matCache.croco || (matCache.croco = new THREE.MeshStandardMaterial({ map: q.map, roughness: .6, envMapIntensity: .7 }))); m.scale.setScalar(r * 1.02 / w); m.position.y = -bb.min.y * r * 1.02 / w; m.castShadow = m.receiveShadow = true; wait.visible = false; g.add(m); })); return { g, ring, cap };
}
/* Fichier de modèle lu seulement quand on en a besoin (js/gens/…). */
function loadGen(n, then) { if (SCAN_GLB[n] || (SCANS[n] && SCANS[n].ok)) return then(); const s = document.createElement('script'); s.onload = () => { s.remove(); then(); }; s.onerror = () => s.remove(); s.src = 'js/gens/' + n + '.js'; document.head.appendChild(s); }
/* Amphore de terre cuite : elle éclate quand on la percute. */
function amphoraMesh(G) {
  const clay = pbr(0xb06a43, .82, 0);
  put(G, lathe([[0, 0], [6, 1], [7, 4], [11, 14], [15.5, 27], [16.5, 34], [14.5, 41], [8, 47], [5.5, 51], [5.2, 57], [7.6, 59.5], [7.4, 61.5], [5, 61], [4.4, 52], [0, 50]], 22), clay); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[4.6, 57, 0], [11.5, 58, 0], [14.5, 52, 0], [13.6, 41, 0]].map(p => new THREE.Vector3(p[0] * s, p[1], p[2]))); put(G, new THREE.TubeGeometry(c, 10, 1.7, 7), clay); } return G;
}
function shatter(p) {
  const g = geoCache.shard || (geoCache.shard = new THREE.SphereGeometry(15, 5, 4, 0, 1.15, .9, .95).translate(-8, -4, -8)), m = matCache.shard || (matCache.shard = pbr(0xb06a43, .85, 0, { side: THREE.DoubleSide })); puff(p.x, p.y + 18, p.z, 0xc98a62, 8, 150, 5, .5, 150, 600); if (inSight(p.x, p.z)) sfx.bump();
  for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(g, m); o.scale.setScalar(.45 + Math.random() * .55); o.rotation.set(rnd(6), rnd(6), rnd(6)); o.castShadow = true; addDebris(o, p.x + rnd(14), p.y + 8 + Math.random() * 34, p.z + rnd(14), rnd(380) + p.vx * .4, 120 + Math.random() * 230, rnd(380) + p.vz * .4, 3.5); }
}
/* Ballon de cuir cousu, à pousser dans les autres. */
function leatherBall(G) {
  const t = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#7a4a28'; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '40,20,8' : '190,130,80'},${Math.random() * .12})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 3 + Math.random() * 16, 0, TAU); c.fill(); } c.strokeStyle = '#2b1609'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 8; k++) { c.moveTo(k * W / 8, 0); c.lineTo(k * W / 8, H); } c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.strokeStyle = 'rgba(235,205,160,.8)'; c.lineWidth = 2; c.setLineDash([5, 5]); for (const o of [-6, 6]) { c.beginPath(); for (let k = 0; k <= 8; k++) { c.moveTo(k * W / 8 + o, 0); c.lineTo(k * W / 8 + o, H); } c.moveTo(0, H / 2 + o); c.lineTo(W, H / 2 + o); c.stroke(); } });
  put(G, new THREE.SphereGeometry(PROP.ball.r, 28, 18), new THREE.MeshStandardMaterial({ map: t, roughness: .62, envMapIntensity: .5 })); return G;
}
