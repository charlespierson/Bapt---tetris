'use strict';
/* Le terrain vivant : relief fin des sols, ombres portées des arbres, herbe en volume qui ondule au vent, feuilles, coquillages et cailloux, mer animée.
   Tout est décoratif et posé hors de la route : rien ici ne change la conduite. */

/* ---------- relief des sols ----------
   Le grain vient de la photo elle-même ; près de la caméra, un second passage plus serré évite l'effet flou. */
function relief(m, key, im, force, scale, n) {
  if (!im || m.userData.rk === key) return; m.userData.rk = key; m.userData.rn = normalOf(key, im, n || 512, force); m.normalScale.setScalar(scale || 1); m.normalMap = carLite ? null : m.userData.rn; m.needsUpdate = true;
}
const SOIL_N = THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0; { float nd = 1.0 - smoothstep(240.0, 900.0, length(vViewPosition)); if (nd > 0.0) mapN.xy += (texture2D( normalMap, vUv.yx * 3.7 ).yx * 2.0 - 1.0) * nd * 0.9; }');
/* Grandes taches claires et sombres : un sol naturel n'a jamais une teinte uniforme. */
const SOIL_V = 'float soilN(vec2 p) { return 0.5 * sin(p.x * 0.011 + 1.7 * sin(p.y * 0.0071)) + 0.5 * sin(p.y * 0.0137 + 1.3 * sin(p.x * 0.0093 + 2.0)); }\n';
/* Matière du grand sol : la même photo lue à deux échelles, pour qu'on ne voie plus les carreaux se répéter. */
const GROUNDU = { value: new THREE.Vector4(WW / 2, WH / 2, 700, 2700) };      // demi-dimensions du terrain, puis distance au bord où le sol commence et finit de se fondre dans la brume
function groundSoil(m) {
  const u = m.userData.u = { uAvg: { value: .4 }, uMix: { value: 1 } }, g = { uGs: GROUNDU };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u, g); sh.fragmentShader = 'uniform float uAvg, uMix; uniform vec4 uGs;\n' + SOIL_V + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  #ifdef USE_MAP
    { vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * vUv * 0.37 + 0.31; float l = dot(texture2D(map, q).rgb, vec3(0.3333)) / uAvg; diffuseColor.rgb *= mix(1.0, clamp(l, 0.55, 1.45), 0.55 * uMix) * (1.0 + 0.10 * uMix * soilN(vUv * 520.0)); }
    { vec2 w = abs(vUv * ${GROUND_TILE}.0 - ${GROUND_SIZE / 2}.0) - uGs.xy; diffuseColor.a = 1.0 - smoothstep(uGs.z, uGs.w, length(max(w, 0.0))); }
  #endif`).replace('#include <normal_fragment_maps>', SOIL_N); }; return m;
}
function avgLum(im) { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < 64; i++) s += d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]; return Math.max(.05, s / 64 / 3 / 255); }
/* Allège ou rétablit le relief de toutes les matières du décor. */
function setRelief(on) { const f = m => { if (m && m.userData && m.userData.rn) { m.normalMap = on ? m.userData.rn : null; m.needsUpdate = true; } }; scene.traverse(o => { if (Array.isArray(o.material)) o.material.forEach(f); else f(o.material); }); }

/* ---------- ombres portées des arbres et des plantes ----------
   Chaque décor peint projette sa propre silhouette au sol, dans la direction opposée au soleil. L : [x, z, largeur, hauteur, u0, v0, u1, v1]. */
function castSilhouettes(L, tr) {
  const hill = tr && tr.T;
  const P = [], U = [], F = [], I = [], sl = Math.hypot(SUNX, SUNZ), dx = -SUNX / sl, dz = -SUNZ / sl;
  // plusieurs arbres serrés ne font pas une nuit noire : plus leurs ombres se recouvrent, plus chacune est légère
  const mid = L.map(([x, z, w, h]) => { const len = h * Math.min(1.5, sl / SUNY); return [x + dx * len * .55, z + dz * len * .55, (len + w) * .3]; }), thin = mid.map(([x, z, r]) => { let n = 0; for (const q of mid) { const d = Math.abs(q[0] - x) + Math.abs(q[1] - z); if (d < 1.4 * (r + q[2])) n += Math.max(0, 1 - Math.hypot(q[0] - x, q[1] - z) / (r + q[2])); } return 1 / (1 + .28 * Math.max(0, n - 2)); }), T = [];
  for (let k = 0; k < L.length; k++) { const [x, z, w, h, u0, v0, u1, v1] = L[k], b = P.length / 3, len = h * Math.min(1.5, sl / SUNY), r = w * .5; if (hill) { const m = Math.max(2, Math.min(9, Math.round(len / 55))); for (let j = 0; j <= m; j++) for (const e of [-1, 0, 1]) { const t = j / m; T.push(thin[k]); const X = x - dz * e * r + dx * (len * t - 4), Z = z + dx * e * r + dz * (len * t - 4); P.push(X, landY(tr, X, Z) + 2, Z); U.push(u0 + (u1 - u0) * (e + 1) / 2, v0 + (v1 - v0) * t); F.push(t); if (j && e < 1) { const a = b + j * 3 + e + 1, c = a - 3; I.push(c, a + 1, c + 1, c, a, a + 1); } } continue; } for (const [e, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { T.push(thin[k]); P.push(x - dz * e * r + dx * (len * t - 4), 1.7, z + dx * e * r + dz * (len * t - 4)); U.push(e < 0 ? u0 : u1, t ? v1 : v0); F.push(t); } I.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(F, 1)); g.setAttribute('aN', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, dark: WX.uDark, uGap: { value: CAVES.gap } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    vertexShader: 'attribute float aT, aN; varying vec2 vUv; varying float vT, vN; varying float vD; varying vec2 vP;\nvoid main() { vUv = uv; vP = position.xz; vT = aT; vN = aN; vec4 q = modelViewMatrix * vec4(position, 1.0); vD = length(q.xyz); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'uniform sampler2D map; uniform float dark; uniform vec4 uGap; varying vec2 vUv, vP; varying float vT, vN; varying float vD;\nvoid main() { if (vP.x > uGap.x && vP.x < uGap.y && vP.y > uGap.z && vP.y < uGap.w) discard; float a = smoothstep(0.12, 0.8, texture2D(map, vUv, 1.4).a) * dark * (1.0 - 0.3 * vT) * (1.0 - smoothstep(2600.0, 4200.0, vD)); a = 1.0 - pow(1.0 - a, vN); if (a < 0.01) discard; gl_FragColor = vec4(0.03, 0.04, 0.08, a); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.userData.own = true; o.renderOrder = 3; return o;
}

/* ---------- herbe en volume ---------- */
/* Un point du terrain où rien ne gêne : hors de la piste, des raccourcis, de la rue, de l'eau et du bac à sable. */
function openGround(tr, x, z, r) {
  if (tr.wood && tr.wood.kind === 'foret' && inWoods(tr, x, z)) return false;      // le sous-bois a ses propres plantes
  if (x < -300 || z < -300 || x > WW + 300 || z > WH + 300 || nearStreet(tr, x, r * 2, z) || (tr.T && pris(tr, x, z, 40 + r)) || trackHit(tr, x, z).m < r + (tr.def.deco === 'park' ? 0 : talusAt(tr, HIT.mi)) || flyGap(tr, x, z) < r || (tr.tide && z > tr.tide.high - 130)) return false; const S = tr.def.deco === 'park' && tr.LY.sandbox;
  if (S && x > S.x0 - 40 && x < S.x1 + 40 && z > S.z0 - 40 && z < S.z1 + 40) return false; for (const c of tr.cuts) for (let j = 0; j < c.M; j += 2) if (Math.abs(c.sx[j] - x) < c.half + r && Math.abs(c.sz[j] - z) < c.half + r) return false; return true;
}
const CELLG = [[6, 218, 500, 290], [518, 109, 500, 399], [6, 640, 500, 380], [518, 672, 499, 348]].map(([x, y, w, h]) => [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024, h / w]);      // touffes : gazon fleuri, prairie, herbe sèche, oyat des dunes
/* [nombre, sortes de touffes, largeur mini, largeur maxi, étendue autour de la piste, teintes] */
const GRASS = { garden: [2300, [0, 0, 0, 1], 44, 92, 210, [0xffffff, 0xe4f2cf, 0xf6ffe2]], casse: [460, [2, 2, 0], 34, 84, 260, [0xd8cfa6, 0xffffff, 0xc4bb90]], park: [2300, [0, 1, 0, 1], 48, 104, 230, [0xffffff, 0xe2f0c8, 0xf4ffdf]], canyon: [900, [2], 46, 118, 330, [0xffffff, 0xf2dcb4, 0xe6cfa4]], beach: [620, [3], 60, 140, 420, [0xffffff, 0xf4f0d8]], parking: [240, [0, 2], 24, 54, 160, [0xdfe6c8, 0xffffff]] };
const grassKey = tr => tr.arena ? null : tr.def.deco === 'park' ? 'park' : tr.def.key === 'garden' ? 'garden' : tr.def.key === 'parking' ? 'parking' : tr.def.key === 'casse' ? 'casse' : tr.tide ? 'beach' : 'canyon';
function tuftGeo() {                              // deux plans croisés, vus des deux côtés, éclairés comme le sol
  if (geoCache.tuft) return geoCache.tuft; const P = [], N = [], U = [], I = []; for (const a of [.4, .4 + Math.PI / 2]) { const b = P.length / 3, c = Math.cos(a) / 2, s = Math.sin(a) / 2; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push((u * 2 - 1) * c, v, (u * 2 - 1) * s); N.push(0, 1, 0); U.push(u, v); } I.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return geoCache.tuft = g;
}
function tuftMat() {
  if (matCache.tuftM) return matCache.tuftM; const m = matCache.tuftM = new THREE.MeshLambertMaterial({ map: blankTex('rgba(0,0,0,0)'), alphaTest: .3, alphaToCoverage: true });
  m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.vertexShader = 'uniform float uWind; attribute vec4 aCell; varying float vH;\n' + sh.vertexShader.replace('#include <uv_vertex>', 'vUv = aCell.xy + uv * aCell.zw; vH = uv.y;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 o = instanceMatrix[3].xyz; float d = length((viewMatrix * vec4(o, 1.0)).xyz); transformed *= 1.0 - smoothstep(1500.0, 2300.0, d); float w = sin(uWind * 1.9 + o.x * 0.013 + o.z * 0.009) * 0.6 + sin(uWind * 3.7 + o.x * 0.05) * 0.25; transformed.x += uv.y * uv.y * w * 0.13; transformed.z += uv.y * uv.y * w * 0.08; }`);
    sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n mbBare = 0.95 - 0.75 * vH * vH; diffuseColor.rgb *= mix(0.62, 1.12, smoothstep(0.0, 0.7, vH)); diffuseColor.a = clamp((diffuseColor.a - 0.3) * 2.2 + 0.3, 0.0, 1.0);'); };
  onMat('grass.webp', im => { const t = new THREE.Texture(im); t.anisotropy = maxAniso; t.needsUpdate = true; m.map = t; m.needsUpdate = true; }); return m;
}
let grassVis = null;
/* Appareil qui peine : une touffe sur deux. */
function thinGrass() { if (grassVis) grassVis.count = Math.round(grassVis.userData.n * (carLite ? .5 : 1)); }
function buildGrass(tr) {
  const key = grassKey(tr); grassVis = null; if (!key) return; const [n, kinds, a, b, span, tints] = GRASS[key], R = seeded(7100 + tr.index), g = tuftGeo().clone(), cell = new Float32Array(n * 4), M = new THREE.InstancedMesh(g, tuftMat(), n); let k = 0;
  for (let t = 0; t < n * 14 && k < n; t++) {
    const i = Math.floor(R() * tr.N); if (!tr.T && tr.sy[i] > 30) continue; const s = R() < .5 ? -1 : 1, q = R(), w = (tr.half[i] + 22 + (q < .5 ? q * 50 : 25 + R() * R() * span)) * s, x = tr.sx[i] - tr.tz[i] * w + (R() - .5) * 20, z = tr.sz[i] + tr.tx[i] * w + (R() - .5) * 20; if (!openGround(tr, x, z, 19)) continue;
    const c = CELLG[kinds[Math.floor(R() * kinds.length)]], wd = a + R() * R() * (b - a), h = wd * c[4] * (.8 + R() * .5); cell.set(R() < .5 ? c.slice(0, 4) : [c[0] + c[2], c[1], -c[2], c[3]], k * 4); M.setMatrixAt(k, _m.compose(_p.set(x, soilY(tr, x, z) - 1, z), _q.setFromEuler(_e.set(0, R() * TAU, 0)), _s.set(wd, h, wd))); M.setColorAt(k, _c.set(tints[Math.floor(R() * tints.length)]).multiplyScalar(.86 + R() * .2)); k++;
  }
  M.userData.n = k; grassVis = M; thinGrass(); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); M.frustumCulled = false; M.receiveShadow = true; worldGroup.add(M);
}

/* ---------- petites choses au sol ----------
   Cases de l'image bits.webp : coquille, étoile de mer, turritelle, bois flotté, feuille de chêne, feuille d'érable, trèfle, pomme de pin, brindille, galet gris, cailloux rouges, branche d'épines, boulon, canette, (vide), papier. */
const BITS = { casse: [[12, 24], [13, 34], [12, 18], [15, 32], [10, 30], [8, 40]], beach: [[0, 24], [0, 20], [1, 34], [2, 24], [3, 84], [9, 22], [0, 16]], garden: [[4, 26], [6, 20], [9, 20], [4, 22], [8, 46], [5, 28]], canyon: [[10, 40], [8, 50], [11, 66], [9, 24], [12, 14], [10, 30]], parking: [[5, 28], [4, 24], [13, 30], [15, 34], [12, 13], [5, 24]], park: [[4, 28], [7, 28], [8, 48], [4, 24], [6, 20], [9, 22]] };
function buildBitsMat() {
  const mat = matCache.bitsM || (matCache.bitsM = (() => { const m = new THREE.MeshLambertMaterial({ map: blankTex('rgba(0,0,0,0)'), alphaTest: .35, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); m.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec4 aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', 'vUv = aCell.xy + uv * aCell.zw; /* objets */'); }; return m; })());
  const sh = matCache.bitsS || (matCache.bitsS = new THREE.ShaderMaterial({ uniforms: { map: { value: mat.map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec4 aCell; varying vec2 vUv;\nvoid main() { vUv = aCell.xy + uv * aCell.zw; vec4 p = instanceMatrix * vec4(position, 1.0); p.xz += vec2(3.0, 2.6); p.y -= 0.9; gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv;\nvoid main() { float a = texture2D(map, vUv, 1.0).a * 0.42; if (a < 0.02) discard; gl_FragColor = vec4(0.03, 0.03, 0.05, a); }' }));
  if (!mat.userData.asked) { mat.userData.asked = true; onMat('bits.webp', im => { const t = new THREE.Texture(im); t.anisotropy = maxAniso; t.needsUpdate = true; mat.map = sh.uniforms.map.value = t; mat.needsUpdate = true; }); }      // l'image peut déjà être là : les deux matières existent avant de la demander
  return [mat, sh];
}
/* Un petit objet posé à plat sur la pente, tourné au hasard. */
function soilQ(tr, x, z, R) { const d = 14, a = tr.T ? Math.atan((landY(tr, x, z + d) - landY(tr, x, z - d)) / (2 * d)) : 0, b = tr.T ? Math.atan((landY(tr, x + d, z) - landY(tr, x - d, z)) / (2 * d)) : 0; return _q.setFromEuler(_e.set(a + (R() - .5) * .14, 0, b + (R() - .5) * .14)).multiply(SOILQ.setFromAxisAngle(SOILUP, R() * TAU)); }
const SOILQ = new THREE.Quaternion(), SOILUP = new THREE.Vector3(0, 1, 0);
function buildBits(tr) {
  const key = grassKey(tr); if (!key) return; const L = BITS[key], n = 420, R = seeded(8300 + tr.index), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cell = new Float32Array(n * 4);
  const [mat, sh] = buildBitsMat();
  const M = new THREE.InstancedMesh(g, mat, n), S = new THREE.InstancedMesh(g, sh, n); S.instanceMatrix = M.instanceMatrix; let k = 0;
  for (let t = 0; t < n * 12 && k < n; t++) {
    const i = Math.floor(R() * tr.N); if ((!tr.T && Math.abs(tr.sy[i]) > 1) || onStreet(tr, tr.sx[i], tr.sz[i])) continue; const s = R() < .5 ? -1 : 1, near = R() < .3, w = (near ? tr.rd[i] + 14 + R() * Math.max(0, tr.half[i] - tr.rd[i] - 22) : tr.half[i] + 16 + R() * R() * 190) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w, [c, sz] = L[Math.floor(R() * L.length)]; if (near ? c === 13 || c === 15 || c === 3 || c === 11 || c === 12 : !openGround(tr, x, z, 14)) continue; if (tr.tide && z > tr.tide.high - 100) continue;
    const d = sz * (.75 + R() * .5); cell.set([(c % 4) / 4 + .004, 1 - (Math.floor(c / 4) + 1) / 4 + .004, .242, .242], k * 4); M.setMatrixAt(k, _m.compose(_p.set(x, (near && tr.T ? tr.sy[i] : soilY(tr, x, z)) + 2.2, z), soilQ(tr, x, z, R), _s.set(d, 1, d))); M.setColorAt(k, _c.setScalar(.86 + R() * .22)); k++;
  }
  M.count = S.count = k; g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); M.frustumCulled = S.frustumCulled = false; M.receiveShadow = true; M.renderOrder = 1; S.renderOrder = 0; worldGroup.add(S, M);
}
/* De vrais rochers numérisés, semés au bord de la piste. */
function buildRocks(tr) {
  const key = grassKey(tr); if (!key || key === 'parking' || key === 'casse') return; const red = key === 'canyon', n = red ? 170 : key === 'park' ? 110 : 90, R = seeded(505 + tr.index), L = [[], []]; let k = 0;
  for (let t = 0; t < n * 30 && k < n; t++) { const i = Math.floor(R() * tr.N); if (!tr.T && Math.abs(tr.sy[i]) > 1) continue; const s = R() < .5 ? -1 : 1, r = 5 + R() * R() * (red ? 34 : 24), w = (tr.half[i] + 16 + r * 1.3 + R() * 56) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (!openGround(tr, x, z, 14 + r * 1.25) || tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 70)) continue; L[k++ % 2].push([x, z, r, R() * 6, (R() - .5) * .3, .8 + R() * .35]); }
  const tint = red ? [1.02, .74, .56] : key === 'plage' || tr.index === 0 ? [1.05, 1, .92] : [.86, .84, .8];
  L.forEach((Q, v) => { if (!Q.length) return; const name = v ? 'roc4' : 'roc2', M = new THREE.InstancedMesh(new THREE.BufferGeometry(), scanMat(name), Q.length); M.userData.keepGeo = true; M.visible = false; M.frustumCulled = false; M.castShadow = M.receiveShadow = true; Q.forEach((q, i) => M.setColorAt(i, _c.setRGB(tint[0] * q[5], tint[1] * q[5], tint[2] * q[5])));
    scan(name, S => { if (!S.geo.boundingBox) S.geo.computeBoundingBox(); const u = 1.5 / S.geo.boundingBox.max.x; M.geometry = S.geo; Q.forEach((q, i) => M.setMatrixAt(i, _m.compose(_p.set(q[0], soilY(tr, q[0], q[1]) - q[2] * (tr.T ? .3 : .12), q[1]), _q.setFromEuler(_e.set(q[4], q[3], 0)), _s.set(q[2] * u, q[2] * u * 1.1, q[2] * u)))); M.instanceMatrix.needsUpdate = true; M.visible = true; }); worldGroup.add(M); });
}
function buildNature(tr) { buildGrass(tr); buildBits(tr); buildRocks(tr); }

/* ---------- mer ---------- */
/* Vaguelettes : une houle carrelable, dont on tire les inclinaisons. */
function waveNor() {
  return matCache.waveN || (matCache.waveN = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), I = x.createImageData(n, n), R = seeded(77), W = [], H = new Float32Array(n * n); let lo = 1e9, hi = -1e9; for (let k = 0; k < 22; k++) { const f = 1 + Math.floor(R() * R() * 11); W.push([Math.round((R() - .5) * 2 * f), Math.round((.35 + R()) * f), R() * TAU, 1 / (1 + f * .55)]); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let h = 0; for (const w of W) h += w[3] * (1 - 2 * Math.abs(Math.sin(((w[0] * i + w[1] * j) / n * TAU + w[2]) / 2 * 2) * .5)); H[j * n + i] = h; if (h < lo) lo = h; if (h > hi) hi = h; } for (let q = 0; q < n * n; q++) { const o = q * 4; I.data[o] = I.data[o + 1] = I.data[o + 2] = (H[q] - lo) / (hi - lo) * 255; I.data[o + 3] = 255; } x.putImageData(I, 0, 0); return normalOf('waves', c, n, 7); })());
}
function seaMat() {
  if (matCache.seaM) return matCache.seaM; const m = matCache.seaM = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .16, metalness: 0, envMapIntensity: .8, normalMap: waveNor(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.uniforms.foam = { value: matTex('foam.jpg', '#000') }; sh.fragmentShader = 'uniform float uWind; uniform sampler2D foam;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = texture2D( normalMap, vUv * 1.3 + vec2(uWind * 0.021, uWind * 0.034) ).xyz + texture2D( normalMap, vUv.yx * 0.47 + vec2(-uWind * 0.013, uWind * 0.011) ).yxz - 1.0; mapN.xy *= 0.8 / (1.0 + length(vViewPosition) * 0.0005);'))
    .replace('#include <color_fragment>', '#include <color_fragment>\n { float f = texture2D(foam, vUv * 0.8 + vec2(uWind * 0.006, 0.0)).r * texture2D(foam, vUv.yx * 0.31 + vec2(0.0, uWind * 0.004)).r, s = texture2D(normalMap, vUv * 1.3 + vec2(uWind * 0.021, uWind * 0.034)).y + texture2D(normalMap, vUv.yx * 0.47 + vec2(-uWind * 0.013, uWind * 0.011)).x - 1.0; diffuseColor.rgb *= clamp(1.0 + s * 0.75, 0.55, 1.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98), smoothstep(0.12, 0.42, f) * 0.7); }'); }; return m;
}
/* Dentelle d'écume : une ligne au bord de l'eau, une autre là où la vague casse. [écart au bord, hauteur, opacité] */
const FOAMZ = [[-34, 1.3, 0], [-24, 1.5, .95], [6, 2, 1], [44, 2.4, .5], [96, 3, .12], [150, 4.4, .06], [186, 6.4, .85], [204, 7, .7], [262, 7.4, 0]];
function foamMat() { return matCache.foamM || (matCache.foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: matTex('foam.jpg', '#000'), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); }
/* Toutes les matières sont demandées dès l'ouverture : elles sont prêtes avant le premier départ. */
for (const f of ['grass.webp', 'bits.webp', 'log.jpg', 'gift.jpg', 'foam.jpg', 'crate.jpg', 'turbo.jpg', 'turbo_n.jpg', 'vibreur.jpg', 'vibreur_n.jpg']) onMat(f, () => {});
