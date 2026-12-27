'use strict';
/* Monde 3D (Three.js) : sol, route, raccourcis, barrières, ciel et décors peints, voitures, particules, débris, caméras (poursuite ou dessus). */
let renderer = null, scene, sunLight, hemiLight, worldGroup = null, dynGroup = null, groundMat, roadMesh = null, skyMesh = null, spriteMesh = null, maxAniso = 4;
let blockMesh = null, puffMesh = null, glowMesh = null, skidMesh = null, scorchMesh = null, bumperVis = [], gateVis = [], padTex = null, skidN = 0, scorchN = 0;
const puffs = [], debris = [], flashes = [], MAXP = 640, MAXSKID = 700, MAXSCORCH = 90, DEBRIS_TRIS = 45000, TOP_TILT = .62;
const IMG = { ground: [], road: [], sky: [], props: [], sand: [], wood: [], run: {} }, TEX = { ground: [], sky: [], props: [] }, FOGC = [], CARART = { body: null, shell: null, shadow: null, wheels: null, mat: null, rad: 14 };
let pmrem = null, envI = 0, carLite = false; const ENVRT = [];
const GROUND_SIZE = 90000, GROUND_TILE = 620, SKY_R = 15000, SKY_H = SKY_R * Math.PI / (2688 / 1152);
const GLOW = new Set([0xff8a1f, 0xffd24a, 0xffcf5a, 0xff9a2a, 0xffffff, 0x9fe8ff, 0x35d873, 0xffc23d, 0x4fd8ff, 0xb57bff]);
const geoCache = {}, matCache = {};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler(), _lp = { x: 0, y: 0, z: 0 };

/* ---------- petits utilitaires ---------- */
function lam(hex) { return matCache[hex] || (matCache[hex] = new THREE.MeshLambertMaterial({ color: hex })); }
function basic(hex, opacity) { const k = 'b' + hex + '_' + opacity; return matCache[k] || (matCache[k] = new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 })); }
function boxMesh(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(geoCache.box || (geoCache.box = new THREE.BoxGeometry(1, 1, 1)), mat); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
function cylMesh(rt, rb, h, seg, mat, x, y, z) { const k = 'c' + rt + '_' + rb + '_' + h + '_' + seg, m = new THREE.Mesh(geoCache[k] || (geoCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg)), mat); m.position.set(x, y, z); return m; }
function sphGeo() { return geoCache.sph || (geoCache.sph = new THREE.SphereGeometry(1, 14, 10)); }
function sphMesh(r, mat, x, y, z) { const m = new THREE.Mesh(sphGeo(), mat); m.scale.setScalar(r); m.position.set(x, y, z); return m; }
function icoMesh(r, mat, x, y, z) { const m = new THREE.Mesh(geoCache.ico || (geoCache.ico = new THREE.IcosahedronGeometry(1, 0)), mat); m.scale.setScalar(r); m.position.set(x, y, z); return m; }
function flatPlane() { return geoCache.fplane || (geoCache.fplane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); }   // posé à plat : x = longueur, z = largeur
function flatCircle() { return geoCache.fcirc || (geoCache.fcirc = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2)); }
function grp() { const g = new THREE.Group(); for (let i = 0; i < arguments.length; i++) g.add(arguments[i]); return g; }
function shadowed(o) { o.traverse(c => { if (c.isMesh) c.castShadow = true; }); return o; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso; return t; }
/* Fusionne tous les maillages d'un groupe en un seul, avec les couleurs portées par les sommets (un seul objet à dessiner). */
function mergeGeo(root) {
  root.updateMatrixWorld(true);
  const pos = [], nor = [], col = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  root.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, Nn = g.attributes.normal, C = g.attributes.color, mc = o.material.color;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      if (C) col.push(C.getX(i) * mc.r, C.getY(i) * mc.g, C.getZ(i) * mc.b); else col.push(mc.r, mc.g, mc.b);
    }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
function vcMat() { return matCache.vc || (matCache.vc = new THREE.MeshLambertMaterial({ vertexColors: true })); }
function merged(root, mat) { const m = new THREE.Mesh(mergeGeo(root), mat || vcMat()); m.castShadow = true; return m; }

/* ---------- initialisation ---------- */
/* Marques au sol (traces de pneus, brûlures) : des taches aux bords fondus, sans contour net. */
function softDisc() {
  return geoCache.soft || (geoCache.soft = canvasTex(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#d8d8d8'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, w); }));
}
function makeMarks(max, opacity) {
  const m = new THREE.InstancedMesh(flatCircle(), new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: softDisc(), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), max);
  m.frustumCulled = false; m.renderOrder = 3; m.setColorAt(0, _c.set(0x000000)); _m.makeScale(0, 0, 0); for (let i = 0; i < max; i++) m.setMatrixAt(i, _m); return m;
}
function initWorld(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setScissorTest(true);
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4f5); scene.fog = new THREE.Fog(0x9fd4f5, 3200, 12000);
  hemiLight = new THREE.HemisphereLight(0xffffff, 0x9a917f, .8); scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xfff2dc, .62); sunLight.castShadow = true;
  const sh = sunLight.shadow; sh.mapSize.set(2048, 2048); sh.camera.near = 200; sh.camera.far = 3600; sh.bias = -.0006; sh.normalBias = 1.2;
  scene.add(sunLight, sunLight.target);
  // le sol : une seule grande surface, couverte par la texture du décor répétée
  groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.set(WW / 2, 0, WH / 2); ground.receiveShadow = true; scene.add(ground);
  // le sol est immense : sa profondeur est trop imprécise pour être comparée à celle de la route, 0,7 plus haut. Il est donc peint en premier, et tout le reste par-dessus.
  groundMat.depthWrite = false; ground.renderOrder = -5;
  // le ciel : un grand cylindre peint qui suit la caméra ; sa ligne d'horizon reste à hauteur d'œil
  skyMesh = new THREE.Mesh(new THREE.CylinderGeometry(SKY_R, SKY_R, SKY_H, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
  skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; skyMesh.visible = false; skyMesh.userData.g = .9; scene.add(skyMesh);

  puffMesh = makeFxMesh(FX_SMOKE_FS, THREE.NormalBlending, true); glowMesh = makeFxMesh(FX_GLOW_FS, THREE.AdditiveBlending, false); scene.add(puffMesh, glowMesh);
  skidMesh = makeMarks(MAXSKID, .42); scorchMesh = makeMarks(MAXSCORCH, .62); scene.add(skidMesh, scorchMesh);
}
function setShadows(on) { sunLight.castShadow = on; }
function setShadowSize(n) { const sh = sunLight.shadow; if (sh.mapSize.x === n) return; sh.mapSize.set(n, n); if (sh.map) { sh.map.dispose(); sh.map = null; } }
function resizeWorld(CW, CH, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(CW, CH, false); }

/* ---------- traces au sol : dérapages (elles s'effacent en étant recyclées) et brûlures (elles restent) ---------- */
/* Une trace de pneu : une tache allongée dans le sens de la marche (ang), longue de 2 × len. */
function skidMark(x, z, r, hex, ang, len, y, pitch, roll) { const i = skidN++ % MAXSKID; _e.set(roll || 0, -(ang || 0), pitch || 0, 'YZX'); skidMesh.setMatrixAt(i, _m.makeRotationFromEuler(_e).scale(_s.set(len || r, 1, r)).setPosition(x, (y || 0) + 1.1, z)); skidMesh.setColorAt(i, _c.set(hex || 0x1e1610)); skidMesh.instanceMatrix.needsUpdate = true; skidMesh.instanceColor.needsUpdate = true; }
function scorchMark(x, z, r, hex, y, near) {
  const i = scorchN++ % MAXSCORCH; _q.set(0, 0, 0, 1); if (track.relief && y > 1) { y = groundY(track, x, z, near === undefined ? 0 : near); slopeQuat(track, x, z, GP.i, _q); }
  scorchMesh.setMatrixAt(i, _m.compose(_p.set(x, (y || 0) + 1.3, z), _q, _s.set(r, 1, r))); scorchMesh.setColorAt(i, _c.set(hex || 0x0f0c0a)); scorchMesh.instanceMatrix.needsUpdate = true; scorchMesh.instanceColor.needsUpdate = true;
}
/* Orientation d'un objet posé sur une pente (circuits en relief). */
const _up = new THREE.Vector3(0, 1, 0), _nv = new THREE.Vector3();
function slopeQuat(tr, x, z, i, q) { const d = 14, a = groundY(tr, x + d, z, i) - groundY(tr, x - d, z, i), b = groundY(tr, x, z + d, i) - groundY(tr, x, z - d, i); return q.setFromUnitVectors(_up, _nv.set(-a / (2 * d), 1, -b / (2 * d)).normalize()); }
function layOn(o, tr, x, z, i) { if (tr.relief) o.quaternion.premultiply(slopeQuat(tr, x, z, i, _q)); return o; }

/* ---------- sillons ----------
   Une carte en relief de la piste, déroulée : en largeur l'écart au milieu, en longueur l'avancée. Chaque roue qui passe creuse un peu le sol et rejette la terre sur les côtés ;
   plus on repasse au même endroit, plus le sillon est profond. Le matériau de la route s'en sert pour assombrir le creux et éclairer ses bords comme un vrai relief. */
const RUT = { W: 256, H: 2048, span: 560, h: null, px: null, tex: null, dirty: false, t: 0, off: true };
function rutInit() {
  if (RUT.tex) return; const n = RUT.W * RUT.H; RUT.h = new Float32Array(n); RUT.px = new Uint8Array(n).fill(128);
  const t = RUT.tex = new THREE.DataTexture(RUT.px, RUT.W, RUT.H, THREE.LuminanceFormat); t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = maxAniso; t.needsUpdate = true;
}
function rutReset() { rutInit(); RUT.h.fill(0); RUT.px.fill(128); RUT.tex.needsUpdate = true; RUT.dirty = false; }
/* Position dans la carte d'un point du sol proche du point de piste i. Retourne false s'il est hors de la piste ou sur un sol dur. */
const RP = { u: 0, v: 0, j: 0 };
function rutPos(tr, x, z, i) {
  const N = tr.N, step = tr.L / N, k = Math.round(((x - tr.sx[i]) * tr.tx[i] + (z - tr.sz[i]) * tr.tz[i]) / step), j = ((i + k) % N + N) % N, dx = x - tr.sx[j], dz = z - tr.sz[j], lat = -dx * tr.tz[j] + dz * tr.tx[j];
  if (Math.abs(lat) > tr.half[j] - 5 || (tr.relief && tr.surf[j] !== SURF.dirt && tr.surf[j] !== SURF.sand)) return false;
  RP.u = (lat / RUT.span + .5) * RUT.W - .5; RP.v = (j * step + dx * tr.tx[j] + dz * tr.tz[j]) / tr.L * RUT.H - .5; RP.j = j; return true;
}
/* Une roue passe : dig = force (part du creux restant), wide = largeur (1 = roue droite, plus en travers). */
function rutStamp(tr, x, z, i, dig, wide) {
  if (!RUT.h || !rutPos(tr, x, z, i)) return; const W = RUT.W, H = RUT.H, un = RUT.span / W, u = RP.u, v0 = Math.floor(RP.v), fv = RP.v - v0, R = Math.ceil(13 * wide / un), c = Math.round(u); dig *= .7 + .6 * Math.abs(Math.sin(RP.j * 12.9898) * 43758.5453 % 1);
  for (let r = 0; r < 2; r++) {
    const row = ((v0 + r) % H + H) % H * W, a = dig * (r ? fv : 1 - fv); if (a < .001) continue;
    for (let q = Math.max(1, c - R); q <= Math.min(W - 2, c + R); q++) {
      const d = Math.abs(q - u) * un / wide, f = d < 5.2 ? -1 : d < 7.6 ? -1 + (d - 5.2) / 2.4 * 1.5 : d < 13 ? .5 * (13 - d) / 5.4 : 0, o = row + q; let h = RUT.h[o];
      h += f < 0 ? f * a * (1 + h) : f * a * (.62 - h); RUT.h[o] = h; RUT.px[o] = 128 + h * 127;
    }
  }
  RUT.dirty = true;
}
/* Profondeur du sillon sous un point : 0 = sol intact, 1 = très creusé. */
function rutDepth(tr, x, z, i) { if (!RUT.h || !rutPos(tr, x, z, i)) return 0; const h = RUT.h[((Math.round(RP.v) % RUT.H) + RUT.H) % RUT.H * RUT.W + Math.max(0, Math.min(RUT.W - 1, Math.round(RP.u)))]; return h < 0 ? -h : 0; }
/* aRut = (écart au milieu, avancée de 0 à 1, direction du soleil dans le repère de la piste). */
const SUNX = -.376, SUNZ = -.324;
function rutAttr(tr, i, lat, k) { return [lat, k / tr.N, -SUNX * tr.tz[i] + SUNZ * tr.tx[i], SUNX * tr.tx[i] + SUNZ * tr.tz[i]]; }
const RUT_VS = '#include <begin_vertex>\n vRut = aRut; vRutD = length((modelViewMatrix * vec4(position, 1.0)).xyz);';
const RUT_FS = `#include <map_fragment>
  float far = 1.0 - smoothstep(1100.0, 2200.0, vRutD);
  if (far > 0.0) { vec2 rc = vec2(vRut.x / ${RUT.span.toFixed(1)} + 0.5, vRut.y); float r0 = texture2D(rutMap, rc).r, h = (r0 - 0.502) * 2.0 * far;
    float gl = (texture2D(rutMap, rc + vec2(${(1.5 / RUT.W).toFixed(7)}, 0.0)).r - r0) * far * 1.35, ga = (texture2D(rutMap, rc + vec2(0.0, ${(1.5 / RUT.H).toFixed(7)})).r - r0) * far * 0.4;
    float dug = clamp(-h, 0.0, 1.0), heap = clamp(h * 1.6, 0.0, 1.0), near = 1.0 - smoothstep(500.0, 1000.0, vRutD);
    float bar = smoothstep(0.32, 0.5, abs(fract(vRut.y * rutP.w) - 0.5) * 2.0) * smoothstep(0.04, 0.2, dug) * (1.0 - smoothstep(0.55, 0.95, dug)) * near;
    diffuseColor.rgb *= mix(vec3(1.0), rutTint, min(1.0, dug * rutP.x)) * (1.0 + heap * rutP.y) * (1.0 - bar * 0.16);
    diffuseColor.rgb *= clamp(1.0 - rutP.z * (gl * vRut.z + ga * vRut.w), 0.42, 1.6);
  }`;
/* kind : 'dirt', 'sand', 'pale' (allée claire du jardin) (creux et bourrelets) ou 'road' (bitume : la gomme laisse seulement des traces sombres). */
function rutMat(m, kind, L) {
  rutInit(); const P = { dirt: [1.25, .2, 5.4], pale: [1, .1, 4.6], sand: [1.05, .16, 5], road: [.75, 0, 0] }[kind], u = { rutMap: { value: RUT.tex }, rutP: { value: new THREE.Vector4(P[0], P[1], P[2], L / 9.5) }, rutTint: { value: new THREE.Color(kind === 'sand' ? 0xb08a58 : kind === 'road' ? 0x3a3a40 : kind === 'pale' ? 0xa78661 : 0x6d5138) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute vec4 aRut; varying vec4 vRut; varying float vRutD;\n' + sh.vertexShader.replace('#include <begin_vertex>', RUT_VS); sh.fragmentShader = 'uniform sampler2D rutMap; uniform vec4 rutP; uniform vec3 rutTint; varying vec4 vRut; varying float vRutD;\n' + sh.fragmentShader.replace('#include <map_fragment>', RUT_FS); };
  return m;
}
/* Les roues d'une voiture marquent le sol. loose : sol meuble (terre, sable). */
function rutCar(tr, c, soil, dt) {
  const sp = Math.hypot(c.vx, c.vz), adv = sp * dt * RUT.H / tr.L; if (adv < .001) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), side = Math.min(1, c.slip / 260), dig = Math.min(.9, adv * soil.dig * (1 + 1.6 * side) * (c.boost > 0 ? 1.25 : 1)), wide = 1 + side * .9;
  if (soil.hard && side < .3) return;
  for (const s of [-1, 1]) { rutStamp(tr, c.x - ca * 30 - sa * 29 * s, c.z - sa * 30 + ca * 29 * s, c.prog, dig, wide); if (side > .22) rutStamp(tr, c.x + ca * 30 - sa * 27 * s, c.z + sa * 30 + ca * 27 * s, c.prog, dig * .6, 1 + side * .5); }
}

/* ---------- voitures ---------- */
function wheelGeo() {
  if (geoCache.wheel) return geoCache.wheel;
  const tyre = cylMesh(14, 14, 13, 14, lam(0x1b1c21), 0, 0, 0); tyre.rotation.x = Math.PI / 2;
  tyre.add(cylMesh(7, 7, 13.8, 8, lam(0xd8dbe2), 0, 0, 0), boxMesh(20, 14.2, 3.5, lam(0x8b9099), 0, 0, 0));
  return geoCache.wheel = mergeGeo(grp(tyre));
}
function makeCarVis(ci) {
  const colr = CAR_COLORS[ci], root = new THREE.Group(), proc = new THREE.Group(); const sprung = new THREE.Group(); root.rotation.order = 'YZX'; root.add(sprung); sprung.add(proc);
  const body = lam(colr.hex), dark = lam(0x23262e), glass = lam(0x161b28), white = lam(0xf4f4f0), metal = lam(0x9aa0aa);
  const motor = cylMesh(6, 6, 14, 10, metal, -25, 19, 0); motor.rotation.x = Math.PI / 2;
  proc.add(merged(grp(boxMesh(72, 6, 26, dark, 0, 13, 0), boxMesh(5, 7, 38, dark, 47, 12, 0),
    boxMesh(24, 8, 14, lam(0xb7d43a), -8, 19, 0), boxMesh(10, 6, 10, lam(0x3a7bd5), 22, 18, 0), boxMesh(3, 15, 22, metal, 5, 23, 0), motor,
    cylMesh(.8, .8, 36, 5, dark, -30, 46, -9), sphMesh(3.6, body, -30, 65, -9))));
  const wing = grp(boxMesh(10, 2.5, 48, body, 0, 9, 0), boxMesh(3, 14, 3, dark, 0, 2, 12), boxMesh(3, 14, 3, dark, 0, 2, -12), boxMesh(12, 9, 2, white, 0, 8, 24), boxMesh(12, 9, 2, white, 0, 8, -24));
  wing.position.set(-40, 34, 0);
  const shellMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shell = merged(grp(boxMesh(70, 11, 30, body, 0, 22, 0), boxMesh(22, 7, 24, body, 40, 19.5, 0), boxMesh(26, 11, 22, glass, -6, 33, 0),
    boxMesh(72, 1, 8, white, 0, 28, 0), boxMesh(23, 1, 8, white, 40, 23.5, 0), boxMesh(30, 7, 5, body, 2, 19, 17), boxMesh(30, 7, 5, body, 2, 19, -17), wing), shellMat);
  proc.add(shell);
  const wheels = [];
  for (const [x, z] of [[27, -25], [27, 25], [-27, -25], [-27, 25]]) {
    const g = new THREE.Group(); g.position.set(x, 14, z); const tyre = new THREE.Mesh(wheelGeo(), vcMat()); tyre.castShadow = true; g.add(tyre); root.add(g); wheels.push({ g, tyre, y0: 14, rad: 14 });
  }
  const shield = new THREE.Mesh(sphGeo(), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: .3, depthWrite: false }));
  shield.scale.setScalar(60); shield.position.y = 26; shield.visible = false; root.add(shield);
  const flame = grp(cylMesh(0, 9, 34, 8, basic(0xffcf5a, 1), 0, 0, 0), cylMesh(0, 5.5, 22, 8, basic(0xffffff, 1), 0, 4, 0)); flame.rotation.z = Math.PI / 2; flame.position.set(-62, 20, 0); flame.visible = false; root.add(flame);
  const ring = new THREE.Mesh(geoCache.ring || (geoCache.ring = new THREE.RingGeometry(44, 54, 30)), new THREE.MeshBasicMaterial({ color: colr.hex, transparent: true, opacity: .8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 4;
  const v = { root, sprung, proc, shell, shellMat, wheels, shield, flame, ring, ci, hex: colr.hex, model: null, mshell: null, caster: null, modelMat: null, flameT: 0 };
  attachCarModel(v); return v;
}
/* Le buggy modélisé : un châssis, une carrosserie qui peut s'envoler, et quatre roues séparées qui tournent et braquent.
   Le fichier est déjà aux mesures du jeu : avant vers +x, roues posées sur y = 0, chaque roue centrée sur son axe. */
function loadCarModel(done) {
  if (!THREE.GLTFLoader || typeof BUGGY_GLB === 'undefined') return;
  const bin = atob(BUGGY_GLB), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer, '', g => {
    const part = {}; g.scene.traverse(o => { if (o.isMesh) part[o.name] = o; });
    const ws = [0, 1, 2, 3].map(i => part['wheel' + i]); if (!part.body || !part.shell || ws.some(w => !w) || !part.body.material.map) return;
    const m = part.body.material; for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) { t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.needsUpdate = true; }
    m.metalnessMap = null; m.metalness = 0; m.envMapIntensity = .3;      // une peinture brillante, pas un miroir : les reflets du ciel restent discrets
    CARART.body = part.body.geometry; splitWing(part.shell.geometry); CARART.shadow = part.shadow ? part.shadow.geometry : null; CARART.mat = m; CARART.wheels = ws.map(w => ({ geo: w.geometry, pos: w.position.clone() }));
    ws[0].geometry.computeBoundingBox(); CARART.rad = ws[0].geometry.boundingBox.max.y; done();
  }, () => {});
}
/* L'aileron est séparé du reste de la coque : il peut pendre, puis s'arracher. Les deux morceaux partagent les mêmes sommets. */
const WING_AT = new THREE.Vector3(-38, 37, 0);
function splitWing(g) {
  const P = g.attributes.position, I = g.index, a = [], b = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], x = (P.getX(t[0]) + P.getX(t[1]) + P.getX(t[2])) / 3, y = (P.getY(t[0]) + P.getY(t[1]) + P.getY(t[2])) / 3; (x < -30.5 && y > 35.5 ? b : a).push(...t); }
  const cut = idx => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(idx); q.computeBoundingSphere(); return q; }; CARART.shell = cut(a); CARART.wing = cut(b);
}
/* La peinture : les zones rouges de la texture prennent la couleur du joueur, en gardant leurs ombres et leurs reflets.
   0.62 est la luminosité habituelle de la peinture dans la texture : à cette valeur, on obtient exactement la couleur demandée. */
const PAINT = [0xdb1a1d, 0x1c5fe6, 0xf7b400, 0x16a34f];
const PAINT_GLSL = `#ifdef USE_MAP
  vec4 texelColor = texture2D( map, vUv );
  vec3 tc = texelColor.rgb; float prel = (tc.r - max(tc.g, tc.b)) / max(tc.r, 0.001);
  float isPaint = smoothstep(0.45, 0.7, prel) * smoothstep(0.06, 0.16, tc.r);
  texelColor.rgb = mix(tc, min(vec3(1.0), mix(vec3(tc.r), uPaint * (tc.r / 0.62), min(1.0, prel * 1.08))), isPaint);
  // chocs : autour de chaque bosse la peinture est arrachée ; usure : des rayures un peu partout ; boue : elle monte depuis le bas
  float streak = fract(sin(dot(floor(vLp * vec3(0.42, 1.9, 1.9)), vec3(12.99, 78.23, 37.72))) * 43758.55), hurt = 0.0;
  #ifndef NODENT
  for (int i = 0; i < 7; i++) { if (i >= uN) break; if (uD[i].w > 0.0) hurt = max(hurt, smoothstep(DENT_R * 1.05, DENT_R * 0.2, distance(vLp, uD[i].xyz) + (streak - 0.5) * 9.0) * min(1.0, 0.35 + uD[i].w / 7.0)); }
#endif
  hurt = max(hurt, step(1.0 - uWear.x * 0.2, streak) * 0.75);
  texelColor.rgb = mix(texelColor.rgb, vec3(0.13, 0.12, 0.12), smoothstep(0.2, 0.75, hurt) * 0.6);
  texelColor.rgb = mix(texelColor.rgb, vec3(0.62, 0.62, 0.64) * (0.7 + 0.4 * streak), step(0.62, hurt * (0.5 + 0.75 * streak)) * 0.9);
  float blob = 0.5 + 0.25 * sin(vLp.x * 0.33 + sin(vLp.z * 0.42) * 1.7) + 0.25 * sin(vLp.y * 0.55 + vLp.x * 0.19 + vLp.z * 0.23), mud = smoothstep(0.42, 0.62, uWear.y * (1.2 - 0.75 * clamp((vLp.y - 10.0) / 34.0, 0.0, 1.0)) + (blob - 0.5) * 0.55 + (streak - 0.5) * 0.12);
  texelColor.rgb = mix(texelColor.rgb, uMud * (0.75 + 0.35 * blob), mud * 0.85);
  diffuseColor *= texelColor;
#endif`;
/* Bosses : jusqu'à 7 par voiture, chacune à l'endroit du choc (repère de la voiture), avec sa profondeur (w) et sa direction. La tôle s'enfonce et se froisse autour. */
const DENTS = 7, DENT_R = 21;
const DENT_VS = `varying vec3 vLp; uniform int uN; uniform vec4 uD[${DENTS}]; uniform vec3 uDn[${DENTS}]; vec3 dentOff, dentNor;
void dents(vec3 p) { dentOff = vec3(0.0); dentNor = vec3(0.0);
  for (int i = 0; i < ${DENTS}; i++) { if (i >= uN) break; if (uD[i].w > 0.0) { float f = max(0.0, 1.0 - distance(p, uD[i].xyz) / ${DENT_R.toFixed(1)}); f = f * f * (3.0 - 2.0 * f); float a = p.x * 0.62 + p.y * 0.9 + float(i) * 2.1, b = p.z * 0.74 - p.y * 0.5 + float(i);
    dentOff += uDn[i] * uD[i].w * f * (0.8 + 0.5 * sin(a) * cos(b)); dentNor += vec3(cos(a), sin(b) * 0.8, cos(b - a)) * f * min(1.0, uD[i].w / 9.0) * 0.85; } } }
`;
function paintMat(ci, from, wheel) {
  const m = CARART.mat.clone(), V = (n, k) => Array.from({ length: DENTS }, (_, i) => from ? from[k].value[i].clone() : n === 4 ? new THREE.Vector4(0, 0, 0, 0) : new THREE.Vector3(0, 0, 0));
  const u = m.userData.u = { uPaint: { value: new THREE.Color(PAINT[ci]) }, uN: { value: from ? from.uN.value : 0 }, uD: { value: V(4, 'uD') }, uDn: { value: V(3, 'uDn') }, uWear: { value: from ? from.uWear.value.clone() : new THREE.Vector2(0, 0) }, uMud: { value: from ? from.uMud.value.clone() : new THREE.Color(0x6b4a2c) } };
  if (wheel) { m.defines = Object.assign({}, m.defines, { NODENT: 1 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vLp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position;'); paintFs(sh); }; return m; }      // les roues se salissent mais ne se bossellent pas
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u); sh.vertexShader = DENT_VS + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n dents(position); objectNormal = normalize(objectNormal + dentNor);').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; transformed += dentOff;');
    paintFs(sh);
  };
  return m;
}
function paintFs(sh) { sh.fragmentShader = `#define DENT_R ${DENT_R.toFixed(1)}\nuniform vec3 uPaint, uMud; uniform int uN; uniform vec2 uWear; uniform vec4 uD[${DENTS}]; varying vec3 vLp;\n` + sh.fragmentShader.replace('#include <map_fragment>', PAINT_GLSL); }
/* Un choc au point (px, pz) du sol : la tôle s'enfonce là, d'autant plus que le coup est fort. Un deuxième coup au même endroit creuse la même bosse. */
function dentCar(c, px, pz, depth) {
  const v = c.vis; if (!v || !v.modelMat) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), u = (px - c.x) * ca + (pz - c.z) * sa, w = (pz - c.z) * ca - (px - c.x) * sa, front = Math.abs(u) / CAR_HL > Math.abs(w) / CAR_HW;
  const x = clamp(u * .92, -41, 40), z = clamp(w * .62, -20, 20), y = (front && u > 0 ? 22 : 25) + rnd(8), D = v.modelMat.userData.u.uD.value, Q = v.modelMat.userData.u.uDn.value; let k = -1, b = 1e9, free = -1;
  for (let i = 0; i < DENTS; i++) { if (D[i].w <= 0) { if (free < 0) free = i; continue; } const d = Math.hypot(D[i].x - x, (D[i].y - y) * .5, D[i].z - z); if (d < b) { b = d; k = i; } }
  if (free >= 0 && b > 15) { D[free].set(x, y, z, Math.min(9, depth)); if (front) Q[free].set(-Math.sign(u), -.12, -z / 55); else Q[free].set(-x / 160, -.12, -Math.sign(w)); } else if (k >= 0) D[k].w = Math.min(14, D[k].w + depth * .6);
  countDents(v);
}
/* Nombre de cases à parcourir par la carte graphique : jusqu'à la dernière bosse. */
function countDents(v) { const u = v.modelMat.userData.u; let n = 0; u.uD.value.forEach((d, i) => { if (d.w > 0) n = i + 1; }); u.uN.value = n; }
/* Répare une partie des bosses (toutes si keep vaut 0). */
function undent(v, keep) { if (!v.modelMat) return; const u = v.modelMat.userData.u; u.uD.value.forEach(d => { d.w *= keep; if (d.w < 1.2) d.w = 0; }); countDents(v); if (!keep) u.uWear.value.y = 0; }
/* L'ombre est dessinée à partir d'une silhouette très simplifiée de la voiture (invisible à l'écran) : bien moins de triangles à calculer que le modèle détaillé. */
const CASTER_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function attachCarModel(v) {
  if (!CARART.body || v.model) return;
  const own = !CARART.shadow;                     // sans silhouette dans le fichier, le modèle détaillé projette lui-même son ombre
  v.modelMat = paintMat(v.ci); if (carLite) v.modelMat.normalMap = null; v.model = new THREE.Mesh(CARART.body, v.modelMat); v.mshell = new THREE.Mesh(CARART.shell, v.modelMat); v.wheelMat = paintMat(v.ci, null, true); if (carLite) v.wheelMat.normalMap = null;
  const wm = new THREE.Mesh(CARART.wing, v.modelMat); wm.position.copy(WING_AT).negate(); v.mwing = grp(wm); v.mwing.position.copy(WING_AT); v.mwing.rotation.order = 'ZXY'; v.mshell.add(v.mwing); v.model.castShadow = v.mshell.castShadow = own; v.sprung.add(v.model, v.mshell); v.proc.visible = false;
  if (!own) { v.caster = new THREE.Mesh(CARART.shadow, CASTER_MAT); v.caster.castShadow = true; v.root.add(v.caster); }
  v.wheels.forEach((w, i) => { const q = CARART.wheels[i]; w.tyre.geometry = q.geo; w.tyre.material = v.wheelMat; w.tyre.castShadow = own; w.g.position.copy(q.pos); w.y0 = q.pos.y; w.rad = CARART.rad; });
}
/* La carrosserie ou le châssis détaché, prêt à être lancé comme débris (le centre du débris est à mi-hauteur de la pièce). */
function loosePart(v, shell) {
  const g = shell ? CARART.shell : CARART.body, m = new THREE.Mesh(g, paintMat(v.ci, v.modelMat.userData.u)); if (carLite) m.material.normalMap = null; if (shell && v.mwing.visible) m.add(new THREE.Mesh(CARART.wing, m.material)); m.position.y = shell ? -27 : -15; const h = grp(m); h.userData.rest = shell ? 17 : 7; h.userData.rad = shell ? 30 : 26; h.userData.cost = g.index.count / 3; return h;
}
function looseWing(v) { const m = new THREE.Mesh(CARART.wing, paintMat(v.ci, v.modelMat.userData.u)); if (carLite) m.material.normalMap = null; m.position.copy(WING_AT).negate(); m.castShadow = true; const h = grp(m); h.userData.rest = 6; h.userData.rad = 16; h.userData.cost = CARART.wing.index.count / 3; return h; }
/* Une roue détachée (dégâts, épave), prête à être lancée comme débris. */
function looseWheel(v, i) {
  const w = v.wheels[i], wm = new THREE.Mesh(w.tyre.geometry, w.tyre.material); wm.castShadow = true; wm.rotation.x = Math.PI / 2; const m = grp(wm); m.userData.rest = w.rad * .46; m.userData.cost = v.model ? w.tyre.geometry.index.count / 3 : 0; return m;
}
function resetCarVis(v) {
  v.shell.visible = true; v.shell.rotation.set(0, 0, 0); v.shellMat.color.set(0xffffff); for (const w of v.wheels) w.g.visible = true;
  if (v.model) { v.modelMat.color.setScalar(1); v.mshell.visible = true; v.mshell.rotation.set(0, 0, 0); v.mshell.position.y = 0; v.mwing.visible = true; v.mwing.rotation.set(0, 0, 0); if (v.caster) v.caster.scale.y = 1; }
}
/* Les reflets des carrosseries : le ciel du décor, flouté (calculé une fois par décor). */
function setCarEnv(i) {
  envI = i;
  if (!carLite && !ENVRT[i] && IMG.sky[i]) {
    if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
    const t = new THREE.Texture(IMG.sky[i]); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; ENVRT[i] = pmrem.fromEquirectangular(t); t.dispose();
  }
  scene.environment = !carLite && ENVRT[i] ? ENVRT[i].texture : null;
}
/* Rendu allégé des voitures pour les appareils qui peinent : sans relief fin ni reflets du ciel (formes, couleurs et roues restent identiques). */
function setCarDetail(lite) {
  carLite = lite; for (const v of carVis) if (v && v.modelMat) for (const m of [v.modelMat, v.wheelMat]) { m.normalMap = lite ? null : CARART.mat.normalMap; m.needsUpdate = true; }
  setCarEnv(envI);
}
function syncCar(c, dt, time) {
  const v = c.vis, dead = c.dead > 0 && !(c.carry && c.carry.wait <= 0) && !c.ghost;
  v.root.visible = !dead && !(c.inv > 0 && Math.floor(time * 14) % 2 === 0); v.ring.visible = !dead;
  v.root.position.set(c.x, c.y + c.sus, c.z); v.ring.position.set(c.x, c.gy + 1.6, c.z); v.ring.scale.setScalar(c.human ? 1.12 : .92); v.ring.visible = !dead && !v.model;
  const sp = Math.hypot(c.vx, c.vz); let pitch = 0, roll = 0, lean = 0, squat = 0;
  if (c.air) pitch = Math.max(-.6, Math.min(.6, Math.atan2(c.vy, sp + 140) * .9));
  else if (c.ramp || (c.onDeck && !track.relief)) pitch = c.rampA;
  else if (track.relief && !dead) { pitch = c.pitchG || 0; roll = c.rollG || 0; squat = c.boost > 0 ? .05 : 0; lean = -c.steerV * Math.min(1, sp / 380) * .11 - clamp(c.slipS || 0, -1, 1) * -.1; }
  else { squat = c.boost > 0 ? .05 : 0; lean = -c.steerV * Math.min(1, sp / 380) * .11 - clamp(c.slipS || 0, -1, 1) * -.1; }
  if (c.wheelOff >= 0 && !c.air && !c.loop) { roll += c.wheelOff % 2 ? .09 : -.09; pitch += c.wheelOff < 2 ? -.07 : .07; }   // il manque une roue : la voiture s'affaisse de ce côté
  const fit = c.ramp || c.onDeck || (track.relief && !c.air) ? 45 : track.relief ? 5 : 12; c.pitchV += (pitch - c.pitchV) * Math.min(1, dt * fit); c.rollV += (roll - c.rollV) * Math.min(1, dt * (track.relief && !c.air ? 45 : 10));
  if (c.loop) {                                   // dans le looping : les quatre roues sont posées sur la bande
    const l = c.loop; loopPose(l.L, l.th, (l.w0 || 0) * Math.max(0, 1 - Math.max(0, l.th) / 1.2), _lp); v.root.position.set(_lp.x, _lp.y, _lp.z);
    _s.set(_lp.fx, _lp.fy, _lp.fz); _p.set(_lp.ux, _lp.uy, _lp.uz); _m.makeBasis(_s, _p, new THREE.Vector3().crossVectors(_s, _p)); v.root.quaternion.setFromRotationMatrix(_m);
  } else {
    v.root.rotation.set(c.rollV + c.tumble, -c.a, c.pitchV + (c.flip || 0));
    if (c.flip) { const s = Math.sin(c.flip), k = Math.cos(c.flip); v.root.position.y = Math.max(c.y + 16, (c.gy || 0) + Math.max(47 * Math.abs(s) + 16 * k, 45 * Math.abs(s) - 24 * k)) - 16 * k; v.root.position.x += 16 * s * Math.cos(c.a); v.root.position.z += 16 * s * Math.sin(c.a); }      // salto : autour du milieu de la voiture
    if (c.tumble) {                               // tonneau : la voiture tourne autour de son milieu, et jamais à travers le sol
      const st = Math.sin(c.tumble), ct = Math.cos(c.tumble), low = Math.max(35 * Math.abs(st) + 16 * ct, 21 * Math.abs(st) - 24 * ct);
      v.root.position.y = Math.max(c.y + 16, (c.gy || 0) + low) - 16 * ct; v.root.position.x += 16 * st * Math.sin(c.a); v.root.position.z -= 16 * st * Math.cos(c.a);
    }
  }
  // la caisse penche dans les virages et se cabre au turbo, mais les roues restent au sol
  c.leanV = (c.leanV || 0) + (lean - (c.leanV || 0)) * Math.min(1, dt * 10); c.squatV = (c.squatV || 0) + (squat - (c.squatV || 0)) * Math.min(1, dt * 10); v.sprung.rotation.set(c.leanV, 0, c.squatV);
  const slipA = !c.air && !c.loop && sp > 90 ? Math.atan2(-c.vx * Math.sin(c.a) + c.vz * Math.cos(c.a), Math.abs(c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a))) : 0, lock = Math.min(1, Math.max(0, (Math.abs(slipA) - .22) * 5)); c.wheelV = (c.wheelV || 0) + (c.steerV * .5 * (1 - lock) + clamp(slipA, -.62, .62) * lock - (c.wheelV || 0)) * Math.min(1, dt * 14);      // en travers, les roues avant contre-braquent
  const run = c.loop ? c.loop.v * dt : (c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a)) * dt;
  for (let i = 0; i < 4; i++) { const w = v.wheels[i]; w.tyre.rotation.z -= run / w.rad; if (i < 2) w.g.rotation.y = -c.wheelV; w.g.position.y = w.y0 - (c.loop ? 0 : c.air ? 2.5 : Math.max(-3, Math.min(3, c.sus))); }
  if (v.model) {                                  // pièces abîmées : l'aileron pend et bat au vent, la coque mal fixée claque, la roue voilée flotte ; la boue s'accumule
    const u = v.modelMat.userData.u, k = Math.min(1, sp / 380), sh = Math.sin(time * 41 + c.id) * k; u.uWear.value.set(clamp(1 - c.hp / 100, 0, 1), c.mud || 0); u.uMud.value.set(c.mudC || 0x6b4a2c); v.wheelMat.userData.u.uWear.value.set(0, (c.mud || 0) * .62); v.wheelMat.userData.u.uMud.value.copy(u.uMud.value);
    v.mwing.visible = (c.wing || 0) < 2; if (c.wing === 1) v.mwing.rotation.set(.34 + sh * .1, .16, -.3 - .12 * k + Math.sin(time * 29) * .06 * k); else v.mwing.rotation.set(0, 0, 0);
    if (c.stage === 1) { v.mshell.rotation.set(.075 + sh * .022, .03, -.06 - Math.abs(sh) * .03); v.mshell.position.y = 1.5 + Math.abs(sh) * 1.8 + Math.max(0, -c.sus) * .5; }
    if (c.fixT > 0) { c.fixT = Math.max(0, c.fixT - dt); if (c.stage < 2) { const k = c.fixT / .6; v.mshell.position.y = (c.stage ? v.mshell.position.y : 0) + 52 * k * k * Math.abs(Math.cos((1 - k) * 4.7)); } }      // réparée : la carrosserie retombe en place en rebondissant
    const bad = c.badWheel >= 0 && c.stage < 3 && c.hp < 38 ? c.badWheel : -1; for (let i = 0; i < 4; i++) v.wheels[i].g.rotation.x = i === bad ? (i % 2 ? -1 : 1) * (.26 + .12 * Math.sin(v.wheels[i].tyre.rotation.z)) : 0;
  }
  v.shield.visible = c.shield > 0; if (c.shield > 0) v.shield.scale.setScalar(60 + Math.sin(time * 9) * 2.5);
  const fire = c.boost > 0 && !dead, pow = Math.min(1.5, .6 + (c.boostPow || 1.5) * .35);
  v.flame.visible = fire && !v.model; if (v.flame.visible) v.flame.scale.set(1, (.8 + Math.random() * .5) * pow, 1);
  if (fire && v.model) {                          // la flamme du turbo : une traînée de lueurs à la sortie de l'échappement, blanche au cœur puis dorée
    v.flameT -= dt;
    for (let n = 0; v.flameT <= 0 && n < 3; n++) { v.flameT += .016; _p.set(-47 - Math.random() * 9, 17 + Math.random() * 3, 0).applyQuaternion(v.root.quaternion).add(v.root.position); puff(_p.x, _p.y, _p.z, Math.random() < .35 ? 0xffffff : 0xffcf5a, 1, 16, 5.2 * pow, .15 + Math.random() * .1, 0, 0); }
    if (v.flameT < -.1) v.flameT = 0;
  }
}

/* ---------- particules : des panneaux toujours tournés vers la caméra, aux bords fondus ----------
   Fumée et poussière : une volute peinte, qui grossit et s'efface. Étincelles et flammes : un halo lumineux qui s'ajoute à l'image. */
const FX_VS = `attribute vec4 iPos; attribute vec4 iCol; attribute float iRot; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_vertex>
void main() {
  float c = cos(iRot), s = sin(iRot); vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iPos.w;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 ctr = iPos.xyz; ctr.y = max(ctr.y, iPos.w * 0.5);          // jamais à moitié enfoncé dans le sol
  vec4 mvPosition = viewMatrix * vec4(ctr + right * q.x + up * q.y, 1.0); gl_Position = projectionMatrix * mvPosition; vUv = position.xy * 0.5 + 0.5; vCol = iCol; if (iCol.a <= 1.0) vCol.a *= smoothstep(50.0, 170.0, -mvPosition.z);      // une volute collée à la caméra ne bouche pas la vue
  #include <fog_vertex>
}`;
const FX_SMOKE_FS = `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(map, vUv); float a = t.a * vCol.a; vec3 col = vCol.rgb * (0.6 + 0.55 * t.r);
  if (vCol.a > 1.0) { vec2 q = vUv - 0.5; float k = atan(q.y, q.x); a = step(length(q) * 2.0, 0.8 + 0.09 * sin(k * 3.0 + vCol.g * 70.0) + 0.08 * sin(k * 5.0 + vCol.r * 50.0)) * min(1.0, (vCol.a - 1.0) * 1.4); col = vCol.rgb * (0.72 + 0.5 * vUv.y); }      // motte de terre, plume : un morceau net
  if (a < 0.004) discard; gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`;
const FX_GLOW_FS = `varying vec2 vUv; varying vec4 vCol;
void main() {
  float d = length(vUv - 0.5) * 2.0, a = pow(max(0.0, 1.0 - d), 1.7) * vCol.a; if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), pow(max(0.0, 1.0 - d * 1.7), 2.0) * 0.75), a);
}`;
function smokeTex() {                             // une volute : des boules de coton qui se chevauchent, plus claires sur le dessus
  return canvasTex(128, 128, g => {
    const R = seeded(4711);
    for (let i = 0; i < 16; i++) {
      const a = R() * TAU, d = R() * 21, r = 19 + R() * 17, x = 64 + Math.cos(a) * d, y = 66 + Math.sin(a) * d * .85;
      const gr = g.createRadialGradient(x, y - r * .3, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(.55, 'rgba(190,190,190,.3)'); gr.addColorStop(1, 'rgba(120,120,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  });
}
function makeFxMesh(fs, blending, smoke) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4), rot = new THREE.InstancedBufferAttribute(new Float32Array(MAXP), 1);
  for (const a of [pos, col, rot]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', pos); g.setAttribute('iCol', col); g.setAttribute('iRot', rot); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ uniforms: smoke ? THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]) : {}, vertexShader: smoke ? FX_VS : FX_VS.replace(/#include <fog_\w+>/g, ''), fragmentShader: fs,
    fog: smoke, transparent: true, depthWrite: false, blending });
  if (smoke) mat.uniforms.map.value = smokeTex();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = smoke ? 6 : 7; m.userData.fx = { pos, col, rot }; return m;
}
function puff(x, y, z, hex, n, spd, r, life, vy, grav, alpha) {
  const glow = GLOW.has(hex);
  for (let k = 0; k < n; k++) {
    if (puffs.length >= MAXP) puffs.shift();
    const a = Math.random() * TAU, v = spd * (.3 + Math.random() * .7);
    puffs.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (vy || 0) * (.5 + Math.random() * .8), g: grav === undefined ? -40 : grav, r: r * (.6 + Math.random() * .8), life, max: life, col: hex, rot: Math.random() * 6, spin: (Math.random() - .5) * 2.4, kind: glow ? 1 : 0, al: alpha || .78 });
  }
}
/* Un morceau lancé dans une direction précise : motte de terre, grain de sable, éclat de peinture, plume (drag élevé : elle flotte). */
function clod(x, y, z, vx, vy, vz, r, life, hex, grav, drag) {
  if (puffs.length >= MAXP) puffs.shift(); puffs.push({ x, y, z, vx, vy, vz, g: grav === undefined ? 950 : grav, r, life, max: life, col: hex, rot: Math.random() * 6, spin: rnd(16), kind: 3, al: 1, drag: drag || .5 });
}
/* Une voiture est-elle assez près d'un joueur pour que ses gerbes se voient ? */
function inSight(x, z) { return views.some(V => V.p >= 0 && Math.hypot(V.cam.position.x - x, V.cam.position.z - z) < 1500); }
/* ---------- débris (pièces de voiture, blocs de barrière...) qui restent sur la piste ---------- */
function addDebris(o, x, y, z, vx, vy, vz, rest) {
  o.position.set(x, y, z); dynGroup.add(o);
  debris.push({ o, vx, vy, vz, rx: (Math.random() - .5) * 16, ry: (Math.random() - .5) * 10, rz: (Math.random() - .5) * 16, h: rest || 5, live: true, cost: o.userData.cost || 0, rad: o.userData.rad || 13, age: 0, near: -1 });
  if (debris.length > 90) dynGroup.remove(debris.shift().o);
  // les pièces détaillées (carrosseries, châssis, roues) coûtent cher à dessiner : au-delà d'un certain total, les plus anciennes disparaissent
  let tot = 0; for (const d of debris) tot += d.cost;
  for (let i = 0; tot > DEBRIS_TRIS && i < debris.length - 1; i++) if (debris[i].cost) { tot -= debris[i].cost; dynGroup.remove(debris[i].o); debris.splice(i--, 1); }
}
function flash(x, y, z, r, hex, dur, ring) {
  if (!ring) { if (puffs.length >= MAXP) puffs.shift(); puffs.push({ x, y, z, vx: 0, vz: 0, vy: 0, g: 0, r, life: dur, max: dur, col: hex, rot: 0, spin: 0, kind: 2 }); return; }
  const m = new THREE.Mesh(geoCache.fring || (geoCache.fring = new THREE.RingGeometry(.82, 1, 40)), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); dynGroup.add(m); flashes.push({ m, t: 0, dur, r });
}

/* ---------- barrières ---------- */
function setBlockMatrix(tr, i) {
  const b = tr.blocks[i];
  _e.set(0, -b.a, b.p, 'YZX'); _q.setFromEuler(_e); const h = b.alive ? (tr.arena ? 36 : 17) : 5, log = tr.def.deco === 'park'; _p.set(b.x, b.y + (log ? (b.alive ? 6.5 : -2) : h / 2), b.z); _s.set(b.len - (log ? 1 : 2), log ? 17 : h, log ? 17 : b.alive ? 11 : 9);   // un bloc arraché laisse son socle
  blockMesh.setMatrixAt(i, _m.compose(_p, _q, _s));
}
/* Arrache les blocs autour d'un point : ils deviennent des débris. Retourne le nombre de blocs arrachés. */
function knockBlocks(tr, x, z, rad, nx, nz, spd, y) {
  let n = 0;
  for (let i = 0; i < tr.blocks.length; i++) {
    const b = tr.blocks[i]; if (!b.alive || b.fixed || (tr.relief && Math.abs(b.y - (y || 0)) > 50)) continue; const dx = b.x - x, dz = b.z - z; if (dx * dx + dz * dz > rad * rad) continue;
    b.alive = false; setBlockMatrix(tr, i); n++;
    let m; if (tr.def.deco === 'park') { m = new THREE.Mesh(logGeo(), logMat()); m.scale.set(b.len - 2, 17, 17); m.material = logMat(); } else m = boxMesh(b.len - 2, 17, 11, lam(b.col), 0, 0, 0); m.rotation.y = -b.a; m.castShadow = true;
    addDebris(m, b.x, b.y + 9, b.z, nx * spd * (.4 + Math.random() * .5) + (Math.random() - .5) * 120, 160 + Math.random() * 260, nz * spd * (.4 + Math.random() * .5) + (Math.random() - .5) * 120, 6);
  }
  if (n) blockMesh.instanceMatrix.needsUpdate = true;
  return n;
}

/* ---------- route, raccourcis et marquages ---------- */
function stripGeo(cnt, closed, sx, sz, tx, tz, hw, y, step, vLen, tr) {
  const pos = [], uv = [], nor = [], idx = [], n = closed ? cnt + 1 : cnt;
  for (let k = 0; k < n; k++) {
    const i = k % cnt, w = typeof hw === 'number' ? hw : hw[i], nx = -tz[i], nz = tx[i], v = k * step / vLen;
    pos.push(sx[i] - nx * w, y, sz[i] - nz * w, sx[i] + nx * w, y, sz[i] + nz * w); uv.push(0, v, 1, v); nor.push(0, 1, 0, 0, 1, 0);
    if (k < n - 1 && !(tr && onStreet(tr, sx[i]) && onStreet(tr, sx[(k + 1) % cnt]))) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }      // dans la rue, le bitume remplace la terre
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (tr) { const at = []; for (let k = 0; k < n; k++) { const i = k % cnt, w = hw[i]; at.push(...rutAttr(tr, i, -w, k), ...rutAttr(tr, i, w, k)); } g.setAttribute('aRut', new THREE.Float32BufferAttribute(at, 4)); }
  return g;
}
function makeRoadTex(tr) {
  const th = tr.def.theme, ri = IMG.road[tr.index];
  const t = canvasTex(512, 512, (c, W, H) => {
    c.fillStyle = th.road; c.fillRect(0, 0, W, H);
    if (ri) c.drawImage(ri, 0, 0, W, H); else { const R = seeded(77); for (let k = 0; k < 2400; k++) { c.fillStyle = R() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 4); } }
    if (tr.def.style === 'asphalt') {             // vibreurs rouges et blancs, lignes de rive, pointillés au centre
      for (const x0 of [0, W - 24]) { c.fillStyle = '#e23b3b'; c.fillRect(x0, 0, 24, H / 2); c.fillStyle = '#f6f4ee'; c.fillRect(x0, H / 2, 24, H / 2); }
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(31, 0, 7, H); c.fillRect(W - 38, 0, 7, H); c.fillRect(W / 2 - 4, H * .1, 8, H * .4);
    } else {                                       // piste en terre : accotements plus sombres, bordure tassée
      for (const [x0, x1] of [[0, 70], [W, W - 70]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 70, H); }
      c.fillStyle = th.kerb; c.fillRect(0, 0, 14, H); c.fillRect(W - 14, 0, 14, H); c.fillStyle = th.kerbDark; c.fillRect(14, 0, 5, H); c.fillRect(W - 19, 0, 5, H);
    }
  });
  t.wrapT = THREE.MirroredRepeatWrapping; return t;
}
function makeCutTex(tr) {
  const t = canvasTex(128, 128, (c, W, H) => {
    c.fillStyle = tr.def.theme.cut; c.fillRect(0, 0, W, H);
    const R = seeded(5); for (let k = 0; k < 260; k++) { c.fillStyle = R() < .6 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.1)'; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 4); }
    c.fillStyle = '#ffb21f'; for (const y0 of [8, 72]) { c.beginPath(); c.moveTo(W * .2, y0 + 44); c.lineTo(W * .5, y0); c.lineTo(W * .8, y0 + 44); c.lineTo(W * .68, y0 + 44); c.lineTo(W * .5, y0 + 18); c.lineTo(W * .32, y0 + 44); c.closePath(); c.fill(); }
    for (const x0 of [0, W - 9]) for (let y = 0; y < H; y += 32) { c.fillStyle = '#ffd24a'; c.fillRect(x0, y, 9, 16); c.fillStyle = '#23262e'; c.fillRect(x0, y + 16, 9, 16); }
  });
  t.wrapT = THREE.RepeatWrapping; return t;
}
function makeGate(tr, cu) {
  const W2 = gateHalf(tr, cu), j = cu.gate, a = Math.atan2(cu.tz[j], cu.tx[j]);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xff4b4b }), post = lam(0x2b3040);
  const tex = canvasTex(256, 96, (c, W, H) => {
    c.fillStyle = '#141a2c'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd24a'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
    c.fillStyle = '#ffd24a'; c.save(); c.translate(44, H / 2); const s = 3.6; c.beginPath(); c.moveTo(2 * s, -9 * s); c.lineTo(-5 * s, 1 * s); c.lineTo(-.5 * s, 1 * s); c.lineTo(-2 * s, 9 * s); c.lineTo(5 * s, -1 * s); c.lineTo(.5 * s, -1 * s); c.closePath(); c.fill(); c.restore();
    c.fillStyle = '#fff'; c.font = '800 62px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(Math.round(cu.cost * 100) + '%', W / 2 + 26, H / 2 + 4);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2 * W2 - 14, 46), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); sign.position.set(0, 226, 0); sign.rotation.y = -Math.PI / 2; sign.scale.set(1.25, 1.5, 1);
  const g = grp(boxMesh(10, 270, 10, post, 0, 135, -W2), boxMesh(10, 270, 10, post, 0, 135, W2), boxMesh(12, 14, 2 * W2 + 10, lightMat, 0, 268, 0), boxMesh(12, 8, 2 * W2 + 10, lightMat, 0, 186, 0), sign);
  g.position.set(cu.sx[j], cu.fly ? cu.sy[j] : 0, cu.sz[j]); g.rotation.y = -a; shadowed(g); sign.castShadow = false; sign.userData.own = true;
  return { g, lightMat };
}
/* Les portiques des raccourcis passent au vert pour le joueur dont la jauge de boost est pleine. */
function setGates(full) { for (const g of gateVis) g.lightMat.color.set(full ? 0x35d873 : 0xff4b4b); }
const HAZ_COL = { water: [0x4fa9e2, 0x8fd0f2], mud: [0x57391f, 0x75502f], oil: [0x17181d, 0x3b3352] };
function makeHazard(h) {
  const col = HAZ_COL[h.kind], g = new THREE.Group();
  for (const [ox, oz, k, ci] of [[0, 0, 1, 0], [.5, .35, .6, 0], [-.45, .3, .5, 0], [.1, -.5, .55, 0], [-.25, -.2, .4, 1]]) { const m = new THREE.Mesh(flatCircle(), lam(col[ci])); m.scale.setScalar(h.r * k); m.position.set(h.x + ox * h.r, .9 + ci * .2, h.z + oz * h.r); g.add(m); }
  const m = merged(g); m.castShadow = false; m.receiveShadow = true; m.userData.own = true; return m;
}

/* ---------- éléments de piste ---------- */
function makeRamp(r) {
  const L = r.len, H = r.h, w = r.w / 2, A0 = [0, 0, -w], A1 = [0, 0, w], B0 = [L, 0, -w], B1 = [L, 0, w], C0 = [L, H, -w], C1 = [L, H, w];
  const pos = [].concat(A0, A1, C1, A0, C1, C0, B0, C0, C1, B0, C1, B1, A0, C0, B0, A1, B1, C1);
  const uv = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  g.addGroup(0, 6, 0); g.addGroup(6, 12, 1);
  const tex = matCache.rampTex || (matCache.rampTex = canvasTex(128, 64, (c, W, Hh) => { c.fillStyle = '#f2a93b'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff6df'; for (let x = 8; x < W; x += 30) { c.beginPath(); c.moveTo(x, 54); c.lineTo(x + 11, 14); c.lineTo(x + 22, 54); c.lineTo(x + 15, 54); c.lineTo(x + 11, 34); c.lineTo(x + 7, 54); c.closePath(); c.fill(); } c.fillStyle = '#c9781a'; c.fillRect(0, 0, W, 5); }));
  const m = new THREE.Mesh(g, [new THREE.MeshLambertMaterial({ map: tex }), lam(0xb96f1c)]); m.position.set(r.x, 0, r.z); m.rotation.y = -r.a; m.castShadow = true; m.receiveShadow = true; m.userData.own = true; return m;
}
let loopVis = [];
/* Le looping : une bande épaisse (dessus rayé, dessous uni) entre deux tubes. Il devient translucide quand il se trouve entre la caméra et la voiture du joueur. */
function makeLoop(L) {
  const S = 80, hw = L.hw, top = [], bot = [], uv = [], idx = [], rdx = [], lp = [], rp = [];
  for (let k = 0; k <= S; k++) {
    const th = k / S * TAU; loopPose(L, th, 0, _lp); const ox = -_lp.ux * 5, oy = -_lp.uy * 5, oz = -_lp.uz * 5;
    for (const w of [-hw, hw]) {
      loopPoint(L, th, w, _lp); top.push(_lp.x, _lp.y, _lp.z); bot.push(_lp.x + ox, Math.max(.4, _lp.y + oy), _lp.z + oz);
      loopPoint(L, th, w + Math.sign(w) * 2, _lp); (w < 0 ? lp : rp).push(new THREE.Vector3(_lp.x + ox * .4, Math.max(1.5, _lp.y + oy * .4), _lp.z + oz * .4));
    }
    uv.push(0, k / 5, 1, k / 5); if (k < S) { const q = k * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); rdx.push(q, q + 3, q + 1, q, q + 2, q + 3); }
  }
  const geo = (p, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const tex = matCache.loopTex || (matCache.loopTex = canvasTex(64, 64, (c, W, H) => { c.fillStyle = '#ff8a1f'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffd24a'; c.fillRect(0, 0, W, H / 2); c.fillStyle = '#ffffff'; c.fillRect(W / 2 - 3, 0, 6, H); }));
  tex.wrapT = THREE.RepeatWrapping;
  const mats = [new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ color: 0xe8791a, side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ color: 0x2a4bd0 })];
  const out = grp(new THREE.Mesh(geo(top, idx), mats[0]), new THREE.Mesh(geo(bot, rdx), mats[1]));
  for (const pts of [lp, rp]) out.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 4, 6, false), mats[2]));
  out.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.own = true; } }); loopVis.push({ L, mats, a: 1 }); return out;
}
/* Repères au sol devant le looping : des flèches dans la voie d'entrée. */
function makeLoopLane(L) {
  const t = matCache.laneTex || (matCache.laneTex = canvasTex(256, 64, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,226,120,.95)'; for (let x = 8; x < W; x += 62) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x + 26, H / 2); c.lineTo(x, H - 8); c.lineTo(x + 15, H - 8); c.lineTo(x + 41, H / 2); c.lineTo(x + 15, 8); c.closePath(); c.fill(); } }));
  const u = -150, m = flatMesh(t, 170, 62, L.x + L.ca * u, L.z + L.sa * u, L.a, 1); m.material.transparent = true; m.material.depthWrite = false; return m;
}
function makeBumper(b) {
  const ring = new THREE.Mesh(geoCache.bring || (geoCache.bring = new THREE.TorusGeometry(24, 5.5, 8, 20)), lam(0xe5383b)); ring.rotation.x = Math.PI / 2; ring.position.y = 13;
  const cap = cylMesh(17, 17, 8, 16, new THREE.MeshLambertMaterial({ color: 0xffd24a, emissive: 0x000000 }), 0, 25, 0);
  const g = grp(cylMesh(21, 23, 21, 16, lam(0xf4f4f0), 0, 10.5, 0), ring, cap); g.position.set(b.x, 0, b.z); shadowed(g); return { g, ring, cap };
}
function makeBoxVis() {
  const tex = matCache.qTex || (matCache.qTex = canvasTex(64, 64, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffcf3d'); g.addColorStop(1, '#ff7a1a'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(3, 3, W - 6, H - 6); c.fillStyle = '#fff'; c.font = '800 46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', W / 2, H / 2 + 3); }));
  const m = new THREE.Mesh(geoCache.box, matCache.qMat || (matCache.qMat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0x4a2a00 }))); m.scale.setScalar(32); m.castShadow = true; return m;
}
/* Cadeau de réparation : papier vert brillant, ruban et nœud rouges, clé plate dans une pastille blanche, et une colonne de lumière verte qui se voit de loin. */
function giftPaper(side) {
  return canvasTex(256, 256, (c, W) => {
    const g = c.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#2fd07c'); g.addColorStop(.5, '#12a055'); g.addColorStop(1, '#0b7a40'); c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 7; for (let k = -W; k < W * 2; k += 32) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + W, W); c.stroke(); }
    const band = up => { const q = up ? c.createLinearGradient(100, 0, 156, 0) : c.createLinearGradient(0, 100, 0, 156); q.addColorStop(0, '#a3101c'); q.addColorStop(.3, '#f04450'); q.addColorStop(.55, '#d41f2e'); q.addColorStop(1, '#8c0c17'); c.fillStyle = q; if (up) c.fillRect(100, 0, 56, W); else c.fillRect(0, 100, W, 56); };
    band(true); if (!side) { band(false); return; }
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.arc(128, 138, 82, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 132, 80, 0, TAU); c.fill();
    c.save(); c.translate(128, 132); c.rotate(Math.PI / 4); c.fillStyle = '#0f8d4a'; c.fillRect(-13, -40, 26, 80);      // la clé plate : un manche et deux mâchoires ouvertes
    for (const s of [-1, 1]) { c.beginPath(); c.arc(0, s * 42, 28, 0, TAU); c.fill(); } c.fillStyle = '#fff'; for (const s of [-1, 1]) c.fillRect(-10, s > 0 ? 42 : -74, 20, 32); c.restore();
  });
}
function giftBow() {
  const red = lam(0xe0242f), dark = lam(0xa81420), T = (x, rz) => { const m = new THREE.Mesh(new THREE.TorusGeometry(7.5, 3.1, 8, 16), red); m.scale.set(1.15, .8, 1.5); m.position.set(x, 7, 0); m.rotation.z = rz; return m; }, tail = (x, z, ry) => { const m = boxMesh(17, 1.4, 6.5, dark, x, 1.2, z); m.rotation.y = ry; return m; };
  return mergeGeo(grp(T(-9.5, .45), T(9.5, -.45), sphMesh(4.6, red, 0, 5.5, 0), tail(-9, 7, .7), tail(9, 7, -.7)));
}
function makeGiftVis() {
  geoCache.box = geoCache.box || new THREE.BoxGeometry(1, 1, 1);
  const M = matCache.gift || (matCache.gift = (() => { const mk = side => { const t = giftPaper(side); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .22, roughness: .36, envMapIntensity: .6 }); }, s = mk(true), t = mk(false); return [s, s, t, t, s, s]; })());
  const glow = matCache.giftGlow || (matCache.giftGlow = new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, alphaMap: canvasTex(4, 64, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fillRect(0, 0, W, H); }) }));
  const body = new THREE.Mesh(geoCache.box, M), lid = new THREE.Mesh(geoCache.box, M[2]), bow = new THREE.Mesh(geoCache.giftBow || (geoCache.giftBow = giftBow()), vcMat()), ray = new THREE.Mesh(geoCache.giftRay || (geoCache.giftRay = new THREE.CylinderGeometry(25, 21, 170, 20, 1, true).translate(0, 62, 0)), glow);
  body.scale.set(34, 30, 34); lid.scale.set(38, 7, 38); lid.position.y = 16; bow.position.y = 19.5; body.castShadow = lid.castShadow = bow.castShadow = true; return grp(body, lid, bow, ray);
}
function makeMineVis() { const light = sphMesh(5, basic(0xff2a2a, 1), 0, 11, 0); const g = shadowed(grp(cylMesh(15, 18, 9, 12, lam(0x2a2d35), 0, 4.5, 0), light)); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.add(boxMesh(5, 4, 5, lam(0x8b9099), Math.cos(a) * 17, 4, Math.sin(a) * 17)); } g.userData.light = light; return g; }
function makeMissileVis(hex) {
  const body = cylMesh(4.5, 4.5, 24, 8, lam(0xf4f4f0), 0, 0, 0); body.rotation.z = -Math.PI / 2;
  const nose = cylMesh(.5, 4.5, 10, 8, lam(hex), 17, 0, 0); nose.rotation.z = -Math.PI / 2;
  return shadowed(grp(body, nose, boxMesh(8, 14, 1.5, lam(hex), -10, 0, 0), boxMesh(8, 1.5, 14, lam(hex), -10, 0, 0)));
}
function makeOilVis(r) { const m = new THREE.Mesh(flatCircle(), basic(0x121318, .92)); m.scale.setScalar(r); m.renderOrder = 2; return m; }
function makePropVis(kind) { const m = new THREE.Mesh(geoCache['prop' + kind] || (geoCache['prop' + kind] = mergeGeo(propParts(kind))), vcMat()); m.castShadow = true; return m; }
function propParts(kind) {
  if (kind === 'ball') { const g = new THREE.Group(), cols = [0xe5383b, 0xffffff, 0x2f6fed, 0xffffff, 0xf6b40e, 0xffffff]; for (let k = 0; k < 6; k++) g.add(new THREE.Mesh(new THREE.SphereGeometry(30, 5, 14, k * TAU / 6, TAU / 6), lam(cols[k]))); return g; }
  if (kind === 'cone') return grp(cylMesh(2.5, 11, 28, 10, lam(0xff7a1a), 0, 15, 0), cylMesh(6.3, 8, 6, 10, lam(0xffffff), 0, 14, 0), boxMesh(26, 3, 26, lam(0xff7a1a), 0, 1.5, 0));
  if (kind === 'tyre') { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(cylMesh(19, 19, 10, 14, lam(i === 1 ? 0x2c2e35 : 0x1d1e24), (i - 1) * 1.5, 5 + i * 10.5, 0)); g.add(cylMesh(9, 9, 1, 12, lam(0x0d0d10), 3, 31.6, 0)); return g; }
  if (kind === 'crate') return grp(boxMesh(32, 32, 32, lam(0xc08a4c), 0, 16, 0), boxMesh(33, 5, 33, lam(0x8e5f2c), 0, 4, 0), boxMesh(33, 5, 33, lam(0x8e5f2c), 0, 28, 0));
  return grp(cylMesh(14, 14, 32, 14, lam(0xd92b2b), 0, 16, 0), cylMesh(14.6, 14.6, 4, 14, lam(0x2a2d35), 0, 9, 0), cylMesh(14.6, 14.6, 4, 14, lam(0x2a2d35), 0, 23, 0), cylMesh(8, 8, 1, 10, lam(0xffd24a), 0, 32.3, 0));   // baril explosif
}

/* ---------- décors peints : des panneaux qui pivotent pour toujours faire face à la caméra, dessinés en une seule fois ---------- */
const SPRITE_VS = `attribute vec2 corner; varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 p = position + right * corner.x + vec3(0.0, corner.y, 0.0);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; vUv = uv;
  #include <fog_vertex>
}`;
const SPRITE_FS = `uniform sampler2D map; uniform vec3 tint; varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb * tint, 1.0);
  #include <fog_fragment>
}`;
/* Trop près de la rue pour planter un décor large de w ? */
function nearStreet(tr, x, w) { return !!tr.street && x > tr.street.x0 - 30 - w * .5 && x < tr.street.x1 + 30 + w * .5; }
function buildSprites(tr) {
  const art = ART[tr.index].sprites, R = seeded(991 + tr.index * 131), bag = [], pos = [], cor = [], uv = [], idx = [], spots = [], blobs = new THREE.Group();
  art.forEach((s, k) => { for (let i = 0; i < s.n; i++) bag.push(k); });
  const put = (x, z, k, sc) => {
    const s = art[k], h = s.h * sc, w = h * s.ar, b = pos.length / 3;
    for (const [cx, cy, u, v] of [[-w / 2, 0, s.u0, s.v0], [w / 2, 0, s.u1, s.v0], [w / 2, h, s.u1, s.v1], [-w / 2, h, s.u0, s.v1]]) { pos.push(x, 0, z); cor.push(cx, cy); uv.push(u, v); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3); spots.push([x, z, w]);
    const m = new THREE.Mesh(flatCircle(), lam(0)); m.scale.set(w * .42, 1, w * .2); m.position.set(x, 1.2, z); blobs.add(m);
  };
  if (tr.def.deco === 'park') parkSpots(tr, R, put, art); else if (tr.arena) arenaSpots(tr, R, put, art); else {
  const sea = z => tr.tide && z > tr.tide.high - 60;
  // à l'intérieur du terrain, à l'écart de la piste
  for (let k = 0; k < 6000 && spots.length < 170; k++) {
    const x = 40 + R() * (WW - 80), z = 40 + R() * (WH - 80), ki = bag[Math.floor(R() * bag.length)], s = art[ki], sc = .85 + R() * .4, w = s.h * sc * s.ar;
    if (sea(z) || nearStreet(tr, x, w) || trackHit(tr, x, z).m < 70 + w * .5 || tr.jets.some(j => Math.hypot(j.x - x, j.z - z) < 170) || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .5 + 40) || tr.loops.some(L => Math.hypot(L.x - x, L.z - z) < 280)) continue;
    put(x, z, ki, sc);
  }
  // une ceinture de grands décors tout autour, pour fermer l'horizon
  const P = 2 * (WW + WH);
  for (let k = 0; k < 130; k++) {
    let d = (k + R() * .7) / 130 * P, off = 150 + R() * 620, x, z;
    if (d < WW) { x = d; z = -off; } else if ((d -= WW) < WH) { x = WW + off; z = d; } else if ((d -= WH) < WW) { x = WW - d; z = WH + off; } else { x = -off; z = WH - (d - WW); }
    if (!sea(z) && !nearStreet(tr, x, 300)) put(x, z, R() < .55 ? 0 : bag[Math.floor(R() * bag.length)], 1.1 + R() * .8);
  }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(cor, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, tint: { value: new THREE.Color(1, 1, 1) } }]), vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, fog: true, side: THREE.DoubleSide });
  spriteMesh = new THREE.Mesh(g, mat); spriteMesh.frustumCulled = false; spriteMesh.visible = false; spriteMesh.userData.own = true; worldGroup.add(spriteMesh);
  // une ombre douce au pied de chaque décor
  const sm = new THREE.Mesh(mergeGeo(blobs), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  sm.userData.own = true; sm.renderOrder = 2; worldGroup.add(sm);
}

/* ---------- bords de piste : gravier, vibreurs, fanions, chevrons, portiques ---------- */
const RUNTEX = {};
/* Matière de la bande de dégagement : gravier teinté selon le décor, copeaux de bois sur l'aire de jeux. */
function runMat(tr) {
  const park = tr.def.deco === 'park', kind = park ? 'chips' : 'gravel', m = new THREE.MeshLambertMaterial({ color: tr.def.theme.run || 0xffffff, vertexColors: true, transparent: park, depthWrite: !park, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.userData.kind = kind; runTexture(m, tr); return rutMat(m, park ? 'dirt' : 'pale', tr.L);
}
function runTexture(m, tr) {
  const k = m.userData.kind, im = IMG.run[k], id = k + (im ? 1 : 0); if (m.userData.id === id) return; m.userData.id = id;
  if (!RUNTEX[id]) { if (im) { const t = RUNTEX[id] = new THREE.Texture(im); t.anisotropy = maxAniso; t.needsUpdate = true; } else RUNTEX[id] = canvasTex(256, 256, (c, W, H) => { const R = seeded(31); c.fillStyle = k === 'chips' ? '#a56f3b' : '#b3a68e'; c.fillRect(0, 0, W, H); for (let q = 0; q < 2600; q++) { c.fillStyle = R() < .5 ? 'rgba(40,28,16,.22)' : 'rgba(255,248,230,.3)'; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 3); } }); RUNTEX[id].wrapS = RUNTEX[id].wrapT = THREE.RepeatWrapping; }
  m.map = RUNTEX[id]; m.needsUpdate = true;
}
/* Courbure signée de la piste au point i (positive : elle tourne à droite). */
function bendAt(tr, i) { const N = tr.N, p = (i - 9 + N) % N, q = (i + 9) % N; return Math.atan2(tr.tx[p] * tr.tz[q] - tr.tz[p] * tr.tx[q], tr.tx[p] * tr.tx[q] + tr.tz[p] * tr.tz[q]) / (18 * tr.L / N); }
let runMesh = [];
function buildEdges(tr) {
  const N = tr.N, step = tr.L / N, park = tr.def.deco === 'park', mat = runMat(tr), run = i => tr.half[i] - tr.rd[i], tile = tr.L / Math.round(tr.L / 270), th = tr.def.theme; runMesh = [];
  for (const [i0, n] of runsOf(tr, i => run(i) > 3 && !onStreet(tr, tr.sx[i]) && (!park || tr.surf[i] === SURF.dirt))) for (const s of [-1, 1]) {
    const m = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const a = tr.rd[i] - 34, b = tr.half[i] + 9, o = b + 46 + 9 * Math.sin(i * .7) + 7 * Math.sin(i * .31), C = [[a, .42, a / tile, 1], [b, .42, b / tile, 1]]; if (park) C.push([o, .3, o / tile, 0]); return s > 0 ? C : C.reverse().map(q => [-q[0], q[1], -q[2], q[3]]); }, tile), mat), false); m.renderOrder = -4; worldGroup.add(m); runMesh.push(m);
  }
  // vibreurs : bandes de couleur au bord de la route, dans les virages
  const cols = park ? ['#f6b40e', '#2a66c4'] : tr.def.style === 'asphalt' ? ['#e23b3b', '#f6f4ee'] : ['#d8332f', '#f3efe4'], kt = canvasTex(32, 64, (c, W, H) => { c.fillStyle = cols[0]; c.fillRect(0, 0, W, H / 2); c.fillStyle = cols[1]; c.fillRect(0, H / 2, W, H / 2); const R = seeded(9); for (let q = 0; q < 260; q++) { c.fillStyle = R() < .6 ? 'rgba(70,45,25,.16)' : 'rgba(255,255,255,.12)'; c.fillRect(R() * W, R() * H, 1 + R() * 4, 1 + R() * 3); } }); kt.wrapS = kt.wrapT = THREE.RepeatWrapping;
  const km = new THREE.MeshLambertMaterial({ map: kt, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), turn = new Uint8Array(N); for (let i = 0; i < N; i++) if (Math.abs(bendAt(tr, i)) > 1 / 1500) for (let k = -10; k <= 10; k++) turn[(i + k + N) % N] = 1;
  for (const [i0, n] of runsOf(tr, i => turn[i] && run(i) > 18 && tr.surf[i] !== SURF.wood && tr.surf[i] !== SURF.slide)) if (n > 12) for (const s of [-1, 1]) {
    const m = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const a = tr.rd[i] - 5, C = [[a, .9, 0], [a + 9, 2.6, .4], [a + 24, 1, 1]]; return s > 0 ? C : C.reverse().map(q => [-q[0], q[1], q[2]]); }, 92), km), false); m.userData.km = true; m.renderOrder = -1; worldGroup.add(m);
  }
  // fanions le long des lignes droites : ils défilent et donnent la vitesse ; chevrons à l'extérieur des virages
  const flags = [], signs = [], clear = (x, z, r) => trackHit(tr, x, z).m > r && !nearStreet(tr, x, 40) && !inWalk(tr, x, z, r) && !tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 60) && !(tr.swing && Math.abs(x - tr.swing.x) < 260) && !(tr.disc && Math.hypot(x - tr.disc.x, z - tr.disc.z) < 420) && x > -60 && z > -60;
  for (let i = 0; i < N; i += 24) {
    if ((park && tr.surf[i] !== SURF.dirt) || tr.sy[i] > 1) continue; const b = bendAt(tr, i), straight = Math.abs(b) < 1 / 1600;
    for (const s of [-1, 1]) { const w = (tr.half[i] + 30) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (!clear(x, z, 17)) continue; if (straight) flags.push([x, z, i, s]); else if (s * b < 0 && Math.abs(b) > 1 / 1200) signs.push([x, z, Math.atan2(tr.tz[i], tr.tx[i]), s]); }
  }
  if (flags.length) {
    const g = flagGeo(), F = own(new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), flags.length), false, false); F.frustumCulled = false;
    flags.forEach(([x, z, i], k) => { F.setMatrixAt(k, _m.compose(_p.set(x, 0, z), _q.setFromEuler(_e.set(0, -Math.atan2(tr.tz[i], tr.tx[i]) + .25 * Math.sin(k * 2.1), 0)), _s.set(1, 1, 1))); F.setColorAt(k, _c.set([0xe5383b, 0xf6b40e, 0x2f6fed, 0x2fb26a][(i / 24 | 0) % 4])); }); worldGroup.add(F);
  }
  if (signs.length) for (const s of [-1, 1]) {
    const L = signs.filter(q => q[3] === s); if (!L.length) continue; const t = matCache['chev' + s] || (matCache['chev' + s] = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, W, H); c.save(); if (s > 0) { c.translate(W, 0); c.scale(-1, 1); } c.fillStyle = '#d8262b'; for (const x of [28, 100, 172]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 30, 14); c.lineTo(x + 66, H / 2); c.lineTo(x + 30, H - 14); c.lineTo(x, H - 14); c.lineTo(x + 36, H / 2); c.closePath(); c.fill(); } c.restore(); c.strokeStyle = '#23262e'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6); }));
    const M = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(104, 50), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), L.length), true, false), P = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(3.4, 3.4, 62, 6), lam(0x4a4d55), L.length * 2), false, false); M.frustumCulled = P.frustumCulled = false;
    L.forEach(([x, z, a], k) => { const r = -a - Math.PI / 2; M.setMatrixAt(k, _m.compose(_p.set(x, 62, z), _q.setFromEuler(_e.set(0, r, 0)), _s.set(1, 1, 1))); for (const e of [0, 1]) P.setMatrixAt(k * 2 + e, _m.compose(_p.set(x + Math.cos(r) * (e ? 38 : -38) + Math.cos(a) * 5, 31, z - Math.sin(r) * (e ? 38 : -38) + Math.sin(a) * 5), _q.set(0, 0, 0, 1), _s.set(1, 1, 1))); }); worldGroup.add(M, P);
  }
  tr.arches.forEach((A, k) => worldGroup.add(makeArch(A, k)));
}
/* Un fanion : un mât blanc et un triangle de tissu (teinté par la couleur de l'objet). */
function flagGeo() {
  const pos = [], col = [], add = (P, c) => { for (const p of P) { pos.push(...p); col.push(c, c, c); } }, r = 2.6, h = 104;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 2, p = [Math.cos(a) * r, 0, Math.sin(a) * r], q = [Math.cos(b) * r, 0, Math.sin(b) * r]; add([p, q, [q[0], h, q[2]], p, [q[0], h, q[2]], [p[0], h, p[2]]], .95); }
  add([[0, h, 0], [0, h - 34, 0], [-52, h - 17, 7]], 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/* Portique : deux mâts gonflables et une banderole au-dessus de la piste. */
function makeArch(A, k) {
  const col = [0xe5383b, 0x2f6fed, 0x2fb26a][k % 3], css = ['#b81f26', '#1f4fb8', '#1c8a4d'][k % 3], g = new THREE.Group(), solid = new THREE.Group(); g.position.set(A.x, 0, A.z); g.rotation.y = -A.a;
  for (const s of [-1, 1]) { solid.add(cylMesh(13, 17, A.h, 12, lam(col), 0, A.h / 2, s * A.w)); for (const y of [.25, .55, .85]) solid.add(cylMesh(16.5, 17.5, 9, 12, lam(0xf6f4ee), 0, A.h * y, s * A.w)); }
  const t = matCache['arch' + k % 3] || (matCache['arch' + k % 3] = canvasTex(1024, 96, (c, W, H) => { c.fillStyle = css; c.fillRect(0, 0, W, H); for (const x0 of [0, W - 128]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#16181f' : '#f7f7f2'; c.fillRect(x0 + i * 32, j * 32, 32, 32); } c.fillStyle = '#fff'; c.font = '900 62px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MINI  BOLIDES', W / 2, H / 2 + 4); }));
  const lm = new THREE.MeshLambertMaterial({ map: t }), cl = lam(col); for (const s of [-1, 1]) { const b = own(new THREE.Mesh(new THREE.PlaneGeometry(2 * A.w - 20, 56), lm), false, false); b.position.set(s * 8.2, A.h - 14, 0); b.rotation.y = s * Math.PI / 2; g.add(b); }
  solid.add(boxMesh(16, 58, 2 * A.w - 20, cl, 0, A.h - 14, 0)); const M = merged(solid); M.userData.own = true; g.add(M);      // tout le portique en une seule pièce : moins d'ordres de dessin pour le téléphone
  return shadowed(g);
}

/* ---------- construction du monde d'un décor ---------- */
function disposeGroup(g) { g.traverse(o => { if (o.isMesh && (o.userData.own || o.isInstancedMesh)) o.geometry.dispose(); }); }
/* Applique les images du décor à mesure qu'elles arrivent (sol, route, ciel, décors peints). Sans elles, le jeu garde des couleurs unies. */
function refreshTextures(tr) {
  const i = tr.index, th = tr.def.theme;
  if (IMG.ground[i] && !TEX.ground[i]) { const t = new THREE.Texture(IMG.ground[i]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(GROUND_SIZE / GROUND_TILE, GROUND_SIZE / GROUND_TILE); t.anisotropy = maxAniso; t.needsUpdate = true; TEX.ground[i] = t; }
  groundMat.map = TEX.ground[i] || null; groundMat.color.set(TEX.ground[i] ? th.groundTint || 0xffffff : th.ground); groundMat.needsUpdate = true;
  for (const m of runMesh) runTexture(m.material, tr);
  if (tr.def.deco === 'park') parkTextures(tr); else if (tr.arena) arenaTextures(tr); else if (roadMesh) { if (roadMesh.material.map) roadMesh.material.map.dispose(); roadMesh.material.map = makeRoadTex(tr); roadMesh.material.needsUpdate = true; }
  if (IMG.sky[i] && !TEX.sky[i]) {
    const t = new THREE.Texture(IMG.sky[i]); t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; TEX.sky[i] = t;
    // couleur de la brume : celle du bas du ciel peint, pour que le sol lointain se fonde dans l'horizon
    const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d'); x.drawImage(IMG.sky[i], 0, 0, 32, 64);
    const d = x.getImageData(0, Math.min(63, Math.round((th.skyG + .035) * 64)), 32, 1).data; let r = 0, g = 0, b = 0; for (let k = 0; k < 32; k++) { r += d[k * 4]; g += d[k * 4 + 1]; b += d[k * 4 + 2]; }
    FOGC[i] = new THREE.Color(r / 32 / 255, g / 32 / 255, b / 32 / 255);
  }
  bricoTextures(); skyMesh.visible = !!TEX.sky[i]; skyMesh.userData.g = th.skyG; setCarEnv(i);
  if (TEX.sky[i]) { skyMesh.material.map = TEX.sky[i]; skyMesh.material.needsUpdate = true; const top = ART[i].top; scene.background.setRGB(top[0] / 255, top[1] / 255, top[2] / 255); scene.fog.color.copy(FOGC[i]); }
  else { scene.background.set(th.sky); scene.fog.color.set(th.sky); }
  if (IMG.props[i] && !TEX.props[i]) { const t = new THREE.Texture(IMG.props[i]); t.anisotropy = maxAniso; t.needsUpdate = true; TEX.props[i] = t; }
  if (spriteMesh) { spriteMesh.visible = !!TEX.props[i]; spriteMesh.material.uniforms.map.value = TEX.props[i] || null; spriteMesh.material.uniforms.tint.value.set(th.spriteTint || 0xffffff); }
}
function flatMesh(tex, len, w, x, z, a, y) { const m = new THREE.Mesh(flatPlane(), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.scale.set(len, 1, w); m.position.set(x, y, z); m.rotation.y = -a; return m; }
function loadTrackWorld(tr) {
  if (worldGroup) { scene.remove(worldGroup); disposeGroup(worldGroup); }
  worldGroup = new THREE.Group(); scene.add(worldGroup);
  const th = tr.def.theme;
  // lumière du décor, accordée à son ciel
  hemiLight.color.set(th.hemi || 0xffffff); hemiLight.groundColor.set(th.hemiG || 0x9a917f); hemiLight.intensity = th.hemiI || .8; sunLight.color.set(th.sun || 0xfff2dc); sunLight.intensity = th.sunI || .62;
  // route et raccourcis : des rubans posés sur le sol
  const step = tr.L / tr.N, vLen = tr.L / (2 * Math.round(tr.L / 560));
  if (tr.def.deco === 'park') { roadMesh = null; buildPark(tr); } else if (tr.arena) roadMesh = buildArena(tr); else {
  roadMesh = new THREE.Mesh(stripGeo(tr.N, true, tr.sx, tr.sz, tr.tx, tr.tz, tr.rd, .7, step, vLen, tr), rutMat(new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tr.def.key === 'parking' ? 'road' : tr.def.key === 'garden' ? 'pale' : 'dirt', tr.L));
  roadMesh.receiveShadow = true; roadMesh.userData.own = true; worldGroup.add(roadMesh);
  }
  if (!tr.arena) buildEdges(tr); else runMesh = []; buildSurprises(tr);
  const cutMat = new THREE.MeshLambertMaterial({ map: makeCutTex(tr), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  gateVis = [];
  for (const cu of tr.cuts) {
    const q0 = cu.fly ? cu.j1 + 14 : 0; if (cu.deck) worldGroup.add(makeDeck(tr, cu));      // q0 : le chemin au sol ne commence qu'après le vol
    const m = new THREE.Mesh(stripGeo(cu.M - q0, false, cu.sx.subarray(q0), cu.sz.subarray(q0), cu.tx.subarray(q0), cu.tz.subarray(q0), cu.half, .35, 8, 140), cutMat); m.receiveShadow = true; m.userData.own = true; worldGroup.add(m);
    const g = makeGate(tr, cu); gateVis.push(g); if (tr.def.deco === 'park') m.material = parkCutMat(tr); worldGroup.add(g.g);
  }
  const chk = matCache.chk || (matCache.chk = canvasTex(32, 160, (c, W, H) => { for (let r = 0; r < 10; r++) for (let k = 0; k < 2; k++) { c.fillStyle = (r + k) % 2 ? '#1c1c22' : '#f7f7f2'; c.fillRect(k * 16, r * 16, 16, 16); } }));
  chk.magFilter = THREE.NearestFilter;
  if (!tr.arena) worldGroup.add(flatMesh(chk, 40, tr.rd[0] * 2, tr.sx[0], tr.sz[0], Math.atan2(tr.tz[0], tr.tx[0]), 1));
  padTex = matCache.padTex || (matCache.padTex = canvasTex(128, 64, (c, W, H) => { c.fillStyle = '#10b6f2'; c.fillRect(0, 0, W, H); c.fillStyle = '#fffbe0'; for (let x = 6; x < W; x += 43) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 20, H / 2); c.lineTo(x, H - 6); c.lineTo(x + 11, H - 6); c.lineTo(x + 31, H / 2); c.lineTo(x + 11, 6); c.closePath(); c.fill(); } }));
  padTex.wrapS = THREE.RepeatWrapping;
  for (const p of tr.pads) worldGroup.add(layOn(flatMesh(padTex, p.len, p.w, p.x, p.z, p.a, p.y + 1), tr, p.x, p.z, p.i));
  for (const h of tr.hazards) worldGroup.add(tr.def.deco === 'park' ? makePuddle(h) : makeHazard(h));
  blockMesh = new THREE.InstancedMesh(tr.def.deco === 'park' ? logGeo().clone() : new THREE.BoxGeometry(1, 1, 1), tr.def.deco === 'park' ? logMat() : new THREE.MeshLambertMaterial({ color: 0xffffff }), tr.blocks.length);
  blockMesh.frustumCulled = false; blockMesh.castShadow = tr.def.deco !== 'park'; blockMesh.receiveShadow = true;
  tr.blocks.forEach((b, i) => { b.col = th.blocks[i % th.blocks.length]; b.alive = true; setBlockMatrix(tr, i); blockMesh.setColorAt(i, _c.set(tr.def.deco === 'park' ? [0xffffff, 0xe9dccb, 0xd8c6ae, 0xf6e6cf][i % 4] : b.col)); });
  worldGroup.add(blockMesh);
  for (const r of tr.ramps) worldGroup.add(makeWoodRamp(r));
  loopVis = []; for (const L of tr.loops) worldGroup.add(makeLoop(L), makeLoopLane(L));
  bumperVis = tr.bumpers.map(b => { const v = makeBumper(b); worldGroup.add(v.g); return v; });
  buildStreet(tr); buildSprites(tr); refreshTextures(tr);
  resetTrackWorld(tr);
}
/* Remet le circuit à neuf avant chaque course. */
function resetTrackWorld(tr) {
  if (dynGroup) scene.remove(dynGroup);
  dynGroup = new THREE.Group(); scene.add(dynGroup);
  puffs.length = 0; BRI.P.length = 0; debris.length = 0; flashes.length = 0; skidN = scorchN = 0; rutReset();
  _m.makeScale(0, 0, 0); for (let i = 0; i < MAXSKID; i++) skidMesh.setMatrixAt(i, _m); for (let i = 0; i < MAXSCORCH; i++) scorchMesh.setMatrixAt(i, _m); skidMesh.instanceMatrix.needsUpdate = true; scorchMesh.instanceMatrix.needsUpdate = true;
  tr.blocks.forEach((b, i) => { b.alive = true; setBlockMatrix(tr, i); }); blockMesh.instanceMatrix.needsUpdate = true; if (blockMesh.instanceColor) blockMesh.instanceColor.needsUpdate = true;
}

/* ---------- mise à jour des effets ---------- */
function updateWorldFx(dt, time, tr) {
  stepPebbles(dt); if (tr.street) stepStreet(dt, time);
  let n = 0, ng = 0;
  for (let k = puffs.length - 1; k >= 0; k--) { const p = puffs[k]; p.life -= dt; if (p.life <= 0) { puffs.splice(k, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 2) { p.y = 2; if (p.kind === 3 && p.g > 0) { p.vx *= .3; p.vz *= .3; p.life = Math.min(p.life, .25); } p.vy *= -.3; } const d = 1 - (p.kind === 3 ? p.drag : 2.5) * dt; p.vx *= d; p.vz *= d; }
  const S = puffMesh.userData.fx, G = glowMesh.userData.fx;
  for (const p of puffs) {
    const f = p.life / p.max, u = 1 - f; let F, i, size, alpha;
    if (p.kind === 0) { F = S; i = n++; size = p.r * (1.5 + 2.3 * Math.sqrt(u)); alpha = p.al * Math.min(1, u * 9) * Math.min(1, f * 1.7); }          // fumée, poussière : grossit et s'efface
    else if (p.kind === 3) { F = S; i = n++; size = p.r; alpha = 1 + Math.min(1, f * 3); }                                                             // motte : garde sa taille
    else if (p.kind === 1) { F = G; i = ng++; size = p.r * (1.1 + 1.5 * f); alpha = Math.min(1, f * 2.2); }                                          // étincelle, flamme : rétrécit
    else { F = G; i = ng++; size = p.r * (.45 + .95 * Math.sqrt(u)); alpha = .85 * f; }                                                                // éclair d'explosion
    F.pos.setXYZW(i, p.x, p.y, p.z, size); _c.set(p.col); F.col.setXYZW(i, _c.r, _c.g, _c.b, alpha); F.rot.setX(i, p.rot + p.spin * (p.max - p.life));
  }
  for (const [m, k] of [[puffMesh, n], [glowMesh, ng]]) { const F = m.userData.fx; m.geometry.instanceCount = k; F.pos.needsUpdate = F.col.needsUpdate = F.rot.needsUpdate = true; }
  for (const d of debris) {
    const o = d.o; d.age += dt;
    // une voiture qui passe pousse les débris au lieu de les traverser (sauf ceux qu'elle vient juste de perdre)
    const hs = o.position.y; let g0 = 0; if (tr.relief) { if (d.near < 0) d.near = nearestOn(tr, o.position.x, o.position.z, o.position.y).i; g0 = floorY(tr, o.position.x, o.position.z, d.near, o.position.y); d.near = GP.i; } else if (tr.decks.length) g0 = deckY(tr, o.position.x, o.position.z, o.position.y);
    if (d.age > .7 && hs - g0 < 30) for (const c of cars) {
      if (c.dead > 0 || c.loop || Math.abs(c.y - o.position.y) > 34 || Math.abs(o.position.x - c.x) + Math.abs(o.position.z - c.z) > 140 || carDist(c, o.position.x, o.position.z) > d.rad * .8) continue;
      const s = Math.hypot(c.vx, c.vz); o.position.x = OV.px + OV.nx * d.rad * .82; o.position.z = OV.pz + OV.nz * d.rad * .82;
      d.vx = c.vx * 1.08 + OV.nx * (50 + s * .25); d.vz = c.vz * 1.08 + OV.nz * (50 + s * .25); if (s > 120) { d.vy = Math.min(330, 60 + s * .4); d.rx = (Math.random() - .5) * 14; d.rz = (Math.random() - .5) * 14; } d.ry = (Math.random() - .5) * 12; d.live = true;
    }
    if (!d.live) continue;
    d.vy -= GRAV * dt; o.position.x += d.vx * dt; o.position.y += d.vy * dt; o.position.z += d.vz * dt;
    o.rotation.x += d.rx * dt; o.rotation.y += d.ry * dt; o.rotation.z += d.rz * dt;
    if (o.position.y - g0 < 20) {                  // au ras du sol, la barrière arrête les débris
      const h = d.near < 0 ? trackHit(tr, o.position.x, o.position.z) : trackHit(tr, o.position.x, o.position.z, d.near, g0), side = h.m < 7 ? -1 : 1, r = d.rad * .75, over = side < 0 ? h.m + r - 1 : r + 15 - h.m; d.near = h.mi;
      if (over > 0 && h.d > .01 && !(tr.open[h.mi] && h.cut < 0)) { const nx = (o.position.x - h.x) / h.d * side, nz = (o.position.z - h.z) / h.d * side, vn = d.vx * nx + d.vz * nz, k = Math.min(over, 6); o.position.x += nx * k; o.position.z += nz * k; if (vn < 0) { d.vx -= nx * vn * 1.4; d.vz -= nz * vn * 1.4; } }
    }
    if (o.position.y < d.h + g0) {
      o.position.y = d.h + g0;
      if (Math.abs(d.vy) > 130) { d.vy = -d.vy * .42; d.vx *= .7; d.vz *= .7; d.rx *= .6; d.rz *= .6; }
      else {
        d.vy = 0; const k = Math.exp(-5 * dt); d.vx *= k; d.vz *= k; d.rx *= k; d.ry *= k; d.rz *= k;
        if (d.flat) { d.rx = d.rz = 0; const q = Math.min(1, dt * 12); o.rotation.x += (Math.round(o.rotation.x / Math.PI) * Math.PI - o.rotation.x) * q; o.rotation.z += (Math.round(o.rotation.z / Math.PI) * Math.PI - o.rotation.z) * q; }
        if (Math.hypot(d.vx, d.vz) < 10) { d.live = false; if (d.flat) { o.rotation.x = Math.round(o.rotation.x / Math.PI) * Math.PI; o.rotation.z = Math.round(o.rotation.z / Math.PI) * Math.PI; } }
      }
    }
  }
  for (let k = flashes.length - 1; k >= 0; k--) { const f = flashes[k]; f.t += dt; const u = f.t / f.dur; if (u >= 1) { dynGroup.remove(f.m); f.m.material.dispose(); flashes.splice(k, 1); continue; } f.m.scale.setScalar(f.r * (.25 + .75 * Math.sqrt(u))); f.m.material.opacity = .9 * (1 - u); }
  tr.bumpers.forEach((b, i) => { if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 4); const v = bumperVis[i]; if (!v) return; v.ring.scale.setScalar(1 + b.pulse * .35); v.cap.material.emissive.setScalar(b.pulse * .9); });
  if (RUT.dirty && (RUT.t -= dt) <= 0) { RUT.t = .17; RUT.dirty = false; RUT.tex.needsUpdate = true; }
  if (padTex) padTex.offset.x = -(time * 1.6 % 1);
  syncPark(tr, dt); syncSurprises(tr, dt); syncCoins(time);
}

/* ---------- caméras : une par joueur ----------
   V = { cam, st: {a, x, z}, x, y, w, h (zone à l'écran, en pixels CSS), flip (écran retourné pour le joueur d'en face) } */
function newView() { return { cam: new THREE.PerspectiveCamera(58, 1, 20, 40000), st: { a: 0, x: WW / 2, z: WH / 2, y: 0, p: 0 }, x: 0, y: 0, w: 1, h: 1, flip: false, p: -1 }; }
function setFov(cam, base, loDeg, aspect) {
  let th = Math.tan(base * Math.PI / 360) * aspect; const lo = Math.tan(loDeg * Math.PI / 360), hi = Math.tan(100 * Math.PI / 360);
  th = Math.max(lo, Math.min(hi, th)); cam.fov = 2 * Math.atan(th / aspect) * 180 / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix();
}
/* mode : 'near' ou 'far' (poursuite derrière la voiture, comme dans un jeu de kart), 'top' (vue de dessus inclinée, le nord en haut). */
function placeCamera(V, c, mode, dt, snap) {
  const cam = V.cam, st = V.st, asp = V.w / V.h, sp = Math.hypot(c.vx, c.vz), k = snap ? 1 : 1 - Math.exp(-dt * 16);
  st.x += (c.x - st.x) * k; st.z += (c.z - st.z) * k;
  if (track.relief) {                             // en relief, la caméra suit la hauteur du sol et s'incline avec la pente
    const ky = snap ? 1 : 1 - Math.exp(-dt * 9), hop = Math.min(c.y - c.gy, 260), held = (c.carry && c.carry.wait <= 0) || c.held, wy = held ? c.y : c.air ? Math.max(c.y - Math.min(60, hop) * .45, 0) : c.gy; st.y += (wy - st.y) * ky;
    const wp = c.air || c.dead > 0 ? 0 : Math.tan(c.pitchG || 0); st.p += (wp - st.p) * (snap ? 1 : 1 - Math.exp(-dt * 4.5));
  } else st.y = st.p = 0;
  if (mode === 'top') {
    setFov(cam, 36, 30, asp);
    const tH = Math.tan(cam.fov * Math.PI / 360) * asp, D = 560 / tH, lx = st.x + c.vx * .35, lz = st.z + c.vz * .35;
    cam.position.set(lx, D * Math.cos(TOP_TILT) + st.y, lz + D * Math.sin(TOP_TILT)); cam.up.set(0, 1, 0); cam.lookAt(lx, st.y, lz);
  } else {
    // plus on va vite, plus le champ s'élargit, plus la caméra descend et se rapproche ; elle prend du retard quand la voiture bondit
    const vk = clamp((sp - 340) / 520, 0, 1) * (c.loop ? .4 : 1); st.k = snap || st.k === undefined ? vk : st.k + (vk - st.k) * (1 - Math.exp(-dt * 3.2)); st.sp = snap || st.sp === undefined ? sp : st.sp + (sp - st.sp) * (1 - Math.exp(-dt * 2.2)); const K = st.k, kick = clamp((sp - st.sp) * .16, -26, 46);
    const fast = SPD > 1 ? (SPD - 1) * 9 * K : 0; setFov(cam, 58 + 20 * K + fast, 54 + 17 * K + fast, asp);      // vitesse rapide ou déglingos : le champ s'ouvre encore un peu plus
    const fwd = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a);
    let want = c.loop ? c.loop.L.a : (sp > 110 && fwd > 0) ? Math.atan2(c.vz, c.vx) : c.a;   // la caméra suit la trajectoire : elle reste calme pendant un tête-à-queue
    let d = want - st.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    st.a = snap ? want : st.a + d * (1 - Math.exp(-dt * 5.5));
    const near = mode === 'near', dist = (near ? 235 : 390) * (1 - .2 * K) + kick, h = (near ? 104 : 190) * (1 - .2 * K), ahead = near ? 140 : 170, ca = Math.cos(st.a), sa = Math.sin(st.a), cy = Math.min(c.y, 220) * .55;
    if (track.relief) {
      const s = st.p < 0 ? st.p * .95 : st.p * .55; let px = st.x - ca * dist, pz = st.z - sa * dist, py = st.y + h - s * dist;
      const fl = floorY(track, px, pz, c.prog, c.y); st.f = snap || !(st.f > fl) ? fl : fl + (st.f - fl) * Math.exp(-dt * 5); py = Math.max(py, st.f + 52);     // jamais sous le tablier, même quand la voiture en tombe
      cam.position.set(px, py, pz); cam.up.set(0, 1, 0); cam.lookAt(st.x + ca * ahead, 18 + st.y + s * ahead, st.z + sa * ahead);
    } else { cam.position.set(st.x - ca * dist, h + cy, st.z - sa * dist); cam.up.set(0, 1, 0); cam.lookAt(st.x + ca * ahead, 18 + cy, st.z + sa * ahead); }
  }
  if (mode !== 'top' && c.dead <= 0 && !c.air) { const j = (c.boost > 0 ? .0016 : 0) + .0022 * c.off * Math.min(1, sp / 300) + .0009 * (st.k || 0); if (j > 0) { cam.rotateX(j * Math.sin(simTime * 71)); cam.rotateZ(j * Math.sin(simTime * 53 + 1)); } }
  if (V.flip) cam.rotateZ(Math.PI);
  V.fx = st.x; V.fz = st.z; V.fy = st.y; V.sb = 720;
}
/* Vue d'ensemble qui tourne lentement autour du circuit (derrière le menu). */
function overviewCamera(V, time) {
  const cam = V.cam; setFov(cam, 50, 40, V.w / V.h); const a = time * .06 + 1.2;
  cam.position.set(WW / 2 + Math.cos(a) * 3700, 2150, WH / 2 + Math.sin(a) * 2500); cam.up.set(0, 1, 0); cam.lookAt(WW / 2, 0, WH / 2);
  V.fx = WW / 2; V.fz = WH / 2; V.fy = 0; V.sb = 3500;
}
/* Un looping placé entre la caméra et la voiture du joueur s'efface à moitié : on ne perd jamais sa voiture de vue. */
function fadeLoops(V) {
  fadePeople(V);
  const c = V.p >= 0 ? cars[V.ci] : null;
  for (const q of loopVis) {
    const L = q.L, f = V.lf || (V.lf = {}); let hide = false;
    if (c) {
      const uw = o => { const dx = o.x - L.x, dz = o.z - L.z; return [dx * L.ca + dz * L.sa, -dx * L.sa + dz * L.ca]; }, [cu, cw] = uw(V.cam.position), [u, w] = uw(c);
      if (c.loop && c.loop.L === L) hide = c.loop.th > 2.1;
      else if (cu < L.adv + 40 && u > L.adv - 20 && u < L.adv + 500) { const at = Math.max(0, Math.min(1, (0 - cu) / (u - cu || 1))), wm = cw + (w - cw) * at; hide = wm < L.hw + 25 && wm > L.shift - L.hw - 25; }
    }
    f.a = f.a === undefined ? 1 : f.a + ((hide ? .22 : 1) - f.a) * .2; const a = f.a > .985 ? 1 : f.a;
    for (const m of q.mats) { m.opacity = a; m.transparent = a < 1; m.depthWrite = a === 1; }
  }
}
function renderView(V, CH, gaugeFull) {
  renderer.setViewport(V.x, CH - V.y - V.h, V.w, V.h); renderer.setScissor(V.x, CH - V.y - V.h, V.w, V.h);
  // les ombres sont calculées autour de ce que regarde cette caméra
  const sh = sunLight.shadow, B = V.sb; const fy = V.fy || 0; sunLight.target.position.set(V.fx, fy, V.fz); sunLight.position.set(V.fx - 650, 1500 + fy, V.fz - 560); sunLight.target.updateMatrixWorld();
  if (sh.camera.right !== B) { sh.camera.left = -B; sh.camera.right = B; sh.camera.top = B; sh.camera.bottom = -B; sh.camera.updateProjectionMatrix(); }
  skyMesh.position.set(V.cam.position.x, V.cam.position.y + SKY_H * (skyMesh.userData.g - .5), V.cam.position.z);
  const hid = []; if (V.p >= 0) for (const v of carVis) {
    if (!v || v.ci === V.ci || !v.root.visible) continue; const dx = v.root.position.x - V.cam.position.x, dz = v.root.position.z - V.cam.position.z;
    if (dx * dx + dz * dz < 150 * 150 && V.cam.position.y - v.root.position.y < 160) { v.root.visible = false; hid.push(v); }   // une voiture collée à la caméra ne doit pas boucher la vue
  }
  placeFaces(V); fadeLoops(V); setGates(gaugeFull); renderer.render(scene, V.cam); for (const v of hid) v.root.visible = true;
}
