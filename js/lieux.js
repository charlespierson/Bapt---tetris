'use strict';
/* Les vrais lieux. Chaque décor a été photographié à 360° (photos libres de droits CC0, bibliothèque Poly Haven) : l'image sert de ciel et d'horizon, et sa lumière mesurée éclaire le jeu.
   az, el : direction du soleil en degrés (0 = +x, 90 = +z) et hauteur ; sun : sa force par couleur ; sh : lumière du ciel et des alentours dans chaque direction (harmoniques sphériques) ;
   E : lumière totale reçue par un sol à plat ; sol : clarté du sol sur la photo. Table calculée à partir des images. */
const LIEU = [{"az":-71.6,"el":37,"sun":[1.9956,2.0486,1.8322],"sh":[[1.4301,1.4916,1.8728],[-0.6488,-0.244,0.3373],[0.0618,0.0126,-0.036],[0.0247,0.0615,0.1219],[0.1264,0.1493,0.1961],[-0.4188,-0.4275,-0.4681],[0.2317,0.3079,0.4017],[-0.1519,-0.1923,-0.265],[0.0634,0.0896,0.0961]],"E":[1.3736,1.5457,1.7087],"sol":[0.6034,0.4787,0.4063]},{"az":-139.0,"el":64.3,"sun":[1.9057,1.9286,2.0129],"sh":[[0.7175,1.2296,1.2522],[-0.0385,0.1057,0.8973],[-0.0612,-0.0864,-0.172],[0.0011,-0.0163,-0.1139],[-0.1532,-0.2266,-0.2398],[-0.1323,-0.1988,-0.2558],[-0.041,-0.0932,-0.149],[0.0661,0.1053,0.1365],[-0.0371,-0.1015,-0.0936]],"E":[1.9143,2.1445,2.4899],"sol":[0.1054,0.1365,0.0686]},{"az":-139.0,"el":46.4,"sun":[1.8606,1.8667,1.8605],"sh":[[1.488,1.1363,1.2041],[-0.991,-0.4131,0.3539],[0.0835,0.0243,-0.0825],[0.1681,0.0172,-0.1708],[-0.193,-0.1715,-0.22],[-0.1315,-0.1409,-0.1891],[-0.0159,0.0152,0.0489],[0.0749,0.0522,0.0293],[0.0011,0.0478,0.0817]],"E":[1.4481,1.5329,1.7946],"sol":[0.6099,0.3868,0.1897]},{"az":-139.0,"el":37,"sun":[2.3926,2.2232,1.7508],"sh":[[1.2597,1.3831,1.3513],[0.1567,0.375,0.5884],[-0.2674,-0.3152,-0.3023],[-0.2961,-0.354,-0.3474],[-0.3787,-0.42,-0.3857],[-0.3236,-0.3583,-0.3273],[0.0509,0.0571,0.0469],[0.3384,0.3624,0.3163],[0.2165,0.2183,0.1679]],"E":[1.82,1.8264,1.613],"sol":[0.3388,0.2967,0.2185]},{"az":-139.0,"el":37,"sun":[2.9537,2.86,2.6172],"sh":[[1.1179,1.1927,1.2288],[0.7111,0.7459,1.0162],[-0.4325,-0.4118,-0.3443],[-0.4371,-0.4184,-0.3345],[-0.4844,-0.4595,-0.3994],[-0.4533,-0.4396,-0.3928],[0.0641,0.0636,0.0377],[0.3742,0.3615,0.3029],[0.0945,0.0982,0.0411]],"E":[2.3183,2.2943,2.2589],"sol":[0.114,0.1307,0.0316]},{"az":-128.4,"el":48,"sun":[0.8004,0.8711,0.7403],"sh":[[3.7906,2.7896,1.7411],[0.162,0.0675,-0.1136],[-0.2094,-0.4968,-0.583],[-1.0226,-1.0909,-0.9176],[0.3507,0.2922,0.177],[0.2499,0.1642,0.0494],[-0.1222,-0.0683,-0.0528],[0.9641,1.0257,0.8073],[0.5259,0.5553,0.4259]],"E":[1.6411,1.3717,0.9449],"sol":[0.7403,0.4595,0.1933]}];
let SUNX = -.376, SUNY = .865, SUNZ = -.324, skyLight = null;
/* Règle le soleil et la lumière du ciel selon le lieu. */
function setSun(th, i) {
  const L = LIEU[i], a = L.az * Math.PI / 180, e = L.el * Math.PI / 180; SUNX = Math.cos(e) * Math.cos(a); SUNY = Math.sin(e); SUNZ = Math.cos(e) * Math.sin(a);
  const k = Math.max(...L.sun); sunLight.intensity = k; sunLight.color.setRGB(L.sun[0] / k, L.sun[1] / k, L.sun[2] / k);
  if (!skyLight) scene.add(skyLight = new THREE.LightProbe()); skyLight.sh.coefficients.forEach((v, n) => v.fromArray(L.sh[n])); skyLight.intensity = th.fill || 1;
}
/* Le ciel et l'horizon : la photo occupe toute la largeur du regard ; en hauteur, elle va de 15° sous l'horizon à 42°, puis se resserre jusqu'au zénith. */
function skyMat() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { map: { value: null } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float e = degrees(asin(clamp(d.y, -1.0, 1.0))), v = e < 42.0 ? (e + 15.0) / 57.0 * 0.72 : 0.72 + (e - 42.0) / 48.0 * 0.28;
  gl_FragColor = vec4(texture2D(map, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, clamp(v, 0.001, 0.999))).rgb, 1.0);
}` });
}
/* Reflets : la même photo, petite, avec toute sa dynamique (les nuages restent plus lumineux que le blanc). Rangée au format RGBE que Three.js sait flouter. */
function envData(im) {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H * 4), T = new Float32Array(256); for (let i = 0; i < 256; i++) T[i] = Math.pow(i / 255, 3) * 8;
  for (let y = 0; y < H; y++) for (let k = 0; k < W; k++) { const s = (y * W + k) * 4, q = ((H - 1 - y) * W + k) * 4, r = T[d[s]], g = T[d[s + 1]], b = T[d[s + 2]], m = Math.max(r, g, b); if (m < 1e-5) continue; const e = Math.ceil(Math.log2(m) + 1e-6), f = 255 / Math.pow(2, e); o[q] = r * f; o[q + 1] = g * f; o[q + 2] = b * f; o[q + 3] = e + 128; }
  const t = new THREE.DataTexture(o, W, H, THREE.RGBEFormat, THREE.UnsignedByteType); t.encoding = THREE.RGBEEncoding; t.minFilter = t.magFilter = THREE.NearestFilter; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; return t;
}
