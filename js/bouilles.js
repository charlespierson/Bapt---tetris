'use strict';
/* Les bouilles : la tête du joueur devient un bonhomme en pâte à modeler. On ne garde de la photo que les vrais yeux et la vraie bouche, agrandis ; le reste est pétri, gonflé, étiré.
   Elles vivent plus que les têtes normales : yeux qui sortent, langue, joues dans le vent, fou rire quand on éclate quelqu'un. */
/* Pour chaque bouille : eye, nose, mouth : grossissement ; out : écart des yeux ; pop : yeux bombés ; w, d : largeur et profondeur du menton (0) au crâne (1) ; sy : étirement au-dessus et au-dessous des yeux ; ears : oreilles ; jaw : ouverture de la mâchoire. */
const BOUILLES = {
  patate: { eye: 1.72, out: .75, pop: 1.3, nose: 1.75, noseZ: 1.5, mouth: 1.5, mdy: -.35, w: [1.34, 1.5, 1.22, 1, .86], d: [1.12, 1.16, 1.06, 1, .92], sy: [1.02, 1.1], ears: 1.55, jaw: 1.7, lump: .32 },
  yeux: { eye: 2.3, out: .95, pop: 3.1, nose: .95, noseZ: .3, mouth: 1.05, mdy: .5, w: [.74, .88, 1.3, 1.34, 1.2], d: [.9, .96, 1.08, 1.1, 1.06], sy: [1.1, .86], ears: 1.15, jaw: 1.9, lump: .2, uneven: .12 },
  gueule: { eye: 1.35, out: .5, pop: .9, nose: 1.3, noseZ: .8, mouth: 2.05, mdy: -.6, w: [1.5, 1.62, 1.26, .98, .84], d: [1.26, 1.26, 1.05, .98, .9], sy: [.86, 1.26], ears: 1.3, jaw: 2.1, lump: .22 },
  ballon: { eye: 1.3, out: -.25, pop: .8, nose: 1.1, noseZ: .5, mouth: .95, mdy: .55, w: [1.5, 1.74, 1.72, 1.56, 1.3], d: [1.3, 1.34, 1.3, 1.24, 1.12], sy: [1.02, .98], ears: .95, jaw: 1.6, lump: .08 },
  banane: { eye: 1.5, out: .1, pop: 1.1, nose: 1.95, noseZ: 2.6, mouth: 1.25, mdy: -1, w: [.78, .92, .94, .9, .78], d: [.98, .98, .96, .94, .88], sy: [1.34, 1.5], ears: 1.75, jaw: 1.8, lump: .16, arc: 2.6 },
};
const MUGS = ['patate', 'yeux', 'gueule', 'ballon', 'banane', 'normale'], goodMug = m => MUGS.includes(m) ? m : 'patate';
const EYE_L = [33, 133, 159, 145, 7, 163, 144, 153, 154, 155, 246, 161, 160, 158, 157, 173], EYE_R = [263, 362, 386, 374, 249, 390, 373, 380, 381, 382, 466, 388, 387, 385, 384, 398], MOUTH_A = [61, 291, 0, 17, 13, 14, 78, 308];
const mugMid = (P, L) => { const c = new THREE.Vector3(); for (const i of L) c.add(P[i]); return c.multiplyScalar(1 / L.length); }, mugCurve = (A, t) => { t = clamp(t, 0, 1) * (A.length - 1); const i = Math.min(A.length - 2, Math.floor(t)), k = t - i, e = k * k * (3 - 2 * k); return A[i] + (A[i + 1] - A[i]) * (.5 * k + .5 * e); };

/* Pétrit les points P de la tête (voir headGeo). Rend ce qu'il faut pour les grimaces, et de combien la tête s'allonge vers le bas. */
function mugWarp(P, mug, hat) {
  const B = BOUILLES[mug]; if (!B) return null; const a = mugMid(P, EYE_L), b = mugMid(P, EYE_R), m = mugMid(P, MOUTH_A), n = P[1].clone(), ew = Math.max(1.3, (P[33].distanceTo(P[133]) + P[263].distanceTo(P[362])) / 4), mw = P[61].distanceTo(P[291]) / 2, chin = P[152].y, ey = (a.y + b.y) / 2; let top = -99; for (const p of P) top = Math.max(top, p.y);
  const soft = hat === 'casque' ? .42 : hat && hat !== 'nu' && hat !== 'astro' ? 1 : 1, cap = hat && hat !== 'nu' && hat !== 'astro' ? 1 : 0, bump = d => d >= 1 ? 0 : (1 - d * d) * (1 - d * d), E = [], out = [], V = [];
  const un = B.uneven || 0, eyes = [[a, B.eye * (1 + un), -1], [b, B.eye * (1 - un), 1]];
  P.forEach((p, i) => {
    const x0 = p.x, y0 = p.y, front = sstep(-3.5, 1.5, p.z); let x = p.x, y = p.y, z = p.z;
    for (const [c, k, s] of eyes) { const d = Math.hypot((x0 - c.x) / ew, (y0 - c.y) / (ew * .8)), w = front * sstep(-.1, 1.5, x0 * s) * (d < 1 ? 1 : 1 - sstep(1, 2.2 + (k - 1) * .75, d)); if (w <= 0) continue; x += (x0 - c.x) * (k * .94 - 1) * w + s * B.out * w; y += (y0 - c.y) * (k * 1.22 - 1) * w;      // plus hauts que larges : ils ont l'air grands ouverts
      z += B.pop * w * Math.sqrt(Math.max(0, 1 - d * d / 2.6)); if (i < 468 && d < 2) E.push([i, s, x0 - c.x, y0 - c.y, 1 - sstep(.9, 2, d)]); }
    { const d = Math.hypot((x0 - n.x) / 1.75, (y0 - n.y - .2) / 1.7), w = front * (d < .7 ? 1 : 1 - sstep(.7, 1.75, d)); x += (x0 - n.x) * (B.nose - 1) * w; y += (y0 - n.y) * (B.nose - 1) * w * .9; z += B.noseZ * bump(d / 1.75) * front; }
    { const d = Math.hypot((x0 - m.x) / (mw * 1.15), (y0 - m.y) / (mw * .8)), w = front * (d < 1 ? 1 : 1 - sstep(1, 2.1, d)); x += (x0 - m.x) * (B.mouth - 1) * w; y += (y0 - m.y) * (B.mouth - 1) * w * .9 + B.mdy * w; z += (B.mouth - 1) * 1.1 * w; }
    /* la forme générale ; sous un couvre-chef, le haut du crâne garde sa taille */
    const t = clamp((y0 - chin + 1) / (top - chin + 1), 0, 1), hi = cap * sstep(ey + .6, ey + 3.4, y0), q = (1 - hi) * (hat === 'casque' ? soft : 1), W = 1 + (mugCurve(B.w, t) - 1) * q, D = 1 + (mugCurve(B.d, t) - 1) * q, L = 1 + ((y0 > ey ? B.sy[1] : B.sy[0]) - 1) * (y0 > ey && cap ? 0 : q);
    x *= W; z = -3 + (z + 3) * D; y = ey + (y - ey) * L; if (B.arc) { const u = (y - ey) / 9; z += B.arc * (Math.min(1.6, u * u) - .15) * (hi ? 1 - hi : 1); }
    const u = B.lump * q; if (u) { x += u * Math.sin(y * .62 + 1.3) * Math.sin(z * .5 + .4); z += u * Math.sin(x * .55 + y * .48); y += u * .6 * Math.sin(x * .6 + 2.1) * (y0 < ey ? 1 : 0); }
    p.set(x, y, z); { const c = Math.exp(-Math.pow((y0 - (m.y + n.y) / 2) / 2.6, 2)) * front * sstep(2, 5, Math.abs(x0)); if (c > .03) V.push([i, c, x0 < 0 ? -1 : 1, y0 * .9 + i % 3]); }
  });
  let low = 0; low = P[152].y - chin; return { B, E, V, low, a: mugMid(P, EYE_L), b: mugMid(P, EYE_R), mw: P[61].distanceTo(P[291]) / 2, pop: [0, 0], pv: [0, 0], vent: 0, tong: 0, t: 0, key: -1 };
}
/* Les grimaces, ajoutées à la pose de la bouche et des paupières. */
function mugPose(R, p) {
  const Z = R.zig; for (const [i, s, dx, dy, w] of Z.E) { const k = Z.pop[s < 0 ? 0 : 1]; if (Math.abs(k) < .01) continue; const j = i * 3, e = Z.B.eye * .42 * k * w; p[j] += dx * e; p[j + 1] += dy * e; p[j + 2] += 2.1 * k * w * Math.sqrt(Math.max(0, 1 - (dx * dx + dy * dy) / 9)); }
  if (Z.vent > .02) for (const [i, w, s, f] of Z.V) { const j = i * 3, q = Math.sin(Z.t * 34 + f) * .45; p[j] += s * (1.1 + q) * Z.vent * w; p[j + 2] -= (1.5 - q) * Z.vent * w; p[j + 1] += q * .5 * Z.vent * w; }
}
function mugLive(T, dt, want) {
  const Z = T.R.zig; Z.t += dt; const h = Math.min(dt, .033); for (const k of [0, 1]) { const w = (want.pop || 0) * (want.odd ? (k ? 1 : -.25) : 1); Z.pv[k] += ((w - Z.pop[k]) * 420 - Z.pv[k] * 15) * h; Z.pop[k] = clamp(Z.pop[k] + Z.pv[k] * h, -.5, 1.7); }
  const e = 1 - Math.exp(-dt * 12); Z.vent += ((want.vent || 0) - Z.vent) * e; Z.tong += ((want.tong || 0) - Z.tong) * e; const G = T.tong, v = Z.tong > .04 && T.open > .12; G.visible = v; if (!v) return;
  const A = T.R.geo.attributes.position, x = (A.getX(13) + A.getX(14)) / 2, y = A.getY(14), z = A.getZ(14), q = Math.min(1.3, Z.mw / 2.7); G.position.set(x, y + .25 * q, z - 1.1); G.scale.set(q * .9, q, q * (.25 + .95 * Z.tong)); G.rotation.set(.18 + .16 * Math.sin(Z.t * 9), .22 * Math.sin(Z.t * 6.3), .12 * Math.sin(Z.t * 7.7));
}
/* La langue : un boudin plat qui sort et retombe, avec son sillon. */
function tongueGeo() { return matCache.tongG || (matCache.tongG = shell(20, 16, (i, j, v) => { const a = i * TAU, L = 5.6 * j, w = 1.75 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, j - .55) / .45, 2.4))) * (1 - .1 * Math.sin(j * 3)), c = Math.cos(a), s = Math.sin(a), dip = s > 0 ? -.3 * Math.exp(-Math.pow(c * 3.2, 2)) * (1 - j * .5) : 0; v.set(c * w, s * .52 * Math.min(1, w) + dip - 2.5 * Math.pow(Math.max(0, j - .18), 1.7) * 1.35, L * (1 - .22 * j)); }, true)); }

/* La pâte : couleurs adoucies et un peu plus vives, traces de doigts ; les yeux et la bouche restent ceux de la photo. */
function clayTex(cv, H) {
  const W = CUT_W, h = ATLAS_H, x = cv.getContext('2d', { willReadFrequently: true }), I = x.getImageData(0, 0, W, h), d = I.data, n = W * h, L = [0, 1, 2].map(j => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = d[i * 4 + j]; return a; });
  const tmp = new Float32Array(n), box = (a, r) => { for (let v = 0; v < h; v++) { let s = 0; const o = v * W; for (let u = -r; u <= r; u++) s += a[o + clamp(u, 0, W - 1)]; for (let u = 0; u < W; u++) { tmp[o + u] = s / (2 * r + 1); s += a[o + Math.min(W - 1, u + r + 1)] - a[o + Math.max(0, u - r)]; } } for (let u = 0; u < W; u++) { let s = 0; for (let v = -r; v <= r; v++) s += tmp[clamp(v, 0, h - 1) * W + u]; for (let v = 0; v < h; v++) { a[v * W + u] = s / (2 * r + 1); s += tmp[Math.min(h - 1, v + r + 1) * W + u] - tmp[Math.max(0, v - r) * W + u]; } } };
  const src = L.map(a => a.slice()); for (const a of L) { box(a, 7); box(a, 5); }
  const G = H.G, mid = Q => { let X = 0, Y = 0; for (const i of Q) { X += G[i * 3]; Y += G[i * 3 + 1]; } return [X / Q.length, Y / Q.length]; }, dist = (i, j) => Math.hypot(G[i * 3] - G[j * 3], G[i * 3 + 1] - G[j * 3 + 1]), zones = [];
  for (const [Q, i, j, br] of [[EYE_L, 33, 133, [70, 63, 105, 66, 107]], [EYE_R, 263, 362, [300, 293, 334, 296, 336]]]) { const c = mid(Q), r = dist(i, j) / 2, b = mid(br), ang = Math.atan2(G[j * 3 + 1] - G[i * 3 + 1], G[j * 3] - G[i * 3]); zones.push([c[0], c[1], r * 1.34, r * .98, ang, 1]); zones.push([b[0], b[1], dist(br[0], br[4]) / 2 * 1.15, .62, Math.atan2(G[br[4] * 3 + 1] - G[br[0] * 3 + 1], G[br[4] * 3] - G[br[0] * 3]), .8]); }
  { const c = mid([61, 291, 0, 17]), r = dist(61, 291) / 2; zones.push([c[0], c[1], r * 1.16, dist(0, 17) / 2 + .42, Math.atan2(G[291 * 3 + 1] - G[61 * 3 + 1], G[291 * 3] - G[61 * 3]), 1]); }
  const sk = H.skin, hr = H.hair, nose = mid([1, 4, 5]), chk = [mid([50, 205]), mid([280, 425])];
  for (let v = 0; v < h; v++) for (let u = 0; u < W; u++) {
    const i = v * W + u, X = (u + .5) / CUT_K - CUT_X, Y = CUT_Y - (v + .5) / CUT_K, face = v < CUT_H; let keep = 0; if (face) for (const z of zones) { const c = Math.cos(z[4]), s = Math.sin(z[4]), a = X - z[0], b = Y - z[1], q = Math.hypot((a * c + b * s) / z[2], (b * c - a * s) / z[3]); if (q < 1.25) keep = Math.max(keep, z[5] * (1 - sstep(.86, 1.25, q))); }
    const r = L[0][i], g = L[1][i], b = L[2][i], ds = Math.hypot(r - sk[0], g - sk[1], b - sk[2]), dh = Math.hypot(r - hr[0], g - hr[1], b - hr[2]), hair = sstep(.5, .76, ds / (ds + dh + 1)), red = face ? Math.exp(-((X - nose[0]) ** 2 + (Y - nose[1]) ** 2) / 1.6) * .8 + (Math.exp(-((X - chk[0][0]) ** 2 + (Y - chk[0][1]) ** 2) / 3.4) + Math.exp(-((X - chk[1][0]) ** 2 + (Y - chk[1][1]) ** 2) / 3.4)) * .55 : 0, lum = .3 * r + .59 * g + .11 * b;
    for (let j = 0; j < 3; j++) { const low = [r, g, b][j], ref = sk[j] * (1 - hair) + hr[j] * hair; let c = low * .62 + ref * .38; c = lum + (c - lum) * (1.34 - .1 * hair); c = c * (1.07 - .04 * hair) + (src[j][i] - low) * (.1 + .34 * hair); c += red * (1 - hair) * [13, -13, -9][j]; d[i * 4 + j] = c * (1 - keep) + (src[j][i] * 1.03 + 3) * keep; }
  }
  x.putImageData(I, 0, 0);
  /* le relief de la pâte s'arrête autour des yeux et de la bouche */
  const c = document.createElement('canvas'); c.width = W; c.height = h; const q = c.getContext('2d'); q.drawImage(clayBump(), 0, 0, W, h); for (const z of zones) { q.save(); q.translate((z[0] + CUT_X) * CUT_K, (CUT_Y - z[1]) * CUT_K); q.rotate(-z[4]); q.scale(z[2] * CUT_K * 1.25, z[3] * CUT_K * 1.25); const g = q.createRadialGradient(0, 0, .7, 0, 0, 1); g.addColorStop(0, 'rgba(128,128,128,1)'); g.addColorStop(1, 'rgba(128,128,128,0)'); q.fillStyle = g; q.fillRect(-1, -1, 2, 2); q.restore(); } return c;
}
/* Traces de doigts et petits creux, pour la lumière. */
function clayBump() {
  if (matCache.clayB) return matCache.clayB; const cv = matCache.clayB = document.createElement('canvas'), W = cv.width = 512, H = cv.height = 512, x = cv.getContext('2d'); { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const X = R() * W, Y = R() * H, r = 18 + R() * 46, g = x.createRadialGradient(X, Y, 0, X, Y, r), dn = R() < .55; g.addColorStop(0, dn ? 'rgba(70,70,70,.5)' : 'rgba(186,186,186,.5)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); }
    for (let i = 0; i < 26; i++) { const X = R() * W, Y = R() * H, a0 = R() * 6, n = 7 + R() * 5 | 0; x.save(); x.translate(X, Y); x.rotate(a0); x.beginPath(); x.ellipse(0, 0, 15, 21, 0, 0, TAU); x.clip(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(60,60,60,.5)'; for (let k = 1; k < n; k++) { x.beginPath(); x.ellipse(2, 5, k * 2.9, k * 3.9, 0, 0, TAU); x.stroke(); } x.restore(); } } return cv;
}
Object.assign(TXT.fr, { mugL: 'Ma bouille', m_patate: 'Patate', m_yeux: 'Gros yeux', m_gueule: 'Grande bouche', m_ballon: 'Ballon', m_banane: 'Banane', m_normale: 'Normale' });
Object.assign(TXT.en, { mugL: 'My mug', m_patate: 'Potato', m_yeux: 'Bug eyes', m_gueule: 'Big mouth', m_ballon: 'Balloon', m_banane: 'Banana', m_normale: 'Normal' });
