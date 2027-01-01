'use strict';
/* Le décor au bord des circuits : arbres, plantes et objets photographiés, dessinés sur des panneaux qui pivotent pour toujours faire face à la caméra.
   Chaque monde a une quinzaine d'espèces (js/art.js), distribuées comme des cartes : on ne revoit pas la même avant d'avoir vu les autres. Par endroits, la piste traverse un bois. */
const DECOR = { top: [], uTall: { value: 1 }, uBas: { value: 1 }, uSun: { value: 1 }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uFeu: { value: null } };
const SPRITE_VS = `uniform float uWind, uTall; attribute vec3 corner; attribute vec2 aK; varying vec2 vUv, vK; varying vec3 vP; varying float vH, vR;
#include <fog_pars_vertex>
void main() {
  vR = aK.y; vK = aK; vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  float sway = corner.z * corner.y * (sin(uWind * 1.1 + position.x * 0.007 + position.z * 0.005) * 0.016 + sin(uWind * 2.7 + position.x * 0.03) * 0.006);      // les feuillages ondulent, les objets non
  vP = position + right * (corner.x + sway) + vec3(0.0, corner.y * uTall, 0.0);
  vec4 mvPosition = viewMatrix * vec4(vP, 1.0); gl_Position = projectionMatrix * mvPosition; vUv = uv; vH = clamp(corner.y / (60.0 + abs(corner.x)), 0.0, 1.0);
  #include <fog_vertex>
}`;
/* Le temps qu'il fait, posé sur une photo c. automne : chaque arbre a sa couleur ; neige : elle se pose sur ce qui est clair, donc tourné vers le ciel. */
const SPRITE_WX = `
  float l = dot(c.rgb, vec3(0.3, 0.6, 0.1));
  if (uWxS.y > 0.0) c.rgb = mix(c.rgb, mix(vec3(1.34, 1.02, 0.34), vec3(1.4, 0.66, 0.3), vR) * l * 1.12, uWxS.y * smoothstep(-0.03, 0.05, c.g - max(c.r, c.b)));
  if (uWxS.x > 0.0) c.rgb = mix(c.rgb * 0.9, vec3(0.93, 0.95, 0.99), uWxS.x * 0.92 * smoothstep(0.24, 0.52, l + 0.16 * (vH - 0.4)));`;
/* Les taches de soleil qui passent entre les feuilles : la même formule au sol, sur les troncs et sur les voitures (voir woodShade). */
const DAPPLE = MBNOISE + `float dapple(vec2 p) { return smoothstep(0.40, 0.74, mbNoise(p / 96.0) * 0.40 + mbNoise(p / 25.0 + 7.3) * 0.38 + mbNoise(p.yx / 11.0 + 2.1) * 0.22); }\n`;
const SPRITE_FS = DAPPLE + `uniform sampler2D map; uniform vec3 tint, uWxT; uniform vec2 uWxS; uniform float uSun; varying vec2 vUv, vK; varying vec3 vP; varying float vH, vR;
#include <fog_pars_fragment>
void main() {
  vec4 c = texture2D(map, vUv); float a = clamp((c.a - 0.45) / max(fwidth(c.a), 0.02) + 0.5, 0.0, 1.0); if (a < 0.08) discard;
  c.rgb *= mix(vec3(0.90, 0.95, 0.88), vec3(1.08, 1.03, 1.02), vR);      // deux arbres de la même espèce n'ont jamais tout à fait la même teinte
  ${SPRITE_WX}
  float k = vK.x < 0.99 ? mix(vK.x, 1.12, uSun * dapple(vP.xz * 0.8 + vP.y * vec2(0.9, 0.55))) : 1.0;
  gl_FragColor = vec4(c.rgb * k * tint * uWxT * mix(0.62, 1.04, smoothstep(0.0, 0.85, vH)), a);
  #include <fog_fragment>
}`;
/* Trop près de la rue pour planter un décor large de w ? */
function nearStreet(tr, x, w, z) { const S = tr.street; return !!S && x > S.x0 - 30 - w * .5 && x < S.x1 + 30 + w * .5 && !(z > (S.end || 1e9) + 60 + w * .5) && !(z < (S.from === undefined ? -1e9 : S.from) - 60 - w * .5); }
/* Trop raide pour qu'on y plante quelque chose, ou devant l'entrée d'une galerie ? */
function steep(tr, x, z, w) { if (!tr.T) return false; if (pris(tr, x, z, 30 + w * .5)) return true; if (tr.haies) { for (let a = Math.floor((x - 90) / 90); a <= Math.floor((x + 90) / 90); a++) for (let b = Math.floor((z - 90) / 90); b <= Math.floor((z + 90) / 90); b++) for (const q of tr.haies.get(a + ',' + b) || []) if (Math.hypot(q[0] - x, q[1] - z) < 56 + Math.min(70, w * .3)) return true; } const SB = tr.LY.sandbox; if (SB && x > SB.x0 - 60 - w * .4 && x < SB.x1 + 60 + w * .4 && z > SB.z0 - 60 - w * .4 && z < SB.z1 + 60 + w * .4) return true; landY(tr, x, z); if (Math.hypot(LG.x, LG.z) > (w > 120 ? .8 : 1)) return true; return tr.pipes.some(q => q.bury && [[q.i0, -1], [(q.i0 + q.n) % tr.N, 1]].some(([i, d]) => { const dx = x - tr.sx[i], dz = z - tr.sz[i], u = (dx * tr.tx[i] + dz * tr.tz[i]) * d; return u > -230 && u < 260 && Math.abs(dx * tr.tz[i] - dz * tr.tx[i]) < tr.pr[i] + 190 + w * .4; })); }
/* Un lot de panneaux dessinés en une seule fois. put(x, z, dessin, hauteur, clarté) ; R : hasard. */
function spriteLot(tr, R) {
  const pos = [], cor = [], uv = [], aK = [], idx = [], sil = [], foot = []; return { sil, foot,
    put(x, z, s, h, lit) {
      const y = soilY(tr, x, z) - (tr.T ? Math.min(26, h * s.ar * .06) : 0), w = h * s.ar, b = pos.length / 3, q = R(), m = R() < .5, u0 = m ? s.u1 : s.u0, u1 = m ? s.u0 : s.u1;      // une fois sur deux, l'image est retournée
      for (const [cx, cy, u, v] of [[-w / 2, 0, u0, s.v0], [w / 2, 0, u1, s.v0], [w / 2, h, u1, s.v1], [-w / 2, h, u0, s.v1]]) { pos.push(x, y, z); cor.push(cx, cy, s.s || 0); uv.push(u, v); aK.push(lit || 1, q); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3); if (!lit && !pipeCovers(tr, x, z, h)) sil.push([x, z, w, h, u0, s.v0, u1, s.v1, y]); foot.push([x, z, w]);
    },
    mesh() {
      const g = new THREE.BufferGeometry(); for (const [n, A, k] of [['position', pos, 3], ['corner', cor, 3], ['uv', uv, 2], ['aK', aK, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(A, k)); g.setIndex(idx);
      const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, tint: { value: new THREE.Color(1, 1, 1) } }]), vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, fog: true, side: THREE.DoubleSide, alphaToCoverage: true, extensions: { derivatives: true } });
      const U = mat.uniforms; U.uWind = WIND; U.uWxT = WX.uT; U.uWxS = WX.uS; U.uTall = DECOR.uTall; U.uSun = DECOR.uSun; const M = new THREE.Mesh(g, mat); M.frustumCulled = false; M.userData.own = true; return M;
    } };
}
/* Tire des cartes : une espèce ne revient pas avant que toutes les autres soient sorties. */
function dealer(R, L) { let D = [], was = null; return () => { if (!D.length) { D = L.slice(); for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } if (D.length > 1 && D[D.length - 1] === was) D.unshift(D.pop()); } return was = D.pop(); }; }
const cards = (art, f) => art.flatMap(s => Array(Math.round(f(s))).fill(s));

function buildSprites(tr) {
  DECOR.top = []; if (tr.arena) { spriteMesh = silMesh = null; return; }      // les arènes ont leur propre décor
  const art = ART[tr.index].sprites, R = seeded(991 + tr.index * 131), L = spriteLot(tr, R); woodsOf(tr);
  trackside(tr, R, L, art);
  spriteMesh = L.mesh(); spriteMesh.visible = false; worldGroup.add(spriteMesh); silMesh = castSilhouettes(L.sil, tr); worldGroup.add(silMesh); const W = buildWoods(tr);
  // une ombre douce au pied de chaque décor
  const blobs = new THREE.Group(); for (const [x, z, w] of L.foot.concat(W ? W.foot.map(q => [q[0], q[1], q[2] * (tr.wood.leaf ? .34 : .8)]) : [])) { const m = new THREE.Mesh(flatCircle(), lam(0)); m.scale.set(w * .42, 1, w * .2); m.position.set(x, soilY(tr, x, z) + 1.2, z); if (!tr.T || Math.abs(landY(tr, x + w * .3, z) - landY(tr, x - w * .3, z)) < w * .12) blobs.add(m); }
  const sm = new THREE.Mesh(mergeGeo(blobs), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  sm.userData.own = true; sm.renderOrder = 2; worldGroup.add(sm);
}
/* Plante les bords de piste : bouquets d'arbres, massifs d'une même plante, objets isolés, et des vides pour voir loin. */
function trackside(tr, R, L, art) {
  const yard = tr.def.deco === 'casse', near = art.filter(s => s.n), tall = cards(near, s => s.s && s.h >= 280 ? s.n : 0), tree = dealer(R, tall.length ? tall : art.filter(s => s.s)), plant = dealer(R, cards(near, s => s.s && s.h < 280 ? s.n : 0)), thing = dealer(R, cards(near, s => s.s ? 0 : s.n)), last = new Map(), spots = [], step = tr.L / tr.N;
  const sea = z => tr.tide && z > tr.tide.high - 60, wall = yard && CAS.taken || [];
  const free = (x, z, w, gap) => !(sea(z) || steep(tr, x, z, w) || nearStreet(tr, x, w, z) || inWoods(tr, x, z) || trackHit(tr, x, z).m < 34 + w * .5 + talusAt(tr, HIT.mi) || flyGap(tr, x, z) < 40 + w * .5 || tr.jets.some(j => Math.hypot(j.x - x, j.z - z) < 150 + w * .4) || tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 60 + w * .5) || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .5 * gap) || tr.loops.some(q => Math.hypot(q.x - x, q.z - z) < 280) || wall.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] * .8 + w * .5) || (yard && tr.LY.dog && Math.hypot(x - tr.LY.dog.x, z - tr.LY.dog.z) < tr.LY.dog.r + 70 + w * .5) || (yard && (z < 30 || z > WH - 30 || x < 30 || x > WW - 30)));
  const put = (x, z, s, sc, gap) => { const h = s.h * sc, w = h * s.ar; if (!free(x, z, w, gap)) return false; L.put(x, z, s, h); spots.push([x, z, w]); return true; };
  const patch = (x, z, a, n, s) => { s = s || plant(); for (let k = 0; k < n; k++) { const u = (R() - .5) * n * s.h * s.ar * .95, v = (R() - .5) * s.h * s.ar * 1.5; put(x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v, s, .72 + R() * .6, .62); } };
  const grove = (x, z, a, s) => { s = s || tree(); if (!put(x, z, s, .84 + R() * .36, .8)) return false; const w = s.h * s.ar; if (R() < .3) put(x + Math.cos(a) * w * (.75 + R() * .4), z + Math.sin(a) * w * (.75 + R() * .4), s, .6 + R() * .35, .62); if (R() < .75) patch(x + (R() - .5) * w * 1.3, z + (R() - .5) * w * .9, a, 1 + Math.floor(R() * 3)); return true; };
  const item = (x, z, a) => { const s = thing(); if (last.has(s) && last.get(s).some(p => Math.hypot(p[0] - x, p[1] - z) < 2100)) return false; if (!put(x, z, s, .94 + R() * .14, 1.05)) return false; last.set(s, (last.get(s) || []).concat([[x, z]])); if (R() < .6) patch(x + (R() - .5) * s.h * 1.6, z + (R() - .5) * s.h * 1.6, a, 1 + Math.floor(R() * 2)); return true; };
  for (const e of [-1, 1]) for (let s = 90; s < tr.L; s += 110 + R() * 150) {
    const i = Math.floor(s / step) % tr.N, a = Math.atan2(tr.tz[i], tr.tx[i]), q = R(), far = d => { const w = (tr.half[i] + talusAt(tr, i) + d) * e; return [tr.sx[i] - tr.tz[i] * w, tr.sz[i] + tr.tx[i] * w]; };
    if (q < (yard ? .04 : .4)) grove(...far(150 + R() * R() * 420), a); else if (q < (yard ? .5 : .66)) patch(...far(70 + R() * R() * 220), a, 2 + Math.floor(R() * 4)); else if (q < .9) item(...far(130 + R() * 90), a);
  }
  // au milieu du terrain, plus clairsemé
  if (!yard) for (let k = 0, n = 0; k < 900 && n < 70; k++) { const x = 40 + R() * (WW - 80), z = 40 + R() * (WH - 80); if (trackHit(tr, x, z).m < 380) continue; const q = R(); if (q < .7 ? grove(x, z, R() * TAU) : item(x, z, R() * TAU)) n++; }
  // une ceinture de grands décors tout autour, pour fermer l'horizon : des bosquets d'une même espèce qui se suivent
  const P = 2 * (WW + WH), wide = dealer(R, cards(art, s => s.b)); let run = null, left = 0;
  for (let k = 0; k < 150; k++) {
    let d = (k + R() * .7) / 150 * P, off = (yard ? 560 : 150) + R() * 620, x, z;
    if (d < WW) { x = d; z = -off; } else if ((d -= WW) < WH) { x = WW + off; z = d; } else if ((d -= WH) < WW) { x = WW - d; z = WH + off; } else { x = -off; z = WH - (d - WW); }
    if (left-- <= 0) { run = wide(); left = run.s ? 1 + Math.floor(R() * 4) : 0; } const s = !run.s || R() < .72 ? run : wide(), h = s.h * (.95 + R() * .55), w = h * s.ar * .5; if (trackHit(tr, x, z).m < w + 60) { const ux = x < 0 ? -1 : x > WW ? 1 : 0, uz = z < 0 ? -1 : z > WH ? 1 : 0; for (let q = 0; q < 6 && trackHit(tr, x, z).m < w + 60; q++) { x += ux * 180; z += uz * 180; } } if (!sea(z) && !nearStreet(tr, x, 300, z) && !inWoods(tr, x, z)) L.put(x, z, s, h);
  }
}

/* ---------- les bois ----------
   p : du premier au dernier point de piste ; kind : ce qui y pousse ; leaf : épaisseur du plafond de feuilles au-dessus de la route (0 : ciel ouvert) ; tall : taille des arbres. */
const FORETS = {
  park: { p: [[5700, 4470], [7085, 3700]], kind: 'foret', leaf: 1, tall: 1.2 },
  garden: { p: [[4450, 3311], [6250, 3397]], kind: 'foret', leaf: 1, tall: 1 },
  sand: { p: [[2750, 4350], [4250, 4350]], kind: 'palmes', leaf: 0, tall: 1 },
  dirt: { p: [[4700, 4750], [6950, 4750]], kind: 'garrigue', leaf: 0, tall: 1 },
};
function woodsOf(tr) {
  if (tr.wood !== undefined) return tr.wood; const F = FORETS[tr.def.key]; if (!F) return tr.wood = null; const [a, b] = F.p.map(p => tr.at(p).i), n = (b - a + tr.N) % tr.N, W = tr.wood = Object.assign({ i0: a, n, len: n * tr.L / tr.N, box: [1e9, -1e9, 1e9, -1e9] }, F);
  for (let k = 0; k <= n; k += 4) { const i = (a + k) % tr.N; W.box = [Math.min(W.box[0], tr.sx[i]), Math.max(W.box[1], tr.sx[i]), Math.min(W.box[2], tr.sz[i]), Math.max(W.box[3], tr.sz[i])]; } return W;
}
/* Position par rapport au bois : { s: avancée depuis l'entrée, d: distance à l'axe de la piste, i } ou null si on en est loin. */
const WOOD_AT = { s: 0, d: 0, i: 0 };
function woodAt(tr, x, z, m) {
  const W = tr.wood; if (!W || x < W.box[0] - m || x > W.box[1] + m || z < W.box[2] - m || z > W.box[3] + m) return null; let b = 1e18, bk = 0; for (let k = 0; k <= W.n; k += 5) { const i = (W.i0 + k) % tr.N, d = (tr.sx[i] - x) ** 2 + (tr.sz[i] - z) ** 2; if (d < b) { b = d; bk = k; } }
  WOOD_AT.s = bk * tr.L / tr.N; WOOD_AT.d = Math.sqrt(b); WOOD_AT.i = (W.i0 + bk) % tr.N; return WOOD_AT;
}
function inWoods(tr, x, z) { const q = woodAt(tr, x, z, 760); return !!q && q.d < tr.half[q.i] + 740; }
/* Clarté d'une voiture sous les arbres : elle passe de l'ombre aux taches de soleil, les mêmes que celles peintes sur la route. */
const mbRndJ = (x, y) => { let a = x * .1031, b = y * .1031, c = a; a -= Math.floor(a); b -= Math.floor(b); c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; const r = (a + b) * c; return r - Math.floor(r); };
const mbNoiseJ = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = mbRndJ(i, j), b = mbRndJ(i + 1, j), c = mbRndJ(i, j + 1), d = mbRndJ(i + 1, j + 1); return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v; };
const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function woodShade(tr, x, z) {
  const W = tr.wood; if (!W || !W.leaf) return 1; const q = woodAt(tr, x, z, 60); if (!q) return 1; const e = smooth01(0, 330, q.s) * smooth01(0, 330, W.len - q.s) * Math.min(1, W.leaf * 1.25); if (e <= 0) return 1;
  const l = DECOR.uSun.value * smooth01(.4, .74, mbNoiseJ(x / 96, z / 96) * .4 + mbNoiseJ(x / 25 + 7.3, z / 25 + 7.3) * .38 + mbNoiseJ(z / 11 + 2.1, x / 11 + 2.1) * .22); return 1 - e * (1 - (.42 + .58 * l));
}
function buildWoods(tr) {
  const W = tr.wood; if (!W) return null; const R = seeded(5200 + tr.index), step = tr.L / tr.N, forest = W.kind === 'foret', art = forest ? FORET_ART : ART[tr.index].sprites, L = spriteLot(tr, R), spots = [], pick = n => art.find(s => s.name === n), size = forest ? { hetre: 880, lierre: 800, pinsyl: 900, epicea: 860, charme: 790, mousse: 800, fougere: 128, souche: 90, sapin: 240, rondin: 78, ronces: 125, noisetier: 300 } : null, H = s => (size ? size[s.name] : s.h) * W.tall;
  const K = { foret: ['hetre lierre pinsyl epicea charme mousse hetre charme', 'fougere fougere fougere ronces noisetier sapin souche rondin fougere ronces', [[62, 175], [170, 180], [300, 210], [450, 240], [610, 260]], 44], palmes: ['cocotier palmier bananier cocotier pin tamaris palmiernain', 'oyat palmiernain oyat oyat tamaris oyat bananier', [[70, 230], [210, 240], [380, 270], [560, 300]], 70],
    avenue: ['platane', 'buis bambou pampa', [[92, 300]], 0], garrigue: ['genevrier josue genevrier mort josue genevrier cheminee', 'yucca figuier yucca cactus orgue figuier rocher', [[90, 260], [240, 280], [420, 320], [600, 380]], 90] }[W.kind];
  const big = dealer(R, K[0].split(' ').map(pick)), low = dealer(R, K[1].split(' ').map(pick)), dim = W.leaf ? .74 : 0;
  const put = (s, h, k, lat, gap, m) => { const i = (W.i0 + Math.round(k / step) + tr.N) % tr.N, x = tr.sx[i] - tr.tz[i] * lat, z = tr.sz[i] + tr.tx[i] * lat, w = h * s.ar; if (!s.s) m += w * .42; if (steep(tr, x, z, w) || nearStreet(tr, x, w * .6, z) || (tr.tide && z > tr.tide.high - 100) || trackHit(tr, x, z).m < m + talusAt(tr, HIT.mi) || flyGap(tr, x, z) < m || tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 40 + w * .3) || tr.jets.some(j => Math.hypot(j.x - x, j.z - z) < 170) || tr.loops.some(q => Math.hypot(q.x - x, q.z - z) < 260) || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .5 * gap)) return; const deep = clamp((Math.abs(lat) - tr.half[i]) / 500, 0, 1); L.put(x, z, s, h, dim ? dim - .3 * deep : 0); if (!dim && (deep > .5 || R() < .4)) L.sil.pop(); spots.push([x, z, w]); };      // trop d'ombres superposées feraient une tache noire
  for (const e of [-1, 1]) {
    K[2].forEach(([d, gap], r) => { for (let k = (r % 2) * gap * .5 + (W.kind === 'avenue' ? 60 : R() * 60); k < W.len; k += W.kind === 'avenue' ? gap : gap * (.72 + R() * .56)) { const i = (W.i0 + Math.round(k / step)) % tr.N, s = big(), one = W.kind === 'avenue'; put(s, H(s) * (one ? 1.04 + R() * .1 : .82 + R() * .36), k, (tr.half[i] + d + (one ? 0 : (R() - .5) * 90 * Math.min(1, r + .25))) * e, one ? .3 : .42, 46); } });
    const n = K[3] ? W.len / K[3] * 2 : W.len / 300; for (let t = 0; t < n; t++) { const one = !K[3], k = one ? (t + .5) * 300 + 60 : R() * W.len, i = (W.i0 + Math.round(k / step)) % tr.N, s = low(), h = H(s) * (one ? 1 : .7 + R() * .6), w = h * s.ar; put(s, h, k, (tr.half[i] + 26 + w * .45 + (one ? 20 : R() * R() * 520)) * e, .5, 20 + w * .4); }
  }
  const M = L.mesh(); M.visible = false; worldGroup.add(M); W.mesh = M; M.material.uniforms.uTall = DECOR.uBas; if (L.sil.length) { W.sil = castSilhouettes(L.sil, tr); worldGroup.add(W.sil); } else W.sil = null;
  if (forest) onMat('foret.webp', im => { const t = matCache.foretT || (matCache.foretT = new THREE.Texture(im)); t.anisotropy = maxAniso; t.needsUpdate = true; M.material.uniforms.map.value = t; M.visible = true; });
  if (forest) worldGroup.add(woodFloor(tr, W)); if (W.leaf) { worldGroup.add(woodLight(tr, W)); const C = woodRoof(tr, W), S = woodRays(tr, W, R); worldGroup.add(C, S); DECOR.top.push(C, S); } return L;
}
const woodEnds = (W, f, d) => Math.min(1, f * W.len / d, (1 - f) * W.len / d);
/* Le sol du sous-bois : des feuilles mortes de chaque côté, qui débordent un peu sur le gravier. */
function woodFloor(tr, W) {
  const G = new THREE.Group(), m = matCache.sousbois || (matCache.sousbois = new THREE.MeshPhongMaterial({ specular: 0x060606, shininess: 4, map: matTex('sousbois.jpg', '#4b3f30'), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  for (const e of [-1, 1]) { const g = ribbon(tr, W.i0, W.n, (i, f) => { const h = tr.half[i], a = woodEnds(W, f, 260), wob = 16 * Math.sin(i * .31) + 9 * Math.sin(i * .83), Y = w => (tr.T ? landY(tr, tr.sx[i] - tr.tz[i] * w * e, tr.sz[i] + tr.tx[i] * w * e) : 0), C = [[tr.rd[i] + 8, 1.5, 0], [h - 6 + wob * .5, 1.6, .72], [h + 26, 1.2, 1], [h + 520, 1.2, 1], [h + 800 + wob * 3, 1.2, 0]].map(([w, y, al]) => [w * e, y + Y(w) - tr.sy[i], w / 330, al * a]); return e > 0 ? C : C.reverse(); }, 330); const o = own(new THREE.Mesh(g, m), false); o.renderOrder = -2; G.add(o); } return G;
}
/* L'ombre des feuillages sur le sol, trouée de soleil : elle assombrit ce qui est déjà dessiné. */
function woodLight(tr, W) {
  const g = ribbon(tr, W.i0, W.n, (i, f) => { const h = tr.half[i], a = woodEnds(W, f, 330); return [[-h - 760, 2.4, 0, 0], [-h - 420, 2.4, 0, a], [-tr.rd[i], 2.6, 0, a], [tr.rd[i], 2.6, 0, a], [h + 420, 2.4, 0, a], [h + 760, 2.4, 0, 0]]; }, 300);
  const m = new THREE.ShaderMaterial({ uniforms: { uSun: DECOR.uSun, uWxS: WX.uS, uLeaf: { value: Math.min(1, W.leaf * 1.25) } }, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 color; varying vec2 vP; varying float vA;\nvoid main() { vP = position.xz; vA = color.a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: DAPPLE + 'uniform float uSun, uLeaf; uniform vec2 uWxS; varying vec2 vP; varying float vA;\nvoid main() { float l = dapple(vP) * uSun; vec3 c = mix(mix(vec3(0.53, 0.56, 0.53), vec3(0.80, 0.83, 0.88), uWxS.x), vec3(1.0), l); gl_FragColor = vec4(mix(vec3(1.0), c, vA * uLeaf), 1.0); }' });
  const o = own(new THREE.Mesh(g, m), false, false); o.renderOrder = 4; return o;
}
/* Le plafond de feuilles, vu d'en dessous : deux couches de vraies feuilles à contre-jour, trouées de ciel. */
function woodRoof(tr, W) {
  const G = new THREE.Group(); [[395, 430, .35, 1], [490, 540, 1.9, 1.12]].forEach(([y, tile, turn, wide], k) => {
    const g = ribbon(tr, W.i0, W.n, (i, f) => { const h = tr.half[i], a = woodEnds(W, f, 420), b = 26 * Math.sin(i * .043 + k * 2) + 14 * Math.sin(i * .117 + k), w = (h + 330) * wide; return [-1, -.62, -.25, .25, .62, 1].map(q => [q * w, y * W.tall + b - 70 * q * q + 12 * Math.sin(i * .09 + q * 5), Math.abs(q), a]); }, 300);
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uT: { value: new THREE.Vector4(Math.cos(turn) / tile, Math.sin(turn) / tile, W.leaf, k) } }]), fog: true, side: THREE.DoubleSide, alphaToCoverage: true, extensions: { derivatives: true },
      vertexShader: 'attribute vec4 color; varying vec3 vP; varying float vA, vE;\n#include <fog_pars_vertex>\nvoid main() { vP = position; vA = color.a; vE = uv.x; vec4 mvPosition = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: MBNOISE + `uniform sampler2D map; uniform vec4 uT; uniform vec3 uWxT, uDir; uniform vec2 uWxS; uniform float uSun, uWind; varying vec3 vP; varying float vA, vE;
#include <fog_pars_fragment>
void main() {
  vec2 p = vP.xz + vec2(sin(uWind * 0.9 + vP.x * 0.006), cos(uWind * 0.7 + vP.z * 0.007)) * 5.0, q = vec2(p.x * uT.x - p.y * uT.y, p.x * uT.y + p.y * uT.x); vec4 c = texture2D(map, q); float vR = mbNoise(p / 330.0), vH = 0.4;
  float n = mbNoise(p / 185.0 + uT.w * 9.0) * 0.62 + mbNoise(p / 70.0 + 3.0) * 0.38, th = mix(0.66, 0.24, uT.z) + 0.42 * (1.0 - vA) + 0.16 * smoothstep(0.75, 1.0, vE) + 0.06 * uT.w;      // les trouées de ciel suivent les branches
  float k = c.a - 1.0 + smoothstep(th - 0.10, th + 0.06, n), a = clamp((k - 0.45) / max(fwidth(k), 0.03) + 0.5, 0.0, 1.0); if (a < 0.08) discard; ${SPRITE_WX}
  vec3 r = normalize(vP - cameraPosition); float back = pow(max(dot(r, -uDir), 0.0), 3.0); c.rgb *= mix(0.60, 0.78, uSun) * (0.72 + 0.5 * mbNoise(p / 130.0 + 5.0)) + 0.45 * uSun * back;
  gl_FragColor = vec4(c.rgb * uWxT, a);
  #include <fog_fragment>
}` }), U = m.uniforms; U.map = DECOR.uFeu; U.uWxT = WX.uT; U.uWxS = WX.uS; U.uSun = DECOR.uSun; U.uDir = DECOR.uDir; U.uWind = WIND; const o = own(new THREE.Mesh(g, m), false, false); o.frustumCulled = false; G.add(o); });
  DECOR.uFeu.value = matTex('feuilles.webp', 'rgba(60,90,40,0)'); return G;
}
/* Rayons de soleil qui tombent des trouées. */
function woodRays(tr, W, R) {
  const P = [], C = [], I = [], n = Math.round(W.len / 95 * Math.min(1, W.leaf * 1.2)); for (let k = 0; k < n; k++) { const q = Math.floor((.1 + .8 * (k + R()) / n) * W.n), i = (W.i0 + q) % tr.N, lat = (R() - .5) * 2 * (tr.half[i] + 260), x = tr.sx[i] - tr.tz[i] * lat, z = tr.sz[i] + tr.tx[i] * lat, w = 16 + R() * 34, b = P.length / 3, s = R(); for (const [e, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x, soilY(tr, x, z) + 385 * W.tall, z); C.push(e * w, t, s); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ uniforms: { uDir: DECOR.uDir, uSun: DECOR.uSun, uWind: WIND, uTop: { value: 385 * W.tall } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'uniform vec3 uDir; uniform float uWind, uTop; attribute vec3 corner; varying vec2 vC; varying float vL;\nvoid main() { vec3 d = uDir / max(-uDir.y, 0.35), p = position + d * uTop * corner.y; vec3 e = normalize(cross(d, p - cameraPosition)); p += e * corner.x * (1.0 + corner.y * 0.5); vC = vec2(sign(corner.x), corner.y); float far = distance(p, cameraPosition); vL = (0.55 + 0.45 * sin(uWind * 0.5 + corner.z * 40.0)) * smoothstep(140.0, 520.0, far) * (1.0 - smoothstep(1500.0, 2600.0, far)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uSun; varying vec2 vC; varying float vL;\nvoid main() { float s = 1.0 - vC.x * vC.x; gl_FragColor = vec4(vec3(1.0, 0.94, 0.74) * s * s * smoothstep(0.0, 0.12, vC.y) * (1.0 - smoothstep(0.55, 1.0, vC.y)) * vL * uSun * 0.17, 1.0); }' });
  const o = own(new THREE.Mesh(g, m), false, false); o.frustumCulled = false; o.renderOrder = 6; return o;
}
/* Les images du décor sont arrivées. */
function decorTextures(tr, tex, tint) {
  if (!spriteMesh) return; spriteMesh.visible = silMesh.visible = !!tex; spriteMesh.material.uniforms.map.value = silMesh.material.uniforms.map.value = tex; spriteMesh.material.uniforms.tint.value.set(tint); const W = tr.wood;
  if (W && W.mesh && W.kind !== 'foret') { W.mesh.visible = !!tex; W.mesh.material.uniforms.map.value = tex; W.mesh.material.uniforms.tint.value.set(tint); if (W.sil) { W.sil.visible = !!tex; W.sil.material.uniforms.map.value = tex; } }
}
/* À chaque image, et avant chaque vue. Vue de dessus, les arbres s'abaissent et le plafond de feuilles s'efface pour montrer la route. */
function stepDecor() { DECOR.uSun.value = clamp((WX.w.sun - .3) / .6, 0, 1); DECOR.uDir.value.set(-SUNX, -SUNY, -SUNZ); }
function decorView(top) { DECOR.uTall.value = top ? .5 : 1; DECOR.uBas.value = top ? .24 : 1; for (const o of DECOR.top) o.visible = !top; }
