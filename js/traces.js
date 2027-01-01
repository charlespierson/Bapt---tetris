'use strict';
/* Les circuits en collines : le tracé donné par ses coins, le terrain qui épouse la route, et les mesures des tunnels qui tournent et se resserrent.
   Rien ici ne dessine : collines.js fabrique ce qu'on voit, tracks.js ce qui fait rouler. */

/* Un tracé par ses coins. Chaque entrée : [x, z, rayon du virage, hauteur, options] — rayon 0 : un simple point — ou { arc: [cx, cz, r0, r1, a0, a1], h: [h0, h1], o } : un arc ou une spirale (degrés ; 0 à droite, 90 en bas).
   Options, valables jusqu'au prochain changement : sf (nature du sol), w (demi-largeur), tar (1 : bitume), dig (1 : tranchée entre deux murs) ; lip : la route s'arrête net, et reprend à cette hauteur. Une hauteur absente se déduit des voisines. */
function course(P, dep) {
  const R = Math.PI / 180, n = P.length, out = [], tip = (p, e) => p.arc ? [p.arc[0] + p.arc[2 + e] * Math.cos(p.arc[4 + e] * R), p.arc[1] + p.arc[2 + e] * Math.sin(p.arc[4 + e] * R)] : p;
  P.forEach((p, i) => {
    if (p.arc) { const [cx, cz, r0, r1, a0, a1] = p.arc, m = Math.ceil(Math.abs(a1 - a0) / 2); for (let k = 0; k <= m; k++) { const f = k / m, a = (a0 + (a1 - a0) * f) * R, r = r0 + (r1 - r0) * f * f * (3 - 2 * f); out.push([cx + r * Math.cos(a), cz + r * Math.sin(a), p.h[0] + (p.h[1] - p.h[0]) * f, k ? null : p.o || null]); } return; }
    const a = tip(P[(i - 1 + n) % n], 1), b = tip(P[(i + 1) % n], 0), [x, z, r, h, o] = p, H = h === undefined ? null : h; if (!r) { out.push([x, z, H, o || null]); return; }
    let ux = a[0] - x, uz = a[1] - z, vx = b[0] - x, vz = b[1] - z; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv; const al = Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz))), d = r / Math.tan(al / 2), q = r / Math.sin(al / 2), bx = ux + vx, bz = uz + vz, lb = Math.hypot(bx, bz), cx = x + bx / lb * q, cz = z + bz / lb * q;
    const a0 = Math.atan2(z + uz * d - cz, x + ux * d - cx); let da = Math.atan2(z + vz * d - cz, x + vx * d - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const m = Math.max(2, Math.ceil(Math.abs(da) / R / 3)); for (let k = 0; k <= m; k++) { const g = a0 + da * k / m; out.push([cx + r * Math.cos(g), cz + r * Math.sin(g), k === m >> 1 ? H : null, k ? null : o || null]); }
  });
  // le tracé commence sur la ligne de départ
  let b = 1e18, at = 0, q = null; for (let i = 0; i < out.length; i++) { const A = out[i], B = out[(i + 1) % out.length], dx = B[0] - A[0], dz = B[1] - A[1], l = dx * dx + dz * dz || 1, f = Math.max(0, Math.min(1, ((dep[0] - A[0]) * dx + (dep[1] - A[1]) * dz) / l)), x = A[0] + dx * f, z = A[1] + dz * f, d = (x - dep[0]) ** 2 + (z - dep[1]) ** 2; if (d < b) { b = d; at = i; q = [x, z, null, null]; } }
  return [q].concat(out.slice(at + 1), out.slice(0, at + 1));
}
/* Hauteurs, sols et largeurs d'un tracé en coins, point par point. Les changements de pente s'arrondissent largement, sauf au bord d'un saut. */
function hillsOf(LY, cum, step, o) {
  const { N, sy, surf, lip, half, tar, dig } = o, P = LY.path, L = cum[P.length], K = [], S = []; let st = { sf: 'dirt', w: LY.half, tar: LY.tar || 0, dig: 0 };
  for (let g = 0; g < 2; g++) P.forEach((p, i) => { const q = p[3]; if (q) st = Object.assign({}, st, q); if (!g) return; if (p[2] !== null) K.push([cum[i], p[2]]); if (q) S.push([cum[i], st]); if (q && q.lip !== undefined) { K.push([cum[i] + .01, q.lip]); lip[Math.floor(cum[i] / step) % N] = 1; } });      // premier tour : pour connaître l'état au départ
  const a = K[0], z = K[K.length - 1]; K.unshift([z[0] - L, z[1]]); K.push([a[0] + L, a[1]]); if (!S.length || S[0][0] > 0) S.unshift([0, st]);
  for (let i = 0, k = 0, s = 0; i < N; i++) { const d = i * step; while (k < K.length - 2 && K[k + 1][0] <= d) k++; while (s < S.length - 1 && S[s + 1][0] <= d) s++; sy[i] = K[k][1] + (K[k + 1][1] - K[k][1]) * (d - K[k][0]) / (K[k + 1][0] - K[k][0]); const q = S[s][1]; surf[i] = SURF[q.sf]; half[i] = q.w; tar[i] = q.tar; dig[i] = q.dig; }
  const soft = (A, r, cut) => { const B = A.slice(); for (let i = 0; i < N; i++) { let t = 0, c = 0; for (const s of [-1, 1]) for (let k = s < 0 ? 0 : 1; k <= r; k++) { const j = (i + s * k + N) % N; if (cut && k && lip[s > 0 ? (j - 1 + N) % N : j]) break; t += B[j]; c++; } A[i] = t / c; } };
  soft(sy, 17, true); soft(sy, 17, true); soft(half, 12); for (let i = 0; i < N; i++) if (Math.abs(sy[i]) < .4) sy[i] = 0;
}

/* ---------- tunnels ----------
   Un tunnel va du point a au point b ; r : [avancée de 0 à 1, rayon] ; entre deux, le rayon change en douceur. bury : il passe sous terre (sinon, c'est un tube en l'air). */
function tunnelR(r, f) { if (!r) return PIPE.R; let k = 0; while (k < r.length - 2 && r[k + 1][0] <= f) k++; const a = r[k], b = r[k + 1] || a, g = a === b ? 0 : Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * g * g * (3 - 2 * g); }

/* ---------- terrain ----------
   Une grille de hauteurs : elle colle à la route et aux raccourcis, recouvre les tunnels enterrés, passe sous les ponts, et entre tout cela se tend comme une toile, avec quelques bosses. Loin du circuit, elle redescend à zéro. */
const LANDC = 50;
/* Bruit lissé entre 0 et 1 : des bosses de toutes tailles, sans motif qui se répète. */
function bossN(x, z, s) { const i = Math.floor(x), j = Math.floor(z), h = (a, b) => { let t = Math.imul(a * 374761393 + b * 668265263 + s * 982451653 | 0, 1274126177); t ^= t >>> 13; t = Math.imul(t, 1103515245); return ((t ^ t >>> 16) >>> 0) / 4294967296; }; let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }
function landOf(tr) {
  const LY = tr.LY, c = LANDC, far = LY.around || 2100, N = tr.N, st = tr.L / N, axis = L => { const lo = [], A = [], hi = []; for (let v = -300; v <= L + 300; v += c) A.push(v); for (let v = -300, s = c; v > -far;) { s = Math.min(280, s * 1.3); v -= s; lo.unshift(v); } for (let v = A[A.length - 1], s = c; v < L + far;) { s = Math.min(280, s * 1.3); v += s; hi.push(v); } return { A: Float32Array.from(lo.concat(A, hi)), k: lo.length, n: A.length }; };
  const X = axis(tr.W), Z = axis(tr.H), nx = X.A.length, nz = Z.A.length, n = nx * nz, h = new Float32Array(n), lo = new Float32Array(n).fill(-1e9), hi = new Float32Array(n).fill(1e9), best = new Float32Array(n).fill(1e9), fix = new Uint8Array(n), road = new Uint8Array(n), hole = new Uint8Array(n);
  const near = (x, z, r, f) => { const i0 = Math.max(0, Math.ceil((x - r + 300) / c)), i1 = Math.min(X.n - 1, Math.floor((x + r + 300) / c)), j0 = Math.max(0, Math.ceil((z - r + 300) / c)), j1 = Math.min(Z.n - 1, Math.floor((z + r + 300) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = i * c - 300 - x, dz = j * c - 300 - z, d = dx * dx + dz * dz; if (d < r * r) f((j + Z.k) * nx + i + X.k, Math.sqrt(d), dx, dz); } };
  const deck = i => tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide, hold = (k, v, y, m) => { if (v < best[k]) { best[k] = v; h[k] = y; fix[k] = 1; road[k] = m; } };
  // la route
  for (let i = 0; i < N; i++) if (!deck(i) && !tr.dig[i] && tr.pipe[i] < 1) { const w = tr.half[i], y = tr.sy[i], up = tr.pipe[(i + 45) % N] >= 1 ? 1 : tr.pipe[(i - 45 + N) % N] >= 1 ? -1 : 0; near(tr.sx[i], tr.sz[i], w + 46, (k, d, dx, dz) => { const u = dx * tr.tx[i] + dz * tr.tz[i]; if (u * up > 30) return; if (Math.abs(u) > 40 && (tr.lip[i] || tr.lip[(i - 1 + N) % N])) return; hold(k, d - w, y, d < w + 40 ? 1 : 0); }); }
  // les raccourcis : moins prioritaires que la route
  for (const q of tr.cuts) for (let j = Math.max(0, q.g0 - 3); j <= Math.min(q.M - 1, q.g1 + 3); j++) near(q.sx[j], q.sz[j], q.half + 44, (k, d) => hold(k, d - q.half + 70, q.gy[j], d < q.half + 6 ? 2 : 0));
  for (const q of LY.flats || []) near((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, Math.hypot(q[1] - q[0], q[3] - q[2]) / 2 + c, (k, d, dx, dz) => { if (Math.abs(dx) <= (q[1] - q[0]) / 2 && Math.abs(dz) <= (q[3] - q[2]) / 2) hold(k, 120, q[4] || 0, 0); });      // aires planes : [x0, x1, z0, z1, hauteur]
  for (const q of LY.caisses || []) { const ca = Math.cos(q[2] * Math.PI / 180), sa = Math.sin(q[2] * Math.PI / 180), l = (q[5] || 600) + 60, w = (q[6] || 244) + 60; near(q[0], q[1], Math.hypot(l, w), (k, d, dx, dz) => { if (Math.abs(dx * ca + dz * sa) < l && Math.abs(-dx * sa + dz * ca) < w) hold(k, 130, 0, 0); }); }      // sous les conteneurs
  if (LY.town) { const by = new Uint8Array(n); for (let i = 0; i < N; i += 2) if (!deck(i) && tr.pipe[i] < 1) near(tr.sx[i], tr.sz[i], tr.half[i] + 250, a => { by[a] = 1; }); for (let a = 0; a < n; a++) if (!by[a]) { fix[a] = 1; h[a] = 0; } }      // en ville, le sol reste plat dès qu'on s'éloigne de la route
  if (LY.street) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const S = LY.street, a = j * nx + i; if (fix[a] && best[a] < 60 || Z.A[j] < (S.from === undefined ? -1e9 : S.from) || X.A[i] < S.x0 - 90 || X.A[i] > S.x1 + 90) continue; fix[a] = 1; h[a] = 0; if (X.A[i] > S.x0 + 40 && X.A[i] < S.x1 - 40) road[a] = 2; }      // la rue, à plat jusqu'à l'horizon
  // tunnels enterrés : de la terre par-dessus ; tubes en l'air et ponts : le sol reste dessous
  for (const q of tr.pipes) for (let k = 0; k <= q.n; k++) { const i = (q.i0 + k) % N, R = tr.pr[i], y = tr.sy[i]; const e = k < 24 ? 1 : k > q.n - 24 ? -1 : 0; if (LY.town) continue; if (q.bury) near(tr.sx[i], tr.sz[i], R + 80, (a, d, dx, dz) => { if (e && (dx * tr.tx[i] + dz * tr.tz[i]) * e < -(k < 24 ? k : q.n - k) * st - 10) return; lo[a] = Math.max(lo[a], y + 2 * R + 70); }); else near(tr.sx[i], tr.sz[i], R + 70, a => { hi[a] = Math.min(hi[a], y - 34); }); }
  for (let i = 0, run = 0; i < N; i++) { run = deck(i) ? run + st : 0; if (run) near(tr.sx[i], tr.sz[i], tr.half[i] + 40, a => { hi[a] = Math.min(hi[a], tr.sy[i] - Math.min(90, 10 + run * .25)); }); }
  for (const e of LY.hills || []) near(e[0], e[1], e[2], (a, d) => { const f = Math.min(1, Math.max(0, (1 - d / e[2]) / (1 - (e[4] || 0)))); lo[a] = Math.max(lo[a], e[3] * f * f * (3 - 2 * f)); });      // collines posées à la main : [x, z, rayon, hauteur, part plate au sommet (0 : une bosse, .8 : une mesa)]
  // la toile : chaque point libre vaut la moyenne de ses voisins, entre son minimum et son maximum
  for (let a = 0; a < n; a++) if (fix[a]) { lo[a] = hi[a] = h[a]; } else { if (lo[a] > hi[a]) lo[a] = hi[a]; h[a] = Math.max(Math.min(0, hi[a]), lo[a]); }
  for (let t = 0; t < 190; t++) for (let j = 1; j < nz - 1; j++) for (let i = 1, a = j * nx + 1; i < nx - 1; i++, a++) { if (fix[a]) continue; let v = h[a] + 1.82 * ((h[a - 1] + h[a + 1] + h[a - nx] + h[a + nx]) * .25 - h[a]); if (v < lo[a]) v = lo[a]; else if (v > hi[a]) v = hi[a]; h[a] = v; }
  // distance au bord de la route la plus proche, pour que les bosses naissent loin d'elle
  const D = new Float32Array(n).fill(1e5); for (let a = 0; a < n; a++) if (fix[a]) D[a] = 0; for (let j = 1; j < nz; j++) for (let i = 1, a = j * nx + 1; i < nx - 1; i++, a++) D[a] = Math.min(D[a], D[a - 1] + c, D[a - nx] + c, D[a - nx - 1] + 1.41 * c, D[a - nx + 1] + 1.41 * c); for (let j = nz - 2; j >= 0; j--) for (let i = nx - 2, a = j * nx + i; i > 0; i--, a--) D[a] = Math.min(D[a], D[a + 1] + c, D[a + nx] + c, D[a + nx + 1] + 1.41 * c, D[a + nx - 1] + 1.41 * c);
  const A = LY.rough === undefined ? 40 : LY.rough, s = tr.index * 57 + 3; if (A) for (let j = 1; j < nz - 1; j++) for (let i = 1, a = j * nx + 1; i < nx - 1; i++, a++) { if (fix[a]) continue; const x = X.A[i], z = Z.A[j], e = Math.min(1, D[a] / 420), out = Math.max(0, -x, x - tr.W, -z, z - tr.H), g = Math.max(0, 1 - out / (far * .8)) * (LY.tide ? Math.max(0, Math.min(1, (LY.tide.high - 120 - z) / 500)) : 1); h[a] = Math.min(hi[a], h[a] + A * e * e * (3 - 2 * e) * g * (1.9 * bossN(x / 560, z / 560, s) ** 2 + .6 * bossN(x / 210, z / 210, s + 9) + .3 * bossN(x / 96, z / 96, s + 21))); }
  // distance à l'axe des tunnels enterrés, moins leur rayon : là où le terrain s'ouvre en vue de dessus
  const tun = new Float32Array(n).fill(900), via = new Uint8Array(n); for (const q of tr.pipes) if (q.bury) for (let k = 0; k <= q.n; k += 2) { const i = (q.i0 + k) % N, R = tr.pr[i]; near(tr.sx[i], tr.sz[i], R + 300, (a, d) => { if (d - R < tun[a]) { tun[a] = d - R; via[a] = LY.town && tr.sy[i] + 2 * R > -14 ? 1 : 0; } }); } if (LY.town) for (let a = 0; a < n; a++) if (via[a]) tun[a] -= 2000;      // −2000 : là, le tube traverse le sol
  return tr.T = { tun, X: X.A, Z: Z.A, kx: X.k, kz: Z.k, mx: X.n, mz: Z.n, nx, nz, h, road, fix, hole, D };
}
/* Case de la grille où tombe la coordonnée v. */
function landCell(A, k, m, v) { const q = (v + 300) / LANDC; if (q >= 0 && q < m - 1) return k + Math.floor(q); let a = q < 0 ? 0 : k + m - 1; const e = q < 0 ? k : A.length - 1; while (a < e - 1 && A[a + 1] <= v) a++; return a; }
/* Hauteur du terrain en (x, z) : exactement les triangles que l'on voit. LG : sa pente. */
const LG = { x: 0, z: 0 };
function landY(tr, x, z) {
  const T = tr.T; if (!T) return 0; const A = T.X, B = T.Z, n = T.nx; if (!(x > A[0] && x < A[n - 1] && z > B[0] && z < B[T.nz - 1])) { LG.x = LG.z = 0; return 0; }
  const i = landCell(A, T.kx, T.mx, x), j = landCell(B, T.kz, T.mz, z), a = j * n + i, w = A[i + 1] - A[i], l = B[j + 1] - B[j], u = (x - A[i]) / w, v = (z - B[j]) / l, h = T.h, p = h[a], r = h[a + n + 1]; let gx, gz; if (u > v) { const q = h[a + 1]; gx = q - p; gz = r - q; } else { const q = h[a + n]; gx = r - q; gz = q - p; } LG.x = gx / w; LG.z = gz / l; return p + gx * u + gz * v;
}

/* ---------- les six tracés ---------- */
/* Le canyon, « le col » : tout en bitume. Cinq épingles empilées sur une vraie pente, un belvédère d'où l'on saute face à la mine, et la mine qui redescend en colimaçon, toujours plus étroite. */
const COL = {
  W: 7900, H: 5200, half: 150, run: 115, grav: 850, tar: 1, rough: 90,
  path: course([[1250, 4750, 430, 0], [3600, 4750, 0, 0], [7300, 4750, 430, 20], [7350, 3980, 300, 90], [4700, 3900, 285, 310], [4650, 3290, 285, 360], [6900, 3340, 285, 560], [6950, 2740, 285, 610], [5150, 2680, 285, 780], [5100, 2080, 285, 830], [7350, 2160, 285, 1020], [7350, 1530, 300, 1070], [5500, 1450, 400, 1180], [5350, 560, 420, 1225],
    [4150, 560, 0, 1230], [3900, 560, 0, 1262, { lip: 1150 }], [3100, 560, 0, 1140], { arc: [1900, 1660, 1100, 540, -90, -540], h: [1110, 200] }, [1360, 2700, 0, 90], [1000, 3600, 700, 0]], [4200, 4750]),
  tuns: [{ a: [2900, 560, 1135], b: [1350, 2800, 80], bury: true, look: 'mine', r: [[0, 215], [.08, 200], [.5, 168], [1, 138]] }],
  open: (x, z, y) => y > 1100 && x > 3880 && x < 3990 && z < 900, wide: [], loops: [],
  pads: [{ p: [5250, 4750], lat: -62 }, { p: [6200, 3945], lat: 0 }, { p: [5700, 3313], lat: 62 }, { p: [6100, 2712], lat: -62 }, { p: [6200, 2120], lat: 0 }, { p: [4700, 560], lat: 0 }],
  ramps: [{ p: [4900, 4750], lat: 72 }, { p: [5800, 4750], lat: 0, big: true }],
  bumpers: [{ p: [7545, 1850], lat: -212 }],
  boxes: [[4470, 4750], [5600, 3927], [5900, 2103], [7560, 1845], [4330, 560], [1010, 3650]],
  hazards: [{ p: [1010, 3900], lat: 84, r: 58, kind: 'water' }, { p: [1900, 4750], lat: -84, r: 60, kind: 'water' }],
  props: [{ p: [6500, 4750], lat: 205, kind: 'tyre' }, { p: [6900, 3965], lat: -200, kind: 'crate' }, { p: [5100, 3300], lat: 205, kind: 'cone' }, { p: [6600, 2730], lat: 205, kind: 'barrel' }, { p: [6400, 1490], lat: -200, kind: 'barrel' }, { p: [4100, 4750], lat: -205, kind: 'cone' }],
  arches: [[4450, 4750], [5000, 560]],
  cuts: [
    { pts: [[6450, 4750], [6800, 4600], [6960, 4360], [6830, 4110], [6500, 3954]], cost: .5, slow: 1.3 },
    { pts: [[1030, 3800], [1200, 4060], [1390, 4220, 0], [1540, 4330, 46, 1], [1800, 4560], [2130, 4742]], cost: .5, slow: 1.2 },
  ],
  street: { x0: 2250, x1: 3650, walk: 190, from: 3350 }, flats: [[2150, 3750, 3350, 5500]],
};
/* La plage, « la corniche » : de grandes courbes de sable au ras de l'eau, une route de bitume qui grimpe la falaise en deux épingles, un saut au pied du phare, puis une grotte marine qui s'ouvre sur la mer et se resserre jusqu'au niveau des vagues. */
const CORNICHE = {
  W: 8600, H: 4900, half: 150, run: 115, grav: 850, ai: 1.04, rough: 70,
  path: course([[650, 4350, 700, 0], [4700, 4350, 1100, 0], [5500, 3550, 1100, 0], [6900, 4000, 900, 0], [8050, 3100, 750, 20], [7740, 2100, 0, 110, { tar: 1 }], [7500, 1500, 700, 210], [7950, 450, 400, 330], [6000, 450, 420, 430], [5900, 1300, 360, 470], [7000, 1750, 340, 540], [6500, 2450, 360, 590],
    [5330, 2255, 0, 652], [5100, 2217, 0, 668, { lip: 570 }], [4700, 2150, 0, 556], [3550, 2000, 750, 500], [3200, 650, 700, 390], [1700, 900, 760, 240], [2150, 2300, 620, 90], [900, 2900, 760, 0, { tar: 0 }]], [2300, 4350]),
  tuns: [{ a: [4350, 2100, 545], b: [1600, 2570, 30], bury: true, look: 'grotte', r: [[0, 205], [.1, 186], [.42, 186], [.53, 300], [.64, 300], [.78, 172], [1, 145]], win: [[.53, -1.4, 120, .34], [.585, -1.4, 120, .4], [.64, -1.4, 120, .34]] }],
  hills: [[4900, 1560, 560, 700, .45], [7900, 1500, 500, 260, .2], [2700, 1500, 700, 620, .3]],
  open: (x, z, y) => y > 600 && x > 5085 && x < 5190, wide: [], loops: [],
  pads: [{ p: [3240, 4350], lat: -62 }, { p: [6150, 3768], lat: 0 }, { p: [7600, 1800], lat: 62 }, { p: [6950, 450], lat: 0 }, { p: [6400, 1505], lat: -62 }, { p: [5900, 2350], lat: 0 }],
  ramps: [{ p: [2950, 4350], lat: 72 }, { p: [3700, 4350], lat: 0, big: true }],
  bumpers: [{ p: [8020, 3050], lat: -212 }, { p: [870, 2950], lat: 212 }],
  boxes: [[1900, 4350], [5600, 3640], [7560, 1700], [6700, 450], [6150, 2392], [780, 3500]],
  hazards: [{ p: [5000, 4180], lat: 84, r: 58 }, { p: [7350, 3830], lat: -84, r: 60 }, { p: [760, 3600], lat: -84, r: 56 }],
  props: [{ p: [4300, 4350], lat: -205, kind: 'ball' }, { p: [6600, 3900], lat: 205, kind: 'ball' }, { p: [7700, 2000], lat: 205, kind: 'cone' }, { p: [6300, 450], lat: 205, kind: 'cone' }, { p: [6800, 1670], lat: -200, kind: 'barrel' }, { p: [700, 3900], lat: 200, kind: 'crate' }],
  arches: [[2500, 4350], [7690, 2000]],
  cuts: [
    { pts: [[4250, 4350], [4600, 4440], [5150, 4440], [5700, 4330], [6150, 4120], [6500, 3880]], cost: .5, slow: 1.2 },
    { pts: [[1330, 2700], [1480, 3000], [1620, 3400, 0], [1690, 3600, 44, 1], [1830, 3980], [2050, 4230], [2350, 4345]], cost: .75, slow: 1.4 },
  ],
  tide: { low: 4720, high: 4290, T: 38 }, phare: [4870, 1760],
};
/* Le jardin, « le labyrinthe » : des allées de gravier entre de hautes haies, le terrier d'une taupe tantôt large, tantôt étroit, et une butte d'herbe qui fait tremplin. */
const LABY = {
  W: 7200, H: 4700, half: 150, run: 100, grav: 850, rough: 26,
  path: course([[6750, 4250, 370, 0], [560, 4200, 370, 0], [700, 3350, 290, 0], [2050, 3250, 300, 0], [2250, 2450, 280, 0], [800, 2200, 300, 0], [900, 1350, 280, 0], [2000, 1250, 280, 0], [1950, 480, 310, 0], [2450, 470, 0, 0], [3250, 600, 430, -120], [3050, 1850, 430, -210], [4350, 2000, 430, -240], [4300, 750, 430, -210], [5500, 500, 430, -150], [5700, 1600, 430, -50], [6000, 1640, 0, 0], [6600, 1700, 340, 0], [6500, 2650, 330, 0],
    [6150, 2638, 0, 12], [5120, 2602, 0, 232], [4990, 2598, 0, 246, { lip: 140 }], [4300, 2560, 0, 0], [3300, 2500, 300, 0], [3150, 3250, 300, 0], [6750, 3420, 370, 0]], [4200, 4250]),
  tuns: [{ a: [2450, 470, 0], b: [6000, 1640, 0], bury: true, look: 'terrier', r: [[0, 195], [.12, 150], [.3, 218], [.48, 142], [.68, 222], [.86, 146], [1, 172]] }],
  open: (x, z, y) => y > 200 && x > 4980 && x < 5070, wide: [], loops: [{ p: [5150, 4237], lat: -34 }],
  pads: [{ p: [5650, 4241], lat: -34 }, { p: [3700, 4226], lat: 62 }, { p: [1500, 2320], lat: 0 }, { p: [5700, 2622], lat: 0 }, { p: [4600, 3318], lat: -62 }],
  ramps: [{ p: [6070, 4244], lat: 72 }],
  bumpers: [{ p: [2230, 2500], lat: 212 }, { p: [6560, 2500], lat: -212 }],
  boxes: [[4450, 4231], [1350, 3300], [1500, 1295], [3900, 2536], [5600, 3366]],
  hazards: [{ p: [1750, 2366], lat: 84, r: 56, kind: 'water' }, { p: [3600, 3271], lat: -84, r: 56, kind: 'water' }, { p: [6550, 2100], lat: 60, r: 54, kind: 'water' }],
  props: [{ p: [3500, 2512], lat: 195, kind: 'ball' }, { p: [1250, 1318], lat: 195, kind: 'crate' }, { p: [6100, 3390], lat: 195, kind: 'cone' }, { p: [800, 4202], lat: 195, kind: 'crate' }, { p: [1150, 2260], lat: -195, kind: 'ball' }],
  arches: [[4600, 4233], [5300, 3353]],
  cuts: [
    { pts: [[1900, 4211], [1620, 4120], [1480, 3900], [1450, 3680], [1540, 3440], [1780, 3272]], cost: .5, slow: 1.3 },
    { pts: [[4250, 2555], [4080, 2680], [4020, 2850, 0], [4050, 2990, 44, 1], [4330, 3170], [4750, 3320]], cost: .5, slow: 1.2 },
  ],
  jets: [{ x: 4700, z: 3830, a0: 220, a1: 320, T: 5.6, len: 480 }],
  street: { x0: 2050, x1: 3450, walk: 190, from: 3860, fade: 130 }, hedge: 1,
};
/* Le parking, « la ville » : des rues à angle droit entre les immeubles, une rampe en colimaçon jusqu'au toit, un saut de toit en toit au-dessus de la rue, et le métro. */
const VILLE = {
  W: 7800, H: 5000, half: 150, run: 90, grav: 850, deck: 'beton', tar: 1, rough: 0, town: 1,
  path: course([[500, 450, 270, 0], [7300, 450, 270, 0], [7300, 1450, 240, 0], [6000, 1450, 240, 0], [6000, 2400, 240, 0], [7300, 2400, 240, 0], [7300, 2950, 0, -10], [7300, 4500, 480, -300], [6150, 4500, 520, -410], [5700, 3350, 480, -440], [4700, 3300, 480, -440], [4300, 4500, 520, -400], [3100, 4500, 560, -220], [1900, 4050, 620, -20], [500, 4500, 300, 0], [500, 3400, 270, 0], [2300, 3400, 0, 15],
    { arc: [2900, 3000, 400, 400, 90, -720], h: [45, 640], o: { sf: 'wood' } }, [3300, 2400, 0, 680], [3300, 1900, 300, 680], [2250, 1900, 0, 680], [2100, 1900, 0, 686, { lip: 490 }], [1550, 1900, 0, 470], [500, 1900, 270, 330], [500, 1250, 0, 140, { sf: 'dirt' }], [500, 760, 0, 20]], [2900, 450]),
  tuns: [{ a: [7300, 3050, -30], b: [1750, 4100, -20], bury: true, look: 'metro', r: [[0, 198], [.08, 180], [.2, 165], [.3, 208], [.42, 208], [.5, 160], [.6, 160], [.66, 200], [.74, 200], [.84, 158], [1, 186]], sta: [[.36, 440], [.7, 320]] }],
  open: (x, z, y) => y > 600 && x < 2190 && x > 2080 && z > 1700 && z < 2100, wide: [], loops: [{ p: [1650, 450], lat: -34 }],
  pads: [{ p: [1150, 450], lat: -34 }, { p: [5900, 450], lat: 62 }, { p: [6000, 1900], lat: 0 }, { p: [1100, 3400], lat: -62 }, { p: [2700, 1900], lat: 0 }],
  ramps: [{ p: [3500, 450], lat: 72 }],
  bumpers: [{ p: [7300, 1000], lat: -212 }],
  boxes: [[2350, 450], [6650, 1450], [6650, 2400], [500, 4000], [3300, 2450, 660], [500, 1500, 200]],
  hazards: [{ p: [6400, 1450], lat: 84, r: 58, kind: 'water' }, { p: [1700, 3400], lat: -84, r: 58, kind: 'water' }, { p: [6150, 450], lat: -84, r: 60, kind: 'water' }],
  props: [{ p: [6700, 450], lat: -195, kind: 'cone' }, { p: [6780, 450], lat: -195, kind: 'cone' }, { p: [6000, 2000], lat: 195, kind: 'barrel' }, { p: [900, 3400], lat: 195, kind: 'cone' }, { p: [500, 1000, 90], lat: -195, kind: 'tyre' }],
  arches: [[2600, 450], [7300, 2700]],
  cuts: [
    { pts: [[6250, 455], [6460, 560], [6570, 800, 0], [6590, 960, 46, 1], [6540, 1230], [6330, 1440]], cost: .5, slow: 1.4 },
    { pts: [[1330, 4240], [1220, 4040], [1210, 3800], [1330, 3560], [1620, 3405]], cost: .5, slow: 1.4 },
  ],
  street: { x0: 4150, x1: 5550, walk: 190, end: 1950 },
  blocs: [[-300, 1080, -900, 150, 'brique', 2], [1130, 2480, -900, 150, 'crepi', 2], [2530, 3930, -900, 150, 'verre', 3], [5770, 6980, -900, 150, 'crepi', 3, 0xf0d8c0], [7030, 8350, -900, 130, 'brique', 1],
    [7630, 8700, 190, 1480, 'verre', 3], [7630, 8700, 1530, 2900, 'crepi', 2, 0xd8e4ea], [7760, 8800, 2950, 4300, 'brique', 2],
    [6730, 7000, 750, 1150, 'crepi', 1], [6310, 7530, 1750, 2100, 'brique', 1], [4300, 5690, 2160, 2900, 'verre', 2], [4750, 5650, 3900, 4650, 'crepi', 1, 0xf3e2c8],
    [820, 2290, 750, 1330, 'brique', 1, 0xf2e6e0], [2340, 3930, 750, 1560, 'verre', 1], [2120, 3580, 1650, 2150, 'etage', 652], [3030, 3580, 2150, 2400, 'etage', 650], [1480, 1860, 1670, 2130, 'etage', 425],
    [-1100, 190, 200, 1600, 'crepi', 2], [-1100, 190, 1650, 3050, 'brique', 1], [-1100, 190, 3100, 4700, 'verre', 2], [-300, 1480, 4830, 5700, 'crepi', 1], [1530, 3000, 4830, 5700, 'brique', 1, 0xe8dcd4]],
};
/* La casse, « le grand huit » : une seule boucle qui se croise sur un pont de conteneurs, un saut juste après, le chien au milieu des piles, et un boyau d'épaves écrasées où l'on passe tout juste à deux. */
const HUIT = {
  W: 8300, H: 5000, half: 150, run: 110, grav: 850, ai: 1.02, rough: 34,
  path: course([[650, 600, 560, 0], [3800, 600, 950, 0], [4700, 2400, 0, 0], [5750, 4450, 950, 0], [7750, 4400, 760, 0], [7350, 2500, 1600, 0], [7700, 620, 760, 0], [5750, 560, 900, 30], [5082, 1739, 0, 300, { sf: 'wood' }], [4707, 2400, 0, 350], [4400, 2941, 0, 356], [4326, 3072, 0, 364, { lip: 236 }], [4310, 3100, 0, 232, { sf: 'dirt' }], [4150, 3385, 0, 128], [4000, 3650, 0, 40], [3650, 4400, 500, 0], [2500, 4350, 380, 0], [2450, 3450, 330, 0], [1500, 3250, 330, 0], [1450, 2450, 300, 0], [650, 2200, 330, 0]], [2300, 600]),
  tuns: [{ a: [6150, 4440, 0], b: [6350, 580, 10], bury: true, look: 'boyau', r: [[0, 200], [.15, 178], [.4, 148], [.58, 143], [.78, 172], [1, 195]] }],
  open: (x, z, y) => y > 320 && z > 2990 && z < 3090 && x > 4200 && x < 4500, wide: [], loops: [{ p: [1750, 600], lat: -34 }],
  pads: [{ p: [1300, 600], lat: -34 }, { p: [4250, 1500], lat: 0 }, { p: [5300, 1355], lat: 62 }, { p: [3000, 4372], lat: 0 }, { p: [650, 1600], lat: -62 }],
  ramps: [{ p: [2850, 600], lat: 0, big: true }],
  bumpers: [{ p: [4080, 950], lat: -212 }, { p: [720, 2100], lat: -212 }],
  boxes: [[2430, 600], [4480, 1960], [5050, 3080], [5150, 1620, 180], [3300, 4385], [1950, 3345], [650, 1250]],
  hazards: [{ p: [5250, 3470], lat: 84, r: 58, kind: 'water' }, { p: [650, 1850], lat: 84, r: 58, kind: 'water' }],
  props: [{ p: [2500, 600], lat: -205, kind: 'tyre' }, { p: [4350, 1700], lat: 205, kind: 'barrel' }, { p: [4950, 2890], lat: -200, kind: 'tyre' }, { p: [3900, 3900], lat: 205, kind: 'tyre' }, { p: [2470, 3900], lat: -200, kind: 'barrel' }, { p: [650, 1000], lat: -200, kind: 'crate' }],
  arches: [[2150, 600], [650, 1450]],
  cuts: [
    { pts: [[4050, 3550], [3780, 3700], [3400, 3790, 0], [3240, 3800, 46, 1], [2900, 3760], [2620, 3620], [2400, 3450]], cost: .5, slow: 1.2 },
    { pts: [[1465, 2750], [1590, 2500], [1640, 2150], [1560, 1750], [1440, 1350], [1480, 950], [1750, 690], [2150, 605]], cost: .75, slow: 1.6 },
  ],
  dog: { x: 3000, z: 4848, r: 418, wake: 900 }, grue: [4900, -140], flats: [[2480, 3520, 4420, 5300], [3500, 6200, -420, 160]],
  caisses: [[5111, 2193, 62.9, 1, 0, 420, 170], [4303, 2607, 62.9, 1, 1, 420, 170], [3420, 1420, 18, 2, 3], [5600, 2930, 62.9, 1, 2], [3300, 2120, 74, 1, 4]],
};
/* L'aire de jeux, « le grand toboggan » : on grimpe la colline d'herbe jusqu'à la cabane, on saute, et un tube de plastique de toutes les couleurs redescend en colimaçon, toujours plus serré, jusqu'au bac à sable. */
const TOBOGGAN = {
  W: 7600, H: 5000, half: 150, run: 115, grav: 850, rough: 40,
  path: course([[620, 4550, 430, 0], [6800, 4450, 430, 0], [7050, 3450, 380, 70], [5350, 3000, 350, 230], [5600, 2200, 330, 330], [6950, 2150, 400, 500], [6900, 560, 520, 780], [6300, 560, 0, 885, { sf: 'wood' }], [5850, 560, 0, 930], [5690, 560, 0, 938, { lip: 885 }], [5290, 560, 0, 885, { sf: 'slide' }], { arc: [3900, 1390, 830, 360, -90, -810], h: [872, 290] }, [2500, 1030, 520, 200], [2150, 2150, 480, 90], [1660, 2234, 0, 14, { sf: 'sand' }], [1500, 2250, 0, 2],
    [600, 2300, 360, 0], [700, 2900, 300, 0, { sf: 'dirt' }], [2500, 2850, 330, 0], [2900, 3600, 330, 0], [1500, 3640, 0, 0], [560, 3650, 330, 0]], [2600, 4540]),
  tuns: [{ a: [5250, 560, 884], b: [1700, 2230, 16], look: 'toboggan', r: [[0, 200], [.06, 186], [.6, 178], [1, 142]] }],
  open: (x, z, y) => y > 860 && x > 5670 && x < 5770 && z < 800, wide: [], loops: [],
  pads: [{ p: [3300, 4528], lat: -62 }, { p: [5950, 4466], lat: 62 }, { p: [6200, 3225], lat: 0 }, { p: [6250, 2176], lat: 0 }, { p: [1100, 2890], lat: 62 }, { p: [2250, 3623], lat: 0 }],
  ramps: [{ p: [1750, 4542], lat: 72 }],
  bumpers: [{ p: [7080, 3750], lat: -212 }, { p: [2850, 3200], lat: -212 }],
  boxes: [[3000, 4533], [6700, 3357], [6100, 2182], [6930, 1300], [1250, 2264], [1900, 2867], [1250, 3643]],
  hazards: [{ p: [6250, 4460], lat: -84, r: 58, kind: 'water' }, { p: [1500, 3640], lat: 84, r: 56, kind: 'water' }],
  props: [{ p: [2050, 4540], lat: -205, kind: 'ball' }, { p: [5600, 4472], lat: 205, kind: 'ball' }, { p: [6950, 3900], lat: -200, kind: 'cone' }, { p: [800, 2600], lat: 200, kind: 'ball' }, { p: [2650, 3000], lat: -200, kind: 'crate' }],
  arches: [[2850, 4536], [1700, 2873]],
  cuts: [
    { pts: [[1500, 3640], [1250, 3760], [1150, 3980, 0], [1150, 4130, 46, 1], [1290, 4420], [1600, 4540]], cost: .5, slow: 1.3 },
  ],
  street: { x0: 3900, x1: 5300, walk: 190, from: 3360 }, sandbox: { x0: 250, x1: 1640, z0: 1620, z1: 2640 }, flats: [[200, 1700, 1570, 2690], [1750, 3000, 3880, 4300]],
  cabane: { x0: 5800, x1: 6160, z: 560, y: 915 }, tour: { x: 2050, z: 4100, R: 150, h: 13, w: 1.05, hub: 31 }, bascules: [{ x: 2720, z: 4120, a: .5, hl: 170, h: 44, w: 42 }],
};
