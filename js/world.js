'use strict';
/* Monde 3D (Three.js) : sol, route, raccourcis, barrières, ciel et décors peints, voitures, particules, débris, caméras (poursuite ou dessus). */
let renderer = null, scene, sunLight, worldGroup = null, dynGroup = null, groundMat, groundMesh = null, roadMesh = null, skyMesh = null, spriteMesh = null, silMesh = null, maxAniso = 4;
let blockMesh = null, puffMesh = null, glowMesh = null, skidMesh = null, scorchMesh = null, bumperVis = [], gateVis = [], skidN = 0, scorchN = 0;
const puffs = [], debris = [], flashes = [], MAXP = 640, MAXSKID = 700, MAXSCORCH = 90, DEBRIS_TRIS = 45000, TOP_TILT = .62;
const IMG = { ground: [], road: [], sky: [], env: [], props: [], sand: [], wood: [], run: {} }, TEX = { ground: [], sky: [], props: [] }, FOGC = [], CARART = { body: null, shell: null, shadow: null, wheels: null, mat: null, rad: 14 };
let pmrem = null, envI = 0, carLite = false; const ENVRT = [];
const GROUND_SIZE = 90000, GROUND_TILE = 520, SKY_R = 15000;
const GLOW = new Set([0xff8a1f, 0xffd24a, 0xffcf5a, 0xff9a2a, 0xffffff, 0x9fe8ff, 0x35d873, 0xffc23d, 0x4fd8ff, 0xb57bff]);
const geoCache = {}, matCache = {};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler(), _lp = { x: 0, y: 0, z: 0 };

/* ---------- petits utilitaires ---------- */
function lam(hex) { return matCache[hex] || (matCache[hex] = new THREE.MeshStandardMaterial({ color: hex, roughness: .5, metalness: 0 })); }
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
function vcMat() { return matCache.vc || (matCache.vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0 })); }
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
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4f5); scene.fog = new THREE.Fog(0x9fd4f5, 4500, 26000);
  sunLight = new THREE.DirectionalLight(0xfff2dc, .62); sunLight.castShadow = true;
  const sh = sunLight.shadow; sh.mapSize.set(2048, 2048); sh.camera.near = 200; sh.camera.far = 3600; sh.bias = -.0006; sh.normalBias = 1.2;
  scene.add(sunLight, sunLight.target);
  // le sol : une seule grande surface, couverte par la texture du décor répétée
  groundMat = groundSoil(new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x0c0c0c, shininess: 8 }));
  const ground = groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.set(WW / 2, 0, WH / 2); ground.receiveShadow = true; scene.add(ground);
  // le sol est immense : sa profondeur est trop imprécise pour être comparée à celle de la route, 0,7 plus haut. Il est donc peint en premier, et tout le reste par-dessus.
  groundMat.depthWrite = false; ground.renderOrder = -5;
  // loin du circuit, il s'efface et laisse voir le vrai sol de la photo (il reste dessiné avant tout le reste, d'où ce mélange réglé à la main)
  groundMat.blending = THREE.CustomBlending; groundMat.blendSrc = THREE.SrcAlphaFactor; groundMat.blendDst = THREE.OneMinusSrcAlphaFactor; groundMat.blendSrcAlpha = THREE.ZeroFactor; groundMat.blendDstAlpha = THREE.OneFactor;
  // le ciel : la photo à 360° du lieu, sur une grande sphère qui suit la caméra
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 32, 20), skyMat());
  skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; skyMesh.visible = false; scene.add(skyMesh);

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
  const i = scorchN++ % MAXSCORCH; _q.set(0, 0, 0, 1); if (y > 1) { y = groundY(track, x, z, near === undefined ? 0 : near); slopeQuat(track, x, z, GP.i, _q); }
  scorchMesh.setMatrixAt(i, _m.compose(_p.set(x, (y || 0) + 1.3, z), _q, _s.set(r, 1, r))); scorchMesh.setColorAt(i, _c.set(hex || 0x0f0c0a)); scorchMesh.instanceMatrix.needsUpdate = true; scorchMesh.instanceColor.needsUpdate = true;
}
/* Orientation d'un objet posé sur une pente (circuits en relief). */
const _up = new THREE.Vector3(0, 1, 0), _nv = new THREE.Vector3();
function slopeQuat(tr, x, z, i, q) { const d = 14, a = groundY(tr, x + d, z, i) - groundY(tr, x - d, z, i), b = groundY(tr, x, z + d, i) - groundY(tr, x, z - d, i); return q.setFromUnitVectors(_up, _nv.set(-a / (2 * d), 1, -b / (2 * d)).normalize()); }
function layOn(o, tr, x, z, i) { o.quaternion.premultiply(slopeQuat(tr, x, z, i, _q)); return o; }

/* ---------- sillons ----------
   Une carte en relief de la piste, déroulée : en largeur l'écart au milieu, en longueur l'avancée. Chaque roue qui passe creuse un peu le sol et rejette la terre sur les côtés ;
   plus on repasse au même endroit, plus le sillon est profond. Le matériau de la route s'en sert pour assombrir le creux et éclairer ses bords comme un vrai relief. */
const RUT = { W: 256, H: 2048, span: 560, h: null, px: null, tex: null, part: null, t: 0, turn: 0, odd: false, off: true };
function rutInit() {
  if (RUT.tex) return; const n = RUT.W * RUT.H; RUT.h = new Float32Array(n); RUT.px = new Uint8Array(n).fill(128);
  const t = RUT.tex = new THREE.DataTexture(RUT.px, RUT.W, RUT.H, THREE.LuminanceFormat); t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = maxAniso; t.needsUpdate = true;
  // la carte est découpée en seize tranches : seules celles où l'on vient de rouler repartent vers la carte graphique, une à la fois
  const h = RUT.H / 16; RUT.part = Array.from({ length: 16 }, (_, k) => ({ dirty: false, at: new THREE.Vector2(0, k * h), tex: new THREE.DataTexture(RUT.px.subarray(k * h * RUT.W, (k + 1) * h * RUT.W), RUT.W, h, THREE.LuminanceFormat) }));
}
function rutSend(dt) {
  if (!RUT.part || (RUT.t -= dt) > 0) return; const me = cars.find(c => c.human && c.dead <= 0), P = RUT.part, mine = me ? Math.floor(me.prog / track.N * 16) % 16 : 0; let k = -1; RUT.odd = !RUT.odd;
  if (RUT.odd && P[mine].dirty) k = mine; else for (let i = 0; i < 16 && k < 0; i++) { const q = (RUT.turn + i) % 16; if (P[q].dirty) { k = q; RUT.turn = q + 1; } }      // la tranche où roule le joueur passe une fois sur deux
  if (k < 0) return; RUT.t = .045; P[k].dirty = false; renderer.copyTextureToTexture(P[k].at, P[k].tex, RUT.tex);
}
function rutReset() { rutInit(); RUT.h.fill(0); RUT.px.fill(128); RUT.tex.needsUpdate = true; for (const p of RUT.part) p.dirty = false; }
/* Position dans la carte d'un point du sol proche du point de piste i. Retourne false s'il est hors de la piste ou sur un sol dur. */
const RP = { u: 0, v: 0, j: 0 };
function rutPos(tr, x, z, i) {
  const N = tr.N, step = tr.L / N, k = Math.round(((x - tr.sx[i]) * tr.tx[i] + (z - tr.sz[i]) * tr.tz[i]) / step), j = ((i + k) % N + N) % N, dx = x - tr.sx[j], dz = z - tr.sz[j], lat = -dx * tr.tz[j] + dz * tr.tx[j];
  if (Math.abs(lat) > tr.half[j] - 5 || tr.pipe[j] > 0 || tr.cave[j] || (tr.relief && tr.surf[j] !== SURF.dirt && tr.surf[j] !== SURF.sand)) return false;
  RP.u = (lat / RUT.span + .5) * RUT.W - .5; RP.v = (j * step + dx * tr.tx[j] + dz * tr.tz[j]) / tr.L * RUT.H - .5; RP.j = j; return true;
}
/* Une roue passe : dig = force (part du creux restant), wide = largeur (1 = roue droite, plus en travers). */
function rutStamp(tr, x, z, i, dig, wide) {
  if (!RUT.h || !rutPos(tr, x, z, i)) return; const W = RUT.W, H = RUT.H, un = RUT.span / W, u = RP.u, v0 = Math.floor(RP.v), fv = RP.v - v0, R = Math.ceil(13 * wide / un), c = Math.round(u); dig *= .7 + .6 * Math.abs(Math.sin(RP.j * 12.9898) * 43758.5453 % 1);
  for (let r = 0; r < 2; r++) {
    const line = ((v0 + r) % H + H) % H, row = line * W, a = dig * (r ? fv : 1 - fv); if (a < .001) continue; RUT.part[line >> 7].dirty = true;
    for (let q = Math.max(1, c - R); q <= Math.min(W - 2, c + R); q++) {
      const d = Math.abs(q - u) * un / wide, f = d < 5.2 ? -1 : d < 7.6 ? -1 + (d - 5.2) / 2.4 * 1.5 : d < 13 ? .5 * (13 - d) / 5.4 : 0, o = row + q; let h = RUT.h[o];
      h += f < 0 ? f * a * (1 + h) : f * a * (.62 - h); RUT.h[o] = h; RUT.px[o] = 128 + h * 127;
    }
  }
}
/* Profondeur du sillon sous un point : 0 = sol intact, 1 = très creusé. */
function rutDepth(tr, x, z, i) { if (!RUT.h || !rutPos(tr, x, z, i)) return 0; const h = RUT.h[((Math.round(RP.v) % RUT.H) + RUT.H) % RUT.H * RUT.W + Math.max(0, Math.min(RUT.W - 1, Math.round(RP.u)))]; return h < 0 ? -h : 0; }
/* aRut = (écart au milieu, avancée de 0 à 1, direction du soleil dans le repère de la piste). */
function rutAttr(tr, i, lat, k) { return [lat, k / tr.N, -SUNX * tr.tz[i] + SUNZ * tr.tx[i], SUNX * tr.tx[i] + SUNZ * tr.tz[i]]; }
const RUT_VS = '#include <begin_vertex>\n vRut = aRut; vRutD = length((modelViewMatrix * vec4(position, 1.0)).xyz);';
const RUT_FS = `#include <map_fragment>
  diffuseColor.rgb *= 1.0 + 0.09 * soilN(vec2(vRut.x, vRut.y * rutP.w * 9.5));
  float far = 1.0 - smoothstep(1100.0, 2200.0, vRutD);
  if (far > 0.0) { vec2 rc = vec2(vRut.x / ${RUT.span.toFixed(1)} + 0.5, vRut.y); float r0 = texture2D(rutMap, rc).r, h = (r0 - 0.502) * 2.0 * far;
    float gl = (texture2D(rutMap, rc + vec2(${(1.5 / RUT.W).toFixed(7)}, 0.0)).r - r0) * far * 1.35, ga = (texture2D(rutMap, rc + vec2(0.0, ${(1.5 / RUT.H).toFixed(7)})).r - r0) * far * 0.4;
    float dug = clamp(-h, 0.0, 1.0), heap = clamp(h * 1.6, 0.0, 1.0); mbBare = smoothstep(0.02, 0.62, dug); float near = 1.0 - smoothstep(500.0, 1000.0, vRutD);
    float bar = smoothstep(0.32, 0.5, abs(fract(vRut.y * rutP.w) - 0.5) * 2.0) * smoothstep(0.04, 0.2, dug) * (1.0 - smoothstep(0.55, 0.95, dug)) * near;
    diffuseColor.rgb *= mix(vec3(1.0), rutTint, min(1.0, dug * rutP.x)) * (1.0 + heap * rutP.y) * (1.0 - bar * 0.16);
    float rel = gl * vRut.z + ga * vRut.w; mbRel = clamp(1.0 - 7.0 * rel, 0.35, 1.3) * (1.0 - 0.2 * bar) * (1.0 - 0.1 * smoothstep(0.0, 0.25, dug));
    if (rutWater > 0.0 && rutP.y > 0.0) { float lim = 1.0 - 0.66 * rutWater + 0.16 * (soilN(vec2(vRut.x * 3.0, vRut.y * rutP.w * 31.0))); mbPool = smoothstep(lim, lim + 0.1, dug + 0.05 * bar) * far; diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(lim - 0.3, lim, dug); }
    diffuseColor.rgb *= clamp(1.0 - rutP.z * (1.0 + 0.5 * rutWater) * rel, 0.42, 1.6);
  }`;
/* kind : 'dirt', 'sand', 'pale' (allée claire du jardin) (creux et bourrelets) ou 'road' (bitume : la gomme laisse seulement des traces sombres). */
function rutMat(m, kind, L) {
  rutInit(); const P = { dirt: [1.25, .2, 5.4], pale: [1, .1, 4.6], sand: [1.05, .16, 5], road: [.75, 0, 0] }[kind], u = { rutMap: { value: RUT.tex }, rutP: { value: new THREE.Vector4(P[0], P[1], P[2], L / 9.5) }, rutTint: { value: new THREE.Color(kind === 'sand' ? 0xb08a58 : kind === 'road' ? 0x3a3a40 : kind === 'pale' ? 0xa78661 : 0x6d5138) } };
  u.rutWater = RUTU.water; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute vec4 aRut; varying vec4 vRut; varying float vRutD;\n' + sh.vertexShader.replace('#include <begin_vertex>', RUT_VS); sh.fragmentShader = 'uniform sampler2D rutMap; uniform float rutWater; uniform vec4 rutP; uniform vec3 rutTint; varying vec4 vRut; varying float vRutD;\n' + SOIL_V + sh.fragmentShader.replace('#include <map_fragment>', RUT_FS).replace('#include <normal_fragment_maps>', SOIL_N); };
  return m;
}
/* Les roues d'une voiture marquent le sol. loose : sol meuble (terre, sable). */
function rutCar(tr, c, soil, dt) {
  const sp = Math.hypot(c.vx, c.vz), adv = sp * dt * RUT.H / tr.L; if (adv < .001) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), side = Math.min(1, c.slip / 260), dig = Math.min(.9, adv * soil.dig * (soil.hard ? WX.w.wet > .6 ? .5 : 1 : CREUSE[WX.k] || 1) * (1 + 1.6 * side) * (c.boost > 0 ? 1.25 : 1)), wide = (WX.w.wet > .6 ? 1.3 : WX.w.snow ? 1.22 : 1) + side * .9;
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
  const free = hold(), bin = atob(BUGGY_GLB), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer, '', g => {
    free(); const part = {}; g.scene.traverse(o => { if (o.isMesh) part[o.name] = o; });
    const ws = [0, 1, 2, 3].map(i => part['wheel' + i]); if (!part.body || !part.shell || ws.some(w => !w) || !part.body.material.map) return;
    const m = part.body.material; for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) { t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.needsUpdate = true; }
    m.metalnessMap = null; m.metalness = 0; m.envMapIntensity = .3;      // une peinture brillante, pas un miroir : les reflets du ciel restent discrets
    CARART.body = part.body.geometry; splitWing(part.shell.geometry); CARART.shadow = part.shadow ? part.shadow.geometry : null; CARART.mat = m; CARART.wheels = ws.map(w => ({ geo: w.geometry, pos: w.position.clone() }));
    ws[0].geometry.computeBoundingBox(); CARART.rad = ws[0].geometry.boundingBox.max.y; done();
  }, free);
}
/* L'aileron est séparé du reste de la coque : il peut pendre, puis s'arracher. Les deux morceaux partagent les mêmes sommets. */
const WING_AT = new THREE.Vector3(-38, 37, 0);
function splitWing(g) {
  const P = g.attributes.position, I = g.index, a = [], b = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], x = (P.getX(t[0]) + P.getX(t[1]) + P.getX(t[2])) / 3, y = (P.getY(t[0]) + P.getY(t[1]) + P.getY(t[2])) / 3; (x < -30.5 && y > 35.5 ? b : a).push(...t); }
  const cut = idx => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(idx); q.computeBoundingSphere(); return q; }; CARART.shell = cut(a); CARART.wing = cut(b);
}
/* La peinture : les zones rouges de la texture prennent la couleur du joueur, en gardant leurs ombres et leurs reflets.
   0.62 est la luminosité habituelle de la peinture dans la texture : à cette valeur, on obtient exactement la couleur demandée. */
const PAINT = [0xdb1a1d, 0x1c5fe6, 0xf7b400, 0x16a34f, 0xf26a08, 0x7430dc, 0xf552a4, 0x08b0ba];
const PAINT_GLSL = `float film = 0.0, painted = 0.0, glazed = 0.0; vec3 pc = uPaint, pf = uFin;
#ifdef USE_MAP
  vec4 texelColor = texture2D( map, vUv );
  vec3 tc = texelColor.rgb; float prel = (tc.r - max(tc.g, tc.b)) / max(tc.r, 0.001);
  float isPaint = smoothstep(0.45, 0.7, prel) * smoothstep(0.06, 0.16, tc.r);
  #ifdef DUO
  // chaque partie de la coque peut avoir sa couleur, coupée net comme avec du ruban de peintre
  #ifndef COQUE
  if (vLp.x > -30.5 || vLp.y < 35.5)
  #endif
  { float xs = vLp.x + (vLp.y - 20.0) * 0.45, xt = vLp.x - (vLp.y - 20.0) * 0.3;
    if (uBz[3].a > 0.5 && xt < uBb.w) { pc = uBz[3].rgb; pf = uBf[3]; } if (uBz[0].a > 0.5 && xs > uBb.z) { pc = uBz[0].rgb; pf = uBf[0]; } if (uBz[2].a > 0.5 && vLp.y < uBb.y) { pc = uBz[2].rgb; pf = uBf[2]; } if (uBz[1].a > 0.5 && vLp.y > uBb.x) { pc = uBz[1].rgb; pf = uBf[1]; } }
  #endif
  texelColor.rgb = mix(tc, min(vec3(1.0), mix(vec3(tc.r), pc * (tc.r / 0.62), min(1.0, prel * 1.08))), isPaint);
  painted = isPaint;
  #ifdef DUO
{ float lum = max(tc.r, max(tc.g, tc.b)), bare = 1.0 - isPaint, box = step(uBg.x, vLp.y) * step(uBg.y, vLp.x) * step(vLp.x, uBg.z), low = bare * step(vLp.y, uBb.y) * max(step(lum, 0.5), step(abs(vLp.x), 24.0));
    if (uBz[2].a > 0.5) { texelColor.rgb = mix(texelColor.rgb, uBz[2].rgb * (0.75 + 0.5 * tc.g), low); painted = max(painted, low); }      // bas de caisse et bavettes, même en plastique
    #ifndef COQUE
    float tube = bare * box * smoothstep(0.09, 0.13, lum) * step(lum, 0.4); if (uBz[1].a > 0.5) { texelColor.rgb = mix(texelColor.rgb, uBz[1].rgb * (0.55 + 1.6 * tc.g), tube); painted = max(painted, tube); if (tube > 0.5) { pc = uBz[1].rgb; pf = uBf[1]; } }      // l'arceau du buggy
    #endif
    if (uBz[4].a > 0.5) { glazed = bare * box * (1.0 - smoothstep(uBg.w - 0.03, uBg.w + 0.02, lum)); texelColor.rgb = mix(texelColor.rgb, paintFx(uBf[4].z, uBz[4].rgb, vLp, 0.5) * (0.5 + 0.5 * tc.g), glazed); } }
  #endif
  if (pf.z > 0.5) texelColor.rgb = mix(texelColor.rgb, paintFx(pf.z, pc, vLp, abs(dot(normalize(vNormal), normalize(vViewPosition)))) * (tc.r / 0.62), isPaint);      // peintures à effet : voir paintFx
  #ifdef DECO
  // autocollant : projeté de dessus sur le capot et le toit, de côté sur les flancs
  { vec4 dk = abs(vLn.y) > 0.55 ? texture2D(tDeco, vec2(vLp.x / 104.0 + 0.5, 0.75 + vLp.z / 144.0)) : abs(vLn.z) > 0.35 ? texture2D(tDeco, vec2(vLp.x / 104.0 + 0.5, clamp((vLp.y - 6.0) / 92.0, 0.0, 0.498))) : vec4(0.0); dk.rgb /= max(dk.a, 0.02); dk.rgb = uInk[0] * dk.r + uInk[1] * dk.g + uInk[2] * dk.b; dk.a *= isPaint; texelColor.rgb = mix(texelColor.rgb, dk.rgb * (0.35 + 0.65 * tc.r / 0.62), dk.a); painted *= 1.0 - dk.a; }
  #endif
  #ifndef COQUE
  // ressorts jaunes d'origine : repeints à la couleur des amortisseurs montés
  if (uSpringK > 0.5) { float yel = (min(tc.r, tc.g) - tc.b) / max(tc.r, 0.001); texelColor.rgb = mix(texelColor.rgb, uSpring * (0.35 + 0.8 * tc.g), smoothstep(0.35, 0.6, yel) * step(tc.r * 0.55, tc.g) * smoothstep(0.1, 0.2, tc.r)); }
  #endif
  // chocs : autour de chaque bosse la peinture est arrachée ; usure : des rayures un peu partout ; boue : elle monte depuis le bas
  // (leur finesse suit la distance : jamais plus fines que deux ou trois pixels, sinon la voiture se couvre de points blancs qui scintillent)
  float pxl = max(length(dFdx(vLp)), length(dFdy(vLp))), fq = exp2(floor(log2(clamp(0.16 / max(pxl, 0.001), 0.13, 1.0)) + 0.5)), raw = (grain3(vLp * vec3(0.17, 2.9, 2.9) * fq + 7.3) * 0.62 + grain3(vLp * vec3(0.55, 1.25, 1.25) * fq + 31.7) * 0.38 - 0.5) * 2.2 + 0.5, streak = clamp(raw, 0.0, 0.999), hurt = 0.0;
  #ifndef NODENT
  for (int i = 0; i < 7; i++) { if (i >= uN) break; if (uD[i].w > 0.0) hurt = max(hurt, smoothstep(DENT_R * 1.05, DENT_R * 0.2, distance(vLp, uD[i].xyz) + (streak - 0.5) * 9.0) * min(1.0, 0.35 + uD[i].w / 7.0)); }
#endif
  float lim = 1.2 - uWear.x * 0.42; hurt = max(hurt, smoothstep(lim - 0.05, lim + 0.05, raw) * step(0.004, uWear.x) * 0.75 * smoothstep(4.0, 1.4, pxl));
  texelColor.rgb = mix(texelColor.rgb, vec3(0.13, 0.12, 0.12), smoothstep(0.2, 0.75, hurt) * 0.6);
  texelColor.rgb = mix(texelColor.rgb, vec3(0.62, 0.62, 0.64) * (0.7 + 0.4 * streak), smoothstep(0.56, 0.68, hurt * (0.5 + 0.75 * streak)) * 0.9);
  // poussière du terrain : un voile qui ternit la peinture, plus épais vers le bas et dans les creux
  float gr = grain3(vLp * 0.16) * 0.6 + grain3(vLp * 0.71) * 0.4; film = uDust.a * (0.22 + 1.0 * smoothstep(32.0, 5.0, vLp.y)) * smoothstep(0.22, 0.8, gr);
  #ifdef GLOW
  film *= 0.15; texelColor.rgb *= mix(0.34, 1.0, painted);      // la voiture cachée : noire et mate, la poussière n'y tient presque pas
  #endif
  texelColor.rgb = mix(texelColor.rgb, uDust.rgb, film);
  float blob = 0.5 + 0.25 * sin(vLp.x * 0.33 + sin(vLp.z * 0.42) * 1.7) + 0.25 * sin(vLp.y * 0.55 + vLp.x * 0.19 + vLp.z * 0.23), mud = smoothstep(0.42, 0.62, uWear.y * (1.2 - 0.75 * clamp((vLp.y - 10.0) / 34.0, 0.0, 1.0)) + (blob - 0.5) * 0.55 + (streak - 0.5) * 0.12);
  #ifdef GLOW
  mud *= 0.3;
  #endif
  texelColor.rgb = mix(texelColor.rgb, uMud * (0.75 + 0.35 * blob), mud * 0.85); film = max(film, mud);
  diffuseColor *= texelColor;
#endif`;
/* Bosses : jusqu'à 7 par voiture, chacune à l'endroit du choc (repère de la voiture), avec sa profondeur (w) et sa direction. La tôle s'enfonce et se froisse autour. */
const DENTS = 7, DENT_R = 21;
const DENT_VS = `varying vec3 vLp, vLn; uniform int uN; uniform vec4 uD[${DENTS}]; uniform vec3 uDn[${DENTS}]; vec3 dentOff, dentNor;
void dents(vec3 p) { dentOff = vec3(0.0); dentNor = vec3(0.0);
  for (int i = 0; i < ${DENTS}; i++) { if (i >= uN) break; if (uD[i].w > 0.0) { float f = max(0.0, 1.0 - distance(p, uD[i].xyz) / ${DENT_R.toFixed(1)}); f = f * f * (3.0 - 2.0 * f); float a = p.x * 0.62 + p.y * 0.9 + float(i) * 2.1, b = p.z * 0.74 - p.y * 0.5 + float(i);
    dentOff += uDn[i] * uD[i].w * f * (0.8 + 0.5 * sin(a) * cos(b)); dentNor += vec3(cos(a), sin(b) * 0.8, cos(b - a)) * f * min(1.0, uD[i].w / 9.0) * 0.85; } } }
`;
const DUST = { value: new THREE.Vector4(.42, .34, .25, .42) };      // couleur et épaisseur de la poussière du décor, communes à toutes les voitures
/* skin : la matière d'une carrosserie dont il faut reprendre la photo et la brillance (débris). */
function paintMat(ci, from, wheel, skin) {
  const m = CARART.mat.clone(), V = (n, k) => Array.from({ length: DENTS }, (_, i) => from ? from[k].value[i].clone() : n === 4 ? new THREE.Vector4(0, 0, 0, 0) : new THREE.Vector3(0, 0, 0));
  const u = m.userData.u = { uSolid: { value: 1 }, uShade: from ? from.uShade : { value: 1 }, uPaint: { value: new THREE.Color(PAINT[ci]) }, uN: { value: from ? from.uN.value : 0 }, uD: { value: V(4, 'uD') }, uDn: { value: V(3, 'uDn') }, uWear: { value: from ? from.uWear.value.clone() : new THREE.Vector2(0, 0) }, uMud: { value: from ? from.uMud.value.clone() : new THREE.Color(0x6b4a2c) }, uDust: from ? from.uDust : DUST, uFin: { value: from ? from.uFin.value.clone() : new THREE.Vector3(-1, 0, 0) }, tDeco: { value: from ? from.tDeco.value : null }, uSpring: { value: from ? from.uSpring.value.clone() : new THREE.Color(0) }, uSpringK: { value: from ? from.uSpringK.value : 0 }, uGlow: from ? from.uGlow : { value: 1 },
    uBz: from ? from.uBz : { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uBf: from ? from.uBf : { value: Array.from({ length: 5 }, () => new THREE.Vector3()) }, uBb: from ? from.uBb : { value: new THREE.Vector4() }, uBg: from ? from.uBg : { value: new THREE.Vector4() }, uInk: from ? from.uInk : { value: [0, 1, 2].map(() => new THREE.Color(0)) } };
  if (from) u.uPaint.value.copy(from.uPaint.value); if (skin) { m.map = skin.map; m.normalMap = skin.normalMap; m.roughnessMap = skin.roughnessMap; m.roughness = skin.roughness; m.side = skin.side; m.envMapIntensity = skin.envMapIntensity; m.color.copy(skin.color); m.defines = Object.assign({}, skin.defines); }
  m.defines = Object.assign({}, m.defines, { MB_DRY: 1 }); if (wheel) { m.defines = Object.assign({}, m.defines, { NODENT: 1 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vLp, vLn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; vLn = normal;'); paintFs(sh); }; return m; }      // les roues se salissent mais ne se bossellent pas
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u); sh.vertexShader = DENT_VS + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vLn = objectNormal; dents(position); objectNormal = normalize(objectNormal + dentNor);').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; transformed += dentOff;');
    paintFs(sh);
  };
  return m;
}
const GRAIN_GLSL = `float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat grain3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0); return mix(mix(mix(h13(i), h13(i + e.xyy), f.x), mix(h13(i + e.yxy), h13(i + e.xxy), f.x), f.y), mix(mix(h13(i + e.yyx), h13(i + e.xyx), f.x), mix(h13(i + e.yxx), h13(i + e.xxx), f.x), f.y), f.z); }
// peintures à effet (z) : 1 violet et vert, 2 braise, 3 lagon, selon l'angle du regard ; 4 paillettes ; 5 galaxie ; 6 fluo (éclairé à part)
vec3 paintFx(float z, vec3 c, vec3 p, float nv) { if (z < 0.5 || z > 5.5) return c; float a = smoothstep(0.35, 0.72, nv), b = smoothstep(0.72, 1.0, nv);
  if (z < 1.5) return mix(vec3(0.05, 0.62, 0.55), mix(vec3(0.35, 0.12, 0.82), vec3(0.86, 0.16, 0.5), b), a); if (z < 2.5) return mix(vec3(0.95, 0.72, 0.12), mix(vec3(0.95, 0.3, 0.04), vec3(0.72, 0.03, 0.12), b), a); if (z < 3.5) return mix(vec3(0.42, 0.9, 0.3), mix(vec3(0.0, 0.68, 0.72), vec3(0.04, 0.2, 0.75), b), a);
  if (z < 4.5) { vec3 q = p * 2.1, e = floor(q); float h = h13(e), g = h13(e + 7.0), d = 1.0 - smoothstep(0.18, 0.42, length(fract(q) - 0.5 - 0.4 * (vec3(g, h13(e + 3.0), h13(e + 11.0)) - 0.5))); return c * (0.78 + 0.3 * h * d) + mix(vec3(1.0), c, 0.35) * d * step(0.45, h) * pow(abs(sin(g * 40.0 + nv * 14.0)), 14.0) * 1.1; }
  float n = grain3(p * 0.085) * 0.65 + grain3(p * 0.21) * 0.35, m = grain3(p * 0.12 + 9.0), s = step(0.955, h13(floor(p * 0.9))) * (1.0 - smoothstep(0.08, 0.34, length(fract(p * 0.9) - 0.5))) + step(0.985, h13(floor(p * 0.42) + 3.0)) * (1.0 - smoothstep(0.05, 0.3, length(fract(p * 0.42) - 0.5))); vec3 g = mix(vec3(0.03, 0.03, 0.12), mix(vec3(0.42, 0.08, 0.62), vec3(0.06, 0.34, 0.8), smoothstep(0.35, 0.65, m)), smoothstep(0.42, 0.7, n)); return g + vec3(1.0, 0.5, 0.75) * smoothstep(0.66, 0.85, n) * 0.6 + vec3(1.0, 0.97, 0.92) * s; }\n`;
function paintFs(sh) { sh.fragmentShader = `#define DENT_R ${DENT_R.toFixed(1)}\nuniform vec3 uPaint, uMud, uFin, uSpring, uBf[5], uInk[3]; uniform vec4 uBz[5], uBb, uBg; uniform sampler2D tDeco; uniform vec4 uDust; uniform float uShade, uSolid, uSpringK, uGlow; uniform int uN; uniform vec2 uWear; uniform vec4 uD[${DENTS}]; varying vec3 vLp, vLn;\n` + GRAIN_GLSL + sh.fragmentShader.replace('#include <map_fragment>', PAINT_GLSL).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (pf.x >= 0.0) roughnessFactor = mix(roughnessFactor, pf.x, painted); roughnessFactor = mix(roughnessFactor, 0.12, glazed); roughnessFactor = mix(roughnessFactor, 0.96, min(1.0, film * 1.25));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, pf.y, painted * (1.0 - film));\n #ifdef DUO\n metalnessFactor = mix(metalnessFactor, uBf[4].y, glazed);\n #endif\n').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.22 * step(5.5, pf.z) * painted * (1.0 - film);\n #ifdef GLOW\n totalEmissiveRadiance += (diffuseColor.rgb + 0.12) * uGlow * painted * (1.0 - 0.6 * film);\n #endif\n').replace('gl_FragColor.rgb = mbView(gl_FragColor.rgb);', 'gl_FragColor = vec4(mbView(gl_FragColor.rgb * uShade), uSolid > 0.5 ? 0.0 : gl_FragColor.a);'); }      // transparence nulle : l'appareil photo sait que c'est une voiture et la garde nette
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
  const g = shell ? v.mshell.geometry : CARART.body, m = new THREE.Mesh(g, paintMat(v.ci, v.modelMat.userData.u, false, shell ? v.skin : null)); if (carLite) m.material.normalMap = null; if (shell && v.mwing.visible && v.hasWing !== false) { const w = looseWingMesh(v, m.material); w.position.copy(v.mwing.position); m.add(w); } if (!shell && v.deck) m.add(new THREE.Mesh(v.deck.geometry, v.mechMat), ...(v.guard.visible ? [new THREE.Mesh(v.guard.geometry, v.mechMat)] : [])); m.position.y = shell ? -27 : -15; const h = grp(m); h.userData.rest = shell ? 17 : 7; h.userData.rad = shell ? 30 : 26; h.userData.cost = g.index.count / 3; return h;
}
function looseWingMesh(v, mat) { const h = grp(); for (const o of v.mwing.children) { const m = new THREE.Mesh(o.geometry, o.material === v.modelMat ? mat || paintMat(v.ci, v.modelMat.userData.u) : o.material); if (carLite) m.material.normalMap = null; m.position.copy(o.position); m.castShadow = true; h.add(m); } return h; }
function looseWing(v) { const h = looseWingMesh(v); h.userData.rest = 6; h.userData.rad = 16; h.userData.cost = v.mwing.children.reduce((s, o) => s + o.geometry.index.count / 3, 0); return h; }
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
  const make = im => { if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer); const t = new THREE.Texture(im); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; const r = pmrem.fromEquirectangular(t); t.dispose(); return r; };
  if (!ENVRT[i] && IMG.env[i]) { if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer); const t = envData(IMG.env[i]); ENVRT[i] = pmrem.fromEquirectangular(t); t.dispose(); }
  if (!ENVRT[i] && !ENVRT.wait) ENVRT.wait = make(canvasTex(64, 32, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5f9ede'); g.addColorStop(.49, '#dbe9f4'); g.addColorStop(.52, '#8d8672'); g.addColorStop(1, '#6b6455'); c.fillStyle = g; c.fillRect(0, 0, W, H); }).image);      // un ciel simple en attendant l'image : les matières ne sont préparées qu'une fois
  scene.environment = (ENVRT[i] || ENVRT.wait).texture;
}
/* Rendu allégé pour les appareils qui peinent : sans relief fin des carrosseries ni du sol (formes, couleurs et reflets restent identiques). */
function setCarDetail(lite) {
  carLite = lite; for (const v of carVis.concat(STAGE.v || [])) if (v && v.modelMat) for (const m of [v.modelMat, v.wheelMat]) { m.normalMap = lite ? null : CARART.mat.normalMap; m.needsUpdate = true; } setRelief(!lite); thinGrass();
}
/* Les lignes lumineuses de la voiture cachée : elles respirent doucement, montent avec la jauge de boost et flambent pendant le boost. */
function glowCar(v, c, time) { const g = c && c.boost > 0 ? 2.6 : .75 + .15 * Math.sin(time * 2.4) + (c && gstate === 'race' ? .75 * c.gauge : 0), u = v.modelMat.userData.u.uGlow; u.value += (g - u.value) * .2; }
function syncCar(c, dt, time) {
  const v = c.vis, dead = c.dead > 0 && !(c.carry && c.carry.wait <= 0) && !c.ghost;
  v.root.visible = !dead && !(c.inv > 0 && Math.floor(time * 14) % 2 === 0); v.ring.visible = !dead;
  v.root.position.set(c.x, c.y + c.sus, c.z); v.ring.position.set(c.x, c.gy + 1.6, c.z); v.ring.scale.setScalar(c.human ? 1.12 : .92); v.ring.visible = !dead && !v.model;
  const sp = Math.hypot(c.vx, c.vz); let pitch = 0, roll = 0, lean = 0, squat = 0;
  if (c.air) pitch = Math.max(-.6, Math.min(.6, Math.atan2(c.vy, sp + 140) * .9));
  else if (c.ramp) pitch = c.rampA;
  else if (!dead) { pitch = c.pitchG || 0; roll = c.rollG || 0; squat = c.boost > 0 ? .05 : 0; lean = -c.steerV * Math.min(1, sp / 380) * .11 - clamp(c.slipS || 0, -1, 1) * -.1; }
  else { squat = c.boost > 0 ? .05 : 0; lean = -c.steerV * Math.min(1, sp / 380) * .11 - clamp(c.slipS || 0, -1, 1) * -.1; }
  if (c.wheelOff >= 0 && !c.air && !c.loop) { roll += c.wheelOff % 2 ? .09 : -.09; pitch += c.wheelOff < 2 ? -.07 : .07; }   // il manque une roue : la voiture s'affaisse de ce côté
  const fit = c.ramp || c.onDeck || !c.air ? 45 : 5; c.pitchV += (pitch - c.pitchV) * Math.min(1, dt * fit); c.rollV += (roll - c.rollV) * Math.min(1, dt * (!c.air ? 45 : 10));
  if (c.tube) {                                   // sur la paroi d'un tuyau : à plat contre le béton, même la tête en bas
    const T = c.tube, s = Math.sin(T.ph), k = Math.cos(T.ph), up = 2 + Math.max(-3, Math.min(3, c.sus)); c.pitchV = tubePitch(T); c.rollV = wrapPi(c.rollV + wrapPi(tubeRoll(T) + c.tumble * 0 - c.rollV) * Math.min(1, dt * 40));
    v.root.rotation.set(c.rollV, -c.a, c.pitchV); v.root.position.set(c.x + T.tz * s * up, c.y + k * up, c.z - T.tx * s * up);
  } else if (c.loop) {                            // dans le looping : les quatre roues sont posées sur la bande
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
  const run = (c.loop ? c.loop.v * dt : (c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a)) * dt) * (c.uT || 1);
  for (let i = 0; i < 4; i++) { const w = v.wheels[i]; w.tyre.rotation.z -= run / w.rad; if (i < 2) w.g.rotation.y = -c.wheelV; w.g.position.y = w.y0 - (c.loop || c.tube ? 0 : c.air ? 2.5 : Math.max(-3, Math.min(3, c.sus))); }
  if (v.model) {                                  // pièces abîmées : l'aileron pend et bat au vent, la coque mal fixée claque, la roue voilée flotte ; la boue s'accumule
    if (v.glow) glowCar(v, c, time); const u = v.modelMat.userData.u, k = Math.min(1, sp / 380), sh = Math.sin(time * 41 + c.id) * k; u.uWear.value.set(clamp(1 - c.hp / 100, 0, 1), c.mud || 0); u.uMud.value.set(c.mudC || 0x6b4a2c); v.wheelMat.userData.u.uWear.value.set(0, (c.mud || 0) * .62); v.wheelMat.userData.u.uMud.value.copy(u.uMud.value);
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
  const glow = GLOW.has(hex); if (!glow) hex = shadeHex(x, z, hex, y); if (gstate !== 'menu') n = Math.ceil(n * (inSight(x, z) ? 1 : .5) * (eased > 1 ? .62 : 1));      // moins de grains au loin, et partout quand le téléphone peine
  for (let k = 0; k < n; k++) {
    if (puffs.length >= MAXP) puffs.shift();
    const a = Math.random() * TAU, v = spd * (.3 + Math.random() * .7);
    puffs.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (vy || 0) * (.5 + Math.random() * .8), g: grav === undefined ? -40 : grav, r: r * (.6 + Math.random() * .8), life, max: life, col: hex, f: y < 0 ? y - 12 : 0, rot: Math.random() * 6, spin: (Math.random() - .5) * 2.4, kind: glow ? 1 : 0, al: alpha || .78 });
  }
}
/* Dans un tuyau, poussière et gouttes sont dans l'ombre. */
function shadeHex(x, z, hex, y) { const s = darkAt(track, x, z, y); return s > .98 ? hex : _c.set(hex).multiplyScalar(.2 + .8 * s).getHex(); }
/* Un morceau lancé dans une direction précise : motte de terre, grain de sable, éclat de peinture, plume (drag élevé : elle flotte). */
function clod(x, y, z, vx, vy, vz, r, life, hex, grav, drag) {
  if (puffs.length >= MAXP) puffs.shift(); puffs.push({ x, y, z, vx, vy, vz, g: grav === undefined ? 950 : grav, r, life, max: life, col: shadeHex(x, z, hex, y), f: y < 0 ? y - 8 : 0, rot: Math.random() * 6, spin: rnd(16), kind: 3, al: 1, drag: drag || .5 });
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
  const most = eased > 2 ? DEBRIS_TRIS * .55 : DEBRIS_TRIS; for (let i = 0; tot > most && i < debris.length - 1; i++) if (debris[i].cost) { tot -= debris[i].cost; dynGroup.remove(debris[i].o); debris.splice(i--, 1); }
}
/* Les anneaux d'explosion resservent : en refaire à chaque fois obligeait la carte graphique à refaire aussi leur programme, d'où un à-coup à chaque explosion. */
const RINGS = [];
function flashRing(hex) { const m = new THREE.Mesh(geoCache.fring || (geoCache.fring = new THREE.RingGeometry(.82, 1, 40)), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; }
function flash(x, y, z, r, hex, dur, ring) {
  if (!ring) { if (puffs.length >= MAXP) puffs.shift(); puffs.push({ x, y, z, vx: 0, vz: 0, vy: 0, g: 0, r, life: dur, max: dur, col: hex, rot: 0, spin: 0, kind: 2 }); return; }
  const m = RINGS.pop() || flashRing(hex); m.material.color.set(hex); m.material.opacity = .9; m.scale.setScalar(.01); m.position.set(x, y, z); dynGroup.add(m); flashes.push({ m, t: 0, dur, r });
}

/* ---------- barrières ---------- */
function setBlockMatrix(tr, i) {
  const b = tr.blocks[i];
  _e.set(0, -b.a, b.p, 'YZX'); _q.setFromEuler(_e); const h = b.alive ? (tr.arena ? 46 : 17) : 5, log = tr.def.deco === 'park'; _p.set(b.x, b.y + (log ? (b.alive ? 6.5 : -2) : h / 2), b.z); _s.set(b.len - (log ? 1 : 2), log ? 17 : h, log ? 17 : b.alive ? 11 : 9);   // un bloc arraché laisse son socle
  blockMesh.setMatrixAt(i, _m.compose(_p, _q, _s));
}
/* Arrache les blocs autour d'un point : ils deviennent des débris. Retourne le nombre de blocs arrachés. */
function knockBlocks(tr, x, z, rad, nx, nz, spd, y) {
  let n = 0;
  for (let i = 0; i < tr.blocks.length; i++) {
    const b = tr.blocks[i]; if (!b.alive || b.fixed || (tr.relief && Math.abs(b.y - (y || 0)) > 50)) continue; const dx = b.x - x, dz = b.z - z; if (dx * dx + dz * dz > rad * rad) continue;
    b.alive = false; setBlockMatrix(tr, i); n++;
    let m; if (tr.def.deco === 'park') { m = new THREE.Mesh(logGeo(), logMat()); m.scale.set(b.len - 2, 17, 17); } else { m = new THREE.Mesh(barGeo(), barMat(barKind(tr), tr.arena ? b.col : 0)); m.scale.set(b.len - 2, tr.arena ? 30 : 17, 11); } m.rotation.y = -b.a; m.castShadow = true;
    addDebris(m, b.x, b.y + 9, b.z, nx * spd * (.4 + Math.random() * .5) + (Math.random() - .5) * 120, 160 + Math.random() * 260, nz * spd * (.4 + Math.random() * .5) + (Math.random() - .5) * 120, 6);
  }
  if (n) blockMesh.instanceMatrix.needsUpdate = true;
  return n;
}

/* ---------- route, raccourcis et marquages ---------- */
function stripGeo(cnt, sx, sz, tx, tz, w, y, step, vLen) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i < cnt; i++) { const nx = -tz[i], nz = tx[i], v = i * step / vLen; pos.push(sx[i] - nx * w, y, sz[i] - nz * w, sx[i] + nx * w, y, sz[i] + nz * w); uv.push(0, v, 1, v); nor.push(0, 1, 0, 0, 1, 0); if (i < cnt - 1) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/* Teinte du bitume hors de la ville : [voile de poussière, ligne du milieu, lignes de rive]. */
const TARS = { dirt: ['rgba(206,150,104,.2)', '#e0a92c', '#d9d2c0'], sand: ['rgba(226,206,168,.2)', '#e9e6da', '#e9e6da'] };
function makeRoadTex(tr, tar) {
  const th = tr.def.theme, town = tr.def.style === 'asphalt', ri = IMG.road[tar ? 3 : tr.index];
  if (tar && !town) { const Q = TARS[tr.def.key] || TARS.sand, t = canvasTex(1024, 1024, (c, W, H) => {      // route de campagne : enrobé délavé par le soleil, fissures rebouchées, poussière et bords rongés
    const R = seeded(41); c.fillStyle = '#6f6c68'; c.fillRect(0, 0, W, H); if (ri) c.drawImage(ri, 0, 0, W, H); c.fillStyle = 'rgba(150,146,140,.28)'; c.fillRect(0, 0, W, H); c.fillStyle = Q[0]; c.fillRect(0, 0, W, H); for (const x of [W * .27, W * .73]) { const g = c.createLinearGradient(x - 120, 0, x + 120, 0); g.addColorStop(0, 'rgba(30,28,30,0)'); g.addColorStop(.5, 'rgba(30,28,30,.24)'); g.addColorStop(1, 'rgba(30,28,30,0)'); c.fillStyle = g; c.fillRect(x - 120, 0, 240, H); }      // traces de roues
    const q = document.createElement('canvas'); q.width = W; q.height = H; const p = q.getContext('2d'); p.fillStyle = Q[1]; p.fillRect(W / 2 - 8, H * .08, 16, H * .46); p.fillStyle = Q[2]; p.fillRect(74, 0, 12, H); p.fillRect(W - 86, 0, 12, H); p.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 9000; k++) { const x = R() < .5 ? W / 2 - 12 + R() * 24 : (R() < .5 ? 70 : W - 90) + R() * 20, r = 1 + R() * R() * 7; p.fillStyle = `rgba(0,0,0,${.15 + R() * .6})`; p.fillRect(x, R() * H, r, r * (.6 + R())); } c.globalAlpha = .9; c.drawImage(q, 0, 0); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(20,20,23,.62)'; c.lineJoin = 'round'; for (let k = 0; k < 6; k++) { c.lineWidth = 3 + R() * 4; let x = 120 + R() * (W - 240), y = R() * H; const side = R() < .4; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 10; j++) { if (side) { x += 24 + R() * 40; y += (R() - .5) * 40; } else { x += (R() - .5) * 56; y += 16 + R() * 36; } c.lineTo(x, y); } c.stroke(); } c.fillStyle = 'rgba(38,37,40,.5)'; c.fillRect(W * .58, H * .62, 190, 120);      // joints et rustine de goudron
    for (const [x0, x1] of [[0, 130], [W, W - 130]]) { const g = c.createLinearGradient(x0, 0, x1, 0), d = Q[0].replace(/[\d.]+\)$/, ''); g.addColorStop(0, d + '.85)'); g.addColorStop(.4, d + '.4)'); g.addColorStop(1, d + '0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 130, H); }
    c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 420; k++) { const e = R() * R() * 30, x = R() < .5 ? e : W - e, y = R() * H, r = 3 + R() * 15 * (1 - e / 40); c.fillStyle = `rgba(0,0,0,${.5 + R() * .5})`; for (const oy of [-H, 0, H]) { c.beginPath(); c.ellipse(x, y + oy, r, r * (.7 + R()), 0, 0, TAU); c.fill(); } } c.globalCompositeOperation = 'source-over'; }); t.wrapT = THREE.MirroredRepeatWrapping; return t; }
  const t = canvasTex(1024, 1024, (c, W, H) => {
    c.fillStyle = th.road; c.fillRect(0, 0, W, H);
    if (ri) c.drawImage(ri, 0, 0, W, H); else { const R = seeded(77); for (let k = 0; k < 2400; k++) { c.fillStyle = R() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 4); } }
    if (tr.def.style === 'asphalt') {             // vibreurs rouges et blancs, lignes de rive, pointillés au centre
      const old = MATIM['vibreur.jpg'] && MATIM['vibreur.jpg'].im; if (old) for (const x0 of [0, W - 48]) { c.drawImage(old, 0, 0, 512, 512, x0, 0, 48, H); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 ? x0 - 4 : 48, 0, 4, H); }
      else for (const x0 of [0, W - 48]) { for (const [y, k, d] of [[0, '#d9262c', '#a91219'], [H / 2, '#f6f4ee', '#d5d2c8']]) { const g = c.createLinearGradient(x0, 0, x0 + 48, 0); g.addColorStop(0, d); g.addColorStop(.5, k); g.addColorStop(1, d); c.fillStyle = g; c.fillRect(x0, y, 48, H / 2); } c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 ? x0 - 4 : 48, 0, 4, H); }
      const R = seeded(19), line = (x, y, w, h) => { c.fillStyle = 'rgba(214,211,200,.88)'; c.fillRect(x, y, w, h); for (let k = 0; k < h * w / 17; k++) { c.fillStyle = `rgba(74,78,86,${.15 + R() * .5})`; c.fillRect(x + R() * w, y + R() * h, 1 + R() * 3, 1 + R() * 4); } }; line(62, 0, 13, H); line(W - 75, 0, 13, H); line(W / 2 - 7, H * .1, 14, H * .4);
      c.strokeStyle = 'rgba(18,19,24,.55)'; for (let k = 0; k < 3; k++) { c.lineWidth = 2 + R() * 2; let x = 120 + R() * (W - 240), y = R() * H; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 9; q++) { x += (R() - .5) * 60; y += 14 + R() * 34; c.lineTo(x, y); } c.stroke(); }      // joints de goudron
    } else {                                       // piste en terre : accotements plus sombres, bord effrité qui se fond dans le gravier
      const R = seeded(23); for (const [x0, x1] of [[0, 150], [W, W - 150]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(40,24,10,.42)'); g.addColorStop(.35, 'rgba(40,24,10,.2)'); g.addColorStop(1, 'rgba(40,24,10,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 150, H); }
      c.globalCompositeOperation = 'destination-out'; for (const [x0, x1] of [[0, 34], [W, W - 34]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 34, H); }
      for (let k = 0; k < 700; k++) { const e = R() * R() * 62, x = R() < .5 ? e : W - e, y = R() * H, r = 2 + R() * 12 * (1 - e / 70); c.fillStyle = `rgba(0,0,0,${.35 + R() * .6})`; for (const oy of [-H, 0, H]) { c.beginPath(); c.ellipse(x, y + oy, r, r * (.6 + R()), 0, 0, TAU); c.fill(); } } c.globalCompositeOperation = 'source-over';
    }
  });
  t.wrapT = THREE.MirroredRepeatWrapping; return t;
}
/* Chemin d'un raccourci : la matière de la route, plus foncée, avec des flèches peintes usées et un liseré jaune et noir. */
function makeCutTex(tr) {
  const im = IMG.road[tr.index], t = canvasTex(512, 512, (c, W, H) => {
    const R = seeded(5); c.fillStyle = tr.def.theme.cut; c.fillRect(0, 0, W, H); if (im) { c.drawImage(im, 0, 0, W, H); c.fillStyle = 'rgba(30,18,8,.4)'; c.fillRect(0, 0, W, H); } else for (let k = 0; k < 900; k++) { c.fillStyle = R() < .6 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.1)'; c.fillRect(R() * W, R() * H, 4 + R() * 10, 4 + R() * 10); }
    const q = document.createElement('canvas'); q.width = q.height = W; const p = q.getContext('2d'); p.lineJoin = 'round'; for (const y0 of [32, 288]) { p.beginPath(); p.moveTo(W * .2, y0 + 176); p.lineTo(W * .5, y0); p.lineTo(W * .8, y0 + 176); p.lineTo(W * .66, y0 + 176); p.lineTo(W * .5, y0 + 76); p.lineTo(W * .34, y0 + 176); p.closePath(); p.fillStyle = '#ffb81e'; p.fill(); p.strokeStyle = 'rgba(120,64,0,.6)'; p.lineWidth = 5; p.stroke(); }
    for (const x0 of [0, W - 34]) for (let y = 0; y < H; y += 128) { p.fillStyle = '#ffcf3e'; p.fillRect(x0, y, 34, 64); p.fillStyle = '#1c1e24'; p.fillRect(x0, y + 64, 34, 64); }
    p.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 2600; k++) { p.fillStyle = `rgba(0,0,0,${.2 + R() * .6})`; const r = 1 + R() * R() * R() * 13; p.fillRect(R() * W, R() * H, r, r * (.5 + R())); } c.globalAlpha = .95; c.drawImage(q, 0, 0);
  });
  t.wrapT = THREE.RepeatWrapping; return t;
}
let cutMat = null;

/* Repères au sol devant le looping : des flèches dans la voie d'entrée. */
function makeLoopLane(L) {
  const t = matCache.laneTex || (matCache.laneTex = canvasTex(256, 64, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,226,120,.95)'; for (let x = 8; x < W; x += 62) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x + 26, H / 2); c.lineTo(x, H - 8); c.lineTo(x + 15, H - 8); c.lineTo(x + 41, H / 2); c.lineTo(x + 15, 8); c.closePath(); c.fill(); } }));
  const u = -150, m = flatMesh(t, 170, 62, L.x + L.ca * u, L.z + L.sa * u, L.a, 1); m.material.transparent = true; m.material.depthWrite = false; return m;
}

/* ---------- bords de piste : gravier, vibreurs, fanions, chevrons, portiques ---------- */
const RUNTEX = {};
/* Matière de la bande de dégagement : gravier teinté selon le décor, copeaux de bois sur l'aire de jeux. */
function runMat(tr) {
  const park = tr.def.deco === 'park', kind = park ? 'chips' : 'gravel', m = new THREE.MeshPhongMaterial({ specular: 0x0c0c0c, shininess: 8, color: tr.def.theme.run || 0xffffff, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.userData.kind = kind; runTexture(m, tr); return rutMat(m, park ? 'dirt' : 'pale', tr.L);
}
function runTexture(m, tr) {
  const k = m.userData.kind, im = IMG.run[k], id = k + (im ? 1 : 0); if (m.userData.id === id) return; m.userData.id = id;
  if (!RUNTEX[id]) { if (im) { const t = RUNTEX[id] = new THREE.Texture(im); t.anisotropy = maxAniso; t.needsUpdate = true; } else RUNTEX[id] = canvasTex(256, 256, (c, W, H) => { const R = seeded(31); c.fillStyle = k === 'chips' ? '#a56f3b' : '#b3a68e'; c.fillRect(0, 0, W, H); for (let q = 0; q < 2600; q++) { c.fillStyle = R() < .5 ? 'rgba(40,28,16,.22)' : 'rgba(255,248,230,.3)'; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 3); } }); RUNTEX[id].wrapS = RUNTEX[id].wrapT = THREE.RepeatWrapping; }
  m.map = RUNTEX[id]; m.needsUpdate = true; relief(m, 'run' + k, im, 3.4, .9);
}
/* Courbure signée de la piste au point i (positive : elle tourne à droite). */
function bendAt(tr, i) { const N = tr.N, p = (i - 9 + N) % N, q = (i + 9) % N; return Math.atan2(tr.tx[p] * tr.tz[q] - tr.tz[p] * tr.tx[q], tr.tx[p] * tr.tx[q] + tr.tz[p] * tr.tz[q]) / (18 * tr.L / N); }
let runMesh = [];
function buildEdges(tr) {
  const N = tr.N, step = tr.L / N, park = tr.def.deco === 'park', mat = runMat(tr), run = i => tr.half[i] - tr.rd[i], tile = tr.L / Math.round(tr.L / 270), th = tr.def.theme; runMesh = [];
  for (const [i0, n] of spans(tr, i => run(i) > 3 && (tr.sy[i] < -.5 || !onStreet(tr, tr.sx[i], tr.sz[i])) && !tr.cave[i] && (tr.surf[i] === SURF.dirt || (tr.T && tr.surf[i] === SURF.sand)))) for (const s of [-1, 1]) {
    const m = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const a = tr.rd[i] - 34, b = tr.half[i] + 9, o = b + 46 + 9 * Math.sin(i * .7) + 7 * Math.sin(i * .31), C = [[a, .42, a / tile, 1], [b, .42, b / tile, 1]]; C.push([o, tr.T ? landY(tr, tr.sx[i] - tr.tz[i] * o * s, tr.sz[i] + tr.tx[i] * o * s) - tr.sy[i] - 1 : .3, o / tile, 0]); return s > 0 ? C : C.reverse().map(q => [-q[0], q[1], -q[2], q[3]]); }, tile), mat), false); m.renderOrder = -4; worldGroup.add(m); runMesh.push(m);
  }
  // vibreurs : béton peint, usé et terreux, au bord de la route dans les virages
  const km = matCache.kerbM || (matCache.kerbM = real('vibreur.jpg', '#b0aca4', { roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), turn = new Uint8Array(N); for (let i = 0; i < N; i++) if (Math.abs(bendAt(tr, i)) > 1 / 1500) for (let k = -10; k <= 10; k++) turn[(i + k + N) % N] = 1;
  for (const [i0, n] of runsOf(tr, i => turn[i] && run(i) > 18 && tr.surf[i] !== SURF.wood && tr.surf[i] !== SURF.slide)) if (n > 12) for (const s of [-1, 1]) {
    const m = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const a = tr.rd[i] - 5, C = [[a, .9, 0], [a + 9, 2.6, .4], [a + 24, 1, 1]]; return s > 0 ? C : C.reverse().map(q => [-q[0], q[1], q[2]]); }, 92), km), false); m.userData.km = true; m.renderOrder = -1; worldGroup.add(m);
  }
  // piquets et cordes le long des lignes droites : ils défilent et donnent la vitesse ; chevrons à l'extérieur des virages
  const flags = [], signs = [], clear = (x, z, r) => trackHit(tr, x, z).m > r && flyGap(tr, x, z) > r && !nearStreet(tr, x, 40, z) && !tr.arches.some(A => Math.hypot(A.x - x, A.z - z) < A.w + 60) && !(tr.disc && Math.hypot(x - tr.disc.x, z - tr.disc.z) < 420) && x > -60 && z > -60;
  for (let i = 0; i < N; i += 24) {
    if (tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide || (!tr.T && Math.abs(tr.sy[i]) > 1) || tr.pipe[i] > .3 || tr.lip[i]) continue; const b = bendAt(tr, i), straight = Math.abs(b) < 1 / 1600;
    for (const s of [-1, 1]) { const w = (tr.half[i] + 30) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (!clear(x, z, 17)) continue; if (straight) flags.push([x, z, i, s]); else if (s * b < 0 && Math.abs(b) > 1 / 1200) signs.push([x, z, Math.atan2(tr.tz[i], tr.tx[i]), s, soilY(tr, x, z)]); }
  }
  edgeMarks(tr, flags, 24);
  if (signs.length) for (const s of [-1, 1]) {
    const L = signs.filter(q => q[3] === s); if (!L.length) continue;
    const M = own(new THREE.InstancedMesh(chevronGeo().clone(), chevronMat(s), L.length), true, false), P = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(2.6, 2.6, 84, 10), alu(), L.length * 2), true, false); M.frustumCulled = P.frustumCulled = false;
    L.forEach(([x, z, a, , y], k) => { const r = -a - Math.PI / 2; M.setMatrixAt(k, _m.compose(_p.set(x, y + 62, z), _q.setFromEuler(_e.set(0, r, 0)), _s.set(1, 1, 1))); for (const e of [0, 1]) P.setMatrixAt(k * 2 + e, _m.compose(_p.set(x + Math.cos(r) * (e ? 34 : -34) + Math.cos(a) * 4, y + 42, z - Math.sin(r) * (e ? 34 : -34) + Math.sin(a) * 4), _q.set(0, 0, 0, 1), _s.set(1, 1, 1))); }); worldGroup.add(M, P);
  }
  tr.arches.forEach((A, k) => { A.soil = [-1, 1].map(s => soilY(tr, A.x - A.sa * s * (A.w + 6), A.z + A.ca * s * (A.w + 6))); worldGroup.add(makeArch(A, k)); });
}

/* ---------- construction du monde d'un décor ---------- */
function disposeGroup(g) { g.traverse(o => { if (o.isMesh && !o.userData.keepGeo && (o.userData.own || o.isInstancedMesh)) o.geometry.dispose(); const m = o.material; if (m && m.userData && m.userData.ownMap && m.map) { m.map.dispose(); m.map = null; m.dispose(); } }); }      // ownMap : image dessinée pour ce circuit seulement
/* Applique les images du décor à mesure qu'elles arrivent (sol, route, ciel, décors peints). Sans elles, le jeu garde des couleurs unies. */
function refreshTextures(tr) {
  const i = tr.index, th = tr.def.theme;
  if (IMG.ground[i] && !TEX.ground[i]) { const t = new THREE.Texture(IMG.ground[i]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(GROUND_SIZE / GROUND_TILE, GROUND_SIZE / GROUND_TILE); t.anisotropy = maxAniso; t.needsUpdate = true; TEX.ground[i] = t; }
  groundMat.map = TEX.ground[i] || null; groundMat.color.set(TEX.ground[i] ? th.groundTint || 0xffffff : th.ground); groundMat.needsUpdate = true;
  for (const m of runMesh) runTexture(m.material, tr);
  if (tr.def.deco === 'park') parkTextures(tr); else if (tr.arena) tr.def.salle ? salleTextures(tr) : arenaTextures(tr); else if (roadMesh) for (const [m, tar] of LAND.roads) { if (m.map) m.map.dispose(); m.map = makeRoadTex(tr, tar); m.needsUpdate = true; const r = tar ? 3 : i; relief(m, 'road' + r, IMG.road[r], r === 3 ? 2.6 : 3.4, .8); }
  if (cutMat && tr.cuts.length && IMG.road[i] && !cutMat.userData.img) { cutMat.userData.img = true; cutMat.map.dispose(); cutMat.map = makeCutTex(tr); relief(cutMat, 'road' + i, IMG.road[i], tr.def.style === 'asphalt' ? 2.6 : 3.4, .8); cutMat.needsUpdate = true; }
  if (IMG.ground[i]) { const u = groundMat.userData.u; groundMat.userData.rk = 0; relief(groundMat, 'ground' + i, IMG.ground[i], tr.arena ? 1.6 : 3.2, tr.arena ? .5 : .85); u.uAvg.value = groundMat.userData['a' + i] || (groundMat.userData['a' + i] = avgLum(IMG.ground[i])); u.uMix.value = tr.arena ? 0 : 1; }
  if (!tr.arena) { landTextures(); caveTextures(tr); }
  if (IMG.sky[i] && !TEX.sky[i]) {
    const t = new THREE.Texture(IMG.sky[i]); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; TEX.sky[i] = t;
    // couleur de la brume : celle du ciel juste au-dessus de l'horizon
    const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d'); x.drawImage(IMG.sky[i], 0, 0, 32, 64);
    const d = x.getImageData(0, 47, 32, 1).data; let r = 0, g = 0, b = 0; for (let k = 0; k < 32; k++) { r += d[k * 4]; g += d[k * 4 + 1]; b += d[k * 4 + 2]; }
    FOGC[i] = new THREE.Color(r / 32 / 255, g / 32 / 255, b / 32 / 255);
  }
  bricoTextures(); skyMesh.visible = !!TEX.sky[i]; wxSky(tr);
  if (TEX.sky[i]) { SKYU.uSky.value = TEX.sky[i]; }
  else scene.background.set(th.sky);
  if (tr.arena && IMG.props[ARENA_I] && !TEX.props[ARENA_I]) { const t = new THREE.Texture(IMG.props[ARENA_I]); t.anisotropy = maxAniso; t.needsUpdate = true; TEX.props[ARENA_I] = t; }
  if (!tr.arena && IMG.props[i] && !TEX.props[i]) { const t = new THREE.Texture(IMG.props[i]); t.anisotropy = maxAniso; t.needsUpdate = true; TEX.props[i] = t; }
  if (tr.arena) { AR.u.map.value = TEX.props[ARENA_I] || null; if (AR.pub) AR.pub.visible = !!TEX.props[ARENA_I]; }
  decorTextures(tr, TEX.props[i] || null, th.spriteTint || 0xffffff);
}
function flatMesh(tex, len, w, x, z, a, y) { const m = new THREE.Mesh(flatPlane(), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.scale.set(len, 1, w); m.position.set(x, y, z); m.rotation.y = -a; return m; }
function loadTrackWorld(tr) {
  WW = tr.W; WH = tr.H; groundMesh.position.set(WW / 2, tr.T ? -14 : 0, WH / 2); { const f = tr.T ? tr.LY.around || 2100 : 700; GROUNDU.value.set(WW / 2, WH / 2, f, f + 2000); } groundMesh.updateMatrixWorld();      // chaque circuit a ses dimensions
  if (worldGroup) { scene.remove(worldGroup); disposeGroup(worldGroup); }
  worldGroup = new THREE.Group(); scene.add(worldGroup);
  const th = tr.def.theme;
  // lumière du décor, accordée à son ciel
  { const d = _c.set(th.dust), a = tr.def.style === 'asphalt' || tr.LY.tar ? .3 : .6; DUST.value.set(d.r * .62, d.g * .6, d.b * .58, a); } setSun(th, tr.index);
  // route et raccourcis : des rubans posés sur le sol
  if (tr.def.deco === 'park') { roadMesh = null; buildPark(tr); } else if (tr.arena) roadMesh = tr.def.salle ? buildSalle(tr) : buildArena(tr); else buildLand(tr);
  if (!tr.arena) buildEdges(tr); else runMesh = []; buildSurprises(tr);
  cutMat = new THREE.MeshPhongMaterial({ specular: 0x101010, shininess: 10, map: makeCutTex(tr), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); cutMat.userData.ownMap = true; if (IMG.road[tr.index]) { cutMat.userData.img = true; relief(cutMat, 'road' + tr.index, IMG.road[tr.index], tr.def.style === 'asphalt' ? 2.6 : 3.4, .8); }
  gateVis = [];
  for (const cu of tr.cuts) {
    const q0 = cu.fly ? cu.jo : 0; if (cu.deck) worldGroup.add(makeDeck(tr, cu));      // q0 : le chemin au sol ne commence qu'après le vol
    const m = new THREE.Mesh(cu.gy ? hillStrip(tr, cu) : stripGeo(cu.M - q0, cu.sx.subarray(q0), cu.sz.subarray(q0), cu.tx.subarray(q0), cu.tz.subarray(q0), cu.half, .35, 8, 140), cutMat); m.receiveShadow = true; m.userData.own = true; worldGroup.add(m);
    const g = makeGate(tr, cu); gateVis.push(g); if (tr.def.deco === 'park') m.material = parkCutMat(tr); worldGroup.add(g.g);
  }
  const chk = matCache.chk || (matCache.chk = canvasTex(256, 1280, (c, W, H) => {      // damier peint au pochoir, mangé par les roues
    for (let r = 0; r < 10; r++) for (let k = 0; k < 2; k++) { c.fillStyle = (r + k) % 2 ? 'rgba(26,25,26,.92)' : 'rgba(214,209,198,.94)'; c.fillRect(k * 128, r * 128, 128, 128); }
    c.globalCompositeOperation = 'destination-out'; const R = seeded(37); for (let k = 0; k < 5200; k++) { c.fillStyle = `rgba(0,0,0,${.1 + R() * .5})`; c.beginPath(); c.ellipse(R() * W, R() * H, 1 + R() * R() * 26, .5 + R() * 2.4, (R() - .5) * .5, 0, TAU); c.fill(); } }));
  chk.anisotropy = maxAniso;
  if (!tr.arena) worldGroup.add(flatMesh(chk, 40, tr.rd[0] * 2, tr.sx[0], tr.sz[0], Math.atan2(tr.tz[0], tr.tx[0]), tr.sy[0] + 1));
  for (const p of tr.pads) { const under = tr.cave && tr.cave[p.i], m = flatMesh(matTex('turbo.jpg', '#8d8a80'), p.len, p.w, p.x, p.z, p.a, p.y + (under ? 4.6 : 1)), o = m.material; m.material = matCache.padM || (matCache.padM = real('turbo.jpg', '#8d8a80', { roughness: .8, metalness: .1, polygonOffset: true, polygonOffsetFactor: o.polygonOffsetFactor, polygonOffsetUnits: o.polygonOffsetUnits })); if (under) m.material = matCache.padC || (matCache.padC = dryMat(matCache.padM.clone())); if (o !== m.material) o.dispose(); worldGroup.add(layOn(m, tr, p.x, p.z, p.i)); }      // tôle striée, flèches jaunes à la bombe
  for (const h of tr.hazards) worldGroup.add(h.kind === 'water' ? makePuddle(h, tr) : makeHazard(h));
  blockMesh = new THREE.InstancedMesh((tr.def.deco === 'park' ? logGeo() : barGeo()).clone(), tr.def.deco === 'park' ? logMat() : barMat(barKind(tr)), tr.blocks.length);
  blockMesh.frustumCulled = false; blockMesh.castShadow = tr.def.deco !== 'park'; blockMesh.receiveShadow = true;
  tr.blocks.forEach((b, i) => { b.col = th.blocks[i % th.blocks.length]; b.alive = true; setBlockMatrix(tr, i); blockMesh.setColorAt(i, tr.arena ? _c.set(b.col).multiplyScalar(1.5) : _c.setScalar([1, .86, 1.12, .94, .78, 1.05, .9][i * 5 % 7])); });
  worldGroup.add(blockMesh);
  for (const r of tr.ramps) worldGroup.add(makeWoodRamp(r));
  loopVis = []; for (const L of tr.loops) worldGroup.add(makeLoop(L), makeLoopLane(L));
  bumperVis = tr.bumpers.map(b => { const v = b.auto !== undefined ? makeAuto(b) : b.statue ? makeStatue(b) : tr.arena ? makeColumn(b) : makeBumper(b); worldGroup.add(v.g); return v; });
  buildPipes(tr); buildCaves(tr); buildStreet(tr); if (tr.LY.hedge) { woodsOf(tr); buildHedges(tr); } buildCasse(tr); buildSprites(tr); buildNature(tr); buildLieu(tr); buildFall(tr); buildFolk(tr); wxDress(tr); refreshTextures(tr);
  resetTrackWorld(tr);
}
/* Remet le circuit à neuf avant chaque course. */
function resetTrackWorld(tr) {
  if (dynGroup) scene.remove(dynGroup);
  dynGroup = new THREE.Group(); scene.add(dynGroup);
  puffs.length = 0; BRI.P.length = 0; debris.length = 0; flashes.length = 0; skidN = scorchN = 0; rutReset(); terrainReset(tr);
  _m.makeScale(0, 0, 0); for (let i = 0; i < MAXSKID; i++) skidMesh.setMatrixAt(i, _m); for (let i = 0; i < MAXSCORCH; i++) scorchMesh.setMatrixAt(i, _m); skidMesh.instanceMatrix.needsUpdate = true; scorchMesh.instanceMatrix.needsUpdate = true;
  tr.blocks.forEach((b, i) => { b.alive = true; setBlockMatrix(tr, i); }); blockMesh.instanceMatrix.needsUpdate = true; if (blockMesh.instanceColor) blockMesh.instanceColor.needsUpdate = true;
}

/* ---------- mise à jour des effets ---------- */
function updateWorldFx(dt, time, tr) {
  stepPebbles(dt); if (tr.street) stepStreet(dt, time);
  let n = 0, ng = 0;
  for (let k = puffs.length - 1; k >= 0; k--) { const p = puffs[k]; p.life -= dt; if (p.life <= 0) { puffs.splice(k, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.f + 2) { p.y = p.f + 2; if (p.kind === 3 && p.g > 0) { p.vx *= .3; p.vz *= .3; p.life = Math.min(p.life, .25); } p.vy *= -.3; } const d = 1 - (p.kind === 3 ? p.drag : 2.5) * dt; p.vx *= d; p.vz *= d; }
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
    const hs = o.position.y; if (d.near < 0) d.near = nearestOn(tr, o.position.x, o.position.z, o.position.y).i; const g0 = floorY(tr, o.position.x, o.position.z, d.near, o.position.y); if (tr.relief) d.near = GP.i;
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
  for (let k = flashes.length - 1; k >= 0; k--) { const f = flashes[k]; f.t += dt; const u = f.t / f.dur; if (u >= 1) { dynGroup.remove(f.m); RINGS.push(f.m); flashes.splice(k, 1); continue; } f.m.scale.setScalar(f.r * (.25 + .75 * Math.sqrt(u))); f.m.material.opacity = .9 * (1 - u); }
  tr.bumpers.forEach((b, i) => { if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 4); const v = bumperVis[i]; if (!v) return; v.ring.scale.setScalar((v.big || 1) * (1 + b.pulse * .35)); v.cap.material.emissive.setScalar(b.pulse * .9); });
  rutSend(dt);
  WIND.value = time % 900; 
  stepDecor(); syncPark(tr, dt); syncPipes(tr, dt); syncWx(tr, dt); syncTerrain(tr, dt); syncSurprises(tr, dt); syncCasse(tr, dt); syncArena(tr, dt); syncSalle(tr, dt); syncCoins(time);
}

/* ---------- caméras : une par joueur ----------
   V = { cam, st: {a, x, z}, x, y, w, h (zone à l'écran, en pixels CSS), flip (écran retourné pour le joueur d'en face) } */
/* Mise au point : net de… à…, puis force du flou au loin et devant. */
const FOCUS = { near: [130, 2100, .5, 1], far: [170, 2600, .5, 1], top: [300, 6000, .5, .5], map: [2300, 4600, 1.1, .8] };
function newView() { return { cam: new THREE.PerspectiveCamera(58, 1, 20, 40000), st: { a: 0, x: WW / 2, z: WH / 2, y: 0, p: 0 }, x: 0, y: 0, w: 1, h: 1, flip: false, p: -1 }; }
function setFov(cam, base, loDeg, aspect) {
  let th = Math.tan(base * Math.PI / 360) * aspect; const lo = Math.tan(loDeg * Math.PI / 360), hi = Math.tan(100 * Math.PI / 360);
  th = Math.max(lo, Math.min(hi, th)); cam.fov = 2 * Math.atan(th / aspect) * 180 / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix();
}
/* mode : 'near' ou 'far' (poursuite derrière la voiture, comme dans un jeu de kart), 'top' (vue de dessus inclinée, le nord en haut). */
/* Hauteur du dessous de l'étage qui couvre chaque point de la piste (rampe en colimaçon, pont) ; rien si le circuit n'en a pas. */
function roofOf(tr) {
  if (tr.roof !== undefined) return tr.roof; const N = tr.N, R = new Float32Array(N).fill(1e9); let any = false; if (tr.T) for (let i = 0; i < N; i++) { if (tr.pipe[i] > 0) continue; for (let j = 0; j < N; j += 2) { const d = tr.sy[j] - tr.sy[i]; if (d < 110 || d > 700 || tr.pipe[j] > 0 || tr.surf[j] !== SURF.wood && !tr.dig[j]) continue; const r = tr.half[j] + 40, dx = tr.sx[j] - tr.sx[i], dz = tr.sz[j] - tr.sz[i]; if (dx * dx + dz * dz < r * r && tr.sy[j] - 50 < R[i]) { R[i] = tr.sy[j] - 50; any = true; } } } return tr.roof = any ? R : null;
}
function placeCamera(V, c, mode, dt, snap) {
  const cam = V.cam, st = V.st, asp = V.w / V.h; cam.near = 20; const sp = Math.hypot(c.vx, c.vz), k = snap ? 1 : 1 - Math.exp(-dt * 16);
  st.x += (c.x - st.x) * k; st.z += (c.z - st.z) * k;
  if (track.relief) {                             // en relief, la caméra suit la hauteur du sol et s'incline avec la pente
    const ky = snap ? 1 : 1 - Math.exp(-dt * 9), hop = Math.min(c.y - c.gy, 260), held = (c.carry && c.carry.wait <= 0) || c.held, wy = held ? c.y : c.tube && mode === 'top' ? c.gy - c.tube.R * (1 - Math.cos(c.tube.ph)) : c.air ? Math.max(c.y - Math.min(60, hop) * .45, Math.min(0, c.gy)) : c.gy; st.y += (wy - st.y) * ky;
    const wp = c.air || c.dead > 0 ? 0 : Math.tan(c.pitchG || 0); st.p += (wp - st.p) * (snap ? 1 : 1 - Math.exp(-dt * 4.5));
  } else st.y = st.p = 0;
  if (mode === 'top') {
    setFov(cam, 36, 30, asp);
    const tH = Math.tan(cam.fov * Math.PI / 360) * asp, D = 560 / tH, lx = st.x + c.vx * .35; let lz = st.z + c.vz * .35, tilt = TOP_TILT, dy = 0;
    if (track.caves.length) { const q = caveOf(track, c.prog), u = q ? clamp(-c.gy / 170, 0, 1) : 0; st.u = snap || st.u === undefined ? u : st.u + (u - st.u) * (1 - Math.exp(-dt * 5)); if (st.u > .001) { const k = st.u * st.u * (3 - 2 * st.u); if (q) st.cz = track.sz[(q.i0 + q.p0) % track.N]; tilt *= 1 - k; lz += (st.cz - lz) * k * .85; dy = -st.y * .6 * k; } }      // sous terre, on regarde droit dans la tranchée
    if (track.T) { const v = c.tube && c.tube.q.bury ? 1 : 0; st.v = snap || st.v === undefined ? v : st.v + (v - st.v) * (1 - Math.exp(-dt * 6)); if (st.v > .02) { const k = st.v * st.v * (3 - 2 * st.v); tilt *= 1 - k; cam.near = 20 + (D - track.pr[c.prog] * 1.5 - 110 - 20) * k; cam.updateProjectionMatrix(); } }      // dans une galerie, on regarde droit en bas et l'image coupe la montagne à la hauteur du plafond
    cam.position.set(lx, D * Math.cos(tilt) + st.y + dy, lz + D * Math.sin(tilt)); cam.up.set(0, 0, -1); cam.lookAt(lx, st.y, lz);
  } else {
    // plus on va vite, plus le champ s'élargit, plus la caméra descend et se rapproche ; elle prend du retard quand la voiture bondit
    const vk = clamp((sp - 340) / 520, 0, 1) * (c.loop ? .4 : 1); st.k = snap || st.k === undefined ? vk : st.k + (vk - st.k) * (1 - Math.exp(-dt * 3.2)); st.sp = snap || st.sp === undefined ? sp : st.sp + (sp - st.sp) * (1 - Math.exp(-dt * 2.2)); const K = st.k, kick = clamp((sp - st.sp) * .16, -26, 46);
    const qs = SPD * (c.uT || 1), fast = qs > 1 ? (qs - 1) * 9 * K : 0; setFov(cam, 58 + 20 * K + fast, 54 + 17 * K + fast, asp);      // vitesse rapide ou déglingos : le champ s'ouvre encore un peu plus
    const fwd = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a);
    let want = c.loop ? c.loop.L.a : (sp > 110 && fwd > 0) ? Math.atan2(c.vz, c.vx) : c.a;   // la caméra suit la trajectoire : elle reste calme pendant un tête-à-queue
    let d = want - st.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    st.a = snap ? want : st.a + d * (1 - Math.exp(-dt * 5.5));
    let h = (mode === 'near' ? 104 : 190) * (1 - .2 * K); const near = mode === 'near', dist = (near ? 235 : 390) * (1 - .2 * K) + kick, ahead = near ? 140 : 170, ca = Math.cos(st.a), sa = Math.sin(st.a), cy = Math.min(c.y, 220) * .55;
    if (track.relief) {
      const Q = roofOf(track); if (Q) { let r = 1e9; const n = track.N, m = Math.round((dist + 30) / (track.L / n)); for (let k = -6; k <= m; k += 3) r = Math.min(r, Q[(c.prog - k + n) % n]); const top = c.tube || c.air ? 400 : clamp(r - st.y - 64, 74, 400); st.r = snap || st.r === undefined ? top : st.r + (top - st.r) * (1 - Math.exp(-dt * (top < st.r ? 7 : 2.5))); h = Math.min(h, st.r); }      // sous un étage, elle se baisse
      const s = st.p < 0 ? st.p * .95 : st.p * .55; let px = st.x - ca * dist, pz = st.z - sa * dist, py = st.y + h - s * dist;
      const fl = floorY(track, px, pz, c.prog, c.y); st.f = snap || !(st.f > fl) ? fl : fl + (st.f - fl) * Math.exp(-dt * 5); py = Math.max(py, st.f + 52); if (track.T && !(track.pipe[c.prog] > .2)) { const g = landY(track, px, pz) + 46; st.g = snap || !(st.g > g) ? g : g + (st.g - g) * Math.exp(-dt * 5); py = Math.max(py, st.g); }     // jamais sous le tablier, même quand la voiture en tombe
      cam.position.set(px, py, pz); pipeCam(track, cam.position, c.prog); caveCam(track, cam.position, c.prog); cam.up.set(0, 1, 0); cam.lookAt(st.x + ca * ahead, 18 + st.y + s * ahead, st.z + sa * ahead); if (track.pipes.length) tubeCam(V, c, dt, snap, dist, h, ahead, st.x + ca * ahead, 18 + st.y + s * ahead, st.z + sa * ahead);
    } else {
      // une colonne passe entre la caméra et la voiture : la caméra se rapproche vite, puis reprend doucement sa distance
      let D = dist; for (const b of track.bumpers) { const bx = st.x - b.x, bz = st.z - b.z, u = bx * ca + bz * sa, l = Math.abs(bz * ca - bx * sa); if (u > 0 && u < dist + b.r + 20 && l < b.r + 24) D = Math.min(D, u - b.r - 22); }
      D = Math.max(D, 112); st.d = snap || st.d === undefined ? D : st.d + (D - st.d) * (1 - Math.exp(-dt * (D < st.d ? 13 : 2.6))); const back = Math.min(dist, st.d), px = st.x - ca * back, pz = st.z - sa * back, fl = groundY(track, px, pz, c.prog); st.f = snap || st.f === undefined ? fl : st.f + (fl - st.f) * (1 - Math.exp(-dt * 6)); cam.position.set(px, Math.max(h + cy, st.f + 62), pz); cam.up.set(0, 1, 0); cam.lookAt(st.x + ca * ahead, 18 + cy, st.z + sa * ahead); }
  }
  if (mode !== 'top' && c.dead <= 0 && !c.air) { const j = (c.boost > 0 ? .0016 : 0) + .0022 * c.off * Math.min(1, sp / 300) + .0009 * (st.k || 0); if (j > 0) { cam.rotateX(j * Math.sin(simTime * 71)); cam.rotateZ(j * Math.sin(simTime * 53 + 1)); } }
  if (V.flip) cam.rotateZ(Math.PI);
  V.top2 = mode === 'top'; V.fx = st.x; V.fz = st.z; V.fy = st.y; V.sb = 720; V.focus = mode === 'top' ? FOCUS.top : mode === 'near' ? FOCUS.near : FOCUS.far; V.blur = mode === 'top' ? 0 : .55; V.lens = 1; if (snap) V.cut = true;
}
/* Vue d'ensemble qui tourne lentement autour du circuit (derrière le menu). */
function overviewCamera(V, time) {
  const cam = V.cam; setFov(cam, 50, 40, V.w / V.h); const a = time * .06 + 1.2;
  const H = track && track.T ? track.peak : 0; cam.position.set(WW / 2 + Math.cos(a) * (H ? WW * .62 : 4300), 2350 + H * .75, WH / 2 + Math.sin(a) * (H ? WH * .78 : 2700)); cam.up.set(0, 1, 0); cam.lookAt(WW / 2, H * .25, WH / 2);
  V.top2 = false; V.fx = WW / 2; V.fz = WH / 2; V.fy = 0; V.sb = 3500; V.focus = FOCUS.map; V.blur = 0; V.lens = 1.6;
}
/* Un looping placé entre la caméra et la voiture du joueur s'efface à moitié : on ne perd jamais sa voiture de vue. */
function fadeLoops(V) {
 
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
  const sh = sunLight.shadow, B = V.sb; const fy = V.fy || 0; sunLight.target.position.set(V.fx, fy, V.fz); const D = Math.max(1750, B + 500); sunLight.position.set(V.fx + SUNX * D, fy + SUNY * D, V.fz + SUNZ * D); sunLight.target.updateMatrixWorld();
  if (sh.camera.right !== B) { sh.camera.left = -B; sh.camera.right = B; sh.camera.top = B; sh.camera.bottom = -B; sh.camera.far = D * 2; sh.camera.updateProjectionMatrix(); }
  skyMesh.position.copy(V.cam.position);
  const hid = []; if (V.p >= 0) for (const v of carVis) {
    if (!v || v.ci === V.ci || !v.root.visible) continue; const dx = v.root.position.x - V.cam.position.x, dz = v.root.position.z - V.cam.position.z;
    if (dx * dx + dz * dz < 150 * 150 && V.cam.position.y - v.root.position.y < 160) { v.root.visible = false; hid.push(v.root); const H = PK.hands[v.ci]; if (H && H.visible) { H.visible = false; hid.push(H); } }   // une voiture collée à la caméra ne doit pas boucher la vue, ni la main géante qui la tient
  }
  for (const o of views) if (o !== V && o.pow && o.pow.g.visible) { o.pow.g.visible = false; hid.push(o.pow.g); }      // chacun son POWWW
  placeFaces(V); fadeLoops(V); openPipes(V.top2, V.cam.position, V.top2 && V.st.v > .02); openCaves(V.top2); decorView(V.top2); lieuView(V.top2); salleView(V); setGates(gaugeFull); wxView(V); photoView(V, V.x, CH - V.y - V.h, V.w, V.h); for (const o of hid) o.visible = true;
}
