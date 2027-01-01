'use strict';
/* Les salles : deux arènes de plus pour le mode « Arène ».
   La patinoire (circuit 7) : de la vraie glace rayée, avec ses lignes et ses reflets, des balustrades blanches, des vitres, le public filmé des arènes, et une grande charpente à projecteurs.
   Les autotamponneuses (circuit 8) : un plancher d'acier sous un auvent rayé, des piliers lumineux, cinq autos qui tournent toutes seules, et tout autour la fête foraine la nuit.
   Le contour est un rectangle aux coins arrondis (tracks.js, salle) : ici, t de 0 à 2 pi fait le tour à distance égale, et d est la distance derrière le bord, comme pour les gradins de l'arène (arenes.js, rimAt). */
const SALLE = { tex: {}, masts: [], u: null, roof: null, y: 0, autos: null, jumbo: null, uT: { value: 0 } };
function rimRound(Y, t, d) {
  const r = Y.round, X = Y.rx - r, Z = Y.rz - r, q = Math.PI * r / 2, P = 4 * (X + Z + q), E = EDGE; let s = ((t / TAU) % 1 + 1) % 1 * P, x, z, a;
  if (s < Z) { x = X; z = s; a = 0; } else if ((s -= Z) < q) { x = X; z = Z; a = s / r; } else if ((s -= q) < 2 * X) { x = X - s; z = Z; a = Math.PI / 2; } else if ((s -= 2 * X) < q) { x = -X; z = Z; a = Math.PI / 2 + s / r; }
  else if ((s -= q) < 2 * Z) { x = -X; z = Z - s; a = Math.PI; } else if ((s -= 2 * Z) < q) { x = -X; z = -Z; a = Math.PI + s / r; } else if ((s -= q) < 2 * X) { x = -X + s; z = -Z; a = Math.PI * 1.5; } else if ((s -= 2 * X) < q) { x = X; z = -Z; a = Math.PI * 1.5 + s / r; } else { x = X; z = -Z + s - q; a = 0; }
  E.nx = Math.cos(a); E.nz = Math.sin(a); E.x = Y.cx + x + E.nx * (r + d); E.z = Y.cz + z + E.nz * (r + d); return E;
}
const rimLen = (Y, d) => 4 * (Y.rx + Y.rz - 2 * Y.round) + TAU * (Y.round + (d || 0));
/* Une bande qui suit le bord. prof : points du profil [d, y, v (hauteur dans l'image), clarté] ; reps : nombre d'images sur un tour ; off : décalage ; gap(k) : tronçons laissés vides. */
function rimBand(Y, T, prof, reps, mat, off, gap) {
  const P = [], N = [], U = [], C = [], I = [], n = T.length - 1;
  for (let j = 0; j < prof.length - 1; j++) {
    const a = prof[j], b = prof[j + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, o = P.length / 3; if (b[4]) continue;
    for (let k = 0; k <= n; k++) for (const q of [a, b]) { const r = rimAt(Y, T[k], q[0]), c = q[3] === undefined ? 1 : q[3]; P.push(r.x, q[1], r.z); N.push(r.nx * nr, ny, r.nz * nr); U.push(k / n * reps + (off || 0), q[2]); C.push(c, c, c); if (q === a && k < n && !(gap && gap(k))) { const i = o + k * 2; I.push(i, i + 2, i + 1, i + 2, i + 3, i + 1); } }
  }
  const g = new THREE.BufferGeometry(); for (const [k, A, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(A, s)); g.setIndex(I); const m = own(new THREE.Mesh(g, mat), false, true); m.frustumCulled = false; worldGroup.add(m); return m;
}
/* Sol ou plafond plein, qui a la forme de la salle ; coordonnées locales, centrées. */
function roomPlate(Y, d, y, down) {
  const T = rimSteps(Y, 160, 0), P = [0, 0, 0], N = [0, down ? -1 : 1, 0], I = []; for (let k = 0; k < T.length; k++) { const r = rimAt(Y, T[k], d); P.push(r.x - Y.cx, 0, r.z - Y.cz); N.push(0, down ? -1 : 1, 0); if (k < T.length - 1) down ? I.push(0, k + 1, k + 2) : I.push(0, k + 2, k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.filter((v, i) => i % 3 !== 1), 2)); g.setIndex(I); return g;
}
/* Barres d'une charpente : chacune va de a à b, d'épaisseur e ; tout est réuni en une seule forme. */
function barBag() {
  const B = stoneBag(), G = new THREE.BoxGeometry(1, 1, 1), A = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion();
  return { bar(a, b, e, c, f) { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = A.length(); Q.setFromUnitVectors(Z, A.divideScalar(l)); B.add(G, new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, new THREE.Vector3(e, f || e, l)), 1, c || 1); }, mesh(mat) { G.dispose(); const m = B.mesh(mat); m.receiveShadow = false; m.frustumCulled = false; return m; } };
}
/* Poutre en treillis de a à b (à l'horizontale), entre les hauteurs y0 et y1. */
function trellis(B, a, b, y0, y1, e, step, c) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / step / 2) * 2), at = (k, y) => [a[0] + (b[0] - a[0]) * k / n, y, a[1] + (b[1] - a[1]) * k / n]; B.bar(at(0, y0), at(n, y0), e, c); B.bar(at(0, y1), at(n, y1), e, c); for (let k = 0; k < n; k++) { B.bar(at(k, k % 2 ? y1 : y0), at(k + 1, k % 2 ? y0 : y1), e * .55, c); if (k) B.bar(at(k, y0), at(k, y1), e * .5, c); }
}

/* ---------- images ---------- */
/* Déjà chargée : on attend que le nouveau décor soit construit avant de la poser. */
function crowdImage(then) { if (themeAsked.crowd) { if (IMG.props[ARENA_I]) setTimeout(then); else themeAsked.crowd.push(then); return; } themeAsked.crowd = [then]; loadImg('props', ARENA_I, 'props.webp', () => { for (const f of themeAsked.crowd) f(); }); }
function salleImages(i, apply) {
  crowdImage(apply); for (const [k, f] of [['sky', 'sky.jpg'], ['env', 'env.jpg']]) loadImg(k, i, f, apply);
  const im = (k, f, wrap) => { const t = SALLE.tex[i + k] = blankTex(k === 'road' ? THEMES[i].theme.road : k === 'gradins' ? '#10141c' : '#3a332c'), q = new Image(), free = q.onerror = hold(); q.onload = () => { free(); t.image = q; t.wrapS = wrap || THREE.RepeatWrapping; t.wrapT = k === 'road' || k === 'plafond' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; apply(); }; q.src = f; };
  im('road', 'assets/t' + i + '/road.jpg'); im('reflet', 'assets/t' + i + '/reflet.jpg'); if (THEMES[i].salle === 'glace') im('gradins', 'assets/t7/gradins.webp', THREE.MirroredRepeatWrapping); else im('plafond', 'assets/t8/plafond.jpg');
}
const salleTex = (tr, k) => { loadTheme(tr.index); return SALLE.tex[tr.index + k]; };
function salleTextures() {}

/* ---------- le sol : reflets de toute la salle ----------
   Chaque point renvoie le regard vers le bord ou le plafond, et y lit une image floue de la salle. uG : demi-longueur, demi-largeur, rayon des coins, hauteur du plafond. */
const FLOOR_FS = `
uniform sampler2D uRef, uTop, uLogo; uniform vec3 uC; uniform vec4 uG; uniform float uT; varying vec2 vQ;
float hz(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1.0, 0.0)), f.x), mix(hz(i + vec2(0.0, 1.0)), hz(i + 1.0), f.x), f.y); }
/* Distance signée au bord du sol. */
float rim(vec2 p) { vec2 q = abs(p) - uG.xy + uG.z; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uG.z; }
float line(float d, float w, float aa) { return smoothstep(w + aa, w - aa, abs(d)); }
/* Jusqu'où va le rayon R parti de p avant le mur situé à d derrière le bord. */
float toWall(vec2 p, vec3 R, float d) { vec2 b = uG.xy + d, r = R.xz + vec2(1e-5); vec2 t = (sign(r) * b - p) / r; return min(t.x, t.y); }
`;
const ICE_MAP = `
{ vec2 p = vQ; float aa = max(length(fwidth(p)) * 0.55, 0.6), edge = -rim(p), far = smoothstep(500.0, 2600.0, length(vViewPosition));
  vec3 a = texture2D(map, p / 560.0).rgb, b = texture2D(map, mat2(0.82, 0.57, -0.57, 0.82) * p / 905.0 + 0.37).rgb; float g = (a.g + b.g) * 0.5, wear = clamp((g - 0.90) * 9.0, -1.0, 1.0);
  vec3 ice = vec3(0.835, 0.885, 0.915) * (1.0 + 1.5 * (g - 0.90)); float wash = vz(vec2(p.y * 0.0085, p.x * 0.0006)) - 0.5; ice *= 1.0 + 0.045 * wash + 0.05 * (vz(p * 0.0021) - 0.5);      // passages de la surfaceuse
  ice = mix(ice, vec3(0.93, 0.955, 0.97), 0.45 * smoothstep(70.0, 0.0, edge) * (0.5 + 0.5 * vz(p * 0.05)));      // neige raclée contre la bande
  vec2 q = abs(p); float gx = uG.x - 330.0, red = 0.0, blue = 0.0, crease = 0.0;
  red = max(red, line(p.x, 13.0, aa) * (1.0 - 0.8 * step(0.86, fract(p.y / 74.0)))); red = max(red, line(q.x - gx, 3.4, aa)); blue = max(blue, line(q.x - 640.0, 13.0, aa));
  float rc = length(p); blue = max(blue, line(rc - 395.0, 3.4, aa)); vec2 e = q - vec2(1290.0, 560.0); float re = length(e); red = max(red, line(re - 345.0, 3.4, aa)); red = max(red, smoothstep(27.0 + aa, 27.0 - aa, re));
  { vec2 h = abs(e); red = max(red, max(line(h.y - 17.0, 2.6, aa) * step(42.0, h.x) * step(h.x, 122.0), line(h.x - 42.0, 2.6, aa) * step(17.0, h.y) * step(h.y, 74.0))); red = max(red, line(h.x - 60.0, 2.6, aa) * step(345.0, h.y) * step(h.y, 392.0)); }
  red = max(red, smoothstep(27.0 + aa, 27.0 - aa, length(q - vec2(500.0, 560.0)))); { vec2 c = vec2(gx - q.x, q.y); float r = length(c); if (c.x > -3.0) { crease = smoothstep(165.0 + aa, 165.0 - aa, r) * step(q.y, 122.0); red = max(red, line(r - 165.0, 3.0, aa) * step(q.y, 124.0)); red = max(red, line(q.y - 122.0, 3.0, aa) * step(r, 165.0)); } }
  float fade = 0.80 - 0.16 * wear * (1.0 - far) - 0.10 * vz(p * 0.03); ice = mix(ice, vec3(0.42, 0.68, 0.86), crease * 0.55 * fade); ice = mix(ice, vec3(0.70, 0.09, 0.13), red * fade); ice = mix(ice, vec3(0.08, 0.20, 0.58), blue * fade);
  if (rc < 330.0) { vec4 l = texture2D(uLogo, vec2(p.x, -p.y) / 660.0 + 0.5); ice = mix(ice, l.rgb, l.a * fade * 0.94); }
  diffuseColor.rgb = ice * mix(0.80, 1.0, smoothstep(0.0, 46.0, edge)); }`;
const ICE_REF = `
{ vec3 V = normalize(vec3(vQ.x, 0.0, vQ.y) - uC); vec2 s = (texture2D(map, vQ / 560.0).rg - 0.90) * 0.16 + (vec2(vz(vQ * 0.011), vz(vQ * 0.011 + 9.0)) - 0.5) * 0.012; vec3 R = reflect(V, normalize(vec3(s.x, 1.0, s.y))); R.y = max(R.y, 0.004);
  float t = toWall(vQ, R, 4.0), h = R.y * t; if (h > 107.0) { t = toWall(vQ, R, clamp((h - 107.0) * 1.7, 0.0, 640.0)); h = R.y * t; } vec2 P = vQ + R.xz * t; float v = h < 107.0 ? h / 107.0 * 0.065 : h < 400.0 ? 0.065 + (h - 107.0) / 293.0 * 0.305 : h < 920.0 ? 0.37 + (h - 400.0) / 520.0 * 0.32 : 0.69 + min((h - 920.0) / 600.0, 0.3);
  vec3 c = texture2D(uRef, vec2(abs(P.x) > uG.x ? P.y / 2600.0 + 0.25 : P.x / 5200.0 + 0.25, clamp(v, 0.01, 0.99))).rgb; float tc = uG.w / R.y; vec2 L = vQ + R.xz * tc; if (tc < t) { c = vec3(0.07, 0.08, 0.10); }
  vec2 g = abs(fract(vec2(L.x / 520.0 + 0.5, L.y / 560.0 + 0.5)) - 0.5) * vec2(520.0, 560.0); float inr = step(abs(L.x), 2400.0) * step(abs(L.y), 1700.0), k = exp(-dot(g * vec2(0.020, 0.030), g * vec2(0.020, 0.030))) + 0.20 * exp(-dot(g, g) * 0.00006);      // les projecteurs
  float F = 0.035 + 0.62 * pow(1.0 - clamp(-V.y, 0.0, 1.0), 4.2); outgoingLight = mix(outgoingLight, c * 0.95, F) + vec3(1.0, 0.99, 0.96) * k * inr * (0.05 + 0.9 * F); }`;
const STEEL_MAP = `
{ vec2 p = vQ; float edge = -rim(p); vec3 a = texture2D(map, p / 1180.0).rgb; float n = vz(p * 0.0032) * 0.6 + vz(p * 0.011 + 5.0) * 0.4; vec3 c = a * 1.75 * (0.80 + 0.42 * n);
  c = mix(c, vec3(dot(c, vec3(0.333))) * vec3(1.0, 0.985, 0.96), 0.45); c *= 1.0 - 0.45 * smoothstep(60.0, 0.0, edge) * (0.6 + 0.4 * vz(p * 0.04)); diffuseColor.rgb = c; }`;
const STEEL_REF = `
{ vec3 V = normalize(vec3(vQ.x, 0.0, vQ.y) - uC); vec3 tx = texture2D(map, vQ / 1180.0).rgb; float l = dot(tx, vec3(0.333)); vec2 u = vQ / 1180.0 * vec2(2.0, 4.0); u.x += 0.5 * mod(floor(u.y), 2.0); vec2 id = floor(u);
  vec2 s = (vec2(hz(id), hz(id + 7.0)) - 0.5) * 0.020 + (vec2(vz(vQ * 0.010), vz(vQ * 0.010 + 4.0)) - 0.5) * 0.011 + (vec2(vz(vQ * 0.09), vz(vQ * 0.09 + 2.0)) - 0.5) * 0.012; vec3 R = reflect(V, normalize(vec3(s.x, 1.0, s.y))); R.y = max(R.y, 0.004);
  float t = toWall(vQ, R, 60.0), h = R.y * t; vec2 P = vQ + R.xz * t; float along = abs(P.x) > uG.x + 58.0 ? P.y : P.x; vec2 L = vQ + R.xz * uG.w / R.y; float bl = 0.5 + 0.5 * vz(vQ * 0.02);
  vec3 top = texture2DLodEXT(uTop, L / 1300.0, 6.0).rgb * vec3(0.50, 0.42, 0.34); float g = abs(fract(L.x / 580.0) - 0.5) * 580.0; top += vec3(1.0, 0.76, 0.44) * (exp(-g * g * 0.00032) * 0.42 * bl + 0.05);      // les rangées d'ampoules, fondues par l'usure de l'acier
  vec3 sign = mix(vec3(0.42, 0.13, 0.08), vec3(0.62, 0.36, 0.14), 0.5 + 0.5 * sin(along * 0.0123)) + vec3(1.0, 0.76, 0.42) * 0.16;
  vec3 c = texture2DLodEXT(uRef, vec2(atan(R.z, R.x) * 0.15915494 + 0.5, clamp((degrees(asin(R.y)) + 15.0) / 57.0, 0.0, 1.0)), 1.5).rgb * 1.25; if (h < 150.0) c *= 0.55 + 0.3 * vz(vec2(along * 0.03, 1.0));
  { float w = abs(fract(along / 583.3 + 0.5) - 0.5) * 583.3; float hue = along * 0.0021 + uT * 0.12; c += (0.55 + 0.45 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + hue))) * (exp(-w * w * 0.0022) + 0.28 * exp(-w * w * 0.0002)) * (0.45 + 0.65 * vz(vQ * vec2(0.05, 0.05))); }
  c = mix(c, sign, smoothstep(500.0, 600.0, h)); c = mix(c, top, smoothstep(610.0, 860.0, h));
  float F = 0.15 + 0.66 * pow(1.0 - clamp(-V.y, 0.0, 1.0), 3.0); F *= 0.55 + 1.9 * l; outgoingLight = outgoingLight * (1.0 - 0.6 * F) + c * F; }`;
function floorMesh(tr, H) {
  const Y = tr.LY, ice = tr.def.salle === 'glace', U = { uRef: { value: salleTex(tr, 'reflet') }, uTop: { value: ice ? null : salleTex(tr, 'plafond') }, uLogo: { value: ice ? iceLogo() : null }, uC: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector4(Y.rx, Y.rz, Y.round, H) }, uT: SALLE.uT };
  const m = new THREE.MeshPhongMaterial({ map: salleTex(tr, 'road'), specular: 0x050505, shininess: 8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.extensions = { derivatives: true, shaderTextureLOD: true }; m.customProgramCacheKey = () => 'salle' + tr.index; SALLE.u = U;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = 'varying vec2 vQ;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vQ = position.xz;'); sh.fragmentShader = FLOOR_FS + sh.fragmentShader.replace('#include <map_fragment>', ice ? ICE_MAP : STEEL_MAP).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', (ice ? ICE_REF : STEEL_REF) + '\n gl_FragColor = vec4( outgoingLight, diffuseColor.a );'); };
  const M = own(new THREE.Mesh(roomPlate(Y, 6, 0), m), false, true); M.position.set(Y.cx, .7, Y.cz); M.frustumCulled = false; worldGroup.add(M); return M;
}
/* Dessine le logo du jeu, centré en (x, y), large de w ; s'il n'est pas encore chargé, il le sera plus tard. */
const LOGO_IM = document.querySelector('#logo img');
function logoOn(c, x, y, w, late) { const h = w * 389 / 1200, go = () => { c.drawImage(LOGO_IM, x - w / 2, y - h / 2, w, h); if (late) late(); }; if (LOGO_IM && LOGO_IM.complete) { if (LOGO_IM.naturalWidth) go(); } else if (LOGO_IM && late) LOGO_IM.addEventListener('load', go, { once: true }); }
/* Le rond central, peint sous la glace. */
function iceLogo() {
  return SALLE.logo || (SALLE.logo = canvasTex(1024, 1024, (c, W) => { c.translate(W / 2, W / 2); c.textAlign = 'center'; c.lineJoin = 'round'; c.fillStyle = '#16337e'; c.beginPath(); c.arc(0, 0, 410, 0, TAU); c.fill(); c.fillStyle = '#f0f4f6'; c.beginPath(); c.arc(0, 0, 384, 0, TAU); c.fill(); c.strokeStyle = '#c3232c'; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, 366, 0, TAU); c.stroke();
    const star = () => { c.fillStyle = '#16337e'; for (const [x, y, q] of [[0, 214, 62], [-112, 196, 34], [112, 196, 34], [0, -214, 40]]) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? q * .42 : q; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } }; star(); logoOn(c, -8, -12, 672, () => { if (SALLE.logo) SALLE.logo.needsUpdate = true; });
  }));
}

/* ---------- la patinoire ---------- */
const RINK = { y0: 118, d0: 92, rows: 9, h: 32, dep: 60, roof: 1190, seg: 162 };
/* La bande : panneaux blancs marqués par les chocs, plinthe jaune. */
function boardTex() {
  return SALLE.board || (SALLE.board = (() => { const t = canvasTex(4096, 256, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3f5f6'); g.addColorStop(.8, '#e4e8ea'); g.addColorStop(1, '#d2d7d9'); c.fillStyle = g; c.fillRect(0, 0, W, H); const R = seeded(77), P = 8, w = W / P;
    const txt = (x, s, css, size, sp) => { c.save(); c.translate(x, 104); c.font = `italic 900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = css; c.fillText(s, 0, 4); c.restore(); };
    for (const [k, bg] of [[1, '#17357f'], [4, '#b51f28'], [6, '#14181f']]) { c.fillStyle = bg; c.fillRect(k * w + 14, 22, w - 28, 166); } txt(w * .5, 'MINI BOLIDES', '#17357f', 74); txt(w * 1.5, 'MINI BOLIDES', '#f4f6f8', 74); txt(w * 2.5, 'GARAGE', '#c3232c', 92); txt(w * 3.5, 'MINI BOLIDES', '#14181f', 74); txt(w * 4.5, 'À FOND !', '#ffd34a', 92); txt(w * 5.5, 'MINI BOLIDES', '#17357f', 74); txt(w * 6.5, 'GLISSE', '#ffffff', 92); txt(w * 7.5, 'MINI BOLIDES', '#c3232c', 74);
    c.fillStyle = '#e9b715'; c.fillRect(0, 214, W, 42); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 211, W, 3); for (let k = 0; k < P * 2; k++) { c.fillStyle = 'rgba(40,50,60,.55)'; c.fillRect(k * w / 2 - 1.5, 0, 3, H); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(k * w / 2 + 2, 0, 2, H); }
    for (let k = 0; k < 520; k++) { const x = R() * W, y = 60 + R() * 150, l = 10 + R() * R() * 170; c.strokeStyle = R() < .6 ? `rgba(28,28,32,${.08 + R() * .3})` : `rgba(120,130,140,${.15 + R() * .25})`; c.lineWidth = .8 + R() * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (R() - .5) * 16); c.stroke(); } for (let k = 0; k < 60; k++) { const x = R() * W, y = 90 + R() * 110, r = 5 + R() * 9; c.fillStyle = `rgba(15,15,18,${.15 + R() * .4})`; c.beginPath(); c.ellipse(x, y, r, r * .5, R(), 0, TAU); c.fill(); }      // coups de crosse et de pare-chocs
  }); t.wrapS = THREE.RepeatWrapping; return t; })());
}
/* Reflets blafards sur les vitres. */
function glassTex() { return SALLE.glass || (SALLE.glass = (() => { const t = canvasTex(1024, 256, (c, W, H) => { const R = seeded(5); c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(190,215,230,.07)'; c.fillRect(0, 0, W, H); for (let k = 0; k < 26; k++) { const x = R() * W, w = 14 + R() * 90, a = .03 + R() * .09, g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(235,245,255,0)'); g.addColorStop(.5, `rgba(235,245,255,${a})`); g.addColorStop(1, 'rgba(235,245,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w - 60, H); c.lineTo(x - 60, H); c.fill(); } c.fillStyle = 'rgba(240,248,255,.6)'; c.fillRect(0, 0, W, 4); for (let k = 0; k < 120; k++) { c.fillStyle = `rgba(230,238,245,${.03 + R() * .08})`; c.beginPath(); c.arc(R() * W, 90 + R() * 160, 2 + R() * 9, 0, TAU); c.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; })()); }
/* Dossiers bleus, l'un à côté de l'autre. */
function seatTex() { return SALLE.seat || (SALLE.seat = (() => { const t = canvasTex(512, 128, (c, W, H) => { c.fillStyle = '#0a0e16'; c.fillRect(0, 0, W, H); for (let k = 0; k < 4; k++) { const x = k * 128 + 9, g = c.createLinearGradient(0, 8, 0, H); g.addColorStop(0, '#3f69b0'); g.addColorStop(.18, '#25498c'); g.addColorStop(1, '#132a57'); c.fillStyle = g; rr(c, x, 8, 110, 128, 20); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, x + 12, 13, 86, 5, 2); c.fill(); c.fillStyle = 'rgba(0,0,0,.22)'; rr(c, x + 18, 44, 74, 92, 14); c.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; })()); }
const vcol = o => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .9, envMapIntensity: .25 }, o));
/* Place le public assis sur n rangs ; free(x, z) : pas de siège ici. */
function rinkCrowd(Y, aisles) {
  const K = RINK, A = [], C = [], R = seeded(812); for (let k = 0; k < K.rows; k++) {
    const d = K.d0 + k * K.dep + 26, y = K.y0 + k * K.h, L = rimLen(Y, d), n = Math.round(L / 47), S = aisles.map(t => { const r = rimAt(Y, t, d); return [r.x, r.z]; }), fill = k < 6 ? .93 : .84;
    for (let q = 0; q < n; q++) { const t = q / n * TAU, r0 = rimAt(Y, t, 0), hole = Math.sin(t * 7 + k) * Math.sin(t * 3.1 + 2); if (R() > fill + hole * .1 || S.some(s => Math.abs(s[0] - r0.x - r0.nx * d) + Math.abs(s[1] - r0.z - r0.nz * d) < 58)) continue; const r = rimAt(Y, t, d); A.push(r.x + (R() - .5) * 6, y, r.z + (R() - .5) * 6, Math.atan2(r.nz, r.nx)); C.push(Math.floor(R() * 16), R(), .93 + R() * .16, (.66 - k * .022) * (.86 + R() * .22)); }
  } crowdMesh(A, C);
}
function buildRink(tr) {
  const Y = tr.LY, K = RINK, T = rimSteps(Y, K.seg, 0), y1 = K.y0 + K.rows * K.h, d1 = K.d0 + K.rows * K.dep, floor = floorMesh(tr, K.roof - 60), len = rimLen(Y);
  // la bande, sa lisse bleue, les vitres et leurs montants
  rimBand(Y, T, [[2, 0, 0], [2, 104, 1]], Math.round(len / 1600), matCache.board || (matCache.board = new THREE.MeshStandardMaterial({ map: boardTex(), roughness: .42, envMapIntensity: .55 }))); rimBand(Y, T, [[2, 104, 0, .7], [-4, 104, 0, .8], [-4, 111, 0, 1.15], [16, 111, 0, 1.2]], 1, matCache.lisse || (matCache.lisse = vcol({ color: 0x1f56b4, roughness: .45, envMapIntensity: .5 })));
  const G = rimBand(Y, T, [[8, 111, 0], [8, 300, 1]], Math.round(len / 760), matCache.vitre || (matCache.vitre = dryMat(new THREE.MeshBasicMaterial({ map: glassTex(), transparent: true, depthWrite: false })))); G.renderOrder = 5; G.receiveShadow = false;
  const n = Math.round(len / 215), M = own(new THREE.InstancedMesh(new THREE.BoxGeometry(5, 192, 8).translate(0, 96, 0), alu(), n), false, false); M.frustumCulled = false; for (let k = 0; k < n; k++) M.setMatrixAt(k, rimFrame(Y, k / n * TAU, 10, 110)); worldGroup.add(M);
  // les gradins : contremarches et marches de béton, rangées de sièges, escaliers
  const prof = [[22, 0, 0, .3], [K.d0, 0, 0, .3], [K.d0, K.y0, 0, .5]], seats = []; for (let k = 0; k < K.rows; k++) { const d = K.d0 + k * K.dep, y = K.y0 + k * K.h; if (k) prof.push([d, y - K.h, 0, .28], [d, y, 0, .5]); prof.push([d, y, 0, .62], [d + K.dep, y, 0, .34]); seats.push([d + 40, y + 24, 0, .55, 1], [d + 48, y + 74, 1, .95 - k * .03]); } prof.push([d1, y1 - K.h, 0, .3], [d1, y1 + 22, 0, .5]);
  const beton = matCache.betonR || (matCache.betonR = vcol({ color: 0x8b919b })), isle = k => k % 9 === 4; rimBand(Y, T, prof, 1, beton); rimBand(Y, T, seats, Math.round(len / 190), matCache.siege || (matCache.siege = vcol({ map: seatTex(), roughness: .55 })), 0, isle);
  const aisles = []; for (let k = 4; k < K.seg; k += 9) aisles.push((T[k] + T[k + 1]) / 2); const st = own(new THREE.InstancedMesh(new THREE.BoxGeometry(64, K.h / 2, 30), pbr(0x9a9fa8, .9, 0), aisles.length * (K.rows - 1)), false, true); st.frustumCulled = false; aisles.forEach((t, i) => { for (let k = 0; k < K.rows - 1; k++) st.setMatrixAt(i * (K.rows - 1) + k, rimFrame(Y, t, K.d0 + (k + 1) * K.dep - 15, K.y0 + k * K.h + K.h / 4)); }); worldGroup.add(st);
  rinkCrowd(Y, aisles);
  // au-dessus, la photo du deuxième étage, puis le mur jusqu'au toit
  const wall = rimBand(Y, T, [[d1 + 6, y1 - 6, 0], [d1 + 6, y1 + 520, 1]], 4, new THREE.MeshBasicMaterial({ map: salleTex(tr, 'gradins'), color: 0xd8dce2 }), .5); wall.receiveShadow = false; rimBand(Y, T, [[d1 + 6, y1 + 520, 0, .16], [d1 + 6, K.roof + 10, 0, .08]], 1, matCache.mur || (matCache.mur = new THREE.MeshBasicMaterial({ color: 0x5a7fb8, vertexColors: true })));
  buildRoof(Y, d1); return floor;
}
/* La charpente, les projecteurs, les drapeaux et le grand cube d'affichage : on les cache quand la caméra passe au-dessus. */
function buildRoof(Y, d1) {
  const K = RINK, G = SALLE.roof = new THREE.Group(), X = Y.rx + d1, Z = Y.rz + d1, B = barBag(), L = []; SALLE.y = K.roof - 40; worldGroup.add(G);
  const deck = own(new THREE.Mesh(roomPlate(Y, d1 + 30, 0, true), new THREE.MeshBasicMaterial({ map: SALLE.deck || (SALLE.deck = (() => { const t = canvasTex(256, 256, (c, W) => { c.fillStyle = '#23272e'; c.fillRect(0, 0, W, W); for (let k = 0; k < 8; k++) { c.fillStyle = '#1a1d23'; c.fillRect(k * 32, 0, 14, W); c.fillStyle = '#2d323a'; c.fillRect(k * 32 + 14, 0, 3, W); } c.fillStyle = '#343a44'; c.fillRect(0, 0, W, 12); c.fillStyle = '#15171c'; c.fillRect(0, 12, W, 8); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300); return t; })()) })), false, false); deck.position.set(Y.cx, K.roof, Y.cz); deck.frustumCulled = false; G.add(deck);
  for (let k = -5; k <= 5; k++) { const x = Y.cx + k * 520, z = Math.min(Z, Z - Math.max(0, Math.abs(x - Y.cx) - (X - 900)) * .7); trellis(B, [x, Y.cz - z], [x, Y.cz + z], K.roof - 150, K.roof - 18, 17, 150, .85); for (let q = -3; q <= 3; q++) if (Math.abs(q * 560) < z - 120) L.push([x, Y.cz + q * 560]); }
  for (const s of [-1, 1]) for (const z of [460, 1180]) trellis(B, [Y.cx - X + 300, Y.cz + s * z], [Y.cx + X - 300, Y.cz + s * z], K.roof - 130, K.roof - 40, 11, 260, .7); G.add(B.mesh(matCache.acierR || (matCache.acierR = new THREE.MeshBasicMaterial({ color: 0x6d747f, vertexColors: true }))));
  const n = L.length, H = own(new THREE.InstancedMesh(new THREE.BoxGeometry(150, 26, 56), pbr(0x15171b, .6, .3), n), false, false), F = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), n * 3), false, false); H.frustumCulled = F.frustumCulled = false; L.forEach(([x, z], k) => { H.setMatrixAt(k, _m.makeTranslation(x, K.roof - 172, z)); for (let q = 0; q < 3; q++) F.setMatrixAt(k * 3 + q, _m.makeScale(38, 1, 40).setPosition(x + (q - 1) * 48, K.roof - 186, z)); }); G.add(H, F);
  // drapeaux
  const cloth = SALLE.cloth || (SALLE.cloth = canvasTex(256, 384, (c, W, Q) => { c.clearRect(0, 0, W, Q); c.beginPath(); c.moveTo(6, 0); c.lineTo(W - 6, 0); c.lineTo(W - 6, Q - 70); c.lineTo(W / 2, Q - 4); c.lineTo(6, Q - 70); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 9; k++) { const x = k * 30, g = c.createLinearGradient(x, 0, x + 30, 0); g.addColorStop(0, 'rgba(0,0,0,.30)'); g.addColorStop(.45, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.26)'); c.fillStyle = g; c.fillRect(x, 0, 30, Q); } const g = c.createLinearGradient(0, 0, 0, Q); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(.3, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, Q); c.font = `italic 900 58px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('MINI', W / 2, 150); c.font = `italic 900 46px ${FONT}`; c.fillText('BOLIDES', W / 2, 200); }));
  const D = []; for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) D.push([Y.cx + k * 520, Y.cz + s * 900]); const W = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(150, 225), new THREE.MeshBasicMaterial({ map: cloth, transparent: true, alphaTest: .5, side: THREE.DoubleSide }), D.length), false, false); W.frustumCulled = false; D.forEach(([x, z], k) => { W.setMatrixAt(k, _m.makeTranslation(x, K.roof - 285, z)); W.setColorAt(k, _c.set([0xb3202a, 0x15803f, 0xd9a514, 0x1d4fae][k % 4])); }); G.add(W);
  // le cube d'affichage
  const J = SALLE.jumbo || (SALLE.jumbo = { t: canvasTex(768, 448, () => {}), key: '' }); J.key = ''; const box = own(new THREE.Mesh(new THREE.BoxGeometry(430, 262, 430), pbr(0x14161b, .5, .4)), false, false); box.position.set(Y.cx, 905, Y.cz); G.add(box); for (let k = 0; k < 4; k++) { const s = own(new THREE.Mesh(new THREE.PlaneGeometry(404, 236), new THREE.MeshBasicMaterial({ map: J.t })), false, false), a = k * Math.PI / 2; s.position.set(Y.cx + Math.sin(a) * 217, 905, Y.cz + Math.cos(a) * 217); s.rotation.y = a; G.add(s); } const cab = barBag(); for (const [x, z] of [[-190, -190], [190, -190], [-190, 190], [190, 190]]) cab.bar([Y.cx + x, 1036, Y.cz + z], [Y.cx + x * .8, K.roof - 60, Y.cz + z * .8], 5, .5); G.add(cab.mesh(matCache.acierR));
}
function drawJumbo() {
  const J = SALLE.jumbo; if (!J || track.def.salle !== 'glace') return; const run = gstate === 'race' || gstate === 'countdown' || gstate === 'done', n = alive().length, s = Math.floor(raceTime), key = run ? n + ':' + s : 'x'; if (J.key === key) return; J.key = key; const c = J.t.image.getContext('2d'), W = 768, H = 448; c.fillStyle = '#05070c'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; logoOn(c, W / 2, 78, 440);
  if (run) { c.fillStyle = '#ff3b30'; c.font = `900 178px ${FONT}`; c.fillText(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), W / 2, 300); c.fillStyle = '#e9f2ff'; c.font = `800 66px ${FONT}`; c.fillText(n + (lang === 'fr' ? ' EN PISTE' : ' LEFT'), W / 2, 398); } else { c.fillStyle = '#e9f2ff'; c.font = `italic 900 150px ${FONT}`; c.fillText(lang === 'fr' ? 'À FOND !' : 'FLAT OUT!', W / 2, 310); }
  c.fillStyle = 'rgba(0,0,0,.34)'; for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 2, H); for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2); J.t.needsUpdate = true;
}
/* Palet géant : une galette de caoutchouc qui file très loin. */
function puckMesh(G) { const m = pbr(0x17181b, .55, 0), e = canvasTex(256, 256, (c, W) => { c.fillStyle = '#1b1c20'; c.fillRect(0, 0, W, W); c.translate(W / 2, W / 2); c.strokeStyle = '#e8e4da'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 96, 0, TAU); c.stroke(); c.fillStyle = '#e8e4da'; c.textAlign = 'center'; c.font = `italic 900 58px ${FONT}`; c.fillText('MINI', 0, -4); c.font = `italic 900 40px ${FONT}`; c.fillText('BOLIDES', 0, 38); }); put(G, lathe([[25, 0], [27, 2], [27, 18], [25, 20]], 36), m); put(G, new THREE.CircleGeometry(25, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: e, roughness: .55 }), 0, 20, 0); return G; }

/* ---------- les autotamponneuses ---------- */
const FAIR = { roof: 700, deck: 300 };
function signTex() {
  return SALLE.sign || (SALLE.sign = (() => { const t = canvasTex(2048, 256, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8a1420'); g.addColorStop(.5, '#c4262e'); g.addColorStop(1, '#7a0f1a'); c.fillStyle = g; c.fillRect(0, 0, W, H); const R = seeded(3);
    for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#e8b02c' : '#1d4c8f'; c.beginPath(); const x = k * 256; c.moveTo(x, 0); c.lineTo(x + 90, 0); c.quadraticCurveTo(x + 128, H * .5, x + 90, H); c.lineTo(x, H); c.quadraticCurveTo(x + 38, H * .5, x, 0); c.fill(); }
    for (const [x, s, w] of [[512, 'MINI BOLIDES', 760], [1536, 'AUTOS TAMPONNEUSES', 900]]) { c.save(); c.translate(x, H / 2); c.fillStyle = '#fff2cf'; rr(c, -w / 2, -84, w, 168, 80); c.fill(); c.strokeStyle = '#d99a1c'; c.lineWidth = 10; c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `italic 900 ${s.length > 13 ? 84 : 112}px ${FONT}`; c.strokeStyle = '#3a0810'; c.lineWidth = 16; c.strokeText(s, 0, 8); c.fillStyle = '#e2333a'; c.fillText(s, 0, 8); c.restore(); }
    c.fillStyle = '#e8b02c'; c.fillRect(0, 0, W, 12); c.fillRect(0, H - 12, W, 12); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(20,8,4,${R() * .12})`; c.fillRect(R() * W, R() * H, 1 + R() * 3, 6 + R() * 40); } }); t.wrapS = THREE.RepeatWrapping; return t; })());
}
/* Tôle larmée : des grains en relief, croisés, polis par les pas. */
function plateTex() { return SALLE.plate || (SALLE.plate = (() => { const t = canvasTex(256, 256, (c, W) => { c.fillStyle = '#85878a'; c.fillRect(0, 0, W, W); const R = seeded(9); for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(${R() < .5 ? '40,38,36' : '190,190,188'},${.03 + R() * .07})`; c.beginPath(); c.arc(R() * W, R() * W, 4 + R() * 22, 0, TAU); c.fill(); } for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { c.save(); c.translate(i * 32, j * 32); c.rotate((i + j) % 2 ? .785 : -.785); c.fillStyle = 'rgba(25,25,28,.55)'; c.beginPath(); c.ellipse(1.5, 2, 13, 4.2, 0, 0, TAU); c.fill(); c.fillStyle = '#b9bbbe'; c.beginPath(); c.ellipse(0, 0, 12, 3.4, 0, 0, TAU); c.fill(); c.fillStyle = '#dfe1e3'; c.beginPath(); c.ellipse(-1, -1, 8, 1.3, 0, 0, TAU); c.fill(); c.restore(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })()); }
/* Pilier : aluminium brossé, bas noirci par les coups, plaque et rivets. */
function pillarTex() { return SALLE.pillar || (SALLE.pillar = canvasTex(128, 1024, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#74797f'); g.addColorStop(.12, '#aeb3b8'); g.addColorStop(.5, '#8d9298'); g.addColorStop(.88, '#b4b9be'); g.addColorStop(1, '#6c7177'); c.fillStyle = g; c.fillRect(0, 0, W, H); const R = seeded(21); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${R() < .5 ? '30,30,34' : '235,238,240'},${.02 + R() * .06})`; c.fillRect(R() * W, R() * H, 1, 20 + R() * 160); } const d = c.createLinearGradient(0, H, 0, H * .72); d.addColorStop(0, 'rgba(24,20,18,.75)'); d.addColorStop(1, 'rgba(24,20,18,0)'); c.fillStyle = d; c.fillRect(0, H * .7, W, H * .3); for (const y of [12, 500, 512, 1000]) { c.fillStyle = 'rgba(20,20,22,.5)'; c.fillRect(0, y, W, 4); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, y + 4, W, 2); } for (const y of [30, 480, 535, 980]) for (const x of [16, 112]) { c.fillStyle = '#4c5055'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = '#d5d8db'; c.beginPath(); c.arc(x - 1, y - 1.5, 2.6, 0, TAU); c.fill(); } })); }
/* Ampoules : elles s'allument l'une après l'autre. L : positions ; m : couleur. */
function bulbs(L, r) {
  const m = matCache.ampoule || (matCache.ampoule = (() => { const q = new THREE.MeshBasicMaterial({ color: 0xffffff }); q.onBeforeCompile = sh => { sh.uniforms.uT = SALLE.uT; sh.vertexShader = 'uniform float uT; varying float vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = 0.62 + 0.38 * sin((instanceMatrix[3].x + instanceMatrix[3].z) * 0.028 - uT * 5.0);'); sh.fragmentShader = 'varying float vB;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(0.75, 0.38, 0.12), vec3(1.0, 0.93, 0.72), vB);'); }; return q; })()), M = own(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 0), m, L.length), false, false); M.frustumCulled = false; L.forEach((p, k) => M.setMatrixAt(k, _m.makeTranslation(...p))); return M;
}
function buildFair(tr) {
  const Y = tr.LY, K = FAIR, T = rimSteps(Y, 150, 0), floor = floorMesh(tr, K.roof - 40), len = rimLen(Y), G = SALLE.roof = new THREE.Group(); SALLE.y = K.roof - 30; worldGroup.add(G);
  // la bordure : une cornière d'acier et son boudin de caoutchouc, puis le trottoir de tôle striée et sa main courante
  rimBand(Y, T, [[4, 0, 0, .5], [0, 8, 0, .8], [0, 26, 0, 1.1], [5, 33, 0, 1.3], [16, 35, 0, 1.1]], 1, matCache.boudin || (matCache.boudin = vcol({ color: 0x2a2a2c, roughness: .6, envMapIntensity: .5 }))); rimBand(Y, T, [[16, 35, 0, .9], [22, 30, 0, .8], [22, 30, 0, 1], [K.deck, 30, 3.4, .85], [K.deck, 0, 3.6, .4]], Math.round(len / 84), matCache.strie || (matCache.strie = vcol({ map: plateTex(), roughness: .46, metalness: .45, envMapIntensity: .9 })));
  const rail = matCache.railF || (matCache.railF = pbr(0xb9bdc4, .3, .85)); for (const [y, r] of [[128, 3.4], [80, 2.4]]) rimBand(Y, T, [[K.deck - 14, y - r, 0], [K.deck - 14 - r, y, 0], [K.deck - 14, y + r, 0]], 1, rail); const np = Math.round(rimLen(Y, K.deck - 14) / 130), P = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(2.8, 2.8, 100, 6).translate(0, 50, 0), rail, np), false, false); P.frustumCulled = false; for (let k = 0; k < np; k++) P.setMatrixAt(k, rimFrame(Y, k / np * TAU, K.deck - 14, 30)); worldGroup.add(P);
  // les piliers d'aluminium et leurs bandes lumineuses
  const S = []; for (const s of [-1, 1]) { for (let k = -2; k <= 2; k++) S.push([Y.cx + k * 583.3, Y.cz + s * (Y.rz + 62), s > 0 ? Math.PI : 0]); for (const q of [-.5, .5]) S.push([Y.cx + s * (Y.rx + 62), Y.cz + q * 583.3, s > 0 ? -Math.PI / 2 : Math.PI / 2]); } for (let k = 0; k < 4; k++) { const r = rimAt(Y, 0, 0), a = (k + .5) * Math.PI / 2, x = Math.cos(a), z = Math.sin(a), R = Y.round + 62; S.push([Y.cx + Math.sign(x) * (Y.rx - Y.round) + x * R, Y.cz + Math.sign(z) * (Y.rz - Y.round) + z * R, Math.atan2(-x, -z)]); }
  const post = own(new THREE.InstancedMesh(new THREE.BoxGeometry(58, K.roof - 30, 46).translate(0, (K.roof - 30) / 2 + 30, 0), matCache.pilier || (matCache.pilier = new THREE.MeshStandardMaterial({ map: pillarTex(), roughness: .34, metalness: .55, envMapIntensity: 1.3 })), S.length), true, true), led = own(new THREE.InstancedMesh(new THREE.BoxGeometry(9, 520, 4).translate(0, 320, 24.5), matCache.led || (matCache.led = (() => { const q = new THREE.MeshBasicMaterial({ color: 0xffffff }); q.onBeforeCompile = sh => { sh.uniforms.uT = SALLE.uT; sh.vertexShader = 'varying vec4 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = instanceMatrix * vec4(position, 1.0);'); sh.fragmentShader = 'uniform float uT; varying vec4 vW;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = (0.58 + 0.42 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + (vW.x + vW.z) * 0.0021 + vW.y * 0.0009 + uT * 0.12))) * (0.75 + 0.25 * sin(vW.y * 0.05 - uT * 6.0));'); }; return q; })()), S.length * 2), false, false); post.frustumCulled = led.frustumCulled = false;
  S.forEach(([x, z, a], k) => { _q.setFromAxisAngle(_up, a); post.setMatrixAt(k, _m.compose(_p.set(x, 0, z), _q, _s.set(1, 1, 1))); for (const s of [0, 1]) led.setMatrixAt(k * 2 + s, _m.compose(_p.set(x + Math.cos(a) * (s ? 17 : -17), 0, z - Math.sin(a) * (s ? 17 : -17)), _q, _s.set(1, 1, 1))); }); worldGroup.add(post, led);
  // le fronton, l'auvent rayé et sa charpente à ampoules
  const front = rimBand(Y, T, [[36, K.roof - 150, 0], [30, K.roof - 6, 1]], Math.round(len / 1500), new THREE.MeshBasicMaterial({ map: signTex(), color: 0xc9b8a4 })); worldGroup.remove(front); G.add(front);
  const dais = own(new THREE.Mesh(roomPlate(Y, 420, 0, true), new THREE.MeshBasicMaterial({ map: salleTex(tr, 'plafond'), color: 0x8f7c66 })), false, false); { const u = dais.geometry.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) / 1300, u.getY(k) / 1300); } dais.position.set(Y.cx, K.roof, Y.cz); dais.frustumCulled = false; G.add(dais);
  const B = barBag(), L = []; for (let k = -2.5; k <= 2.5; k++) { const x = Y.cx + k * 580, z = Y.rz + 40; trellis(B, [x, Y.cz - z], [x, Y.cz + z], K.roof - 92, K.roof - 12, 9, 92, .8); for (let q = -14; q <= 14; q++) L.push([x, K.roof - 102, Y.cz + q * 70]); } G.add(B.mesh(matCache.acierF || (matCache.acierF = new THREE.MeshBasicMaterial({ color: 0x8d8274, vertexColors: true }))));
  { const n = Math.round(len / 62); for (let k = 0; k < n; k++) for (const [d, y] of [[31, K.roof - 158], [26, K.roof - 2]]) { const r = rimAt(Y, k / n * TAU, d); L.push([r.x, y, r.z]); } } G.add(bulbs(L, 7));
  // les badauds, debout derrière la bordure, par petits groupes
  { const A = [], C = [], R = seeded(66); for (let g = 0; g < 74; g++) { const t = R() * TAU, m = 2 + Math.floor(R() * 5); for (let k = 0; k < m; k++) { const d = 120 + R() * 150, q = t + (k - m / 2) * (46 + R() * 16) / len * TAU, r = rimAt(Y, q, d); if (S.some(s => Math.hypot(s[0] - r.x, s[1] - r.z) < 60)) continue; A.push(r.x, 30, r.z, Math.atan2(r.nz, r.nx) + (R() - .5) * .5); C.push(Math.floor(R() * 16), R(), .95 + R() * .2, .62 + R() * .22); } } crowdMesh(A, C, true); }
  return floor;
}
/* Où est l'auto k à l'instant t : une courbe qui ne se répète presque jamais, dans sa propre zone. Tous les téléphones en ligne calculent la même chose. */
function autoAt(k, t, o) { const Y = track.LY, w = .46 + .07 * (k * 2 % 5) / 4, u = .27 + .05 * (k * 3 % 5) / 4, a = k * 1.9 + .6, b = k * 2.6; o.x = Y.cx + (k - 2) * 600 + 185 * Math.sin(w * t + a); o.z = Y.cz + 640 * Math.sin(u * t + b); o.vx = 185 * w * Math.cos(w * t + a); o.vz = 640 * u * Math.cos(u * t + b); return o; }
const _au = { x: 0, z: 0, vx: 0, vz: 0 };
/* Avance les autos ; un choc les fait reculer et tourner, puis elles reviennent sur leur courbe. */
function stepAutos(dt) {
  if (!track.LY.bounce) return; const t = 30 + (gstate === 'menu' ? simTime * .6 : raceTime); for (const b of track.bumpers) { if (b.auto === undefined) continue; autoAt(b.auto, t, _au); if (b.ox === undefined) { b.ox = b.oz = b.hx = b.hz = b.w = 0; b.a = Math.atan2(_au.vz, _au.vx); } b.hx += (-9 * b.ox - 3.4 * b.hx) * dt; b.hz += (-9 * b.oz - 3.4 * b.hz) * dt; b.ox = clamp(b.ox + b.hx * dt, -130, 130); b.oz = clamp(b.oz + b.hz * dt, -130, 130); b.x = _au.x + b.ox; b.z = _au.z + b.oz;
    b.w *= Math.exp(-1.6 * dt); const s = Math.hypot(_au.vx, _au.vz); b.a += (b.w + clamp(wrapPi(Math.atan2(_au.vz, _au.vx) - b.a) * 2.2, -1.7, 1.7) * clamp(s / 60, 0, 1)) * dt; }
}
function autoHit(b, nx, nz, v) { const k = clamp(v, 60, 620) * .62; b.hx = (b.hx || 0) - nx * k; b.hz = (b.hz || 0) - nz * k; b.w = (b.w || 0) + (Math.random() < .5 ? -1 : 1) * (1 + k * .012); }
const AUTO_COL = [0xb01218, 0x1450b8, 0xe0a80a, 0x15803a, 0x7a2fa0];
function makeAuto(b) {
  const g = new THREE.Group(), cap = { material: { emissive: { setScalar() {} } } }, ring = new THREE.Group(), wait = own(new THREE.Mesh(lathe([[b.r * .8, 4], [b.r, 10], [b.r, 28], [b.r * .8, 34], [0, 36]], 32), pbr(0x1b1b1d, .7, 0)), true); g.add(wait, ring); g.position.set(b.x, 0, b.z);
  const mast = own(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, FAIR.roof - 70, 8).translate(0, (FAIR.roof - 70) / 2 + 55, 0), pbr(0xb9bdc4, .35, .8)), false, false); mast.position.set(-62, 0, 0); g.add(mast); SALLE.masts.push(mast);
  loadGen('tampon', () => scan('tampon', q => { q.geo.computeBoundingBox(); const bb = q.geo.boundingBox, L = bb.max.x - bb.min.x, W = bb.max.z - bb.min.z, col = new THREE.Color(AUTO_COL[b.auto % 5]), m = new THREE.Mesh(q.geo, autoMat(q.map, col)), k = b.r * 2.16 / Math.max(L, W); m.scale.setScalar(k); m.position.y = -bb.min.y * k + 2; if (W > L) m.rotation.y = Math.PI / 2; m.castShadow = m.receiveShadow = true; wait.visible = false; g.add(m); })); return { g, ring, cap, auto: true };
}
/* La carrosserie rouge du modèle prend la couleur de l'auto ; le reste ne change pas. */
function autoMat(map, col) { const m = new THREE.MeshStandardMaterial({ map, roughness: .32, envMapIntensity: 1 }); m.customProgramCacheKey = () => 'auto'; m.onBeforeCompile = sh => { sh.uniforms.uCol = { value: col }; sh.fragmentShader = 'uniform vec3 uCol;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 c = diffuseColor.rgb; float k = smoothstep(0.12, 0.30, c.r - max(c.g, c.b)) * smoothstep(0.30, 0.10, c.g); diffuseColor.rgb = mix(c, uCol * (c.r / 0.62), k); }'); }; return m; }
/* Un boudin de caoutchouc autour de chaque voiture. */
function bumperRing() {
  const P = [], N = [], I = [], S = 44, Q = 8, X = 49, Z = 37, r = 17; for (let k = 0; k <= S; k++) { const a = k / S * TAU, ca = Math.cos(a), sa = Math.sin(a), l = Math.pow(Math.pow(Math.abs(ca), 4) + Math.pow(Math.abs(sa), 4), -.25), x = X * ca * l, z = Z * sa * l; let nx = Math.pow(Math.abs(ca * l), 3) * Math.sign(ca) / X, nz = Math.pow(Math.abs(sa * l), 3) * Math.sign(sa) / Z; const n = Math.hypot(nx, nz); nx /= n; nz /= n; for (let q = 0; q <= Q; q++) { const b = q / Q * TAU, c = Math.cos(b), s = Math.sin(b); P.push(x + nx * c * 4.6, 13 + s * 6, z + nz * c * 4.6); N.push(nx * c, s, nz * c); if (k < S && q < Q) { const i = k * (Q + 1) + q; I.push(i, i + 1, i + Q + 1, i + 1, i + Q + 2, i + Q + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

/* ---------- assemblage ---------- */
function buildSalle(tr) {
  SALLE.roof = SALLE.rings = null; SALLE.masts = []; for (const b of tr.bumpers) if (b.auto !== undefined) { b.ox = undefined; const o = autoAtOf(tr, b.auto); b.x = o.x; b.z = o.z; } const f = tr.def.salle === 'glace' ? buildRink(tr) : buildFair(tr);
  if (tr.LY.bounce) { const M = SALLE.rings = own(new THREE.InstancedMesh(bumperRing(), new THREE.MeshStandardMaterial({ color: 0x232327, roughness: .62, side: THREE.DoubleSide }), 8), true, true); M.frustumCulled = false; M.count = 0; worldGroup.add(M); } return f;
}
const autoAtOf = (tr, k) => { const was = track; track = tr; const o = autoAt(k, 30, { }); track = was; return o; };
function syncSalle(tr, dt) {
  if (!tr.def.salle) return; SALLE.uT.value = (SALLE.uT.value + dt / Math.max(.2, SPD)) % 600; drawJumbo();
  if (tr.LY.bounce) { tr.bumpers.forEach((b, i) => { const v = bumperVis[i]; if (v && v.auto) { v.g.position.set(b.x, 0, b.z); v.g.rotation.y = -(b.a || 0); v.g.scale.set(1 + b.pulse * .04, 1 - b.pulse * .05, 1 + b.pulse * .04); } }); const M = SALLE.rings; if (M) { let n = 0; for (const c of cars) { const v = c.vis; if (!v || !v.root.visible || n >= 8) continue; v.root.updateMatrixWorld(); M.setMatrixAt(n++, v.root.matrixWorld); } M.count = n; M.instanceMatrix.needsUpdate = true; } }
}
/* Juste avant de dessiner une vue. */
function salleView(V) { if (!track.def.salle || !SALLE.u) return; const p = V.cam.position, Y = track.LY; SALLE.u.uC.value.set(p.x - Y.cx, p.y, p.z - Y.cz); if (SALLE.roof) SALLE.roof.visible = p.y < SALLE.y; for (const m of SALLE.masts) m.visible = p.y < 420; }
