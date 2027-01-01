'use strict';
/* Les circuits : un tracé par monde. LAYOUT : le canyon ; BEACH : la plage ; GARDEN : le jardin ; CITY : le parking ; ARENA : l'arène. PARK : l'aire de jeux, un tracé en relief
   (spirale en bois, toboggan, bac à sable, tourniquet, pont, planche à bascule) avec ses propres obstacles. */
const STEP = 1 / 120, TAU = Math.PI * 2, GRAV = 1300;
let WW = 12900, WH = 2900;                      // dimensions du terrain affiché : chaque circuit a les siennes (tr.W, tr.H), posées par loadTrackWorld
const CAR_HL = 47, CAR_HW = 35, AXLE = 30.4;     // forme de choc d'une voiture : un rectangle aux mesures du modèle affiché (demi-longueur, demi-largeur) ; AXLE = distance du centre aux essieux
const CAR_COLORS = [
  { fr: 'rouge', en: 'red', hex: 0xe5383b, css: '#e5383b' }, { fr: 'bleu', en: 'blue', hex: 0x2f6fed, css: '#2f6fed' },
  { fr: 'jaune', en: 'yellow', hex: 0xf6b40e, css: '#f6b40e' }, { fr: 'vert', en: 'green', hex: 0x2fb26a, css: '#2fb26a' },
  { fr: 'orange', en: 'orange', hex: 0xff7a12, css: '#ff7a12' }, { fr: 'violet', en: 'purple', hex: 0x8a46ea, css: '#8a46ea' }, { fr: 'rose', en: 'pink', hex: 0xff62b0, css: '#ff62b0' }, { fr: 'turquoise', en: 'turquoise', hex: 0x14bfc6, css: '#14bfc6' },      // les quatre dernières ne servent que dans l'arène, où l'on peut être huit
];
/* Canalisation : un tuyau de béton rond que la piste traverse. R = rayon, half = demi-largeur où l'on roule (au-delà, la paroi devient trop raide), lip = longueur de l'évasement à chaque bout. */
const PIPE = { R: 195, half: 168, lip: 130 };
function pipeDip(lat, R) { R = R || PIPE.R; const a = Math.min(Math.abs(lat), R - 4); return R - Math.sqrt(R * R - a * a); }
const pipeHalf = R => R * PIPE.half / PIPE.R;
const GRAND = { len: 206, h: 50, w: 300 };           // grand tremplin : toute la largeur de la route
const TREMPLIN = { len: 124, h: 30, w: 172, soft: true };     // tremplin en bois posé sur la moitié de la route : on le prend, ou on passe à côté
const SURF = { dirt: 0, wood: 1, slide: 2, sand: 3 };   // nature du sol, point par point (circuits en relief)
const HAND_R = 100;   // HAND_R : rayon de la main géante
const NEAR = { d: 0, i: 0 }, HIT = { m: 0, mainM: 0, mi: 0, d: 0, x: 0, z: 0, cut: -1, j: 0 };

function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Un arc de cercle : centre, rayon, angles en degrés (0 = à droite, 90 = en bas), n = nombre de points après le premier. */
function arc(cx, cz, r, a0, a1, n) { const out = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return out; }

/* Chaque point : [x, z, hauteur, nature du sol, demi-largeur] ; ce qui n'est pas écrit garde la valeur du point précédent.
   half = demi-largeur de la route ; run = largeur de la bande de gravier de chaque côté, avant le mur (réduite toute seule là où la place manque, et sur les ponts).
   Les éléments sont posés par coordonnées : ils s'accrochent au point le plus proche du tracé (lat = décalage vers la droite du pilote). La route est libre : ce qui peut gêner est dans le gravier, au bord.
   Raccourcis (cuts) : cost = part de la jauge de boost consommée ; avec moins que ça, on y roule moins vite. slow = freinage quand la jauge est vide, réglé pour qu'on n'y perde jamais beaucoup.
   Les tracés des six circuits sont dans traces.js ; ici, les trois arènes et la fabrication. */


/* Les arènes : un ovale de sable de 4 300 sur 2 500 entouré de gradins. On n'y tourne pas, on s'y rentre dedans : le tracé est une boucle parallèle au mur, si large (half) que tout l'ovale est couvert. */
const ARENA = (() => {
  const cx = WW / 2, cz = 1450, rx = 2150, rz = 1250, half = 640, pts = []; for (let k = 0; k < 40; k++) { const t = k / 40 * TAU, c = Math.cos(t), s = Math.sin(t), l = Math.hypot(c / rx, s / rz); pts.push([cx + rx * c - c / rx / l * half, cz + rz * s - s / rz / l * half]); }
  const at = (dx, dz, o) => Object.assign({ p: [cx + dx, cz + dz], lat: 'abs' }, o), two = (dx, dz, o, a) => [at(dx, dz, o), at(-dx, -dz, Object.assign({}, o, a !== undefined ? { a: a + 180 } : {}))];      // deux éléments symétriques par rapport au centre
  return {
    arena: true, half, run: 0, cx, cz, rx, rz, pts, wide: [], loops: [], cuts: [], hazards: [], arches: [], boxLat: [0],
    pads: [...two(700, 930, { a: 180 }, 180), ...two(-700, 930, { a: 180 }, 180), ...two(1880, -150, { a: 90 }, 90), ...two(430, 330, { a: -145 }, -145)],
    ramps: [], humps: [...two(0, -860, { R: 235, h: 60 }), ...two(1180, 520, { R: 205, h: 50 }), ...two(1180, -520, { R: 205, h: 50 }), ...two(560, 0, { R: 185, h: 42 })],      // bosses de terre : rondes, on les prend dans tous les sens
    bumpers: [at(0, 0, { r: 122, statue: true }), ...two(820, 470, { r: 41, h: 230 }), ...two(820, -470, { r: 41, h: 160 }), ...two(1520, 0, { r: 41, h: 205 }), ...two(330, 640, { r: 41, h: 120 }), ...two(1500, 620, { r: 41, h: 260 })],
    boxes: [[0, 520], [0, -520], [1000, 0], [-1000, 0], [1300, 760], [-1300, -760], [1300, -760], [-1300, 760], [1800, 250], [-1800, -250], [560, 950], [-560, -950]].map(q => [cx + q[0], cz + q[1]]),
    props: [...two(1700, 420, { kind: 'barrel' }), ...two(300, -1060, { kind: 'barrel' }), ...two(640, 700, { kind: 'barrel' }), ...two(1120, 260, { kind: 'crate' }), ...two(1060, 300, { kind: 'crate' }), ...two(420, -760, { kind: 'crate' }),
      ...two(1950, 60, { kind: 'amphora' }), ...two(1950, 110, { kind: 'amphora' }), ...two(980, -940, { kind: 'amphora' }), ...two(930, -965, { kind: 'amphora' }), ...two(1035, -920, { kind: 'amphora' }), ...two(350, 960, { kind: 'tyre' }), ...two(1350, -330, { kind: 'tyre' }), ...two(620, -230, { kind: 'ball' })],
  };
})();
/* Les salles : la patinoire et les autotamponneuses. Un rectangle aux coins arrondis (round = rayon des coins) ; comme pour l'ovale, le tracé est une boucle parallèle au bord, si large que tout le sol est couvert. coin : arrondi du tracé lui-même. */
const salle = (rx, rz, half, coin, o) => {
  const cx = WW / 2, cz = 1450, hx = rx - half - coin, hz = rz - half - coin, n = coin > 100 ? 4 : 2, pts = [], C = [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]], on = (q, a) => [cx + C[q % 4][0] + Math.cos(a) * coin, cz + C[q % 4][1] + Math.sin(a) * coin];
  for (let q = 0; q < 4; q++) { for (let k = 0; k <= n; k++) pts.push(on(q, (q + k / n) * Math.PI / 2)); const a = on(q, (q + 1) * Math.PI / 2), b = on(q + 1, (q + 1) * Math.PI / 2), m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 230)); for (let k = 1; k < m; k++) pts.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); }
  return Object.assign({ arena: true, bare: true, round: half + coin, half, run: 0, cx, cz, rx, rz, pts, wide: [], loops: [], cuts: [], hazards: [], arches: [], boxLat: [0], pads: [], ramps: [], humps: [], bumpers: [], props: [] }, o(cx, cz, (dx, dz, q) => Object.assign({ p: [cx + dx, cz + dz], lat: 'abs' }, q)));
};
/* La patinoire : rien au milieu, la glace et les autres. Quelques palets géants à pousser. */
const ICE = salle(2150, 1200, 640, 260, (cx, cz, at) => ({
  boxes: [[0, 0], [650, 520], [-650, 520], [650, -520], [-650, -520], [1300, 0], [-1300, 0], [1500, 700], [-1500, 700], [1500, -700], [-1500, -700]].map(q => [cx + q[0], cz + q[1]]),
  props: [[350, 260], [-350, -260], [1000, -420], [-1000, 420]].map(q => at(q[0], q[1], { kind: 'puck' })),
}));
/* Les autotamponneuses : un plancher d'acier bordé de caoutchouc (bounce : tout rebondit davantage), et cinq autos qui tournent toutes seules, chacune dans sa zone (salles.js, autoAt). */
const DODGEM = salle(1750, 1000, 520, 40, (cx, cz, at) => ({
  bounce: .5, bumpers: [0, 1, 2, 3, 4].map(k => at((k - 2) * 600, 0, { r: 78, auto: k })),
  pads: [[900, 830, 180], [-900, -830, 0], [1560, -420, 90], [-1560, 420, -90]].map(q => at(q[0], q[1], { a: q[2] })),
  boxes: [[300, 0], [-300, 0], [900, 0], [-900, 0], [1500, 700], [-1500, 700], [1500, -700], [-1500, -700], [0, 860], [0, -860]].map(q => [cx + q[0], cz + q[1]]),
  props: [[300, 780, 'tyre'], [-300, -780, 'tyre'], [1200, -780, 'tyre'], [-1200, 780, 'tyre'], [300, -420, 'ball'], [-300, 420, 'ball']].map(q => at(q[0], q[1], { kind: q[2] })),
}));



const THEMES = [
  { key: 'sand', name: { fr: 'Plage', en: 'Beach' }, deco: 'sand', grip: 9, style: 'dirt', haz: ['water', 'water', 'water'], layout: CORNICHE,
    theme: { outside: 0x8b6c47, frame: 0xa9773f, ground: '#ecd7a6', road: '#c9a56b', kerb: '#b98f55', kerbDark: '#8c6a3c', cut: '#a37f49', run: 0xffe9c4, dust: 0xe6cf9c, blocks: [0xe5383b, 0x2f6fed, 0xf6b40e, 0x2fb26a], sky: 0x9fd4f5 } },
  { key: 'garden', name: { fr: 'Jardin', en: 'Garden' }, deco: 'garden', grip: 10, style: 'dirt', haz: ['water', 'water', 'water'], layout: LABY,
    theme: { outside: 0x478a41, frame: 0x8a5a2b, ground: '#7fbf6a', road: '#d4b78d', kerb: '#bf9c6f', kerbDark: '#7c5f3c', cut: '#9c7f55', dust: 0xd8c19a, blocks: [0xf4f1ea, 0xc8643c], sky: 0xa9dcf7 } },
  { key: 'dirt', name: { fr: 'Canyon', en: 'Canyon' }, deco: 'dirt', grip: 9.5, style: 'dirt', haz: ['water', 'water', 'water'], layout: COL,
    theme: { outside: 0x7a4f2e, frame: 0x4a2f1a, ground: '#c98a55', road: '#7a4f30', kerb: '#6f4829', kerbDark: '#3f2714', cut: '#5a3a22', run: 0xe2b48c, dust: 0xb98660, blocks: [0xe23b3b, 0xf6f4ee], sky: 0xf1cfa5, spriteTint: 0xfff0e2 } },
  { key: 'parking', name: { fr: 'Parking', en: 'Car park' }, deco: 'parking', grip: 11.5, style: 'asphalt', haz: ['water', 'water', 'water'], layout: VILLE,
    theme: { outside: 0x33373f, frame: 0xf2c230, ground: '#4b5059', road: '#6a707a', kerb: '#d8d8d2', kerbDark: '#2a2c31', cut: '#3a3e47', run: 0xbfc3cd, dust: 0xc9ccd2, blocks: [0xff7a1a, 0xf6f4ee], sky: 0x9fb2c6, spriteTint: 0xf4e8f6 } },
  { key: 'park', name: { fr: 'Aire de jeux', en: 'Playground' }, deco: 'park', grip: 9.5, style: 'park', haz: ['water', 'water', 'water'], layout: TOBOGGAN, extra: ['sand', 'wood'],
    theme: { outside: 0x4f8a35, frame: 0x8a5a2b, ground: '#5c9a3c', road: '#a57a4e', kerb: '#8d6a43', kerbDark: '#5d4529', cut: '#7d5c39', dust: 0xcfa878, blocks: [0xa9764a, 0x96663d, 0xb98656, 0x8a5c36], sky: 0x9fcdf2, groundTint: 0xe9dfd2 } },
  { key: 'arena', name: { fr: 'Arènes de Nîmes', en: 'Nîmes Arena' }, deco: 'arena', grip: 9.8, style: 'sand', haz: [], layout: ARENA,
    theme: { outside: 0xa98f6a, frame: 0x7d1a26, ground: '#a99a80', road: '#a88b66', kerb: '#e9dcc0', kerbDark: '#7d1a26', cut: '#8d7350', dust: 0xc9a878, blocks: [0x7a2420, 0x6e201d, 0x842a25, 0x73231f, 0x7f2622], sky: 0x9cc3e4 } },
  { key: 'casse', name: { fr: 'Casse auto', en: 'Scrapyard' }, deco: 'casse', grip: 9.6, style: 'dirt', haz: ['water', 'water', 'water'], layout: HUIT,
    theme: { outside: 0x5b4a3c, frame: 0x3a2f28, ground: '#8a7763', road: '#6f5f50', kerb: '#5d4d40', kerbDark: '#2f2620', cut: '#4c4036', run: 0xc9bba9, dust: 0xa8927a, blocks: [0xb5532e, 0x3e6b8c, 0xc9a23a, 0x8a8f94], sky: 0xc9b9a4, spriteTint: 0xf2e6d8 } },
  { key: 'glace', name: { fr: 'Patinoire', en: 'Ice rink' }, info: { fr: 'Sur la glace, tout glisse : tourne tôt, et lève le pied avant le bord.', en: 'Everything slides on ice: turn early, and lift off before the boards.' }, deco: 'glace', salle: 'glace', soil: 'glace', glide: [.7, .45, .5], grip: 2.5, style: 'asphalt', haz: [], layout: ICE,
    theme: { outside: 0x20242c, frame: 0x24508c, ground: '#22262e', road: '#e8f0f4', kerb: '#f2f4f5', kerbDark: '#24508c', cut: '#dfe8ee', dust: 0xf1f7fb, blocks: [0xf2f4f5], sky: 0x1a1e26 } },
  { key: 'tampon', name: { fr: 'Autotamponneuses', en: 'Bumper cars' }, info: { fr: 'Ici tout rebondit : les bords, les voitures, et les cinq autos qui tournent toutes seules.', en: 'Everything bounces here: the edges, the cars, and the five bumper cars that drive themselves.' }, deco: 'tampon', salle: 'tampon', soil: 'acier', lamp: .8, grip: 6.4, style: 'asphalt', haz: [], layout: DODGEM,
    theme: { outside: 0x2c2622, frame: 0x7d1a26, ground: '#3a332d', road: '#4a4643', kerb: '#55524e', kerbDark: '#1c1a19', cut: '#4a4643', dust: 0xcfc6b8, blocks: [0x2a2a2c], sky: 0x0d1626 } },
];
const ARENA_I = 5, ARENAS = [5, 7, 8], isArena = i => ARENAS.includes(i), TRACK_ORDER = [4, 0, 1, 2, 3, 6];              // ordre d'affichage dans le menu : l'aire de jeux d'abord

/* Le point du tracé le plus proche. Avec y, on tient compte de la hauteur : là où la piste passe au-dessus d'elle-même, on trouve le bon étage. NEAR.d est toujours la distance à plat. */
function nearestOn(tr, x, z, y) {
  let b = 1e18, bi = 0; const sx = tr.sx, sz = tr.sz, sy = tr.sy, n = tr.N, tall = y !== undefined && tr.relief;
  // d'un point au suivant, la distance à plat change au plus d'un pas : loin du but, on saute donc autant de points qu'il faudrait au moins pour faire mieux
  const st = tr.L / n * 1.002; let bd = 1e9;
  for (let i = 0; i < n; i++) { const dx = sx[i] - x, dz = sz[i] - z, dy = tall ? sy[i] - y : 0, f = dx * dx + dz * dz, d = f + dy * dy; if (d < b) { b = d; bi = i; bd = Math.sqrt(d); } else { const k = (Math.sqrt(f) - bd) / st - 1.01; if (k > 0) i += k | 0; } }
  NEAR.d = tall ? Math.hypot(sx[bi] - x, sz[bi] - z) : Math.sqrt(b); NEAR.i = bi; return NEAR;
}
/* Où est-on par rapport à la surface roulable (piste + raccourcis) ? m < 0 : dedans, à |m| du bord ; m > 0 : dehors.
   x, z = le point du tracé le plus proche ; cut = numéro du raccourci si c'est lui le plus proche, sinon -1 ;
   mainM et mi = marge et point le plus proche pour la piste seule. near = point de piste déjà connu tout proche, y = hauteur (facultatifs). */
function trackHit(tr, x, z, near, y) {
  if (near === undefined) nearestOn(tr, x, z, y);
  else {                                         // on connaît déjà un point de piste tout proche : on ne cherche qu'autour de lui
    let b = 1e18, bi = near; const n = tr.N; for (let k = -14; k <= 14; k++) { const i = (near + k + n) % n, dx = tr.sx[i] - x, dz = tr.sz[i] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
    NEAR.d = Math.sqrt(b); NEAR.i = bi;
  }
  HIT.m = HIT.mainM = NEAR.d - tr.half[NEAR.i]; HIT.d = NEAR.d; HIT.x = tr.sx[NEAR.i]; HIT.z = tr.sz[NEAR.i]; HIT.cut = -1; HIT.j = HIT.mi = NEAR.i;
  if (y !== 999) for (const c of tr.cuts) {      // 999 : on ne regarde que la piste
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1 || (tr.relief && !c.gy && (y > 70 && !c.deck || y < -30)) || (c.fly && onCut !== c.k && y > 70 && !(y > c.fly))) continue;      // un raccourci au sol ne concerne pas une voiture en hauteur ; celui du pont ne se prend que d'en haut, mais sa sortie est ouverte à tous
    let b = 1e18, bj = 0; for (let j = c.fly && onCut !== c.k && !(y > c.fly) ? c.jo : 0; j < c.M; j++) { const dx = c.sx[j] - x, dz = c.sz[j] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    if (c.gy && y !== undefined && (y > c.gy[bj] + 70 && !(c.deck && y < c.sy[bj] + 60) || y < c.gy[bj] - 60)) continue; if (!c.gy && c.deck && tr.relief && y > 70 && onCut !== c.k && c.sy[bj] < y - 60) continue; const d = Math.sqrt(b), m = d - c.half;
    if (m < HIT.m) { HIT.m = m; HIT.d = d; HIT.x = c.sx[bj]; HIT.z = c.sz[bj]; HIT.cut = c.k; HIT.j = bj; }
  }
  return HIT;
}
/* Distance au bord d'un raccourci qui part d'un saut (trackHit ne le compte pas au sol) : le décor doit laisser la place d'atterrir. */
function flyGap(tr, x, z) { let m = 1e9; for (const c of tr.cuts) if (c.fly && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) for (let j = 0; j < c.M; j++) m = Math.min(m, Math.hypot(c.sx[j] - x, c.sz[j] - z) - c.half); return m; }
let onCut = -1;                                  // raccourci où se trouve déjà la voiture que l'on déplace
/* Hauteur d'une planche surélevée (raccourcis en bois) au point (x, z) pour une voiture à la hauteur y : 0 s'il n'y en a pas, ou si elle passe dessous. */
function deckY(tr, x, z, y) {
  let h = 0; for (const c of tr.cuts) {
    if (!c.deck || x < c.w0 || x > c.w1 || z < c.v0 || z > c.v1) continue;
    let b = 1e18, j = 0; for (let k = c.j0; k <= c.j1; k++) { const dx = c.sx[k] - x, dz = c.sz[k] - z, d = dx * dx + dz * dz; if (d < b) { b = d; j = k; } }
    const u = (x - c.sx[j]) * c.tx[j] + (z - c.sz[j]) * c.tz[j]; if (b - u * u > (c.half + 8) * (c.half + 8) || (j === c.j1 && u > 5) || (j === c.j0 && u < -9)) continue;
    const q = clampJ(j + (u >= 0 ? 1 : -1), c.j0, c.j1), f = c.sy[j] + (c.sy[q] - c.sy[j]) * Math.min(1, Math.abs(u) / 8); if (y > f - 45 && f > h) h = f;
  }
  return h;
}
function clampJ(j, a, b) { return j < a ? a : j > b ? b : j; }
/* Est-on sur la rue ? Une bande de bitume qui traverse tout le décor, du nord au sud. */
/* Profondeur d'un souterrain à la distance d de l'entrée de la rampe : la pente s'arrondit en haut (pour ne pas décoller) et en bas. */
const CAVE = { E1: 430, E2: 290, W: 220, H: 232, D: h => h / .297 + 360 };      // D : longueur d'une rampe, selon la profondeur ; W : du milieu de la route au mur ; H : hauteur sous plafond
function caveDip(d, h) { const { E1, E2 } = CAVE, D = CAVE.D(h), s = h / (D - (E1 + E2) / 2); return d <= 0 ? 0 : d < E1 ? s * d * d / (2 * E1) : d < D - E2 ? s * (d - E1 / 2) : d < D ? h - s * (D - d) * (D - d) / (2 * E2) : h; }
function onStreet(tr, x, z) { const S = tr.street; return !!S && x > S.x0 && x < S.x1 && !(z > (S.end || 1e9)) && !(z < S.from); }
/* Hauteur du sol au point (x, z), en partant du point de piste i (on glisse jusqu'au plus proche : on ne change jamais d'étage). GP = { i, lat }.
   Sans bord d'un côté (pont), on tombe à zéro ; le long d'un chemin de terre, le talus descend en pente. */
const GP = { i: 0, lat: 0 };
/* Hauteur du sol sur les bosses de l'arène : un dôme arrondi en haut, qui se raccorde en douceur au sable. */
function humpY(tr, x, z) { for (const b of tr.humps) { const dx = x - b.x, dz = z - b.z, d = dx * dx + dz * dz; if (d < b.R * b.R) return b.h * (.5 + .5 * Math.cos(Math.PI * Math.sqrt(d) / b.R)); } return 0; }
function groundY(tr, x, z, i) {
  if (!tr.relief) return tr.humps.length ? humpY(tr, x, z) : 0;
  const n = tr.N, sx = tr.sx, sz = tr.sz, q = k => { const dx = sx[k] - x, dz = sz[k] - z; return dx * dx + dz * dz; };
  let d = q(i), k; for (let g = 0; g < 60; g++) { if (q(k = (i + 1) % n) < d || q(k = (i - 1 + n) % n) < d) { i = k; d = q(k); } else break; }
  const u = (x - sx[i]) * tr.tx[i] + (z - sz[i]) * tr.tz[i], j = (u >= 0 ? i + 1 : i - 1 + n) % n, uj = Math.abs((x - sx[j]) * tr.tx[j] + (z - sz[j]) * tr.tz[j]), f = tr.lip[u >= 0 ? i : j] ? (u >= 0 ? 0 : 1) : Math.abs(u) / (Math.abs(u) + uj || 1);
  if (Math.abs(u) > 45) { GP.i = i; GP.lat = Math.sqrt(d) + 1e3; return landY(tr, x, z); }      // ce point de piste est ailleurs (on est loin, sur un raccourci) : ici, c'est la pelouse
  const lat = -(x - sx[i]) * tr.tz[i] + (z - sz[i]) * tr.tx[i], over = Math.abs(lat) - tr.half[i] - 8; GP.i = i; GP.lat = lat;
  let y = tr.sy[i] + (tr.sy[j] - tr.sy[i]) * f; const e = tr.pipe[i] + (tr.pipe[j] - tr.pipe[i]) * f; if (e > 0) return y + e * pipeDip(Math.min(Math.abs(lat), tr.half[i]), tr.pr[i]); if (tr.T && over > 0) { if (tr.dig[i] && over < 70) return y; const g = landY(tr, x, z); return over < 40 && tr.surf[i] !== SURF.wood && tr.surf[i] !== SURF.slide ? y + (g - y) * over / 40 : g; } if (over > 0) return y < -.5 ? (over < 70 ? y : 0) : tr.surf[i] === SURF.dirt || tr.surf[i] === SURF.sand ? Math.max(0, y - over * tr.talus) : 0;
  y += (tr.bk[i] + (tr.bk[j] - tr.bk[i]) * f) * lat;
  const D = tr.disc; if (D) { const r = D.R - Math.hypot(x - D.x, z - D.z); if (r > 0 && y < 30) y += Math.min(1, r / 26) * D.h; }
  for (const w of tr.saws) { const a = (x - w.x) * w.ca + (z - w.z) * w.sa; if (Math.abs(a) < w.hl && Math.abs(-(x - w.x) * w.sa + (z - w.z) * w.ca) < w.w) y = Math.max(y, sawY(w, a)); }
  return y;
}
/* Planche à bascule : hauteur à la distance a de l'axe (tilt = 1 : l'entrée touche le sol ; -1 : c'est la sortie). */
function sawY(w, a) { return w.h * (1 + a / w.hl * w.tilt) + 2; }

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

/* Portique d'un raccourci : au premier endroit où les deux poteaux tombent dans les barrières (aucun ne doit se dresser sur la piste). */
function gateHalf(tr, cu) { return cu.half + (tr.relief ? 15 : 6); }
function gateSpot(tr, cu) {
  const W2 = gateHalf(tr, cu), clear = k => [-W2, W2].every(w => trackHit(tr, cu.sx[k] - cu.tz[k] * w, cu.sz[k] + cu.tx[k] * w, undefined, tr.relief ? 0 : undefined).m > (tr.relief ? 12 : 4));
  if (cu.fly) return Math.round((cu.g0 + cu.j1) / 2) - 3; let j = Math.min(cu.M - 1, cu.g0 + 2); while (j < cu.g1 && !clear(j)) j++; return j;
}
/* Écarts où la main peut reposer une voiture au point i : au milieu ou de chaque côté, mais seulement au milieu entre deux rambardes. */
function spawnLats(tr, i) { return !tr.relief ? [0, 85, -85] : tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide ? [0] : [0, 1, -1].map(k => k * Math.max(0, Math.min(62, tr.half[i] - 110))); }
/* La main géante, qui descend du ciel jusqu'au point (x, z) à la hauteur y, toucherait-elle quelque chose ? Tablier ou rambarde plus haut ou tout près, portiques, balançoire, passants. */
const sy_low = (tr, i) => tr.sy[i] < -.5;      // sous terre, ou dans la rampe qui y mène
function underArch(tr, x, z) { return tr.arches.some(A => { const dx = x - A.x, dz = z - A.z; return Math.abs(dx * A.ca + dz * A.sa) < HAND_R + 24 && Math.abs(-dx * A.sa + dz * A.ca) < A.w + HAND_R; }); }
function overhead(tr, x, z, y) {
  if (underArch(tr, x, z)) return true;
  if (!tr.relief) return false;
  if (tr.hoops.some(p => Math.abs(p.y - y) < 120 && Math.hypot(p.x - x, p.z - z) < p.w && Math.abs((x - p.x) * p.ca + (z - p.z) * p.sa) < HAND_R + 14)) return true;      // portique du pont suspendu
  for (const cu of tr.cuts) if (cu.deck) for (let j = cu.j0, R = cu.half + 14 + HAND_R; j <= cu.j1; j++) { const dx = cu.sx[j] - x, dz = cu.sz[j] - z, d = Math.sqrt(dx * dx + dz * dz); if (d >= R) j += (d - R) / 13 | 0; else if (cu.sy[j] - y > 25) return true; }      // planches d'un raccourci, tremplin d'où l'on saute du pont
  const i0 = nearestOn(tr, x, z, y).i; if (tr.T ? tr.dig[i0] : sy_low(tr, i0)) return true; if (tr.pipe[i0] > 0 && NEAR.d < tr.pr[i0] + 110) return true; const deck = i => tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide;
  if (deck(i0) && Math.abs(tr.sy[i0] - y) < 60 && NEAR.d > tr.half[i0] + 12 - HAND_R) return true;      // sur le bois : la main doit tenir entre les rambardes
  if (!tr.planks) { tr.planks = []; tr.wide = 0; for (let i = 0; i < tr.N; i++) if (deck(i)) { tr.planks.push(i); tr.wide = Math.max(tr.wide, tr.half[i]); } }
  const far = tr.wide + 12 + HAND_R, st = tr.L / tr.N * 1.002; let from = 0;
  for (const i of tr.planks) {
    if (i < from) continue; const dx = tr.sx[i] - x, dz = tr.sz[i] - z, f = dx * dx + dz * dz; if (f > far * far) { from = i + ((Math.sqrt(f) - far) / st | 0); continue; }      // trop loin : les points suivants le sont aussi
    if (Math.abs((i - i0 + tr.N * 1.5) % tr.N - tr.N / 2) < 45) continue; const r = tr.half[i] + 12 + HAND_R; if (Math.abs(dx) > r || Math.abs(dz) > r) continue; if (tr.sy[i] - y > -75 && Math.hypot(dx, dz) < r) return true;      // un autre tablier, plus haut ou voisin
  }
  for (const cu of tr.cuts) { const j = cu.gate, W2 = gateHalf(tr, cu), dx = x - cu.sx[j], dz = z - cu.sz[j], w = Math.max(-W2, Math.min(W2, -dx * cu.tz[j] + dz * cu.tx[j])); if (Math.hypot(dx + cu.tz[j] * w, dz - cu.tx[j] * w) < HAND_R + 12) return true; }
  const box = (cx, cz, hx, hz) => Math.abs(x - cx) < hx + HAND_R && Math.abs(z - cz) < hz + HAND_R;
  if (tr.def.deco !== 'park') { const f = tr.LY.fall; return !!f && Math.hypot(x - f.x, z - f.z) < f.w / 2 + 30 + HAND_R; }
  const K = tr.LY.cabane; return !!K && box((K.x0 + K.x1) / 2, K.z, (K.x1 - K.x0) / 2 + 60, 260);      // la cabane du toboggan
}

/* Relief d'un tracé : hauteurs, dévers, nature du sol et largeur, point par point. Les changements de pente sont arrondis, sauf au bord d'un saut. */
function reliefOf(LY, P, cum, step, o) {
  const { N, sx, sz, sy, bk, surf, open, lip, half } = o, n = P.length; let h = 0, sf = 'dirt', w = LY.half; const K = [];
  for (let i = 0; i < n; i++) { const p = P[i]; if (p[2] !== undefined) h = p[2]; if (p[3]) sf = p[3]; if (p[4]) w = p[4]; K.push({ s: cum[i * 16], h, sf, w }); }
  K.push({ s: cum[n * 16], h: K[0].h, sf: K[0].sf, w: K[0].w });
  for (let i = 0, k = 0; i < N; i++) { const d = i * step; while (K[k + 1].s <= d) k++; const f = (d - K[k].s) / (K[k + 1].s - K[k].s); sy[i] = K[k].h + (K[k + 1].h - K[k].h) * f; surf[i] = SURF[K[k].sf]; half[i] = K[k].w; }
  const near = p => { let b = 1e18, bi = 0; for (let i = 0; i < N; i++) { const dx = sx[i] - p[0], dz = sz[i] - p[1], dy = sy[i] - (p[2] || 0), d = dx * dx + dz * dz + dy * dy; if (d < b) { b = d; bi = i; } } return bi; };
  for (const p of LY.lip || []) lip[near(p)] = 1;
  const smooth = (A, r, cut) => { const B = A.slice(); for (let i = 0; i < N; i++) { let t = 0, c = 0; for (const s of [-1, 1]) for (let k = s < 0 ? 0 : 1; k <= r; k++) { const j = (i + s * k + N) % N; if (cut && k && lip[s > 0 ? (j - 1 + N) % N : j]) break; t += B[j]; c++; } A[i] = t / c; } };
  for (const c of LY.caves || []) { const a = near(c.a), n = (near(c.b) - a + N) % N; for (let k = 0; k <= n; k++) sy[(a + k) % N] = -Math.min(caveDip(k * step, c.h), caveDip((n - k) * step, c.h)); }
  smooth(sy, 6, true); smooth(sy, 4, true); smooth(half, 9);
  for (let i = 0; i < N; i++) if (Math.abs(sy[i]) < .4) sy[i] = 0;
  for (let i = 0; i < N; i++) if (lip[i]) for (let k = 1; k < 26; k++) sy[(i + k) % N] = 0;                       // après le bord, le sol est à zéro
  for (const b of LY.bumps || []) { const c = near(b.p), k = Math.round(b.len / step); for (let d = -k; d <= k; d++) sy[(c + d + N) % N] += b.h * .5 * (1 + Math.cos(Math.PI * d / k)); }
  for (let i = 0; i < N; i++) { bk[i] = LY.bank ? LY.bank(sx[i], sz[i], sy[i]) : 0; open[i] = LY.open && LY.open(sx[i], sz[i], sy[i]) ? 1 : 0; }
  smooth(bk, 12);
}
/* Bande de dégagement : de chaque côté de la route (rd), du gravier jusqu'au mur (half). Elle rétrécit à l'intérieur des virages serrés
   et là où deux portions de piste se côtoient ; sur le bois et le toboggan, il n'y en a pas. */
function runOff(tr, run) {
  const { N, sx, sz, sy, tx, tz, rd, half, surf } = tr, R = new Float32Array(N), step = tr.L / N, most = Math.max(...rd), min = (A, r) => { const B = A.slice(); for (let i = 0; i < N; i++) { let m = 1e9; for (let k = -r; k <= r; k++) m = Math.min(m, B[(i + k + N) % N]); A[i] = m; } };
  for (let i = 0; i < N; i++) {
    if (surf[i] === SURF.wood || surf[i] === SURF.slide || tr.pipe[i] > 0) continue; if (tr.dig[i]) { R[i] = 46; continue; } if (!tr.hilly && sy[i] < 0) { R[i] = CAVE.W - 8 - rd[i]; continue; } const p = (i - 9 + N) % N, q = (i + 9) % N, turn = Math.abs(Math.atan2(tx[p] * tz[q] - tz[p] * tx[q], tx[p] * tx[q] + tz[p] * tz[q])); let r = run;
    if (turn > .01) r = Math.min(r, 18 * step / turn - rd[i] - 40); if (sy[i] > 40 && !tr.hilly) r *= Math.max(0, 1 - (sy[i] - 40) / 60);      // sur un remblai, la route est nue
   
    const far = (run * 2 + rd[i] + most + 60) * 1.42; for (let j = 0; j < N; j += 3) { const dx = sx[j] - sx[i], dz = sz[j] - sz[i], f = dx * dx + dz * dz; if (f > far * far) { j += 3 * ((Math.sqrt(f) - far) / (step * 3.01) | 0); continue; } if (Math.abs((j - i + N * 1.5) % N - N / 2) < 80 || Math.abs(sy[j] - sy[i]) > 90) continue; const g = run * 2 + rd[i] + rd[j] + 60; if (Math.abs(dx) > g || Math.abs(dz) > g) continue; r = Math.min(r, (Math.hypot(dx, dz) - rd[i] - rd[j] - 60) / 2); }
    R[i] = Math.max(0, r);
  }
  min(R, 20); const S = R.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let k = -18; k <= 18; k++) t += S[(i + k + N) % N]; half[i] = rd[i] + t / 37; }
}
function buildTrack(def, index) {
  const LY = def.layout, P = LY.pts, n = LY.path ? 0 : P.length, raw = LY.path || [], relief = !!LY.grav, W = LY.W || 12900, H = LY.H || 2900;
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
  const sx = new Float32Array(N), sz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), rd = new Float32Array(N).fill(LY.half), half = new Float32Array(N);
  const sy = new Float32Array(N), bk = new Float32Array(N), surf = new Uint8Array(N), open = new Uint8Array(N), lip = new Uint8Array(N), tar = new Uint8Array(N), dig = new Uint8Array(N);
  let seg = 0;
  for (let i = 0; i < N; i++) {
    const d = i * step; while (cum[seg + 1] < d) seg++;
    const f = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1), a = raw[seg], b = raw[(seg + 1) % m];
    sx[i] = a[0] + (b[0] - a[0]) * f; sz[i] = a[1] + (b[1] - a[1]) * f;
  }
  if (LY.path) { hillsOf(LY, cum, step, { N, sy, surf, lip, half: rd, tar, dig }); for (const A of [sx, sz]) { const B = A.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let k = -6; k <= 6; k++) t += B[(i + k + N) % N]; A[i] = t / 13; } } for (let i = 0; i < N; i++) if (LY.open && LY.open(sx[i], sz[i], sy[i])) open[i] = 1; }
  else if (relief) reliefOf(LY, P, cum, step, { N, sx, sz, sy, bk, surf, open, lip, half: rd });
  for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, q = (i + 1) % N, dx = sx[q] - sx[p], dz = sz[q] - sz[p], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
  const tr = { def, index, LY, W, H, N, L, sx, sz, tx, tz, rd, half, sy, bk, surf, open, lip, tar, dig, hilly: !!LY.path, T: null, pr: new Float32Array(N).fill(PIPE.R), relief, grav: LY.grav || GRAV, talus: LY.talus ? 1 / LY.talus : .9, saws: [], cuts: [], humps: [], pipe: new Float32Array(N), pipes: [] };
  const at = (p, lat) => { nearestOn(tr, p[0], p[1], tr.hilly ? p[2] === null ? undefined : p[2] : p[2] || 0); const i = NEAR.i, ca = tx[i], sa = tz[i]; lat = lat === 'abs' ? -(p[0] - sx[i]) * sa + (p[1] - sz[i]) * ca : lat || 0; const x = sx[i] - sa * lat, z = sz[i] + ca * lat; return { i, lat, x, z, y: groundY(tr, x, z, i), a: Math.atan2(sa, ca), ca, sa }; };
  tr.at = at;
  for (const w of LY.wide) { const c = at(w.p).i, k = Math.round(w.len / 8); for (let d = -k; d <= k; d++) rd[((c + d) % N + N) % N] += w.extra * .5 * (1 + Math.cos(Math.PI * d / k)); }
  tr.pipes = tr.hilly ? (LY.tuns || []).map((p, k) => {
    const i0 = at(p.a).i, n = (at(p.b).i - i0 + N) % N, h = n >> 1, c = (i0 + h) % N, lip = Math.round((p.lip || PIPE.lip) / step); for (let d = -lip; d <= n + lip; d++) { const q = Math.min(1, (lip + Math.min(d, n - d)) / lip), e = q * q * (3 - 2 * q), i = (i0 + d + N) % N; tr.pipe[i] = Math.max(tr.pipe[i], Math.min(1, e)); tr.pr[i] = tunnelR(p.r, Math.max(0, Math.min(1, d / n))); rd[i] += (pipeHalf(tr.pr[i]) - rd[i]) * Math.min(1, e); }
    return { k, c, h, lip, i0, n, len: n * step, pads: [], boxes: [], calm: !!p.calm, bury: !!p.bury, look: p.look, LY: p };
  }) : (LY.pipes || []).map((p, k) => {     // pipe[i] : 0 dehors, 1 dans le tuyau, entre les deux dans l'évasement
    const c = at(p.p).i, h = Math.round(p.len / 2 / step), lip = Math.round(PIPE.lip / step);
    for (let d = -h - lip; d <= h + lip; d++) { const q = Math.min(1, (h + lip - Math.abs(d)) / lip), e = q * q * (3 - 2 * q), i = ((c + d) % N + N) % N; tr.pipe[i] = Math.max(tr.pipe[i], e); rd[i] += (PIPE.half - rd[i]) * e; }
    return { k, c, h, lip, i0: (c - h + N) % N, n: 2 * h, len: 2 * h * step, pads: [], boxes: [], calm: false, LY: {}, look: "metro" };
  });
  // souterrains : cave[i] vaut 1 sous le plafond (entre les deux portails p0 et p1), 0 dehors, rampes comprises
  tr.cave = new Uint8Array(N); tr.caves = (LY.caves || []).map((c, k) => { const i0 = at(c.a).i, n = (at(c.b).i - i0 + N) % N, d = q => -sy[(i0 + q) % N]; let p0 = 0, p1 = n; while (d(p0) < CAVE.H + 17) p0++; while (d(p1) < CAVE.H + 17) p1--; for (let q = p0; q <= p1; q++) tr.cave[(i0 + q) % N] = 1; return { k, i0, n, p0, p1, h: c.h, kind: c.k, len: (p1 - p0) * step, step }; });
  runOff(tr, LY.run || 0);

  // raccourcis : une ligne brisée rééchantillonnée ; g0..g1 = la partie située hors de la piste principale
  tr.cuts = LY.cuts.map((c, k) => {
    const pts = []; for (let s = 0; s < c.pts.length - 1; s++) { const a = c.pts[s], b = c.pts[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.max(1, Math.round(len / 8)); for (let j = s ? 1 : 0; j <= q; j++) pts.push([a[0] + (b[0] - a[0]) * j / q, a[1] + (b[1] - a[1]) * j / q]); }
    if (pts.length > 60 && c.pts.length > 2) for (let g = 0; g < 2; g++) { const o = pts.map(p => p.slice()); for (let j = 1; j < pts.length - 1; j++) { const r = Math.min(9, j, pts.length - 1 - j); let x = 0, z = 0; for (let k = -r; k <= r; k++) { x += o[j + k][0]; z += o[j + k][1]; } pts[j] = [x / (2 * r + 1), z / (2 * r + 1)]; } }
    const M = pts.length, deck = c.pts.some(p => p[2]), cu = { k, cost: c.cost, slow: c.slow || 1, fly: c.fly || 0, calm: !!c.calm, deck, half: deck ? 92 : 102, M, sy: new Float32Array(M), sx: new Float32Array(M), sz: new Float32Array(M), tx: new Float32Array(M), tz: new Float32Array(M), g0: -1, g1: -1 };
    for (let j = 0; j < M; j++) { cu.sx[j] = pts[j][0]; cu.sz[j] = pts[j][1]; }
    if (deck) {                                   // planches : la hauteur suit les points du tracé ; « 1 » en quatrième position : la planche s'arrête net, on saute
      let j0 = 0; cu.j0 = -1; for (let s = 0; s < c.pts.length - 1; s++) { const a = c.pts[s], b = c.pts[s + 1], q = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); if (a[2] !== undefined && b[2] !== undefined && !a[3]) { if (cu.j0 < 0) cu.j0 = j0; for (let j = 0; j <= q; j++) cu.sy[j0 + j] = a[2] + (b[2] - a[2]) * j / q; cu.j1 = j0 + q; } j0 += q; }
      cu.jump = !!c.pts.find(p => p[3]); const A = cu.sy.slice(); for (let j = cu.j0 + 1; j < cu.j1; j++) { const r = Math.min(5, j - cu.j0, cu.j1 - j); let t = 0; for (let k = -r; k <= r; k++) t += A[j + k]; cu.sy[j] = t / (2 * r + 1); }      // les cassures de pente sont adoucies
      const X = Array.from(cu.sx.slice(cu.j0, cu.j1 + 1)), Z = Array.from(cu.sz.slice(cu.j0, cu.j1 + 1)); cu.w0 = Math.min(...X) - 110; cu.w1 = Math.max(...X) + 110; cu.v0 = Math.min(...Z) - 110; cu.v1 = Math.max(...Z) + 110;
    }
    for (let j = 0; j < M; j++) { const p = Math.max(0, j - 1), q = Math.min(M - 1, j + 1), dx = cu.sx[q] - cu.sx[p], dz = cu.sz[q] - cu.sz[p], l = Math.hypot(dx, dz) || 1; cu.tx[j] = dx / l; cu.tz[j] = dz / l; }
    cu.iA = at(tr.hilly ? [c.pts[0][0], c.pts[0][1], c.hA] : c.pts[0]).i; { const e = c.pts[c.pts.length - 1]; cu.iB = at(tr.hilly ? [e[0], e[1], c.hB] : e).i; }
    if (tr.hilly) {                               // le sol du raccourci : de la hauteur de la route au départ à celle de l'arrivée ; les planches s'y ajoutent
      const side = (j, i) => { let b = 1e9, bi = i; for (let k = -90; k <= 90; k++) { const q = (i + k + N) % N, d = Math.hypot(sx[q] - cu.sx[j], sz[q] - cu.sz[j]); if (d < b) { b = d; bi = q; } } return b > half[bi] + 6 ? null : sy[bi]; }; cu.gy = new Float32Array(M); let a = 0, b = M - 1; while (a < M - 1 && side(a, cu.iA) !== null) cu.gy[a] = side(a++, cu.iA); while (b > a && side(b, cu.iB) !== null) cu.gy[b] = side(b--, cu.iB); cu.g0 = a; cu.g1 = b;
      const ya = cu.gy[Math.max(0, a - 1)], yb = cu.gy[Math.min(M - 1, b + 1)], G = [[0, ya]].concat(c.g || [], [[1, yb]]); for (let j = a; j <= b; j++) { const f = (j - a + 1) / (b - a + 2); let k = 0; while (k < G.length - 2 && G[k + 1][0] <= f) k++; cu.gy[j] = G[k][1] + (G[k + 1][1] - G[k][1]) * (f - G[k][0]) / (G[k + 1][0] - G[k][0]); }
      const A = cu.gy.slice(); for (let j = a; j <= b; j++) { const r = Math.min(8, j, M - 1 - j); let t = 0; for (let k = -r; k <= r; k++) t += A[j + k]; cu.gy[j] = t / (2 * r + 1); } for (let j = 0; j < M; j++) cu.sy[j] += cu.gy[j];
    } else for (let j = 0; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j], cu.sy[j]); if (NEAR.d > half[NEAR.i] + 6) { if (cu.g0 < 0) cu.g0 = j; cu.g1 = j; } }
    if (cu.fly) { cu.jo = cu.j1 + 14; for (let j = cu.jo; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j], 0); const e = Math.abs(NEAR.i - cu.iB); if (Math.min(e, tr.N - e) > 160 && NEAR.d - half[NEAR.i] < cu.half + 8) cu.jo = j + 1; } }      // jo : à partir d'ici, le couloir d'atterrissage est un chemin ordinaire, ouvert sur la piste
    cu.x0 = Math.min(...cu.sx) - 160; cu.x1 = Math.max(...cu.sx) + 160; cu.z0 = Math.min(...cu.sz) - 160; cu.z1 = Math.max(...cu.sz) + 160;
    return cu;
  });

  if (tr.hilly) { landOf(tr); tr.peak = Math.max(...tr.sy); }
  const turned = (q, r) => { if (r.a !== undefined) { q.a = r.a * Math.PI / 180; q.ca = Math.cos(q.a); q.sa = Math.sin(q.a); } return q; };      // dans l'arène, les éléments ont leur propre direction
  tr.ramps = LY.ramps.map(r => { const q = turned(at(r.p, r.lat), r); return Object.assign(q, TREMPLIN, r.big ? GRAND : {}); });
  tr.humps = (LY.humps || []).map(r => Object.assign(at(r.p, r.lat), { R: r.R, h: r.h }));
  tr.pads = LY.pads.map(r => Object.assign(turned(at(r.p, r.lat), r), { w: r.w || 70, len: 84 }));
  tr.bumpers = LY.bumpers.map(r => Object.assign(at(r.p, r.lat), { r: r.r || 29.5, h: r.h, statue: r.statue, auto: r.auto, pulse: 0 }));
  tr.loops = LY.loops.map(r => Object.assign(at(r.p, r.lat), { R: 110, hw: 50, shift: -122, adv: 60, bypass: 114 }));
  // volumes solides (rectangles au sol) : le pied du looping, et le garde-corps qui mène à son entrée
  tr.solids = [];
  const solid = (L, u0, w0, u1, w1, hw, rail) => {
    const du = u1 - u0, dw = w1 - w0, len = Math.hypot(du, dw), u = (u0 + u1) / 2, w = (w0 + w1) / 2, a = L.a + Math.atan2(dw, du);
    const s = { x: L.x + L.ca * u - L.sa * w, z: L.z + L.sa * u + L.ca * w, a, c: Math.cos(a), s: Math.sin(a), hl: len / 2, hw, rail: !!rail, y0: L.y || 0 }; tr.solids.push(s);
  };
  for (const L of tr.loops) {
    solid(L, 3, 0, L.R * .94, 0, L.hw + 3); solid(L, L.adv - L.R * .9, L.shift, L.adv - 3, L.shift, L.hw + 3);
    const left = -(half[(L.i - 42 + N) % N] + 6) - L.lat; solid(L, -340, left, -70, -L.hw - 10, 5.5, true); solid(L, -70, -L.hw - 10, L.adv, -L.hw - 10, 5.5, true);
  }
  tr.hazards = LY.hazards.map((r, k) => Object.assign(at(r.p, r.lat), { r: r.r, kind: r.kind || def.haz[k % def.haz.length] }));
  // portiques au-dessus des lignes droites
  tr.arches = (LY.arches || []).map(p => { const q = at(p); return Object.assign(q, { w: half[q.i] + 24, h: 236 }); });      // y : hauteur de la route à cet endroit
  tr.propSpots = LY.props.map(r => Object.assign(at(r.p, r.lat), { kind: r.kind }));
  tr.boxSpots = []; for (const p of LY.boxes) for (const lat of LY.boxLat || [-80, 0, 80]) tr.boxSpots.push(Object.assign(at(p, lat), { up: p[3] || 0 }));
  // aire de jeux : tourniquet, planches à bascule
  if (LY.disc) { tr.disc = Object.assign(at(LY.disc.p), LY.disc); tr.disc.y = 0; }
  tr.saws = (LY.saws || []).map(r => Object.assign(at(r.p), { hl: r.hl, h: r.h, w: half[at(r.p).i] + 4, tilt: 1 }));
  tr.jets = (LY.jets || []).map((j, k) => Object.assign({ k }, j, { a0: j.a0 * Math.PI / 180, a1: j.a1 * Math.PI / 180 })); tr.tide = LY.tide || null; tr.arena = !!LY.arena; tr.street = LY.street || null; tr.decks = tr.cuts.filter(c => c.deck);
  tr.noSpawn = new Uint8Array(N);                // là où l'on ne repose jamais une voiture : toboggan, saut, pont sans bord, tourniquet, bascule
  if (relief) for (let i = 0; i < N; i++) { const near = (q, d) => q && Math.hypot(sx[i] - q.x, sz[i] - q.z) < d && sy[i] < 60; if (surf[i] === SURF.slide || open[i]) tr.noSpawn[i] = 1; }
  for (const A of tr.arches) for (let k = -18; k <= 18; k++) tr.noSpawn[(A.i + k + N) % N] = 1;      // la main n'y descend pas : elle traverserait le portique
  for (const q of tr.pipes) for (let d = -q.h - q.lip - 22; d <= q.h + q.lip + 14; d++) tr.noSpawn[((q.c + d) % N + N) % N] = 1;      // ni dans un tuyau, ni juste devant
  for (const q of tr.caves) for (let d = -26; d <= q.n + 14; d++) tr.noSpawn[((q.i0 + d) % N + N) % N] = 1;      // ni sous terre
  for (const cu of tr.cuts) cu.gate = gateSpot(tr, cu);
  tr.hoops = []; if (def.key === 'dirt') for (let i = 0; i < N; i++) if (surf[i] === SURF.wood) for (const [k, q] of [[-1, i + 3], [1, i - 3]]) if (surf[(i + k + N) % N] !== SURF.wood) { const j = (q + N) % N; tr.hoops.push({ x: sx[j], z: sz[j], y: sy[j], ca: tx[j], sa: tz[j], w: half[j] + 60 }); }      // les deux portiques du pont suspendu (ponts.js, hangCables)
  if (relief) for (let i = 0; i < N; i++) if (!tr.noSpawn[i] && (Math.abs(sy[(i + 8) % N] - sy[(i - 8 + N) % N]) > 16 * step * .3 || spawnLats(tr, i).some(w => overhead(tr, sx[i] - tz[i] * w, sz[i] + tx[i] * w, sy[i])))) tr.noSpawn[i] = 1;
  for (const c of tr.cuts) if (c.deck && c.jump && !c.fly) { const j = c.j1 - 1; tr.solids.push({ x: c.sx[j], z: c.sz[j], a: Math.atan2(c.tz[j], c.tx[j]), c: c.tx[j], s: c.tz[j], hl: 6, hw: c.half + 4, top: c.sy[j] - 3, from: 1, y0: c.gy ? c.gy[j] : 0 }); }      // à contresens, le bout d'une planche est un mur
  // dans un tuyau, on roule aussi sur les parois : accélérateurs et caisses y sont accrochés, à l'angle ph (0 = en bas, π = au plafond). calm : la sortie donne sur un virage ou un obstacle, on y arrive roues en bas
  for (const q of tr.pipes) {
    const e = q.i0 + q.n, ax = tx[e % N], az = tz[e % N]; for (let k = 0; k * step < 660; k += 4) { const i = (e + k) % N; if (ax * tx[i] + az * tz[i] < .96 || (!tr.hilly && sy[i] > 8) || tr.lip[i] || tr.ramps.some(r => Math.hypot(r.x - sx[i], r.z - sz[i]) < 90) || tr.loops.some(r => Math.hypot(r.x - sx[i], r.z - sz[i]) < 120)) q.calm = true; }
    const s = (q.k + index) % 2 ? 1 : -1, A = [1.35 * s, -1.35 * s, Math.PI, 1.8 * s, -1.8 * s]; let n = 0; for (let u = 460; u < q.len - (q.calm ? 900 : 380); u += 560) { q.pads.push({ u, ph: A[n % 5] }); if (q.len > 1700 && n % 2) q.boxes.push({ u: u + 280, ph: [Math.PI, 2.2 * s, -1.6 * s][(n >> 1) % 3] }); n++; }
    for (const b of q.boxes) { const i = (q.i0 + Math.round(b.u / step)) % N, r = tr.pr[i] - 1, lat = r * Math.sin(b.ph); b.i = i; tr.boxSpots.push({ i, lat: 999, x: sx[i] - tz[i] * lat, z: sz[i] + tx[i] * lat, y: sy[i] + tr.pr[i] - r * Math.cos(b.ph), up: 0, wall: { q, u: b.u, ph: b.ph, a: Math.atan2(tz[i], tx[i]) } }); }
  }
  tr.obst = tr.bumpers.map(b => ({ i: b.i, lat: b.lat })).concat(tr.hazards.map(h => ({ i: h.i, lat: h.lat })));
  tr.grid = slot => { if (LY.arena) { const t = (slot * 3 % 8 + .5) / 8 * TAU, x = LY.cx + Math.cos(t) * LY.rx * .8, z = LY.cz + Math.sin(t) * LY.rz * .8; nearestOn(tr, x, z); return { i: NEAR.i, x, z, y: 0, a: Math.atan2(LY.cz - z, LY.cx - x) }; } const i = N - 9 - 13 * (slot >> 1), lat = (slot % 2 ? 1 : -1) * 58; return { i, x: sx[i] - tz[i] * lat, z: sz[i] + tx[i] * lat, y: sy[i], a: Math.atan2(tz[i], tx[i]) }; };

  // barrières : des blocs le long des bords de la piste et des raccourcis, sauf là où deux portions se rejoignent
  tr.blocks = [];
  const edge = (ex, ez, etx, etz, hw, cnt, closed, main, cu) => {
    for (const s of [-1, 1]) {
      let last = null, first = false;
      for (let i = 0; i <= (closed ? cnt : cnt - 1); i++) {
        const j = i % cnt, w = (typeof hw === 'number' ? hw : hw[j]) + 8, px = ex[j] - etz[j] * s * w, pz = ez[j] + etx[j] * s * w;
        const ey = main ? sy[j] : cu.gy ? cu.gy[j] : 0, bare = cu && cu.deck && j >= cu.j0 - 1 && j <= (cu.fly ? cu.jo - 1 : cu.j1) ? true : main && (open[j] || tr.pipe[j] > 0 || (tr.hilly ? dig[j] : sy[j] < -.5) || surf[j] === SURF.wood || surf[j] === SURF.slide);   // les parties en bois et le toboggan ont leurs propres bords
        if (bare || trackHit(tr, px, pz, undefined, ey).m < 6 || px < 12 || px > W - 12 || pz < 12 || pz > H - 12) { if (last && tr.blocks.length) tr.blocks[tr.blocks.length - 1].end = true; last = null; first = true; continue; }
        if (!last) { last = [px, pz, ey]; continue; }
        const dx = px - last[0], dz = pz - last[1], d = Math.hypot(dx, dz);
        if (d >= 26) { tr.blocks.push({ x: (px + last[0]) / 2, z: (pz + last[1]) / 2, y: (ey + last[2]) / 2, p: Math.atan2(ey - last[2], d), a: Math.atan2(dz, dx), len: d, alive: true, end: first }); last = [px, pz, ey]; first = false; }
      }
    }
  };
  if (!LY.bare) edge(sx, sz, tx, tz, half, N, true, true);      // dans une salle, le bord est bâti d'un seul tenant (salles.js)
  for (const cu of tr.cuts) { onCut = cu.k; edge(cu.sx, cu.sz, cu.tx, cu.tz, cu.half, cu.M, false, false, cu); onCut = -1; }
  for (const cu of tr.cuts) if (cu.fly) {        // le fond du couloir d'atterrissage : une barrière en travers, qu'on ne passe que par les airs
    const j = cu.jo, a = Math.atan2(cu.tz[j], cu.tx[j]), n = 7, l = (2 * cu.half + 12) / n; tr.solids.push({ x: cu.sx[j], z: cu.sz[j], a, c: cu.tx[j], s: cu.tz[j], hl: 6, hw: cu.half + 4, top: 34, from: 1, y0: 0 });
    for (let k = 0; k < n; k++) { const d = (k + .5 - n / 2) * l; tr.blocks.push({ x: cu.sx[j] - cu.tz[j] * d, z: cu.sz[j] + cu.tx[j] * d, y: 0, p: 0, a: a + Math.PI / 2, len: l, alive: true, fixed: true }); }
  }
  tr.ends = tr.blocks.filter(b => b.end);         // les bouts de barrière forment des coins : ils sont testés un par un
  for (const s of tr.solids) if (s.rail) { const n = Math.max(1, Math.round(2 * s.hl / 28)), l = 2 * s.hl / n; for (let k = 0; k < n; k++) { const d = -s.hl + (k + .5) * l; tr.blocks.push({ x: s.x + s.c * d, z: s.z + s.s * d, y: 0, p: 0, a: s.a, len: l, alive: true, fixed: true }); } }
  return tr;
}
/* Chaque circuit n'est calculé que la première fois qu'on en a besoin : les calculer tous au lancement prenait l'essentiel du chargement. Pour un nom ou un décor, THEMES suffit. */
const TRACKS = []; THEMES.forEach((def, i) => { const set = q => Object.defineProperty(TRACKS, i, Object.assign({ enumerable: true, configurable: true }, q)); set({ get() { const value = buildTrack(def, i); set({ value, writable: true }); return value; } }); });
