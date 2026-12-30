'use strict';
/* Les vrais lieux. Chaque décor a été photographié à 360° (photos libres de droits CC0, bibliothèque Poly Haven) : l'image sert de ciel et d'horizon, et sa lumière mesurée éclaire le jeu.
   az, el : direction du soleil en degrés (0 = +x, 90 = +z) et hauteur ; sun : sa force par couleur ; sh : lumière du ciel et des alentours dans chaque direction (harmoniques sphériques) ;
   E : lumière totale reçue par un sol à plat ; sol : clarté du sol sur la photo. Table calculée à partir des images. */
const LIEU = [{"az":-71.6,"el":37,"sun":[1.9956,2.0486,1.8322],"sh":[[1.4301,1.4916,1.8728],[-0.6488,-0.244,0.3373],[0.0618,0.0126,-0.036],[0.0247,0.0615,0.1219],[0.1264,0.1493,0.1961],[-0.4188,-0.4275,-0.4681],[0.2317,0.3079,0.4017],[-0.1519,-0.1923,-0.265],[0.0634,0.0896,0.0961]],"E":[1.3736,1.5457,1.7087],"sol":[0.6034,0.4787,0.4063]},{"az":-139.0,"el":64.3,"sun":[1.9057,1.9286,2.0129],"sh":[[0.7175,1.2296,1.2522],[-0.0385,0.1057,0.8973],[-0.0612,-0.0864,-0.172],[0.0011,-0.0163,-0.1139],[-0.1532,-0.2266,-0.2398],[-0.1323,-0.1988,-0.2558],[-0.041,-0.0932,-0.149],[0.0661,0.1053,0.1365],[-0.0371,-0.1015,-0.0936]],"E":[1.9143,2.1445,2.4899],"sol":[0.1054,0.1365,0.0686]},{"az":-139.0,"el":46.4,"sun":[1.8606,1.8667,1.8605],"sh":[[1.488,1.1363,1.2041],[-0.991,-0.4131,0.3539],[0.0835,0.0243,-0.0825],[0.1681,0.0172,-0.1708],[-0.193,-0.1715,-0.22],[-0.1315,-0.1409,-0.1891],[-0.0159,0.0152,0.0489],[0.0749,0.0522,0.0293],[0.0011,0.0478,0.0817]],"E":[1.4481,1.5329,1.7946],"sol":[0.6099,0.3868,0.1897]},{"az":-139.0,"el":37,"sun":[2.3926,2.2232,1.7508],"sh":[[1.2597,1.3831,1.3513],[0.1567,0.375,0.5884],[-0.2674,-0.3152,-0.3023],[-0.2961,-0.354,-0.3474],[-0.3787,-0.42,-0.3857],[-0.3236,-0.3583,-0.3273],[0.0509,0.0571,0.0469],[0.3384,0.3624,0.3163],[0.2165,0.2183,0.1679]],"E":[1.82,1.8264,1.613],"sol":[0.3388,0.2967,0.2185]},{"az":-139.0,"el":37,"sun":[2.9537,2.86,2.6172],"sh":[[1.1179,1.1927,1.2288],[0.7111,0.7459,1.0162],[-0.4325,-0.4118,-0.3443],[-0.4371,-0.4184,-0.3345],[-0.4844,-0.4595,-0.3994],[-0.4533,-0.4396,-0.3928],[0.0641,0.0636,0.0377],[0.3742,0.3615,0.3029],[0.0945,0.0982,0.0411]],"E":[2.3183,2.2943,2.2589],"sol":[0.114,0.1307,0.0316]},{"az":-128.0,"el":47.9,"sun":[1.98,1.84,1.56],"sh":[[1.1222,1.1075,1.184],[0.0793,0.2802,0.6087],[-0.1389,-0.1807,-0.2478],[-0.1199,-0.1595,-0.2232],[-0.1539,-0.2027,-0.2837],[-0.1884,-0.237,-0.3171],[-0.0161,-0.0361,-0.0652],[0.0655,0.0894,0.1361],[-0.124,-0.1652,-0.2239]],"E":[1.8261,1.794,1.7312],"sol":[0.52,0.43,0.31]}];
let SUNX = -.376, SUNY = .865, SUNZ = -.324, skyLight = null;
/* Règle le soleil et la lumière du ciel selon le lieu et le temps qu'il fait : sous les nuages, moins de soleil et une lumière grise qui vient de partout. */
function setSun(th, i) {
  const L = LIEU[i], W = WX.w, a = L.az * Math.PI / 180, e = L.el * Math.PI / 180; SUNX = Math.cos(e) * Math.cos(a); SUNY = Math.sin(e); SUNZ = Math.cos(e) * Math.sin(a);
  const k = Math.max(...L.sun), T = W.sunT || [1, 1, 1]; sunLight.intensity = k * W.sun; sunLight.color.setRGB(L.sun[0] / k * T[0], L.sun[1] / k * T[1], L.sun[2] / k * T[2]);
  if (!skyLight) scene.add(skyLight = new THREE.LightProbe()); const m = (L.sh[0][0] + L.sh[0][1] + L.sh[0][2]) / 3, H = W.hue, g = W.gris;
  skyLight.sh.coefficients.forEach((v, n) => { const q = L.sh[n], t = n === 0 ? m : n === 1 ? m * .3 : 0, f = c => (q[c] + (t - q[c]) * g) * H[c] * W.sky; v.set(f(0), f(1), f(2)); }); skyLight.intensity = th.fill || 1;
}
/* Le ciel et l'horizon : la photo occupe toute la largeur du regard ; en hauteur, elle va de 15° sous l'horizon à 42°, puis se resserre jusqu'au zénith.
   Par mauvais temps, un vrai ciel de nuages remplace le bleu (les arbres, les collines et les maisons de la photo restent), et la brume mange l'horizon. */
const SKYU = { uSky: { value: null }, uOver: { value: null }, uGris: { value: 0 }, uSkyT: { value: new THREE.Color(1, 1, 1) }, uLand: { value: new THREE.Vector4(1, 1, 1, 0) }, uFogC: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: new THREE.Vector2(0, 8) }, uFlash: { value: 0 } };
const SKYFN = `uniform sampler2D uSky, uOver; uniform float uGris, uFlash; uniform vec3 uSkyT, uFogC; uniform vec4 uLand; uniform vec2 uHaze;
vec3 mbSky(vec3 d) {
  float e = degrees(asin(clamp(d.y, -1.0, 1.0))), v = e < 42.0 ? (e + 15.0) / 57.0 * 0.72 : 0.72 + (e - 42.0) / 48.0 * 0.28, x = atan(d.z, d.x) * 0.15915494 + 0.5; vec3 c = texture2D(uSky, vec2(x, clamp(v, 0.001, 0.999))).rgb;
  float l = dot(c, vec3(0.3, 0.6, 0.1)), sky = smoothstep(-0.06, 0.05, c.b - c.r) * smoothstep(0.3, 0.46, l); sky = max(sky, smoothstep(20.0, 30.0, e)) * smoothstep(-0.6, 1.0, e);
  if (uLand.w < 0.0) c = mix(c, mix(vec3(1.32, 1.0, 0.42), vec3(1.34, 0.78, 0.36), 0.5 + 0.5 * sin(x * 190.0)) * l, -uLand.w * (1.0 - sky) * smoothstep(-0.04, 0.05, c.g - max(c.r, c.b)));
  if (uGris > 0.0) c = mix(c * mix(vec3(1.0), uLand.rgb, 1.0 - sky), texture2D(uOver, vec2(x, clamp(e / 90.0, 0.004, 0.996))).rgb * uSkyT, sky * uGris);
  if (uLand.w > 0.0) c = mix(c, vec3(0.86, 0.89, 0.93), uLand.w * (1.0 - sky) * smoothstep(3.0, -2.0, e) * 0.9);
  c = mix(c, uFogC, clamp(uHaze.x * exp(-max(e, 0.0) / uHaze.y), 0.0, 1.0)); return c + uFlash * vec3(0.5, 0.54, 0.62) * (0.4 + 0.6 * smoothstep(-0.2, 0.9, sin(x * 9.0 + 1.0)));
}
`;
function skyMat() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: SKYU, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKYFN + 'varying vec3 vD;\nvoid main() { gl_FragColor = vec4(mbSky(normalize(vD)), 1.0); }' });
}
/* Reflets : la même photo, petite, avec toute sa dynamique (les nuages restent plus lumineux que le blanc). Rangée au format RGBE que Three.js sait flouter. */
function envData(im) {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H * 4), T = new Float32Array(256); for (let i = 0; i < 256; i++) T[i] = Math.pow(i / 255, 3) * 8;
  for (let y = 0; y < H; y++) for (let k = 0; k < W; k++) { const s = (y * W + k) * 4, q = ((H - 1 - y) * W + k) * 4, r = T[d[s]], g = T[d[s + 1]], b = T[d[s + 2]], m = Math.max(r, g, b); if (m < 1e-5) continue; const e = Math.ceil(Math.log2(m) + 1e-6), f = 255 / Math.pow(2, e); o[q] = r * f; o[q + 1] = g * f; o[q + 2] = b * f; o[q + 3] = e + 128; }
  const t = new THREE.DataTexture(o, W, H, THREE.RGBEFormat, THREE.UnsignedByteType); t.encoding = THREE.RGBEEncoding; t.minFilter = t.magFilter = THREE.NearestFilter; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; return t;
}
