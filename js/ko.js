'use strict';
/* K.-O. : quand un joueur réduit une voiture en miettes, « POWWW ! ». Le temps se fige presque, la caméra quitte la voiture et tourne autour de l'explosion, et de grosses lettres s'écrasent au sol derrière l'épave.
   À deux sur le même écran, le temps ralentit pour les deux. En ligne, chacun a son horloge : pas de ralenti possible, les lettres surgissent devant la caméra sans rien arrêter. */
const TS = { k: 1 };                                   // vitesse du temps du jeu : 1 = normale
const POW = { on: null, at: -99, lastBy: -1, combo: 0, end: -99, glyphs: null, mats: null, dust: null };
const POW_T = 2.5, POW_BACK = .55;                      // durée du ralenti, dont le retour vers la voiture (secondes réelles)
/* Tracés de quatre lettres de la police Kanit (licence OFL, voir assets/fonts/OFL.txt). Unité : 1/1000 de cadratin. */
const POW_PATH = {
  P: [640, '-21 0 L 115 644 L 477 644 Q 544 644 588 620 Q 631 595 653 552 Q 675 510 675 456 Q 675 441 674 426 Q 672 410 668 393 Q 653 323 616 266 Q 578 210 516 177 Q 455 144 367 144 L 251 144 L 221 0', '291 333 L 350 333 Q 379 333 398 349 Q 416 365 422 393 Q 425 405 425 414 Q 425 455 380 455 L 317 455'],
  O: [690, '300 -10 Q 214 -10 150 13 Q 85 36 50 86 Q 14 137 14 220 Q 14 265 26 322 Q 52 444 106 516 Q 161 589 245 622 Q 329 654 442 654 Q 530 654 594 632 Q 658 609 693 559 Q 728 509 728 427 Q 728 381 716 322 Q 690 201 636 128 Q 582 55 498 22 Q 415 -10 300 -10', '344 195 Q 397 195 426 224 Q 454 252 469 322 Q 473 341 476 356 Q 478 372 478 385 Q 478 420 460 434 Q 442 449 398 449 Q 345 449 316 420 Q 288 392 273 322 Q 269 303 267 288 Q 265 272 265 259 Q 265 225 283 210 Q 301 195 344 195'],
  W: [845, '109 0 L 95 644 L 331 644 L 328 398 L 394 535 L 417 644 L 614 644 L 634 397 L 741 644 L 976 644 L 691 0 L 487 0 L 463 254 L 327 0'],
  '!': [330, '12 199 L 61 464 L 99 644 L 341 644 L 303 464 L 240 199', null, '-41 0 L -6 167 L 244 167 L 209 0'],
};
function powShape(txt, C) { const q = txt.split(' '), s = new C(); s.moveTo(+q[0], +q[1]); for (let i = 2; i < q.length;) { if (q[i] === 'L') { s.lineTo(+q[i + 1], +q[i + 2]); i += 3; } else { s.quadraticCurveTo(+q[i + 1], +q[i + 2], +q[i + 3], +q[i + 4]); i += 5; } } return s; }
/* Trois épaisseurs par lettre, comme un autocollant : encre derrière, bord blanc, puis la lettre bombée, jaune en haut et rouge en bas. */
function powInit() {
  if (POW.glyphs) return; POW.glyphs = {};
  const std = (o) => dryMat(new THREE.MeshStandardMaterial(Object.assign({ roughness: .3, metalness: 0, envMapIntensity: .8 }, o)));
  POW.mats = [std({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: .0, roughness: .22 }), std({ color: 0xfffdf6, emissive: 0xc8c2b4, emissiveIntensity: .62, roughness: .5 }), std({ color: 0x141726, roughness: .55 })];
  // la lettre brille un peu d'elle-même : elle reste lisible à l'ombre
  POW.mats[0].onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.42;'); };
  const top = new THREE.Color(0xffe23a), mid = new THREE.Color(0xff8a12), low = new THREE.Color(0xf01818), c = new THREE.Color();
  for (const k in POW_PATH) {
    const [w, main, hole, more] = POW_PATH[k], shapes = [powShape(main, THREE.Shape)]; if (hole) shapes[0].holes.push(powShape(hole, THREE.Path)); if (more) shapes.push(powShape(more, THREE.Shape));
    const make = (depth, bevel, off, z) => { const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelOffset: off, bevelSegments: 3, curveSegments: 5 }); g.translate(-w / 2, 0, z); g.deleteAttribute('uv'); return g; };
    const a = make(150, 26, -24, 60), P = a.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const v = clamp(P.getY(i) / 644, 0, 1); if (v > .5) c.copy(mid).lerp(top, (v - .5) * 2); else c.copy(low).lerp(mid, v * 2); C.set([c.r, c.g, c.b], i * 3); } a.setAttribute('color', new THREE.BufferAttribute(C, 3));
    POW.glyphs[k] = { w, geo: [a, make(70, 14, 20, 0), make(50, 14, 58, -70)] };
  }
}
/* Le mot, sur une ou deux lignes (écran étroit). Unité : la hauteur d'une majuscule vaut 1. */
function powWord(n, tall) {
  powInit(); const txt = 'PO' + 'W'.repeat(n) + '!', rows = tall ? ['PO', 'W'.repeat(n) + '!'] : [txt], g = new THREE.Group(), L = []; let wide = 0; const E = 1 / 644;
  rows.forEach((r, q) => { let w = 0; for (const ch of r) w += POW_PATH[ch][0] * .97; wide = Math.max(wide, w * E); let x = -w / 2; const y = (rows.length - 1 - q) * 1.14; for (const ch of r) { const G = POW.glyphs[ch], o = new THREE.Group(); G.geo.forEach((geo, i) => { const m = new THREE.Mesh(geo, POW.mats[i]); m.castShadow = i === 0; m.frustumCulled = false; o.add(m); }); o.scale.setScalar(E); const px = (x + G.w * .97 / 2) * E; x += G.w * .97; o.position.set(px, y, L.length * -.012); g.add(o); L.push({ o, x: px, y, z: L.length * -.012, r: (L.length % 2 ? 1 : -1) * (.03 + .03 * Math.random()), down: false }); } });
  return { g, L, wide: wide + .35, high: rows.length * 1.14 };
}
/* Place disponible pour la caméra autour de l'épave, dans la direction a : elle ne traverse ni mur ni barrière. */
function powRoom(K, a, want) { const ca = Math.cos(a), sa = Math.sin(a); let r = 90; while (r < want) { const h = trackHit(track, K.x + ca * (r + 30), K.z + sa * (r + 30), K.i, K.gy); if (h.m > -14) break; r += 26; } return Math.min(r, want); }
const powAngle = (K, t) => K.a0 + K.dir * (1.55 * (1 - Math.exp(-3 * t)) + .2 * t);
/* Un joueur (by) vient de mettre c en miettes. */
function powMoment(by, c) {
  const V = views.find(v => v.p >= 0 && cars[v.ci] === by); if (!V || !by.pl || by.out) return false;
  const now = performance.now() / 1000; POW.combo = POW.lastBy === by.id && now - POW.at < 11 ? POW.combo + 1 : 1; POW.lastBy = by.id; POW.at = now;
  const top = PSET[V.p] && PSET[V.p].cam === 'top', far = Math.hypot(by.x - c.x, by.z - c.z) > 2300, roof = track.relief && overhead(track, c.x, c.z, c.gy), cine = !NET.on && !POW.on && gstate === 'race' && by.dead <= 0 && !by.loop && !by.carry && !far && !roof && !top && now - POW.end > 3;
  if (V.pow) powDrop(V); const n = Math.min(3 + POW.combo - 1, 5), asp = V.w / V.h, K = V.pow = Object.assign(powWord(n, asp < 1.2), { t: 0, T: cine ? POW_T : 1.5, cine, x: c.x, z: c.z, gy: c.gy, i: c.prog, n: POW.combo, by, who: carName(c), col: c.color.css, V });
  if (cine) {
    POW.on = K; const cam = V.cam.position, a = Math.atan2(cam.z - c.z, cam.x - c.x); K.want = asp < 1.2 ? 330 : 300; let best = -1; K.a0 = a; K.dir = 1;
    for (const s of [1, -1]) { K.dir = s; let m = 1e9; for (let t = .1; t < POW_T; t += .4) m = Math.min(m, powRoom(K, powAngle(K, t), K.want)); if (m > best) { best = m; K.pick = s; } } K.dir = K.pick; K.r = Math.min(K.want, Math.hypot(cam.x - c.x, cam.z - c.z)); K.from = { p: V.cam.position.clone(), q: V.cam.quaternion.clone(), f: V.cam.fov };
  } else if (!NET.on && gstate === 'race' && views.length === 1 && simTime - slowAt > 4) { slowT = .7; slowAt = simTime; }
  powSound(cine, POW.combo); return true;
}
/* L'explosion vue de près et au ralenti : le châssis saute en l'air, des éclats partout, mais flammes et fumée s'effacent vite pour laisser lire le mot. */
function powBlast(c, ch) {
  const d = debris[debris.length - 1], tall = POW.on.V.w / POW.on.V.h < 1.2; if (d && d.o === ch) { ch.position.y += 8; d.vy = tall ? 250 : 560; d.vx *= .5; d.vz *= .5; d.rx *= 1.6; }
  for (const p of puffs) if (Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < 70) { if (p.kind === 1) p.life = p.max = .06 + .1 * Math.random() * Math.random(); else if (p.kind === 2) p.life = p.max = .12; else if (p.kind === 0) p.al *= .3; }
  for (let i = 0; i < 30; i++) clod(c.x, c.y + 20, c.z, rnd(640), 160 + Math.random() * 540, rnd(640), 1.4 + Math.random() * 3.4, .9, i % 3 ? c.color.hex : 0x24262b, 900); flash(c.x, c.y + 26, c.z, 150, 0xfff1c0, .14);
}
function powDrop(V) { const K = V.pow; if (!K) return; if (K.g.parent) K.g.parent.remove(K.g); if (POW.on === K) { POW.on = null; POW.end = performance.now() / 1000; TS.k = 1; shake = 0; } V.pow = null; }
function powClear() { for (const V of [VIEW[0], VIEW[1]]) if (V) powDrop(V); POW.on = null; POW.combo = 0; POW.at = POW.end = -99; TS.k = 1; }
/* À chaque image, avant la simulation : fait avancer l'horloge des ralentis et renvoie la vitesse du temps. */
function timeScale(dt) {
  for (const V of views) if (V.pow && (V.pow.t += dt) > V.pow.T) powDrop(V);
  if (slowT > 0) slowT -= dt; const K = POW.on, ez = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  if (K) { const t = K.t, b = POW_T - POW_BACK; TS.k = t < .08 ? .8 : t < b ? .8 + (.075 - .8) * ez((t - .08) / .16) : .075 + .925 * ez((t - b) / POW_BACK); } else TS.k = slowT > 0 ? .3 : 1; muffle(TS.k); return TS.k;
}
/* La caméra du K.-O. : elle fonce sur l'épave, tourne autour au ras du sol, puis revient derrière la voiture. Appelée après placeCamera, qui a placé la vue normale. */
const _pq = new THREE.Quaternion(), _pp = new THREE.Vector3(), _pm = new THREE.Matrix4(), _pu = new THREE.Vector3(0, 1, 0), _pt = new THREE.Vector3();
function powCamera(V, dt) {
  const K = V.pow; if (!K) return; const cam = V.cam, ez = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  if (K.cine) {
    const t = K.t, a = powAngle(K, t), room = powRoom(K, a, K.want * (1 - .1 * t)); K.r += (room - K.r) * (1 - Math.exp(-dt * 9)); const tall = V.w / V.h < 1.2, gx = K.x + Math.cos(a) * K.r, gz = K.z + Math.sin(a) * K.r, fl = floorY(track, gx, gz, K.i, K.gy), h = Math.max(K.gy, fl) + 44 + 16 * t + Math.max(0, 215 - K.r) * .7;
    _pp.set(gx, h, gz); _pt.set(K.x, K.gy + (tall ? 92 : 62), K.z); _pm.lookAt(_pp, _pt, _pu); _pq.setFromRotationMatrix(_pm); if (!calm()) _pq.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.07 * K.dir));
    const fov = tall ? 62 : 46, b = POW_T - POW_BACK, k = t < b ? ez(t / .2) : 1 - ez((t - b) / (POW_BACK * .8)); K.k = k;
    if (t < b) { K.from.p.lerp(_pp, 0); cam.position.copy(K.from.p).lerp(_pp, k); cam.quaternion.copy(K.from.q).slerp(_pq, k); cam.fov = K.from.f + (fov - K.from.f) * k; }
    else { cam.position.lerp(_pp, k); cam.quaternion.slerp(_pq, k); cam.fov += (fov - cam.fov) * k; }
    if (V.flip && t >= .2 && t < b) cam.rotateZ(Math.PI); cam.updateProjectionMatrix(); if (K.shk > 0) { K.shk -= dt; const s = K.shk * 26; cam.position.x += rnd(s); cam.position.y += rnd(s); cam.position.z += rnd(s); }
    if (k > .5) { V.fx = K.x; V.fz = K.z; V.fy = K.gy; V.sb = 520; V.focus = [K.face ? 34 : 90, K.r + 330, .7, .8]; V.lens = 1.25; V.blur = 0; } if (t < .3 || t > b) V.cut = true;
  }
  powLetters(V, K, dt);
}
/* Les lettres tombent une à une, s'écrasent, rebondissent un peu ; à la fin elles foncent vers nous. */
function powLetters(V, K, dt) {
  const g = K.g, cam = V.cam, tall = V.w / V.h < 1.2; if (!g.parent) scene.add(g); const hud = !K.cine, end = hud ? K.T : POW_T - POW_BACK + .03, out = clamp((K.t - (end - .22)) / .2, 0, 1); g.visible = out < 1;
  if (hud) {                                          // devant la caméra, en haut de l'écran
    const D = 230, H = Math.tan(cam.fov * Math.PI / 360) * D * 2, W = H * V.w / V.h, s = Math.min(W * .74 / K.wide, H * (tall ? .13 : .2)) * (1 + out * 1.4); cam.updateMatrixWorld(); g.position.set(0, H * (tall ? .13 : .1), -D).applyMatrix4(cam.matrixWorld); g.quaternion.copy(cam.quaternion); g.rotateZ(.06); g.rotateX(-.06); g.scale.setScalar(s); K.size = s;
  } else {
    const aim = powAngle(K, 1.25), back = 105, D = K.want * .86 + back, H = Math.tan((tall ? 62 : 46) * Math.PI / 360) * D * 2, W = H * V.w / V.h, s = Math.min(W * .86 / K.wide, H * .34) * (1 + out * .8); K.size = s;
    const x = K.x - Math.cos(aim) * back, z = K.z - Math.sin(aim) * back; if (K.y0 === undefined) K.y0 = Math.max(K.gy, groundY(track, x, z, K.i)); g.position.set(x, K.y0 + (tall ? 112 : 0), z); g.rotation.set(0, Math.PI / 2 - aim, 0); g.scale.setScalar(s);
  }
  for (const m of POW.mats) { m.transparent = false; }
  K.L.forEach((q, i) => {
    const t = K.t - (hud ? .02 : .13) - i * .055, u = clamp(t / .13, 0, 1), f = u * u, o = q.o, E = 1 / 644; o.visible = t > 0; if (!o.visible) return; const a = t - .13, sq = a > 0 ? Math.exp(-a * 9) * Math.cos(a * 34) : 0;      // écrasement puis petite oscillation de ressort
    if (hud) { const k = 1 + 2.6 * (1 - f); o.scale.set(E * k * (1 + .16 * sq), E * k * (1 - .2 * sq), E * k); o.position.set(q.x * (1 + (1 - f) * .5), q.y, q.z + (1 - f) * 1.2); o.rotation.z = q.r + (1 - f) * q.r * 9; }
    else { o.position.set(q.x, q.y + (1 - f) * 3.4 + Math.max(0, -sq) * .1, q.z); o.scale.set(E * (1 + .2 * sq), E * (1 - .26 * Math.max(-.4, sq)), E); o.rotation.set((1 - f) * -.5, 0, q.r + (1 - f) * q.r * 8); }
    if (a > 0 && !q.down) { q.down = true; if (!hud) { K.shk = .16; const s = K.size, c = Math.cos(-K.g.rotation.y), n = Math.sin(-K.g.rotation.y), x = K.g.position.x + q.x * s * c, z = K.g.position.z + q.x * s * n; if (!(tall && i < 2)) puff(x, K.y0 + 5, z, 0xd9bd8c, 5, 300, 11, .16, 50, -40, .8); } }
  });
}
/* Sur l'image : un éclair de bande dessinée au moment du choc, les bandes noires du cinéma, et qui a été éclaté. */
function drawPow(c, V) {
  const K = V.pow; if (!K) return false; const cine = K.cine, t = K.t;
  if (t < .3 && !calm()) {
    _tag.set(K.x, K.gy + 24, K.z).project(V.cam); let x = V.w / 2, y = V.h * .55; if (cine && _tag.z < 1) { x = clamp((_tag.x + 1) / 2, .1, .9) * V.w; y = clamp((1 - _tag.y) / 2, .1, .9) * V.h; if (V.flip) { x = V.w - x; y = V.h - y; } }
    const R = Math.hypot(V.w, V.h), k = 1 - t / .3, n = 46, S = seeded(Math.floor(t * 30) + 3); if (t < .05) { c.fillStyle = 'rgba(255,248,225,.88)'; c.fillRect(0, 0, V.w, V.h); }
    c.fillStyle = t < .05 ? 'rgba(20,23,38,.92)' : 'rgba(255,248,225,' + (.75 * k).toFixed(3) + ')'; for (let i = 0; i < n; i++) { const a = (i + S() * .8) / n * TAU, r0 = R * (.16 + .2 * S() + .5 * (1 - k)), w = .008 + .028 * S(); c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a - w) * R, y + Math.sin(a - w) * R); c.lineTo(x + Math.cos(a + w) * R, y + Math.sin(a + w) * R); c.fill(); }
  }
  if (!cine) return false;
  const q = clamp(Math.min(t / .18, (POW_T - .3 - t) / .25), 0, 1), h = V.h * (V.w > V.h ? .1 : .075) * q + 1; c.fillStyle = '#080a12'; c.fillRect(0, 0, V.w, h); c.fillRect(0, V.h - h, V.w, h);
  const s = V.w < V.h ? clamp(V.w * .058, 16, 34) : clamp(V.w * .042, 15, 32), a = clamp((t - .5) * 6, 0, 1) * q; if (a > 0) {
    c.globalAlpha = a; c.font = `italic 900 ${Math.round(s)}px ${FONT}`; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.textAlign = 'left'; const t1 = T('powOn') + ' ', t2 = K.who.toUpperCase(), t3 = K.n > 1 ? '  ×' + K.n : '', w1 = c.measureText(t1).width, w2 = c.measureText(t2).width, w3 = c.measureText(t3).width; let x = V.w / 2 - (w1 + w2 + w3) / 2 + (1 - a) * 60; const y = V.h - h - s * 1.05;
    for (const [tx, col, w] of [[t1, '#fff', w1], [t2, K.col, w2], [t3, '#ffd24a', w3]]) { c.lineWidth = s * .3; c.strokeStyle = '#141726'; c.strokeText(tx, x, y); if (col === K.col) { c.lineWidth = s * .12; c.strokeStyle = '#fff'; c.strokeText(tx, x, y); } c.fillStyle = col; c.fillText(tx, x, y); x += w; } c.globalAlpha = 1;
  }
  return t < POW_T - .3;
}
