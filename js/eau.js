'use strict';
/* L'eau sur la piste : flaques qui reflètent le vrai ciel et les voitures, ronds dans l'eau, gerbes soulevées par les roues, eau projetée sur ceux qui suivent, et gouttes sur l'objectif. Les plaques de glace viennent de la même matière. */
const EAU = { car: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e5, 0, 0)) }, col: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, sun: { value: new THREE.Vector4(0, 1, 0, 0) }, rain: { value: 0 }, t: { value: 0 }, sheets: [] };
/* kind : 'water' ou 'ice'. */
function poolMat(ice) {
  const key = ice ? 'glaceM' : 'eauM'; return matCache[key] || (matCache[key] = new THREE.ShaderMaterial({ uniforms: Object.assign({ uCar: EAU.car, uCol: EAU.col, uSun: EAU.sun, uRain: EAU.rain, uT: EAU.t }, SKYU), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, defines: ice ? { ICE: 1 } : {},
    vertexShader: 'attribute vec2 aP; varying vec2 vP; varying vec3 vW;\nvoid main() { vP = aP; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: MBVIEW + MBNOISE + SKYFN + `uniform vec4 uCar[4], uSun; uniform vec3 uCol[4]; uniform float uRain, uT; varying vec2 vP; varying vec3 vW;
// un rond dans l'eau par case : né au hasard, il s'élargit et s'efface
vec2 drops(vec2 p, float s, float speed) { vec2 q = p / s, id = floor(q); float h = mbRnd(id), t = uT * speed + h * 7.0, f = fract(t); vec2 c = 0.3 + 0.4 * vec2(mbRnd(id + floor(t) * 1.7 + 5.0), mbRnd(id + floor(t) * 2.3 + 9.0)), d = fract(q) - c; float l = length(d), r = f * 0.32; return d / max(l, 0.01) * sin((l - r) * 60.0) * exp(-abs(l - r) * 26.0) * (1.0 - f); }
void main() {
  float n = mbNoise(vW.xz * 0.021) * 0.55 + mbNoise(vW.xz * 0.075) * 0.3 + mbNoise(vW.xz * 0.3) * 0.15, d = length(vP) + (n - 0.5) * 0.62, dist = distance(vW, cameraPosition); vec3 v = normalize(vW - cameraPosition);
#ifdef ICE
  float body = 1.0 - smoothstep(0.86, 1.02, d), damp = 0.0; if (body < 0.01) discard;
  float cr = 1.0 - smoothstep(0.0, 0.03, abs(mbNoise(vW.xz * 0.035 + 40.0) - 0.5)), cr2 = 1.0 - smoothstep(0.0, 0.035, abs(mbNoise(vW.xz * 0.09 + 11.0) - 0.5)), fr = smoothstep(0.35, 0.8, mbNoise(vW.xz * 0.12 + 70.0));
  vec3 nn = normalize(vec3((mbNoise(vW.xz * 0.06) - 0.5) * 0.06, 1.0, (mbNoise(vW.zx * 0.06 + 9.0) - 0.5) * 0.06));
#else
  float body = 1.0 - smoothstep(0.84, 0.9, d), damp = 1.0 - smoothstep(0.86, 1.22, d); if (damp < 0.01) discard;
  vec2 g = 0.018 * vec2(sin(vW.x * 0.12 + uT * 2.1) + sin(vW.z * 0.31 - uT * 2.9), sin(vW.z * 0.14 + uT * 1.7) + sin((vW.x + vW.z) * 0.23 + uT * 3.3)); float near = 1.0 - smoothstep(500.0, 1100.0, dist);
  if (uRain > 0.0 && near > 0.0) g += (drops(vW.xz, 26.0, 1.5) + drops(vW.xz + 13.0, 17.0, 1.9) * 0.8) * uRain * near * 0.5;
  for (int i = 0; i < 4; i++) { vec2 q = vW.xz - uCar[i].xz; float l = length(q); if (l < 320.0) g += q / max(l, 1.0) * sin(l * 0.13 - uT * 24.0) * exp(-l / 95.0) * uCar[i].w * 0.55; }
  vec3 nn = normalize(vec3(-g.x, 1.0, -g.y));
#endif
  vec3 r = reflect(v, nn); r.y = abs(r.y) + 0.004; vec3 sky = pow(mbSky(r), vec3(2.2)); float az = atan(r.z, r.x), top = 0.1 + 0.17 * mbNoise(vec2(az * 5.0 + 20.0, 3.0)) + 0.07 * mbNoise(vec2(az * 23.0 + 90.0, 7.0));      // la cime des arbres, au bord du ciel
  sky = mix(sky, sky * vec3(0.2, 0.23, 0.17), (0.62 - 0.45 * uGris) * smoothstep(0.03, -0.03, r.y - top));
  // reflet des voitures : une forme arrondie de leur couleur, plus sombre en bas
  for (int i = 0; i < 4; i++) { vec3 o = (uCar[i].xyz + vec3(0.0, 24.0, 0.0) - vW) * vec3(1.0, 1.35, 1.0), e = normalize(r * vec3(1.0, 1.35, 1.0)); float b = dot(o, e); if (b > 0.0) { float q = sqrt(max(dot(o, o) - b * b, 0.0)); sky = mix(sky, uCol[i], 0.86 * (1.0 - smoothstep(26.0, 48.0, q))); } }
  float up = clamp(-dot(v, nn), 0.0, 1.0), glint = pow(max(dot(r, uSun.xyz), 0.0), 900.0) * uSun.w;
#ifdef ICE
  float f = 0.1 + 0.9 * pow(1.0 - up, 2.4); vec3 amb = pow(uFogC, vec3(2.2)); float bub = smoothstep(0.62, 0.8, mbNoise(vW.xz * 0.55 + 31.0)) * smoothstep(0.45, 0.7, mbNoise(vW.xz * 0.05 + 3.0)), edge = smoothstep(0.62, 0.95, d); vec3 deep = amb * mix(vec3(0.2, 0.33, 0.42), vec3(0.88, 0.95, 1.0), clamp(0.22 * fr + 0.75 * cr + 0.38 * cr2 + 0.35 * bub + 0.55 * edge, 0.0, 1.0)); float al = body * mix(0.78, 0.96, max(f, edge)); gl_FragColor = vec4(mbView(mix(deep, sky, f * (1.0 - 0.6 * max(fr, edge))) + glint * 0.8), al);
#else
  float f = 0.07 + 0.93 * pow(1.0 - up, 2.3), rim = smoothstep(0.74, 0.84, d) * body; vec3 deep = vec3(0.035, 0.03, 0.022) * (0.5 + dot(sky, vec3(0.4))); f *= 1.0 - 0.5 * rim; vec3 c = mix(deep, sky * (1.0 + 0.5 * uGris), f) + glint; float al = mix(0.62, 1.0, f), wet = 0.46 * damp;
  float a = mix(wet, al, body); gl_FragColor = vec4(mbView(mix(vec3(0.012, 0.009, 0.006), c, body)), a);
#endif
}` }));
}
function makePuddle(h, tr) {
  const n = 14, P = [], A = [], I = [], ca = Math.cos(h.a), sa = Math.sin(h.a), ext = 1.62, rx = h.r * 1.2, rz = h.r * .94; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = (i / n * 2 - 1) * ext, w = (j / n * 2 - 1) * ext, x = h.x + ca * u * rx - sa * w * rz, z = h.z + sa * u * rx + ca * w * rz; P.push(x, (tr.relief ? groundY(tr, x, z, h.i) : 0) + 1.5, z); A.push(u, w); if (i < n && j < n) { const e = j * (n + 1) + i; I.push(e, e + n + 1, e + 1, e + 1, e + n + 1, e + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); const m = own(new THREE.Mesh(g, poolMat(h.kind === 'ice')), false, false); m.renderOrder = 2; return m;
}

/* ---------- gerbes ----------
   Deux nappes d'eau partent des roues avant et s'ouvrent vers l'arrière comme des ailes ; leur force suit la vitesse. */
function sheetMesh() {
  if (!geoCache.sheet) { const P = [], I = []; for (const s of [-1, 1]) { const b = P.length / 3; for (let j = 0; j <= 7; j++) for (let i = 0; i <= 12; i++) { P.push(i / 12, j / 7, s); if (i < 12 && j < 7) { const e = b + j * 13 + i; I.push(e, e + 1, e + 14, e, e + 14, e + 13); } } } const g = geoCache.sheet = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); }
  const m = new THREE.Mesh(geoCache.sheet, new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: { value: 0 }, uSky: PIPES.sky }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'uniform float uK, uT; varying vec2 vQ;\nvoid main() { float u = position.x, v = position.y, s = position.z, grow = smoothstep(0.0, 0.4, u); vQ = vec2(u, v); float w = sin(u * 13.0 + uT * 21.0 + s) * 3.0 * v; vec3 p = vec3(38.0 - u * (52.0 + 150.0 * uK), 3.0 + (18.0 + 66.0 * uK) * grow * (1.0 - 0.45 * u) * sin(v * 2.05) + w, s * (22.0 + (12.0 + 92.0 * uK) * v * (0.3 + 0.7 * u) + w)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: MBVIEW + MBNOISE + 'uniform float uK, uT; uniform vec3 uSky; varying vec2 vQ;\nvoid main() { float u = vQ.x, v = vQ.y, a = mbNoise(vec2(u * 24.0 + v * 5.0 - uT * 26.0, v * 5.0 - uT * 15.0)), b = mbNoise(vec2(u * 61.0 + v * 11.0 - uT * 40.0, v * 15.0 - uT * 30.0)), n = a * 0.6 + b * 0.4; float al = smoothstep(0.34, 0.7, n + 0.3 * (1.0 - v) - 0.42 * u * u - 0.2 * v * v) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.7, 1.0, u)) * (1.0 - smoothstep(0.75, 1.0, v)) * min(1.0, uK * 3.0); if (al < 0.01) discard; gl_FragColor = vec4(mbView(uSky * mix(vec3(0.34, 0.4, 0.44), vec3(0.95), smoothstep(0.35, 0.85, n))), al * 0.8); }' }));
  m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m); return m;
}
/* Force de l'eau sous la voiture : 0 au sec. */
function waterUnder(c, sp) {
  if (c.air || c.loop || c.dead > 0 || sp < 80) return 0; for (const h of WX.haz) { if (h.kind !== 'water') continue; const dx = c.x - h.x, dz = c.z - h.z; if (dx * dx + dz * dz < h.r * h.r * 1.1 && Math.abs(c.gy - h.y) < 30) return clamp(.12 + (sp - 80) / 620, 0, 1); }
  if (track.tide) { const d = waterDepth(c.x, c.z, lifeT); if (d > 0) return clamp((sp - 80) / 700, 0, 1) * Math.min(1, .3 + d * 2); } return 0;
}
/* L'eau soulevée par c retombe sur ceux qui roulent juste derrière. k : force ; far : portée. */
function soakBehind(c, k, far, dt, tell) {
  const s = Math.hypot(c.vx, c.vz) || 1, ux = c.vx / s, uz = c.vz / s; for (const o of cars) { if (o === c || o.dead > 0) continue; const dx = o.x - c.x, dz = o.z - c.z, u = dx * ux + dz * uz; if (u > -45 || u < -far || Math.abs(-dx * uz + dz * ux) > 74 || Math.abs(o.y - c.y) > 70) continue;
    o.drops = Math.min(1.7, Math.max(o.drops || 0, .3) + dt * k * 9 * (1 + u / far * .5)); o.mud = Math.max(0, o.mud - dt * .6 * k); if (tell && k > .3 && o.human && gstate === 'race' && !(simTime - (o.soakT === undefined ? -99 : o.soakT) < 6)) { o.soakT = simTime; say(o, 'soak'); wxShout('gerbe', .5, 1.15); } }
}
function syncEau(tr, dt) {
  EAU.t.value = lifeT % 600; EAU.rain.value = WX.w.rain ? .35 + .65 * WX.w.rain : 0; EAU.sun.value.set(SUNX, SUNY, SUNZ, 9 * Math.max(0, WX.w.sun - .3)); let n = 0;
  cars.forEach((c, q) => {
    const sp = Math.hypot(c.vx, c.vz), k = gstate === 'menu' ? 0 : waterUnder(c, sp), was = c.sheetK || 0; c.sheetK = k > was ? k : Math.max(0, was - dt * 4.5); if (n < 4) { EAU.car.value[n].set(c.x, c.y, c.z, c.air ? 0 : clamp(sp / 420, 0, 1)); if (c.color && c.vis && c.vis.root.visible) { _c.set(c.color.hex !== undefined ? c.color.hex : c.color.css); EAU.col.value[n].set(Math.pow(_c.r, 2.2) * .4, Math.pow(_c.g, 2.2) * .4, Math.pow(_c.b, 2.2) * .4); } n++; }
    const fx = Math.cos(c.a), fz = Math.sin(c.a); let M = EAU.sheets[q]; if (c.sheetK > .02) { if (!M) M = EAU.sheets[q] = sheetMesh(); M.visible = true; M.material.uniforms.uK.value = c.sheetK; M.material.uniforms.uT.value = lifeT % 60; M.position.set(c.x, c.gy, c.z); const w = sp > 60 ? Math.atan2(c.vz, c.vx) : c.a; M.rotation.y = -w; } else if (M) M.visible = false;
    if (k > 0) {
      if (was < .05) { const v = .35 + .55 * k; if (c.human) { if (!wxShout('gerbe', v, 1.05 - .15 * k)) sfx.splash(); } else if (inSight(c.x, c.z)) wxShout('gerbe', v * .3, 1.1); }
      const m = dt * (26 + 60 * k); for (let i = 0; i < Math.floor(m + Math.random()); i++) { const s = Math.random() < .5 ? -1 : 1, u = 30 - Math.random() * 70, o = 26 + Math.random() * 14; clod(c.x + fx * u - fz * o * s, c.gy + 6, c.z + fz * u + fx * o * s, c.vx * .45 - fz * s * (60 + 230 * k * Math.random()), 90 + 330 * k * Math.random(), c.vz * .45 + fx * s * (60 + 230 * k * Math.random()), 1 + Math.random() * 2.6, .6, Math.random() < .5 ? 0xe4eef4 : 0xb9cdd9, 820); }
      if (Math.random() < dt * 22 * k) puff(c.x - fx * 30, c.gy + 18, c.z - fz * 30, 0xe3ebf0, 1, 60, 16 + 14 * k, .7, 70, 40, .22); soakBehind(c, k, 420, dt, true);
    }
    if (gstate !== 'menu') wxWheels(c, sp, dt, fx, fz);
  });
  for (; n < 4; n++) EAU.car.value[n].set(0, -1e5, 0, 0); for (let q = cars.length; q < EAU.sheets.length; q++) if (EAU.sheets[q]) EAU.sheets[q].visible = false;
}
/* Route mouillée : un panache de fines gouttes monte derrière chaque voiture ; le suivre de près trouble la vue. */
function wetWheels(c, sp, dt, fx, fz, k) {
  const w = WX.w.wet, p = dt * 30 * k * w; if (Math.random() < p) { const s = Math.random() < .5 ? -1 : 1; puff(c.x - fx * 42 - fz * 24 * s, c.gy + 8, c.z - fz * 42 + fx * 24 * s, 0xdde5ea, 1, 34, 8 + 9 * k, .5 + .3 * k, 110 * k, 60, .13 + .13 * k * w); }
  if (Math.random() < p * .8) { const s = Math.random() < .5 ? -1 : 1; clod(c.x - fx * 36 - fz * 25 * s, c.gy + 6, c.z - fz * 36 + fx * 25 * s, c.vx * .45 + rnd(50), 110 + 190 * k * Math.random(), c.vz * .45 + rnd(50), .8 + Math.random() * 1.4, .45, 0xcfdde6, 760); }
  if (sp > 330) soakBehind(c, .16 * w * k, 300, dt, false);
}

/* ---------- gouttes sur l'objectif ---------- */
/* Quantité d'eau sur la vue V (0 à 1) : la pluie en laisse toujours un peu, une gerbe beaucoup ; à l'abri d'un tuyau, elle sèche. */
function lensWet(V) {
  const c = V.p >= 0 && gstate !== 'menu' ? viewCar(V) : null, w = WX.w, base = gstate === 'menu' ? 0 : w.rain ? (w.storm ? .26 : .1) * (c && c.shade < .5 ? .35 : 1) : 0, goal = Math.max(base, c ? clamp((c.drops || 0) * .66, 0, 1) : 0), dt = clamp(simTime - (V.wetT || 0), 0, .1); V.wetT = simTime; const k = V.wetK || 0; V.wetK = goal > k ? Math.min(goal, k + dt * 9) : Math.max(goal, k - dt * .55); return V.wetK;
}
const LENS_FS = `
// gouttes : xy = décalage de l'image vue à travers, z = bord sombre, w = éclat
vec4 lensDrops(vec2 p, float k, float t) {
  vec4 r = vec4(0.0); for (int i = 0; i < 3; i++) {
    float s = i == 0 ? 4.6 : i == 1 ? 8.5 : 17.0; vec2 q = p * s + float(i) * 7.31, id = floor(q); float h = rnd(id + 3.1), h2 = rnd(id + 41.7), h3 = rnd(id + 87.3), life = fract(t * (0.05 + 0.12 * h2) + h); if (h3 > k * (i == 0 ? 0.62 : i == 1 ? 0.75 : 0.95)) continue;
    vec2 d = fract(q) - vec2(0.32 + 0.36 * h + 0.03 * sin(life * 19.0 + h * 40.0), 0.7 - (i == 0 ? 0.4 : 0.12) * life * life); d.y *= d.y > 0.0 ? 0.78 : 1.0; float R = (0.1 + 0.17 * h2 * h2) * smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.75, 1.0, life)), l = length(d) / max(R, 1e-3), m = 1.0 - smoothstep(0.88, 1.0, l);
    if (m > 0.0) { r.xy = mix(r.xy, -d / s * (1.0 + 2.2 * l * l), m); r.z = mix(r.z, smoothstep(0.45, 1.0, l) * (0.55 - 0.45 * d.y / R), m); r.w = max(r.w, m * (1.0 - smoothstep(0.1, 0.24, length(d / R - vec2(-0.32, 0.42))))); }
  } return r;
}
`;
