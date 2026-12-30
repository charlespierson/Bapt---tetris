'use strict';
/* Les canalisations : de gros tuyaux de béton à demi enterrés que la piste traverse. Dehors, un mur percé et un talus ; dedans, il fait noir :
   la lumière n'entre que par les bouts et par une grille au plafond, les phares éclairent la paroi, et le fond humide reflète la sortie. Les formes utiles au jeu (pipeDip, pipe) sont dans tracks.js. */
const PIPES = { sky: { value: new THREE.Color(.8, .92, 1.1) }, car: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e5, 0, 0)) }, dir: { value: Array.from({ length: 4 }, () => new THREE.Vector3(1, 0, 0)) }, top: [], fall: 150, lamps: null, fog: { value: new THREE.Vector2(4500, 26000) }, echo: null };
const GRATE_R = 47, pipeGrate = q => q.len > 1100;      // une grille au plafond, au milieu des plus longs
/* Clarté au point (x, z) : 1 dehors, presque 0 au fond du tuyau. */
function pipeShade(tr, x, z) {
  for (const q of tr.pipes) {
    if (!q.box) { q.box = [1e9, -1e9, 1e9, -1e9]; for (let k = 0; k <= q.n; k++) { const i = (q.i0 + k) % tr.N; q.box[0] = Math.min(q.box[0], tr.sx[i] - 200); q.box[1] = Math.max(q.box[1], tr.sx[i] + 200); q.box[2] = Math.min(q.box[2], tr.sz[i] - 200); q.box[3] = Math.max(q.box[3], tr.sz[i] + 200); } }
    if (x < q.box[0] || x > q.box[1] || z < q.box[2] || z > q.box[3]) continue; let b = 1e18, bk = 0; for (let k = 0; k <= q.n; k += 3) { const i = (q.i0 + k) % tr.N, d = (tr.sx[i] - x) ** 2 + (tr.sz[i] - z) ** 2; if (d < b) { b = d; bk = k; } } if (b > 210 * 210) continue;
    const s = bk / q.n * q.len; let l = Math.max(Math.exp(-s / PIPES.fall), Math.exp(-(q.len - s) / PIPES.fall)); if (pipeGrate(q)) l = Math.max(l, .75 * Math.exp(-(((s - q.len / 2) / 75) ** 2))); return Math.min(1, .05 + .95 * l);
  } return 1;
}
/* L'ombre d'un arbre haut de h tomberait-elle dans un tuyau ? Le béton l'arrête. */
function pipeCovers(tr, x, z, h) {
  if (!tr.pipes.length) return false; const sl = Math.hypot(SUNX, SUNZ), len = h * Math.min(1.5, sl / SUNY); for (let j = 0; j <= 6; j++) if (pipeShade(tr, x - SUNX / sl * len * j / 6, z - SUNZ / sl * len * j / 6) < 1) return true; return false;
}
/* Paroi intérieure. aS = avancée depuis l'entrée ; vA = angle (0 en bas). */
function pipeMat(tr, q) {
  const N = tr.N, A = (i, d) => ({ value: new THREE.Vector4(tr.tx[i] * d, tr.sx[i], tr.sz[i], tr.tz[i] * d) }), a = q.i0, b = (q.i0 + q.n) % N, straight = Math.hypot(tr.sx[a] - tr.sx[b], tr.sz[a] - tr.sz[b]) / q.len > .985 ? 1 : 0, R = PIPE.R.toFixed(1);
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: matTex('beton.jpg', '#8f8b82') }, uSky: PIPES.sky, uCar: PIPES.car, uDir: PIPES.dir, uA: A(a, -1), uB: A(b, 1), uLen: { value: new THREE.Vector3(q.len, straight, pipeGrate(q) ? 1 : 0) }, uTime: WIND, uFogC: SKYU.uFogC, uFog: PIPES.fog },
    vertexShader: 'attribute float aS, aA; varying vec3 vW, vN; varying float vS, vA; varying vec2 vUv;\nvoid main() { vW = position; vN = normal; vS = aS; vA = aA; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: MBVIEW + SOIL_V + `uniform sampler2D map; uniform vec3 uSky, uDir[4], uLen; uniform vec4 uCar[4], uA, uB; uniform vec3 uFogC; uniform vec2 uFog; uniform float uTime; varying vec3 vW, vN; varying float vS, vA; varying vec2 vUv;
// la bouche m vue dans la direction r depuis le point p : 1 si le regard sort par là
float mouth(vec4 m, vec3 p, vec3 r, float soft) { vec2 ax = vec2(m.x, m.w), o = m.yz - p.xz; float k = dot(r.xz, ax); if (k < 0.02) return 0.0; float t = dot(o, ax) / k; if (t < 0.0) return 0.0; vec3 h = p + r * t; vec2 l = h.xz - m.yz; float lat = -l.x * ax.y + l.y * ax.x, d = length(vec2(lat, h.y - ${R})); return 1.0 - smoothstep(${R} * (0.98 - soft), ${R} * (1.0 + soft), d); }
float barsAt(vec2 p) { float d = length(p); return (1.0 - smoothstep(${GRATE_R - 3}.0, ${GRATE_R}.0, d)) * smoothstep(2.0, 3.6, abs(mod(p.x + 6.5, 13.0) - 6.5)); }
void main() {
  vec3 n = normalize(vN), v = normalize(vW - cameraPosition); float lat = vA * ${R}, up = cos(vA), low = 1.0 - smoothstep(0.0, 1.5, abs(vA));
  vec3 al = pow(texture2D(map, vUv).rgb, vec3(2.2)) * 0.95; float big = soilN(vec2(vS * 1.7, lat * 2.3)), fine = soilN(vec2(vS * 9.0 + 40.0, lat * 11.0));
  // joints entre les tronçons, coulures sombres, dépôt verdâtre au-dessus de l'eau
  float j = abs(mod(vS, 168.0) - 84.0), joint = smoothstep(80.0, 83.0, j); al *= 1.0 - 0.72 * joint; al *= 1.0 + 0.16 * smoothstep(74.0, 79.0, j) * (1.0 - joint);
  al *= 0.78 + 0.22 * big; float drip = smoothstep(0.1, 0.9, soilN(vec2(vS * 22.0, 3.0))) * smoothstep(-0.9, 0.5, -up) ; al *= 1.0 - 0.45 * drip;
  float moss = smoothstep(0.24, 0.34, abs(vA) + 0.05 * fine) * (1.0 - smoothstep(0.42, 0.75, abs(vA) + 0.09 * big)); al = mix(al, al * vec3(0.42, 0.55, 0.3), 0.7 * moss);
  float wet = 1.0 - smoothstep(0.055, 0.12, abs(vA + 0.022 * big) + 0.016 * fine + 0.012 * soilN(vec2(vS * 31.0, lat * 4.0))), damp = 1.0 - smoothstep(0.2, 0.85, abs(vA) + 0.08 * big); al *= mix(1.0, 0.55, damp) * mix(1.0, 0.62, wet);
  // lumière du jour qui entre par les bouts ; le plafond en reçoit moins que le bas
  float ea = exp(-max(vS, 0.0) / ${PIPES.fall}.0), eb = exp(-max(uLen.x - vS, 0.0) / ${PIPES.fall}.0); vec3 li = uSky * ((ea + eb) * (0.5 + 0.3 * up) + 0.0035);
  vec2 g = vec2(vS - uLen.x * 0.5, vW.y > ${R} ? sin(vA) * ${R} : sin(vA) * ${R}); float hole = 0.0;
  if (uLen.z > 0.5) { if (vW.y > ${R} * 1.2) hole = barsAt(g); else { float s = barsAt(g * 0.86); li += uSky * (2.1 * s * max(up, 0.0) + 0.22 * exp(-dot(g, g) / 26000.0)); } }
  // phares : un cône chaud devant chaque voiture, et l'ombre de la caisse
  for (int i = 0; i < 4; i++) { if (uCar[i].w < 0.01) continue; vec3 d = vW - uCar[i].xyz; float l = length(d); if (l > 1500.0) continue; d /= max(l, 1.0); float c = dot(d, uDir[i]);
    li += vec3(1.0, 0.86, 0.62) * uCar[i].w * (smoothstep(0.74, 0.985, c) * 7.5 / (1.0 + l * l / 30000.0) * (0.35 + 0.65 * max(0.0, dot(n, -d))) + 0.16 * exp(-l / 90.0));
    vec2 q = vec2(dot(vW.xz - uCar[i].xz, uDir[i].xz), dot(vW.xz - uCar[i].xz, vec2(-uDir[i].z, uDir[i].x))) / vec2(60.0, 44.0); if (vW.y < uCar[i].y + 40.0) li *= 1.0 - 0.72 * (1.0 - smoothstep(0.45, 1.15, length(q))); }
  vec3 c = al * li;
  // l'eau du fond et le béton mouillé renvoient la lumière de la sortie
  float rip = 0.035 * sin(vS * 0.11 - uTime * 5.0 + 2.0 * sin(lat * 0.21)) + 0.03 * sin(vS * 0.27 + lat * 0.4 - uTime * 7.0); vec3 nw = normalize(n + vec3(rip, 0.0, rip * 0.7) * wet + vec3(0.03 * fine, 0.0, 0.03 * big) * (1.0 - wet)), r = reflect(v, nw);
  float f = 0.05 + 0.95 * pow(clamp(1.0 + dot(v, nw), 0.0, 1.0), 4.0), rough = mix(0.5, 0.06, wet), see = mix(0.16, 1.0, uLen.y);
  float m = mouth(uA, vW, r, rough) * mix(ea, 1.0, see) + mouth(uB, vW, r, rough) * mix(eb, 1.0, see); c += uSky * 1.7 * m * f * max(wet, 0.5 * damp + 0.05);
  c = mix(c, uSky * 2.4, hole); c = mbView(c);
  // brume : seulement sur le trajet du regard à l'air libre, jusqu'à la bouche la plus proche ; rien quand on regarde de l'intérieur
  float ta = dot(cameraPosition.xz - uA.yz, uA.xw), tb = dot(cameraPosition.xz - uB.yz, uB.xw), out0 = cameraPosition.y > 460.0 ? distance(vW, cameraPosition) : ta < 0.0 && tb < 0.0 ? 0.0 : min(distance(cameraPosition.xz, uA.yz), distance(cameraPosition.xz, uB.yz));
  gl_FragColor = vec4(mix(c, uFogC, smoothstep(uFog.x, uFog.y, out0)), 1.0);
}` });
}
/* Un tronçon de paroi : angles de a0 à a1 (0 = en bas), m facettes. */
function pipeSkin(tr, q, a0, a1, m) {
  const g = ribbon(tr, q.i0, q.n, () => Array.from({ length: m + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / m; return [Math.sin(a) * PIPE.R, PIPE.R * (1 - Math.cos(a)) + 1.3, a / TAU * 4]; }), 306), S = [], A = []; for (let k = 0; k <= q.n; k++) for (let j = 0; j <= m; j++) { S.push(k / q.n * q.len); A.push(a0 + (a1 - a0) * j / m); }
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 1)); return g;
}
const pipeCon = o => real('beton.jpg', '#a9a49a', Object.assign({ side: THREE.DoubleSide, shadowSide: THREE.BackSide }, o));
/* Le mur percé, à chaque bout ; il s'abaisse sur les côtés comme le talus. */
function pipeWall(tr, i, d, bank) {
  const R = PIPE.R, H = 2 * R + 58, W = R + 62, s = new THREE.Shape(); s.moveTo(-bank, -6); s.lineTo(bank, -6); s.lineTo(bank, 26); s.lineTo(W, 238); s.lineTo(W, H - 26); s.lineTo(W - 26, H); s.lineTo(-W + 26, H); s.lineTo(-W, H - 26); s.lineTo(-W, 238); s.lineTo(-bank, 26); s.lineTo(-bank, -6);
  const h = new THREE.Path(); h.absarc(0, R + 1.3, R, 0, TAU, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 34, bevelEnabled: false, curveSegments: 40 }), U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) / 306, U.getY(k) / 306);
  const G = new THREE.Group(), w = own(new THREE.Mesh(g, matCache.pipeW || (matCache.pipeW = pipeCon({ color: 0xd8d4ca }))), true); G.add(w);
  // bande de danger usée autour du trou, et un couronnement
  const rg = new THREE.RingGeometry(R + 1, R + 27, 72, 1), V = rg.attributes.uv, P = rg.attributes.position; for (let k = 0; k < V.count; k++) { const x = P.getX(k), y = P.getY(k); V.setXY(k, Math.round(k % 73) / 72 * 9, Math.hypot(x, y) > R + 14 ? 1 : 0); } const ring = own(new THREE.Mesh(rg, LAND.haz || (LAND.haz = hazardMat())), false); ring.position.set(0, R + 1.3, 34.6); G.add(ring);
  const cap = own(new THREE.Mesh(new THREE.BoxGeometry(2 * W - 30, 13, 52), matCache.pipeW), true); cap.position.set(0, H + 5, 17); G.add(cap);
  G.position.set(tr.sx[i], tr.sy[i], tr.sz[i]); G.rotation.y = Math.atan2(tr.tx[i] * d, tr.tz[i] * d); return G;      // +z du mur = vers l'extérieur
}
function buildPipes(tr) {
  PIPES.top = [];      // sous un tuyau, la route s'enfonce : elle ne doit pas dépasser du béton
  worldGroup.traverse(o => { const A = o.geometry && o.geometry.attributes, u = A && A.aRut, p = A && A.position; if (!u || !tr.pipes.length) return; let hit = false; for (let k = 0; k < p.count; k++) if (tr.pipe[(Math.round(u.getY(k) * tr.N) % tr.N + tr.N) % tr.N] >= 1) { p.setY(k, p.getY(k) - 9); hit = true; } if (hit) p.needsUpdate = true; });
  const city = tr.def.key === 'parking', step = tr.L / tr.N;
  for (const q of tr.pipes) {
    const R = PIPE.R, Ro = R + 23, mat = pipeMat(tr, q), add = (g, m, cast) => { const o = own(new THREE.Mesh(g, m), cast); o.frustumCulled = false; worldGroup.add(o); return o; }, half = Math.PI * .56, B = 175, con = matCache.pipeS || (matCache.pipeS = pipeCon({ color: 0xbdb8ac })), N = tr.N;
    add(pipeSkin(tr, q, -half, half, 22), mat, false); PIPES.top.push(add(pipeSkin(tr, q, half, TAU - half, 16), mat, false));
    // dehors : la coque avec ses colliers, puis la terre remontée contre ses flancs
    PIPES.top.push(add(ribbon(tr, q.i0, q.n, i => { const k = (i - q.i0 + N) % N, r = Ro + (k % 21 < 3 ? 9 : 0); return Array.from({ length: 19 }, (_, j) => { const b = (j / 18 * 2 - 1) * 1.95; return [Math.sin(b) * r, R + Math.cos(b) * r, b * r / 306]; }); }, 306), con, true));
    for (const s of [-1, 1]) {
      const g = ribbon(tr, q.i0, q.n, i => { const w = Math.sin(i * .37) * 5 + Math.sin(i * .9 + 1) * 4, C = [[Ro - 26, 262 + w, 0], [Ro + 26, 232 + w, .3], [Ro + 92 + w, 118 + w, .6], [Ro + B + w, -3, 1]]; return s > 0 ? C : C.reverse().map(c => [-c[0], c[1], c[2]]); }, 210), P = g.attributes.position, U = g.attributes.uv;
      if (city) for (let k = 0; k < P.count; k++) U.setXY(k, U.getX(k) * .9, U.getY(k) * 210 / 306); else for (let k = 0; k < P.count; k++) U.setXY(k, (P.getX(k) - WW / 2) / GROUND_SIZE + .5 + P.getY(k) * .3 / GROUND_SIZE, .5 - (P.getZ(k) - WH / 2) / GROUND_SIZE); add(g, city ? matCache.pipeW || (matCache.pipeW = pipeCon({ color: 0xd8d4ca })) : landMat(), true).renderOrder = -4.5;
    }
    const e0 = q.i0, e1 = (q.i0 + q.n) % N; worldGroup.add(pipeWall(tr, e0, -1, Ro + B + 8), pipeWall(tr, e1, 1, Ro + B + 8));
    // évasement : le sol se relève peu à peu en gouttière, entre deux murets
    for (const [i0, n] of [[(e0 - q.lip + N) % N, q.lip], [e1, q.lip]]) add(ribbon(tr, i0, n, i => {
      const e = tr.pipe[i], h = tr.half[i], k = Math.min(1, e * 5), C = [[-h - 24, -3, -(h + 60) / 306], [-h - 22, e * pipeDip(h) * .97 + 13 * k, -(h + 22) / 306], [-h - 3, e * pipeDip(h) * .97 + 15 * k, -(h + 4) / 306]]; for (let j = 0; j <= 18; j++) { const w = h * (j / 9 - 1); C.push([w, e * pipeDip(w) + 1.3 - (1 - k) * .4, w / 306]); } C.push([h + 3, e * pipeDip(h) * .97 + 15 * k, (h + 4) / 306], [h + 22, e * pipeDip(h) * .97 + 13 * k, (h + 22) / 306], [h + 24, -3, (h + 60) / 306]); return C; }, 306), matCache.pipeA || (matCache.pipeA = pipeCon({ color: 0xc9c4b8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), false).renderOrder = -1;
    if (pipeGrate(q)) {                            // la grille : un puits au plafond et un rai de lumière poussiéreux
      const i = (q.i0 + (q.n >> 1)) % N, y = tr.sy[i] + 2 * R, a = Math.atan2(tr.tz[i], tr.tx[i]), top = grp(cylMesh(GRATE_R + 12, GRATE_R + 14, 34, 28, lam(0x9a958a), 0, 14, 0), cylMesh(GRATE_R, GRATE_R, 2, 28, lam(0x2a2c30), 0, 31.6, 0)); for (let k = -3; k <= 3; k++) top.add(boxMesh(4, 4, 2 * Math.sqrt(GRATE_R * GRATE_R - k * k * 169), lam(0x54504a), k * 13, 34, 0)); const G = merged(top); G.userData.own = true; G.position.set(tr.sx[i], y, tr.sz[i]); G.rotation.y = -a; worldGroup.add(G); PIPES.top.push(G);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(GRATE_R - 3, GRATE_R + 9, 2 * R - 6, 28, 1, true), new THREE.ShaderMaterial({ uniforms: { uSky: PIPES.sky }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN, vP; varying float vY;\nvoid main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; vY = uv.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'uniform vec3 uSky; varying vec3 vN, vP; varying float vY;\nvoid main() { float e = abs(dot(normalize(vN.xz), normalize(cameraPosition.xz - vP.xz))); gl_FragColor = vec4(uSky * (0.05 + 0.11 * vY) * e * e, 1.0); }' })); cone.position.set(tr.sx[i], tr.sy[i] + R, tr.sz[i]); cone.userData.own = true; cone.renderOrder = 5; worldGroup.add(cone); PIPES.top.push(cone);
    }
  }
}
/* Les feux des voitures : deux phares et deux points rouges, allumés dans le noir (tuyau, brouillard, orage). */
function syncLamps() {
  const M = PIPES.lamps || (PIPES.lamps = (() => { const m = makeFxMesh(FX_GLOW_FS, THREE.AdditiveBlending, false); scene.add(m); return m; })()), F = M.userData.fx; let n = 0;
  for (const c of cars) {
    const v = c.vis; if (!v || !v.root.visible || c.dead > 0) continue; const k = Math.max(clamp((.8 - (c.shade === undefined ? 1 : c.shade)) * 2.4, 0, 1), WX.lamp || 0); if (k < .03) continue;
    for (const [x, y, z, r, g, b, s, a] of [[45, 16, -15, 1, .93, .76, 15, .95], [45, 16, 15, 1, .93, .76, 15, .95], [-46, 19, -17, 1, .1, .05, 7.5, .9], [-46, 19, 17, 1, .1, .05, 7.5, .9]]) { _p.set(x, y, z).applyQuaternion(v.root.quaternion).add(v.root.position); F.pos.setXYZW(n, _p.x, _p.y, _p.z, s); F.col.setXYZW(n, r, g, b, a * k); F.rot.setX(n, 0); n++; }
  }
  M.geometry.instanceCount = n; M.visible = n > 0; F.pos.needsUpdate = F.col.needsUpdate = F.rot.needsUpdate = true;
}
/* À chaque image : où sont les voitures qui roulent dans un tuyau, et combien de jour elles reçoivent. */
function syncPipes(tr, dt) {
  let n = 0; for (const c of cars) {
    const v = c.vis; c.shade = tr.pipes.length && c.y < 380 ? pipeShade(tr, c.x, c.z) : 1; if (v && v.modelMat) { const s = .15 + .85 * c.shade; v.modelMat.userData.u.uShade.value = v.wheelMat.userData.u.uShade.value = s; }
    if (n < 4 && tr.pipes.length) { const lit = c.dead > 0 ? 0 : clamp((.8 - c.shade) * 2.4, 0, 1), V = PIPES.car.value[n]; V.set(c.x + Math.cos(c.a) * 30, c.y + 19, c.z + Math.sin(c.a) * 30, lit); PIPES.dir.value[n].set(Math.cos(c.a), -.07, Math.sin(c.a)).normalize(); n++; }
  }
  for (; n < 4; n++) PIPES.car.value[n].w = 0; syncLamps(); PIPES.fog.value.set(scene.fog.near, scene.fog.far); let k = 0; if (gstate === 'race') for (const c of cars) if (c.human && !(NET.on && c !== cars[NET.me]) && c.dead <= 0) k = Math.max(k, 1 - c.shade); pipeEcho(clamp(k * 1.25 - .15, 0, 1));
}
/* Dans le tuyau, tous les sons résonnent : deux échos courts qui se renvoient le bruit. */
function pipeEcho(k) {
  if (!actx || (!PIPES.echo && k < .02)) return; if (!PIPES.echo) { const E = PIPES.echo = { g: actx.createGain(), on: false, ins: [], t: 0 }; E.g.gain.value = 0; E.g.connect(worldLP); for (const s of [.061, .097]) { const d = actx.createDelay(.3), f = actx.createBiquadFilter(), b = actx.createGain(); d.delayTime.value = s; f.type = 'lowpass'; f.frequency.value = 1700; f.Q.value = 1.1; b.gain.value = .56; d.connect(f); f.connect(b); b.connect(d); f.connect(E.g); E.ins.push(d); } }
  const E = PIPES.echo, t = actx.currentTime; if (k > .02) { E.t = t; if (!E.on) { E.on = true; for (const d of E.ins) masterGain.connect(d); } } else if (E.on && t - E.t > 1.5) { E.on = false; for (const d of E.ins) masterGain.disconnect(d); } if (E.on) E.g.gain.setTargetAtTime(.5 * k, t, .08);
}
/* Vue de dessus : le tuyau s'ouvre en deux pour qu'on voie les voitures. */
function openPipes(on) { for (const o of PIPES.top) o.visible = !on; }
/* La caméra ne traverse jamais la paroi : elle reste dans le tuyau, à distance du béton. */
function pipeCam(tr, p, near) {
  if (!tr.pipes.length) return; const N = tr.N; let b = 1e18, bi = near; for (let k = -70; k <= 10; k += 2) { const i = ((near + k) % N + N) % N, d = (tr.sx[i] - p.x) ** 2 + (tr.sz[i] - p.z) ** 2; if (d < b) { b = d; bi = i; } }
  const e = tr.pipe[bi]; if (e <= 0) return; const lat = -(p.x - tr.sx[bi]) * tr.tz[bi] + (p.z - tr.sz[bi]) * tr.tx[bi], h = p.y - tr.sy[bi] - PIPE.R, r = Math.hypot(lat, h), max = PIPE.R - 34 + (1 - e) * 500; if (r <= max) return;
  const k = max / r; p.x += tr.tz[bi] * lat * (1 - k); p.z -= tr.tx[bi] * lat * (1 - k); p.y = tr.sy[bi] + PIPE.R + h * k;
}
