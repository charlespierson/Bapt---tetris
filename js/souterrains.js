'use strict';
/* Les souterrains : la piste descend une rampe à ciel ouvert, passe sous un portail, roule sous terre et remonte. Au canyon, une mine d'or (cadres de bois, rails, lanternes, cristaux) ; au parking, le sous-sol
   (piliers, néons, voitures garées, sol mouillé). Les hauteurs utiles au jeu (caves, cave, sy négatif) sont dans tracks.js.
   Le sol du terrain est peint sans profondeur : un couvercle invisible (lid) cache ce qui est dessous, avec un trou à la place des rampes ; en vue de dessus, il s'ouvre aussi au-dessus de la galerie. */
const CAVES = { top: [], gap: new THREE.Vector4(), box: new THREE.Vector4() };      // top : ce qui disparaît en vue de dessus ; gap : le trou ouvert à ce moment-là (x0, x1, z0, z1)
const caveRoof = (tr, q, i) => q.kind === 'garage' ? -20 - tr.sy[i] : CAVE.H;                      // hauteur du plafond au-dessus de la route, au point i
const caveOf = (tr, i) => { for (const q of tr.caves) if ((i - q.i0 + tr.N) % tr.N <= q.n) return q; return null; };
/* Repère d'une galerie : s = avancée depuis le portail d'entrée, l = écart vers la droite. */
function caveAxis(tr, q) { if (q.ax) return q.ax; const i = (q.i0 + q.p0) % tr.N; return q.ax = { x: tr.sx[i], z: tr.sz[i], tx: tr.tx[i], tz: tr.tz[i] }; }
/* Clarté au point (x, y, z) : 1 dehors, faible au fond. */
function caveShade(tr, x, z, y) {
  if (!(y < -25)) return 1; for (const q of tr.caves) { const A = caveAxis(tr, q), dx = x - A.x, dz = z - A.z, s = dx * A.tx + dz * A.tz, l = -dx * A.tz + dz * A.tx; if (s < -40 || s > q.len + 40 || Math.abs(l) > 1300) continue; const day = Math.max(Math.exp(-Math.max(s, 0) / 210), Math.exp(-Math.max(q.len - s, 0) / 210)), g = q.kind === 'garage', P = g ? 420 : 336, d = Math.abs(s - (Math.floor(s / P) + .5) * P); return Math.min(1, .05 + .95 * Math.max(day, g ? .36 + .24 * Math.exp(-d / 110) : .2 + .3 * Math.exp(-d * d / 9000))); }
  return 1;
}
/* Clarté partout : tuyaux et souterrains. */
const darkAt = (tr, x, z, y) => Math.min(tr.pipes.length ? pipeShade(tr, x, z, y) : 1, tr.caves.length ? caveShade(tr, x, z, y) : 1);

/* ---------- lumière ----------
   Chaque point de la galerie calcule ce qu'il reçoit des lampes les plus proches, du jour qui entre par les bouts et des phares. aC : teinte, puis part de lumière propre (lampes, cristaux, panneaux). */
function caveMat(tr, q, file, o) {
  o = o || {}; const A = caveAxis(tr, q), g = q.kind === 'garage', m = new THREE.ShaderMaterial({ extensions: { derivatives: true }, defines: Object.assign({ STYLE: g ? 1 : 2 }, o.def, o.bump === 0 ? { GRIME: 1 } : 0), side: o.side || THREE.FrontSide, uniforms: { map: { value: file ? matTex(file, '#8f8b82') : matCache.white || (matCache.white = blankTex('#fff')) }, nmap: { value: file ? matNor(file) : null }, uSky: PIPES.sky, uCar: PIPES.car, uDir: PIPES.dir, uA: { value: new THREE.Vector4(A.x, A.z, A.tx, A.tz) }, uL: { value: new THREE.Vector4(q.len, -q.h, o.wet || 0, o.bump === undefined ? .8 : o.bump) }, uTime: WIND, uFogC: SKYU.uFogC, uFog: PIPES.fog },
    vertexShader: 'attribute vec4 aC; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vC;\nvoid main() { vW = position; vN = normal; vUv = uv; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: MBVIEW + MBNOISE + `uniform sampler2D map, nmap; uniform vec3 uSky, uDir[4], uFogC; uniform vec4 uCar[4], uA, uL; uniform vec2 uFog; uniform float uTime; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vC;
vec3 loc(vec3 p) { vec2 d = p.xz - uA.xy; return vec3(dot(d, uA.zw), p.y, dot(d, vec2(-uA.w, uA.z))); }      // x : avancée, y : hauteur, z : écart
vec3 dirL(vec3 v) { return vec3(dot(v.xz, uA.zw), v.y, dot(v.xz, vec2(-uA.w, uA.z))); }
float rnd1(float k) { return fract(sin(k * 91.7 + 3.1) * 43758.5453); }
#if STYLE == 1
// sous-sol : deux rangées de tubes au-dessus de l'allée, une au-dessus de chaque rangée de places ; quelques-uns sont morts, un ou deux grésillent
  const float P = 420.0, T = 110.0, HY = -31.0;
  const vec3 NEON = vec3(0.78, 0.98, 1.0);
float beat(float k, float r) { float h = mod(k * 3.0 + r * 5.0, 11.0), t = uTime; if ((k + 0.5) * P > uL.x - 30.0 || k < 0.0) return 0.0; return h == 7.0 ? 0.0 : h == 4.0 ? 0.18 + 0.82 * step(0.38, rnd1(floor(t * 17.0) + k)) * step(0.22, fract(t * 0.19 + k * 0.37)) : 1.0; }
float rowAt(float r) { return r < 0.5 ? -130.0 : r < 1.5 ? 130.0 : r < 2.5 ? -720.0 : 720.0; }
vec3 lights(vec3 p, vec3 n) {
  float c = 0.0, k0 = floor(p.x / P - 0.5); for (int r = 0; r < 3; r++) { float R = r < 2 ? float(r) : p.z < 0.0 ? 2.0 : 3.0; for (int i = 0; i < 2; i++) { float k = k0 + float(i), sk = (k + 0.5) * P; vec3 d = vec3(sk + clamp(p.x - sk, -T, T) - p.x, HY - p.y, rowAt(R) - p.z); float d2 = dot(d, d); c += beat(k, R) * (0.12 + 0.88 * max(dot(n, d), 0.0) / sqrt(d2 + 1.0)) / (d2 + 3600.0); } }
  return NEON * (c * (n.y < -0.5 ? 9000.0 : 31000.0) + 0.028);
}
vec3 seen(vec3 p, vec3 r, float w) { if (r.y < 0.02) return vec3(0.0); float t = (HY - p.y) / r.y; vec3 h = p + r * t; float k = floor(h.x / P), dx = max(abs(h.x - (k + 0.5) * P) - T, 0.0), c = 0.0, b = w * (1.0 + t * 0.05); for (int i = 0; i < 4; i++) { float dz = abs(h.z - rowAt(float(i))); c += beat(k, float(i)) * (1.0 - smoothstep(3.0, 6.0 + b, dz)) * (1.0 - smoothstep(0.0, 6.0 + b, dx)) * 6.0 / (6.0 + b); } return NEON * c * 5.5; }
#else
// mine : une lanterne tous les deux cadres, d'un côté puis de l'autre ; de loin en loin, des cristaux qui luisent
  const float P = 336.0, Q = 1008.0;
float fire(float k) { float t = uTime, h = rnd1(k); return (k + 0.5) * P > uL.x - 40.0 || k < 0.0 ? 0.0 : 0.86 + 0.1 * sin(t * (7.0 + 3.0 * h) + k * 5.0) + 0.06 * sin(t * 23.0 + k); }
vec3 gem(float k) { return mod(k, 2.0) < 0.5 ? vec3(0.06, 0.72, 0.95) : vec3(0.72, 0.2, 1.0); }
vec3 lights(vec3 p, vec3 n) {
  vec3 c = vec3(0.004, 0.003, 0.003); float k0 = floor(p.x / P - 0.5); for (int i = 0; i < 2; i++) { float k = k0 + float(i); vec3 d = vec3((k + 0.5) * P, uL.y + 150.0, mod(k, 2.0) < 0.5 ? 198.0 : -198.0) - p; float d2 = dot(d, d); c += vec3(1.0, 0.47, 0.15) * fire(k) * (0.2 + 0.8 * max(dot(n, d), 0.0) / sqrt(d2 + 1.0)) * 34000.0 / (d2 + 3200.0); }
  float j = floor(p.x / Q); vec3 d = vec3((j + 0.5) * Q, uL.y + 34.0, mod(j, 2.0) < 0.5 ? -232.0 : 232.0) - p; float d2 = dot(d, d); c += gem(j) * step((j + 0.5) * Q, uL.x - 90.0) * step(0.0, j) * (0.75 + 0.25 * sin(uTime * 1.3 + j * 2.0)) * (0.35 + 0.65 * max(dot(n, d), 0.0) / sqrt(d2 + 1.0)) * 15000.0 / (d2 + 2600.0); return c;
}
vec3 seen(vec3 p, vec3 r, float w) { return vec3(0.0); }
#endif
vec3 bend(vec3 n) {
  if (uL.w < 0.01) return n; vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 q1p = cross(q1, n), q0p = cross(n, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float m = max(dot(T, T), dot(B, B)); if (m <= 0.0) return n;
  vec3 t = texture2D(nmap, vUv).xyz * 2.0 - 1.0; t.xy *= uL.w; float k = inversesqrt(m); return normalize(mat3(T * k, B * k, n) * t);
}
void main() {
  vec3 n0 = normalize(vN); if (!gl_FrontFacing) n0 = -n0; vec3 v = normalize(vW - cameraPosition), p = loc(vW), n = bend(n0), nl = dirL(n), tint = pow(vC.rgb, vec3(1.9)), al = pow(texture2D(map, vUv).rgb, vec3(2.2)) * tint; float wet = 0.0;
#ifdef GRIME
  { float a = mbNoise(p.xy * 0.045 + p.z * 0.031) * 0.55 + mbNoise(p.xz * 0.19 + p.y * 0.23) * 0.45; al *= 0.42 + 0.95 * a; }
#endif
#if STYLE == 1
  if (uL.z > 0.0) { float a = mbNoise(p.xz * 0.006 + 3.0) * 0.62 + mbNoise(p.xz * 0.021) * 0.38; wet = uL.z * smoothstep(0.5, 0.62, a); al *= 1.0 - 0.24 * wet - 0.05 * smoothstep(0.4, 0.55, a); al *= 0.86 + 0.22 * mbNoise(p.xz * 0.05); }      // flaques d'infiltration
#else
  { float big = mbNoise(vW.xz * 0.011 + vW.y * 0.017); al *= 0.72 + 0.5 * big; }
#endif
  float ea = exp(-max(p.x, 0.0) / 230.0), eb = exp(-max(uL.x - p.x, 0.0) / 230.0); vec3 li = uSky * ((ea + eb) * (0.42 + 0.3 * nl.y + 0.26 * (ea * -nl.x + eb * nl.x))) + lights(p, nl);
  float spark = 0.0;
  for (int i = 0; i < 4; i++) { if (uCar[i].w < 0.01) continue; vec3 d = vW - uCar[i].xyz; float l = length(d); if (l > 1500.0) continue; d /= max(l, 1.0); float c = dot(d, uDir[i]), beam = smoothstep(0.74, 0.985, c) * 5.5 / (1.0 + l * l / 32000.0); spark += beam * uCar[i].w;
    li += vec3(1.0, 0.86, 0.62) * uCar[i].w * (beam * (0.3 + 0.7 * max(0.0, dot(n, -d))) + 0.14 * exp(-l / 90.0));
    vec2 q = vec2(dot(vW.xz - uCar[i].xz, uDir[i].xz), dot(vW.xz - uCar[i].xz, vec2(-uDir[i].z, uDir[i].x))) / vec2(60.0, 44.0); if (vW.y < uCar[i].y + 24.0 && n0.y > 0.5) li *= 1.0 - 0.74 * (1.0 - smoothstep(0.45, 1.15, length(q))); }
  vec3 c = al * li * 1.3;
#ifdef VEIN
  // filons d'or : des veines fines qui brillent dans les phares et près des lanternes
  { vec2 w = vUv * 1.7 + 0.42 * vec2(mbNoise(vUv * 6.3), mbNoise(vUv * 6.3 + 17.0)); float a = mbNoise(w) * 0.62 + mbNoise(w * 3.1 + 5.0) * 0.27 + mbNoise(w * 8.7) * 0.11, m = smoothstep(0.5, 0.66, mbNoise(vUv * 1.1 + 4.0)), f = (1.0 - smoothstep(0.002, 0.011 + 0.01 * m, abs(a - 0.5))) * m * (0.45 + 0.55 * mbNoise(vUv * 40.0)); c = mix(c, vec3(0.95, 0.55, 0.13) * (li * 0.8 + 0.01), 0.8 * f); c += vec3(1.0, 0.8, 0.4) * f * step(0.93, mbRnd(floor(vW.xy * 0.4) + floor(vW.z * 0.4))) * (spark * 1.4 + 0.12 * (0.5 + 0.5 * sin(uTime * 4.0 + vW.x * 0.3))); }
#endif
  { vec3 nw = normalize(mix(n, n0, 0.75 * wet)), r = reflect(v, nw), rl = dirL(r); float f = 0.07 + 0.93 * pow(clamp(1.0 + dot(v, nw), 0.0, 1.0), 4.5), gl = max(wet, 0.12 * uL.z); if (gl > 0.0) { c += seen(p, rl, mix(60.0, 3.0, wet)) * f * gl;
      float day = 0.0; for (int e = 0; e < 2; e++) { float x = e == 0 ? 0.0 : uL.x, t = (x - p.x) / (abs(rl.x) < 1e-3 ? 1e-3 : rl.x); if (t > 0.0) { vec3 h = p + rl * t; day += (1.0 - smoothstep(190.0, 240.0, abs(h.z))) * (1.0 - smoothstep(-40.0, 0.0, h.y)) * smoothstep(-300.0, -240.0, h.y) * exp(-t / 1100.0); } } c += uSky * day * f * gl * 1.3; } }
  
#if STYLE == 2
  if (vC.a > 0.05 && vC.a < 0.6) { float e = 1.0 - abs(dot(n0, v)), s = mbNoise(p.xy * 0.09 + p.z * 0.05); c = tint * (0.35 + 2.2 * e * e + 1.4 * pow(abs(reflect(v, n0).y), 6.0)) * (0.6 + 0.8 * s) * (vC.a * 5.0) + al * li + vec3(0.9, 0.95, 1.0) * pow(max(e, 0.0), 6.0) * 0.5; } else
#endif
  c = mix(c, vC.rgb * 4.0, clamp(vC.a, 0.0, 1.0)); c = mbView(c);
  float far = cameraPosition.y < -30.0 ? 0.0 : cameraPosition.y > 460.0 ? distance(vW, cameraPosition) : min(distance(cameraPosition.xz, uA.xy), distance(cameraPosition.xz, uA.xy + uA.zw * uL.x));
  gl_FragColor = vec4(mix(c, uFogC, smoothstep(uFog.x, uFog.y, far)), 1.0);
}` }); m.userData.ownMat = true; return m;
}

/* ---------- pièces ---------- */
/* Un lot de pièces fondues en un seul objet, dans le repère de la galerie : s le long, y en hauteur (absolue), l en travers. */
function caveBatch(tr, q, uvS) {
  const A = caveAxis(tr, q), pos = [], nor = [], uv = [], col = [], idx = [], C = new THREE.Color(), U = uvS || 300, w = (s, y, l) => [A.x + A.tx * s - A.tz * l, y, A.z + A.tz * s + A.tx * l], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const B = { n: 0, w,
    /* quatre coins [s, y, l] dans l'ordre où on les voit de devant ; col : teinte, e : lumière propre */
    quad(p0, p1, p2, p3, hex, e, k, shade) {
      const P = [p0, p1, p2, p3].map(p => w(...p)), b0 = pos.length / 3; a.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); b.set(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]); if (a.lengthSq() < .01) a.set(P[2][0] - P[3][0], P[2][1] - P[3][1], P[2][2] - P[3][2]); if (b.lengthSq() < .01) b.set(P[2][0] - P[1][0], P[2][1] - P[1][1], P[2][2] - P[1][2]); v.crossVectors(a, b).normalize(); const la = a.length(), lb = b.length(), u0 = p0[0] / U, v0 = (Math.abs(v.y) > .7 ? p0[2] : p0[1]) / U + (k || 0); C.set(hex === undefined ? 0xffffff : hex);
      P.forEach((p, j) => { pos.push(...p); nor.push(v.x, v.y, v.z); uv.push(u0 + (j === 1 || j === 2 ? la / U : 0), v0 + (j > 1 ? lb / U : 0)); const h = shade ? shade[j] : 1; col.push(C.r * h, C.g * h, C.b * h, e || 0); }); idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); this.n++;
    },
    /* pavé : centre, longueur, hauteur, largeur ; r : tourné autour de l'axe vertical, t : penché vers la droite */
    box(s, y, l, ls, h, lw, hex, e, r, t) {
      const c = Math.cos(r || 0), n = Math.sin(r || 0), ct = Math.cos(t || 0), st = Math.sin(t || 0), Q = (i, j, k) => { const u = i * ls / 2, g0 = j * h / 2, z0 = k * lw / 2, g = g0 * ct + z0 * st, z = z0 * ct - g0 * st; return [s + u * c - z * n, y + g, l + u * n + z * c]; };
      this.quad(Q(-1, 1, -1), Q(-1, 1, 1), Q(1, 1, 1), Q(1, 1, -1), hex, e); this.quad(Q(-1, -1, 1), Q(-1, -1, -1), Q(1, -1, -1), Q(1, -1, 1), hex, e); this.quad(Q(-1, -1, 1), Q(1, -1, 1), Q(1, 1, 1), Q(-1, 1, 1), hex, e); this.quad(Q(1, -1, -1), Q(-1, -1, -1), Q(-1, 1, -1), Q(1, 1, -1), hex, e); this.quad(Q(1, -1, 1), Q(1, -1, -1), Q(1, 1, -1), Q(1, 1, 1), hex, e); this.quad(Q(-1, -1, -1), Q(-1, -1, 1), Q(-1, 1, 1), Q(-1, 1, -1), hex, e);
    },
    /* rond le long de l'axe, de s0 à s1 */
    rod(s0, s1, y0, y1, l, r, hex, e) { const K = 8; for (let k = 0; k < K; k++) { const f = j => [Math.cos(j / K * TAU) * r, Math.sin(j / K * TAU) * r], [a0, b0] = f(k), [a1, b1] = f(k + 1); this.quad([s0, y0 + b1, l + a1], [s0, y0 + b0, l + a0], [s1, y1 + b0, l + a0], [s1, y1 + b1, l + a1], hex, e); } },
    /* un objet quelconque (géométrie de three.js) posé en s, y, l */
    geo(g, s, y, l, r, k, hex, e, tilt) { const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, b0 = pos.length / 3, c = Math.cos(r || 0), n = Math.sin(r || 0), A0 = Math.atan2(A.tz, A.tx) + (r || 0), ca = Math.cos(A0), sa = Math.sin(A0), ti = tilt || 0, ct = Math.cos(ti), st = Math.sin(ti), o = w(s, y, l); C.set(hex); k = k || 1; const S = typeof k === 'number' ? [k, k, k] : k;
      for (let i = 0; i < P.count; i++) { let X = P.getX(i) * S[0], Y = P.getY(i) * S[1], Z = P.getZ(i) * S[2], x = N.getX(i) / S[0], h = N.getY(i) / S[1], z = N.getZ(i) / S[2]; [X, Y] = [X * ct - Y * st, X * st + Y * ct]; [x, h] = [x * ct - h * st, x * st + h * ct]; pos.push(o[0] + X * ca - Z * sa, o[1] + Y, o[2] + X * sa + Z * ca); v.set(x * ca - z * sa, h, x * sa + z * ca).normalize(); nor.push(v.x, v.y, v.z); uv.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0); col.push(C.r, C.g, C.b, e || 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b0 + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(b0 + i); this.n++; },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); const o = own(new THREE.Mesh(g, mat), false, false); o.frustumCulled = false; worldGroup.add(o); return o; },
    pos, nor, uv, col, idx,
  }; return B;
}

/* ---------- la mine ---------- */
function buildMine(tr, q) {
  const N = tr.N, L = q.len, R = seeded(3300 + tr.index), fl = s => tr.sy[(q.i0 + q.p0 + Math.round(clamp(s, 0, L) / q.step)) % N], H = CAVE.H, KS = Math.round(L / 30), KJ = 26, W0 = 236;
  const niches = []; for (let s = 700; s < L - 500; s += 820) niches.push([s, niches.length % 2 ? 1 : -1]);
  const n2 = (a, b) => Math.sin(a * 1.7 + 2.1 * Math.sin(b * 1.3)) * .5 + Math.sin(a * 4.3 + b * 3.1) * .3 + Math.sin(a * 9.1 - b * 7.3 + 1.7) * .2;
  // la roche : une voûte irrégulière, qui se creuse en niches par endroits
  const shell = caveBatch(tr, q), P = shell.pos, U = shell.uv, C = shell.col, I = shell.idx; for (let a = 0; a <= KS; a++) for (let j = 0; j <= KJ; j++) {
    const s = a / KS * L, t = j / KJ, y0 = fl(s); let l, h, nl, nh; const wall = .3; if (t < wall) { h = t / wall * 118; l = -W0; nl = -1; nh = 0; } else if (t > 1 - wall) { h = (1 - t) / wall * 118; l = W0; nl = 1; nh = 0; } else { const e = (t - wall) / (1 - 2 * wall) * Math.PI; l = -Math.cos(e) * W0; h = 118 + Math.sin(e) * (H + 4 - 118); nl = -Math.cos(e); nh = Math.sin(e); }
    let out = 13 + 13 * n2(s / 60, j * .8) + 7 * n2(s / 23 + 5, j * 1.9 + 2); for (const [c, d] of niches) if (d * nl > .2) { const f = clamp(1.35 - Math.abs(s - c) / 130, 0, 1); out += 150 * f * f * (3 - 2 * f) * clamp((d * nl - .2) * 2, 0, 1) * (h < 150 ? 1 : clamp((210 - h) / 60, 0, 1)); } if (nh > .5) out = Math.min(out, 16); if (a === 0 || a === KS) out = 0;
    const p = shell.w(s, y0 + h + nh * out - (j === 0 || j === KJ ? 4 : 0), l + nl * out); P.push(...p); U.push(s / 230, (t * 2.9 + (nl > 0 ? .37 : 0))); const k = (.8 + .2 * R()) * (h < 14 ? .72 : 1); C.push(.98 * k, .84 * k, .74 * k, 0); if (a < KS && j < KJ) { const b = a * (KJ + 1) + j; I.push(b, b + KJ + 1, b + KJ + 2, b, b + KJ + 2, b + 1); }
  }
  { const M = shell.mesh(caveMat(tr, q, 'rock.jpg', { def: { VEIN: 1 }, bump: 1.1 })), g = M.geometry; g.computeVertexNormals(); }
  // le sol, avec sa petite voie ferrée
  const soil = caveBatch(tr, q, 420), K2 = Math.round(L / 60); for (let a = 0; a < K2; a++) { const s0 = a / K2 * L, s1 = (a + 1) / K2 * L, y0 = fl(s0) + .6, y1 = fl(s1) + .6, lat = [-420, -232, -150, 0, 150, 232, 420], sh = [.4, .5, .95, 1.05, .95, .5, .4]; for (let j = 0; j < 6; j++) soil.quad([s0, y0, lat[j]], [s0, y0, lat[j + 1]], [s1, y1, lat[j + 1]], [s1, y1, lat[j]], 0xe8cdb4, 0, 0, [sh[j], sh[j + 1], sh[j + 1], sh[j]]); }
  q.soil = soil.mesh(caveMat(tr, q, null, { bump: 0 })); for (let i = 0, U2 = q.soil.geometry.attributes.uv; i < U2.count; i++) { const p = q.soil.geometry.attributes.position, d = caveAxis(tr, q), dx = p.getX(i) - d.x, dz = p.getZ(i) - d.z; U2.setXY(i, (-dx * d.tz + dz * d.tx) / 300 + .5, (dx * d.tx + dz * d.tz) / 560); }
  const wood = caveBatch(tr, q, 90), iron = caveBatch(tr, q, 100), up = caveBatch(tr, q, 90); for (let s = 24; s < L; s += 44) wood.box(s, fl(s) + 1.1, (R() - .5) * 6, 13, 2.2, 104 + R() * 14, [0x8a6a48, 0x7a5a3b, 0x9a7853][Math.floor(R() * 3)], 0, (R() - .5) * .06);
  for (const l of [-30, 30]) for (let a = 0; a < K2; a++) { const s0 = a / K2 * L, s1 = (a + 1) / K2 * L, y0 = fl(s0) + 2, y1 = fl(s1) + 2, h = 4.2; iron.quad([s0, y0 + h, l - 2.6], [s0, y0 + h, l + 2.6], [s1, y1 + h, l + 2.6], [s1, y1 + h, l - 2.6], 0xb9a08a); iron.quad([s1, y1, l - 2.6], [s0, y0, l - 2.6], [s0, y0 + h, l - 2.6], [s1, y1 + h, l - 2.6], 0x6a4c38); iron.quad([s0, y0, l + 2.6], [s1, y1, l + 2.6], [s1, y1 + h, l + 2.6], [s0, y0 + h, l + 2.6], 0x6a4c38); }
  // les cadres de bois
  const T = [0xd9b286, 0xc49a6c, 0xe6c49a, 0xb78c60]; for (let s = 60, k = 0; s < L - 30; s += 168, k++) { const y = fl(s), t = () => T[Math.floor(R() * 4)], j = (R() - .5) * .05; for (const d of [-1, 1]) { wood.box(s + (R() - .5) * 6, y + 104, d * 226, 21, 212, 21, t(), 0, j, d * .02); wood.box(s, y + 178, d * 190, 13, 92, 13, t(), 0, 0, d * -.82); wood.box(s, y + 5, d * 226, 34, 10, 34, 0x9a7853); } up.box(s, y + 219, 0, 23, 22, 496, t(), 0, j); if (k % 3 === 1) up.box(s, y + 233, 0, 34, 6, 440, t(), 0, -j); }
  for (let s = 60; s < L - 230; s += 168) for (const l of [-150, -52, 60, 158]) if (R() < .5) up.box(s + 84, fl(s + 84) + 233, l + (R() - .5) * 20, 172, 5, 30, T[Math.floor(R() * 4)], 0, (R() - .5) * .05);      // planches qui retiennent la voûte
  // lanternes
  for (let k = 0; (k + .5) * 336 < L - 40; k++) { const s = (k + .5) * 336, d = k % 2 ? -1 : 1, y = fl(s) + 150; iron.box(s, y + 23, d * 210, 4, 3, 32, 0x2b2622); iron.box(s, y + 15, d * 198, 15, 4, 15, 0x2b2622); iron.box(s, y - 13, d * 198, 14, 4, 14, 0x2b2622); for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) iron.box(s + a, y, d * 198 + b, 1.4, 26, 1.4, 0x2b2622); iron.box(s, y, d * 198, 8, 20, 8, 0xffa040, 1); }
  // cristaux : de grandes aiguilles qui percent la roche
  const cone = new THREE.CylinderGeometry(.02, 1, 1, 6, 1).toNonIndexed(); cone.computeVertexNormals(); for (let j = 0; (j + .5) * 1008 < L - 90; j++) { const s = (j + .5) * 1008, d = j % 2 ? 1 : -1, y = fl(s), c = j % 2 ? [0x7a22c8, 0x9a4ae0, 0x5a18a0] : [0x0a6a90, 0x14a0c8, 0x085070]; for (let k = 0; k < 11; k++) { const h = 26 + R() * R() * 88, a = (R() - .5) * 1.3; iron.geo(cone, s + (R() - .5) * 120, y + h * .36 + 4, d * (236 + R() * 26), R() * 6, [5 + h * .09, h, 5 + h * .09], c[k % 3], .16 + R() * .2, a * .6); } }
  // wagonnets chargés de minerai, dans les niches
  const nug = new THREE.IcosahedronGeometry(1, 0); for (const [s, d] of niches) { const y = fl(s), l = d * 318; for (const u of [-34, 34]) for (const e of [-1, 1]) { const w = new THREE.CylinderGeometry(13, 13, 6, 14).rotateX(Math.PI / 2); iron.geo(w, s + u, y + 15, l + e * 29, 0, 1, 0x4a3a30); } iron.box(s, y + 22, l, 112, 10, 50, 0x5a3d2c); iron.box(s, y + 54, l - 33, 124, 56, 4, 0x7a4a30, 0, 0, .16); iron.box(s, y + 54, l + 33, 124, 56, 4, 0x7a4a30, 0, 0, -.16); iron.box(s - 60, y + 54, l, 4, 56, 70, 0x6a4029); iron.box(s + 60, y + 54, l, 4, 56, 70, 0x6a4029); for (let k = 0; k < 26; k++) iron.geo(nug, s + (R() - .5) * 104, y + 76 + R() * 14, l + (R() - .5) * 60, R() * 6, 6 + R() * 9, R() < .4 ? 0xf0b030 : 0x8a6a50, R() < .16 ? .1 : 0); }
  wood.mesh(caveMat(tr, q, 'bois.jpg', { bump: .7 })); iron.mesh(caveMat(tr, q, null, { bump: 0 })); CAVES.top.push(up.mesh(caveMat(tr, q, 'bois.jpg', { bump: .7 })));
}

/* ---------- le sous-sol du parking ---------- */
function buildGarage(tr, q) {
  const N = tr.N, L = q.len, R = seeded(5100 + tr.index), at = s => (q.i0 + q.p0 + Math.round(clamp(s, 0, L) / q.step)) % N, fl = s => tr.sy[at(s)], Y = -q.h, TOP = -20, W = 222, D = 1240, BAY = 475; let h0 = 0, h1 = L; while (fl(h0) > Y + 9) h0 += 8; while (fl(h1) > Y + 9) h1 -= 8; const nb = Math.floor((h1 - h0) / BAY), pad = (h1 - h0 - nb * BAY) / 2; h0 += pad; h1 -= pad; q.hall = [h0, h1];
  const con = caveBatch(tr, q, 306), flo = caveBatch(tr, q, 306), dec = caveBatch(tr, q, 100), up = caveBatch(tr, q, 306), upd = caveBatch(tr, q, 100), K = Math.round(L / 60);
  for (let a = 0; a < K; a++) {
    const s0 = a / K * L, s1 = (a + 1) / K * L, y0 = fl(s0) + .6, y1 = fl(s1) + .6; flo.quad([s0, y0, -W - 3], [s0, y0, W + 3], [s1, y1, W + 3], [s1, y1, -W - 3], 0xd6d8da); up.quad([s0, TOP, W + 3], [s0, TOP, -W - 3], [s1, TOP, -W - 3], [s1, TOP, W + 3], 0xb9bcbe);
    if (s1 <= h0 + 1 || s0 >= h1 - 1 || s0 < h0 && s1 > h0 || s0 < h1 && s1 > h1) for (const d of [-1, 1]) { const e0 = s0 < h0 && s1 > h0 ? h0 : s1, b0 = s0 < h1 && s1 > h1 ? h1 : s0, yb = fl(b0), ye = fl(e0), l = d * W, wall = (u0, u1, hex, em) => { const c = (s, y, u) => [s, u > 900 ? TOP : y + u, l]; if (d < 0) con.quad(c(b0, yb, u0), c(e0, ye, u0), c(e0, ye, u1), c(b0, yb, u1), hex, em); else con.quad(c(e0, ye, u0), c(b0, yb, u0), c(b0, yb, u1), c(e0, ye, u1), hex, em); }; wall(-2, 12, 0x3a3d42); wall(12, 58, a % 2 ? 0x25272b : 0xf0b81c); wall(58, 70, 0x25272b); wall(70, 999, 0xcfd2d4); }
  }
  // la grande salle : sol, plafond, murs du fond peints d'une large bande
  for (const d of [-1, 1]) {
    const q4 = (B, a, b, c, e, hex, em) => d > 0 ? B.quad(a, b, c, e, hex, em) : B.quad(b, a, e, c, hex, em), l0 = d * W, l1 = d * D; q4(flo, [h0, Y + .5, l0], [h0, Y + .5, l1], [h1, Y + .5, l1], [h1, Y + .5, l0], 0xc4c7ca); q4(up, [h0, TOP, l1], [h0, TOP, l0], [h1, TOP, l0], [h1, TOP, l1], 0xa9acae);
    const band = [[Y - 2, Y + 24, 0x2c2f34], [Y + 24, Y + 170, d > 0 ? 0x1c6ea8 : 0xd0661a], [Y + 170, Y + 182, 0xf2f2ee], [Y + 182, TOP, 0xc9ccce]]; for (const [a, b, hex] of band) { q4(con, [h1, a, l1], [h0, a, l1], [h0, b, l1], [h1, b, l1], hex); q4(con, [h0, a, l1], [h0, a, l0], [h0, b, l0], [h0, b, l1], hex); q4(con, [h1, a, l0], [h1, a, l1], [h1, b, l1], [h1, b, l0], hex); }
    for (let k = 0; k <= nb; k++) {              // piliers, poutres, lignes des places
      const s = h0 + k * BAY, g = k % 2 ? 0xf0b81c : 0xf0b81c; con.box(s, (Y + TOP) / 2, d * 268, 72, TOP - Y, 72, 0xd2d5d7); for (let j = 0; j < 6; j++) dec.box(s, Y + 13 + j * 22, d * 268, 75, 22, 75, j % 2 ? 0x1e2024 : g); dec.box(s, Y + 214, d * 268, 75.5, 70, 75.5, d > 0 ? 0x1c6ea8 : 0xd0661a); for (const e of [-1, 1]) dec.box(s, Y + 214, d * 268 - d * 38.2, 8, 34, 1, 0xf7f7f2, .12, 0, 0); for (const e of [-1, 1]) dec.box(s - 20, Y + 214, d * 268 - d * 38.2, 16, 7, 1, 0xf7f7f2, .12);
      flo.quad([s - 7, Y + 1.2, d > 0 ? 330 : -1200], [s - 7, Y + 1.2, d > 0 ? 1200 : -330], [s + 7, Y + 1.2, d > 0 ? 1200 : -330], [s + 7, Y + 1.2, d > 0 ? 330 : -1200], 0xffffff);
      if (k < nb) { for (let j = 0; j < 7; j++) dec.box(s + (j + .5) * BAY / 7, Y + 8, d * 236, BAY / 7, 16, 22, j % 2 ? 0x1e2024 : 0xf0b81c); if (R() < 2) { dec.rod(s + 36, s + BAY - 36, Y + 44, Y + 44, d * 246, 7, 0xb8c0c8); for (const u of [.28, .72]) dec.box(s + BAY * u, Y + 28, d * 246, 8, 34, 8, 0x8a9098); } }
    }
  }
  for (let k = 0; k <= nb; k++) up.box(h0 + k * BAY, TOP - 17, 0, 52, 36, 2 * D, 0xb4b7ba); up.quad([h1, TOP, -W], [h1, TOP, W], [h1, TOP + 1, W], [h1, TOP + 1, -W], 0);
  // tubes, gaines, tuyaux d'incendie
  for (let k = 0; (k + .5) * 420 < L - 30; k++) { const s = (k + .5) * 420; [-130, 130, -720, 720].forEach((l, r) => { if (r > 1 && (s < h0 + 130 || s > h1 - 130)) return; const off = (k * 3 + r * 5) % 11 === 7; upd.box(s, TOP - 5, l, 250, 9, 26, 0xe6e8ea); upd.box(s, TOP - 11.5, l, 220, 5, 7, off ? 0x8a8f92 : 0xd8f6ff, off ? 0 : 1); }); }
  for (const [l, r, hex, y] of [[-52, 7, 0xb02018, 24], [-74, 4, 0xb02018, 20], [96, 5, 0x7d858c, 20], [330, 9, 0x6a7278, 58], [-345, 9, 0x6a7278, 58]]) for (let s = 40; s < L - 40; s += 300) if (Math.abs(l) < 300 || s > h0 && s + 300 < h1) upd.rod(s, Math.min(L - 40, s + 298), TOP - y, TOP - y, l, r, hex);
  upd.box((h0 + h1) / 2, TOP - 52, 12, h1 - h0 - 120, 30, 74, 0xb9c1c8); for (let s = h0 + 100; s < h1 - 100; s += 150) upd.box(s, TOP - 52, 12, 5, 34, 78, 0x8e979f);
  // panneaux de sortie : une flèche blanche dans un caisson vert
  for (const s of [h0 + BAY * .5, h1 - 40]) for (const l of [-1, 1]) { upd.box(s, TOP - 62, l * 178, 7, 34, 82, 0x0f7a3c, .22); upd.box(s - 4.2, TOP - 62, l * 178 + 6, 1, 6, 42, 0xffffff, .5); for (const e of [-1, 1]) upd.box(s - 4.2, TOP - 62 + e * 6, l * 178 - 16, 1, 5.5, 20, 0xffffff, .5, 0, e * .7); }
  // flèches et passage peints au sol
  for (let s = h0 + 60; s < h1 - 200; s += 640) { const y = Y + 1.3; flo.quad([s, y, -9], [s, y, 9], [s + 120, y, 9], [s + 120, y, -9], 0xf4f4ee); flo.quad([s + 120, y, -34], [s + 120, y, 34], [s + 190, y, .5], [s + 190, y, -.5], 0xf4f4ee); }
  con.mesh(caveMat(tr, q, 'beton.jpg', { bump: .6 })); flo.mesh(caveMat(tr, q, 'beton.jpg', { wet: 1, bump: .35 })); dec.mesh(caveMat(tr, q, null, { bump: 0 })); CAVES.top.push(up.mesh(caveMat(tr, q, 'beton.jpg', { bump: .6 })), upd.mesh(caveMat(tr, q, null, { bump: 0 })));
  // voitures garées, le nez vers l'allée
  const A = caveAxis(tr, q), PAL = [[0x9a1c22, 0], [0x1f5f8a, 1, 0xe8e2d2], [0x3c4248, 0], [0xc9a23a, 0], [0x2f7a56, 1, 0xf2ecd9], [0xb9bec4, 0], [0x5a2f6a, 0]]; let c = 0; for (let k = 0; k < nb; k++) for (const d of [-1, 1]) { if (R() < .3) continue; const [hex, van, top] = PAL[c++ % PAL.length], G = new THREE.Group(), s = h0 + (k + .5) * BAY, l = d * (774 + R() * 36), p = con.w(s, Y + 1, l); loadParked(); G.position.set(...p); G.rotation.y = -Math.atan2(A.tz, A.tx) + (d > 0 ? Math.PI / 2 : -Math.PI / 2) + (R() < .4 ? Math.PI : 0); G.userData.dim = true; G.add(bigShadow()); worldGroup.add(G); dressCar(G, hex, top, van); }
}

/* ---------- rampes, portails, couvercle ---------- */
function buildCaves(tr) {
  CAVES.top = []; if (!tr.caves.length) return; const N = tr.N, flat = matCache.lidM || (matCache.lidM = new THREE.MeshBasicMaterial({ colorWrite: false, shadowSide: THREE.DoubleSide })), lid = [], cov = [], rect = (Q, a, b, c, d) => Q.push(...a, ...b, ...c, ...a, ...c, ...d), LY = -1.4, BW = 330;
  const mesh = Q => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); const nn = new Float32Array(Q.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); const o = own(new THREE.Mesh(g, flat), true, false); o.frustumCulled = false; o.renderOrder = -4.8; worldGroup.add(o); return o; };
  const grid = (x0, x1, z0, z1) => { const a = Math.max(1, Math.ceil((x1 - x0) / 620)), b = Math.max(1, Math.ceil((z1 - z0) / 620)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const X = k => x0 + (x1 - x0) * k / a, Z = k => z0 + (z1 - z0) * k / b; rect(lid, [X(i), LY, Z(j)], [X(i), LY, Z(j + 1)], [X(i + 1), LY, Z(j + 1)], [X(i + 1), LY, Z(j)]); } };
  for (const q of tr.caves) {
    const A0 = caveAxis(tr, q), e0 = A0.x + A0.tx * q.len, garage = q.kind === 'garage'; CAVES.box.set(Math.min(A0.x, e0), Math.max(A0.x, e0), A0.z - 228, A0.z + 228); const idx = k => (q.i0 + k) % N, xs = [tr.sx[q.i0], tr.sx[idx(q.n)]], xa = Math.min(...xs), xb = Math.max(...xs), zc = tr.sz[idx(q.p0)], X0 = -400, X1 = WW + 400, Z0 = -1500, Z1 = WH + 1500; grid(X0, X1, Z0, zc - BW); grid(X0, X1, zc + BW, Z1); grid(X0, xa, zc - BW, zc + BW); grid(xb, X1, zc - BW, zc + BW);
    for (let k = 0; k < q.n; k += 3) { const e = Math.min(q.n, k + 3), i = idx(k), j = idx(e), inC = k >= q.p0 && e <= q.p1, w = K => K >= q.p0 && K <= q.p1 ? 228 : tr.half[idx(K)] + 9, P = (m, l) => [tr.sx[m] - tr.tz[m] * l, LY, tr.sz[m] + tr.tx[m] * l], strip = (Q, a0, a1, b0, b1) => { const A = P(i, a0), B = P(i, a1), C = P(j, b1), D = P(j, b0), up = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); if (up < 0) rect(Q, A, B, C, D); else rect(Q, A, D, C, B); }; strip(lid, w(k), BW, w(e), BW); strip(lid, -BW, -w(k), -BW, -w(e)); if (inC) strip(cov, -228, 228, -228, 228); else if (k >= q.p0 && k < q.p1 || e > q.p0 && e <= q.p1) strip(cov, -228, 228, -228, 228); }
    // murs des rampes
    for (const [a, n] of [[0, q.p0], [q.p1, q.n - q.p1]]) for (const s of [-1, 1]) {
      const i0 = idx(a), g = ribbon(tr, i0, n, i => { const d = -tr.sy[i], w = tr.half[i] + 8, C = []; if (garage) { const h = d + 30 * clamp(d / 24, 0, 1); C.push([w, -3, -3 / 306], [w, h, h / 306], [w + 24, h, (h + 24) / 306], [w + 24, d - 3, (h + 54) / 306]); } else { const J = 7; for (let j = 0; j <= J; j++) { const f = j / J, h = -3 + f * (d + 6), o = j === J ? 14 : 5 + Math.min(1, d / 40) * (9 * Math.sin(i * .21 + j * 1.7) + 7 * Math.sin(i * .53 + j * 2.9) + 8) * (j ? 1 : .3); C.push([w + Math.max(0, o), h, h / 210]); } C.push([w + 60, d - 3 + 4 * clamp(d / 20, 0, 1), (d + 66) / 210]); } return s > 0 ? C : C.reverse().map(c => [-c[0], c[1], c[2]]); }, garage ? 306 : 210), m = own(new THREE.Mesh(g, garage ? matCache.pipeW || (matCache.pipeW = pipeCon({ color: 0xd8d4ca })) : rockMat()), true); m.frustumCulled = false; worldGroup.add(m);
      if (garage) {                              // bande jaune et noire, et une main courante en acier
        worldGroup.add(own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.half[i] + 7, k = clamp(-tr.sy[i] / 24, 0, 1), C = [[w, 10, 0], [w, 10 + 30 * k, 1]]; return s > 0 ? C : C.reverse().map(c => [-c[0], c[1], c[2]]); }, 260), matCache.hazT || (matCache.hazT = (() => { const h = hazardMat(); h.side = THREE.DoubleSide; const t = h.map; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.rotation = Math.PI / 2; return h; })())), false));
      }
    }
    if (garage) buildGarage(tr, q); else buildMine(tr, q); cavePortal(tr, q, idx(q.p0), -1); cavePortal(tr, q, idx(q.p1), 1);
  }
  mesh(lid); CAVES.top.push(mesh(cov));
}
/* Le portail au point i ; d = -1 : l'entrée, 1 : la sortie (il regarde toujours vers la rampe). */
function cavePortal(tr, q, i, d) {
  const G = new THREE.Group(), y = tr.sy[i], garage = q.kind === 'garage', w = tr.half[i] + 8, R = seeded(i), top = -y; G.position.set(tr.sx[i], y, tr.sz[i]); G.rotation.y = Math.atan2(tr.tx[i] * d, tr.tz[i] * d); worldGroup.add(G);      // +z : vers la rampe
  const add = (g, m, x, h, z, cast) => { const o = own(new THREE.Mesh(g, m), cast !== false); o.position.set(x, h, z); G.add(o); return o; };
  if (garage) {
    const con = matCache.pipeW, lint = top - 20, H = 92; add(new THREE.BoxGeometry(2 * w + 80, 20 + H, 40), con, 0, lint + (20 + H) / 2, 0); add(new THREE.BoxGeometry(2 * w + 100, 12, 54), con, 0, top + H + 6, 0);
    const hz = new THREE.PlaneGeometry(2 * w, 18); for (let k = 0, U = hz.attributes.uv; k < U.count; k++) U.setX(k, U.getX(k) * 9); add(hz, LAND.haz || (LAND.haz = hazardMat()), 0, lint + 10, 20.6, false);
    // la barre de hauteur, pendue à deux chaînes
    const bar = new THREE.CylinderGeometry(6, 6, 2 * w - 60, 14).rotateZ(Math.PI / 2), BU = bar.attributes.uv; for (let k = 0; k < BU.count; k++) BU.setXY(k, BU.getY(k) * 9, BU.getX(k)); add(bar, LAND.haz, 0, lint - 6, 74); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(1.4, 1.4, 46, 6), alu(), s * (w - 60), lint + 18, 74);
    add(new THREE.BoxGeometry(2 * w - 60, 5, 60), con, 0, lint + 42, 48);
    const sign = matCache.parkSign || (matCache.parkSign = (() => { const t = canvasTex(768, 256, (c, W, h) => { c.fillStyle = '#0d3f8a'; c.fillRect(0, 0, W, h); c.strokeStyle = '#f4f6f8'; c.lineWidth = 12; c.strokeRect(14, 14, W - 28, h - 28); c.fillStyle = '#f8fafc'; c.font = '900 200px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('P', 150, h / 2 + 10); c.font = '800 130px system-ui, sans-serif'; c.fillText('-1', 420, h / 2 + 8); c.beginPath(); c.moveTo(590, 70); c.lineTo(640, 70); c.lineTo(640, 130); c.lineTo(690, 130); c.lineTo(615, 205); c.lineTo(540, 130); c.lineTo(590, 130); c.closePath(); c.fill(); }); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .55, roughness: .4 }); })()); add(new THREE.PlaneGeometry(228, 76), sign, 0, top + H / 2 - 2, 21.2, false);
  } else {
    // un éperon de roche percé d'une voûte, et un cadre de gros rondins équarris
    const s = new THREE.Shape(), W2 = w + 150; s.moveTo(-W2, top - 8); for (let k = 0; k <= 12; k++) { const u = k / 12 * 2 - 1; s.lineTo(u * W2, top - 8 + (1 - u * u) * 118 + (k && k < 12 ? (R() - .3) * 26 : 0)); } s.lineTo(W2, top - 60); s.lineTo(w + 2, top - 60); s.lineTo(w + 2, -4); s.lineTo(214, -4); s.lineTo(214, 118); for (let k = 0; k <= 12; k++) { const e = k / 12 * Math.PI; s.lineTo(Math.cos(e) * 214, 118 + Math.sin(e) * 100); } s.lineTo(-214, -4); s.lineTo(-w - 2, -4); s.lineTo(-w - 2, top - 60); s.lineTo(-W2, top - 60); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 60, bevelEnabled: false }), U = g.attributes.uv, P = g.attributes.position; for (let k = 0; k < U.count; k++) U.setXY(k, (P.getX(k) + P.getZ(k)) / 210, P.getY(k) / 210); add(g, rockMat(), 0, 0, -58);
    const wood = matCache.mineWood || (matCache.mineWood = real('bois.jpg', '#a98258', { color: 0xf0cfa4 })), beam = (x, h, z, a, b, c, r) => { const o = add(new THREE.BoxGeometry(a, b, c), wood, x, h, z); o.rotation.z = r || 0; const u = o.geometry.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * Math.min(1, Math.max(a, c) / 90) * .5 + R() * .02, u.getY(k) * Math.min(4, b / 90)); return o; };
    for (const e of [-1, 1]) { beam(e * 214, 112, 22, 34, 236, 34, 0); beam(e * 172, 194, 22, 20, 104, 20, e * .8); beam(e * 214, 6, 22, 52, 14, 52); } beam(0, 236, 22, 520, 34, 38, 0); beam(0, 262, 22, 470, 16, 46, .008);
    const face = matCache.mineSign || (matCache.mineSign = new THREE.MeshStandardMaterial({ roughness: .8, emissive: 0x54401f, map: canvasTex(1024, 256, (c, W, h) => { const im = MATIM['bois.jpg'] && MATIM['bois.jpg'].im; c.fillStyle = '#7a5634'; c.fillRect(0, 0, W, h); for (let k = 0; k < 3; k++) { c.save(); c.translate(0, k * h / 3); c.fillStyle = ['#8a6440', '#7a5534', '#93704a'][k]; c.fillRect(0, 2, W, h / 3 - 5); c.restore(); } if (im) { c.globalAlpha = .55; c.save(); c.translate(W / 2, h / 2); c.rotate(Math.PI / 2); c.drawImage(im, -h / 2, -W / 2, h, W); c.restore(); c.globalAlpha = 1; } c.fillStyle = '#f3e3c0'; c.font = '900 176px "Bebas Neue", Impact, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '26px'; c.fillText('MINE', W / 2 + 10, h / 2 + 12); c.globalCompositeOperation = 'destination-over'; }) })); const p = add(new THREE.BoxGeometry(236, 60, 7), [wood, wood, wood, wood, face, wood], 0, 300, 44); p.rotation.z = -.02;
    const lamp = matCache.mineLamp || (matCache.mineLamp = new THREE.MeshBasicMaterial({ color: 0xffb050 })), iron = dark(); for (const e of [-1, 1]) { add(new THREE.BoxGeometry(11, 24, 11), lamp, e * 214, 172, 47, false); add(new THREE.BoxGeometry(18, 5, 18), iron, e * 214, 187, 47, false); add(new THREE.BoxGeometry(16, 4, 16), iron, e * 214, 158, 47, false); }
    // des rochers posés sur l'éperon
    const M = new THREE.InstancedMesh(new THREE.BufferGeometry(), scanMat('roc2'), 9); M.userData.keepGeo = true; M.visible = false; M.castShadow = M.receiveShadow = true; M.frustumCulled = false; for (let k = 0; k < 9; k++) M.setColorAt(k, _c.setRGB(1.0 * (.85 + R() * .25), .73, .55)); scan('roc2', S => { if (!S.geo.boundingBox) S.geo.computeBoundingBox(); const u = 1.5 / S.geo.boundingBox.max.x, R2 = seeded(i + 5); M.geometry = S.geo; for (let k = 0; k < 9; k++) { const x = (k / 8 * 2 - 1) * (W2 - 20), r = 34 + R2() * 34; M.setMatrixAt(k, _m.compose(_p.set(x, top - 12 + (1 - (x / W2) ** 2) * 84, -34 + (R2() - .5) * 40), _q.setFromEuler(_e.set((R2() - .5) * .7, R2() * 6, (R2() - .5) * .5)), _s.set(r * u, r * u * .9, r * u))); } M.instanceMatrix.needsUpdate = true; M.visible = true; }); G.add(M);
  }
}
/* Les images du décor arrivent : le sol de la mine prend celle de la route. */
function caveTextures(tr) { const im = IMG.road[tr.index]; for (const q of tr.caves) if (q.soil && im && !q.soil.material.userData.im) { const t = new THREE.Texture(im); t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; q.soil.material.uniforms.map.value = t; q.soil.material.userData.im = true; q.soil.material.userData.tex = t; } }
/* Vue de dessus : le couvercle, le plafond et les poutres disparaissent. */
function openCaves(on) { for (const o of CAVES.top) o.visible = !on; if (on && CAVES.top.length) CAVES.gap.copy(CAVES.box); else CAVES.gap.set(0, 0, 0, 0); }
/* La caméra reste entre les murs et sous le plafond. */
function caveCam(tr, p, near) {
  if (!tr.caves.length || !caveOf(tr, near) && !caveOf(tr, (near - 60 + tr.N) % tr.N)) return; const N = tr.N; let b = 1e18, bi = near; for (let k = -70; k <= 10; k += 2) { const i = ((near + k) % N + N) % N, d = (tr.sx[i] - p.x) ** 2 + (tr.sz[i] - p.z) ** 2; if (d < b) { b = d; bi = i; } }
  if (tr.sy[bi] > -30) return; const lat = -(p.x - tr.sx[bi]) * tr.tz[bi] + (p.z - tr.sz[bi]) * tr.tx[bi], lim = tr.half[bi] - 16, over = Math.abs(lat) - lim; if (over > 0 && p.y < 12) { const k = Math.sign(lat) * over; p.x += tr.tz[bi] * k; p.z -= tr.tx[bi] * k; }
  if (tr.cave[bi]) { const q = caveOf(tr, bi); p.y = Math.min(p.y, tr.sy[bi] + caveRoof(tr, q, bi) - (q.kind === 'garage' ? 30 : 34)); }
}
