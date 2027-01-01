'use strict';
/* Le temps change la course, pas seulement le décor : adhérence, freinage et direction selon le sol, terrain qui s'abîme au fil des passages, boue ou neige qui colle aux pneus. */

/* ---------- la conduite selon le temps ----------
   Pour chaque temps : sol dur (bitume, bois), puis sol meuble (terre, sable, gravier). g : tenue latérale ; a : traction quand on accélère ; b : freinage ; y : retard de la direction, en secondes ; d : vitesse mangée par le sol. Rien = sec. */
const ROUTE = {
  pluie: [{ g: .5, a: .8, b: .6, y: .07, d: 0 }, { g: .46, a: .74, b: .6, y: .09, d: .05 }], orage: [{ g: .36, a: .7, b: .44, y: .1, d: 0 }, { g: .36, a: .68, b: .5, y: .12, d: .06 }],
  brouillard: [{ g: .74, a: .93, b: .82, y: .03, d: 0 }, { g: .78, a: .94, b: .86, y: .03, d: 0 }], neige: [{ g: .3, a: .55, b: .34, y: .13, d: 0 }, { g: .3, a: .55, b: .34, y: .13, d: 0 }],
  verglas: [{ g: .2, a: .46, b: .2, y: .15, d: 0 }, { g: .32, a: .62, b: .4, y: .12, d: 0 }], automne: [{ g: .6, a: .86, b: .7, y: .05, d: 0 }, { g: .58, a: .84, b: .68, y: .06, d: 0 }],
};
const ROAD = { g: 1, a: 1, b: 1, y: 0, d: 0 };
/* L'état de la route sous la voiture, à cet instant. À l'abri (tunnel, souterrain), le sol est sec : il ne reste que ce qui colle aux pneus. */
function roadOf(c, soil, sp) {
  const R = ROAD, w = WX.w, T = ROUTE[w.k], dry = !T || !track.arena && !c.cut && (track.pipe[c.prog] > .5 || track.cave[c.prog]); R.g = R.a = R.b = 1; R.y = R.d = 0;
  if (!dry) {
    const Q = T[soil.hard ? 0 : 1], k = (soil.hard ? 1 : 1 / Math.max(1, c.uL)) * (track.arena ? .6 : 1); R.g = 1 - (1 - Q.g) * k; R.a = 1 - (1 - Q.a) * k; R.b = 1 - (1 - Q.b) * k; R.y = Q.y; R.d = Q.d;      // de bons pneus tendres aident vraiment dans la boue et la neige
    if (w.wet > .6 && soil.hard) R.g *= 1 - .5 * w.wet * clamp((sp - 430) / 260, 0, 1);      // aquaplaning : à grande vitesse, les pneus flottent sur l'eau
  }
  c.rutD = 0; if (!dry) rutRoad(R, c, soil); else if (!T && soil.dig && !soil.hard && !c.cut) c.rutD = rutUnder(c); R.r = c.rutD;
  const m = c.coat || 0; if (m > 0) { const k = m * (soil.hard ? .42 : .26); R.g *= 1 - k; R.a *= 1 - k * .5; R.b *= 1 - k * .7; R.d += .07 * m; }      // pneus chargés : moins de prise, surtout sur le dur, et du poids en plus
  c.slick += ((1 - R.g) - c.slick) * .08; return R;
}
/* Trop vite pour le virage qui arrive ? 1 = juste à la limite. L'ordinateur s'en sert pour freiner, l'aide au pilotage pour lever le pied. */
function tooFast(c, sp) {
  const tr = track, N = tr.N, step = tr.L / N, g = tr.def.grip * (1 - c.slick), far = Math.min(70, Math.round((90 + sp * (.5 + .9 * c.slick)) / step)); let worst = 0;
  for (let k = 3; k <= far; k += 4) { const i = (c.prog + k) % N; if (tr.pipe[i] > .5) break; const b = Math.abs(bendAt(tr, i)); if (b < 1 / 1400) continue; const lim = .62 * g / b, v = Math.sqrt(lim * lim + 2 * (190 + 420 * (1 - c.slick)) * k * step); worst = Math.max(worst, sp / v); }
  return worst;
}

/* ---------- le sol qui s'abîme ----------
   CREUSE : à quel point chaque passage creuse. WATER : niveau de l'eau dans les ornières (0 = sec), il monte pendant la course. */
const CREUSE = { soleil: 1, automne: 1.15, brouillard: 1.25, pluie: 2.1, orage: 3.1, neige: 1.5, verglas: .75 };
const RUTU = { water: { value: 0 }, snow: { value: 0 } };
/* Creux moyen sous les deux roues arrière : 0 = intact, 1 = ornière profonde. */
function rutUnder(c) { const fx = Math.cos(c.a), fz = Math.sin(c.a); return (rutDepth(track, c.x - fx * 30 - fz * 29, c.z - fz * 30 + fx * 29, c.prog) + rutDepth(track, c.x - fx * 30 + fz * 29, c.z - fz * 30 - fx * 29, c.prog)) / 2; }
/* Ce que les passages précédents changent à la conduite. Pluie : les ornières s'embourbent, la bonne trajectoire se déplace. Neige et verglas : là où ça roule, le sol se dégage et redevient accrocheur. */
function rutRoad(R, c, soil) {
  const d = c.rutD = soil.dig && !soil.hard && !c.cut ? rutUnder(c) : 0, w = WX.w; if (soil.hard) return;
  if (w.wet > .6) { const k = clamp((d - .25) / .6, 0, 1) * w.wet; R.d += .3 * k; R.g *= 1 - .2 * k; R.a *= 1 - .14 * k; }
  else if (w.snow) { const k = clamp(d * 1.35, 0, 1); R.g += .2 * k; R.a += .26 * k; R.b += .24 * k; R.y *= 1 - .5 * k; R.d += .15 * (1 - k) * (c.off > .5 ? 1.6 : 1); }
  else if (w.frost) { const k = clamp(d * 1.8, 0, 1); R.g += .26 * k; R.a += .24 * k; R.b += .3 * k; R.y *= 1 - .6 * k; }
}

/* ---------- pluie : les flaques grandissent, d'autres apparaissent ----------
   Tout se calcule d'après l'heure de la course : les téléphones d'une même partie voient les mêmes flaques. */
const LATE = { pluie: 4, orage: 5 };
function poolGrow(tr) {
  const T = gstate === 'race' || gstate === 'done' ? raceTime : gstate === 'menu' ? 40 : 0, w = WX.w; RUTU.water.value = w.wet > .6 ? Math.min(1, (w.storm ? .5 : .32) + T / (w.storm ? 110 : 170)) : 0; RUTU.snow.value = w.snow + .5 * w.frost;
  for (const h of WX.pools || []) { const u = clamp((T - h.t0) / (w.storm ? 75 : 110), 0, 1), r = h.rM * (h.t0 > 0 ? clamp((T - h.t0) / 7, 0, 1) * (.42 + .58 * u) : .6 + .4 * u); if (Math.abs(r - h.r) < .25 && h.mesh.visible === r > 1) continue; h.r = r; h.mesh.visible = r > 1; if (r > 1) { const A = h.mesh.geometry.attributes.aP, P = h.aP0, k = h.rM / r; for (let i = 0; i < P.length; i++) A.array[i] = P[i] * k; A.needsUpdate = true; } }
}

/* ---------- bourrelets et tas ----------
   De chaque côté de la route, un ruban en relief dont la hauteur suit les passages : chaque voiture y pousse de la neige (ou de la boue quand il pleut), surtout à l'extérieur des virages. Foncer dedans freine, soulève un nuage et le tasse.
   Une rangée tous les trois points de piste (BK.R rangées), découpées en morceaux dont seuls ceux qui se voient sont dessinés. BK.h : hauteur de chaque rangée, 0 à 1, côté gauche puis côté droit. */
const BK = { h: null, N: 0, R: 0, ok: null, part: [], top: 0, heaps: null, L: [], t: 0, ht: 0, turn: 0, odd: false, on: false }, BKC = 7, BKR = 72;
const bankable = (tr, i, snow) => tr.half[i] - tr.rd[i] > 12 && (tr.surf[i] === SURF.dirt || tr.surf[i] === SURF.sand) && !(tr.pipe[i] > 0) && !tr.cave[i] && !tr.lip[i] && !tr.open[i] && (snow || !tr.tar[i]) && !onStreet(tr, tr.sx[i], tr.sz[i]);
function buildBanks(tr) {
  const w = WX.w, snow = w.snow > 0, N = tr.N, R = Math.floor(N / 3); Object.assign(BK, { on: !tr.arena && (snow || w.wet > .6), N, R, part: [], heaps: null, L: [], h: new Float32Array(R * 2), top: snow ? 27 : 13 }); if (!BK.on) return;
  const ok = BK.ok = Array.from({ length: R }, (_, r) => bankable(tr, r * 3, snow)), mat = bankMat(snow, tr.def.key === 'sand');
  for (let r0 = 0; r0 < R; r0 += BKR) {
    const n = Math.min(BKR, R - r0), C = n + 1, P = new Float32Array(C * 2 * BKC * 3), Q = new Float32Array(P.length), I = []; for (let i = 1; i < Q.length; i += 3) Q[i] = 1;
    for (let s = 0; s < 2; s++) for (let k = 0; k < n; k++) if (ok[r0 + k] && ok[(r0 + k + 1) % R]) for (let q = 0; q < BKC - 1; q++) { const a = (s * C + k) * BKC + q, b = a + BKC; if (s) I.push(a, a + 1, b + 1, a, b + 1, b); else I.push(a, b + 1, a + 1, a, b, b + 1); } if (!I.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    const m = own(new THREE.Mesh(g, mat), false, false); m.renderOrder = 3.2; m.visible = false; WX.group.add(m); const p = { m, r0, n, dirty: false }; BK.part.push(p); bankDraw(tr, p); g.computeBoundingSphere(); g.boundingSphere.radius += 30;
  }
  // les tas : à l'extérieur des virages surtout, à cheval sur le bord de la route
  const A = seeded(5200 + tr.index), step = tr.L / N; for (let d = 60; d < tr.L - 60; d += (snow ? 150 : 250) + A() * 170) {
    const i = Math.round(d / step) % N, r = Math.floor(i / 3) % R; if (!ok[r] || !ok[(r + 2) % R] || !ok[(r - 2 + R) % R]) continue; const b = bendAt(tr, i), s = Math.abs(b) > 1 / 1300 && A() < .8 ? -Math.sign(b) : A() < .5 ? -1 : 1, z0 = (snow ? 36 : 20) + A() * A() * (snow ? 34 : 16), lat = s * (tr.rd[i] + (tr.half[i] - tr.rd[i]) * (.15 + A() * .5)), x = tr.sx[i] - tr.tz[i] * lat, z = tr.sz[i] + tr.tx[i] * lat, near = (o, e) => Math.hypot(o.x - x, o.z - z) < e;
    if (tr.pads.some(o => near(o, 120)) || tr.ramps.some(o => near(o, 190)) || tr.loops.some(o => near(o, 280)) || tr.arches.some(o => near(o, 60))) continue; BK.L.push({ i, r, s: s > 0 ? 1 : 0, x, z, y: groundY(tr, x, z, i), d: z0, a: A() * TAU, k: .75 + A() * .5, v: A(), hit: 0 });
  }
  if (BK.L.length) { const M = BK.heaps = new THREE.InstancedMesh(heapGeo(), mat, BK.L.length); M.count = 0; M.frustumCulled = false; M.renderOrder = 3.3; M.userData.own = M.userData.keepGeo = true; WX.group.add(M); } BK.ht = 0;
}
/* Neige ou boue : la matière commune aux bourrelets et aux tas. */
function bankMat(snow, sand) {
  const key = snow ? 'bankN' : sand ? 'bankS' : 'bankB'; if (matCache[key]) return matCache[key]; const m = matCache[key] = new THREE.MeshPhongMaterial({ color: snow ? 0xd3dcea : sand ? 0xa98a5c : 0x6a4c31, specular: snow ? 0x1c222c : 0x24211d, shininess: snow ? 12 : 30, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });      // dessinés par-dessus la route, et pas écrits dans la profondeur : les ombres de contact y traceraient un damier
  m.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vBk;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_INSTANCING\n vBk = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\n vBk = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif');
    // des grumeaux fins : la pente change un peu partout, d'autant plus qu'on est près
    sh.fragmentShader = 'varying vec3 vBk;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  float bd = length(vViewPosition), bn = 1.0 - smoothstep(300.0, 1300.0, bd); vec3 bq = vBk * 0.16; float n0 = mbNoise(bq.xz + bq.y * 0.7), n1 = mbNoise(bq.xz * 3.1 + bq.y * 1.2 + 9.0);
  if (bn > 0.0) { bn *= ${snow ? '0.6' : '0.7'}; vec2 e = vec2(mbNoise(bq.xz + vec2(0.35, 0.0) + bq.y * 0.7) - n0, mbNoise(bq.xz + vec2(0.0, 0.35) + bq.y * 0.7) - n0) * 1.5 + vec2(mbNoise(bq.xz * 3.1 + vec2(0.4, 0.0) + bq.y * 1.2 + 9.0) - n1, mbNoise(bq.xz * 3.1 + vec2(0.0, 0.4) + bq.y * 1.2 + 9.0) - n1) * 0.7; normal = normalize(normal - bn * (viewMatrix * vec4(e.x, 0.0, e.y, 0.0)).xyz); }
  float bl = dot(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vec3(${SUNX.toFixed(4)}, ${SUNY.toFixed(4)}, ${SUNZ.toFixed(4)})); mbRel = clamp(0.42 + 0.74 * bl, 0.46, 1.1) * (0.84 + 0.22 * n0 + 0.1 * n1);
  ${snow ? 'normal = normalize(normal + 1.1 * viewMatrix[1].xyz); diffuseColor.rgb *= 0.8 + 0.26 * n0 + 0.16 * n1;' : 'diffuseColor.rgb *= 0.5 + 0.5 * n0 + 0.42 * n1;'}`); }; return m;
}
/* Un tas : un dôme irrégulier, avec des épaules et des mottes, d'un seul tenant. */
function heapGeo() {
  if (geoCache.heap) return geoCache.heap; const P = [], I = [], R = seeded(77), U = 22, V = 10, B = [[-.06, .04, .56, .7], [.46, .24, .36, .44], [-.44, -.34, .32, .44], [.12, -.5, .26, .36]]; for (let k = 0; k < 9; k++) { const u = R() * TAU, d = .5 + R() * .45; B.push([Math.cos(u) * d, Math.sin(u) * d, .06 + R() * .1, .1 + R() * .1]); }
  const H = (x, z) => { let h = 0; for (const [bx, bz, t, w] of B) { const q = ((x - bx) ** 2 + (z - bz) ** 2) / (w * w); const e = t * Math.exp(-Math.pow(q, 1.6)); h = Math.max(h, e) + .2 * Math.min(h, e); } return h; };
  for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) { const u = i / U * TAU + (j & 1) * .14, r = Math.pow(j / V, .85) * 1.2, x = Math.cos(u) * r, z = Math.sin(u) * r, e = clamp((1.2 - r) / .3, 0, 1); P.push(x, H(x, z) * e - .05 * (1 - e), z); if (j < V) { const a = j * U + i, c = j * U + (i + 1) % U; I.push(a, c, c + U, a, c + U, a + U); } }
  const g = geoCache.heap = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/* Redessine un morceau de bourrelet d'après sa hauteur. Coupe : pente douce côté route, crête grumeleuse, pente raide dehors. */
const BKP = [0, .16, .6, 1, .78, .28, 0];
function bankPoint(tr, r, q, s, O) {
  const R = BK.R, j = (r + R) % R, i = j * 3, h0 = BK.h[s * R + j], n = .5 + .5 * Math.sin(j * 4.1 + s * 2) * Math.sin(j * 1.6 + 1), h = h0 * BK.top * (.55 + .75 * n), a = tr.rd[i] - 7 - 10 * h0 + 6 * Math.sin(j * 1.83 + s), b = Math.max(a + 26, tr.half[i] + 8), w = a + (b - a) * q / (BKC - 1), lat = s ? w : -w;
  O[0] = tr.sx[i] - tr.tz[i] * lat; O[2] = tr.sz[i] + tr.tx[i] * lat; O[1] = tr.sy[i] + tr.bk[i] * clampBank(lat, tr.half[i]) + (h0 < .02 ? -4 : BKP[q] * h + (q === BKC - 1 ? -1.5 : .9) + (q > 1 && q < 5 ? h * .22 * Math.sin(j * 6.9 + q * 2.1) : 0)); return O;
}
const BKA = [0, 0, 0], BKB = [0, 0, 0], BKD = [0, 0, 0];
function bankDraw(tr, p) {
  const A = p.m.geometry.attributes, P = A.position.array, Q = A.normal.array, C = p.n + 1; let top = 0;
  for (let s = 0; s < 2; s++) for (let k = 0; k < C; k++) { const r = p.r0 + k; top = Math.max(top, BK.h[s * BK.R + r % BK.R]); for (let q = 0; q < BKC; q++) {
    const o = ((s * C + k) * BKC + q) * 3; bankPoint(tr, r, q, s, BKA); P[o] = BKA[0]; P[o + 1] = BKA[1]; P[o + 2] = BKA[2];
    bankPoint(tr, r - 1, q, s, BKA); bankPoint(tr, r + 1, q, s, BKB); const ux = BKB[0] - BKA[0], uy = BKB[1] - BKA[1], uz = BKB[2] - BKA[2]; bankPoint(tr, r, Math.max(0, q - 1), s, BKA); bankPoint(tr, r, Math.min(BKC - 1, q + 1), s, BKD); const vx = BKD[0] - BKA[0], vy = BKD[1] - BKA[1], vz = BKD[2] - BKA[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = (ny < 0 ? -1 : 1) * (Math.hypot(nx, ny, nz) || 1); Q[o] = nx / l; Q[o + 1] = ny / l; Q[o + 2] = nz / l; } }
  A.position.needsUpdate = A.normal.needsUpdate = true; p.m.visible = top > .02;
}
/* Les tas proches d'une caméra, à leur taille du moment. */
function heapsDraw() {
  const M = BK.heaps; if (!M) return; let n = 0; for (const h of BK.L) { const f = heapSize(h); if (f < .08 || !views.some(V => Math.hypot(V.cam.position.x - h.x, V.cam.position.z - h.z) < 3000)) continue; M.setMatrixAt(n++, _m.compose(_p.set(h.x, h.y - 1, h.z), _q.setFromEuler(_e.set(0, h.a, 0)), _s.set(f * h.d, f * h.d * h.k, f * h.d * (1.25 - .3 * h.v)))); } M.count = n; M.instanceMatrix.needsUpdate = true;
}
/* Taille d'un tas, 0 à 1 : il grossit avec le bourrelet où il se trouve, et reste écrasé là où l'on a foncé dedans. */
function heapSize(h) { const b = BK.h[h.s * BK.R + h.r]; return b < .08 ? 0 : Math.pow(b, .7) * (1 - .78 * h.hit); }
function bankPut(s, r, v) { const R = BK.R, j = (r + R) % R; if (!BK.ok[j]) return; const o = s * R + j; BK.h[o] = clamp(BK.h[o] + v, 0, 1); for (const p of BK.part) if (j >= p.r0 - 1 && j <= p.r0 + p.n + 1) p.dirty = true; }
/* Chaque voiture pousse la neige ou la boue vers les bords ; si elle roule dans le bourrelet, elle le tasse. Retourne sa hauteur sous la voiture. */
function bankCar(c, sp, dt) {
  const tr = track; if (!BK.on || BK.N !== tr.N || c.air || c.cut || c.tube || c.loop || c.dead > 0 || sp < 60) return 0; const i = c.prog, R = BK.R, r = Math.floor(i / 3) % R; if (!BK.ok[r]) return 0;
  const lat = -(c.x - tr.sx[i]) * tr.tz[i] + (c.z - tr.sz[i]) * tr.tx[i], s = lat > 0 ? 1 : 0, adv = sp * dt / (3 * tr.L / tr.N), W = tr.rd[i], b = bendAt(tr, i), push = adv * (WX.w.snow ? .17 : .08 + .06 * WX.w.wet) * (1 + Math.min(1.2, c.slip / 150));
  for (const q of [0, 1]) { const e = q ? 1 : -1, near = clamp(1.15 - Math.abs(W * e - lat) / (W * 1.9), .1, 1), out = b * e < -1 / 2500 ? 1.7 : b * e > 1 / 2500 ? .6 : 1; for (let k = -2; k <= 2; k++) bankPut(q, r + k, push * near * out * (.36 - .08 * Math.abs(k)) * (1 - BK.h[q * R + (r + k + R) % R])); }
  const k = clamp((Math.abs(lat) + 24 - (W - 6)) / 30, 0, 1), h = BK.h[s * R + r] * k; if (h > .02) for (let q = -2; q <= 2; q++) bankPut(s, r + q, -adv * h * .32); return h;
}
/* Ce que ça fait à la voiture : freinage, secousses, nuage de poudreuse ou paquets de boue ; un tas percuté éclate. */
function bankHit(c, h, sp, dt) {
  const snow = WX.w.snow > 0, near = inSight(c.x, c.z); if (h > .1 && near && Math.random() < dt * (20 + 46 * h)) bankBurst(c, 1 + (h * 2 | 0), h, snow);
  for (const q of BK.L) { const dx = c.x - q.x, dz = c.z - q.z, f = heapSize(q), r = q.d * f * .8 + 24; if (f < .15 || q.hit > .6 || dx * dx + dz * dz > r * r || sp < 90 || c.air || Math.abs(c.gy - q.y) > 30) continue; q.hit = 1; BK.ht = 0; const k = clamp(f * q.d / 48, .15, 1);
    if (!c.net) { c.vx *= 1 - .2 * k; c.vz *= 1 - .2 * k; c.susV = (c.susV || 0) - 60 * k; c.spin += (Math.random() - .5) * 1.6 * k; } if (near) bankBurst(c, 10 + (22 * k | 0), .6 + k, snow, q); c.coat = Math.min(1, (c.coat || 0) + .12 * k); if (c.human) { sfx.poudre(k); if (!c.net) shake = Math.max(shake, .1 * k); } }
}
function bankBurst(c, n, k, snow, q) {
  const fx = Math.cos(c.a), fz = Math.sin(c.a), x0 = q ? q.x : c.x + fx * 30, z0 = q ? q.z : c.z + fz * 30; for (let i = 0; i < n; i++) { const u = rnd(44), v = rnd(44), L = snow ? [0xf1f5fb, 0xdfe7f2] : [0x5b3f28, 0x6f5032]; if (Math.random() < .62) clod(x0 + u, c.gy + 6 + Math.random() * 12, z0 + v, c.vx * .55 + rnd(210), 110 + Math.random() * 260 * k, c.vz * .55 + rnd(210), 1.6 + Math.random() * (snow ? 4 : 3), .8, L[i & 1], 760); else puff(x0 + u, c.gy + 12, z0 + v, snow ? 0xdfe6ef : 0xa79a88, 1, 90, snow ? 14 + 10 * k : 8, .9, 90, 10, snow ? .2 : .14); }
}

/* ---------- ce qui colle aux pneus ----------
   c.coat : 0 = pneus propres, 1 = gros paquets. Ça se charge dans la boue et la neige, ça part sur le dur, dans l'eau, à pleine vitesse, et surtout en l'air. */
function coatStep(c, soil, sp, dt) {
  const w = WX.w; let k = c.coat || 0; const was = k; if (c.dead > 0) { c.coat = 0; return; }
  if (c.air) { c.coatAir = (c.coatAir || 0) + dt; if (k > .04) { k = Math.max(0, k - dt * 1.05 * Math.min(1, c.coatAir * 4)); coatFling(c, was - k, sp, 1); } c.coat = k; return; }
  if (c.coatAir > .25 && k > .05) { const q = Math.min(k, .3 + c.coatAir * .5); k -= q; coatFling(c, q * 1.4, sp, 1.5); } c.coatAir = 0;
  const soft = !soil.hard && !soil.clean && !(track.pipe[c.prog] > .5 && !c.cut), pool = WX.haz.some(h => h.kind === 'water' && (c.x - h.x) ** 2 + (c.z - h.z) ** 2 < h.r * h.r);
  if (pool && sp > 90) k -= dt * 1.1; else if (soft && sp > 50 && (w.wet > .6 || w.snow)) { k += dt * (w.snow ? .1 * (1.3 - (c.rutD || 0)) : .13 * w.wet * (.65 + 1.1 * (c.rutD || 0)) * (soil.sandy ? .6 : 1)) * (1 - k * .75) * Math.min(1, sp / 260); c.coatC = w.snow ? 0xd4dce8 : soil.sandy ? 0x9a7a4c : 0x4f3622; }
  else if (sp > 60) { const q = dt * (.26 + sp / 1500); if (k > .03) coatFling(c, Math.min(k, q), sp, .5); k -= q; }
  if (k > .5 && sp > 500) k -= dt * .1; c.coat = clamp(k, 0, 1);
}
/* Les paquets se décrochent : q = quantité partie. Sur le dur, ils laissent des traces sales. */
function coatFling(c, q, sp, hard) {
  if (!inSight(c.x, c.z) || (c.flingN = (c.flingN || 0) + q * (c.air ? 110 : 46) * hard) < 1) return; const n = Math.min(18, c.flingN | 0), fx = Math.cos(c.a), fz = Math.sin(c.a), hex = c.coatC || 0x4f3622; c.flingN = 0;
  for (let i = 0; i < n; i++) { const s = i & 1 ? 1 : -1, u = i & 2 ? 29 : -29, t = Math.random() * TAU, v = 60 + sp * .22; clod(c.x + fx * u - fz * 28 * s + rnd(8), c.y + 12 + Math.sin(t) * 12, c.z + fz * u + fx * 28 * s + rnd(8), c.vx * .78 - fx * v * Math.random() - fz * s * 40 + rnd(60), (c.air ? c.vy * .5 : 40) + 110 * Math.random(), c.vz * .78 - fz * v * Math.random() + fx * s * 40 + rnd(60), 1.6 + Math.random() * 3.6, .95, hex, 820); }
  if (!c.air && hard < 1 && hex !== 0xd4dce8) { const sa = Math.atan2(c.vz, c.vx); for (const s of [-1, 1]) skidMark(c.x - fx * 30 - fz * 29 * s, c.z - fz * 30 + fx * 29 * s, 5 * (.5 + .7 * c.coat), 0x4a3524, sa, 15 + sp * .03, c.gy - Math.sin(c.pitchG) * 30 - Math.sin(c.rollG) * 29 * s, c.pitchG, c.rollG); }
}
/* Un anneau grumeleux autour de chaque pneu, qui s'épaissit : un seul dessin pour toutes les roues de la course. */
const CROTTE = { M: null }, _mw = new THREE.Matrix4();
function crotteGeo() {
  if (geoCache.crotte) return geoCache.crotte; const P = [], I = [], U = 30, V = 9; for (let i = 0; i <= U; i++) for (let j = 0; j < V; j++) { const u = (i % U) / U * TAU, t = j / (V - 1), z = (t - .5) * 1.12, lump = .5 + .28 * Math.sin(u * 5 + 3 * Math.sin(t * 5)) + .22 * Math.sin(u * 11 + t * 9) * Math.sin(t * 7 + u * 2), edge = Math.sin(t * Math.PI), r = j === 0 || j === V - 1 ? .72 : .985 + .17 * lump * (.35 + .65 * edge); P.push(Math.cos(u) * r, Math.sin(u) * r, z * (j === 0 || j === V - 1 ? .86 : 1)); if (i < U && j < V - 1) { const a = i * V + j; I.push(a, a + V, a + V + 1, a, a + V + 1, a + 1); } }
  const g = geoCache.crotte = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function syncCoat() {
  const wet = WX.w.wet > .6 || WX.w.snow; let M = CROTTE.M; if (!wet && !M) return; if (!M) { M = CROTTE.M = new THREE.InstancedMesh(crotteGeo(), crotteMat(), 32); M.frustumCulled = false; M.castShadow = false; M.receiveShadow = true; for (let i = 0; i < 32; i++) M.setColorAt(i, _c.set(0x4f3622)); scene.add(M); }
  let n = 0; if (wet && gstate !== 'menu') for (const c of cars) { const v = c.vis, k = c.coat || 0; if (!v || !v.root.visible || k < .12 || c.dead > 0) continue; for (let i = 0; i < 4 && n < 32; i++) { const w = v.wheels[i]; if (i === c.wheelOff || w.g.visible === false) continue; w.tyre.updateWorldMatrix(true, false); const f = Math.min(1, (k - .12) / .6), r = w.rad * (WX.w.snow ? .81 + .15 * f : .86 + .15 * f), wd = (w.wd || 13) * (.94 + .12 * f); _mw.copy(w.tyre.matrixWorld).multiply(_m.makeScale(r, r, wd)); M.setMatrixAt(n, _mw); M.setColorAt(n, _c.set(c.coatC || 0x4f3622)); n++; } }
  M.count = n; M.visible = n > 0; if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
}
/* Les roues du petit plan de la voiture, en haut de l'écran, prennent la couleur de ce qui colle aux pneus. */
function coatInk(k) { const t = clamp((k - .12) / .5, 0, 1), a = [233, 236, 244], b = WX.w.snow ? [126, 190, 255] : [150, 98, 52]; return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join() + ')'; }
function crotteMat() { const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x4a4640, shininess: 30 }); m.defines = Object.assign({}, m.defines, { MB_DRY: 1 }); return m; }

/* Remis à neuf avant chaque course, puis à chaque image. */
function terrainReset(tr) { if (BK.on && BK.h) { BK.h.fill(0); for (const p of BK.part) p.dirty = true; for (const h of BK.L) h.hit = 0; BK.ht = 0; } for (const c of cars) { c.coat = 0; c.coatAir = 0; c.slick = 0; } }
function syncTerrain(tr, dt) {
  poolGrow(tr); syncCoat(); if (!BK.on || BK.N !== tr.N) return; if ((BK.ht -= dt) <= 0) { BK.ht = .2; heapsDraw(); } if ((BK.t -= dt) > 0) return; BK.t = .08; const L = BK.part, me = cars.find(c => c.human), r = me ? Math.floor(me.prog / 3) : 0; BK.odd = !BK.odd;      // un morceau par image, celui du joueur une fois sur deux
  let p = BK.odd ? L.find(q => q.dirty && r >= q.r0 - 12 && r <= q.r0 + q.n + 4) : null; for (let i = 0; i < L.length && !p; i++) { const q = L[(BK.turn + i) % L.length]; if (q.dirty) { p = q; BK.turn = (BK.turn + i + 1) % L.length; } } if (p) { p.dirty = false; bankDraw(tr, p); }
}
