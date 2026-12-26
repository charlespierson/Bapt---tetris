'use strict';
/* Les circuits. LAYOUT : un grand tracé large et plat, joué dans quatre décors. PARK : l'aire de jeux, un tracé en relief
   (spirale en bois, toboggan, bac à sable, tourniquet, pont, planche à bascule) avec ses propres obstacles. */
const WW = 4400, WH = 2500, STEP = 1 / 120, TAU = Math.PI * 2, GRAV = 1300;
const CAR_HL = 47, CAR_HW = 35, AXLE = 30.4;     // forme de choc d'une voiture : un rectangle aux mesures du modèle affiché (demi-longueur, demi-largeur) ; AXLE = distance du centre aux essieux
const CAR_COLORS = [
  { fr: 'rouge', en: 'red', hex: 0xe5383b, css: '#e5383b' }, { fr: 'bleu', en: 'blue', hex: 0x2f6fed, css: '#2f6fed' },
  { fr: 'jaune', en: 'yellow', hex: 0xf6b40e, css: '#f6b40e' }, { fr: 'vert', en: 'green', hex: 0x2fb26a, css: '#2fb26a' },
];
const SURF = { dirt: 0, wood: 1, slide: 2, sand: 3 };   // nature du sol, point par point (circuits en relief)
/* Place prise par un passant qui marche, bras compris : largeur de chaque côté de son chemin, et avancée au-delà de ses points de demi-tour (mesurées sur l'animation). */
const REACH = { boy: { x: 122, z: 138 }, dad: { x: 202, z: 224 } }, HAND_R = 92;   // HAND_R : rayon de la main géante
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

/* L'aire de jeux. Chaque point : [x, z, hauteur, surface, demi-largeur] ; surface et demi-largeur valent jusqu'au prochain changement.
   La piste passe au-dessus d'elle-même deux fois : dans la spirale et sur le pont. */
const PARK = (() => {
  const spiral = []; for (let d = 30; d <= 330; d += 30) { const a = d * Math.PI / 180; spiral.push([2200 + 330 * Math.sin(a), 700 - 330 * Math.cos(a), Math.max(0, 440 * (d - 14) / 336)]); }
  return {
    half: 150, grav: 850,
    pts: [
      [1000, 370, 0, 'dirt', 150], [1350, 370], [1700, 370], [1980, 370, 0], [2200, 370, 0, 'wood', 118], ...spiral, [2200, 370, 440], [2340, 370, 446], [2440, 370, 446, 'slide', 112],   // départ, spirale, plateforme
      [2520, 370, 418], [2780, 370, 262], [3040, 370, 106], [3150, 370, 48], [3225, 370, 40], [3300, 370, 58, 'sand', 112],                                          // toboggan géant, petit tremplin au bout
      [3420, 370, 0, 'sand', 150], [3700, 378, 0, 'sand', 175], [3950, 440, 0], [4105, 600, 0], [4150, 800, 0], [4090, 1000, 0], [3960, 1150, 0], [3895, 1290, 0, 'dirt', 150],                              // bac à sable
      [3880, 1450], [3880, 1700], [3835, 1900], [3690, 2060], [3450, 2110], [3100, 2110], [2800, 2110], [2480, 2100], [2220, 2010], [1990, 1840], [1750, 1722], [1500, 1700],     // tourniquet, balançoire, S
      [1100, 1700], [760, 1700], [560, 1700], [369, 1779], [290, 1970], [369, 2161], [560, 2240], [740, 2240, 0, 'wood', 124],                                       // sous le pont, boucle à gauche
      [900, 2240, 40], [1020, 2240, 74], [1147, 2215, 110], [1253, 2143, 146], [1325, 2037, 182], [1350, 1910, 214], [1350, 1830, 230], [1350, 1580, 230],           // rampe du pont
      [1350, 1400, 132], [1350, 1180, 12, 'dirt', 150], [1350, 1050, 0], [1274, 866, 0], [1090, 790, 0], [800, 790], [490, 790], [341.5, 728.5], [280, 580], [341.5, 431.5], [490, 370], [740, 370],
    ],
    lip: [[3300, 370, 58]],                      // la piste s'arrête net ici : on s'envole
    bumps: [{ p: [4146, 740], h: 26, len: 118 }, { p: [4112, 965], h: 27, len: 118 }, { p: [3920, 1225], h: 28, len: 112 }],   // dunes, puis le rebord du bac
    open: (x, z, y) => y > 92 && x > 1200 && x < 1500 && z > 1300 && z < 1870,             // le haut du pont n'a pas de garde-corps
    bank: (x, z, y) => Math.abs(Math.hypot(x - 2200, z - 700) - 330) < 60 && y > 20 && y < 425 ? -.11 : 0,
    wide: [{ p: [3880, 1700], len: 330, extra: 112 }],
    loops: [], ramps: [], bumpers: [],
    pads: [{ p: [1120, 370], lat: -70 }, { p: [2395, 370, 446], lat: 0, w: 120 }, { p: [700, 1700], lat: 0 }],
    /* boîtes : [x, z, hauteur de la piste à cet endroit, hauteur au-dessus du sol] ; celles du saut se prennent en l'air */
    boxes: [[1860, 370, 0, 0], [3600, 372, 0, 84], [3300, 2110, 0, 0], [2220, 2010, 0, 0], [640, 2240, 0, 0], [1090, 790, 0, 0]],
    hazards: [{ p: [1330, 370], lat: 48, r: 92 }, { p: [1470, 1700], lat: 0, r: 112 }, { p: [330, 560], lat: 40, r: 70 }],
    props: [{ p: [3700, 378], lat: 120, kind: 'ball' }, { p: [2560, 2100], lat: -90, kind: 'ball' }, { p: [1000, 1700], lat: 100, kind: 'ball' }, { p: [420, 1750], lat: -100, kind: 'cone' }, { p: [430, 2190], lat: -100, kind: 'crate' }, { p: [600, 790], lat: 110, kind: 'crate' }, { p: [600, 790], lat: 70, kind: 'cone' }],
    cuts: [
      { pts: [[1840, 370], [2020, 180], [2260, 106], [3000, 106], [3240, 104], [3450, 136], [3700, 310]], cost: .75 },          // tout droit, au pied du toboggan
      { pts: [[4150, 780], [3720, 1180], [3520, 1500], [3330, 2090]], cost: .5 },                                    // à travers le bac à sable, sans passer par le tourniquet
      { pts: [[1980, 1830], [1740, 1420], [1600, 1080], [1290, 868]], cost: 1 },                                     // par les herbes : il évite toute la boucle et le pont
    ],
    disc: { p: [3880, 1700], R: 236, h: 13, w: 1.05, hub: 31 },                             // tourniquet : il tourne toujours, dans le sens des aiguilles d'une montre
    saws: [{ p: [800, 790], hl: 205, h: 44 }],                                             // planche à bascule, sur toute la largeur
    swing: { p: [2800, 2110], L: 545, top: 590, amp: .84, T: 4.3, w: 92 },                 // balançoire : le siège traverse la piste
    fall: { x: 1499, z: 1700, w: 164, y: 214 },                                             // cascade : l'eau tombe du bord du pont dans la flaque
    /* passants : chacun a son couloir, plus large que ses bras tendus (REACH), à l'écart de la spirale, du pont et des autres passants */
    walkers: [
      { who: 'boy', x: 1210, z0: -260, z1: 575, v: 150, ph: .42 }, { who: 'dad', x: 1530, z0: -330, z1: 850, v: 168, ph: .238 },
      { who: 'dad', x: 1010, z0: 1190, z1: 1878, v: 150, ph: .3 }, { who: 'boy', x: 2430, z0: 1560, z1: 2620, v: 160, ph: .75 },
    ],
    pigeons: [{ p: [1740, 370], n: 8 }, { p: [3450, 2110], n: 10 }, { p: [660, 1700], n: 7 }, { p: [560, 2240], n: 9 }],
    sandbox: { x0: 3240, x1: 4372, z0: 76, z1: 1196 },
  };
})();

const THEMES = [
  { key: 'sand', name: { fr: 'Bac à sable', en: 'Sandbox' }, deco: 'sand', grip: 9, style: 'dirt', haz: ['water', 'water', 'water'],
    theme: { outside: 0x8b6c47, frame: 0xa9773f, ground: '#ecd7a6', road: '#c9a56b', kerb: '#b98f55', kerbDark: '#8c6a3c', cut: '#a37f49', dust: 0xe6cf9c, blocks: [0xe5383b, 0x2f6fed, 0xf6b40e, 0x2fb26a], sky: 0x9fd4f5, skyG: .885 } },
  { key: 'garden', name: { fr: 'Jardin', en: 'Garden' }, deco: 'garden', grip: 10, style: 'dirt', haz: ['mud', 'water', 'mud'],
    theme: { outside: 0x478a41, frame: 0x8a5a2b, ground: '#7fbf6a', road: '#d4b78d', kerb: '#bf9c6f', kerbDark: '#7c5f3c', cut: '#9c7f55', dust: 0xd8c19a, blocks: [0xf4f1ea, 0xc8643c], sky: 0xa9dcf7, skyG: .8 } },
  { key: 'dirt', name: { fr: 'Piste de terre', en: 'Dirt track' }, deco: 'dirt', grip: 9.5, style: 'dirt', haz: ['mud', 'mud', 'water'],
    theme: { outside: 0x7a4f2e, frame: 0x4a2f1a, ground: '#c98a55', road: '#7a4f30', kerb: '#6f4829', kerbDark: '#3f2714', cut: '#5a3a22', dust: 0xb98660, blocks: [0xe23b3b, 0xf6f4ee], sky: 0xf1cfa5, skyG: .93, sun: 0xffc998, sunI: .66, hemi: 0xffe6d8, hemiG: 0xa97a5a, hemiI: .78, spriteTint: 0xfff0e2 } },
  { key: 'parking', name: { fr: 'Parking', en: 'Car park' }, deco: 'parking', grip: 11.5, style: 'asphalt', haz: ['oil', 'oil', 'oil'],
    theme: { outside: 0x33373f, frame: 0xf2c230, ground: '#4b5059', road: '#6a707a', kerb: '#d8d8d2', kerbDark: '#2a2c31', cut: '#3a3e47', dust: 0xc9ccd2, blocks: [0xff7a1a, 0xf6f4ee], sky: 0x9fb2c6, skyG: .925, sun: 0xffc4a0, sunI: .6, hemi: 0xf0e2ff, hemiG: 0x77698a, hemiI: .84, spriteTint: 0xf4e8f6 } },
  { key: 'park', name: { fr: 'Aire de jeux', en: 'Playground' }, deco: 'park', grip: 9.5, style: 'park', haz: ['water', 'water', 'water'], layout: PARK, extra: ['sand', 'wood'],
    theme: { outside: 0x4f8a35, frame: 0x8a5a2b, ground: '#5c9a3c', road: '#a57a4e', kerb: '#8d6a43', kerbDark: '#5d4529', cut: '#7d5c39', dust: 0xcfa878, blocks: [0xa9764a, 0x96663d, 0xb98656, 0x8a5c36], sky: 0x9fcdf2, skyG: .955, sun: 0xfff0d2, sunI: .72, hemi: 0xf4f8ff, hemiG: 0x86a060, hemiI: .74, groundTint: 0xe9dfd2 } },
];
const TRACK_ORDER = [4, 0, 1, 2, 3];              // ordre d'affichage dans le menu : l'aire de jeux d'abord

/* Le point du tracé le plus proche. Avec y, on tient compte de la hauteur : là où la piste passe au-dessus d'elle-même, on trouve le bon étage. NEAR.d est toujours la distance à plat. */
function nearestOn(tr, x, z, y) {
  let b = 1e18, bi = 0; const sx = tr.sx, sz = tr.sz, sy = tr.sy, n = tr.N, tall = y !== undefined && tr.relief;
  for (let i = 0; i < n; i++) { const dx = sx[i] - x, dz = sz[i] - z, dy = tall ? sy[i] - y : 0, d = dx * dx + dz * dz + dy * dy; if (d < b) { b = d; bi = i; } }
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
  if (!(tr.relief && y > 70) && y !== 999) for (const c of tr.cuts) {      // les raccourcis sont tous au niveau du sol ; 999 : on ne regarde que la piste
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
    let b = 1e18, bj = 0; for (let j = 0; j < c.M; j++) { const dx = c.sx[j] - x, dz = c.sz[j] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    const d = Math.sqrt(b), m = d - c.half;
    if (m < HIT.m) { HIT.m = m; HIT.d = d; HIT.x = c.sx[bj]; HIT.z = c.sz[bj]; HIT.cut = c.k; HIT.j = bj; }
  }
  return HIT;
}
/* Hauteur du sol au point (x, z), en partant du point de piste i (on glisse jusqu'au plus proche : on ne change jamais d'étage). GP = { i, lat }.
   Sans bord d'un côté (pont), on tombe à zéro ; le long d'un chemin de terre, le talus descend en pente. */
const GP = { i: 0, lat: 0 };
function groundY(tr, x, z, i) {
  if (!tr.relief) return 0;
  const n = tr.N, sx = tr.sx, sz = tr.sz, q = k => { const dx = sx[k] - x, dz = sz[k] - z; return dx * dx + dz * dz; };
  let d = q(i), k; for (let g = 0; g < 60; g++) { if (q(k = (i + 1) % n) < d || q(k = (i - 1 + n) % n) < d) { i = k; d = q(k); } else break; }
  const u = (x - sx[i]) * tr.tx[i] + (z - sz[i]) * tr.tz[i], j = (u >= 0 ? i + 1 : i - 1 + n) % n, uj = Math.abs((x - sx[j]) * tr.tx[j] + (z - sz[j]) * tr.tz[j]), f = tr.lip[u >= 0 ? i : j] ? (u >= 0 ? 0 : 1) : Math.abs(u) / (Math.abs(u) + uj || 1);
  if (Math.abs(u) > 45) { GP.i = i; GP.lat = Math.sqrt(d) + 1e3; return 0; }      // ce point de piste est ailleurs (on est loin, sur un raccourci) : ici, c'est la pelouse
  const lat = -(x - sx[i]) * tr.tz[i] + (z - sz[i]) * tr.tx[i], over = Math.abs(lat) - tr.half[i] - 8; GP.i = i; GP.lat = lat;
  let y = tr.sy[i] + (tr.sy[j] - tr.sy[i]) * f; if (over > 0) return tr.surf[i] === SURF.dirt || tr.surf[i] === SURF.sand ? Math.max(0, y - over * .9) : 0;
  y += (tr.bk[i] + (tr.bk[j] - tr.bk[i]) * f) * lat;
  const D = tr.disc; if (D) { const r = D.R - Math.hypot(x - D.x, z - D.z); if (r > 0 && y < 30) y += Math.min(1, r / 26) * D.h; }
  for (const w of tr.saws) { const a = (x - w.x) * w.ca + (z - w.z) * w.sa; if (Math.abs(a) < w.hl && Math.abs(lat) < w.w) y = Math.max(y, sawY(w, a)); }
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
  let j = Math.min(cu.M - 1, cu.g0 + 2); while (j < cu.g1 && !clear(j)) j++; return j;
}
/* Écarts où la main peut reposer une voiture au point i : au milieu ou de chaque côté, mais seulement au milieu entre deux rambardes. */
function spawnLats(tr, i) { return !tr.relief ? [0, 85, -85] : tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide ? [0] : [0, 62, -62]; }
/* La main géante, qui descend du ciel jusqu'au point (x, z) à la hauteur y, toucherait-elle quelque chose ? Tablier ou rambarde plus haut ou tout près, portiques, balançoire, passants. */
function overhead(tr, x, z, y) {
  if (!tr.relief) return false; const i0 = nearestOn(tr, x, z, y).i, deck = i => tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide;
  if (deck(i0) && Math.abs(tr.sy[i0] - y) < 60 && NEAR.d > tr.half[i0] + 12 - HAND_R) return true;      // sur le bois : la main doit tenir entre les rambardes
  for (let i = 0; i < tr.N; i++) {
    if (!deck(i) || Math.abs((i - i0 + tr.N * 1.5) % tr.N - tr.N / 2) < 45) continue; const dx = tr.sx[i] - x, dz = tr.sz[i] - z, r = tr.half[i] + 12 + HAND_R; if (Math.abs(dx) > r || Math.abs(dz) > r) continue; if (tr.sy[i] - y > -75 && Math.hypot(dx, dz) < r) return true;      // un autre tablier, plus haut ou voisin
  }
  for (const cu of tr.cuts) { const j = cu.gate, W2 = gateHalf(tr, cu), dx = x - cu.sx[j], dz = z - cu.sz[j], w = Math.max(-W2, Math.min(W2, -dx * cu.tz[j] + dz * cu.tx[j])); if (Math.hypot(dx + cu.tz[j] * w, dz - cu.tx[j] * w) < HAND_R + 12) return true; }
  const box = (cx, cz, hx, hz) => Math.abs(x - cx) < hx + HAND_R && Math.abs(z - cz) < hz + HAND_R, s = tr.swing;
  return box(2347, 370, 130, 190) || (!!s && box(s.x, s.z, 222, 306)) || (!!tr.LY.fall && box(1590, 1560, 180, 110));   // portique du toboggan, balançoire, cascade et son tuyau
}

/* Relief d'un tracé : hauteurs, dévers, nature du sol et largeur, point par point. Les changements de pente sont arrondis, sauf au bord d'un saut. */
function reliefOf(LY, P, cum, step, o) {
  const { N, sx, sz, sy, bk, surf, open, lip, half } = o, n = P.length; let h = 0, sf = 'dirt', w = LY.half; const K = [];
  for (let i = 0; i < n; i++) { const p = P[i]; if (p[2] !== undefined) h = p[2]; if (p[3]) sf = p[3]; if (p[4]) w = p[4]; K.push({ s: cum[i * 16], h, sf, w }); }
  K.push({ s: cum[n * 16], h: K[0].h, sf: K[0].sf, w: K[0].w });
  for (let i = 0, k = 0; i < N; i++) { const d = i * step; while (K[k + 1].s <= d) k++; const f = (d - K[k].s) / (K[k + 1].s - K[k].s); sy[i] = K[k].h + (K[k + 1].h - K[k].h) * f; surf[i] = SURF[K[k].sf]; half[i] = K[k].w; }
  const near = p => { let b = 1e18, bi = 0; for (let i = 0; i < N; i++) { const dx = sx[i] - p[0], dz = sz[i] - p[1], dy = sy[i] - (p[2] || 0), d = dx * dx + dz * dz + dy * dy; if (d < b) { b = d; bi = i; } } return bi; };
  for (const p of LY.lip) lip[near(p)] = 1;
  const smooth = (A, r, cut) => { const B = A.slice(); for (let i = 0; i < N; i++) { let t = 0, c = 0; for (const s of [-1, 1]) for (let k = s < 0 ? 0 : 1; k <= r; k++) { const j = (i + s * k + N) % N; if (cut && k && lip[s > 0 ? (j - 1 + N) % N : j]) break; t += B[j]; c++; } A[i] = t / c; } };
  smooth(sy, 6, true); smooth(sy, 4, true); smooth(half, 9);
  for (let i = 0; i < N; i++) if (sy[i] < .4) sy[i] = 0;
  for (let i = 0; i < N; i++) if (lip[i]) for (let k = 1; k < 26; k++) sy[(i + k) % N] = 0;                       // après le bord, le sol est à zéro
  for (const b of LY.bumps) { const c = near(b.p), k = Math.round(b.len / step); for (let d = -k; d <= k; d++) sy[(c + d + N) % N] += b.h * .5 * (1 + Math.cos(Math.PI * d / k)); }
  for (let i = 0; i < N; i++) { bk[i] = LY.bank(sx[i], sz[i], sy[i]); open[i] = LY.open(sx[i], sz[i], sy[i]) ? 1 : 0; }
  smooth(bk, 12);
}
function buildTrack(def, index) {
  const LY = def.layout || LAYOUT, P = LY.pts, n = P.length, raw = [], relief = !!LY.grav;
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
  const sx = new Float32Array(N), sz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), half = new Float32Array(N).fill(LY.half);
  const sy = new Float32Array(N), bk = new Float32Array(N), surf = new Uint8Array(N), open = new Uint8Array(N), lip = new Uint8Array(N);
  let seg = 0;
  for (let i = 0; i < N; i++) {
    const d = i * step; while (cum[seg + 1] < d) seg++;
    const f = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1), a = raw[seg], b = raw[(seg + 1) % m];
    sx[i] = a[0] + (b[0] - a[0]) * f; sz[i] = a[1] + (b[1] - a[1]) * f;
  }
  if (relief) reliefOf(LY, P, cum, step, { N, sx, sz, sy, bk, surf, open, lip, half });
  for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, q = (i + 1) % N, dx = sx[q] - sx[p], dz = sz[q] - sz[p], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
  const tr = { def, index, LY, N, L, sx, sz, tx, tz, half, sy, bk, surf, open, lip, relief, grav: LY.grav || GRAV, saws: [], cuts: [] };
  const at = (p, lat) => { nearestOn(tr, p[0], p[1], p[2] || 0); const i = NEAR.i, ca = tx[i], sa = tz[i]; lat = lat || 0; const x = sx[i] - sa * lat, z = sz[i] + ca * lat; return { i, lat, x, z, y: groundY(tr, x, z, i), a: Math.atan2(sa, ca), ca, sa }; };
  tr.at = at;
  for (const w of LY.wide) { const c = at(w.p).i, k = Math.round(w.len / 8); for (let d = -k; d <= k; d++) half[((c + d) % N + N) % N] += w.extra * .5 * (1 + Math.cos(Math.PI * d / k)); }

  // raccourcis : une ligne brisée rééchantillonnée ; g0..g1 = la partie située hors de la piste principale
  tr.cuts = LY.cuts.map((c, k) => {
    const pts = []; for (let s = 0; s < c.pts.length - 1; s++) { const a = c.pts[s], b = c.pts[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.max(1, Math.round(len / 8)); for (let j = s ? 1 : 0; j <= q; j++) pts.push([a[0] + (b[0] - a[0]) * j / q, a[1] + (b[1] - a[1]) * j / q]); }
    const M = pts.length, cu = { k, cost: c.cost, half: 102, M, sx: new Float32Array(M), sz: new Float32Array(M), tx: new Float32Array(M), tz: new Float32Array(M), g0: -1, g1: -1 };
    for (let j = 0; j < M; j++) { cu.sx[j] = pts[j][0]; cu.sz[j] = pts[j][1]; }
    for (let j = 0; j < M; j++) { const p = Math.max(0, j - 1), q = Math.min(M - 1, j + 1), dx = cu.sx[q] - cu.sx[p], dz = cu.sz[q] - cu.sz[p], l = Math.hypot(dx, dz) || 1; cu.tx[j] = dx / l; cu.tz[j] = dz / l; }
    cu.iA = at(c.pts[0]).i; cu.iB = at(c.pts[c.pts.length - 1]).i;
    for (let j = 0; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j], 0); if (NEAR.d > half[NEAR.i] + 6) { if (cu.g0 < 0) cu.g0 = j; cu.g1 = j; } }
    cu.x0 = Math.min(...cu.sx) - 160; cu.x1 = Math.max(...cu.sx) + 160; cu.z0 = Math.min(...cu.sz) - 160; cu.z1 = Math.max(...cu.sz) + 160;
    return cu;
  });

  tr.ramps = LY.ramps.map(r => { const q = at(r.p, r.lat); return Object.assign(q, { w: 2 * half[q.i] + 4, len: 72, h: 24 }); });   // un tremplin occupe toute la largeur : on ne peut pas le prendre à moitié
  tr.pads = LY.pads.map(r => Object.assign(at(r.p, r.lat), { w: r.w || 70, len: 84 }));
  tr.bumpers = LY.bumpers.map(r => Object.assign(at(r.p, r.lat), { r: 29.5, pulse: 0 }));
  tr.loops = LY.loops.map(r => Object.assign(at(r.p, r.lat), { R: 110, hw: 50, shift: -122, adv: 60, bypass: 114 }));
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
  tr.hazards = LY.hazards.map((r, k) => Object.assign(at(r.p, r.lat), { r: r.r, kind: def.haz[k % def.haz.length] }));
  tr.propSpots = LY.props.map(r => Object.assign(at(r.p, r.lat), { kind: r.kind }));
  tr.boxSpots = []; for (const p of LY.boxes) for (const lat of [-80, 0, 80]) tr.boxSpots.push(Object.assign(at(p, lat), { up: p[3] || 0 }));
  // aire de jeux : tourniquet, planches à bascule, balançoire, passants, pigeons
  if (LY.disc) { tr.disc = Object.assign(at(LY.disc.p), LY.disc); tr.disc.y = 0; }
  tr.saws = (LY.saws || []).map(r => Object.assign(at(r.p), { hl: r.hl, h: r.h, w: half[at(r.p).i] + 4, tilt: 1 }));
  if (LY.swing) tr.swing = Object.assign(at(LY.swing.p), LY.swing);
  tr.walkers = (LY.walkers || []).map(r => Object.assign({ x: r.x, z0: r.z0, z1: r.z1 }, r)); tr.flocks = (LY.pigeons || []).map(r => Object.assign(at(r.p), { n: r.n }));
  tr.noSpawn = new Uint8Array(N);                // là où l'on ne repose jamais une voiture : toboggan, saut, pont sans bord, tourniquet, bascule
  if (relief) for (let i = 0; i < N; i++) { const near = (q, d) => q && Math.hypot(sx[i] - q.x, sz[i] - q.z) < d && sy[i] < 60; if (surf[i] === SURF.slide || open[i] || (surf[i] === SURF.sand && sx[i] < 3760) || near(tr.disc, 330) || near(tr.saws[0], 320) || near(tr.swing, 230)) tr.noSpawn[i] = 1; }
  for (const cu of tr.cuts) cu.gate = gateSpot(tr, cu);
  if (relief) for (let i = 0; i < N; i++) if (!tr.noSpawn[i] && (Math.abs(sy[(i + 8) % N] - sy[(i - 8 + N) % N]) > 16 * step * .3 || spawnLats(tr, i).some(w => overhead(tr, sx[i] - tz[i] * w, sz[i] + tx[i] * w, sy[i])))) tr.noSpawn[i] = 1;
  tr.obst = tr.bumpers.map(b => ({ i: b.i, lat: b.lat })).concat(tr.hazards.map(h => ({ i: h.i, lat: h.lat })));
  tr.grid = slot => { const i = N - 9 - 13 * (slot >> 1), lat = (slot % 2 ? 1 : -1) * 58; return { i, x: sx[i] - tz[i] * lat, z: sz[i] + tx[i] * lat, y: sy[i], a: Math.atan2(tz[i], tx[i]) }; };

  // barrières : des blocs le long des bords de la piste et des raccourcis, sauf là où deux portions se rejoignent
  tr.blocks = [];
  const edge = (ex, ez, etx, etz, hw, cnt, closed, main) => {
    for (const s of [-1, 1]) {
      let last = null, first = false;
      for (let i = 0; i <= (closed ? cnt : cnt - 1); i++) {
        const j = i % cnt, w = (typeof hw === 'number' ? hw : hw[j]) + 8, px = ex[j] - etz[j] * s * w, pz = ez[j] + etx[j] * s * w;
        const ey = main ? sy[j] : 0, bare = main && (open[j] || surf[j] === SURF.wood || surf[j] === SURF.slide);   // les parties en bois et le toboggan ont leurs propres bords
        if (bare || trackHit(tr, px, pz, undefined, ey).m < 6 || px < 12 || px > WW - 12 || pz < 12 || pz > WH - 12) { if (last && tr.blocks.length) tr.blocks[tr.blocks.length - 1].end = true; last = null; first = true; continue; }
        if (!last) { last = [px, pz, ey]; continue; }
        const dx = px - last[0], dz = pz - last[1], d = Math.hypot(dx, dz);
        if (d >= 26) { tr.blocks.push({ x: (px + last[0]) / 2, z: (pz + last[1]) / 2, y: (ey + last[2]) / 2, p: Math.atan2(ey - last[2], d), a: Math.atan2(dz, dx), len: d, alive: true, end: first }); last = [px, pz, ey]; first = false; }
      }
    }
  };
  edge(sx, sz, tx, tz, half, N, true, true);
  for (const cu of tr.cuts) edge(cu.sx, cu.sz, cu.tx, cu.tz, cu.half, cu.M, false);
  tr.ends = tr.blocks.filter(b => b.end);         // les bouts de barrière forment des coins : ils sont testés un par un
  for (const s of tr.solids) if (s.rail) { const n = Math.max(1, Math.round(2 * s.hl / 28)), l = 2 * s.hl / n; for (let k = 0; k < n; k++) { const d = -s.hl + (k + .5) * l; tr.blocks.push({ x: s.x + s.c * d, z: s.z + s.s * d, y: 0, p: 0, a: s.a, len: l, alive: true, fixed: true }); } }
  return tr;
}
const TRACKS = THEMES.map(buildTrack);
