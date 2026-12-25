'use strict';
/* Le circuit : un grand tracé large aux virages ouverts (lignes droites, S, trois boucles), trois raccourcis, barrières et éléments de piste.
   Le même tracé se joue dans quatre décors. */
const WW = 4400, WH = 2500, STEP = 1 / 120, TAU = Math.PI * 2, GRAV = 1300;
const CAR_HL = 47, CAR_HW = 35, AXLE = 30.4;     // forme de choc d'une voiture : un rectangle aux mesures du modèle affiché (demi-longueur, demi-largeur) ; AXLE = distance du centre aux essieux
const CAR_COLORS = [
  { fr: 'rouge', en: 'red', hex: 0xe5383b, css: '#e5383b' }, { fr: 'bleu', en: 'blue', hex: 0x2f6fed, css: '#2f6fed' },
  { fr: 'jaune', en: 'yellow', hex: 0xf6b40e, css: '#f6b40e' }, { fr: 'vert', en: 'green', hex: 0x2fb26a, css: '#2fb26a' },
];
const NEAR = { d: 0, i: 0 }, HIT = { m: 0, mainM: 0, mi: 0, d: 0, x: 0, z: 0, cut: -1, j: 0 };

function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Tracé principal, dans le sens des aiguilles d'une montre. Les éléments sont posés par coordonnées : ils s'accrochent
   au point le plus proche du tracé (lat = décalage vers la droite du pilote). */
const LAYOUT = {
  half: 150,
  pts: [
    [1000, 260], [1500, 260], [2000, 260], [2500, 260],                                                            // ligne droite du départ (looping)
    [2850, 300], [3180, 470], [3500, 520], [3800, 470], [3998, 552], [4080, 750],                                   // un S très ouvert, puis le virage vers le sud
    [4004, 934], [3820, 1010], [3700, 1010], [3516, 1086], [3440, 1270], [3440, 1350], [3516, 1534], [3700, 1610], [3820, 1610], [4004, 1686], [4080, 1870],   // boucle 1
    [3992, 2152], [3780, 2240], [3400, 2240],                                                                       // virage, tremplin
    [3000, 2240], [2816, 2164], [2740, 1980], [2740, 1740], [2740, 1500], [2664, 1316], [2480, 1240], [2380, 1240], [2196, 1316], [2120, 1500], [2120, 1740], [2120, 1980], [2044, 2164], [1860, 2240],   // boucle 2
    [1450, 2240], [1040, 2240], [620, 2240], [408, 2152],                                                           // ligne droite du bas, virage
    [320, 1910], [396, 1696], [580, 1620], [1000, 1620], [1420, 1620], [1604, 1544], [1680, 1360], [1680, 1230], [1680, 1100], [1604, 916], [1420, 840], [1000, 840], [580, 840], [396, 764], [320, 570],   // boucle 3
    [408, 348], [620, 260],
  ],
  wide: [{ p: [1640, 260], len: 560, extra: 66 }, { p: [1000, 2240], len: 320, extra: 40 }],
  /* Looping : on y entre par la voie de gauche, on en sort encore plus à gauche ; la voie de droite permet de passer à côté. */
  loops: [{ p: [1560, 260], lat: -34 }],
  pads: [{ p: [1250, 260], lat: -34 }, { p: [1000, 840], lat: 0 }],
  ramps: [{ p: [3560, 2240], w: 200 }],
  /* Peu d'obstacles, et tous sur les côtés : le milieu de la piste reste libre. */
  bumpers: [{ p: [1150, 2240], lat: -122 }, { p: [850, 2240], lat: 122 }],
  boxes: [[2500, 260], [3760, 1610], [1500, 2240], [1000, 1620]],
  hazards: [{ p: [3440, 1310], lat: 62, r: 48 }, { p: [2430, 1240], lat: -62, r: 48 }],
  props: [{ p: [3998, 552], lat: -112, kind: 'tyre' }, { p: [2740, 1700], lat: 110, kind: 'crate' }, { p: [2120, 1700], lat: -110, kind: 'barrel' }, { p: [1680, 1230], lat: 110, kind: 'crate' }, { p: [1100, 1620], lat: -110, kind: 'cone' }],
  /* Raccourcis : ils coupent tout droit à travers l'intérieur d'une boucle. cost = part de la jauge de boost consommée. */
  cuts: [
    { pts: [[4080, 720], [4080, 1920]], cost: .5 },
    { pts: [[3040, 2240], [1820, 2240]], cost: .75 },
    { pts: [[320, 1920], [320, 540]], cost: 1 },
  ],
};

const THEMES = [
  { key: 'sand', name: { fr: 'Bac à sable', en: 'Sandbox' }, deco: 'sand', grip: 9, style: 'dirt', haz: ['water', 'water', 'water'],
    theme: { outside: 0x8b6c47, frame: 0xa9773f, ground: '#ecd7a6', road: '#c9a56b', kerb: '#b98f55', kerbDark: '#8c6a3c', cut: '#a37f49', dust: 0xe6cf9c, blocks: [0xe5383b, 0x2f6fed, 0xf6b40e, 0x2fb26a], sky: 0x9fd4f5, skyG: .885 } },
  { key: 'garden', name: { fr: 'Jardin', en: 'Garden' }, deco: 'garden', grip: 10, style: 'dirt', haz: ['mud', 'water', 'mud'],
    theme: { outside: 0x478a41, frame: 0x8a5a2b, ground: '#7fbf6a', road: '#d4b78d', kerb: '#bf9c6f', kerbDark: '#7c5f3c', cut: '#9c7f55', dust: 0xd8c19a, blocks: [0xf4f1ea, 0xc8643c], sky: 0xa9dcf7, skyG: .8 } },
  { key: 'dirt', name: { fr: 'Piste de terre', en: 'Dirt track' }, deco: 'dirt', grip: 9.5, style: 'dirt', haz: ['mud', 'mud', 'water'],
    theme: { outside: 0x7a4f2e, frame: 0x4a2f1a, ground: '#c98a55', road: '#7a4f30', kerb: '#6f4829', kerbDark: '#3f2714', cut: '#5a3a22', dust: 0xb98660, blocks: [0xe23b3b, 0xf6f4ee], sky: 0xf1cfa5, skyG: .93, sun: 0xffc998, sunI: .66, hemi: 0xffe6d8, hemiG: 0xa97a5a, hemiI: .78, spriteTint: 0xfff0e2 } },
  { key: 'parking', name: { fr: 'Parking', en: 'Car park' }, deco: 'parking', grip: 11.5, style: 'asphalt', haz: ['oil', 'oil', 'oil'],
    theme: { outside: 0x33373f, frame: 0xf2c230, ground: '#4b5059', road: '#6a707a', kerb: '#d8d8d2', kerbDark: '#2a2c31', cut: '#3a3e47', dust: 0xc9ccd2, blocks: [0xff7a1a, 0xf6f4ee], sky: 0x9fb2c6, skyG: .925, sun: 0xffc4a0, sunI: .6, hemi: 0xf0e2ff, hemiG: 0x77698a, hemiI: .84, spriteTint: 0xf4e8f6 } },
];

function nearestOn(tr, x, z) {
  let b = 1e18, bi = 0; const sx = tr.sx, sz = tr.sz, n = tr.N;
  for (let i = 0; i < n; i++) { const dx = sx[i] - x, dz = sz[i] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
  NEAR.d = Math.sqrt(b); NEAR.i = bi; return NEAR;
}
/* Où est-on par rapport à la surface roulable (piste + raccourcis) ? m < 0 : dedans, à |m| du bord ; m > 0 : dehors.
   x, z = le point du tracé le plus proche ; cut = numéro du raccourci si c'est lui le plus proche, sinon -1 ;
   mainM et mi = marge et point le plus proche pour la piste seule. */
function trackHit(tr, x, z, near) {
  if (near === undefined) nearestOn(tr, x, z);
  else {                                         // on connaît déjà un point de piste tout proche : on ne cherche qu'autour de lui
    let b = 1e18, bi = near; const n = tr.N; for (let k = -14; k <= 14; k++) { const i = (near + k + n) % n, dx = tr.sx[i] - x, dz = tr.sz[i] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
    NEAR.d = Math.sqrt(b); NEAR.i = bi;
  }
  HIT.m = HIT.mainM = NEAR.d - tr.half[NEAR.i]; HIT.d = NEAR.d; HIT.x = tr.sx[NEAR.i]; HIT.z = tr.sz[NEAR.i]; HIT.cut = -1; HIT.j = HIT.mi = NEAR.i;
  for (const c of tr.cuts) {
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
    let b = 1e18, bj = 0; for (let j = 0; j < c.M; j++) { const dx = c.sx[j] - x, dz = c.sz[j] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    const d = Math.sqrt(b), m = d - c.half;
    if (m < HIT.m) { HIT.m = m; HIT.d = d; HIT.x = c.sx[bj]; HIT.z = c.sz[bj]; HIT.cut = c.k; HIT.j = bj; }
  }
  return HIT;
}

/* Point d'un looping : th de 0 à 2π ; la boucle monte devant l'entrée, redescend derrière, et se décale sur le côté.
   Avant 0 et après 2π, on est sur le sol, dans l'axe de l'entrée ou de la sortie. */
function loopPoint(L, th, lat, out) {
  const t = Math.max(0, Math.min(TAU, th)), e = (t - Math.sin(t)) / TAU, al = L.R * (Math.sin(t) + th - t) + L.adv * e, la = L.shift * e + lat;
  out.x = L.x + L.ca * al - L.sa * la; out.y = L.R * (1 - Math.cos(t)); out.z = L.z + L.sa * al + L.ca * la; return out;
}
/* Longueur de bande parcourue pour une unité de th. */
function loopPace(L, th) {
  const c = Math.cos(Math.max(0, Math.min(TAU, th))), k = (1 - c) / TAU; return Math.hypot(L.R * c + L.adv * k, L.R * Math.sqrt(Math.max(0, 1 - c * c)), L.shift * k);
}
/* Posture d'une voiture dans le looping : ses deux essieux reposent sur la bande, le centre est au milieu des deux.
   (x, y, z) = position ; f = vers l'avant ; u = vers le haut de la voiture. */
const LPA = { x: 0, y: 0, z: 0 }, LPB = { x: 0, y: 0, z: 0 };
function loopPose(L, th, lat, o) {
  const d = AXLE / loopPace(L, th); loopPoint(L, th + d, lat, LPA); loopPoint(L, th - d, lat, LPB);
  let fx = LPA.x - LPB.x, fy = LPA.y - LPB.y, fz = LPA.z - LPB.z;
  // la bande se décale sur le côté : la voiture reste presque droite sur elle (sinon deux roues en diagonale s'y enfonceraient)
  const side = (-fx * L.sa + fz * L.ca) * .85; fx += L.sa * side; fz -= L.ca * side; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  // le haut est perpendiculaire à l'avant et à la largeur de la bande (qui reste horizontale)
  let ux = -fy * L.ca, uy = fx * L.ca + fz * L.sa, uz = -fy * L.sa; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  const up = 1.7 - Math.cos(th) * 1.1;           // au sommet, la courbe est plus serrée : il faut décoller un peu plus la caisse
  o.x = (LPA.x + LPB.x) / 2 + ux * up; o.y = (LPA.y + LPB.y) / 2 + uy * up; o.z = (LPA.z + LPB.z) / 2 + uz * up;
  o.fx = fx; o.fy = fy; o.fz = fz; o.ux = ux; o.uy = uy; o.uz = uz; return o;
}

function buildTrack(def, index) {
  const P = LAYOUT.pts, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 16; k++) {
      const t = k / 16, t2 = t * t, t3 = t2 * t, pt = [0, 0];
      for (let c = 0; c < 2; c++) pt[c] = 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      raw.push(pt);
    }
  }
  const m = raw.length, cum = [0];
  for (let i = 0; i < m; i++) { const a = raw[i], b = raw[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[m], N = Math.round(L / 8), step = L / N;
  const sx = new Float32Array(N), sz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), half = new Float32Array(N).fill(LAYOUT.half);
  let seg = 0;
  for (let i = 0; i < N; i++) {
    const d = i * step; while (cum[seg + 1] < d) seg++;
    const f = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1), a = raw[seg], b = raw[(seg + 1) % m];
    sx[i] = a[0] + (b[0] - a[0]) * f; sz[i] = a[1] + (b[1] - a[1]) * f;
  }
  for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, q = (i + 1) % N, dx = sx[q] - sx[p], dz = sz[q] - sz[p], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
  const tr = { def, index, N, L, sx, sz, tx, tz, half, cuts: [] };
  const at = (p, lat) => { nearestOn(tr, p[0], p[1]); const i = NEAR.i, ca = tx[i], sa = tz[i]; lat = lat || 0; return { i, lat, x: sx[i] - sa * lat, z: sz[i] + ca * lat, a: Math.atan2(sa, ca), ca, sa }; };
  tr.at = at;
  for (const w of LAYOUT.wide) { const c = at(w.p).i, k = Math.round(w.len / 8); for (let d = -k; d <= k; d++) half[((c + d) % N + N) % N] += w.extra * .5 * (1 + Math.cos(Math.PI * d / k)); }

  // raccourcis : une ligne brisée rééchantillonnée ; g0..g1 = la partie située hors de la piste principale
  tr.cuts = LAYOUT.cuts.map((c, k) => {
    const pts = []; for (let s = 0; s < c.pts.length - 1; s++) { const a = c.pts[s], b = c.pts[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.max(1, Math.round(len / 8)); for (let j = s ? 1 : 0; j <= q; j++) pts.push([a[0] + (b[0] - a[0]) * j / q, a[1] + (b[1] - a[1]) * j / q]); }
    const M = pts.length, cu = { k, cost: c.cost, half: 102, M, sx: new Float32Array(M), sz: new Float32Array(M), tx: new Float32Array(M), tz: new Float32Array(M), g0: -1, g1: -1 };
    for (let j = 0; j < M; j++) { cu.sx[j] = pts[j][0]; cu.sz[j] = pts[j][1]; }
    for (let j = 0; j < M; j++) { const p = Math.max(0, j - 1), q = Math.min(M - 1, j + 1), dx = cu.sx[q] - cu.sx[p], dz = cu.sz[q] - cu.sz[p], l = Math.hypot(dx, dz) || 1; cu.tx[j] = dx / l; cu.tz[j] = dz / l; }
    cu.iA = at(c.pts[0]).i; cu.iB = at(c.pts[c.pts.length - 1]).i;
    for (let j = 0; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j]); if (NEAR.d > half[NEAR.i] + 6) { if (cu.g0 < 0) cu.g0 = j; cu.g1 = j; } }
    cu.x0 = Math.min(cu.sx[0], cu.sx[M - 1]) - 160; cu.x1 = Math.max(cu.sx[0], cu.sx[M - 1]) + 160; cu.z0 = Math.min(cu.sz[0], cu.sz[M - 1]) - 160; cu.z1 = Math.max(cu.sz[0], cu.sz[M - 1]) + 160;
    return cu;
  });

  tr.ramps = LAYOUT.ramps.map(r => { const q = at(r.p, r.lat); return Object.assign(q, { w: 2 * half[q.i] + 4, len: 72, h: 24 }); });   // un tremplin occupe toute la largeur : on ne peut pas le prendre à moitié
  tr.pads = LAYOUT.pads.map(r => Object.assign(at(r.p, r.lat), { w: 70, len: 84 }));
  tr.bumpers = LAYOUT.bumpers.map(r => Object.assign(at(r.p, r.lat), { r: 29.5, pulse: 0 }));
  tr.loops = LAYOUT.loops.map(r => Object.assign(at(r.p, r.lat), { R: 110, hw: 50, shift: -122, adv: 60, bypass: 114 }));
  // volumes solides (rectangles au sol) : le pied du looping, et le garde-corps qui mène à son entrée
  tr.solids = [];
  const solid = (L, u0, w0, u1, w1, hw, rail) => {
    const du = u1 - u0, dw = w1 - w0, len = Math.hypot(du, dw), u = (u0 + u1) / 2, w = (w0 + w1) / 2, a = L.a + Math.atan2(dw, du);
    const s = { x: L.x + L.ca * u - L.sa * w, z: L.z + L.sa * u + L.ca * w, a, c: Math.cos(a), s: Math.sin(a), hl: len / 2, hw, rail: !!rail }; tr.solids.push(s);
  };
  for (const L of tr.loops) {
    solid(L, 3, 0, L.R * .94, 0, L.hw + 3); solid(L, L.adv - L.R * .9, L.shift, L.adv - 3, L.shift, L.hw + 3);
    const left = -(half[(L.i - 42 + N) % N] + 6) - L.lat; solid(L, -340, left, -70, -L.hw - 10, 5.5, true); solid(L, -70, -L.hw - 10, L.adv, -L.hw - 10, 5.5, true);
  }
  tr.hazards = LAYOUT.hazards.map((r, k) => Object.assign(at(r.p, r.lat), { r: r.r, kind: def.haz[k % def.haz.length] }));
  tr.propSpots = LAYOUT.props.map(r => Object.assign(at(r.p, r.lat), { kind: r.kind }));
  tr.boxSpots = []; for (const p of LAYOUT.boxes) for (const lat of [-80, 0, 80]) tr.boxSpots.push(at(p, lat));
  tr.obst = tr.bumpers.map(b => ({ i: b.i, lat: b.lat })).concat(tr.hazards.map(h => ({ i: h.i, lat: h.lat })));
  tr.grid = slot => { const i = N - 9 - 13 * (slot >> 1), lat = (slot % 2 ? 1 : -1) * 58; return { i, x: sx[i] - tz[i] * lat, z: sz[i] + tx[i] * lat, a: Math.atan2(tz[i], tx[i]) }; };

  // barrières : des blocs le long des bords de la piste et des raccourcis, sauf là où deux portions se rejoignent
  tr.blocks = [];
  const edge = (ex, ez, etx, etz, hw, cnt, closed) => {
    for (const s of [-1, 1]) {
      let last = null, first = false;
      for (let i = 0; i <= (closed ? cnt : cnt - 1); i++) {
        const j = i % cnt, w = (typeof hw === 'number' ? hw : hw[j]) + 8, px = ex[j] - etz[j] * s * w, pz = ez[j] + etx[j] * s * w;
        if (trackHit(tr, px, pz).m < 6 || px < 12 || px > WW - 12 || pz < 12 || pz > WH - 12) { if (last && tr.blocks.length) tr.blocks[tr.blocks.length - 1].end = true; last = null; first = true; continue; }
        if (!last) { last = [px, pz]; continue; }
        const dx = px - last[0], dz = pz - last[1], d = Math.hypot(dx, dz);
        if (d >= 26) { tr.blocks.push({ x: (px + last[0]) / 2, z: (pz + last[1]) / 2, a: Math.atan2(dz, dx), len: d, alive: true, end: first }); last = [px, pz]; first = false; }
      }
    }
  };
  edge(sx, sz, tx, tz, half, N, true);
  for (const cu of tr.cuts) edge(cu.sx, cu.sz, cu.tx, cu.tz, cu.half, cu.M, false);
  tr.ends = tr.blocks.filter(b => b.end);         // les bouts de barrière forment des coins : ils sont testés un par un
  for (const s of tr.solids) if (s.rail) { const n = Math.max(1, Math.round(2 * s.hl / 28)), l = 2 * s.hl / n; for (let k = 0; k < n; k++) { const d = -s.hl + (k + .5) * l; tr.blocks.push({ x: s.x + s.c * d, z: s.z + s.s * d, a: s.a, len: l, alive: true, fixed: true }); } }
  return tr;
}
const TRACKS = THEMES.map(buildTrack);
