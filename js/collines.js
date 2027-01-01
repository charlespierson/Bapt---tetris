'use strict';
/* Les collines : le terrain en relief (terre ou herbe à plat, roche sur les pentes raides), les entrées des galeries taillées dedans, le bord des sauts, et le toboggan géant vu de dehors.
   Les hauteurs viennent de traces.js (tr.T) ; l'intérieur des galeries est dans tuyaux.js. */
const HILL = { cut: { value: 0 }, dA: { value: [] }, dB: { value: [] }, rc: { value: new THREE.Color() }, rk: { value: new THREE.Vector4(.2, .4, 0, 1 / 260) }, tile: 32 };
/* Par monde : teinte de la roche, pente où elle apparaît puis couvre tout (0 : à plat, 1 : vertical), force des strates, matière. */
const CLIFF = { dirt: [[1.02, .94, .84], .15, .33, .07, 'rock'], sand: [[1.12, 1.12, 1.06], .17, .36, .06, 'rock'], garden: [[.8, .8, .6], .34, .6, .03, 'rock'], park: [[.86, .8, .62], .4, .66, .03, 'rock'], parking: [[1, .98, .94], .22, .34, 0, 'beton'], casse: [[.8, .7, .6], .24, .46, .05, 'rock'] };
const cliffOf = tr => CLIFF[tr.def.key] || CLIFF.dirt;
/* Hauteur du sol naturel, sur n'importe quel circuit. */
const soilY = (tr, x, z) => tr.T ? landY(tr, x, z) : 0;

/* ---------- terrain ---------- */
function hillSoil(m) {
  const base = m.onBeforeCompile, u = m.userData.h = { uRock: { value: null }, uRc: HILL.rc, uRk: HILL.rk, uCut: HILL.cut, uDA: HILL.dA, uDB: HILL.dB };
  m.onBeforeCompile = sh => {
    base(sh); Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute float aTun; varying vec3 vWn, vWp; varying float vTun;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWn = normal; vWp = position; vTun = aTun;');
    sh.fragmentShader = 'uniform sampler2D uRock; uniform vec3 uRc; uniform vec4 uRk; uniform float uCut; uniform vec4 uDA[4]; uniform vec2 uDB[4]; varying vec3 vWn, vWp; varying float vTun;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uCut > 0.5 && vTun < 26.0) discard;      // vue de dessus : le terrain se fend au-dessus de la galerie\n if (vTun < -1997.0) discard;\n if (vTun < 200.0) for (int i = 0; i < 4; i++) { vec2 e = vWp.xz - uDA[i].xy; float u = dot(e, uDA[i].zw), y = vWp.y - uDB[i].x; if (u < 66.0 && u > -150.0 && abs(dot(e, vec2(uDA[i].w, -uDA[i].z))) < uDB[i].y + 96.0 && y > 12.0 && y < 2.0 * uDB[i].y + 108.0) discard; }      // l entrée des galeries').replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 wn = normalize(vWn), aw = abs(wn); float st = 1.0 - wn.y, k = smoothstep(uRk.x, uRk.y, st + 0.05 * soilN(vWp.xz * 2.3 + vWp.y) + 0.03 * soilN(vWp.zx * 9.0)), s = uRk.w, w = aw.x * aw.x / max(aw.x * aw.x + aw.z * aw.z, 1e-4);
    vec3 a = texture2D(uRock, vWp.zy * s).rgb, b = texture2D(uRock, vWp.xy * s).rgb, c = mix(b, a, smoothstep(0.3, 0.7, w)); float big = dot(texture2D(uRock, (vWp.xy + vWp.zy) * s * 0.21).rgb, vec3(0.3333));
    c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.86) * uRc * (0.66 + 0.8 * big) * (1.0 + uRk.z * (sin(vWp.y * 0.031 + 5.0 * soilN(vWp.xz * 0.7)) + 0.7 * sin(vWp.y * 0.13 + 5.0 * soilN(vWp.zx * 1.6 + vWp.y * 0.3)))); diffuseColor.rgb = mix(diffuseColor.rgb, c, k); }`);
  }; return m;
}
function buildHills(tr) {
  const T = tr.T, C = cliffOf(tr), nx = T.nx, nz = T.nz, X = T.X, Z = T.Z, h = T.h, m = landMat(), q = HILL.tile; HILL.rc.value.setRGB(...C[0]); HILL.rk.value.set(C[1], C[2], C[3], C[4] === 'beton' ? 1 / 306 : 1 / 260); m.userData.h.uRock.value = matTex(C[4] + '.jpg', '#9a8a74');
  const Y = new Float32Array(h.length); for (let a = 0; a < h.length; a++) Y[a] = h[a] - (T.road[a] === 1 ? 12 : T.road[a] ? 9 : 0);      // sous la route, le terrain s'efface
  const doors = []; for (const p of tr.pipes) if (p.bury) for (const [i, d] of [[p.i0, -1], [(p.i0 + p.n) % tr.N, 1]]) doors.push({ x: tr.sx[i], z: tr.sz[i], ox: tr.tx[i] * d, oz: tr.tz[i] * d, R: tr.pr[i], y: tr.sy[i] });
  HILL.dA.value = [0, 1, 2, 3].map(k => doors[k] ? new THREE.Vector4(doors[k].x, doors[k].z, doors[k].ox, doors[k].oz) : new THREE.Vector4(1e6, 1e6, 1, 0)); HILL.dB.value = [0, 1, 2, 3].map(k => new THREE.Vector2(...(doors[k] ? [doors[k].y, doors[k].R] : [0, 0])));
  for (let j0 = 0; j0 < nz - 1; j0 += q) for (let i0 = 0; i0 < nx - 1; i0 += q) {
    const i1 = Math.min(nx - 1, i0 + q), j1 = Math.min(nz - 1, j0 + q), w = i1 - i0 + 1, P = [], N = [], U = [], D = [], I = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = j * nx + i, x = X[i], z = Z[j], l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1), gx = (h[j * nx + r] - h[j * nx + l]) / (X[r] - X[l]), gz = (h[b * nx + i] - h[t * nx + i]) / (Z[b] - Z[t]), n = 1 / Math.hypot(gx, 1, gz);
      P.push(x, Y[a], z); N.push(-gx * n, n, -gz * n); U.push((x - WW / 2) / GROUND_SIZE + .5, .5 - (z - WH / 2) / GROUND_SIZE); D.push(T.tun[a]);
    }
    const tri = (a, b, c) => { I.push(a, b, c); };
    for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < i1 - i0; i++) { const a = j * w + i; tri(a, a + w, a + w + 1); tri(a, a + w + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aTun', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); const o = own(new THREE.Mesh(g, m), false); o.renderOrder = -4.5; worldGroup.add(o);
  }
  for (let i = 0; i < tr.N; i++) if (tr.lip[i] && tr.surf[i] !== SURF.wood && tr.surf[i] !== SURF.slide) lipBlock(tr, i);
}
/* Le chemin d'un raccourci sur le terrain : il en suit les bosses, et ses bords plongent un peu. */
function hillStrip(tr, cu) {
  const P = [], U = [], I = [], W = cu.half, L = [[-W - 12, -16, 0], [-W, 1.4, 0], [-W * .5, 1.8, .25], [0, 1.8, .5], [W * .5, 1.8, .75], [W, 1.4, 1], [W + 12, -16, 1]], n = L.length; for (let j = 0; j < cu.M; j++) for (let k = 0; k < n; k++) { const [w, h, u] = L[k], e = Math.max(-W, Math.min(W, w)), x = cu.sx[j] - cu.tz[j] * w, z = cu.sz[j] + cu.tx[j] * w; P.push(x, landY(tr, cu.sx[j] - cu.tz[j] * e, cu.sz[j] + cu.tx[j] * e) + h, z); U.push(u, j * 8 / 140); if (j && k) { const a = j * n + k, b = a - n; I.push(b - 1, b, a, b - 1, a, a - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const cliffMat = tr => { const C = cliffOf(tr), k = 'cliff' + tr.def.key; return matCache[k] || (matCache[k] = real(C[4] + '.jpg', '#a08a70', { side: THREE.DoubleSide, shadowSide: THREE.BackSide, color: new THREE.Color(...C[0].map(v => Math.min(1, v * .86))) })); };
/* Le bord d'un saut : un massif taillé net sous la route, avec une bande rouge et blanche. */
function lipBlock(tr, i) {
  const y = tr.sy[i], y1 = tr.sy[(i + 2) % tr.N], w = tr.half[i] + 62, K = 16, H = 5, pos = [], uv = [], idx = [], R = seeded(i), tx = tr.tx[i], tz = tr.tz[i], put = (u, e, h) => { pos.push(tr.sx[i] - tz * e + tx * u, h, tr.sz[i] + tx * e + tz * u); uv.push((e + u * .7) / 210, (h + u * .7) / 210); };
  for (let a = 0; a <= H + 2; a++) for (let b = 0; b <= K; b++) { const e = (b / K * 2 - 1) * w, f = a / H; if (a <= H) put(a === H ? 12 : 10 + R() * 15, e, y1 - 40 + (y - 2.5 - y1 + 40) * f); else put(-70 * (a - H), e, y - 3.5 - tr.sy[i] + tr.sy[(i - Math.round(70 * (a - H) * tr.N / tr.L) + tr.N) % tr.N]); if (a < H + 2 && b < K) { const q = a * (K + 1) + b; idx.push(q, q + K + 2, q + 1, q, q + K + 1, q + K + 2); } }
  for (const s of [-1, 1]) { const b = pos.length / 3; for (let a = 0; a <= 3; a++) { const u = 12 - a * 51, h = tr.sy[(i - Math.round(Math.max(0, -u) * tr.N / tr.L) + tr.N) % tr.N] - 3; put(u, s * w, h); put(u, s * (w + 8), y1 - 60); if (a < 3) { const q = b + a * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); worldGroup.add(own(new THREE.Mesh(g, cliffMat(tr)), true));
  const B = tintBatch(60), a = Math.atan2(tz, tx), n = 2 * Math.round(tr.rd[i] / 26); for (let k = 0; k < n; k++) { const e = ((k + .5) / n * 2 - 1) * tr.rd[i]; B.add(tr.sx[i] - tz * e + tx * 6, y + .2, tr.sz[i] + tx * e + tz * 6, 16, 3.4, 2 * tr.rd[i] / n, a, tr.T ? Math.atan((y - tr.sy[(i - 6 + tr.N) % tr.N]) / (6 * tr.L / tr.N)) : 0, 0, k & 1 ? 0xd8242c : 0xf4f1ea, 0); } worldGroup.add(B.mesh(LAND.paint || (LAND.paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x222222, shininess: 24 }))));
}

/* ---------- entrées des galeries ---------- */
/* Matière de l'évasement, à l'entrée et à la sortie. */
function lipMat(tr, q) {
  const st = pipeStyle(tr, q), k = 'evase' + st; return matCache[k] || (matCache[k] = st === 5 ? new THREE.MeshStandardMaterial({ color: 0xd8231a, roughness: .32, side: THREE.DoubleSide, envMapIntensity: .6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) : real(['', 'beton', 'rock', 'rock', 'rock', '', 'rouille'][st] + '.jpg', '#a9a49a', { color: [0, 0xc9c4b8, 0xcaa688, 0xd6c8b0, 0x8a6a48, 0, 0xffe2cc][st], side: THREE.DoubleSide, shadowSide: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}
/* L'entrée taillée dans le terrain : un grand massif percé, qui recouvre le trou laissé dans la grille. d : -1 à l'entrée, 1 à la sortie (vers l'extérieur). */
function portal(tr, q, i, d) {
  const st = pipeStyle(tr, q), R = tr.pr[i], M = 56, W = R + 152, top = R + 138, low = R + 46, flat = st === 1, pw = flat ? 14 : 3.4, G = new THREE.Group(), rim = [], amp = flat ? 0 : st === 6 ? 16 : 24, sd = i * 7 + d;
  const out = t => { const s = Math.abs(Math.sin(t)), c = Math.cos(t); return 1 / Math.pow(Math.pow(s / W, pw) + Math.pow(Math.abs(c) / (c > 0 ? low : top), pw), 1 / pw); };      // t = 0 en bas
  const pos = [], uv = [], idx = [], ring = [[0, -8], [0, 30], [.16, 40], [.5, 36], [.86, 26], [1, 8], [1.02, -70], [1, -205]];
  ring.forEach(([f, z], a) => { for (let k = 0; k <= M; k++) { const t = k / M * TAU, r = R + 1 + (out(t) - R - 1) * f, x = Math.sin(t) * r, y = R + 1.3 - Math.cos(t) * r, n = a > 1 ? amp * (bossN(x / 70 + 40, y / 70 + 40, sd) * 1.3 - .3) + amp * .5 * bossN(x / 26 + 9, y / 26 + 9, sd + 1) : 0, e = a > 4 ? 1 + n * .004 : 1; pos.push(x * e, R + (y - R) * e, z + (a < 6 ? n : 0)); uv.push((x + z * .7) / 230, (y + z * .7) / 230); if (a && k < M) { const c = a * (M + 1) + k, b = c - M - 1; idx.push(b, b + 1, c + 1, b, c + 1, c); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const rock = st === 1 ? matCache.pipeW || (matCache.pipeW = pipeCon({ color: 0xd8d4ca })) : st === 6 ? matCache.pipeR || (matCache.pipeR = real('rouille.jpg', '#6a5548', { color: 0xffe9d8, roughness: .8, side: THREE.DoubleSide, shadowSide: THREE.BackSide })) : st === 4 ? matCache.pipeE || (matCache.pipeE = real('rock.jpg', '#6a4a30', { color: 0x8a6444, side: THREE.DoubleSide, shadowSide: THREE.BackSide })) : cliffMat(tr); G.add(own(new THREE.Mesh(g, rock), true));
  const ap = own(new THREE.Mesh(new THREE.BoxGeometry(2 * W - 8, 120, 120), rock), false); ap.position.set(0, -64, 62); G.add(ap);      // le seuil
  const wood = tintBatch(), lit = [], sign = (w, h, y, z, css, txt, glowing) => { const t = matCache['pan' + txt] || (matCache['pan' + txt] = canvasTex(512, 128, (c, A, B) => { const r = seeded(7); c.fillStyle = css[0]; c.fillRect(0, 0, A, B); for (let k = 0; k < 160; k++) { c.fillStyle = `rgba(0,0,0,${r() * .16})`; c.fillRect(0, r() * B, A, 1 + r() * 3); } c.fillStyle = css[1]; c.font = '900 96px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, A / 2, B / 2 + 6); if (!glowing) { c.globalCompositeOperation = 'destination-out'; c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 400; k++) { c.fillStyle = css[0]; c.globalAlpha = r() * .6; c.fillRect(r() * A, r() * B, 2 + r() * 9, 1 + r() * 2); } c.globalAlpha = 1; } })); const o = own(new THREE.Mesh(new THREE.BoxGeometry(w, h, 9), glowing ? dryMat(new THREE.MeshBasicMaterial({ map: t })) : new THREE.MeshPhongMaterial({ map: t, shininess: 8 })), true); o.position.set(0, y, z); G.add(o); };
  if (st === 2) {                                 // la mine : un cadre de gros bois, deux lanternes, un panneau
    const A = -Math.PI / 2, T = [0xd9b286, 0xc49a6c, 0xe6c49a]; for (const s of [-1, 1]) { wood.add(s * (R + 16), R + 6, 62, 30, 2 * R + 40, 30, A, 0, 0, T[0], .3 + s * .2); wood.add(s * (R - 34), 2 * R - 14, 62, 18, 150, 18, A, 0, s * .8, T[1], .7); lit.push([s * (R + 16), R + 30, 88]); } wood.add(0, 2 * R + 40, 62, 36, 34, 2 * R + 130, A, 0, 0, T[2], .1); wood.add(0, 2 * R + 64, 62, 46, 12, 2 * R + 90, A, 0, 0, T[1], .5); sign(250, 62, 2 * R + 38, 86, ['#7a5634', '#f3e2bd'], 'MINE');
  } else if (st === 1) { sign(330, 78, 2 * R + 66, 46, ['#0c1c3c', '#ffffff'], 'MÉTRO', true); const rg = new THREE.RingGeometry(R + 2, R + 28, 72, 1), V = rg.attributes.uv, P = rg.attributes.position; for (let k = 0; k < V.count; k++) V.setXY(k, Math.round(k % 73) / 72 * 9, Math.hypot(P.getX(k), P.getY(k)) > R + 15 ? 1 : 0); const o = own(new THREE.Mesh(rg, LAND.haz || (LAND.haz = hazardMat())), false); o.position.set(0, R + 1.3, 42); G.add(o); }
  if (wood.n) G.add(wood.mesh(briMats().wood)); for (const [x, y, z] of lit) { const o = grp(boxMesh(18, 5, 18, lam(0x2b2622), 0, 16, 0), boxMesh(18, 5, 18, lam(0x2b2622), 0, -16, 0)), b = new THREE.Mesh(new THREE.BoxGeometry(12, 27, 12), matCache.lanM || (matCache.lanM = dryMat(new THREE.MeshBasicMaterial({ color: 0xffb765 })))); b.userData.own = true; o.add(b); o.position.set(x, y, z); G.add(o); }
  G.position.set(tr.sx[i], tr.sy[i], tr.sz[i]); G.rotation.y = Math.atan2(tr.tx[i] * d, tr.tz[i] * d); worldGroup.add(G);      // +z = vers l'extérieur
}
/* En vue de dessus, la montagne est coupée à la hauteur de la galerie : voici la terre autour d'elle, de chaque côté. Elle suit la pente, et n'apparaît que sous cette vue. */
function pipeCut(tr, q) {
  const C = cliffOf(tr), m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, map: matTex(C[4] + '.jpg', '#8a7560') }), lot = 96; m.userData.keepMap = true;
  for (const s of [-1, 1]) for (let k0 = 0; k0 < q.n; k0 += lot) { const P = [], U = [], K = [], I = []; for (let k = k0, n = 0; ; k = Math.min(q.n, k0 + lot, k + 4), n++) { const i = (q.i0 + k) % tr.N, R = tr.pr[i], y = tr.sy[i] + R * 1.187; for (const [w, h, c] of [[R * .97, 0, .95], [R + 20, 2, .55], [R + 130, 2, .3], [R + 760, 2, .2]]) { const x = tr.sx[i] - tr.tz[i] * w * s, z = tr.sz[i] + tr.tx[i] * w * s; P.push(x, y + h, z); U.push(x / 380, z / 380); K.push(c, c * .86, c * .72); } if (n) for (let j = 0; j < 3; j++) { const a = n * 4 + j, b = a - 4; I.push(b, b + 1, a + 1, b, a + 1, a); } if (k >= Math.min(q.n, k0 + lot)) break; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const o = own(new THREE.Mesh(g, m), false, false); o.visible = false; worldGroup.add(o); PIPES.cut.push(o); }
}

/* ---------- le toboggan vu de dehors ---------- */
const SLIDEC = [0xd6150f, 0xf39a08, 0x12832a, 0x0a4fc4, 0xee4a08];
function slideShell(tr, q) {
  const N = tr.N, st = tr.L / N, mat = matCache.slideM || (matCache.slideM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .26, metalness: 0, envMapIntensity: .75, side: THREE.DoubleSide })), C = new THREE.Color(), lot = 90;
  const skin = (k0, k1, a0, a1, m) => { const P = [], V = [], K = [], I = []; let n = 0; for (let k = k0; ; k = Math.min(k1, k + 2), n++) { const i = (q.i0 + k) % N, R = tr.pr[i] + 7, s = k / q.n * q.len, e = Math.min(s % 260, 260 - s % 260), r = R + (e < 9 || k < 2 || k > q.n - 3 ? 12 : 0); C.set(SLIDEC[Math.floor(s / 260) % 5]); for (let j = 0; j <= m; j++) { const a = a0 + (a1 - a0) * j / m, sn = Math.sin(a), cs = Math.cos(a); P.push(tr.sx[i] - tr.tz[i] * sn * r, tr.sy[i] + R - 5.7 - cs * r, tr.sz[i] + tr.tx[i] * sn * r); V.push(-tr.tz[i] * sn, -cs, tr.tx[i] * sn); const u = e < 9 ? .82 : 1; K.push(C.r * u, C.g * u, C.b * u); if (n && j) { const c = n * (m + 1) + j, b = c - m - 1; I.push(b - 1, c, b, b - 1, c - 1, c); } } if (k >= k1) break; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const o = own(new THREE.Mesh(g, mat), true); worldGroup.add(o); return o; };
  for (let k = 0; k < q.n; k += lot) { const k1 = q.n - k < lot * 1.4 ? q.n : k + lot; skin(k, k1, -Math.PI * .5, Math.PI * .5, 14); PIPES.top.push(skin(k, k1, Math.PI * .5, Math.PI * 1.5, 14)); if (k1 === q.n) break; }
  // poteaux d'acier : là où le sol est libre, sous le tube ou juste à côté
  const P = [], post = (x, z, y0, y1, r) => { const h = y1 - y0; if (h < 20) return; const g = new THREE.CylinderGeometry(r, r, h, 12, 1, true); g.translate(x, y0 + h / 2, z); P.push(new THREE.Mesh(g, lam(0xd9dde2))); };
  for (let k = 20; k < q.n - 10; k += Math.round(430 / st)) { const i = (q.i0 + k) % N, R = tr.pr[i], y = tr.sy[i]; for (const e of [0, 1, -1, 1.35, -1.35]) { const w = e * (R + 34), x = tr.sx[i] - tr.tz[i] * w, z = tr.sz[i] + tr.tx[i] * w, g = landY(tr, x, z), top = e ? y + R + 20 : y - 6; if (top - g < 40 || !freeGround(tr, x, z, 30, top)) continue; post(x, z, g - 12, top, 13); if (e) { const l = Math.abs(w) - R * .9, b = new THREE.CylinderGeometry(8, 8, l, 8).rotateX(Math.PI / 2), c = w - Math.sign(w) * l / 2; b.rotateY(-Math.atan2(tr.tz[i], tr.tx[i])); b.translate(tr.sx[i] - tr.tz[i] * c, y + R, tr.sz[i] + tr.tx[i] * c); P.push(new THREE.Mesh(b, lam(0xd9dde2))); } break; } }
  if (P.length) { const o = merged(grp(...P)); o.userData.own = true; o.castShadow = true; worldGroup.add(o); }
}
