'use strict';
/* Les galeries : la piste y tourne, y descend, et elles s'élargissent ou se resserrent en chemin. Une par monde : métro, mine, grotte marine, terrier, toboggan, boyau d'épaves.
   La lumière n'entre que par les bouts (et par quelques ouvertures), les phares éclairent la paroi, et le fond humide reflète la sortie. Les mesures (pipe, pr : rayon en chaque point) viennent de tracks.js ; les entrées taillées dans le terrain sont dans collines.js. */
const PIPES = { sky: { value: new THREE.Color(.8, .92, 1.1) }, car: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e5, 0, 0)) }, dir: { value: Array.from({ length: 4 }, () => new THREE.Vector3(1, 0, 0)) }, top: [], cut: [], mats: [], fall: 150, lamps: null, fog: { value: new THREE.Vector2(4500, 26000) }, echo: null };
/* look : l'aspect d'une galerie ; 1 métro, 2 mine, 3 grotte, 4 terrier, 5 toboggan, 6 boyau d'épaves. */
const PIPE_STYLE = { metro: 1, mine: 2, grotte: 3, terrier: 4, toboggan: 5, boyau: 6 }, pipeStyle = (tr, q) => PIPE_STYLE[q.look] || 1;
/* Couleur du fléchage de chaque tunnel. */
const PIPE_GUIDE = [null, [.12, .85, 1.25], [1.5, .98, .32], [.1, 1, .72], [.72, 1.05, .2], [1, 1, 1], [.42, .95, 1.3]];
/* Ouvertures au plafond du terrier, réparties sur la longueur. */
const GRATE_R = 47, pipeGrate = q => q.look === 'terrier' ? Math.round(q.len / 900) : 0;
/* Clarté en un point de la galerie, à la distance s de l'entrée : 1 dehors, presque 0 au fond. */
function pipeLum(tr, q, s) {
  let l = Math.max(Math.exp(-s / PIPES.fall), Math.exp(-(q.len - s) / PIPES.fall)); const st = pipeStyle(tr, q), n = pipeGrate(q), m = q.LY;
  if (n) { const g = q.len / (n + 1), k = clamp(Math.round(s / g), 1, n); l = Math.max(l, .1, .75 * Math.exp(-(((s - k * g) / 75) ** 2))); } else if (st === 1) l = Math.max(l, .08 + .26 * Math.exp(-Math.abs(s - Math.round(s / 336) * 336) / 60)); else if (st === 2) l = Math.max(l, .06 + .24 * Math.exp(-(((s - (Math.floor(s / 336) + .5) * 336) / 80) ** 2))); else if (st === 5) l = Math.max(l, .72); else l = Math.max(l, .07);
  for (const w of m.win || []) l = Math.max(l, .8 * Math.exp(-(((s - w[0] * q.len) / (w[2] + 120)) ** 2))); for (const w of m.sta || []) l = Math.max(l, .72 * (1 - clamp((Math.abs(s - w[0] * q.len) - w[1] + 60) / 120, 0, 1))); return Math.min(1, .05 + .95 * l);
}
/* Clarté au point (x, y, z) : 1 si l'on n'est pas dans une galerie. */
function pipeShade(tr, x, z, y) {
  if (y === undefined) return 1; for (const q of tr.pipes) {
    if (!q.box) { q.box = [1e9, -1e9, 1e9, -1e9]; for (let k = 0; k <= q.n; k++) { const i = (q.i0 + k) % tr.N, r = tr.pr[i] + 6; q.box[0] = Math.min(q.box[0], tr.sx[i] - r); q.box[1] = Math.max(q.box[1], tr.sx[i] + r); q.box[2] = Math.min(q.box[2], tr.sz[i] - r); q.box[3] = Math.max(q.box[3], tr.sz[i] + r); } }
    if (x < q.box[0] || x > q.box[1] || z < q.box[2] || z > q.box[3]) continue; let b = 1e18, bk = 0; for (let k = 0; k <= q.n; k += 3) { const i = (q.i0 + k) % tr.N, d = (tr.sx[i] - x) ** 2 + (tr.sz[i] - z) ** 2 + (tr.sy[i] + tr.pr[i] - y) ** 2; if (d < b) { b = d; bk = k; } } if (b > (tr.pr[(q.i0 + bk) % tr.N] + 12) ** 2) continue; return pipeLum(tr, q, bk / q.n * q.len);
  } return 1;
}
/* L'ombre d'un arbre haut de h tomberait-elle dans une galerie à découvert ? */
const pipeCovers = () => false;
/* Paroi intérieure. aS = avancée depuis l'entrée ; vA = angle (0 en bas). */
function pipeMat(tr, q) {
  const N = tr.N, A = (i, d) => ({ value: new THREE.Vector4(tr.tx[i] * d, tr.sx[i], tr.sz[i], tr.tz[i] * d) }), a = q.i0, b = (q.i0 + q.n) % N, straight = Math.hypot(tr.sx[a] - tr.sx[b], tr.sz[a] - tr.sz[b]) / q.len > .985 ? 1 : 0, st = pipeStyle(tr, q), file = ['', 'beton', 'rock', 'rock', 'rock', 'bac', 'ferraille'][st] + '.jpg';
  const four = (L, f) => ({ value: Array.from({ length: 4 }, (_, k) => new THREE.Vector4(...(L && L[k] ? f(L[k]) : [-1e5, 0, 1, 1]))) });      // win : ouvertures sur la mer [avancée, côté, demi-longueur, demi-angle] ; sta : stations [avancée, demi-longueur]
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, extensions: { derivatives: true }, defines: { STYLE: st }, uniforms: { uGuide: { value: new THREE.Vector3(...PIPE_GUIDE[st]) }, map: { value: matTex(file, '#8f8b82') }, nmap: { value: matNor(file) }, wood: { value: matTex('traverse.jpg', '#6a4c30') }, uWin: four(q.LY.win, w => [w[0] * q.len, w[1], w[2], w[3]]), uSta: four(q.LY.sta, w => [w[0] * q.len, 0, w[1], 1]), uM: { value: new THREE.Vector4(tr.sy[a] + tr.pr[a], tr.pr[a], tr.sy[b] + tr.pr[b], tr.pr[b]) }, uSun: { value: new THREE.Vector3(SUNX, SUNY, SUNZ) }, uIn: { value: 0 }, uSky: PIPES.sky, uCar: PIPES.car, uDir: PIPES.dir, uA: A(a, -1), uB: A(b, 1), uLen: { value: new THREE.Vector3(q.len, straight, pipeGrate(q)) }, uTime: WIND, uFogC: SKYU.uFogC, uFog: PIPES.fog },
    vertexShader: 'attribute vec3 aP; attribute vec2 aT; varying vec3 vW, vN; varying float vS, vA, vR; varying vec2 vT;\nvoid main() { vW = position; vN = normal; vT = aT; vS = aP.x; vA = aP.y; vR = aP.z; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: MBVIEW + MBNOISE + SOIL_V + `uniform sampler2D map, nmap, wood; uniform vec3 uSky, uDir[4], uLen, uSun, uGuide; uniform vec4 uCar[4], uA, uB, uM, uWin[4], uSta[4]; uniform vec3 uFogC; uniform vec2 uFog; uniform float uTime, uIn; varying vec3 vW, vN; varying float vS, vA, vR; varying vec2 vT;
float wrapA(float a) { return a - 6.28318 * floor(a / 6.28318 + 0.5); }
float station(float s) { float k = 0.0; for (int i = 0; i < 4; i++) k = max(k, 1.0 - smoothstep(uSta[i].z - 40.0, uSta[i].z + 20.0, abs(s - uSta[i].x))); return k; }
// Les lampes du tuyau. lamp : ce qu'on voit en regardant la paroi au point (s = avancée, a = angle), adouci sur w. glow : la lumière que ce point en reçoit.
#if STYLE == 1
// parking : anneaux de néon bleus et roses, une onde les parcourt
vec3 tint(float k) { return mod(k, 2.0) < 0.5 ? vec3(0.06, 0.62, 1.0) : vec3(1.0, 0.07, 0.5); }
float beat(float k) { return k < 0.5 || k * 336.0 > uLen.x - 90.0 ? 0.0 : 0.62 + 0.38 * sin(k * 1.25 - uTime * 3.4); }
vec3 lamp(float s, float a, float w) { float k = floor(s / 336.0 + 0.5), d = abs(s - k * 336.0), on = smoothstep(0.55, 0.62, abs(a)); vec3 t = tint(k); float k0 = station(s); if (k0 > 0.5) return vec3(1.0, 0.96, 0.88) * 7.0 * (1.0 - smoothstep(0.02, 0.03 + w * 0.01, abs(abs(wrapA(a)) - 2.35))) * step(6.0, abs(mod(s, 150.0) - 75.0)) / (1.0 + w * 0.2); return beat(k) * on * (t * 5.0 * (1.0 - smoothstep(4.0, 6.0 + w, d)) * 6.0 / (6.0 + w) + vec3(1.6) * (1.0 - smoothstep(1.0, 3.5 + w, d)) * 3.0 / (3.0 + w)); }
vec3 glow(float s, float a) { float k = floor(s / 336.0 + 0.5); vec3 c = vec3(0.0); for (int i = -1; i <= 1; i++) { float q = k + float(i), d = abs(s - q * 336.0); c += tint(q) * beat(q) * (0.9 * exp(-d / 34.0) + 0.17 * exp(-d / 120.0)); } float k0 = station(s); return c * (1.0 - 0.85 * k0) + vec3(1.0, 0.95, 0.84) * k0 * (0.5 + 0.5 * smoothstep(-1.0, 0.4, -cos(a)) + 1.6 * exp(-pow((abs(wrapA(a)) - 2.35) / 0.16, 2.0))); }
#elif STYLE == 2
// canyon : hublots de mine, d'un côté puis de l'autre ; quelques-uns grésillent
const float P = 336.0;
float fire(float k) { if ((k + 0.5) * P > uLen.x - 60.0 || k < 0.0) return 0.0; float m = mod(k, 6.0), t = uTime * 1.0; return m == 2.0 ? 0.25 + 0.75 * step(0.42, fract(sin(floor(t * 13.0) * 12.98 + k) * 43758.5)) * step(0.18, fract(t * 0.23 + k * 0.37)) : 0.92 + 0.08 * sin(t * 9.0 + k * 5.0); }
float side(float k) { return mod(k, 2.0) < 0.5 ? 1.92 : -1.92; }
vec3 lamp(float s, float a, float w) { float k = floor(s / P), da = a - side(k); da -= 6.28318 * floor(da / 6.28318 + 0.5); vec2 q = vec2(s - (k + 0.5) * P, da * vR); float d = length(q / vec2(1.45, 1.0)), cage = w > 4.0 ? 0.85 : 1.0 - 0.8 * step(abs(abs(q.x) - 7.0), 1.1) - 0.8 * step(abs(q.y), 1.0); return vec3(1.0, 0.5, 0.16) * fire(k) * 9.0 * max(cage, 0.12) * (1.0 - smoothstep(14.0, 16.0 + w, d)) * 15.0 / (15.0 + w); }
vec3 glow(float s, float a) { float k = floor(s / P), c = 0.0; for (int i = -1; i <= 1; i++) { float q = k + float(i), ds = s - (q + 0.5) * P, h = vR * (1.0 - cos(a - side(q))), d2 = ds * ds + 2.0 * vR * h; c += fire(q) * (h * h * 4.0 * vR * vR / (d2 * d2 + 4.0e6) * 0.1 + 3.2 * exp(-sqrt(d2) / 62.0)); } return vec3(1.0, 0.44, 0.13) * c; }
#elif STYLE == 5
// toboggan : des tronçons de plastique de couleur, que le soleil traverse
vec3 tint(float k) { float m = mod(k, 5.0); return m < 0.5 ? vec3(0.86, 0.07, 0.05) : m < 1.5 ? vec3(0.96, 0.55, 0.03) : m < 2.5 ? vec3(0.06, 0.5, 0.13) : m < 3.5 ? vec3(0.03, 0.26, 0.8) : vec3(0.95, 0.24, 0.02); }
vec3 lamp(float s, float a, float w) { return vec3(0.0); }
vec3 glow(float s, float a) { return vec3(0.0); }
#elif STYLE == 6
// casse : des gyrophares au plafond ; leurs faisceaux orange balaient la tôle
  const float P = 620.0;
float turn(float k) { return uTime * 4.6 + k * 1.9; }
vec3 lamp(float s, float a, float w) { float k = floor(s / P); if (k < 0.0 || (k + 0.5) * P > uLen.x - 60.0) return vec3(0.0); float d = length(vec2(s - (k + 0.5) * P, (3.14159 - abs(a)) * vR)), b = pow(0.5 + 0.5 * cos(turn(k) * 2.0), 3.0); return vec3(1.0, 0.36, 0.03) * (1.2 + 9.0 * b) * (1.0 - smoothstep(13.0, 15.0 + w, d)) * 14.0 / (14.0 + w); }
vec3 glow(float s, float a) { float k = floor(s / P), c = 0.0; for (int i = -1; i <= 1; i++) { float q = k + float(i); if (q < 0.0 || (q + 0.5) * P > uLen.x - 60.0) continue; float ds = s - (q + 0.5) * P, la = vR * sin(a), h = vR * (1.0 + cos(a)), d2 = ds * ds + la * la + h * h, b = abs(cos(atan(la, ds) - turn(q))); c += (1.5 * pow(b, 16.0) * smoothstep(8.0, 70.0, h) + 0.05) / (1.0 + d2 / 52000.0) + 0.5 * exp(-d2 / 1800.0); } return vec3(1.0, 0.4, 0.05) * c; }
#else
vec3 lamp(float s, float a, float w) { return vec3(0.0); }
vec3 glow(float s, float a) { return vec3(0.0); }
#endif
// le fléchage : des chevrons qui pointent vers la sortie, à la distance d de leur ligne ; w : demi-largeur, e : épaisseur. Le loin se fond en une bande unie.
float chev(float s, float d, float gap, float w, float e, float px) { float m = mod(s + abs(d) * 0.85, gap), k = smoothstep(0.0, 1.0 + px, m) * (1.0 - smoothstep(e, e + 1.0 + px, m)); return mix(k, e / gap, smoothstep(gap * 0.2, gap * 0.6, px)) * (1.0 - smoothstep(w, w + 1.5, abs(d))); }
// une vague de lumière les parcourt, plus vite que les voitures : elle file vers la sortie
float wave(float s, float d, float gap) { return pow(0.5 + 0.5 * cos(6.28318 * (floor((s + abs(d) * 0.85) / gap) / 6.0 - uTime * 1.7)), 3.0); }
// la bouche m vue dans la direction r depuis le point p : 1 si le regard sort par là
float mouth(vec4 m, vec2 q, vec3 p, vec3 r, float soft) { vec2 ax = vec2(m.x, m.w), o = m.yz - p.xz; float k = dot(r.xz, ax); if (k < 0.02) return 0.0; float t = dot(o, ax) / k; if (t < 0.0) return 0.0; vec3 h = p + r * t; vec2 l = h.xz - m.yz; float lat = -l.x * ax.y + l.y * ax.x, d = length(vec2(lat, h.y - q.x)); return 1.0 - smoothstep(q.y * (0.98 - soft), q.y * (1.0 + soft), d); }
float barsAt(vec2 p) { return 1.0 - smoothstep(${GRATE_R - 5}.0, ${GRATE_R}.0, length(p) + 9.0 * (mbNoise(p * 0.09) - 0.5)); }
vec3 bend(vec3 n, vec2 u, float f) { vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(u), s1 = dFdy(u); vec3 q1p = cross(q1, n), q0p = cross(n, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float m = max(dot(T, T), dot(B, B)); if (m <= 0.0) return n; vec3 t = texture2D(nmap, u).xyz * 2.0 - 1.0; t.xy *= f; float k = inversesqrt(m); return normalize(mat3(T * k, B * k, n) * t); }
void main() {
  vec3 n = normalize(vN), v = normalize(vW - cameraPosition); float wa = wrapA(vA), lat = wa * vR, up = cos(vA), low = 1.0 - smoothstep(0.0, 1.5, abs(wa));
#if STYLE == 3
  // des trous dans la falaise : on voit la mer au travers
  float sea = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2((vS - uWin[i].x) / uWin[i].z, wrapA(vA - uWin[i].y) / uWin[i].w); float e = length(o) + 0.3 * (mbNoise(vW.xy * 0.021 + vW.z * 0.017) - 0.5) + 0.12 * (mbNoise(vW.xy * 0.09 + vW.z * 0.07) - 0.5); if (e < 1.0) discard; sea += exp(-max(0.0, e - 1.0) * 1.7); }
#endif
  vec2 ru = vec2(vS / 260.0, vA * 0.79577);
#if STYLE == 1
  float k0 = station(vS); vec3 al = pow(texture2D(map, vec2(vS / 306.0, vA * 0.63662)).rgb, vec3(2.2)) * 0.95; n = bend(n, vec2(vS / 306.0, vA * 0.63662), 0.7);
#elif STYLE == 5
  vec3 al = vec3(0.0);
#elif STYLE == 6
  n = bend(n, ru.yx * vec2(1.0, 0.5), 1.2); vec3 al = pow(texture2D(map, ru.yx * vec2(1.0, 0.5)).rgb, vec3(2.2)); al = mix(vec3(dot(al, vec3(0.3, 0.6, 0.1))), al, 0.85) * 1.5;
#else
  n = bend(n, ru, 1.5); vec3 al = pow(texture2D(map, ru).rgb, vec3(2.2)); { float a = mbNoise(vW.xz * 0.011 + vW.y * 0.017) * 0.6 + mbNoise(vW.xz * 0.043 - vW.y * 0.05) * 0.4; al *= 0.45 + 1.1 * a; }
  #if STYLE == 2
  al *= vec3(0.98, 0.82, 0.7);
  #elif STYLE == 3
  al = mix(vec3(dot(al, vec3(0.33))), al, 0.5) * vec3(1.16, 1.06, 0.92);
  #else
  al = dot(al, vec3(0.33)) * vec3(0.92, 0.56, 0.31);
  #endif
#endif
  float big = soilN(vec2(vS * 1.7, lat * 2.3)), fine = soilN(vec2(vS * 9.0 + 40.0, lat * 11.0));
  // joints entre les tronçons, coulures sombres, dépôt verdâtre au-dessus de l'eau
  float j = abs(mod(vS, 168.0) - 84.0);
#if STYLE == 1
  float joint = smoothstep(80.0, 83.0, j); al *= 1.0 - 0.72 * joint; al *= 0.78 + 0.22 * big;
  float drip = smoothstep(0.1, 0.9, soilN(vec2(vS * 22.0, 3.0))) * smoothstep(-0.9, 0.5, -up); al *= 1.0 - 0.45 * drip * (1.0 - k0);
  { vec2 g = vec2(mod(vS, 30.0), mod(lat + 1000.0, 20.0)); float gr = max(1.0 - smoothstep(0.7, 1.3, min(g.x, 30.0 - g.x)), 1.0 - smoothstep(0.7, 1.3, min(g.y, 20.0 - g.y))), h = mbRnd(floor(vec2(vS / 30.0, (lat + 1000.0) / 20.0))), bd = step(abs(abs(wa) - 1.28), 0.07); al = mix(al, mix(mix(vec3(0.72, 0.71, 0.66) * (0.9 + 0.14 * h), vec3(0.02, 0.12, 0.34), bd), vec3(0.2), 0.7 * gr), k0 * step(0.72, abs(wa))); }      // stations : faïence blanche, liseré bleu
  al *= 1.0 - 0.6 * (1.0 - smoothstep(2.0, 4.0, abs(abs(lat) - 34.0)));      // gorges des rails
#elif STYLE == 2
  // cadres de bois, petite voie ferrée, filons d'or
  { float w = 1.0 - smoothstep(12.5, 13.5, j); vec3 b = pow(texture2D(wood, vec2(j / 90.0 + floor(vS / 168.0) * 0.37, lat / 260.0)).rgb, vec3(2.2)) * vec3(1.5, 1.2, 0.95); al = mix(al * (1.0 - 0.6 * (1.0 - smoothstep(13.0, 34.0, j)) * step(0.5, abs(wa))), b * (0.5 + 0.5 * smoothstep(13.0, 9.0, j)), w * step(0.5, abs(wa)));
    float t = abs(mod(vS, 44.0) - 22.0); al = mix(al, pow(texture2D(wood, vec2(t / 90.0, lat / 200.0)).rgb, vec3(2.2)) * vec3(0.9, 0.72, 0.56), (1.0 - smoothstep(6.0, 7.0, t)) * (1.0 - smoothstep(50.0, 52.0, abs(lat)))); al = mix(al, vec3(0.34, 0.3, 0.28), 1.0 - smoothstep(2.4, 3.2, abs(abs(lat) - 30.0))); }
#elif STYLE == 4
  // racines qui courent au plafond, cailloux pris dans la terre
  float root = 0.0; { vec2 g = vec2(vS * 0.0052, vA * 1.5); float a = mbNoise(g * vec2(1.0, 2.2) + 0.5 * mbNoise(g * 4.0)), b = mbNoise(g * vec2(2.1, 4.1) + 9.0), m = smoothstep(0.35, -0.35, up + 0.3 * fine); root = max(1.0 - smoothstep(0.014, 0.03, abs(a - 0.5)), 0.8 * (1.0 - smoothstep(0.012, 0.026, abs(b - 0.5)))) * m; al *= 1.0 - 0.5 * max(1.0 - smoothstep(0.02, 0.075, abs(a - 0.47)), 0.0) * m; al = mix(al, vec3(0.34, 0.2, 0.1) * (0.6 + 0.8 * mbNoise(vec2(vS * 0.4, lat * 0.1))), root); }
#elif STYLE == 6
  al *= 0.8 + 0.3 * big; al *= 1.0 - 0.7 * smoothstep(78.0, 83.0, j);
#endif
  float wet = 1.0 - smoothstep(0.055, 0.12, abs(wa + 0.022 * big) + 0.016 * fine + 0.012 * soilN(vec2(vS * 31.0, lat * 4.0))), damp = 1.0 - smoothstep(0.2, 0.85, abs(wa) + 0.08 * big);
#if STYLE == 5
  wet = damp = 0.0;
#elif STYLE == 4
  wet *= 0.25; damp *= 0.4;
#elif STYLE == 3
  wet = 1.0 - smoothstep(0.1, 0.34, abs(wa) + 0.09 * big);
#endif
  al *= mix(1.0, 0.55, damp) * mix(1.0, 0.62, wet);
  // lumière du jour qui entre par les bouts ; le plafond en reçoit moins que le bas
  float ea = exp(-max(vS, 0.0) / ${PIPES.fall}.0), eb = exp(-max(uLen.x - vS, 0.0) / ${PIPES.fall}.0); vec3 li = uSky * ((ea + eb) * (0.5 + 0.3 * up) + 0.0035);
  float gs = uLen.x / (uLen.z + 1.0); vec2 g = vec2(vS - gs * clamp(floor(vS / gs + 0.5), 1.0, max(uLen.z, 1.0)), sin(vA) * vR); float hole = 0.0; vec3 day = uSky;
#if STYLE == 4
  day *= vec3(0.72, 1.0, 0.5) * (0.8 + 0.2 * sin(uTime * 1.3 + g.y * 0.05));      // la lumière traverse les feuilles
#endif
  li += glow(vS, vA);
#if STYLE == 4
  li += uSky * vec3(0.056, 0.047, 0.032);
#endif
#if STYLE == 3
  li += uSky * vec3(1.05, 1.0, 0.9) * sea * 0.55;
  { float b = 0.0; for (int i = 0; i < 4; i++) { float d = (vS - uWin[i].x) / 430.0; b += exp(-d * d) * (0.35 + 0.65 * smoothstep(-0.6, 1.0, -cos(vA - uWin[i].y))); } vec2 q = vec2(vS, lat) * 0.021; float w = mbNoise(q + 0.7 * mbNoise(q * 1.7 + uTime * 0.35) + uTime * 0.11), c = pow(1.0 - min(1.0, abs(w - 0.5) * 5.0), 3.0);      // le jour de la grande salle, et les reflets de l eau qui dansent sur la roche
    li += uSky * b * (vec3(0.17, 0.18, 0.165) + vec3(0.1, 0.24, 0.24) * c) + uSky * vec3(0.05, 0.062, 0.064); }
#endif
  if (uLen.z > 0.5) { if (up < -0.2) hole = barsAt(g); else li += day * 2.1 * barsAt(g * 0.86) * max(up, 0.0); li += day * exp(-g.x * g.x / 26000.0) * (0.05 + 0.17 * smoothstep(-1.0, 1.0, up)); }
  li += uGuide * 0.085 * exp(-abs(abs(lat) - 54.0) / 46.0); float shade = 1.0;      // les filets éclairent un peu la paroi
  // phares : un cône chaud devant chaque voiture, et l'ombre de la caisse
  for (int i = 0; i < 4; i++) { if (uCar[i].w < 0.01) continue; vec3 d = vW - uCar[i].xyz; float l = length(d); if (l > 1500.0) continue; d /= max(l, 1.0); float c = dot(d, uDir[i]);
    li += vec3(1.0, 0.86, 0.62) * uCar[i].w * (smoothstep(0.74, 0.985, c) * (STYLE > 0 ? 5.0 : 7.5) / (1.0 + l * l / 30000.0) * (0.35 + 0.65 * max(0.0, dot(n, -d))) + 0.16 * exp(-l / 90.0));
    vec2 q = vec2(dot(vW.xz - uCar[i].xz, uDir[i].xz), dot(vW.xz - uCar[i].xz, vec2(-uDir[i].z, uDir[i].x))) / vec2(60.0, 44.0); if (vW.y < uCar[i].y + 40.0) shade *= 1.0 - 0.72 * (1.0 - smoothstep(0.45, 1.15, length(q))); } li *= shade;
  vec3 c = al * li;
  // l'eau du fond et le béton mouillé renvoient la lumière de la sortie
  float rip = 0.035 * sin(vS * 0.11 - uTime * 5.0 + 2.0 * sin(lat * 0.21)) + 0.03 * sin(vS * 0.27 + lat * 0.4 - uTime * 7.0); rip /= 1.0 + distance(vW, cameraPosition) / 260.0; vec3 nw = normalize(n + vec3(rip, 0.0, rip * 0.7) * wet + vec3(0.03 * fine, 0.0, 0.03 * big) * (1.0 - wet)), r = reflect(v, nw);
  float f = 0.05 + 0.95 * pow(clamp(1.0 + dot(v, nw), 0.0, 1.0), 4.0), rough = mix(0.5, 0.06, wet), see = mix(0.16, 1.0, uLen.y);
  float m = mouth(uA, uM.xy, vW, r, rough) * mix(ea, 1.0, see) + mouth(uB, uM.zw, vW, r, rough) * mix(eb, 1.0, see); c += uSky * 1.7 * m * f * max(wet, 0.5 * damp + 0.05) * (1.0 - 0.72 * smoothstep(500.0, 1500.0, min(vS, uLen.x - vS)));
#if STYLE == 1 || STYLE == 2 || STYLE == 6
  // les lampes se reflètent dans l'eau du fond et, plus floues, sur le béton humide : on suit le rayon jusqu'à la paroi d'en face
  { vec2 sd = vec2(-vT.y, vT.x), p = vR * vec2(sin(vA), -cos(vA)), e = vec2(dot(r.xz, sd), r.y); float t = -2.0 * dot(p, e) / max(dot(e, e), 0.02); vec2 h = p + e * t; vec3 q = lamp(vS + t * dot(r.xz, vT), atan(h.x, -h.y), 9.0 + abs(t) * mix(0.2, 0.05, wet)); c += q * f * max(wet, 0.42 * damp + 0.1) * step(0.0, t); }
#endif
  c += lamp(vS, vA, 0.0);
#if STYLE == 5
  { float k = floor(vS / 260.0), e = min(mod(vS, 260.0), 260.0 - mod(vS, 260.0)), su = max(0.0, dot(-normalize(vN), uSun)), sw = mbNoise(vec2(vS * 0.02, lat * 0.011)), sc = smoothstep(0.62, 0.7, mbNoise(vec2(vS * 0.018, lat * 0.9))) * (1.0 - smoothstep(0.35, 0.8, abs(wa))); vec3 t = tint(k);
    c = t * uSky * (0.34 + 0.95 * su * su + 0.16 * up + 0.1 * sw) + t * li * 0.35; c += vec3(1.0) * uSky * (0.02 + 0.05 * sc); c *= 1.0 - 0.72 * (1.0 - smoothstep(3.0, 5.5, e)); c *= 1.0 - 0.35 * (1.0 - smoothstep(5.0, 22.0, e));
    float bo = length(vec2(e - 12.0, mod(lat + 800.0, 62.0) - 31.0)); c = mix(c, vec3(0.5) * uSky, 0.8 * (1.0 - smoothstep(2.6, 3.8, bo))); float fr = pow(clamp(1.0 + dot(v, nw), 0.0, 1.0), 4.0); c += uSky * fr * (0.1 + 0.5 * (ea + eb)); }
#endif
  // la piste au fond du tunnel : deux filets de lumière et de grands chevrons ; sur les parois et au plafond, des chevrons plus petits
  { float px = fwidth(vS), ql = fwidth(vA) * vR, sec = floor(wa / 1.0472 + 0.5), dw = (wa - sec * 1.0472) * vR, road = chev(vS, lat, 150.0, 36.0, 24.0, px), side = abs(sec) > 0.5 ? chev(vS, dw, 200.0, 27.0, 19.0, px) : 0.0, edge = 1.0 - smoothstep(2.4, 3.6 + ql, abs(abs(lat) - 54.0)), far = smoothstep(20.0, 110.0, px);
    float g = (road * (0.34 + 1.1 * mix(wave(vS, lat, 150.0), 0.31, far)) + side * (0.24 + 0.75 * mix(wave(vS, dw, 200.0), 0.31, far)) + edge * 0.5) * (0.45 + 0.55 * shade);
  #if STYLE == 5
    c *= 1.0 - 0.2 * (1.0 - smoothstep(52.0, 54.0, abs(lat))); c = mix(c, uGuide * uSky, clamp(g * 1.15, 0.0, 0.95));
  #else
    c = c * (1.0 - 0.8 * min(1.0, g * 1.7)) + uGuide * g;      // la peinture couvre la paroi : elle se lit aussi en pleine lumière
  #endif
  }
  c = mix(c, day * 2.4, hole); c = mbView(c);
  // brume : seulement sur le trajet du regard à l'air libre, jusqu'à la bouche la plus proche ; rien quand on regarde de l'intérieur
  float out0 = uIn > 0.5 ? 0.0 : min(distance(vW, cameraPosition), min(distance(cameraPosition.xz, uA.yz), distance(cameraPosition.xz, uB.yz)));
  gl_FragColor = vec4(mix(c, uFogC, smoothstep(uFog.x, uFog.y, out0)), 1.0);
}` });
}
/* Un tronçon de paroi, des points k0 à k1 : angles de a0 à a1 (0 = en bas), m facettes. aP = (avancée, angle, rayon) ; aT = direction. Dans la roche, le haut de la paroi se creuse un peu. */
function pipeSkin(tr, q, k0, k1, a0, a1, m) {
  const P = [], Q = [], T = [], U = [], I = [], st = pipeStyle(tr, q), dig = st === 2 || st === 3 || st === 4 ? 16 : 0, W = m + 1; let n = 0;
  for (let k = k0; ; k = Math.min(k1, k + 3), n++) {
    const i = (q.i0 + k) % tr.N, R = tr.pr[i], tx = tr.tx[i], tz = tr.tz[i], y = tr.sy[i] + R + 1.3, s = k / q.n * q.len, end = Math.min(1, Math.min(k, q.n - k) / 20);
    for (let j = 0; j <= m; j++) { const a = a0 + (a1 - a0) * j / m, sn = Math.sin(a), cs = Math.cos(a), b = Math.abs(Math.atan2(sn, cs)), r = R + (dig ? dig * end * Math.min(1, Math.max(0, (b - .8) * 1.6)) * bossN(s / 62, a * 2.2, j === m ? 5 : 5) : 0); P.push(tr.sx[i] - tz * sn * r, y - cs * r, tr.sz[i] + tx * sn * r); Q.push(tz * sn, cs, -tx * sn); T.push(tx, tz); U.push(s, a, R); }
    if (n) for (let j = 0; j < m; j++) { const e = n * W + j, f = e - W; I.push(f, f + 1, e + 1, f, e + 1, e); } if (k >= k1) break;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aP', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I); return g;
}
const pipeCon = o => real('beton.jpg', '#a9a49a', Object.assign({ side: THREE.DoubleSide, shadowSide: THREE.BackSide }, o));
/* Les accélérateurs accrochés aux parois : une tôle cintrée où défilent des flèches lumineuses. */
function pipePads(tr, q) {
  if (!q.pads.length) return; const pos = [], uv = [], T = [], idx = []; q.pads.forEach((p, n) => { const b = pos.length / 3, L = 52, m = 8; for (let k = 0; k <= m; k++) for (let j = 0; j <= m; j++) { tubeAt(tr, q, p.u + (k / m * 2 - 1) * L); const a = p.ph + (j / m * 2 - 1) * 46 / TB.R, r = TB.R - 1.6, s = Math.sin(a) * r; pos.push(TB.x - TB.tz * s, TB.y + TB.R + 1.3 - Math.cos(a) * r, TB.z + TB.tx * s); uv.push(j / m, k / m); T.push(n); if (k < m && j < m) { const i = b + k * (m + 1) + j; idx.push(i, i + 1, i + m + 2, i, i + m + 2, i + m + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aN', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(idx);
  const o = own(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: WIND, uCol: { value: new THREE.Color(...(pipeStyle(tr, q) === 1 ? [.1, 1.5, 2.2] : [2.4, 1.15, .1])) } }, vertexShader: 'attribute float aN; varying vec2 vUv; varying float vN;\nvoid main() { vUv = uv; vN = aN; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: MBVIEW + MBNOISE + `uniform float uTime; uniform vec3 uCol; varying vec2 vUv; varying float vN;
void main() {
  vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y); float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.1), n = mbNoise(vUv * vec2(60.0, 9.0) + vN * 7.0), k = p.y * 3.0 + (1.0 - abs(p.x)) * -0.75 + 0.75, row = floor(k), f = fract(k);
  float ch = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.4, 0.45, f)) * (1.0 - smoothstep(0.7, 0.74, abs(p.x))) * step(0.06, e), run = 0.3 + 0.95 * pow(0.5 + 0.5 * cos(6.28318 * (uTime * 1.5 - row / 3.0)), 3.0);
  vec3 c = vec3(0.035, 0.036, 0.04) * (0.7 + 0.6 * n) + uCol * (0.07 + 0.05 * n) * smoothstep(0.0, 0.05, e); c = mix(c, vec3(0.012), 1.0 - smoothstep(0.02, 0.032, e)); c += uCol * ch * run * (0.75 + 0.25 * mbNoise(vUv * 90.0)); gl_FragColor = vec4(mbView(c), 1.0);
}` })), false); o.frustumCulled = false; worldGroup.add(o); PIPES.top.push(o);
}
function buildPipes(tr) {
  PIPES.top = []; PIPES.cut = []; PIPES.mats = [];      // sous un tuyau, la route s'enfonce : elle ne doit pas dépasser du béton
  worldGroup.traverse(o => { const A = o.geometry && o.geometry.attributes, u = A && A.aRut, p = A && A.position; if (!u || !tr.pipes.length) return; let hit = false; for (let k = 0; k < p.count; k++) if (tr.pipe[(Math.round(u.getY(k) * tr.N) % tr.N + tr.N) % tr.N] >= 1) { p.setY(k, p.getY(k) - 9); hit = true; } if (hit) p.needsUpdate = true; });
  const N = tr.N, step = tr.L / N, lot = 96, half = Math.PI * .56, add = (g, m, cast) => { const o = own(new THREE.Mesh(g, m), cast); worldGroup.add(o); return o; };
  for (const q of tr.pipes) {
    const st = pipeStyle(tr, q), mat = PIPES.mats[PIPES.mats.push(pipeMat(tr, q)) - 1];
    for (let k = 0; k < q.n; k += lot) { const k1 = q.n - k < lot * 1.4 ? q.n : k + lot; add(pipeSkin(tr, q, k, k1, -half, half, 22), mat, false); PIPES.top.push(add(pipeSkin(tr, q, k, k1, half, TAU - half, 18), mat, false)); if (k1 === q.n) break; }
    // évasement : le sol se relève peu à peu en gouttière, entre deux murets
    const e0 = q.i0, e1 = (q.i0 + q.n) % N; for (const [i0, n] of [[(e0 - q.lip + N) % N, q.lip], [e1, q.lip]]) add(ribbon(tr, i0, n, i => {
      const e = tr.pipe[i], h = tr.half[i], R = tr.pr[i], k = Math.min(1, e * 5), C = [[-h - 24, -3, -(h + 60) / 306], [-h - 22, e * pipeDip(h, R) * .97 + 13 * k, -(h + 22) / 306], [-h - 3, e * pipeDip(h, R) * .97 + 15 * k, -(h + 4) / 306]]; for (let j = 0; j <= 18; j++) { const w = h * (j / 9 - 1); C.push([w, e * pipeDip(w, R) + 1.3 - (1 - k) * .4, w / 306]); } C.push([h + 3, e * pipeDip(h, R) * .97 + 15 * k, (h + 4) / 306], [h + 22, e * pipeDip(h, R) * .97 + 13 * k, (h + 22) / 306], [h + 24, -3, (h + 60) / 306]); return C; }, 306), lipMat(tr, q), false).renderOrder = -1;
    pipePads(tr, q); if (st === 5) slideShell(tr, q); else { portal(tr, q, e0, -1); portal(tr, q, e1, 1); pipeCut(tr, q); }
    for (let k = 1, m = pipeGrate(q); k <= m; k++) {      // les trous du terrier : un rai de lumière poussiéreux
      const i = (q.i0 + Math.round(q.n * k / (m + 1))) % N, R = tr.pr[i], cone = new THREE.Mesh(new THREE.CylinderGeometry(GRATE_R - 3, GRATE_R + 9, 2 * R - 6, 28, 1, true), new THREE.ShaderMaterial({ uniforms: { uSky: { value: PIPES.sky.value.clone().multiply(new THREE.Color(.5, .56, .4)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN, vP; varying float vY;\nvoid main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; vY = uv.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'uniform vec3 uSky; varying vec3 vN, vP; varying float vY;\nvoid main() { float e = abs(dot(normalize(vN.xz), normalize(cameraPosition.xz - vP.xz))); gl_FragColor = vec4(uSky * (0.05 + 0.11 * vY) * e * e, 1.0); }' })); cone.position.set(tr.sx[i], tr.sy[i] + R, tr.sz[i]); cone.userData.own = true; cone.renderOrder = 5; worldGroup.add(cone); PIPES.top.push(cone);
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
    const v = c.vis; c.shade = c.tube ? pipeLum(tr, c.tube.q, clamp(c.tube.u, 0, c.tube.q.len)) : darkAt(tr, c.x, c.z, c.y + 20); if (v && v.modelMat) { const s = (.15 + .85 * c.shade) * (c.y - c.gy < 420 && !c.tube ? woodShade(tr, c.x, c.z) : 1); v.modelMat.userData.u.uShade.value = v.wheelMat.userData.u.uShade.value = s; }
    if (n < 4 && (tr.pipes.length || tr.caves.length)) { const lit = c.dead > 0 ? 0 : clamp((.8 - c.shade) * 2.4, 0, 1), V = PIPES.car.value[n], D = PIPES.dir.value[n]; if (c.tube && v) { _p.set(30, 19, 0).applyQuaternion(v.root.quaternion).add(v.root.position); V.set(_p.x, _p.y, _p.z, lit); D.set(1, -.07, 0).applyQuaternion(v.root.quaternion).normalize(); } else { V.set(c.x + Math.cos(c.a) * 30, c.y + 19, c.z + Math.sin(c.a) * 30, lit); D.set(Math.cos(c.a), -.07, Math.sin(c.a)).normalize(); } n++; }
  }
  for (; n < 4; n++) PIPES.car.value[n].w = 0; syncLamps(); PIPES.fog.value.set(scene.fog.near, scene.fog.far); let k = 0; if (gstate === 'race') for (const c of cars) if (c.human && c.dead <= 0) k = Math.max(k, 1 - c.shade); pipeEcho(clamp(k * 1.25 - .15, 0, 1));
}
/* Dans le tuyau, tous les sons résonnent : deux échos courts qui se renvoient le bruit. */
function pipeEcho(k) {
  if (!actx || (!PIPES.echo && k < .02)) return; if (!PIPES.echo) { const E = PIPES.echo = { g: actx.createGain(), on: false, ins: [], t: 0 }; E.g.gain.value = 0; E.g.connect(worldLP); for (const s of [.061, .097]) { const d = actx.createDelay(.3), f = actx.createBiquadFilter(), b = actx.createGain(); d.delayTime.value = s; f.type = 'lowpass'; f.frequency.value = 1700; f.Q.value = 1.1; b.gain.value = .56; d.connect(f); f.connect(b); b.connect(d); f.connect(E.g); E.ins.push(d); } }
  const E = PIPES.echo, t = actx.currentTime; if (k > .02) { E.t = t; if (!E.on) { E.on = true; for (const d of E.ins) masterGain.connect(d); } } else if (E.on && t - E.t > 1.5) { E.on = false; for (const d of E.ins) masterGain.disconnect(d); } if (E.on) E.g.gain.setTargetAtTime(.5 * k, t, .08);
}
/* Vue de dessus : la galerie s'ouvre en coupe (plafond enlevé, terrain fendu au-dessus d'elle, voir collines.js) pour qu'on voie toujours les voitures. inside : la caméra est dans la galerie. */
function openPipes(on, cam, cut) {
  for (const o of PIPES.top) o.visible = !on; for (const o of PIPES.cut) o.visible = !!cut; HILL.cut.value = cut ? 1 : 0; const inside = !on && !!cam && !!track && track.pipes.length > 0 && pipeShade(track, cam.x, cam.z, cam.y) < 1; for (const m of PIPES.mats) { m.side = on ? THREE.FrontSide : THREE.DoubleSide; if (m.uniforms.uIn.value !== +inside) { m.uniforms.uIn.value = +inside; m.uniformsNeedUpdate = true; } }
}
/* La caméra ne traverse jamais la paroi : elle reste dans la galerie, à distance de la roche. */
function pipeCam(tr, p, near) {
  if (!tr.pipes.length) return; const N = tr.N; let b = 1e18, bi = near; for (let k = -70; k <= 10; k += 2) { const i = ((near + k) % N + N) % N, d = (tr.sx[i] - p.x) ** 2 + (tr.sz[i] - p.z) ** 2; if (d < b) { b = d; bi = i; } }
  const e = tr.pipe[bi]; if (e <= 0) return; const R = tr.pr[bi], lat = -(p.x - tr.sx[bi]) * tr.tz[bi] + (p.z - tr.sz[bi]) * tr.tx[bi], h = p.y - tr.sy[bi] - R, r = Math.hypot(lat, h), max = R - 34 + (1 - e) * 500; if (r <= max) return;
  const k = max / r; p.x += tr.tz[bi] * lat * (1 - k); p.z -= tr.tx[bi] * lat * (1 - k); p.y = tr.sy[bi] + R + h * k;
}
