'use strict';
/* Décor de l'aire de jeux : chemin de terre fondu dans l'herbe, spirale et pont en planches, toboggan, bac à sable, tourniquet, balançoire, planche à bascule,
   flaques qui reflètent le ciel, passants et pigeons animés, main d'enfant. La logique (qui bouge où) est dans life.js. */
const PK = { mats: null, disc: null, swing: null, saws: [], people: [], cuts: [], stand: null, flyer: null, hands: [], uT: { value: 0 }, models: null, group: null, ready: false };

/* ---------- matières ---------- */
function parkTex(img, w, h, draw, mirror) { const t = canvasTex(w, h, (c, W, H) => { if (img) c.drawImage(img, 0, 0, W, H); else draw(c, W, H); }); t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; return t; }
function speckle(base, a, b) { return (c, W, H) => { c.fillStyle = base; c.fillRect(0, 0, W, H); const R = seeded(12); for (let k = 0; k < 1500; k++) { c.fillStyle = R() < .5 ? a : b; c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 4); } }; }
const FALL = { road: speckle('#a57a4e', 'rgba(60,34,14,.25)', 'rgba(255,230,190,.2)'), sand: speckle('#e6cb95', 'rgba(150,110,50,.2)', 'rgba(255,255,255,.25)'),
  wood: (c, W, H) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#a9713f', '#9c6636', '#b27a47', '#a36c3b'][k % 4]; c.fillRect(0, k * H / 8, W, H / 8); c.fillStyle = '#3d2412'; c.fillRect(0, k * H / 8, W, 3); } } };
function parkMats() {
  if (PK.mats) return PK.mats; const off = u => ({ polygonOffset: true, polygonOffsetFactor: -u, polygonOffsetUnits: -u });
  return PK.mats = {
    road: rutMat(new THREE.MeshPhongMaterial(Object.assign({ vertexColors: true, transparent: true, depthWrite: false, specular: 0x101010, shininess: 9 }, off(2))), 'dirt', TRACKS[4].L), sand: rutMat(new THREE.MeshPhongMaterial(Object.assign({ vertexColors: true, transparent: true, depthWrite: false, specular: 0x101010, shininess: 9 }, off(1))), 'sand', TRACKS[4].L),
    deck: new THREE.MeshPhongMaterial({ specular: 0x1c1712, shininess: 16 }), beam: new THREE.MeshPhongMaterial({ color: 0xe3c29c, specular: 0x1c1712, shininess: 16 }), dark: new THREE.MeshLambertMaterial({ color: 0xc9b39a, emissive: 0x20160e, side: THREE.DoubleSide }),
    slide: new THREE.MeshStandardMaterial({ map: slideTex(), roughness: .2, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .8, emissive: 0x3a2600 }),
    under: new THREE.MeshStandardMaterial({ color: 0xf3ae14, roughness: .7, envMapIntensity: .2, emissive: 0x7a4c02, map: underTex() }), roof: new THREE.MeshStandardMaterial({ roughness: .3, envMapIntensity: .9, map: roofTex(), side: THREE.DoubleSide }),
    water: new THREE.MeshStandardMaterial(Object.assign({ color: 0x2f3a3c, roughness: .04, metalness: .25, envMapIntensity: .95, transparent: true, opacity: .8, depthWrite: false }, off(4))),
    glossRed: new THREE.MeshStandardMaterial({ color: 0xd4232a, roughness: .26, envMapIntensity: 1 }), glossBlue: new THREE.MeshStandardMaterial({ color: 0x2563d4, roughness: .28, envMapIntensity: 1 }), glossYellow: new THREE.MeshStandardMaterial({ color: 0xf8b718, roughness: .26, envMapIntensity: 1 }), glossGreen: new THREE.MeshStandardMaterial({ color: 0x2ba353, roughness: .3, envMapIntensity: 1 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: .35, metalness: .7, envMapIntensity: .9 }), rubber: new THREE.MeshLambertMaterial({ color: 0x24262b }),
  };
}
/* Plastique jaune du toboggan : plus sombre dans l'arrondi des bords, un joint par tronçon, de fines rayures d'usure. */
function slideTex() {
  const t = canvasTex(512, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, W, 0); for (const [p, k] of [[0, '#ffcb2e'], [.08, '#ffc021'], [.15, '#e09a0e'], [.21, '#eda915'], [.32, '#fbb91d'], [.5, '#ffc528'], [.68, '#fbb91d'], [.79, '#eda915'], [.85, '#e09a0e'], [.92, '#ffc021'], [1, '#ffcb2e']]) g.addColorStop(p, k); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const R = seeded(21); for (let k = 0; k < 170; k++) { const x = W * (.2 + R() * .6); c.fillStyle = R() < .5 ? 'rgba(255,235,170,.16)' : 'rgba(70,40,0,.13)'; c.fillRect(x, R() * H, 1 + R() * 2, 40 + R() * 200); }
    c.fillStyle = 'rgba(60,34,0,.55)'; c.fillRect(0, 0, W, 5); c.fillStyle = 'rgba(255,226,140,.45)'; c.fillRect(0, 5, W, 4); for (const x of [.04, .96]) { c.fillStyle = 'rgba(40,40,46,.8)'; c.beginPath(); c.arc(W * x, 26, 6, 0, TAU); c.fill(); }
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/* Dessous du toboggan : des nervures moulées. */
function underTex() { const t = canvasTex(128, 256, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); for (const x of [18, 64, 110]) { c.fillStyle = 'rgba(90,50,0,.35)'; c.fillRect(x - 6, 0, 4, H); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x - 2, 0, 6, H); c.fillStyle = 'rgba(90,50,0,.28)'; c.fillRect(x + 4, 0, 4, H); } for (let y = 0; y < H; y += 64) { c.fillStyle = 'rgba(90,50,0,.3)'; c.fillRect(0, y, W, 5); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/* Toit : des bardeaux de plastique vert qui se chevauchent. */
function roofTex() { const t = canvasTex(256, 256, (c, W, H) => { const R = seeded(38); for (let y = 0; y < 5; y++) for (let x = -1; x < 6; x++) { const X = x * 51.2 + (y % 2 ? 25.6 : 0), Y = y * 51.2, g = c.createLinearGradient(0, Y, 0, Y + 51); g.addColorStop(0, '#176b36'); g.addColorStop(.25, `hsl(${142 + R() * 8},62%,${32 + R() * 6}%)`); g.addColorStop(1, '#3cc26a'); c.fillStyle = g; c.fillRect(X, Y, 49, 50); c.fillStyle = 'rgba(0,30,10,.55)'; c.fillRect(X + 49, Y, 2.5, 51); c.fillRect(X, Y + 48.5, 51, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/* Applique les images à mesure qu'elles arrivent ; en attendant, des couleurs proches. */
function parkTextures(tr) {
  const m = parkMats(), i = tr.index, set = (k, kind, w, h, mirror) => { const id = kind + (IMG[kind][i] ? 1 : 0); if (m[k].userData.id === id) return; m[k].userData.id = id; if (m[k].map) m[k].map.dispose(); m[k].map = parkTex(IMG[kind][i], w, h, FALL[kind], mirror); m[k].needsUpdate = true; if (m[k].normalScale) relief(m[k], 'p' + kind + i, IMG[kind][i], kind === 'sand' ? 3 : 2.8, .9); };
  for (const c of PK.cuts) if (IMG.road[i] && !c.userData.img) paintCut(c, tr);
  set('road', 'road', 1024, 1024, true); set('sand', 'sand', 512, 512); set('deck', 'wood', 512, 512); set('beam', 'wood', 512, 512); set('dark', 'wood', 256, 256);
}
function parkCutMat(tr) {
  const m = new THREE.MeshPhongMaterial({ specular: 0x0c0c0c, shininess: 8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.userData.ownMap = true; paintCut(m, tr); PK.cuts.push(m); return m;
}
function paintCut(m, tr) {
  if (m.map) m.map.dispose(); m.userData.img = !!IMG.road[tr.index]; m.needsUpdate = true; relief(m, 'proad' + tr.index, IMG.road[tr.index], 2.8, .9); m.map = canvasTex(512, 512, (c, W, H) => { c.scale(2, 2); W = H = 256; const im = IMG.road[tr.index]; if (im) c.drawImage(im, 0, 0, W, H); else FALL.road(c, W, H); c.fillStyle = 'rgba(52,30,12,.42)'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,205,70,.95)'; for (const y of [20, 148]) { c.beginPath(); c.moveTo(W * .3, y + 74); c.lineTo(W / 2, y); c.lineTo(W * .7, y + 74); c.lineTo(W * .6, y + 74); c.lineTo(W / 2, y + 32); c.lineTo(W * .4, y + 74); c.closePath(); c.fill(); } }); m.map.wrapT = THREE.RepeatWrapping;
}

/* ---------- rubans en relief ----------
   cols(i) donne la coupe du ruban au point i : une liste de [décalage, hauteur ajoutée, u, transparence]. */
function ribbon(tr, i0, n, cols, vLen, absY) {
  const pos = [], uv = [], col = [], idx = [], rut = [], N = tr.N, step = tr.L / N; let K = 0;
  for (let k = 0; k <= n; k++) {
    const i = (i0 + k) % N, C = cols(i, k / n), y0 = tr.sy[i]; K = C.length;
    for (const [w, h, u, al] of C) { const wb = clampBank(w, tr.half[i]); pos.push(tr.sx[i] - tr.tz[i] * w, absY ? h : y0 + tr.bk[i] * wb + h, tr.sz[i] + tr.tx[i] * w); uv.push(u, k * step / vLen); rut.push(...rutAttr(tr, i, w, i0 + k)); const c = 1; col.push(c, c, c, al === undefined ? 1 : al); }
    if (k < n) for (let q = 0; q < K - 1; q++) { const a = k * K + q; idx.push(a, a + 1, a + K + 1, a, a + K + 1, a + K); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aRut', new THREE.Float32BufferAttribute(rut, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function clampBank(w, h) { return Math.max(-h, Math.min(h, w)); }
function runsOf(tr, test) { const N = tr.N, out = []; let i = 0; while (i < N && test(i)) i++; if (i === N) return [[0, N]]; for (let k = 0, s = -1; k <= N; k++) { const j = (i + k) % N, t = k < N && test(j); if (t && s < 0) s = k; else if (!t && s >= 0) { out.push([(i + s) % N, k - s]); s = -1; } } return out; }
function own(m, cast, recv) { m.userData.own = true; m.castShadow = !!cast; m.receiveShadow = recv !== false; return m; }
/* Poutres et poteaux : une seule géométrie texturée, faite de boîtes orientées. */
function boxBatch() {
  const pos = [], uv = [], nor = [], idx = [], V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  return {
    add(cx, cy, cz, l, h, w, a, p, r) {
      Q.setFromEuler(E.set(r || 0, -a, p || 0, 'YZX'));
      for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
        const b = pos.length / 3, s = [l / 2, h / 2, w / 2], lu = 2 * (u[0] * s[0] + u[1] * s[1] + u[2] * s[2]), lv = 2 * (v[0] * s[0] + v[1] * s[1] + v[2] * s[2]), long = lu > lv;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          V.set(n[0] * s[0] + (u[0] * i + v[0] * j) * s[0], n[1] * s[1] + (u[1] * i + v[1] * j) * s[1], n[2] * s[2] + (u[2] * i + v[2] * j) * s[2]).applyQuaternion(Q); pos.push(V.x + cx, V.y + cy, V.z + cz);
          V.set(n[0], n[1], n[2]).applyQuaternion(Q); nor.push(V.x, V.y, V.z); const U = (i + 1) / 2 * lu / 260, W = (j + 1) / 2 * lv / 260; uv.push((long ? W : U) + .26, long ? U : W);   // le fil du bois (vertical sur la photo) suit la longueur
        }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return own(new THREE.Mesh(g, mat), true); },
  };
}
function tube(pts, r, mat, seg) { return own(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', .1), seg || pts.length * 5, r, 9, false), mat), true); }
function pole(x0, y0, z0, x1, y1, z1, r, mat) { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), m = own(new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), mat), true); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(_up, b.sub(a).normalize()); return m; }
/* Regroupe les pièces fixes d'une même couleur en un seul objet : bien moins d'ordres de dessin pour le téléphone. */
function fuse(parent) {
  const m = parkMats();
  for (const mat of [m.glossRed, m.glossBlue, m.glossYellow, m.glossGreen, m.steel]) {
    const L = parent.children.filter(o => o.isMesh && !o.isInstancedMesh && o.material === mat); if (L.length < 2) continue; const pos = [], nor = [], idx = [], nm = new THREE.Matrix3(); let cast = false;
    for (const o of L) {
      o.updateMatrix(); nm.getNormalMatrix(o.matrix); const g = o.geometry, A = g.attributes.position, B = g.attributes.normal, b0 = pos.length / 3; cast = cast || o.castShadow;
      for (let i = 0; i < A.count; i++) { _p.fromBufferAttribute(A, i).applyMatrix4(o.matrix); pos.push(_p.x, _p.y, _p.z); _p.fromBufferAttribute(B, i).applyMatrix3(nm).normalize(); nor.push(_p.x, _p.y, _p.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b0 + g.index.getX(i)); else for (let i = 0; i < A.count; i++) idx.push(b0 + i);
      parent.remove(o); if (o.userData.own) g.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); parent.add(own(new THREE.Mesh(g, mat), cast));
  }
}
/* Un poteau planté là, du sol jusqu'à la hauteur top, laisse-t-il passer les voitures à tous les étages de la piste et dans les raccourcis ? */
function freeGround(tr, x, z, r, top) {
  for (let i = 0; i < tr.N; i++) if (tr.sy[i] < top - 25) { const d = tr.half[i] + r; if (Math.abs(tr.sx[i] - x) < d && Math.abs(tr.sz[i] - z) < d && Math.hypot(tr.sx[i] - x, tr.sz[i] - z) < d) return false; }
  for (const c of tr.cuts) for (let j = 0; j < c.M; j++) if (Math.hypot(c.sx[j] - x, c.sz[j] - z) < c.half + r) return false;
  return true;
}

/* ---------- construction ---------- */
function buildPark(tr) {
  const m = parkMats(), S = SURF, g = worldGroup, N = tr.N, SB = tr.LY.sandbox; PK.cuts = []; parkTextures(tr);
  // chemin de terre : le bord s'efface dans l'herbe ; là où il s'élève, un talus descend jusqu'au sol
  for (const [i0, n] of runsOf(tr, i => tr.surf[i] === S.dirt && !onStreet(tr, tr.sx[i]))) {
    const mesh = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.rd[i], y = tr.sy[i], o = 40 + y * 1.1, wob = 7 * Math.sin(i * .9) + 6 * Math.sin(i * .37), U = q => .5 + q / 300 * .5; return [[-w - o - wob, .5 - y, U(-w - o), 0], [-w - 12, .5 - y * .1, U(-w - 12), .95], [-w + 6, .6, U(-w + 6), 1], [w - 6, .6, U(w - 6), 1], [w + 12, .5 - y * .1, U(w + 12), .95], [w + o + wob, .5 - y, U(w + o), 0]]; }, 420), m.road), false); mesh.renderOrder = -3; g.add(mesh);
  }
  // bac à sable : une étendue de sable, la piste et ses dunes par-dessus, un rebord bleu
  const sx = (SB.x0 + SB.x1) / 2, sz = (SB.z0 + SB.z1) / 2, sl = SB.x1 - SB.x0, sw = SB.z1 - SB.z0, flat = new THREE.PlaneGeometry(sl, sw).rotateX(-Math.PI / 2), uv = flat.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sl / 330, uv.getY(i) * sw / 330); flat.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(1), 4)); flat.setAttribute('aRut', new THREE.Float32BufferAttribute(new Float32Array(16).map((v, k) => k % 4 ? 0 : 1e4), 4));      // hors de la carte des sillons
  const base = own(new THREE.Mesh(flat, m.sand), false); base.position.set(sx, .35, sz); base.renderOrder = -4; g.add(base);
  for (const [i0, n] of runsOf(tr, i => tr.surf[i] === S.sand)) {
    const mesh = own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.half[i], y = tr.sy[i], o = 26 + y * 1.6, U = q => q / 330; return [[-w - o, .5 - y, U(-w - o), .0], [-w, .6 - y * .15, U(-w), 1], [-w * .4, .7, U(-w * .4), 1], [w * .4, .7, U(w * .4), 1], [w, .6 - y * .15, U(w), 1], [w + o, .5 - y, U(w + o), 0]]; }, 330), m.sand), false); mesh.renderOrder = -2; g.add(mesh);
  }
  const rim = [], H = 24, gap = (x, z) => tr.cuts.some(c => { for (let j = 0; j < c.M; j++) if (Math.hypot(c.sx[j] - x, c.sz[j] - z) < c.half + 14) return true; return false; });
  const exit = (x, z) => z > SB.z1 - 2 && tr.sx.some((X, i) => tr.surf[i] !== S.wood && Math.hypot(X - x, tr.sz[i] - z) < tr.half[i] + 26), out = (x, z) => gap(x, z) || exit(x, z);
  const side = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 30); let s = -1; for (let k = 0; k <= n + 1; k++) { const f = k / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, ok = k <= n && !out(x, z); if (ok && s < 0) s = k; else if (!ok && s >= 0) { const a = s / n, b = (k - 1) / n; rim.push([x0 + (x1 - x0) * (a + b) / 2, z0 + (z1 - z0) * (a + b) / 2, L * (b - a) + 26, Math.atan2(z1 - z0, x1 - x0)]); s = -1; } } };
  side(SB.x0, SB.z0, SB.x1, SB.z0); side(SB.x1, SB.z0, SB.x1, SB.z1); side(SB.x1, SB.z1, SB.x0, SB.z1); side(SB.x0, SB.z1, SB.x0, SB.z0);
  for (const [x, z, l, a] of rim) { const b = own(new THREE.Mesh(new THREE.CylinderGeometry(15, 19, l, 10, 1).rotateZ(Math.PI / 2), m.glossBlue), true); b.scale.y = 1.35; b.position.set(x, H * .28, z); b.rotation.y = -a; g.add(b); }
  buildWood(tr); buildSlide(tr); buildDisc(tr); buildSwing(tr); buildSaws(tr); buildStones(tr);
}
/* Les passants et les oiseaux : sur tous les circuits. */
function buildFolk(tr) { PK.people = []; PK.stand = PK.flyer = null; PK.group = new THREE.Group(); worldGroup.add(PK.group); if (tr.arena) return; addFolk(tr); if (PK.models) addModels(tr); else loadParkModels(); }
/* Spirale, plateforme et pont : tablier en planches, garde-corps, poteaux. */
function buildWood(tr) {
  const m = parkMats(), g = worldGroup, N = tr.N, step = tr.L / N, B = boxBatch(), P = [], joint = (x, z, y) => tr.decks.some(c => { for (let j = c.j0; j < Math.min(c.M, c.j1 + 9); j++) if (Math.hypot(c.sx[j] - x, c.sz[j] - z) < c.half + 12 && Math.abs(c.sy[Math.min(j, c.j1)] - y) < 48) return true; return false; });      // là où une planche rejoint le pont, pas de garde-corps
  for (const [i0, n] of runsOf(tr, i => tr.surf[i] === SURF.wood)) {
    const T = 15, e = 10; g.add(own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.half[i] + e; return [[-w, .5, 0], [w, .5, 1]]; }, 300), m.deck), true));
    for (const s of [-1, 1]) g.add(own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = (tr.half[i] + e) * s, d = -Math.min(T, tr.sy[i] + .3); return s < 0 ? [[w, d, 0], [w, .5, .06]] : [[w, .5, .06], [w, d, 0]]; }, 300), m.beam), true));
    g.add(own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.half[i] + e, d = -Math.min(T, tr.sy[i] + .3); return [[w, d, 0], [-w, d, 1]]; }, 300), m.dark), false));
    for (let k = 0; k < n; k++) {
      const i = (i0 + k) % N, j = (i + 3) % N, open = tr.open[i];
      for (const s of [-1, 1]) {
        const w = (tr.half[i] + 9) * s; if (tr.sy[i] > 20 && joint(tr.sx[i] - tr.tz[i] * w, tr.sz[i] + tr.tx[i] * w, tr.sy[i])) continue; const w2 = (tr.half[j] + 9) * s, y = tr.sy[i] + tr.bk[i] * tr.half[i] * s, y2 = tr.sy[j] + tr.bk[j] * tr.half[j] * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w, x2 = tr.sx[j] - tr.tz[j] * w2, z2 = tr.sz[j] + tr.tx[j] * w2, L = Math.hypot(x2 - x, z2 - z), a = Math.atan2(z2 - z, x2 - x), p = Math.atan2(y2 - y, L);
        if (k % 3 === 0 && k + 3 < n) {
          if (open) { P.push([(x + x2) / 2, (y + y2) / 2 + 1.4, (z + z2) / 2, L + 1, a, p, (k / 3) % 2]); }       // sans garde-corps : une bande rouge et blanche prévient
          else { B.add((x + x2) / 2, (y + y2) / 2 + 9, (z + z2) / 2, L + 2, 17, 7, a, p); B.add((x + x2) / 2, (y + y2) / 2 + 58, (z + z2) / 2, L + 3, 9, 11, a, p); }
        }
        if (k % 9 === 0 && !open && k > 0) B.add(x, y + 32, z, 11, 64, 11, a);
        if (k % 24 === 12 && y > 44) { const px = tr.sx[i] - tr.tz[i] * (tr.half[i] + 2) * s, pz = tr.sz[i] + tr.tx[i] * (tr.half[i] + 2) * s; if (freeGround(tr, px, pz, 24, y)) B.add(px, (y - 8) / 2, pz, 20, y - 8, 20, a); }
      }
      if (k % 24 === 12 && tr.sy[i] > 44) B.add(tr.sx[i], tr.sy[i] - T - 7, tr.sz[i], 15, 15, 2 * tr.half[i] + 14, Math.atan2(tr.tz[i], tr.tx[i]), 0, Math.atan(-tr.bk[i]));
    }
  }
  g.add(B.mesh(m.beam)); const W = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), Math.max(1, P.length)); W.frustumCulled = false; W.receiveShadow = true; W.userData.own = true;
  P.forEach((q, k) => { W.setMatrixAt(k, _m.compose(_p.set(q[0], q[1], q[2]), _q.setFromEuler(_e.set(0, -q[4], q[5], 'YZX')), _s.set(q[3], 4, 13))); W.setColorAt(k, _c.set(q[6] ? 0xe5383b : 0xf6f4ee)); }); g.add(W);
}
/* Le toboggan : une gouttière en plastique brillant, bords relevés et arrondis ; en haut, un portique coloré. */
function buildSlide(tr) {
  const m = parkMats(), g = worldGroup, N = tr.N; const [i0, n] = runsOf(tr, i => tr.surf[i] === SURF.slide)[0];
  const cut = i => { const w = tr.half[i] + 3, C = [[-w - 30, 44], [-w - 31, 53], [-w - 25, 58], [-w - 18, 54], [-w - 14, 42], [-w - 8, 20], [-w - 1, 5], [-w + 8, .8]]; return C.concat([[0, .8]], C.slice().reverse().map(q => [-q[0], q[1]])).map(q => [q[0], q[1], .5 + q[0] / (2 * w + 62)]); };
  g.add(own(new THREE.Mesh(ribbon(tr, i0, n, cut, 300), m.slide), true));
  g.add(own(new THREE.Mesh(ribbon(tr, i0, n, i => { const w = tr.half[i] + 12; return [[w + 14, 12, 0], [w, -9, .1], [0, -9, .5], [-w, -9, .9], [-w - 14, 12, 1]]; }, 300), m.under), false));
  const lipI = (i0 + n - 1) % N;                  // le bout du toboggan : une tranche épaisse
  g.add(own((() => { const b = new THREE.Mesh(new THREE.BoxGeometry(10, 14, 2 * tr.half[lipI] + 26), m.glossYellow); b.position.set(tr.sx[lipI], tr.sy[lipI] - 6, tr.sz[lipI]); b.rotation.y = -Math.atan2(tr.tz[lipI], tr.tx[lipI]); return b; })(), true));
  for (const k of [Math.round(n * .22), Math.round(n * .5), Math.round(n * .74)]) { const i = (i0 + k) % N; for (const s of [-1, 1]) { const w = (tr.half[i] + 12) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (freeGround(tr, x, z, 20, tr.sy[i])) g.add(pole(x, 0, z, x, tr.sy[i] + 2, z, 9, m.glossRed)); } g.add(pole(tr.sx[i], tr.sy[i] - 14, tr.sz[i] - tr.half[i] - 14, tr.sx[i], tr.sy[i] - 14, tr.sz[i] + tr.half[i] + 14, 7, m.glossRed)); }
  // portique au départ du toboggan : quatre mâts rouges, arceaux jaunes, panneaux bleus et un toit vert
  const y0 = 446, x0 = tr.LY.fx(4662), x1 = tr.LY.fx(4832), zc = 370, d = 137;
  for (const x of [x0, x1]) for (const s of [-1, 1]) { g.add(pole(x, freeGround(tr, x, zc + s * d, 24, y0) ? 0 : y0 - 34, zc + s * d, x, y0 + 262, zc + s * d, 12, m.glossRed)); const cap = own(new THREE.Mesh(sphGeo(), m.glossYellow), true); cap.scale.setScalar(16); cap.position.set(x, y0 + 266, zc + s * d); cap.userData.own = false; g.add(cap); }
  for (const s of [-1, 1]) {
    g.add(pole(x0, y0 + 250, zc + s * d, x1, y0 + 250, zc + s * d, 8, m.glossYellow)); const L = x1 - x0 - 24, xm = (x0 + x1) / 2, z = zc + s * (d + 2), pan = own(new THREE.Mesh(rbox(L, 78, 8, 3), s < 0 ? m.glossBlue : m.glossGreen), true); pan.position.set(xm, y0 + 44, z); g.add(pan);
    for (const q of [-1, 0, 1]) for (const e of [-1, 1]) { const o = own(new THREE.Mesh(q ? new THREE.TorusGeometry(17, 4, 8, 24) : new THREE.CylinderGeometry(20, 20, 2, 5).rotateX(Math.PI / 2), q ? m.glossYellow : m.glossRed), false); o.position.set(xm + q * L * .33, y0 + 44, z + e * 5); g.add(o); if (q) { const c = own(new THREE.Mesh(new THREE.CircleGeometry(16, 24), pbr(0x12161e, .08, .2)), false); c.position.copy(o.position); c.rotation.y = e < 0 ? Math.PI : 0; g.add(c); } }
    for (const x of [x0, x1]) for (const y of [y0 + 4, y0 + 84, y0 + 244]) { const c = own(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 10, 16), m.steel), false); c.position.set(x, y, zc + s * d); g.add(c); }
  }
  g.add(tube([[x1, y0 + 60, zc - d], [x1, y0 + 190, zc - d + 12], [x1, y0 + 236, zc - 60], [x1, y0 + 244, zc], [x1, y0 + 236, zc + 60], [x1, y0 + 190, zc + d - 12], [x1, y0 + 60, zc + d]], 10, m.glossYellow, 40));
  for (const s of [-1, 1]) { const r = own(new THREE.Mesh(rbox(x1 - x0 + 60, 9, 176, 3), m.roof), true), u = r.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2.2, (s > 0 ? 1 - u.getY(i) : u.getY(i)) * 1.8); r.position.set((x0 + x1) / 2, y0 + 318, zc + s * 70); r.rotation.x = s * .55; g.add(r); }
  g.add(pole(x0 - 34, y0 + 364, zc, x1 + 34, y0 + 364, zc, 9, m.glossYellow)); for (const x of [x0 - 34, x1 + 34]) { const c = own(new THREE.Mesh(new THREE.SphereGeometry(13, 16, 10), m.glossRed), true); c.position.set(x, y0 + 364, zc); g.add(c); }
}
/* Plateau du tourniquet : tôle à larmes peinte en huit quartiers, usée jusqu'au métal là où l'on pose les pieds. */
function discDraw(bump) {
  return (c, W) => {
    const h = W / 2, R = seeded(3), C = ['#d8262b', '#2a66c4', '#ffbe14', '#2f9e4f']; if (bump) { c.fillStyle = '#707070'; c.fillRect(0, 0, W, W); } else for (let i = 0; i < 8; i++) { c.fillStyle = C[i % 4]; c.beginPath(); c.moveTo(h, h); c.arc(h, h, h, i * TAU / 8, (i + 1) * TAU / 8); c.fill(); }
    if (!bump) { for (let k = 0; k < 420; k++) { const a = R() * TAU, r = h * (.3 + .62 * R()), n = 5 + R() * 26; c.save(); c.translate(h + Math.cos(a) * r, h + Math.sin(a) * r); c.rotate(a + 1.57); c.globalAlpha = .1 + R() * .35; c.fillStyle = R() < .6 ? '#b9bec4' : '#5a4632'; c.beginPath(); c.ellipse(0, 0, n, n * .25 * R() + 1, 0, 0, TAU); c.fill(); c.restore(); } c.globalAlpha = 1; }
    const s = W / 40; for (let y = 0; y <= 40; y++) for (let x = 0; x <= 40; x++) { const X = (x + (y % 2 ? .5 : 0)) * s, Y = y * s, d = Math.hypot(X - h, Y - h); if (d > h * .91 || d < h * .17) continue; c.save(); c.translate(X, Y); c.rotate((x + y) % 2 ? .78 : -.78); c.fillStyle = bump ? '#e8e8e8' : R() < .55 ? 'rgba(235,238,242,.55)' : 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(0, 0, s * .4, s * .13, 0, 0, TAU); c.fill(); c.restore(); }
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.save(); c.translate(h, h); c.rotate(a); c.fillStyle = bump ? '#101010' : 'rgba(20,20,26,.8)'; c.fillRect(h * .16, -W * .003, h * .78, W * .006); for (const r of [.3, .55, .8]) for (const e of [-1, 1]) { c.fillStyle = bump ? '#fff' : '#d4d8dd'; c.beginPath(); c.arc(h * r, e * W * .014, W * .006, 0, TAU); c.fill(); } c.restore(); }
    c.lineWidth = W * .026; c.strokeStyle = bump ? '#f0f0f0' : '#d9dde2'; c.beginPath(); c.arc(h, h, h * .965, 0, TAU); c.stroke(); c.lineWidth = W * .01; c.strokeStyle = bump ? '#e0e0e0' : '#c3c8ce'; c.beginPath(); c.arc(h, h, h * .165, 0, TAU); c.stroke(); };
}
function discMat() { return matCache.discM || (matCache.discM = (() => { const q = document.createElement('canvas'); q.width = q.height = 512; discDraw(true)(q.getContext('2d'), 512); return new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, discDraw(false)), normalMap: normalOf('disc', q, 512, 2.4), roughness: .36, metalness: .25 }); })()); }
/* Tourniquet : plateau à huit quartiers, moyeu, volant rond posé plus haut que les voitures. */
function buildDisc(tr) {
  const D = tr.disc, m = parkMats(); if (!D) return; const G = new THREE.Group(); G.position.set(D.x, 0, D.z);
  const top = own(new THREE.Mesh(new THREE.CircleGeometry(D.R - 24, 56).rotateX(-Math.PI / 2), discMat()), false); top.position.y = D.h + .4;
  const rim = own(new THREE.Mesh(new THREE.CylinderGeometry(D.R - 25, D.R, D.h, 56, 1, true), m.steel), false); rim.position.y = D.h / 2 + .3;
  const hub = own(new THREE.Mesh(new THREE.CylinderGeometry(D.hub - 6, D.hub - 1, 96, 20), m.glossBlue), true); hub.position.y = 48 + D.h; const cap = own(new THREE.Mesh(new THREE.SphereGeometry(D.hub - 5, 18, 10, 0, TAU, 0, 1.6), m.glossYellow), true); cap.position.y = 96 + D.h;
  const ring = own(new THREE.Mesh(new THREE.TorusGeometry(104, 7.5, 10, 44).rotateX(Math.PI / 2), m.glossRed), true); ring.position.y = 92 + D.h; G.add(top, rim, hub, cap, ring); for (const y of [8, 70]) { const c = own(new THREE.Mesh(new THREE.TorusGeometry(D.hub - 2, 4, 8, 24).rotateX(Math.PI / 2), m.steel), false); c.position.y = y + D.h; G.add(c); } for (let k = 0; k < 12; k++) { const a = k * TAU / 12, b = own(new THREE.Mesh(new THREE.TorusGeometry(8.2, 1.6, 6, 12).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), m.steel), false); b.position.set(Math.cos(a) * 104, 92 + D.h, Math.sin(a) * 104); b.rotation.y = -a + Math.PI / 2; G.add(b); }
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4; G.add(tube([[Math.cos(a) * 20, 84 + D.h, Math.sin(a) * 20], [Math.cos(a) * 62, 98 + D.h, Math.sin(a) * 62], [Math.cos(a) * 104, 92 + D.h, Math.sin(a) * 104]], 6, k % 2 ? m.glossYellow : m.glossRed)); }
  fuse(G); worldGroup.add(G); PK.disc = G;
}
/* Balançoire : deux chevalets bleus de part et d'autre de la piste, une barre, deux chaînes et un siège en caoutchouc. */
function buildSwing(tr) {
  const s = tr.swing, m = parkMats(); if (!s) return; const G = new THREE.Group(), X = 185, T = s.top;
  for (const e of [-1, 1]) for (const f of [-1, 1]) G.add(pole(s.x + e * X, T + 6, s.z + f * 14, s.x + e * (X + 26), 0, s.z + f * 292, 14, m.glossBlue));
  for (const e of [-1, 1]) { G.add(pole(s.x + e * (X + 13), T * .5, s.z - 153, s.x + e * (X + 13), T * .5, s.z + 153, 8, m.glossYellow)); const k = own(new THREE.Mesh(new THREE.SphereGeometry(24, 14, 10), m.glossYellow), true); k.position.set(s.x + e * X, T + 6, s.z); G.add(k); }
  G.add(pole(s.x - X, T + 6, s.z, s.x + X, T + 6, s.z, 15, m.glossBlue)); while (G.children.length) worldGroup.add(G.children[0]);
  const P = new THREE.Group(); P.position.set(s.x, T, s.z); const link = new THREE.TorusGeometry(5.4, 1.8, 4, 7), n = 44, ch = new THREE.InstancedMesh(link, m.steel, n * 2); ch.castShadow = false; ch.frustumCulled = false; ch.userData.own = true;
  for (let e = 0; e < 2; e++) for (let k = 0; k < n; k++) ch.setMatrixAt(e * n + k, _m.compose(_p.set((e ? 1 : -1) * s.w * .5, -(k + .5) * (s.L - 6) / n, 0), _q.setFromEuler(_e.set(0, k % 2 ? Math.PI / 2 : 0, 0)), _s.set(.8, 1.35, .8)));
  const seat = []; for (let k = 0; k <= 10; k++) { const u = k / 5 - 1; seat.push([u * s.w * .54, -s.L + 5 - 15 * (1 - u * u)]); }
  const sp = [], si = []; for (let k = 0; k <= 10; k++) for (const [z, y] of [[-24, 0], [24, 0], [24, -7], [-24, -7]]) sp.push(seat[k][0], seat[k][1] + y, z); for (let k = 0; k < 10; k++) for (let q = 0; q < 4; q++) { const a = k * 4 + q, b = k * 4 + (q + 1) % 4; si.push(a, b, b + 4, a, b + 4, a + 4); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals(); const st = own(new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: 0x2b2d33, side: THREE.DoubleSide })), true); st.frustumCulled = false; P.add(ch, st); worldGroup.add(P); PK.swing = P;
}
function buildSaws(tr) {
  const m = parkMats(); PK.saws = [];
  for (const w of tr.saws) {
    const G = new THREE.Group(); G.position.set(w.x, w.h, w.z); G.rotation.y = -w.a; const P = new THREE.Group(), B = boxBatch(), L = Math.hypot(w.hl, w.h);
    for (let k = 0; k < 6; k++) B.add(0, -5, (k - 2.5) * (2 * w.w / 6), 2 * L, 10, 2 * w.w / 6 - 5, 0); for (const u of [-L * .72, 0, L * .72]) B.add(u, -13, 0, 24, 8, 2 * w.w - 8, 0); const bm = B.mesh(m.beam); P.add(bm);
    for (const u of [-1, 1]) for (const z of [-1, 1]) { const e = own(new THREE.Mesh(new THREE.BoxGeometry(20, 3, 2 * w.w / 6 - 8), u < 0 ? m.glossRed : m.glossYellow), false); e.position.set(u * (L - 13), 1.2, z * w.w * .5); P.add(e); }
    G.add(P); const legs = new THREE.Group(); legs.position.copy(G.position); legs.rotation.y = -w.a; const ax = own(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 2 * w.w + 34, 14).rotateX(Math.PI / 2), m.glossRed), true); ax.position.y = -24; legs.add(ax);
    for (const s of [-1, 1]) { const t = own(new THREE.Mesh(new THREE.CylinderGeometry(10, 42, w.h + 6, 4).rotateY(Math.PI / 4), m.glossRed), true); t.scale.z = .5; t.position.set(0, -w.h / 2, s * (w.w + 20)); legs.add(t); }
    fuse(legs); worldGroup.add(G, legs); PK.saws.push({ w, P });
  }
}
/* Copeaux de bois au bord du chemin. */
function buildStones(tr) {
  const R = seeded(505);
  const put = (geo, mat, n, f) => { const M = new THREE.InstancedMesh(geo, mat, n); M.frustumCulled = false; M.receiveShadow = true; M.userData.own = true; let k = 0; for (let t = 0; t < n * 30 && k < n; t++) { const i = Math.floor(R() * tr.N); if (tr.surf[i] !== SURF.dirt || tr.sy[i] > 1) continue; const s = R() < .5 ? -1 : 1, w = (tr.half[i] + f.a + R() * f.b) * s, x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w; if (trackHit(tr, x, z).m < f.a - 3 || x < -40) continue; f.set(k, x, z, M); k++; } M.count = k; worldGroup.add(M); };
  put(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial(), 800, { a: 13, b: 34, set: (k, x, z, M) => { M.setMatrixAt(k, _m.compose(_p.set(x, 1.4, z), _q.setFromEuler(_e.set((R() - .5) * .5, R() * 6, (R() - .5) * .4)), _s.set(9 + R() * 17, 2, 3 + R() * 5))); M.setColorAt(k, _c.setHSL(.075 + R() * .03, .42 + R() * .2, .34 + R() * .3)); } });
}
/* Flaque : un contour irrégulier, une eau lisse qui reflète le ciel, un bord de terre mouillée. */
function puddleMat() {
  if (matCache.pudM) return matCache.pudM; const m = matCache.pudM = new THREE.MeshStandardMaterial({ color: 0x1c1a16, roughness: .05, metalness: 0, envMapIntensity: 1.15, vertexColors: true, transparent: true, depthWrite: false, normalMap: waveNor(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.fragmentShader = 'uniform float uWind;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = texture2D( normalMap, vUv + vec2(uWind * 0.03, uWind * 0.02) ).xyz + texture2D( normalMap, vUv.yx * 0.6 - vec2(uWind * 0.02, 0.0) ).yxz - 1.0; mapN.xy *= 0.13;'))
    .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'float pl = dot(outgoingLight, vec3(0.3, 0.59, 0.11)); gl_FragColor = vec4(mix(vec3(pl) * vec3(1.0, 0.99, 0.95), outgoingLight, 0.4), diffuseColor.a * (0.7 + 0.3 * smoothstep(0.02, 0.2, pl)));'); }; return m;
}
function makePuddle(h, tr) {
  const ring = (k, al) => {       // un disque cabossé : [opacité au milieu, opacité au bord] ; l'eau reste pleine jusqu'aux trois quarts, puis s'amincit
    const n = 40, F = [0, .74, .9, 1], A = [al[0], al[1] + (al[0] - al[1]) * .96, al[1] + (al[0] - al[1]) * .7, al[1]], P = [], C = [], U = [], I = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = F[q] * h.r * k * (1 + .13 * Math.sin(a * 2 + h.x) + .08 * Math.sin(a * 3 + 1 + h.z) + .04 * Math.sin(a * 7)), x = Math.cos(a) * r * 1.22, z = Math.sin(a) * r * .86; P.push(x, 0, z); C.push(1, 1, 1, A[q]); U.push(x / 170, z / 170); if (q < 3 && i < n) { const e = q * (n + 1) + i; I.push(e, e + 1, e + n + 2, e, e + n + 2, e + n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); return g; };
  const wet = own(new THREE.Mesh(ring(1.3, [1, 0]), matCache['wet' + tr.index] || (matCache['wet' + tr.index] = new THREE.MeshBasicMaterial({ color: [0x6b4c2a, 0x3d2a16, 0x5a2f18, 0x15171b][tr.index] || 0x38220f, vertexColors: true, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))), false, false), water = own(new THREE.Mesh(ring(1.04, [1, 0]), puddleMat()), false); wet.renderOrder = 1; water.renderOrder = 2; wet.position.y = .9; water.position.y = 1.2; const g = grp(wet, water); g.position.set(h.x, 0, h.z); g.rotation.y = -h.a; return g;
}
/* Un objet de rayon r posé là gênerait-il les bras d'un passant ? */
function inWalk(tr, x, z, r) { return tr.walkers.some(w => { const R = reachOf(w); return Math.abs(x - w.x) < R.x + r + 6 && z > w.z0 - R.z - r - 6 && z < w.z1 + R.z + r + 6; }); }
/* Plantes et objets peints : touffes au bord du chemin, parterres, arbres tout autour. put(x, z, numéro, échelle). */
function parkSpots(tr, R, put, art) {
  const F = tr.LY.fx, SB = tr.LY.sandbox, taken = [], solid = (x, z, r) => (x > SB.x0 - 40 - r && x < SB.x1 + 40 + r && z > SB.z0 - 40 - r && z < SB.z1 + 40 + r) || nearStreet(tr, x, r * 2.4) || Math.hypot(x - F(4600), z - 700) < 470 || (x > F(4550) && x < F(5660) && z > 190 && z < 560) || (Math.abs(x - F(5200)) < 260 && Math.abs(z - 2110) < 330) || inWalk(tr, x, z, r * 1.7);      // r = 30 % de la largeur du dessin ; un panneau pivote : il lui faut la moitié de sa largeur
  const spot = (x, z, k, s, gap) => { const w = art[k].h * s * art[k].ar; if (trackHit(tr, x, z).m < 26 + w * .36 || solid(x, z, w * .3) || taken.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .5 * gap)) return false; put(x, z, k, s); taken.push([x, z, w]); return true; };
  // gros objets
  for (const [x, z, k, s] of [[1100, 1640, 1, 1], [5300, 1250, 1, 1.05], [3950, 1420, 0, .8], [5480, 800, 2, 1], [4960, 1390, 3, 1], [900, 760, 3, .9], [1070, 2330, 3, 1], [5230, 1640, 2, 1], [3000, 850, 2, .95], [2300, 1150, 0, .62], [5720, 1500, 3, 1], [3500, 1100, 1, 1], [2650, 1500, 3, 1], [3250, 2480, 2, 1], [2000, 2500, 0, .7], [4100, 2450, 1, 1], [5900, 2560, 0, .75], [3560, 1180, 2, .9], [3420, 820, 3, 1]]) spot(F(x), z, k, s, .6);
  // touffes serrées le long du chemin
  let n = 0; for (let t = 0; t < 4000 && n < 400; t++) { const i = Math.floor(R() * tr.N); if (tr.sy[i] > 30) continue; const s = R() < .5 ? -1 : 1, w = (tr.half[i] + 52 + R() * R() * 150) * s, q = R(), k = q < .42 ? 6 : q < .72 ? 4 : q < .9 ? 5 : 7; if (spot(tr.sx[i] - tr.tz[i] * w, tr.sz[i] + tr.tx[i] * w, k, .55 + R() * .75, .55)) n++; }
  for (let t = 0; t < 2500 && n < 520; t++) { const k = 4 + Math.floor(R() * 4); if (spot(60 + R() * (WW - 120), 60 + R() * (WH - 120), k, .7 + R() * .8, .7)) n++; }
  // arbres, buissons et bancs tout autour
  const P = 2 * (WW + WH); for (let k = 0; k < 100; k++) { let d = (k + R() * .7) / 100 * P, off = 420 + R() * 1500, x, z; if (d < WW) { x = d; z = -off; } else if ((d -= WW) < WH) { x = WW + off; z = d; } else if ((d -= WH) < WW) { x = WW - d; z = WH + off; } else { x = -off; z = WH - (d - WW); } if (inWalk(tr, x, z, 260)) x += x < 3800 ? -560 : 620; if (nearStreet(tr, x, 460)) continue; const q = R(); if (q < .36) put(x, z, 0, .62 + R() * .5); else if (q < .41) put(x, z, 2, 1); else put(x, z, 4 + Math.floor(R() * 4), 1 + R() * .7); }
}

/* ---------- modèles (personnages, pigeons, seau, château, main) ---------- */
function loadParkModels() {
  if (PK.loading || typeof PARK_GLB === 'undefined' || !THREE.GLTFLoader) return; PK.loading = true; const free = hold(), M = {}, names = Object.keys(PARK_GLB); let left = names.length;
  const parse = (n, ok) => { const bin = atob(PARK_GLB[n]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); new THREE.GLTFLoader().parse(buf.buffer, '', ok, () => ok(null)); };
  PK.parse = parse;
  const done = () => { if (--left) return; free(); PK.models = M; if (!track.arena && worldGroup && PK.group) addModels(track); };
  for (const n of names) parse(n, g => {
    if (g) { let mesh = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) mesh = o; }); const t = mesh.material.map; t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.needsUpdate = true;
      const skin = !!mesh.isSkinnedMesh, mat = new THREE.MeshLambertMaterial({ map: t, skinning: skin, color: n === 'bucket' ? 0xb4b4b4 : 0xffffff, }); M[n] = { g, mesh, mat, geo: skin ? null : bakeGeo(mesh) }; }
    done();
  });
}
/* Géométrie remise en nombres ordinaires, dans le repère du modèle (les fichiers sont compressés). */
function bakeGeo(mesh) { const g = mesh.geometry, P = g.attributes.position, k = P.normalized ? 1 / 32767 : 1, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { _p.set(P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k).applyMatrix4(mesh.matrixWorld); a[i * 3] = _p.x; a[i * 3 + 1] = _p.y; a[i * 3 + 2] = _p.z; } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.setAttribute('uv', g.attributes.uv); o.setIndex(g.index); o.computeVertexNormals(); return o; }
function still(n, x, y, z, s, a, tilt) { const M = PK.models[n]; if (!M) return null; const m = new THREE.Mesh(M.geo, M.mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(s); m.position.set(x, y, z); m.rotation.set(tilt || 0, a || 0, 0); PK.group.add(m); return m; }
function addModels(tr) {
  const M = PK.models, G = PK.group; while (G.children.length) G.remove(G.children[0]);
  if (tr.def.deco === 'park') { const F = tr.LY.fx; still('castle', F(5890), 118, 800, 340, .5); const b = still('bucket', F(6172), 90, 690, 210, .8); if (b) b.rotation.set(1.28, .6, 0); still('bucket', F(5745), 104, 1080, 220, 2.2); }
  const n = Math.max(1, birds.length || 20), flap = M.pigfly && M.pigfly.mat; if (M.pigeon && M.pigfly) {
    if (!flap.userData.on) {
      flap.userData.on = true; flap.side = THREE.DoubleSide;
      // en vol : les ailes battent (leur bout suit avec un peu de retard) et le corps monte et descend à contretemps ; aP.x = force du battement, aP.y = décalage propre à l'oiseau
      flap.onBeforeCompile = sh => { sh.uniforms.uT = PK.uT; sh.vertexShader = 'uniform float uT;\n#ifdef USE_INSTANCING\nattribute vec3 aP;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n { float ax = abs(position.x), ph = uT * 27.0 + aP.y; transformed.y += pow(ax, 1.25) * (sin(ph - ax * 2.2) * 0.85 + 0.12) * aP.x + (1.0 - aP.x) * ax * 0.22 - 0.05 * sin(ph) * aP.x; }\n#endif'); };
      // au sol : le cou se plie pour picorer (aP.x), la tête tourne (aP.y), les pattes marchent (aP.z)
      M.pigeon.mat.onBeforeCompile = sh => { sh.vertexShader = '#ifdef USE_INSTANCING\nattribute vec3 aP;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { float y0 = position.y, neck = smoothstep(0.04, 0.24, y0 + (position.z - 0.2) * 0.35), hd = smoothstep(0.13, 0.24, y0);
   float a = aP.y * hd, c = cos(a), s = sin(a); vec2 h = transformed.xz - vec2(0.0, 0.30); transformed.xz = vec2(c * h.x + s * h.y, -s * h.x + c * h.y) + vec2(0.0, 0.30);
   a = aP.x * neck; c = cos(a); s = sin(a); h = transformed.yz - vec2(0.07, 0.21); transformed.yz = vec2(c * h.x - s * h.y, s * h.x + c * h.y) + vec2(0.07, 0.21);
   float leg = smoothstep(-0.20, -0.31, y0) * step(0.03, position.z), sd = sign(position.x); transformed.z += leg * sd * aP.z * 0.075; transformed.y += leg * max(0.0, sd * aP.z) * 0.03; }
#endif`); };
    }
    const mk = (g, m) => { const I = new THREE.InstancedMesh(g, m, 40); I.frustumCulled = false; I.geometry.setAttribute('aP', I.aP = new THREE.InstancedBufferAttribute(new Float32Array(120), 3)); m.color.setRGB(...BIRDS[tr.index].tint); G.add(I); return I; }; PK.stand = mk(M.pigeon.geo, M.pigeon.mat); PK.flyer = mk(M.pigfly.geo, M.pigfly.mat);
  }
}
/* Un passant : son fichier (js/gens/…) n'est lu que sur les circuits où il marche, puis gardé. */
function loadFolk(who, ok) {
  const A = PK.folk || (PK.folk = {}); if (A[who]) return A[who].g ? ok(A[who]) : A[who].wait.push(ok); if (!THREE.GLTFLoader) return; const R = A[who] = { wait: [ok] }, s = document.createElement('script'), free = hold(), fail = () => { free(); delete A[who]; };
  s.onload = () => { const bin = atob(FOLK_GLB[who]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete FOLK_GLB[who]; s.remove();
    new THREE.GLTFLoader().parse(buf.buffer, '', g => { free(); let mesh = null; g.scene.traverse(o => { if (o.isMesh) mesh = o; }); const t = mesh.material.map; t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.needsUpdate = true;
      R.mat = mesh.material = new THREE.MeshLambertMaterial({ map: t, skinning: true, side: THREE.DoubleSide }); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; g.scene.scale.setScalar(FOLK[who].k * 320);
      R.mx = new THREE.AnimationMixer(g.scene); R.act = ['walk', 'stand'].map(n => { const a = R.mx.clipAction(g.animations.find(q => q.name === n)); a.play(); return a; }); R.len = R.act[0].getClip().duration; R.root = g.scene; standPose(R, who); R.g = g; for (const f of R.wait) f(R); R.wait = []; }, fail); };
  s.onerror = fail; s.src = 'js/gens/' + who + '.js'; document.head.appendChild(s);
}
/* La pose debout, tirée de sa propre marche : chaque jambe est prise à l'instant où elle porte le corps, pied à plat sous la hanche ; le reste du corps est la moyenne de ces deux instants. */
function standPose(R, who) {
  const F = FOLK[who], [walk, stand] = R.act.map(a => a.getClip()), mid = T => { let b = 0, e = 1e9; T.forEach(([x, h], i) => { const q = Math.abs(x) + h * 40; if (q < e) { e = q; b = i; } }); return b / T.length * R.len; }, tL = mid(F.l), tR = mid(F.r), A = new THREE.Quaternion(), B = new THREE.Quaternion();
  for (const S of stand.tracks) {
    const W = walk.tracks.find(q => q.name === S.name); if (!W) continue; const n = S.getValueSize(), I = W.createInterpolant(new W.ValueBufferType(n)), a = Array.from(I.evaluate(tL)), b = Array.from(I.evaluate(tR)), leg = /(UpLeg|Leg|Foot|ToeBase)\./.exec(S.name) ? S.name[0] : ''; let v = leg === 'L' ? a : leg === 'R' ? b : a.map((q, i) => (q + b[i]) / 2);
    if (n === 4 && !leg) { A.fromArray(a); B.fromArray(b); v = A.slerp(B, .5).toArray(); } for (let k = 0; k < S.times.length; k++) S.values.set(v, k * n);
  }
  // puis on écarte un peu les jambes et on rapproche les bras du corps (angle avec la verticale, vu de face), et on mesure la hauteur des semelles
  const G = R.root, P = new THREE.Vector3(), Q = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), show = () => { R.act[0].setEffectiveWeight(0); R.act[1].setEffectiveWeight(1); R.mx.setTime(0); G.updateMatrixWorld(true); }, at = (n, v) => G.getObjectByName(n).getWorldPosition(v);
  const spin = (n, a) => { const b = G.getObjectByName(n), S = stand.tracks.find(q => q.name === n + '.quaternion'); if (!S) return; b.parent.getWorldQuaternion(A); B.setFromAxisAngle(Z, a); const q = A.clone().invert().multiply(B).multiply(A).multiply(b.quaternion); for (let k = 0; k < S.times.length; k++) q.toArray(S.values, k * 4); };
  for (const [s, sd] of [['Left', 1], ['Right', -1]]) for (const [top, end, fix, lo, hi] of [['UpLeg', 'Foot', 'Foot', .035, .09], ['Arm', 'Hand', null, .06, .2]]) { show(); at(s + top, P); at(s + end, Q); const a = Math.atan2((Q.x - P.x) * sd, P.y - Q.y), d = clamp(a, lo, hi) - a; if (Math.abs(d) < .005) continue; spin(s + top, d * sd); if (fix) { show(); spin(s + fix, -d * sd); } }
  show(); R.low = soleY(G) + 4.5;      // un peu enfoncé : les deux semelles portent, même si un pied est légèrement penché
}
/* Le point le plus bas d'un personnage dans sa pose actuelle (calculé ici : three.js r128 ne sait pas le faire avec des sommets compressés). */
function soleY(G) {
  const v = new THREE.Vector3(), q = new THREE.Vector3(); let low = 1e9; G.traverse(o => {
    if (!o.isSkinnedMesh) return; const { position: P, skinIndex: I, skinWeight: W } = o.geometry.attributes, K = o.skeleton, k = P.normalized ? 1 / 32767 : 1, M = K.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, K.boneInverses[i]).multiply(o.bindMatrix));
    for (let i = 0; i < P.count; i += 2) { v.set(P.getX(i), P.getY(i), P.getZ(i)).multiplyScalar(k); let y = 0, w = 0; for (let j = 0; j < 4; j++) { const a = W.array[(W.data ? W.offset + i * W.data.stride : i * W.itemSize) + j] ; if (!a) continue; const n = I.array[(I.data ? I.offset + i * I.data.stride : i * I.itemSize) + j]; y += q.copy(v).applyMatrix4(M[n]).y * a; w += a; } if (w) low = Math.min(low, y / w); }
  }); return low;
}
function addFolk(tr) {
  const G = PK.folkG = new THREE.Group(); worldGroup.add(G);
  for (const w of tr.walkers) { const P = { w, root: plainLegs(), plain: true }; G.add(P.root); PK.people.push(P); loadFolk(w.who, R => { if (PK.folkG !== G) return; G.remove(P.root); P.root = new THREE.Group(); P.root.add(R.g.scene); G.add(P.root); P.plain = false; P.R = R; P.mat = R.mat; }); }
}
/* Sans modèle (fichier absent) : des jambes simples, pour que l'obstacle reste visible. */
function plainLegs() { const g = new THREE.Group(), feet = []; for (let s = 0; s < 2; s++) { const f = grp(boxMesh(84, 26, 36, lam(0xd8262b), 0, 13, 0), cylMesh(24, 20, 320, 10, lam(0x2f5486), 0, 186, 0)); shadowed(f); g.add(f); feet.push(f); } g.userData.feet = feet; return g; }
/* Un passant qui se trouve entre la caméra et la voiture devient transparent : il ne bouche jamais la vue. */
function fadePeople(V) {
  const c = V.p >= 0 ? cars[V.ci] : null, F = V.pf || (V.pf = []);
  PK.people.forEach((P, k) => {
    if (!P.mat) return; let hide = false;
    if (c) { const a = V.cam.position, dx = c.x - a.x, dz = c.z - a.z, L = dx * dx + dz * dz || 1, W = walkerAt(P.w, lifeT); for (const f of W.feet.concat(W)) { const t = ((f.x - a.x) * dx + (f.z - a.z) * dz) / L, q = Math.max(0, Math.min(1, t)); if (t > -.25 && t < .93 && Math.hypot(a.x + dx * q - f.x, a.z + dz * q - f.z) < 74) hide = true; } }
    F[k] = F[k] === undefined ? 1 : F[k] + ((hide ? .2 : 1) - F[k]) * .25; const o = F[k] > .985 ? 1 : F[k]; P.mat.opacity = o; if (P.mat.transparent !== o < 1) { P.mat.transparent = o < 1; P.mat.needsUpdate = true; }
  });
}
/* Cascade : deux nappes d'eau qui défilent. Elle tombe d'une gouttière bleue et d'un tuyau d'arrosage (aire de jeux), d'un tronc creusé (plage, jardin, canyon) ou d'un gros tuyau percé (parking). f.a : direction vers laquelle l'eau est tournée. */
function fallTex(s) {
  const t = canvasTex(512, 512, (c, W, H) => {
    const R = seeded(s); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const strand = (x, y, l, w, css, al) => { for (const o of [0, -H]) { const g = c.createLinearGradient(0, y + o, 0, y + o + l); g.addColorStop(0, `rgba(${css},0)`); g.addColorStop(.3, `rgba(${css},${al})`); g.addColorStop(.7, `rgba(${css},${al * .8})`); g.addColorStop(1, `rgba(${css},0)`); c.fillStyle = g; const k = Math.sin(x) * 5; c.beginPath(); c.moveTo(x, y + o); c.quadraticCurveTo(x + w + k, y + o + l * .5, x + k * .5, y + o + l); c.quadraticCurveTo(x - w + k, y + o + l * .5, x, y + o); c.fill(); } };
    for (let k = 0; k < 90; k++) strand(R() * W, R() * H, 260 + R() * 250, 14 + R() * 40, '255,255,255', .06 + R() * .1); for (let k = 0; k < 170; k++) strand(R() * W, R() * H, 150 + R() * 330, 3 + R() * 9, '255,255,255', .16 + R() * .3); for (let k = 0; k < 420; k++) strand(R() * W, R() * H, 40 + R() * 170, .8 + R() * 2.4, '255,255,255', .3 + R() * .6);
    for (let k = 0; k < 60; k++) strand(R() * W, R() * H, 120 + R() * 260, 2 + R() * 9, '0,0,0', .5 * R());      // des trous dans la nappe
    for (const [x0, x1] of [[0, 60], [W, W - 60]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 60, H); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function buildFall(tr) {
  const f = tr.LY.fall, m = parkMats(); PK.water = PK.foam = null; if (!f) return; PK.water = []; const G = new THREE.Group(), park = tr.def.deco === 'park', a = (f.a || 0) * Math.PI / 180; G.position.set(f.x, 0, f.z); G.rotation.y = -a; worldGroup.add(G); PK.foamT = 0;
  for (const [s, dx, v, w, o] of [[5, 0, 1.5, f.w, .85], [9, 9, 2.1, f.w - 26, .6]]) {
    const al = [], geo = new THREE.PlaneGeometry(w, f.y, 14, 6), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const h = (p.getY(i) + f.y / 2) / f.y; p.setZ(i, 16 * (1 - h) * (1 - h) + 3 * Math.sin(p.getX(i) * .09)); p.setX(i, p.getX(i) * (.9 + .1 * h)); const q = .72 + .28 * (1 - h) ** 2; al.push(q, q, q * 1.01, 1); } geo.setAttribute('color', new THREE.Float32BufferAttribute(al, 4));
    const map = matCache['fall' + s] || (matCache['fall' + s] = fallTex(s)), M = own(new THREE.Mesh(geo, matCache['fallM' + s] || (matCache['fallM' + s] = new THREE.MeshBasicMaterial({ color: 0xf2f8fb, alphaMap: map, transparent: true, opacity: o, side: THREE.DoubleSide, vertexColors: true, alphaTest: .03 }))), false, false); M.position.set(dx, f.y / 2, 0); M.rotation.y = Math.PI / 2; M.renderOrder = 4; G.add(M); PK.water.push([map, v]);
  }
  {                                               // l'écume au pied de la nappe
    const g = new THREE.PlaneGeometry(130, f.w + 90, 8, 12).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv, C = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 65, z = p.getZ(i) / (f.w / 2 + 45); u.setXY(i, p.getX(i) / 150, p.getZ(i) / 150); C.push(1, 1, 1, Math.max(0, 1 - x * x) * Math.max(0, 1 - z ** 4)); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    const M = own(new THREE.Mesh(g, matCache.fallFoam || (matCache.fallFoam = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: matTex('foam.jpg', '#000'), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))), false, false); M.position.set(22, 1.9, 0); M.renderOrder = 3; G.add(M); PK.foam = M;
  }
  if (tr.def.key === 'parking') {                 // un tuyau d'acier qui fuit sur toute sa longueur
    const p = own(new THREE.Mesh(new THREE.CylinderGeometry(11, 11, f.w + 120, 16).rotateX(Math.PI / 2), m.steel), true); p.position.set(-6, f.y + 2, 0); G.add(p); for (const z of [-1, -.36, .36, 1]) { const c = own(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 9, 16).rotateX(Math.PI / 2), m.steel), false); c.position.set(-6, f.y + 2, z * (f.w / 2 + 30)); G.add(c); } return;
  }
  if (!park) {                                    // un tronc fendu en deux et creusé, posé sur deux fourches
    const B = tintBatch(), L = f.w + 34; for (const [x, y, h, w] of [[-14, 5, 24, 7], [-4, -5, 7, 24]]) B.add(x, f.y + y, 0, L, h, w, Math.PI / 2, 0, 0, 0xc9a274, .3); for (const s of [-1, 1]) B.add(-4, f.y + 4, s * L / 2, 24, 24, 7, 0, 0, 0, 0xb78f62, .6); const M = B.mesh(briMats().wood); G.add(M);
    const w = own(new THREE.Mesh(new THREE.PlaneGeometry(18, L - 6).rotateX(-Math.PI / 2), m.water), false); w.position.set(-2, f.y + 6, 0); G.add(w); return;
  }
  const tray = own(new THREE.Mesh(new THREE.BoxGeometry(30, 9, f.w + 26), m.glossBlue), true); tray.position.set(-4, f.y - 4, 0); G.add(tray); for (const s of [-1, 1]) { const e = own(new THREE.Mesh(new THREE.BoxGeometry(30, 24, 7), m.glossBlue), true); e.position.set(-4, f.y + 5, s * (f.w / 2 + 11)); G.add(e); }
  worldGroup.add(tube([[1936, 4, 1800], [1902, 10, 1806], [1878, 44, 1826], [1868, 112, 1880], [1856, 196, 1945], [1842, 214, 1968], [1824, 206, 1990]], 7, m.glossGreen, 60));
}
function syncPark(tr, dt) {
  syncHands(dt); if (tr.arena || !PK.group) return; PK.uT.value = lifeT % 600;
  if (tr.LY.fall && PK.water) { const f = tr.LY.fall; for (const [t, v] of PK.water) t.offset.y = lifeT * v % 1; if (PK.foam) { const k = 1 + .07 * Math.sin(lifeT * 9) + .05 * Math.sin(lifeT * 14.3); PK.foam.scale.set(k, 1, 1 + (k - 1) * .4); } if ((PK.foamT -= dt) <= 0 && cars.some(c => Math.hypot(c.x - f.x, c.z - f.z) < 1000)) { PK.foamT = .05; const a = (f.a || 0) * Math.PI / 180, u = 18 + rnd(16), w = rnd(f.w / 2); puff(f.x + Math.cos(a) * u - Math.sin(a) * w, 5, f.z + Math.sin(a) * u + Math.cos(a) * w, 0xf2faff, 1, 60, 9, .5, 70, 190, .55); } }
  if (tr.disc) PK.disc.rotation.y = -(lifeT * tr.disc.w % TAU);
  if (tr.swing) PK.swing.rotation.x = -swingAt(tr.swing, lifeT).th;
  if (tr.saws.length) for (const { w, P } of PK.saws) P.rotation.z = Math.atan(w.h / w.hl * w.tilt);
  for (const P of PK.people) {
    const W = walkerAt(P.w, lifeT);
    if (P.plain) { P.root.userData.feet.forEach((f, s) => { f.position.set(W.feet[s].x, W.feet[s].h, W.feet[s].z); f.rotation.y = -W.a; }); continue; }
    const wet = tr.tide ? waterDepth(W.x, W.z, lifeT) : 0; P.root.position.set(W.x, -105 * wet - P.R.low * Math.max(0, 1 - W.amp * 1.4), W.z); if (tr.tide) W.feet.forEach((f, s) => { const d = waterDepth(f.x, f.z, lifeT), up = f.h > 14; if (P.up && P.up[s] && !up && d > .02) for (let k = 0; k < 5; k++) puff(f.x + rnd(20), 4, f.z + rnd(20), 0xf2faff, 1, 90, 6, .45, 150, 600, .7); (P.up || (P.up = []))[s] = up; });      // dans la mer : il s'enfonce jusqu'au mollet et ses pas éclaboussent
    P.root.rotation.y = Math.PI / 2 - W.a; P.R.act[0].setEffectiveWeight(Math.min(1, W.amp)); P.R.act[1].setEffectiveWeight(Math.max(0, 1 - W.amp)); P.R.mx.setTime(W.g * P.R.len * .9999); watchCars(P, W);
  }
  if (PK.stand) {
    let a = 0, f = 0; const bs = BIRDS[tr.index].s; for (const b of birds) {
      if (!views.some(V => V.cam && (V.p < 0 || Math.hypot(V.cam.position.x - b.x, V.cam.position.z - b.z) < 1900))) continue;      // trop loin pour être vu
      const S = b.s * bs, q = strut(b, b.fly > 0); b.ox = (b.ox || 0) + (q.x - (b.ox || 0)) * .12; b.oz = (b.oz || 0) + (q.z - (b.oz || 0)) * .12;
      if (b.fly) { const w = b.fly < 5.2 ? 1 : b.y < 60 ? .9 : .35 + .65 * Math.max(0, Math.sin(lifeT * 1.7 + b.ph)); PK.flyer.aP.setXYZ(f, w, b.ph * 9, 0); PK.flyer.setMatrixAt(f++, _m.compose(_p.set(b.x + b.ox, b.y + 22, b.z + b.oz), _q.setFromEuler(_e.set(b.fly < 5 ? -.35 : -.1, Math.PI / 2 - b.a, 0, 'YXZ')), _s.setScalar(98 * S))); }
      else { PK.stand.aP.setXYZ(a, q.peck * 1.75, q.look, q.step); PK.stand.setMatrixAt(a++, _m.compose(_p.set(b.x + b.ox, 26 * S - q.peck * 1.5, b.z + b.oz), _q.setFromEuler(_e.set(q.peck * .5, Math.PI / 2 - b.a - q.turn, 0, 'YXZ')), _s.setScalar(76 * S))); }
    }
    PK.stand.aP.needsUpdate = PK.flyer.aP.needsUpdate = true;
    PK.stand.count = a; PK.flyer.count = f; PK.stand.instanceMatrix.needsUpdate = PK.flyer.instanceMatrix.needsUpdate = true;
  }
}
/* Un passant qui attend au bord : il se balance d'un pied sur l'autre et suit les voitures du regard. */
const _hw = new THREE.Quaternion(), _hy = new THREE.Quaternion();
function watchCars(P, W) {
  const idle = 1 - Math.min(1, W.amp * 1.4), H = P.head || (P.head = { b: P.root.getObjectByName('Head'), a: 0, base: new THREE.Quaternion(), set: new THREE.Quaternion() }); P.root.rotation.z = Math.sin(lifeT * .9 + P.w.x) * .011 * idle; if (!H.b) return;
  let d = 1400, to = 0; for (const c of cars) { if (c.dead > 0) continue; const q = Math.hypot(c.x - W.x, c.z - W.z); if (q < d) { d = q; to = clamp(wrapPi(Math.atan2(c.z - W.z, c.x - W.x) - W.a), -1, 1); } } H.a += (to * idle - H.a) * .06;
  if (!H.b.quaternion.equals(H.set)) H.base.copy(H.b.quaternion);      // l'animation ne récrit la tête que si elle a changé : on repart toujours de sa vraie position
  H.b.parent.getWorldQuaternion(_hw); _hy.setFromAxisAngle(_up, -H.a); H.b.quaternion.copy(_hw).invert().multiply(_hy).multiply(_hw).multiply(H.base); H.set.copy(H.b.quaternion);
}
/* Un oiseau au sol, à l'instant présent : il fait quelques pas en hochant la tête, picore, puis regarde autour de lui. Il se promène ainsi sur un petit cercle autour de sa place. */
const STRUT = { x: 0, z: 0, turn: 0, peck: 0, look: 0, step: 0 };
function strut(b, fly) {
  const T = 5.2 + b.ph % 1.6, t = (lifeT + 40 + b.ph * 3) / T, n = Math.floor(t), u = (t - n) * T, w = 1.5, g = u < w ? u / w : 1, e = g * g * (3 - 2 * g), Q = STRUT, up = v => { const k = clamp(v, 0, 1); return Math.sin(k * Math.PI); }; Q.peck = Q.look = Q.step = 0;
  Q.turn = (n + e) * 1.15 % TAU; if (fly) { Q.x = Q.z = 0; return Q; } const r = 17, a = b.a + Q.turn; Q.x = Math.sin(a) * r; Q.z = -Math.cos(a) * r;
  if (u < w) { const p = u * 15, k = Math.min(1, u * 5, (w - u) * 5); Q.step = Math.sin(p) * k; Q.peck = .1 * k * Math.sin(p * 2); }
  else if (u < w + 1.7) { const v = (u - w) % .56 / .56; Q.peck = up(v * 1.25); }
  else { const v = u - w - 1.7, sd = n % 2 ? 1 : -1, s = x => clamp(x * 9, 0, 1); Q.look = sd * (.95 * s(v - .15) - 1.7 * s(v - .9) + .75 * s(v - 1.6)); }
  return Q;
}
/* ---------- la main géante ----------
   Elle descend ouverte, referme le pouce, l'index et le majeur sur les flancs de la voiture, la porte, puis rouvre les doigts et repart vers le ciel.
   Son fichier (js/gens/main.js : modèle, os, poses « ouverte » et « prise ») est lu au lancement du jeu. */
function loadHand() {
  if (PK.handL || !THREE.GLTFLoader || typeof FOLK_GLB === 'undefined') return; PK.handL = true; const s = document.createElement('script'), free = s.onerror = hold();
  s.onload = () => { const bin = atob(FOLK_GLB.main), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete FOLK_GLB.main; s.remove();
    new THREE.GLTFLoader().parse(buf.buffer, '', g => { free(); const parts = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isSkinnedMesh) return; const t = o.material.map; t.encoding = THREE.LinearEncoding; t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; renderer.initTexture(t); parts.push({ geo: o.geometry, mat: new THREE.MeshLambertMaterial({ map: t, color: 0xd2cdca, skinning: true, side: THREE.DoubleSide }), sk: o.skeleton }); }); PK.hand = parts; }, free); };
  s.src = 'js/gens/main.js'; document.head.appendChild(s);
}
const HAND_Q = [new THREE.Quaternion(), new THREE.Quaternion()];
function handMesh() {
  const g = new THREE.Group(); if (PK.hand) {
    const src = PK.hand[0].sk, bones = src.bones.map(b => { const n = new THREE.Bone(); n.name = b.name; n.position.copy(b.position); return n; }), sk = new THREE.Skeleton(bones, src.boneInverses); src.bones.forEach((b, i) => { const p = src.bones.indexOf(b.parent); if (p >= 0) bones[p].add(bones[i]); }); bones[0].scale.setScalar(HAND.s); g.add(bones[0]);
    for (const P of PK.hand) { const m = new THREE.SkinnedMesh(P.geo, P.mat); m.bind(sk, _m.identity()); m.castShadow = true; m.frustumCulled = false; g.add(m); } g.userData.bones = bones; poseHand(g, 0); return g;
  }
  const skin = lam(0xd9a07c), k0 = grp(cylMesh(40, 36, 700, 14, lam(0x36465a), 0, 500, 0), sphMesh(46, skin, 0, 120, 0)); for (let k = 0; k < 5; k++) { const a = k * TAU / 5; k0.add(cylMesh(11, 9, 96, 8, skin, Math.cos(a) * 44, 58, Math.sin(a) * 44)); } g.add(shadowed(k0)); return g;
}
/* k : 0 = ouverte, 1 = doigts refermés sur la voiture. Le pouce part le premier, l'auriculaire le dernier. */
function poseHand(H, k) {
  const B = H.userData.bones; if (!B) return; const O = HAND.open, C = HAND.hold; B[0].position.set(O.p[0] + (C.p[0] - O.p[0]) * k, O.p[1] + (C.p[1] - O.p[1]) * k, O.p[2] + (C.p[2] - O.p[2]) * k);
  B.forEach((b, i) => { const late = i < 2 ? 0 : [.06, .1, .16, .22, 0][Math.floor((i - 2) / 3)], u = clamp((k - late) / (1 - .22), 0, 1), e = i < 2 ? k : u * u * (3 - 2 * u); b.quaternion.copy(HAND_Q[0].fromArray(O.q[i])).slerp(HAND_Q[1].fromArray(C.q[i]), e); });
}
/* De 0 (rien) à 1 : à quel point la main tient cette voiture. La tête sur ressort rentre dans la voiture pendant ce temps. */
function handGrip(c) { const H = PK.hands[c.id]; return H && H.visible ? H.userData.k : 0; }
function syncHands(dt) {
  if (!PK.handL && gstate !== 'menu') loadHand();
  for (const c of cars) {
    const k = c.carry, on = k && k.wait <= 0, busy = on || c.held || c.hand > 0; let H = PK.hands[c.id];
    if (!busy) { if (H) { H.visible = false; H.userData.k = 0; } continue; }
    if (!H || H.parent !== scene || (H.userData.plain && PK.hand)) { if (H && H.parent) H.parent.remove(H); H = PK.hands[c.id] = handMesh(); H.visible = false; H.userData.plain = !PK.hand; H.userData.k = 0; scene.add(H); }
    const U = H.userData; let up = 0, want = 0; if (!H.visible) { U.t = 0; U.sky = on ? k.drop : c.y - (c.gy || 0) > 150; U.k = U.sky ? 1 : 0; } H.visible = true; U.t += dt;
    if (on) { up = k.drop ? 0 : Math.max(0, 1 - k.t / .36) ** 2 * 700; want = k.gone ? k.t > .27 : k.drop ? k.t < 1 : k.t > .27 && k.t < 1.55; }
    else if (c.held) { up = U.sky ? 0 : Math.max(0, 1 - U.t / .3) ** 2 * 700; want = U.sky || U.t > .2; } else up = (c.hand / .7) ** 2 * 900;
    U.k += (want - U.k) * (1 - Math.exp(-dt * (want ? 24 : 15))); poseHand(H, U.k); if (k || c.held) { U.x = c.x; U.z = c.z; U.y = c.y + (c.sus || 0); U.a = c.a; } H.position.set(U.x, U.y + up, U.z); H.rotation.y = -U.a;
  }
}
