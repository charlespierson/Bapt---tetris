'use strict';
/* Bricolages d'enfant (tremplins et raccourcis en planches, posés sur des briques, des livres, des cubes et des pots de peinture), rue à traverser, gravillons projetés dans les virages. */
const BRI = { mats: null, blink: [], beams: [], honk: 0, peb: null, pn: 0, P: [] };

/* ---------- matières ---------- */
function letterTex() {                            // cubes en bois avec des lettres peintes : huit faces dans une même image
  return canvasTex(1024, 512, (c, W, H) => {
    'ABCRJ27★'.split('').forEach((l, k) => {
      const x = (k % 4) * 256, y = (k >> 2) * 256, col = ['#d8262b', '#1f5fc4', '#2f9e4f', '#e08a00'][k % 4], R = seeded(60 + k);
      c.fillStyle = '#e6c796'; c.fillRect(x, y, 256, 256); for (let q = 0; q < 70; q++) { c.fillStyle = R() < .5 ? 'rgba(120,76,30,.13)' : 'rgba(255,240,205,.2)'; c.fillRect(x, y + R() * 256, 256, 1 + R() * 4); }
      c.strokeStyle = col; c.lineWidth = 20; c.strokeRect(x + 20, y + 20, 216, 216); c.fillStyle = col; c.font = '900 158px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l, x + 128, y + 138);
      c.fillStyle = 'rgba(70,40,14,.3)'; c.fillRect(x, y, 256, 5); c.fillRect(x, y, 5, 256); c.fillRect(x, y + 251, 256, 5); c.fillRect(x + 251, y, 5, 256);
    });
  });
}
/* Peinture d'enfant sur les planches : des flèches tracées au pinceau et « GO ! ». */
function brushTex(kind) {
  return matCache['brush' + kind] || (matCache['brush' + kind] = canvasTex(256, 512, (c, W, H) => {
    const R = seeded(kind === 'go' ? 5 : 9), dab = (pts, w, col) => { for (let q = 0; q < 5; q++) { c.strokeStyle = col; c.globalAlpha = .55; c.lineWidth = w * (.5 + .5 * R()); c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => { const x = p[0] + (R() - .5) * 9, y = p[1] + (R() - .5) * 9; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); } c.globalAlpha = 1; };
    c.clearRect(0, 0, W, H); const y0 = kind === 'go' ? 210 : 30; for (const y of kind === 'go' ? [230, 350] : [40, 190, 340]) dab([[44, y + 100], [128, y + 14], [212, y + 100]], 30, ['#e5383b', '#ffffff', '#1f6fe0'][(y / 110 | 0) % 3]);
    if (kind === 'go') { const g = '#ffd21f'; dab([[104, 56], [70, 36], [34, 62], [28, 110], [58, 146], [100, 134], [102, 100], [70, 100]], 30, g); dab([[160, 40], [128, 70], [130, 118], [162, 144], [194, 112], [190, 66], [160, 40]], 30, g); dab([[228, 32], [226, 104]], 28, g); dab([[226, 140], [227, 142]], 32, g); }
    c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(0,0,0,${.2 + R() * .5})`; c.fillRect(R() * W, R() * H, 4 + R() * 26, 1 + R() * 2.4); }      // la peinture est usée par les roues
  }));
}
function briMats() {
  if (BRI.mats) return BRI.mats; const grain = canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, W, H); const R = seeded(44); for (let k = 0; k < 900; k++) { c.fillStyle = R() < .6 ? `rgba(40,20,10,${.05 + R() * .16})` : 'rgba(255,255,255,.4)'; c.fillRect(R() * W, R() * H, 1 + R() * 4, 1 + R() * 3); } }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  return BRI.mats = {
    wood: new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x1c1712, shininess: 16 }), brick: new THREE.MeshStandardMaterial({ vertexColors: true, map: matTex('brique.jpg', '#a8664e'), normalMap: matNor('brique.jpg'), roughness: .9 }), cube: new THREE.MeshLambertMaterial({ map: letterTex(), vertexColors: true }),
    tin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .45, envMapIntensity: .8 }),
    asphalt: new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x161616, shininess: 14, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), slab: new THREE.MeshPhongMaterial({ map: matTex('slab.jpg', '#b3b0a7'), normalMap: matNor('slab.jpg', 3, 512), specular: 0x101010, shininess: 8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), kerb: real('beton.jpg', '#a9a49a'),
    paint: new THREE.MeshLambertMaterial({ map: paintTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
  };
}
/* Le bois et le bitume viennent des images de l'aire de jeux et du parking : elles sont posées dès qu'elles arrivent. */
function bricoTextures() {
  const m = briMats(), set = (mat, im, s) => { if (!im || mat.userData.im) return; mat.userData.im = true; const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; mat.map = t; mat.needsUpdate = true; relief(mat, 'b' + im.src, im, 2.8, mat === m.wood ? .55 : .9); }; set(m.wood, IMG.wood[4]); set(m.asphalt, IMG.road[3]); m.asphalt.color.set(m.asphalt.userData.im ? 0xd2d6de : 0x5c6066);
  if (matCache.asphEnd) { const e = matCache.asphEnd, a = m.asphalt; e.map = a.map; e.normalMap = a.normalMap; e.normalScale.copy(a.normalScale); e.color.copy(a.color); e.needsUpdate = true; }
  for (const k in matCache) if (k.startsWith('brush')) matCache[k].anisotropy = maxAniso;
}
/* Les planches de la photo du bois, de gauche à droite : début et fin de chacune, sans les fentes. */
const PLANKS = [[.006, .117], [.127, .239], [.251, .352], [.363, .458], [.469, .562], [.573, .658], [.669, .764], [.776, .874]];
/* Une collection de boîtes fondues en un seul objet ; chacune a sa teinte et son morceau d'image (le fil du bois, vertical sur la photo, suit la longueur). uvBox : 'grain', 'cube', ou la taille d'un carreau d'image. */
function tintBatch(uvBox) {
  const pos = [], uv = [], nor = [], col = [], idx = [], V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
  const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  const plank = (row, sd, long, lu, lv, A, B) => { const q = PLANKS[row], t = long ? lv : lu; uv.push(q[0] + (long ? B : A) * (q[1] - q[0]) * Math.min(1, t / 26), (long ? A * lu : B * lv) / 300 + (sd || 0) * 7); };      // une planche de l'image par planche du jeu
  return {
    n: 0,
    /* une face quelconque : quatre coins, dans l'ordre où on les voit de l'extérieur */
    face(p, hex, sd) {
      const b = pos.length / 3, d = (i, j) => [p[j][0] - p[i][0], p[j][1] - p[i][1], p[j][2] - p[i][2]], u = d(0, 1), w = d(0, 3), t = d(0, 2), lu = Math.hypot(...u), lv = Math.hypot(...w), q = typeof uvBox === 'number' ? uvBox : 0; V.set(u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]).normalize(); C.set(hex === undefined ? 0xffffff : hex); this.n++;
      p.forEach((c, k) => { const A = k === 1 || k === 2 ? 1 : 0, B = k > 1 ? 1 : 0; pos.push(c[0], c[1], c[2]); nor.push(V.x, V.y, V.z); col.push(C.r, C.g, C.b); if (q) uv.push(A * lu / q + (sd || 0) * 3, B * lv / q + (sd || 0) * 5); else plank(Math.floor((sd || 0) * 8) % 8, sd, lu > lv, lu, lv, A, B); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
    /* centre, taille (l selon l'axe, h en hauteur, w en travers), cap a, pente p, dévers r, teinte, graine */
    add(cx, cy, cz, l, h, w, a, p, r, hex, sd) {
      Q.setFromEuler(E.set(r || 0, -(a || 0), p || 0, 'YZX')); C.set(hex === undefined ? 0xffffff : hex); const S = [l / 2, h / 2, w / 2], row = Math.floor((sd || 0) * 8) % 8; this.n++;
      F.forEach(([n, u, v], f) => {
        const b = pos.length / 3, lu = Math.abs(u[0]) * l + Math.abs(u[1]) * h + Math.abs(u[2]) * w, lv = Math.abs(v[0]) * l + Math.abs(v[1]) * h + Math.abs(v[2]) * w, long = lu > lv;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          V.set((n[0] + u[0] * i + v[0] * j) * S[0], (n[1] + u[1] * i + v[1] * j) * S[1], (n[2] + u[2] * i + v[2] * j) * S[2]).applyQuaternion(Q); pos.push(V.x + cx, V.y + cy, V.z + cz);
          V.set(n[0], n[1], n[2]).applyQuaternion(Q); nor.push(V.x, V.y, V.z); col.push(C.r, C.g, C.b); const A = (i + 1) / 2, B = (j + 1) / 2;
          if (uvBox === 'cube') { const q = (row + f) % 8; uv.push((q % 4 + (f === 1 || f === 3 ? B : A)) / 4, (1 - (q >> 2) + (f === 1 || f === 3 ? A : B)) / 2); }
          else if (uvBox) { const q = uvBox === 'grain' ? 50 : uvBox; uv.push(A * lu / q + (sd || 0) * 3, B * lv / q + (sd || 0) * 5); }
          else plank(row, sd, long, lu, lv, A, B);
        }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      });
    },
    mesh(mat, cast) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return own(new THREE.Mesh(g, mat), cast !== false); },
  };
}
const WOODS = [0xffffff, 0xf0dfc8, 0xe2c9a6, 0xfff0da, 0xd9bd97], BOOKS = [0xb3262b, 0x1f4f9c, 0x2b7a46, 0xd89a1a, 0x6a3a8c, 0x1d8a96], BRICKS = [0xffffff, 0xe4d6cc, 0xffeadb, 0xcdbfb6];
/* Un pied de rampe : une pile bancale, du sol jusqu'à la hauteur T. */
function propUp(B, x, z, T, a, R) {
  const kind = R() < .34 ? 'brick' : R() < .5 ? 'book' : R() < .6 ? 'cube' : 'tin'; if (T < 7) return;
  if (kind === 'tin' && T > 30) {                 // pots de peinture empilés, calés par une planchette
    const n = Math.max(1, Math.floor(T / 46)), h = Math.min(44, (T - 4) / n), rest = T - n * h; for (let k = 0; k < n; k++) { const hex = BOOKS[Math.floor(R() * 6)], g = grp(cylMesh(20, 20, 1, 18, lam(0xc9ced4), 0, .5, 0), cylMesh(20.5, 20.5, .56, 18, lam(hex), 0, .48, 0), cylMesh(21, 21, .05, 18, lam(0xe8ecf0), 0, .965, 0), cylMesh(17, 17, .03, 18, lam(0xaab0b8), 0, 1, 0)); g.scale.set(1, h, 1); g.position.set(x + (R() - .5) * 5, k * h, z + (R() - .5) * 5); B.tins.add(g); }
    if (rest > 2) B.wood.add(x, T - rest / 2, z, 60, rest, 46, a + (R() - .5) * .3, 0, 0, WOODS[1], R()); return;
  }
  if (kind === 'cube' && T > 26) { const n = Math.max(1, Math.round(T / 40)), h = T / n; for (let k = 0; k < n; k++) B.cube.add(x + (R() - .5) * 7, (k + .5) * h, z + (R() - .5) * 7, 40, h - .4, 40, a + (R() - .5) * .7, 0, 0, 0xffffff, R()); return; }
  if (kind === 'book') { let y = 0; while (y < T - 5) { const h = Math.min(T - y, 9 + R() * 8), q = a + (R() - .5) * .5, hex = BOOKS[Math.floor(R() * 6)], ox = (R() - .5) * 6, oz = (R() - .5) * 6; B.brick.add(x + ox, y + h / 2, z + oz, 58, h - 4, 42, q, 0, 0, 0xf2ead8, R()); for (const s of [0, 1]) B.brick.add(x + ox, y + (s ? h - 1 : 1), z + oz, 62, 2, 46, q, 0, 0, hex, R()); B.brick.add(x + ox - Math.cos(q) * 30, y + h / 2, z + oz - Math.sin(q) * 30, 2.4, h, 46, q, 0, 0, hex, R()); y += h; } return; }
  const n = Math.max(1, Math.round(T / 14)), h = T / n; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const q = a + (k % 2) * Math.PI / 2 + (R() - .5) * .16, ox = -Math.sin(q) * 13 * s, oz = Math.cos(q) * 13 * s; B.brick.add(x + ox, (k + .5) * h, z + oz, 52, h - .8, 24, q, 0, 0, BRICKS[Math.floor(R() * 4)], R()); }
}
function newBuild() { return { wood: tintBatch(), brick: tintBatch('grain'), cube: tintBatch('cube'), tins: new THREE.Group() }; }
function finishBuild(B) {
  const m = briMats(), g = new THREE.Group(); if (B.wood.n) g.add(B.wood.mesh(m.wood)); if (B.brick.n) g.add(B.brick.mesh(m.brick)); if (B.cube.n) g.add(B.cube.mesh(m.cube)); if (B.tins.children.length) { const t = merged(B.tins, m.tin); t.userData.own = true; t.receiveShadow = true; g.add(t); } return g;
}
/* Une image posée sur un ruban de planches, du point ja au point jb, large de 2 × w. */
function deckDecal(cu, ja, jb, w, mat, lift) {
  const pos = [], uv = [], idx = [], n = jb - ja; for (let k = 0; k <= n; k++) { const j = ja + k; for (const s of [-1, 1]) { pos.push(cu.sx[j] - cu.tz[j] * w * s, cu.sy[j] + lift, cu.sz[j] + cu.tx[j] * w * s); uv.push(s < 0 ? 0 : 1, k / n); } if (k < n) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = own(new THREE.Mesh(g, mat), false); m.renderOrder = 2; return m;
}
function brushMat(kind) { return matCache['bm' + kind] || (matCache['bm' + kind] = new THREE.MeshLambertMaterial({ map: brushTex(kind), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); }

/* ---------- raccourcis en planches ---------- */
function makeDeck(tr, cu) {
  const R = seeded(700 + tr.index * 31 + cu.k * 7), B = newBuild(), W = cu.half + 9, STEPJ = 3.4, g0 = new THREE.Group(), at = q => { const j = Math.min(cu.M - 2, Math.floor(q)), f = q - j, L = A => A[j] + (A[j + 1] - A[j]) * f; return { x: L(cu.sx), y: L(cu.sy), z: L(cu.sz), a: Math.atan2(cu.tz[j], cu.tx[j]), tx: cu.tx[j], tz: cu.tz[j] }; };
  const slope = q => { const a = at(Math.max(cu.j0, q - 1.7)), b = at(Math.min(cu.j1, q + 1.7)); return Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z) || 1); };
  // planches clouées en travers, jamais tout à fait de la même longueur
  const n = Math.round((cu.j1 - cu.j0) / STEPJ), d = (cu.j1 - cu.j0) / n; for (let k = 0; k < n; k++) { const q = cu.j0 + (k + .5) * d, p = at(q), o = (R() - .5) * 9, sl = slope(q); B.wood.add(p.x - p.tz * o, p.y - 3.4, p.z + p.tx * o, d * 8 / Math.cos(sl) - 1.6, 6, 2 * W + 6 + R() * 12, p.a + (R() - .5) * .018, sl, 0, WOODS[Math.floor(R() * 5)], R()); }
  // deux longues poutres dessous, et une baguette de chaque côté pour ne pas tomber
  const m = Math.max(2, Math.round((cu.j1 - cu.j0) / 7)), e = (cu.j1 - cu.j0) / m;
  for (let k = 0; k < m; k++) { const a = at(cu.j0 + k * e), b = at(cu.j0 + (k + 1) * e), l = Math.hypot(b.x - a.x, b.z - a.z), dir = Math.atan2(b.z - a.z, b.x - a.x), sl = Math.atan2(b.y - a.y, l), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2, nx = -Math.sin(dir), nz = Math.cos(dir);
    for (const s of [-1, 1]) { if (y > 16) B.wood.add(x + nx * s * (cu.half - 26), y - 13, z + nz * s * (cu.half - 26), l + 3, 14, 13, dir, sl, 0, 0xcaa680, R()); const bx = x + nx * s * (cu.half + 6), bz = z + nz * s * (cu.half + 6), mh = tr.relief && trackHit(tr, bx, bz, undefined, y); if (mh && mh.mainM < 4 && Math.abs(tr.sy[mh.mi] - y) < 34) continue; B.wood.add(x + nx * s * (cu.half + 6), y + 7, z + nz * s * (cu.half + 6), l / Math.cos(sl) + 2, 15, 7, dir, sl, 0, k % 2 ? 0xffe9c8 : 0xe9cda2, R()); }
  }
  // les pieds : une pile de chaque côté, là où il n'y a pas de piste dessous
  for (let q = cu.j0 + 9; q <= cu.j1; q += Math.min(13, Math.max(4, cu.j1 - 2 - q)) || 13) { const p = at(Math.min(q, cu.j1 - 2)), T = p.y - 20; for (const s of [-1, 1]) { const w = s * (cu.half - 26), x = p.x - p.tz * w, z = p.z + p.tx * w; if (trackHit(tr, x, z, undefined, tr.relief ? 0 : undefined).mainM > 34 && T > 7 && !(tr.relief && (nearestOn(tr, x, z, p.y).d < tr.half[NEAR.i] + 24 || tr.cuts.some(o => o !== cu && o.sx.some((X, k) => Math.hypot(X - x, o.sz[k] - z) < o.half + 26))))) propUp(B, x, z, T, p.a, R); } if (q >= cu.j1 - 2) break; }
  g0.add(finishBuild(B));
  const ja = Math.max(cu.j0 + 2, Math.min(cu.g0 + 3, cu.j1 - 14)), jb = Math.min(cu.j1 - 1, ja + 15); g0.add(deckDecal(cu, ja, jb, 56, brushMat('go'), .9)); for (let j = jb + 16; j + 18 < cu.j1 - 12; j += 34) g0.add(deckDecal(cu, j, j + 16, 44, brushMat('fl'), .9));
  if (cu.jump) { g0.add(tapeEdge(at(cu.j1), slope(cu.j1 - 1), W)); }
  return g0;
}
/* Le bord d'un saut : un ruban adhésif rouge et blanc. */
function tapeEdge(p, sl, W) {
  const t = matCache.tape || (matCache.tape = canvasTex(512, 32, (c, w, h) => { c.fillStyle = '#f7f5ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#e0242f'; for (let x = -32; x < w; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, 0); c.lineTo(x + 64, 0); c.lineTo(x + 32, h); c.fill(); } }));
  const m = own(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), matCache.tapeM || (matCache.tapeM = new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))), false); m.scale.set(15, 1, 2 * W + 4); const u = -9; m.position.set(p.x + p.tx * u, p.y + 1 + u * Math.tan(sl), p.z + p.tz * u); m.rotation.set(0, -p.a, sl, 'YZX'); return m;
}

/* ---------- tremplin : des lattes posées sur des briques ---------- */
function makeWoodRamp(r) {
  const R = seeded(Math.round(r.x + r.z)), B = newBuild(), sl = Math.atan2(r.h, r.len), L = Math.hypot(r.len, r.h), n = Math.max(4, Math.round(r.w / 34)), w = r.w / n, loc = (u, v) => [r.x + r.ca * u - r.sa * v, r.z + r.sa * u + r.ca * v];
  for (let k = 0; k < n; k++) { const v = (k + .5) * w - r.w / 2, l = L + 2 + R() * 9, u = Math.cos(sl) * l / 2 - 3, [x, z] = loc(u, v); B.wood.add(x, Math.tan(sl) * u - 2.6, z, l, 5, w - 2, r.a + (R() - .5) * .02, sl, 0, WOODS[Math.floor(R() * 5)], R()); }
  for (const u of r.len > 150 ? [r.len * .3, r.len * .58, r.len * .86] : [r.len * .3, r.len * .86]) { const [x, z] = loc(u, 0); B.wood.add(x, u * r.h / r.len - 9, z, 12, 8, r.w - 8, r.a, 0, 0, 0xcaa680, R()); }      // traverses
  for (const e of r.len > 150 ? [.58, .86] : [.86]) for (const s of r.w > 200 ? [-1, -.34, .34, 1] : [-1, 0, 1]) { const T = r.len * e * r.h / r.len - 13, [x, z] = loc(r.len * e, s * (r.w / 2 - 28)); if (T > 6) { const k = Math.max(1, Math.round(T / 14)), h = T / k; for (let q = 0; q < k; q++) B.brick.add(x, (q + .5) * h, z, 24, h - .6, 52, r.a + (R() - .5) * .12, 0, 0, BRICKS[Math.floor(R() * 4)], R()); } }
  const g = finishBuild(B), cu = { sx: [], sy: [], sz: [], tx: [], tz: [] }, N = 6; for (let k = 0; k <= N; k++) { const u = r.len * (.1 + .78 * k / N), [x, z] = loc(u, 0); cu.sx.push(x); cu.sz.push(z); cu.sy.push(u * r.h / r.len); cu.tx.push(r.ca); cu.tz.push(r.sa); }
  g.add(deckDecal(cu, 0, N, Math.min(58, r.w * .3), brushMat('go'), .8)); const [x, z] = loc(r.len, 0); g.add(tapeEdge({ x, y: r.h, z, a: r.a, tx: r.ca, tz: r.sa }, sl, r.w / 2 - 3)); return g;
}

/* ---------- la rue ---------- */
function paintTex() {                             // peinture routière blanche, écaillée
  const t = canvasTex(1024, 1024, (c, W, H) => { c.fillStyle = 'rgba(205,202,192,.92)'; c.fillRect(0, 0, W, H); const R = seeded(17); c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 26000; k++) { const r = 1 + R() * R() * R() * 11; c.fillStyle = `rgba(0,0,0,${.12 + R() * .5})`; c.fillRect(R() * W, R() * H, r, r * (.6 + R())); } for (let k = 0; k < 30; k++) { c.strokeStyle = `rgba(0,0,0,${.4 + R() * .5})`; c.lineWidth = 1 + R() * 3; let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 7; q++) { x += (R() - .5) * 90; y += (R() - .3) * 70; c.lineTo(x, y); } c.stroke(); } c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(60,60,60,.08)'; c.fillRect(R() * W, 0, 8 + R() * 50, H); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/* Bandes de terrain (du nord au sud) que la piste traverse dans la rue : [z0, z1, demi-largeur de route, milieu]. */
function streetLanes(tr) {
  const out = []; for (let i = 0; i < tr.N; i++) { if (tr.sy[i] < -.5 || !onStreet(tr, tr.sx[i], tr.sz[i])) continue; let L = out.find(o => Math.abs(o.i - i) < 40); if (!L) out.push(L = { i, z0: 1e9, z1: -1e9, rd: 0, zc: 0, n: 0 }); L.i = i; L.z0 = Math.min(L.z0, tr.sz[i] - tr.half[i]); L.z1 = Math.max(L.z1, tr.sz[i] + tr.half[i]); L.rd = Math.max(L.rd, tr.rd[i]); L.zc += tr.sz[i]; L.n++; } for (const L of out) L.zc /= L.n; return out.sort((a, b) => a.z0 - b.z0);
}
function buildStreet(tr) {
  BRI.blink = []; BRI.beams = []; const S = tr.street; if (!S) return; const m = briMats(), g = new THREE.Group(), x0 = S.x0 + S.walk, x1 = S.x1 - S.walk, xc = (x0 + x1) / 2, Z0 = S.from === undefined ? -9500 : S.from, Z1 = S.end || 12500, FN = S.from === undefined ? 0 : 420, FADE = S.end ? 420 : 0, lanes = streetLanes(tr); worldGroup.add(g);
  const gaps = tr.caves.map(q => tr.sz[(q.i0 + q.p0) % tr.N]), sheet = (xa, xb, za, zb, y, mat, tu, tv, order) => { const gz = gaps.find(z => z - 232 > za && z + 232 < zb); if (gz) { sheet(xa, xb, za, gz - 232, y, mat, tu, tv, order); sheet(xa, xb, gz + 232, zb, y, mat, tu, tv, order); const o = plate(xa, xb, gz - 232, gz + 232, y, mat, tu, tv, order); worldGroup.add(o); CAVES.top.push(o); } else g.add(plate(xa, xb, za, zb, y, mat, tu, tv, order)); };      // au-dessus d'un souterrain, un morceau à part : il disparaît en vue de dessus
  const plate = (xa, xb, za, zb, y, mat, tu, tv, order) => { const q = new THREE.PlaneGeometry(xb - xa, zb - za, 1, Math.max(1, Math.round((zb - za) / 2200))).rotateX(-Math.PI / 2), uv = q.attributes.uv, P = q.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) + (xa + xb) / 2 - x0) / tu, (P.getZ(i) + (za + zb) / 2) / tv); const o = own(new THREE.Mesh(q, mat), false); o.position.set((xa + xb) / 2, y, (za + zb) / 2); o.renderOrder = order; return o; };
  for (const e of [1, -1]) if (e > 0 ? FADE : FN) {                                     // le bitume finit dans le sable : son bord s'effrite, et le sable le recouvre peu à peu
    const M = matCache.asphEnd || (matCache.asphEnd = m.asphalt.clone()); M.userData = {}; M.map = m.asphalt.map; M.normalMap = m.asphalt.normalMap; M.transparent = true; M.depthWrite = false; M.vertexColors = true; const nx = 26, nz = 10, g2 = new THREE.PlaneGeometry(x1 - x0 + 8, 420, nx, nz).rotateX(-Math.PI / 2), P = g2.attributes.position, uv = g2.attributes.uv, C = [];
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + xc, f = .5 + e * P.getZ(i) / 420, w = .16 * Math.sin(x * .013) + .1 * Math.sin(x * .031 + 2) + .07 * Math.sin(x * .07 + f * 9); uv.setXY(i, (x - x0) / 560, (P.getZ(i) + (e > 0 ? Z1 - 210 : Z0 + 210)) / 620); C.push(1, 1, 1, f <= 0 ? 1 : f >= 1 ? 0 : clamp(1.35 - f * 1.5 + w, 0, 1)); } g2.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); const o = own(new THREE.Mesh(g2, M), false); o.position.set(xc, .95, e > 0 ? Z1 - 210 : Z0 + 210); o.renderOrder = -2; g.add(o);
  }
  sheet(x0 - 4, x1 + 4, Z0 + FN, Z1 - FADE, .95, m.asphalt, 560, 620, -2);
  // trottoirs : surélevés le long de la rue, abaissés devant la piste
  const K = tintBatch('grain'), K2 = gaps.length ? tintBatch('grain') : K, kerb = (x, za, zb, h) => { const n = Math.max(1, Math.round((zb - za) / 130)), l = (zb - za) / n; for (let k = 0; k < n; k++) (gaps.some(z => Math.abs(z - za - (k + .5) * l) < 232 + l / 2) ? K2 : K).add(x, h / 2, za + (k + .5) * l, l - 2, h, 22, Math.PI / 2, 0, 0, [0xffffff, 0xeceae4, 0xf7f3ea][k % 3], k * .13); };
  for (const [xa, xb, kx] of [[S.x0 - 14, x0, x0 - 11], [x1, S.x1 + 14, x1 + 11]]) {
    let z = Z0 + FN * .6; for (const L of lanes.concat([null])) { const e = L ? L.z0 - 16 : Z1 - FADE * .6; sheet(xa, xb, z, e, 9, m.slab, 250, 250, -1); kerb(kx, Math.max(z, -4200), Math.min(e, 7200), 10.5); if (L) { sheet(xa, xb, e, L.z1 + 16, 1.1, m.slab, 250, 250, -1); kerb(kx, e, L.z1 + 16, 2.2); for (const [q, zz] of [[1, e], [-1, L.z1 + 16]]) { const w = own(new THREE.Mesh(new THREE.BoxGeometry(xb - xa, 9, 6), m.kerb), false); w.position.set((xa + xb) / 2, 4.6, zz - q * 3); g.add(w); } z = L.z1 + 16; } }
    if (FADE) { const w = own(new THREE.Mesh(new THREE.BoxGeometry(xb - xa, 9, 6), m.kerb), false); w.position.set((xa + xb) / 2, 4.6, Z1 - FADE * .6 - 3); g.add(w); }
  }
  g.add(K.mesh(m.kerb, false)); if (K2 !== K) { const o = K2.mesh(m.kerb, false); worldGroup.add(o); CAVES.top.push(o); }
  // marquages : pointillés, passages piétons en travers de la piste, lignes d'arrêt
  const pos = [], uv = [], idx = [], bar = (xa, xb, za, zb) => { const b = pos.length / 3; for (const [x, z] of [[xa, za], [xb, za], [xb, zb], [xa, zb]]) { pos.push(x, 1.5, z); uv.push(x / 256, z / 256); } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }, busy = (za, zb) => lanes.some(L => zb > L.z0 - 190 && za < L.z1 + 190) || gaps.some(z => zb > z - 232 && za < z + 232);
  for (let z = Math.max(-4200, Z0 + FN + 60); z < Math.min(7200, Z1 - FADE - 200); z += 420) if (!busy(z, z + 190)) bar(xc - 8, xc + 8, z, z + 190);
  for (const L of lanes) { const n = 9, w = (x1 - x0) / n; for (let k = 0; k < n; k++) bar(x0 + (k + .24) * w, x0 + (k + .76) * w, L.zc - L.rd * .8, L.zc + L.rd * .8); bar(xc + 22, x1 - 30, L.z1 + 60, L.z1 + 96); bar(x0 + 30, xc - 22, L.z0 - 96, L.z0 - 60); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); const pm = own(new THREE.Mesh(q, m.paint), false); pm.renderOrder = -1; g.add(pm);
  // plaques d'égout
  const lid = matCache.lid || (matCache.lid = (() => {      // fonte moulée : le relief est tiré du même dessin
    const draw = (bump) => (c, W) => { const h = W / 2, R = seeded(5), k0 = bump ? '#505050' : '#4a4b4f', k1 = bump ? '#d0d0d0' : '#77797e'; if (bump) { c.fillStyle = '#808080'; c.fillRect(0, 0, W, W); } c.fillStyle = bump ? '#909090' : '#5d5f64'; c.beginPath(); c.arc(h, h, h - 1, 0, TAU); c.fill(); c.fillStyle = bump ? '#101010' : '#232428'; c.beginPath(); c.arc(h, h, h * .885, 0, TAU); c.fill(); c.fillStyle = k0; c.beginPath(); c.arc(h, h, h * .86, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.arc(h, h, h * .8, 0, TAU); c.clip(); c.fillStyle = k1; const s = W / 19; for (let y = -1; y < 20; y++) for (let x = -1; x < 20; x++) { c.save(); c.translate((x + (y % 2 ? .5 : 0)) * s, y * s); c.rotate((x + y) % 2 ? .78 : -.78); c.beginPath(); c.ellipse(0, 0, s * .42, s * .15, 0, 0, TAU); c.fill(); c.restore(); } c.restore(); c.strokeStyle = k1; c.lineWidth = W * .016; c.beginPath(); c.arc(h, h, h * .82, 0, TAU); c.stroke();
      c.fillStyle = bump ? '#808080' : '#5d5f64'; c.beginPath(); c.arc(h, h, h * .25, 0, TAU); c.fill(); c.strokeStyle = k1; c.beginPath(); c.arc(h, h, h * .25, 0, TAU); c.stroke(); for (const x of [-.55, .55]) { c.fillStyle = bump ? '#000' : '#17181b'; c.fillRect(h + h * x - W * .03, h - W * .012, W * .06, W * .024); } if (!bump) for (let k = 0; k < 900; k++) { c.fillStyle = R() < .6 ? 'rgba(110,74,44,.14)' : 'rgba(0,0,0,.14)'; const a = R() * TAU, r = Math.sqrt(R()) * h * .97; c.fillRect(h + Math.cos(a) * r, h + Math.sin(a) * r, 2 + R() * 8, 2 + R() * 5); } }, q = document.createElement('canvas'); q.width = q.height = 512; draw(true)(q.getContext('2d'), 512);
    return new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, draw(false)), normalMap: normalOf('lid', q, 512, 2.6), roughness: .5, metalness: .35, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }); })());
  lanes.forEach((L, k) => { const o = own(new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), lid), false); o.position.set(xc + (k ? -260 : 250), 1.6, L.zc + (k ? -40 : 60)); g.add(o); });
  // les voitures arrêtées attendent que la course soit passée ; elles roulent à droite
  const car = (x, z, dir, hex, kind, top) => { const c = makeBigCar(hex, kind, top); c.position.set(x, 1, z); c.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(c); BRI.beams.push({ x, z: z + dir * 430, m: c.userData.beam, t: 0 }); }, A = lanes[0], B = lanes[1], len = 836;
  const R = (x0 + x1) / 2 + (x1 - x0) / 4, L = (x0 + x1) / 2 - (x1 - x0) / 4;
  if (B && B.z0 - A.z1 > len + 170) car(R, A.z1 + 118 + len / 2, -1, 0xc2151c, 0); else if (B) car(R, (A.z1 + B.z0) / 2, -1, 0xc2151c, 0);
  if (S.end || !B) car(R, A.z1 + 128 + len / 2, -1, 0xc2151c, 0);
  car(L, A.z0 - 118 - len / 2, 1, [0x1f9fc4, 0x2f8f6a, 0xd9692b, 0xd2452f, 0x1f9fc4][tr.index] || 0x1f9fc4, 1, 0xf7f3e6); if (B) { car(R, B.z1 + 118 + len / 2, -1, 0x27518f, 0); car(L, A.z0 - 118 - len * 1.62, 1, 0xd9dcdf, 0); }
  // un panneau de fortune sur le trottoir : attention, petites voitures !
  lanes.forEach((L, k) => { for (const s of [-1, 1]) { const o = raceSign(); o.position.set(s < 0 ? S.x0 + 70 : S.x1 - 70, 9, s < 0 ? L.z0 - 64 : L.z1 + 64); o.rotation.y = s < 0 ? -.25 : Math.PI - .25; g.add(o); } });
  fuse(g);
}
/* Réunit en un seul objet toutes les pièces d'un groupe qui ont la même matière : le téléphone reçoit dix fois moins d'ordres de dessin. */
function fuse(G, skip) {
  G.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(G.matrixWorld).invert(), by = new Map(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = new THREE.Vector3(), done = [];
  G.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.fused || skip && skip(o)) return; const A = o.geometry.attributes, k = [o.material.uuid, o.renderOrder, o.castShadow, o.receiveShadow, !!A.color].join(); if (!by.has(k)) by.set(k, []); by.get(k).push(o); });
  for (const L of by.values()) {
    if (L.length < 2) { L[0].userData.fused = true; continue; } const o0 = L[0], P = [], N = [], U = [], C = [], I = [], col = !!o0.geometry.attributes.color;
    for (const o of L) {
      const g = o.geometry, A = g.attributes, b = P.length / 3; M.multiplyMatrices(inv, o.matrixWorld); NM.getNormalMatrix(M); if (!A.normal) g.computeVertexNormals();
      for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(NM).normalize(); N.push(v.x, v.y, v.z); U.push(A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0); if (col) C.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i)); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); else for (let i = 0; i < A.position.count; i++) I.push(b + i); done.push(o);
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (col) q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(I);
    const m = own(new THREE.Mesh(q, o0.material), o0.castShadow, o0.receiveShadow); m.castShadow = o0.castShadow; m.receiveShadow = o0.receiveShadow; m.renderOrder = o0.renderOrder; m.userData.fused = true; G.add(m);
  }
  for (const o of done) { o.parent.remove(o); o.geometry.dispose(); } return G;
}
/* Panneau : un triangle bordé de rouge avec un buggy, vissé sur un poteau. */
function raceSign() {
  const face = matCache.rsignM || (matCache.rsignM = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .1, map: canvasTex(1024, 512, (c, W, H) => {
    const tri = (cx, k, col) => { c.lineJoin = 'round'; c.beginPath(); c.moveTo(cx, 256 - 200 * k); c.lineTo(cx + 216 * k, 256 + 184 * k); c.lineTo(cx - 216 * k, 256 + 184 * k); c.closePath(); c.fillStyle = c.strokeStyle = col; c.lineWidth = 44 * k; c.fill(); c.stroke(); }; c.fillStyle = '#c4161f'; c.fillRect(0, 0, 512, H); c.fillStyle = '#878d95'; c.fillRect(512, 0, 512, H); tri(256, 1, '#d31c25'); tri(256, .66, '#fcfcf6');
    c.save(); c.translate(256, 300); c.scale(1.55, 1.55); c.translate(-131, -172); c.fillStyle = '#15161b'; c.beginPath(); c.moveTo(66, 176); c.lineTo(84, 160); c.lineTo(112, 156); c.lineTo(126, 132); c.lineTo(150, 132); c.lineTo(162, 156); c.lineTo(192, 162); c.lineTo(196, 178); c.closePath(); c.fill(); c.fillRect(168, 122, 26, 7); c.fillRect(178, 124, 5, 34); for (const x of [92, 168]) { c.fillStyle = '#15161b'; c.beginPath(); c.arc(x, 180, 18, 0, TAU); c.fill(); c.fillStyle = '#fcfcf6'; c.beginPath(); c.arc(x, 180, 7, 0, TAU); c.fill(); } c.strokeStyle = '#15161b'; c.lineWidth = 4; c.beginPath(); c.moveTo(118, 134); c.lineTo(110, 104); c.stroke(); c.restore();
    const R = seeded(71); for (let k = 0; k < 260; k++) { c.fillStyle = R() < .5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.09)'; c.fillRect(512 + R() * 512, R() * H, 30 + R() * 120, 1); } for (let k = 0; k < 60; k++) { c.fillStyle = 'rgba(90,60,34,.10)'; c.fillRect(R() * 512, R() * H, 2 + R() * 30, 1 + R() * 3); } for (const [x, y] of [[256, 118], [256, 422]]) { c.fillStyle = '#a9afb7'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.fillStyle = '#e8ebef'; c.beginPath(); c.arc(x - 2, y - 2, 5, 0, TAU); c.fill(); } }) }));
  return cook('raceSign', G => {
    const s = new THREE.Shape(), r = 9, V = [[0, 86], [92, -73], [-92, -73]]; V.forEach((v, i) => { const p = V[(i + 2) % 3], n = V[(i + 1) % 3], d = q => { const l = Math.hypot(q[0] - v[0], q[1] - v[1]); return [v[0] + (q[0] - v[0]) / l * r * 1.7, v[1] + (q[1] - v[1]) / l * r * 1.7]; }, a = d(p), b = d(n); if (i) s.lineTo(...a); else s.moveTo(...a); s.quadraticCurveTo(v[0], v[1], ...b); }); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const f = N.getZ(i); if (f > .5) U.setXY(i, .25 + P.getX(i) / 212 * .5, .5 + P.getY(i) / 200 * .98); else U.setXY(i, .6 + P.getX(i) / 1200, .5 + P.getY(i) / 400); }
    put(G, g, face, 7, 330, 0).rotation.y = Math.PI / 2; put(G, new THREE.CylinderGeometry(5, 5, 418, 14), alu(), 0, 209, 0); put(G, new THREE.SphereGeometry(5.4, 12, 6), alu(), 0, 418, 0); for (const y of [288, 372]) { put(G, rbox(9, 7, 46, 1.5), alu(), 4, y, 0); } put(G, lathe([[13, 0], [13, 3], [6.5, 6], [6, 14]], 16), alu()); return G;
  });
}
/* Les voitures garées : deux modèles détaillés (js/carmodels.js), repeints à la volée. Le canal rouge de leur carte de matière marque la peinture ; top = couleur du toit et du haut (combi bicolore). */
const PARKED = { M: {}, wait: [], on: false };
function loadParked() {
  if (PARKED.on || typeof CAR_GLB === 'undefined' || !THREE.GLTFLoader) return; PARKED.on = true;
  for (const n in CAR_GLB) { const free = hold(), bin = atob(CAR_GLB[n]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    new THREE.GLTFLoader().parse(buf.buffer, '', g => { free(); let o = null; g.scene.updateMatrixWorld(true); g.scene.traverse(q => { if (q.isMesh) o = q; }); const geo = plainGeo(o), m = o.material; geo.scale(-870, 870, -870); geo.computeBoundingBox(); geo.translate(0, -geo.boundingBox.min.y, 0); for (const t of [m.map, m.normalMap, m.roughnessMap]) { t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.needsUpdate = true; } PARKED.M[n] = { geo, map: m.map, nor: m.normalMap, mr: m.roughnessMap }; for (const w of PARKED.wait.splice(0)) dressCar(...w); }, free); }
}
/* Géométrie compressée remise en nombres ordinaires, avec ses propres normales (les arêtes restent nettes). */
function plainGeo(mesh) {
  const A = mesh.geometry.attributes, o = new THREE.BufferGeometry(), NM = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), un = a => !a.normalized ? 1 : 1 / ({ Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[(a.array || a.data.array).constructor.name] || 1);
  for (const [n, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = A[n], k = un(a), d = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) { _p.set(a.getX(i) * k, a.getY(i) * k, w > 2 ? a.getZ(i) * k : 0); if (n === 'position') _p.applyMatrix4(mesh.matrixWorld); else if (n === 'normal') _p.applyMatrix3(NM).normalize(); d[i * w] = _p.x; d[i * w + 1] = _p.y; if (w > 2) d[i * w + 2] = _p.z; } o.setAttribute(n, new THREE.BufferAttribute(d, w)); }
  o.setIndex(mesh.geometry.index); return o;
}
function carPaint(M, hex, top, dim) {      // dim : garée au sous-sol, à la lueur des néons
  const k = 'cp' + M.map.uuid + hex + '_' + (top || 0) + (dim ? 'd' : ''); if (matCache[k]) return matCache[k]; const m = matCache[k] = new THREE.MeshStandardMaterial({ map: M.map, normalMap: M.nor, roughnessMap: M.mr, metalnessMap: M.mr, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: dim ? .16 : 1.15, color: dim ? 0x9fb4b8 : 0xffffff }), u = { uA: { value: new THREE.Color(hex) }, uB: { value: new THREE.Color(top || hex) }, uCut: { value: top ? 222 : 9999 } };
  if (dim) m.defines.MB_DRY = ''; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying float vCy;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCy = position.y;'); sh.fragmentShader = 'uniform vec3 uA, uB; uniform float uCut; varying float vCy;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float coat = texture2D(roughnessMap, vUv).r; diffuseColor.rgb = mix(diffuseColor.rgb, mix(uA, uB, smoothstep(uCut - 1.5, uCut + 1.5, vCy)) * min(1.0, dot(diffuseColor.rgb, vec3(0.35))), coat);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.17, coat); metalnessFactor = mix(metalnessFactor, 0.22, coat);'); }; return m;
}
/* Repères de chaque modèle, relevés sur la carrosserie. Phares et clignotants : [avancée, hauteur, écart, puis direction vers l'extérieur] ; plaques : [avancée, hauteur, largeur, épaisseur visible] ; écusson : [avancée, hauteur, taille]. */
const FACE = new THREE.Vector3(0, 0, 1), CARSPOT = {
  hatch: { lamp: [367, 137, 130, 1, .45, .85], turn: [350, 134, 149, 1, .35, 1.3], front: [419, 94, 94, 24], back: [-409, 149, 102, 24], logo: [-406, 186, 30] },
  van: { lamp: [393, 157, 100, 1, 0, .12], turn: [391, 113, 113, 1, 0, .25], front: [424, 80, 88, 21], back: [-409, 113, 102, 24], logo: [409, 180, 48] },
};
function dressCar(G, hex, top, kind) {
  const n = kind ? 'van' : 'hatch', M = PARKED.M[n]; if (!M) { PARKED.wait.push([G, hex, top, kind]); return; } const o = new THREE.Mesh(M.geo, carPaint(M, hex, top, G.userData.dim)); o.castShadow = o.receiveShadow = o.userData.fused = true; G.add(o);      // géométrie partagée : ni fusionnée ni jetée avec le décor
}
function bigShadow() { const sh = own(new THREE.Mesh(new THREE.PlaneGeometry(900, 430).rotateX(-Math.PI / 2), matCache.bigsh || (matCache.bigsh = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .62, alphaMap: softDisc(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }))), false, false); sh.position.y = 1.4; return sh; }
function makeBigCar(hex, kind, top) {
  loadParked(); const G = new THREE.Group(), S = CARSPOT[kind ? 'van' : 'hatch'];
  const glow = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: glowTex(), fog: false }), beam = glow(0), amber = glow(0), plate = matCache.plate || (matCache.plate = new THREE.MeshStandardMaterial({ roughness: .35, map: canvasTex(512, 116, (c, W, H) => { c.fillStyle = '#f4f4ef'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d3f94'; c.fillRect(0, 0, 44, H); c.fillRect(W - 44, 0, 44, H); c.strokeStyle = '#2a2c31'; c.lineWidth = 5; c.strokeRect(3, 3, W - 6, H - 6); c.fillStyle = '#17181c'; c.font = '800 82px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BOLIDE', W / 2, H / 2 + 5); }) }));
  const logo = matCache.logo || (matCache.logo = new THREE.MeshStandardMaterial({ roughness: .22, metalness: .75, transparent: true, map: canvasTex(128, 128, (c, W) => { c.fillStyle = '#c9ced6'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.fillStyle = '#16213d'; c.beginPath(); c.arc(64, 64, 50, 0, TAU); c.fill(); c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(76, 18); c.lineTo(34, 72); c.lineTo(60, 72); c.lineTo(50, 110); c.lineTo(94, 54); c.lineTo(68, 54); c.closePath(); c.fill(); }) }));
  const add = (geo, mat) => { const o = own(new THREE.Mesh(geo, mat), false, false); G.add(o); return o; };
  for (const s of [-1, 1]) for (const [q, mat, sizes] of [[S.lamp, beam, [54, 128]], [S.turn, amber, [30, 64]]]) for (const z of sizes) { const h = add(new THREE.PlaneGeometry(z, z), mat); _p.set(q[3], q[4], q[5] * s).normalize(); h.position.set(q[0], q[1], q[2] * s).addScaledVector(_p, 6); h.quaternion.setFromUnitVectors(FACE, _p); h.renderOrder = 7; }
  for (const [p, r] of [[S.front, 1], [S.back, -1]]) { const q = add(new THREE.PlaneGeometry(p[2], p[3]), plate); q.position.set(p[0], p[1], 0); q.rotation.y = r * Math.PI / 2; } { const q = add(new THREE.PlaneGeometry(S.logo[2], S.logo[2]), logo); q.position.set(S.logo[0], S.logo[1], 0); q.rotation.y = Math.sign(S.logo[0]) * Math.PI / 2; }
  G.add(bigShadow());
  BRI.blink.push(amber); G.userData.beam = beam; fuse(G); dressCar(G, hex, top, kind); return G;
}
/* Les voitures arrêtées clignotent, font des appels de phares et klaxonnent gentiment quand la course passe devant elles. */
function stepStreet(dt, time) {
  if (!BRI.beams.length) return; const on = (time * 1.4) % 1 < .5; for (const m of BRI.blink) m.color.set(on ? 0xff8a10 : 0); BRI.honk -= dt;
  for (const b of BRI.beams) { let near = false; for (const c of cars) if (c.dead <= 0 && Math.abs(c.x - b.x) < 520 && Math.abs(c.z - b.z) < 520 && Math.hypot(c.vx, c.vz) > 200) { near = true; if (c.pl && !c.net && BRI.honk <= 0 && gstate === 'race') { BRI.honk = 14 + Math.random() * 12; sfx.horn(b.x < c.x); } } if (near) b.t = .9; b.t -= dt; b.m.color.set(b.t > 0 && (b.t * 5) % 1 < .55 ? 0xd9d0b0 : 0); }
}

/* ---------- gravillons ----------
   De vrais petits cailloux arrachés par les roues : ils volent vers l'extérieur du virage, rebondissent, roulent et disparaissent. */
const MAXPEB = 280;
function pebInit() {
  if (BRI.peb) return; const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .25 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3) * Math.cos(p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * .8, p.getZ(i) * k); } g.computeVertexNormals();
  const M = BRI.peb = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), MAXPEB); M.frustumCulled = false; M.setColorAt(0, _c.set(0xffffff)); _m.makeScale(0, 0, 0); for (let i = 0; i < MAXPEB; i++) M.setMatrixAt(i, _m); M.count = 0; scene.add(M);
}
function pebble(x, y, z, vx, vy, vz, r, hex) { if (BRI.P.length >= MAXPEB) BRI.P.shift(); BRI.P.push({ x, y, z, vx, vy, vz, r, hex, g: y - 4, t: 1.3 + Math.random() * 1.5, a: Math.random() * 6, b: Math.random() * 6, w: 14 + Math.random() * 22 }); }
/* k : force du virage ou de la glissade, de 0 à 1 ; side : côté extérieur du virage (+1 à droite de la voiture). */
function throwGravel(c, soil, k, side, dt) {
  if (!inSight(c.x, c.z)) return; pebInit(); const fx = Math.cos(c.a), fz = Math.sin(c.a), sp = Math.hypot(c.vx, c.vz); c.pebT = (c.pebT || 0) + dt * k * (c.human ? 150 : 70) * soil.peb;
  while (c.pebT > 1) {
    c.pebT--; const s = Math.random() < .72 ? side : -side, q = Math.random(), x = c.x - fx * 34 - fz * 31 * s, z = c.z - fz * 34 + fx * 31 * s, out = side * (90 + 330 * q * k) + rnd(70), back = 60 + Math.random() * 190;
    pebble(x + rnd(8), c.gy + 5, z + rnd(8), c.vx * .5 - fx * back - fz * out, 90 + Math.random() * (150 + 190 * k), c.vz * .5 - fz * back + fx * out, 1.7 + Math.random() * Math.random() * 4.6, PEBCOL[soil.pc][Math.floor(Math.random() * 4)]);
  }
}
const PEBCOL = { stone: [0xb9b0a0, 0x9a9284, 0xd2c9b8, 0x857d70], dirt: [0x9d7650, 0x7d5a3a, 0xb39470, 0x6b4d33], sand: [0xe2c48c, 0xcfae74, 0xf0dcae, 0xb99a68], chip: [0xc08244, 0x9a6230, 0xd9a262, 0x84532a] };
function stepPebbles(dt) {
  const M = BRI.peb; if (!M) return; const P = BRI.P; let n = 0;
  for (let k = P.length - 1; k >= 0; k--) {
    const p = P[k]; p.t -= dt; if (p.t <= 0) { P.splice(k, 1); continue; } p.vy -= 1150 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.b += p.w * .7 * dt;
    if (p.y < p.g + p.r * .6) { p.y = p.g + p.r * .6; p.vy = p.vy < -70 ? -p.vy * .38 : 0; const f = p.vy ? .62 : Math.exp(-5 * dt); p.vx *= f; p.vz *= f; p.w *= p.vy ? .7 : Math.exp(-5 * dt); }
  }
  for (const p of P) { const r = p.r * Math.min(1, p.t * 4); M.setMatrixAt(n, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.a, p.b, 0)), _s.set(r, r, r))); M.setColorAt(n++, _c.set(p.hex)); }
  M.count = n; if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
}
