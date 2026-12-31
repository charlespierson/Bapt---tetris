'use strict';
/* Les circuits : un tracé par monde. LAYOUT : le canyon ; BEACH : la plage ; GARDEN : le jardin ; CITY : le parking ; ARENA : l'arène. PARK : l'aire de jeux, un tracé en relief
   (spirale en bois, toboggan, bac à sable, tourniquet, pont, planche à bascule) avec ses propres obstacles. */
const WIDER = 2900, LONGER = 3000, WW = 7000 + WIDER + LONGER, WH = 2900, STEP = 1 / 120, TAU = Math.PI * 2, GRAV = 1300;
const CAR_HL = 47, CAR_HW = 35, AXLE = 30.4;     // forme de choc d'une voiture : un rectangle aux mesures du modèle affiché (demi-longueur, demi-largeur) ; AXLE = distance du centre aux essieux
const CAR_COLORS = [
  { fr: 'rouge', en: 'red', hex: 0xe5383b, css: '#e5383b' }, { fr: 'bleu', en: 'blue', hex: 0x2f6fed, css: '#2f6fed' },
  { fr: 'jaune', en: 'yellow', hex: 0xf6b40e, css: '#f6b40e' }, { fr: 'vert', en: 'green', hex: 0x2fb26a, css: '#2fb26a' },
  { fr: 'orange', en: 'orange', hex: 0xff7a12, css: '#ff7a12' }, { fr: 'violet', en: 'purple', hex: 0x8a46ea, css: '#8a46ea' }, { fr: 'rose', en: 'pink', hex: 0xff62b0, css: '#ff62b0' }, { fr: 'turquoise', en: 'turquoise', hex: 0x14bfc6, css: '#14bfc6' },      // les quatre dernières ne servent que dans l'arène, où l'on peut être huit
];
/* Canalisation : un tuyau de béton rond que la piste traverse. R = rayon, half = demi-largeur où l'on roule (au-delà, la paroi devient trop raide), lip = longueur de l'évasement à chaque bout. */
const PIPE = { R: 195, half: 168, lip: 130 };
function pipeDip(lat) { const a = Math.min(Math.abs(lat), PIPE.R - 4); return PIPE.R - Math.sqrt(PIPE.R * PIPE.R - a * a); }
const GRAND = { len: 206, h: 50, w: 300 };           // grand tremplin : toute la largeur de la route
const TREMPLIN = { len: 124, h: 30, w: 172, soft: true };     // tremplin en bois posé sur la moitié de la route : on le prend, ou on passe à côté
const SURF = { dirt: 0, wood: 1, slide: 2, sand: 3 };   // nature du sol, point par point (circuits en relief)
const HAND_R = 100;   // HAND_R : rayon de la main géante
const NEAR = { d: 0, i: 0 }, HIT = { m: 0, mainM: 0, mi: 0, d: 0, x: 0, z: 0, cut: -1, j: 0 };

function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Un arc de cercle : centre, rayon, angles en degrés (0 = à droite, 90 = en bas), n = nombre de points après le premier. */
function arc(cx, cz, r, a0, a1, n) { const out = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return out; }
/* Des points alignés, du premier au dernier compris. */
function line(x0, z0, x1, z1, n) { const out = []; for (let k = 0; k <= n; k++) out.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); return out; }
/* Les mêmes points, mais la piste monte (ou descend) de h0 à h1 tout le long. sf, w : nature du sol et demi-largeur à partir du premier point. */
function climb(P, h0, h1, sf, w) { const n = P.length - 1; return P.map((p, k) => k || !sf ? [p[0], p[1], h0 + (h1 - h0) * k / n] : [p[0], p[1], h0, sf, w]); }

/* Chaque point : [x, z, hauteur, nature du sol, demi-largeur] ; ce qui n'est pas écrit garde la valeur du point précédent.
   half = demi-largeur de la route ; run = largeur de la bande de gravier de chaque côté, avant le mur (réduite toute seule là où la place manque, et sur les ponts).
   Les éléments sont posés par coordonnées : ils s'accrochent au point le plus proche du tracé (lat = décalage vers la droite du pilote). La route est libre : ce qui peut gêner est dans le gravier, au bord.
   Raccourcis (cuts) : cost = part de la jauge de boost consommée ; avec moins que ça, on y roule moins vite. slow = freinage quand la jauge est vide, réglé pour qu'on n'y perde jamais beaucoup.
   Chaque monde a son pont (la piste passe au-dessus d'elle-même), son saut du pont (fly), sa cascade (fall), ses flaques et sa route à traverser (street). */

/* Le canyon : un grand huit. Deux longues diagonales se croisent : l'une grimpe entre les rochers, franchit un pont suspendu et finit par sauter de la falaise ; l'autre passe dessous. */
const DIA = s => [3541.5 - .76604 * s, 2329.4 - .64279 * s], DIAL = (s, l) => { const p = DIA(s); return [p[0] + .64279 * l, p[1] - .76604 * l]; };      // un point de la diagonale qui monte, à la distance s ; l = écart vers la droite
const LAYOUT = {
  half: 150, run: 115, grav: 850, talus: .55,
  pts: [
    ...line(4700, 390, 8500, 390, 8), ...arc(8850, 1090, 700, -90, 50, 5), [8875, 1978], ...arc(7872, 1640, 900, 50, 90, 2),                       // la grande ligne droite, la grande courbe de droite
    ...line(7400, 2540, 4500, 2540, 6), ...arc(4120, 1640, 900, 90, 130, 2),                                                                     // la ligne droite du bas
    [...DIA(170), 0], [...DIA(420), 62], [...DIA(700), 142], [...DIA(960), 216], [...DIA(1010), 226, 'wood', 124], [...DIA(1180), 230], [...DIA(1344), 230], [...DIA(1510), 230], [...DIA(1690), 226, 'dirt', 150],      // la montée, le pont suspendu
    [...DIA(1800), 218], [...DIA(2050), 158], [...DIA(2230), 112], [...DIA(2330), 96], [...DIA(2400), 98], [...DIA(2500), 0], ...arc(1000, 1030, 640, -50, -180, 4), [360, 1465], ...arc(1000, 1900, 640, -180, -310, 4),      // la descente, le saut de la falaise, la boucle de gauche
    [1880, 1996.5], [2300, 1644.1], [2720, 1291.6], [3140, 939.2], ...arc(4120, 1290, 900, -130, -90, 2),                                              // sous le pont, et retour sur la grande ligne droite
  ],
  lip: [[...DIA(2400), 98]], bumps: [], open: (x, z, y) => y > 200 && Math.abs((x - 2512) * -.76604 + (z - 1465.4) * -.64279) < 250,
  wide: [],
  /* Looping : on y entre par la voie de gauche, on en sort encore plus à gauche ; la voie de droite permet de passer à côté. */
  loops: [{ p: [7300, 2540], lat: -34 }],
  pads: [{ p: [5300, 390], lat: -62 }, { p: [3420, 704], lat: 0 }, { p: [2090, 1820], lat: 0 }],
  ramps: [],
  bumpers: [{ p: [9550, 1200], lat: -212 }, { p: [1000, 2540], lat: -212 }],
  boxes: [[2230, 1230, 200, 0], [420, 1750, 0, 0], [3050, 1015, 0, 0]],
  hazards: [{ p: [2650, 1350], lat: 0, r: 108, kind: 'water' }, { p: [8740, 2090], lat: 84, r: 58, kind: 'water' }, { p: [420, 2180], lat: 84, r: 60, kind: 'water' }],
  props: [{ p: [9550, 1090], lat: -205, kind: 'tyre' }, { p: [3700, 520], lat: 200, kind: 'crate' }, { p: [1900, 1980], lat: -200, kind: 'barrel' }, { p: [8100, 390], lat: 205, kind: 'cone' }, { p: [6200, 2540], lat: -200, kind: 'crate' }, { p: [900, 400], lat: -205, kind: 'barrel' }],
  arches: [[4950, 390], [8000, 390]],
  cuts: [
    { pts: [[8120, 390], [8430, 565], [8620, 900], [8625, 1010, 0], [8625, 1150, 46, 1], [8620, 1350], [8430, 1800], [8130, 2200], [7770, 2510]], cost: .5 },
    { pts: [DIA(1090), [...DIAL(1190, -14), 228], [...DIAL(1260, -42), 231], [...DIAL(1340, -84), 232], [...DIAL(1470, -170), 236], [...DIAL(1590, -262), 258, 1], [1830, 1465], [1450, 1400], [1050, 1300], [740, 1290], [500, 1390], [372, 1580]], cost: .75, slow: 1.8, fly: 170 },      // on s'envole du pont suspendu vers l'ouest
    { pts: [[362, 1700], [470, 1880], [640, 1990, 0], [800, 2055, 56], [960, 2090, 66], [1080, 2105, 86, 1], [1350, 2120], [1600, 2120], [1800, 2063]], cost: .5, slow: 1.3 },
  ],
  fall: { x: 2622, z: 1372, w: 170, y: 214, a: -50 },
  street: { x0: 5450, x1: 6950, walk: 190 },
};

/* La plage : plus de 5 000 unités de ligne droite, le bord de mer, un détour par les dunes où l'on bondit, puis la promenade en planches qui s'enroule et passe au-dessus de la piste.
   La marée monte et redescend sur la piste (tide). La route finit en cale de mise à l'eau (end). */
const BEACH = {
  half: 150, run: 115, grav: 850, ai: 1.06,       // ai : ce circuit est facile à conduire, les ordinateurs y roulent un peu plus vite
  pts: [
    ...line(2750, 480, 8200, 480, 10), ...arc(8500, 1430, 950, -90, 90, 8),                  // départ, grand virage qui descend vers la mer
    ...line(8050, 2380, 5000, 2380, 6), [4500, 2310], [4150, 2000], [3820, 1740], [3400, 1690], [3000, 1820], [2700, 2110], [2380, 2330], [2000, 2385], [1620, 2380], [1250, 2380],      // le long de l'eau, avec un détour par les dunes
    ...arc(900, 1830, 550, 90, 270, 5), [1250, 1280], [1620, 1280],
    ...climb(arc(2000, 1620, 340, -90, 180, 9), 0, 206, 'wood', 124), [1660, 1450, 212], [1660, 1270, 212], [1660, 1080, 205],                                  // la promenade en planches : elle s'enroule et repasse au-dessus
    ...climb(arc(2060, 880, 400, 180, 270, 3), 158, 0), [2320, 480, 0, 'dirt', 150],
  ],
  wide: [], loops: [], bumps: [{ p: [4050, 1920], h: 32, len: 136 }, { p: [3720, 1710], h: 36, len: 136 }, { p: [2960, 1845], h: 34, len: 136 }],      // dunes
  open: (x, z, y) => y > 190 && x < 1800 && z > 1130 && z < 1560,                          // le haut du pont n'a pas de garde-corps
  pads: [{ p: [3300, 480], lat: -62 }, { p: [7850, 2380], lat: 0 }, { p: [1800, 2385], lat: 0 }],
  ramps: [],
  bumpers: [{ p: [2960, 1840], lat: 212 }, { p: [9440, 1300], lat: -212 }],
  boxes: [[4650, 480, 0, 0], [9445, 1500, 0, 0], [3420, 1692, 0, 0], [560, 1400, 0, 0], [5850, 2380, 0, 0]],
  hazards: [{ p: [1480, 1280], lat: 0, r: 108 }, { p: [9300, 1950], lat: 84, r: 58 }, { p: [430, 2000], lat: -84, r: 54 }],
  props: [{ p: [7400, 480], lat: -205, kind: 'ball' }, { p: [8200, 2380], lat: 200, kind: 'ball' }, { p: [2850, 1950], lat: -200, kind: 'crate' }, { p: [3300, 480], lat: 200, kind: 'cone' }, { p: [1100, 1280], lat: -200, kind: 'crate' }, { p: [9380, 1100], lat: -205, kind: 'tyre' }],
  arches: [[2950, 480], [7550, 480], [1500, 2380]],
  cuts: [
    { pts: [[8050, 480], [8330, 600], [8415, 780, 0], [8465, 930, 70], [8500, 1430, 70], [8498, 1580, 70], [8492, 1690, 88, 1], [8470, 1910], [8330, 2260], [8050, 2380]], cost: 1, slow: 1.4 },
    { pts: [[5000, 2380], [4350, 2412], [4130, 2412, 0], [3990, 2412, 46, 1], [3500, 2412], [2700, 2412], [2050, 2385]], cost: .5 },                                    // tout droit dans l'eau : rapide à marée basse seulement
    { pts: [[1350, 2380], [1080, 2270], [930, 2050], [900, 1830], [930, 1610], [1080, 1390], [1350, 1280]], cost: .75, slow: 1.3 },
    { pts: [[1660, 1650], [1682, 1560, 209], [1712, 1500, 212], [1758, 1430, 214], [1850, 1310, 222], [1950, 1190, 246, 1], [2100, 1010], [2270, 840], [2460, 690], [2680, 570], [2950, 490]], cost: .75, slow: 1.8, fly: 150 },      // le saut du pont, par-dessus la piste
  ],
  fall: { x: 1510, z: 1280, w: 170, y: 198, a: 180 },
  street: { x0: 5650, x1: 7150, walk: 190, end: 2090 },
  tide: { low: 2720, high: 2300, T: 38 },                                                       // bord de l'eau à marée basse et à marée haute, durée d'une marée complète
};
/* Le jardin : dans l'autre sens, entre les massifs. L'allée s'enroule autour du bassin et le traverse sur un pont de bois. Des arroseurs balayent la piste (jets : x, z, angles en degrés, portée). */
const GARDEN = {
  half: 150, run: 115, grav: 850, talus: 1.3,
  pts: [
    ...line(2350, 2480, 7850, 2480, 10), ...arc(8000, 1980, 500, 90, 0, 3).slice(1), ...arc(8950, 1980, 450, 180, 270, 3).slice(1), ...arc(8950, 980, 550, 90, -90, 6).slice(1), ...line(8500, 430, 4800, 430, 7),
    ...arc(4500, 830, 400, 270, 180, 3), [4100, 1250], ...arc(3700, 1250, 400, 0, 90, 3).slice(1), [3250, 1650], [2800, 1650], [2350, 1650], [1900, 1650], [1500, 1650], [1200, 1650],
    ...climb(arc(950, 1250, 400, 90, 360, 9), 0, 206, 'wood', 124), [1350, 1450, 212], [1350, 1660, 212], [1350, 1870, 204], ...climb(arc(1750, 2080, 400, 180, 90, 3), 152, 0), [2050, 2480, 0, 'dirt', 150],
  ],
  wide: [], loops: [{ p: [3800, 2480], lat: -34 }], bumps: [{ p: [3150, 1650], h: 40, len: 176 }, { p: [4100, 1080], h: 32, len: 150 }],      // deux buttes
  open: (x, z, y) => y > 190 && x > 1200 && x < 1500 && z > 1340 && z < 1790,
  pads: [{ p: [2900, 2480], lat: -34 }, { p: [8250, 430], lat: 0 }, { p: [2050, 1650], lat: 0 }],
  ramps: [],
  bumpers: [{ p: [3980, 1530], lat: 212 }, { p: [9490, 1000], lat: 212 }],
  boxes: [[4500, 2480, 0, 0], [9290, 550, 0, 0], [2700, 1650, 0, 0], [5200, 430, 0, 0]],
  hazards: [{ p: [1170, 1650], lat: 0, r: 104, kind: 'water' }, { p: [8650, 1620], lat: -84, r: 56, kind: 'water' }, { p: [4110, 760], lat: 84, r: 58, kind: 'water' }],
  props: [{ p: [8480, 2150], lat: 200, kind: 'crate' }, { p: [9450, 760], lat: 200, kind: 'ball' }, { p: [4900, 430], lat: 200, kind: 'cone' }, { p: [2240, 1650], lat: 200, kind: 'barrel' }, { p: [3500, 1640], lat: -200, kind: 'crate' }, { p: [2600, 2480], lat: 200, kind: 'ball' }],
  arches: [[2600, 2480], [7700, 430], [3600, 1650]],
  cuts: [
    { pts: [[8500, 2080], [8490, 1700], [8490, 1400, 0], [8490, 1256, 46, 1], [8490, 1200], [8400, 760], [8200, 520], [7900, 430]], cost: .75, slow: 1.4 },
    { pts: [[4700, 430], [4350, 418], [4030, 440, 0], [3860, 520, 50], [3700, 660, 70], [3590, 800, 88, 1], [3420, 1050], [3250, 1320], [3050, 1540], [2800, 1645]], cost: .75, slow: 1.4 },
    { pts: [[1350, 1260], [1372, 1350, 209], [1402, 1410, 212], [1448, 1480, 214], [1540, 1600, 222], [1640, 1720, 246, 1], [1790, 1900], [1960, 2070], [2150, 2230], [2370, 2380], [2640, 2470]], cost: .5, slow: 1.8, fly: 150 },
  ],
  fall: { x: 1200, z: 1650, w: 170, y: 198, a: 180 },
  jets: [{ x: 3330, z: 2040, a0: 220, a1: 320, T: 5.6, len: 480 }, { x: 7400, z: 850, a0: 218, a1: 322, T: 6, len: 500 }],
  street: { x0: 5450, x1: 6950, walk: 190 },
};
/* Le parking : la plus longue ligne droite du jeu, une rampe en béton qui s'enroule jusqu'à l'étage et un saut depuis l'étage. */
const CITY = {
  half: 150, run: 115, grav: 850, deck: 'beton',
  pts: [
    ...line(1950, 450, 8650, 450, 12), ...arc(8950, 850, 400, -90, 0, 3), [9350, 1250], [9350, 1650], ...arc(8950, 2050, 400, 0, 90, 3), ...line(8450, 2450, 4450, 2450, 8),
    ...arc(4000, 2050, 400, 90, 180, 3), [3600, 1650, 0], ...climb(arc(3980, 1270, 380, 180, 450, 9), 0, 206, 'wood', 132), [3790, 1650, 212], [3590, 1650, 212], [3300, 1650, 212], [3000, 1650, 212], [2820, 1650, 196],      // la rampe en colimaçon, l'étage
    [2400, 1650, 98], [2060, 1650, 16], [1950, 1650, 0, 'dirt', 150], ...arc(1950, 2050, 400, 270, 180, 3).slice(1), ...arc(1150, 2050, 400, 0, 90, 3).slice(1), ...arc(950, 2050, 400, 90, 180, 3), [550, 1650], [550, 1250], ...arc(950, 850, 400, 180, 270, 3), [1430, 450],
  ],
  wide: [], loops: [{ p: [550, 1700], lat: -34 }], bumps: [],
  open: (x, z, y) => y > 190 && z > 1550 && z < 1760 && x > 2920 && x < 3330,
  pads: [{ p: [2700, 450], lat: 62 }, { p: [4800, 450], lat: -62 }, { p: [8300, 2450], lat: 0 }, { p: [550, 1130], lat: 0 }],
  ramps: [{ p: [3600, 450], lat: 72 }, { p: [5350, 450], lat: 0, big: true }, { p: [7850, 2450], lat: 0, big: true }],
  bumpers: [{ p: [3720, 2330], lat: -212 }, { p: [9340, 2200], lat: -212 }],
  boxes: [[4250, 450, 0, 0], [9350, 1500, 0, 0], [2950, 1650, 212, 0], [700, 2350, 0, 0]],
  hazards: [{ p: [3600, 1490], lat: 0, r: 104, kind: 'water' }, { p: [9350, 1700], lat: 84, r: 58, kind: 'water' }, { p: [1540, 2120], lat: -84, r: 56, kind: 'water' }],
  props: [{ p: [5200, 450], lat: -205, kind: 'cone' }, { p: [5280, 450], lat: -205, kind: 'cone' }, { p: [9300, 2250], lat: -200, kind: 'tyre' }, { p: [3650, 2150], lat: 200, kind: 'barrel' }, { p: [1700, 1720], lat: 200, kind: 'crate' }, { p: [560, 2150], lat: -200, kind: 'crate' }],
  arches: [[2150, 450], [7900, 450]],
  cuts: [
    { pts: [[8350, 450], [8660, 580], [8780, 900], [8780, 1010, 0], [8780, 1150, 46, 1], [8780, 1450], [8780, 2000], [8660, 2320], [8350, 2450]], cost: .75 },
    { pts: [[3340, 1650], [3230, 1672, 212], [3160, 1702, 212], [3080, 1748, 214], [2960, 1840, 222], [2840, 1940, 246, 1], [2600, 2110], [2300, 2270], [1950, 2380], [1600, 2430], [1200, 2450]], cost: .5, slow: 1.8, fly: 150 },
    { pts: [[2010, 1650], [1700, 1650], [1480, 1640, 0], [1330, 1610, 56], [1190, 1560, 70], [1080, 1500, 88, 1], [900, 1380], [720, 1200], [570, 980]], cost: 1, slow: 2 },
  ],
  fall: { x: 3600, z: 1496, w: 170, y: 198, a: -90 },
  street: { x0: 5600, x1: 7100, walk: 190 },
};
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

/* L'aire de jeux. Chaque point : [x, z, hauteur, surface, demi-largeur] ; surface et demi-largeur valent jusqu'au prochain changement.
   La piste passe au-dessus d'elle-même deux fois : dans la spirale et sur le pont. */
const PARK = (() => {
  const spiral = []; for (let d = 30; d <= 330; d += 30) { const a = d * Math.PI / 180; spiral.push([4600 + 330 * Math.sin(a), 700 - 330 * Math.cos(a), Math.max(0, 440 * (d - 14) / 336)]); }
  return {
    half: 150, run: 100, grav: 850,
    pts: [
      [2350, 370, 0, 'dirt', 150], [2850, 370], [3350, 370], [3850, 370], [4380, 370, 0], [4600, 370, 0, 'wood', 118], ...spiral, [4600, 370, 440], [4740, 370, 446], [4840, 370, 446, 'slide', 112],   // ligne droite du départ, spirale, plateforme
      [4920, 370, 418], [5180, 370, 262], [5440, 370, 106], [5550, 370, 48], [5625, 370, 40], [5700, 370, 58, 'sand', 112],                                          // toboggan géant, petit tremplin au bout
      [5820, 370, 0, 'sand', 150], [6100, 378, 0, 'sand', 175], [6350, 440, 0], [6505, 600, 0], [6550, 800, 0], [6490, 1000, 0], [6360, 1150, 0], [6295, 1290, 0, 'dirt', 150],                              // bac à sable
      [6280, 1450], [6280, 1700], [6235, 1900], [6090, 2060], [5850, 2110], [5500, 2110], [5200, 2110], [4800, 2085], [4350, 1960], [3900, 1870], [3450, 1870], [3000, 1960], [2550, 2050], [2100, 2060],     // tourniquet, balançoire, grand S qui se prend à fond
      [1600, 2060], [1100, 2060], [810, 2060], [619, 2139], [540, 2330], [619, 2521], [810, 2600], [990, 2600, 0, 'wood', 124],                                       // ligne droite sous le pont, boucle à gauche
      [1150, 2600, 40], [1270, 2600, 74], [1397, 2575, 110], [1503, 2503, 146], [1575, 2397, 182], [1600, 2270, 214], [1600, 2190, 230], [1600, 1940, 230],           // rampe du pont
      [1600, 1760, 132], [1600, 1540, 12, 'dirt', 150], [1600, 1410, 0], [1524, 1226, 0], [1340, 1150, 0], [1050, 1150], [760, 1150], [484, 1036], [370, 760], [484, 484], [760, 370], [1250, 370], [1800, 370],      // grand virage relevé, retour sur la ligne droite
    ],
    lip: [[5700, 370, 58]],                      // la piste s'arrête net ici : on s'envole
    bumps: [{ p: [6546, 740], h: 26, len: 118 }, { p: [6512, 965], h: 27, len: 118 }, { p: [6320, 1225], h: 28, len: 112 }],   // dunes, puis le rebord du bac
    open: (x, z, y) => y > 55 && x > 1450 && x < 1750 && z > 1790 && z < 2260,             // le haut du pont n'a pas de garde-corps
    bank: (x, z, y) => Math.abs(Math.hypot(x - 4600, z - 700) - 330) < 60 && y > 20 && y < 425 ? -.11 : 0,
    wide: [{ p: [6280, 1700], len: 330, extra: 112 }],
    loops: [], ramps: [], bumpers: [],
    pads: [{ p: [2800, 370], lat: -66 }, { p: [3650, 370], lat: 66 }, { p: [4795, 370, 446], lat: 0, w: 120 }, { p: [3420, 1868], lat: -60 }],
    /* boîtes : [x, z, hauteur de la piste à cet endroit, hauteur au-dessus du sol] ; celles du saut se prennent en l'air */
    boxes: [[3250, 370, 0, 0], [6000, 372, 0, 84], [5650, 2110, 0, 0], [3700, 1868, 0, 0], [890, 2600, 0, 0], [420, 600, 0, 0]],
    hazards: [{ p: [1786, 2060], lat: 0, r: 112 }, { p: [400, 960], lat: 74, r: 58 }],
    props: [{ p: [6100, 378], lat: 205, kind: 'ball' }, { p: [4900, 2095], lat: -205, kind: 'ball' }, { p: [2600, 370], lat: 200, kind: 'ball' }, { p: [650, 2120], lat: -120, kind: 'cone' }, { p: [680, 2550], lat: -120, kind: 'crate' }, { p: [820, 1150], lat: -195, kind: 'crate' }, { p: [3300, 1900], lat: 200, kind: 'cone' }],
    arches: [[2520, 370], [4000, 370], [3310, 1890]],
    cuts: [
      { pts: [[4240, 370], [4420, 180], [4660, 106], [5400, 106], [5640, 104], [5850, 136], [6100, 310]], cost: .75 },          // tout droit, au pied du toboggan
      { pts: [[6550, 780], [6120, 1180], [5920, 1500], [5730, 2090]], cost: .5 },                                    // à travers le bac à sable, sans passer par le tourniquet
      { pts: [[1600, 2350], [1622, 2230, 214], [1642, 2170, 223], [1662, 2110, 229], [1712, 1960, 234], [1772, 1790, 259, 1], [1845, 1580], [1915, 1370], [1965, 1150], [1995, 930], [2030, 730], [2100, 570], [2230, 440], [2400, 375]], cost: .75, slow: 1.8, fly: 150 },      // le saut du pont : on s'envole tout droit par-dessus la pelouse, jusqu'à la grande ligne droite
      { pts: [[2600, 2046], [2360, 1895], [2205, 1785, 0], [2060, 1730, 36], [1920, 1684, 70], [1800, 1624, 88], [1700, 1540, 46]], cost: .5, slow: 1.3, calm: true },      // une rampe en planches monte directement sur le pont : elle évite la boucle
    ],
    disc: { p: [6280, 1700], R: 236, h: 13, w: 1.05, hub: 31 },                             // tourniquet : il tourne toujours, dans le sens des aiguilles d'une montre
    saws: [{ p: [1060, 1150], hl: 205, h: 44 }],                                            // planche à bascule, sur toute la largeur
    fall: { x: 1822, z: 2060, w: 164, y: 208 },                                             // cascade : l'eau tombe du bord du pont dans la flaque
    sandbox: { x0: 5640, x1: 6860, z0: 76, z1: 1196 },
  };
})();

/* Le monde est coupé en deux à l'abscisse X, et la moitié droite reculée de D : toutes les lignes droites qui passent par là s'allongent d'autant, les virages ne changent pas.
   street : la bande ainsi libérée devient une rue. */
function widen(LY, X, street, D) {
  D = D || WIDER; const f = x => x > X ? x + D : x, f0 = LY.fx, P = q => { const r = q.slice(); r[0] = f(q[0]); return r; }, O = o => { const r = Object.assign({}, o); if (r.p) r.p = P(r.p); if (r.q) r.q = P(r.q); if (typeof r.x === 'number') r.x = f(r.x); return r; }, out = Object.assign({}, LY);
  out.pts = []; LY.pts.forEach((a, i) => { const b = LY.pts[(i + 1) % LY.pts.length], A = P(a), B = P(b); out.pts.push(A); if ((a[0] > X) !== (b[0] > X)) { const n = Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 470); for (let k = 1; k < n; k++) out.pts.push([A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n]); } });
  for (const k of ['wide', 'loops', 'pads', 'ramps', 'bumpers', 'hazards', 'props', 'jets', 'bumps', 'saws', 'pipes']) if (LY[k]) out[k] = LY[k].map(O);
  for (const k of ['boxes', 'arches', 'lip']) if (LY[k]) out[k] = LY[k].map(P); for (const k of ['disc', 'fall']) if (LY[k]) out[k] = O(LY[k]);
  out.cuts = LY.cuts.map(c => Object.assign({}, c, { pts: c.pts.map(P) })); if (LY.sandbox) out.sandbox = Object.assign({}, LY.sandbox, { x0: f(LY.sandbox.x0), x1: f(LY.sandbox.x1) });
  const back = x => x > X + D ? x - D : x > X ? X : x; for (const k of ['open', 'bank']) if (LY[k]) out[k] = (x, z, y) => LY[k](back(x), z, y);
  out.fx = f0 ? x => f(f0(x)) : f; if (street) out.street = { x0: X + D / 2 - 750, x1: X + D / 2 + 750, walk: 190 }; else if (LY.street) out.street = Object.assign({}, LY.street, { x0: f(LY.street.x0), x1: f(LY.street.x1) }); return out;
}
/* Allonge un circuit de LONGER à l'abscisse X, puis pose le très long tuyau et ce qui rythme les nouvelles lignes droites (positions définitives, sans décalage) : add complète les listes, drop en retire ce qui gênerait (coordonnées d'origine). */
function longer(LY, X, add, drop) {
  const L = Object.assign({}, LY); for (const k in drop || {}) L[k] = LY[k].filter(o => !drop[k].some(q => { const p = o.p || o; return p[0] === q[0] && p[1] === q[1]; })); const out = widen(L, X, false, LONGER); for (const k in add) out[k] = Array.isArray(add[k]) ? (out[k] || []).concat(add[k]) : add[k]; return out;
}

/* Où poser quoi : rien ne gêne à l'entrée ni à la sortie d'un tunnel ou d'un souterrain. Un tremplin est à plus de 1 200 avant une entrée et de 900 après une sortie, le reste à plus de 300 ; un grand saut passe par-dessus la rue. Vérifié par scripts/parcours.mjs. */
/* L'aire de jeux, allongée deux fois (positions définitives, sans décalage). */
const PARK_LONG = (() => { const P = widen(PARK, 3720, true); return longer(Object.assign(P, { ramps: [{ p: [4150, 370], lat: 0, big: true }], pads: P.pads.filter(q => !(q.p[0] > 3600 && q.p[0] < 3700 && q.p[1] < 400)), boxes: P.boxes.map(q => q[0] === 3250 ? [3450, 370, 0, 0] : q) }), 6000,
    { pipes: [{ p: [7680, 370], len: 2760 }], pads: [{ p: [7850, 1870], lat: 60 }], ramps: [{ p: [9050, 1870], lat: 72 }, { p: [7150, 1870], lat: -72 }, { p: [6250, 1870], lat: 0, big: true }], boxes: [[8450, 1870, 0, 0], [9600, 370, 0, 0]] }); })();
/* Les quatre autres : une droite reste dégagée, avec ses tremplins et ses accélérateurs ; l'autre plonge dans un tuyau, ou descend sous terre (caves : a = début de la descente, b = fin de la remontée, h = profondeur). */
const CANYON_LONG = longer(LAYOUT, 7050, { caves: [{ a: [9700, 2540], b: [4500, 2540], h: 264, k: 'mine' }], ramps: [{ p: [7600, 390], lat: 72 }, { p: [9000, 390], lat: 0, big: true }, { p: [10400, 390], lat: -72 }], pads: [{ p: [9750, 390], lat: 62 }, { p: [7900, 2540], lat: -62 }], boxes: [[8300, 390, 0, 0], [6900, 2540, 0, 0]], street: { x0: 5750, x1: 7250, walk: 190 } });
const BEACH_LONG = longer(BEACH, 7200, { pipes: [{ p: [8950, 480], len: 3000 }], ramps: [{ p: [3950, 480], lat: 72 }, { p: [5300, 480], lat: 0, big: true }, { p: [9700, 2380], lat: 72 }, { p: [8100, 2380], lat: -72 }, { p: [6500, 2380], lat: 72 }], pads: [{ p: [8900, 2380], lat: -62 }], boxes: [[7350, 2380, 0, 0]], arches: [[10900, 480]] }, { arches: [[7550, 480]] });
const GARDEN_LONG = longer(GARDEN, 7000, { pipes: [{ p: [9450, 2480], len: 3000 }], ramps: [{ p: [5200, 2480], lat: 72 }, { p: [10000, 430], lat: 0, big: true }, { p: [8500, 430], lat: 72 }, { p: [7150, 430], lat: -72 }], pads: [{ p: [7150, 2480], lat: 62 }, { p: [9250, 430], lat: -62 }], boxes: [[7800, 430, 0, 0]] });
const CITY_LONG = longer(CITY, 7150, { pipes: [{ p: [9050, 450], len: 2900 }], caves: [{ a: [9700, 2450], b: [4500, 2450], h: 440, k: 'garage' }], pads: [{ p: [6500, 2450], lat: 62 }], boxes: [[10200, 2450, 0, 0], [7300, 2450, 0, 0]], street: { x0: 5750, x1: 7250, walk: 190 } });
/* La casse automobile, seul circuit tracé d'emblée en grand. Une ligne droite de 9 000, un tablier de tôle posé sur des épaves d'où l'on saute, un S entre les piles de voitures, et l'allée du chien (dog : la niche, la longueur de la chaîne). */
const CASSE = {
  half: 150, run: 115, grav: 850, ai: 1.02,
  pts: [
    ...line(2700, 430, 10900, 430, 15), ...arc(11300, 1435, 1005, -90, 90, 8),                                                                    // le départ, l'allée de la grue, le grand virage
    [10900, 2440], [10500, 2440, 0, 'wood', 128], [10200, 2440, 52], [9900, 2440, 104], [9650, 2440, 140], [9450, 2440, 152], [9350, 2440, 0, 'dirt', 150], [8950, 2440],      // le tablier, le saut
    ...arc(8500, 1740, 700, 90, 150, 3), ...arc(7115, 2140, 700, -30, -90, 3), ...line(6700, 1440, 5500, 1440, 3),                              // première moitié du S, l'allée du chien
    ...arc(5100, 2140, 700, -90, -150, 3), ...arc(3715, 1740, 700, 30, 90, 3), ...line(3300, 2440, 2100, 2440, 3), ...arc(1700, 1435, 1005, 90, 270, 8), [2100, 430], [2400, 430],
  ],
  lip: [[9450, 2440, 152]], bumps: [], open: (x, z, y) => y > 140 && x > 9400 && x < 9600 && z > 2200,
  wide: [], loops: [{ p: [2950, 2440], lat: -34 }],
  pads: [{ p: [3300, 430], lat: 62 }, { p: [10900, 2440], lat: 0 }, { p: [3650, 2440], lat: -34 }, { p: [7000, 1440], lat: 0 }],
  ramps: [{ p: [4000, 430], lat: 72 }, { p: [5500, 430], lat: 0, big: true }],
  pipes: [{ p: [8650, 430], len: 2900 }],
  bumpers: [{ p: [12290, 1200], lat: -212 }, { p: [712, 1750], lat: -212 }],
  boxes: [[4750, 430, 0, 0], [10600, 430, 0, 0], [12305, 1650, 0, 0], [6100, 1545, 0, 0], [5150, 1440, 0, 0], [695, 1200, 0, 0]],      // un cadeau à portée de crocs : à prendre vite
  hazards: [{ p: [11700, 515], lat: 84, r: 58, kind: 'water' }, { p: [8000, 2230], lat: -84, r: 56, kind: 'water' }, { p: [1000, 720], lat: 84, r: 58, kind: 'water' }],
  props: [{ p: [3000, 430], lat: 205, kind: 'tyre' }, { p: [6300, 430], lat: -205, kind: 'barrel' }, { p: [11800, 2310], lat: 200, kind: 'tyre' }, { p: [6900, 1440], lat: 205, kind: 'tyre' }, { p: [4400, 1880], lat: -200, kind: 'barrel' }, { p: [1100, 2240], lat: -200, kind: 'tyre' }, { p: [2300, 430], lat: -200, kind: 'crate' }],
  arches: [[2900, 430], [10850, 430], [3900, 2440]],
  cuts: [
    { pts: [[10850, 440], [11130, 600], [11215, 780, 0], [11265, 930, 70], [11300, 1430, 70], [11298, 1580, 70], [11292, 1690, 88, 1], [11270, 1910], [11130, 2260], [10900, 2420]], cost: .75, slow: 1.4 },
    { pts: [[8750, 2440], [8000, 2470], [7000, 2470], [6500, 2470, 0], [6350, 2470, 46, 1], [5500, 2470], [4500, 2470], [3500, 2440]], cost: 1, slow: 1.6 },      // tout droit entre les épaves : on évite le S et le chien
    { pts: [[2100, 2440], [1870, 2310], [1785, 2090, 0], [1735, 1940, 70], [1700, 1440, 70], [1702, 1290, 70], [1708, 1180, 88, 1], [1730, 960], [1870, 610], [2150, 440]], cost: .75, slow: 1.3 },
  ],
  dog: { x: 6100, z: 1905, r: 418, wake: 900 },
};
const THEMES = [
  { key: 'sand', name: { fr: 'Plage', en: 'Beach' }, deco: 'sand', grip: 9, style: 'dirt', haz: ['water', 'water', 'water'], layout: BEACH_LONG,
    theme: { outside: 0x8b6c47, frame: 0xa9773f, ground: '#ecd7a6', road: '#c9a56b', kerb: '#b98f55', kerbDark: '#8c6a3c', cut: '#a37f49', run: 0xffe9c4, dust: 0xe6cf9c, blocks: [0xe5383b, 0x2f6fed, 0xf6b40e, 0x2fb26a], sky: 0x9fd4f5 } },
  { key: 'garden', name: { fr: 'Jardin', en: 'Garden' }, deco: 'garden', grip: 10, style: 'dirt', haz: ['water', 'water', 'water'], layout: GARDEN_LONG,
    theme: { outside: 0x478a41, frame: 0x8a5a2b, ground: '#7fbf6a', road: '#d4b78d', kerb: '#bf9c6f', kerbDark: '#7c5f3c', cut: '#9c7f55', dust: 0xd8c19a, blocks: [0xf4f1ea, 0xc8643c], sky: 0xa9dcf7 } },
  { key: 'dirt', name: { fr: 'Canyon', en: 'Canyon' }, deco: 'dirt', grip: 9.5, style: 'dirt', haz: ['water', 'water', 'water'], layout: CANYON_LONG,
    theme: { outside: 0x7a4f2e, frame: 0x4a2f1a, ground: '#c98a55', road: '#7a4f30', kerb: '#6f4829', kerbDark: '#3f2714', cut: '#5a3a22', run: 0xe2b48c, dust: 0xb98660, blocks: [0xe23b3b, 0xf6f4ee], sky: 0xf1cfa5, spriteTint: 0xfff0e2 } },
  { key: 'parking', name: { fr: 'Parking', en: 'Car park' }, deco: 'parking', grip: 11.5, style: 'asphalt', haz: ['water', 'water', 'water'], layout: CITY_LONG,
    theme: { outside: 0x33373f, frame: 0xf2c230, ground: '#4b5059', road: '#6a707a', kerb: '#d8d8d2', kerbDark: '#2a2c31', cut: '#3a3e47', run: 0xbfc3cd, dust: 0xc9ccd2, blocks: [0xff7a1a, 0xf6f4ee], sky: 0x9fb2c6, spriteTint: 0xf4e8f6 } },
  { key: 'park', name: { fr: 'Aire de jeux', en: 'Playground' }, deco: 'park', grip: 9.5, style: 'park', haz: ['water', 'water', 'water'], layout: PARK_LONG, extra: ['sand', 'wood'],
    theme: { outside: 0x4f8a35, frame: 0x8a5a2b, ground: '#5c9a3c', road: '#a57a4e', kerb: '#8d6a43', kerbDark: '#5d4529', cut: '#7d5c39', dust: 0xcfa878, blocks: [0xa9764a, 0x96663d, 0xb98656, 0x8a5c36], sky: 0x9fcdf2, groundTint: 0xe9dfd2 } },
  { key: 'arena', name: { fr: 'Arènes de Nîmes', en: 'Nîmes Arena' }, deco: 'arena', grip: 9.8, style: 'sand', haz: [], layout: ARENA,
    theme: { outside: 0xa98f6a, frame: 0x7d1a26, ground: '#a99a80', road: '#a88b66', kerb: '#e9dcc0', kerbDark: '#7d1a26', cut: '#8d7350', dust: 0xc9a878, blocks: [0x7a2420, 0x6e201d, 0x842a25, 0x73231f, 0x7f2622], sky: 0x9cc3e4 } },
  { key: 'casse', name: { fr: 'Casse auto', en: 'Scrapyard' }, deco: 'casse', grip: 9.6, style: 'dirt', haz: ['water', 'water', 'water'], layout: CASSE,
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
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1 || (tr.relief && (y > 70 && !c.deck || y < -30)) || (c.fly && onCut !== c.k && y > 70 && !(y > c.fly))) continue;      // un raccourci au sol ne concerne pas une voiture en hauteur ; celui du pont ne se prend que d'en haut, mais sa sortie est ouverte à tous
    let b = 1e18, bj = 0; for (let j = c.fly && onCut !== c.k && !(y > c.fly) ? c.jo : 0; j < c.M; j++) { const dx = c.sx[j] - x, dz = c.sz[j] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    if (c.deck && tr.relief && y > 70 && onCut !== c.k && c.sy[bj] < y - 60) continue; const d = Math.sqrt(b), m = d - c.half;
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
function onStreet(tr, x, z) { const S = tr.street; return !!S && x > S.x0 && x < S.x1 && !(z > (S.end || 1e9)); }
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
  if (Math.abs(u) > 45) { GP.i = i; GP.lat = Math.sqrt(d) + 1e3; return 0; }      // ce point de piste est ailleurs (on est loin, sur un raccourci) : ici, c'est la pelouse
  const lat = -(x - sx[i]) * tr.tz[i] + (z - sz[i]) * tr.tx[i], over = Math.abs(lat) - tr.half[i] - 8; GP.i = i; GP.lat = lat;
  let y = tr.sy[i] + (tr.sy[j] - tr.sy[i]) * f; const e = tr.pipe[i] + (tr.pipe[j] - tr.pipe[i]) * f; if (e > 0) return y + e * pipeDip(Math.min(Math.abs(lat), tr.half[i])); if (over > 0) return y < -.5 ? (over < 70 ? y : 0) : tr.surf[i] === SURF.dirt || tr.surf[i] === SURF.sand ? Math.max(0, y - over * tr.talus) : 0;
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
  const i0 = nearestOn(tr, x, z, y).i; if (sy_low(tr, i0)) return true; if (tr.pipe[i0] > 0 && NEAR.d < PIPE.R + 110) return true; const deck = i => tr.surf[i] === SURF.wood || tr.surf[i] === SURF.slide;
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
  return box(tr.LY.fx(4747), 370, 130, 190) || (!!tr.LY.fall && box(1850, 1920, 180, 110));   // portique du toboggan, cascade et son tuyau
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
    if (surf[i] === SURF.wood || surf[i] === SURF.slide || tr.pipe[i] > 0) continue; if (sy[i] < 0) { R[i] = CAVE.W - 8 - rd[i]; continue; } const p = (i - 9 + N) % N, q = (i + 9) % N, turn = Math.abs(Math.atan2(tx[p] * tz[q] - tz[p] * tx[q], tx[p] * tx[q] + tz[p] * tz[q])); let r = run;
    if (turn > .01) r = Math.min(r, 18 * step / turn - rd[i] - 40); if (sy[i] > 40) r *= Math.max(0, 1 - (sy[i] - 40) / 60);      // sur un remblai, la route est nue
   
    const far = (run * 2 + rd[i] + most + 60) * 1.42; for (let j = 0; j < N; j += 3) { const dx = sx[j] - sx[i], dz = sz[j] - sz[i], f = dx * dx + dz * dz; if (f > far * far) { j += 3 * ((Math.sqrt(f) - far) / (step * 3.01) | 0); continue; } if (Math.abs((j - i + N * 1.5) % N - N / 2) < 80 || Math.abs(sy[j] - sy[i]) > 90) continue; const g = run * 2 + rd[i] + rd[j] + 60; if (Math.abs(dx) > g || Math.abs(dz) > g) continue; r = Math.min(r, (Math.hypot(dx, dz) - rd[i] - rd[j] - 60) / 2); }
    R[i] = Math.max(0, r);
  }
  min(R, 20); const S = R.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let k = -18; k <= 18; k++) t += S[(i + k + N) % N]; half[i] = rd[i] + t / 37; }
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
  const sx = new Float32Array(N), sz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), rd = new Float32Array(N).fill(LY.half), half = new Float32Array(N);
  const sy = new Float32Array(N), bk = new Float32Array(N), surf = new Uint8Array(N), open = new Uint8Array(N), lip = new Uint8Array(N);
  let seg = 0;
  for (let i = 0; i < N; i++) {
    const d = i * step; while (cum[seg + 1] < d) seg++;
    const f = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1), a = raw[seg], b = raw[(seg + 1) % m];
    sx[i] = a[0] + (b[0] - a[0]) * f; sz[i] = a[1] + (b[1] - a[1]) * f;
  }
  if (relief) reliefOf(LY, P, cum, step, { N, sx, sz, sy, bk, surf, open, lip, half: rd });
  for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, q = (i + 1) % N, dx = sx[q] - sx[p], dz = sz[q] - sz[p], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
  const tr = { def, index, LY, N, L, sx, sz, tx, tz, rd, half, sy, bk, surf, open, lip, relief, grav: LY.grav || GRAV, talus: LY.talus ? 1 / LY.talus : .9, saws: [], cuts: [], humps: [], pipe: new Float32Array(N), pipes: [] };
  const at = (p, lat) => { nearestOn(tr, p[0], p[1], p[2] || 0); const i = NEAR.i, ca = tx[i], sa = tz[i]; lat = lat === 'abs' ? -(p[0] - sx[i]) * sa + (p[1] - sz[i]) * ca : lat || 0; const x = sx[i] - sa * lat, z = sz[i] + ca * lat; return { i, lat, x, z, y: groundY(tr, x, z, i), a: Math.atan2(sa, ca), ca, sa }; };
  tr.at = at;
  for (const w of LY.wide) { const c = at(w.p).i, k = Math.round(w.len / 8); for (let d = -k; d <= k; d++) rd[((c + d) % N + N) % N] += w.extra * .5 * (1 + Math.cos(Math.PI * d / k)); }
  tr.pipes = (LY.pipes || []).map((p, k) => {     // pipe[i] : 0 dehors, 1 dans le tuyau, entre les deux dans l'évasement
    const c = at(p.p).i, h = Math.round(p.len / 2 / step), lip = Math.round(PIPE.lip / step);
    for (let d = -h - lip; d <= h + lip; d++) { const q = Math.min(1, (h + lip - Math.abs(d)) / lip), e = q * q * (3 - 2 * q), i = ((c + d) % N + N) % N; tr.pipe[i] = Math.max(tr.pipe[i], e); rd[i] += (PIPE.half - rd[i]) * e; }
    return { k, c, h, lip, i0: (c - h + N) % N, n: 2 * h, len: 2 * h * step, pads: [], boxes: [], calm: false };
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
    cu.iA = at(c.pts[0]).i; cu.iB = at(c.pts[c.pts.length - 1]).i;
    for (let j = 0; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j], cu.sy[j]); if (NEAR.d > half[NEAR.i] + 6) { if (cu.g0 < 0) cu.g0 = j; cu.g1 = j; } }
    if (cu.fly) { cu.jo = cu.j1 + 14; for (let j = cu.jo; j < M; j++) { nearestOn(tr, cu.sx[j], cu.sz[j], 0); const e = Math.abs(NEAR.i - cu.iB); if (Math.min(e, tr.N - e) > 160 && NEAR.d - half[NEAR.i] < cu.half + 8) cu.jo = j + 1; } }      // jo : à partir d'ici, le couloir d'atterrissage est un chemin ordinaire, ouvert sur la piste
    cu.x0 = Math.min(...cu.sx) - 160; cu.x1 = Math.max(...cu.sx) + 160; cu.z0 = Math.min(...cu.sz) - 160; cu.z1 = Math.max(...cu.sz) + 160;
    return cu;
  });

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
    const s = { x: L.x + L.ca * u - L.sa * w, z: L.z + L.sa * u + L.ca * w, a, c: Math.cos(a), s: Math.sin(a), hl: len / 2, hw, rail: !!rail }; tr.solids.push(s);
  };
  for (const L of tr.loops) {
    solid(L, 3, 0, L.R * .94, 0, L.hw + 3); solid(L, L.adv - L.R * .9, L.shift, L.adv - 3, L.shift, L.hw + 3);
    const left = -(half[(L.i - 42 + N) % N] + 6) - L.lat; solid(L, -340, left, -70, -L.hw - 10, 5.5, true); solid(L, -70, -L.hw - 10, L.adv, -L.hw - 10, 5.5, true);
  }
  tr.hazards = LY.hazards.map((r, k) => Object.assign(at(r.p, r.lat), { r: r.r, kind: r.kind || def.haz[k % def.haz.length] }));
  // portiques au-dessus des lignes droites
  tr.arches = (LY.arches || []).map(p => { const q = at(p); return Object.assign(q, { w: half[q.i] + 24, h: 236 }); });
  tr.propSpots = LY.props.map(r => Object.assign(at(r.p, r.lat), { kind: r.kind }));
  tr.boxSpots = []; for (const p of LY.boxes) for (const lat of LY.boxLat || [-80, 0, 80]) tr.boxSpots.push(Object.assign(at(p, lat), { up: p[3] || 0 }));
  // aire de jeux : tourniquet, planches à bascule
  if (LY.disc) { tr.disc = Object.assign(at(LY.disc.p), LY.disc); tr.disc.y = 0; }
  tr.saws = (LY.saws || []).map(r => Object.assign(at(r.p), { hl: r.hl, h: r.h, w: half[at(r.p).i] + 4, tilt: 1 }));
  tr.jets = (LY.jets || []).map((j, k) => Object.assign({ k }, j, { a0: j.a0 * Math.PI / 180, a1: j.a1 * Math.PI / 180 })); tr.tide = LY.tide || null; tr.arena = !!LY.arena; tr.street = LY.street || null; tr.decks = tr.cuts.filter(c => c.deck);
  tr.noSpawn = new Uint8Array(N);                // là où l'on ne repose jamais une voiture : toboggan, saut, pont sans bord, tourniquet, bascule
  if (relief) for (let i = 0; i < N; i++) { const near = (q, d) => q && Math.hypot(sx[i] - q.x, sz[i] - q.z) < d && sy[i] < 60; if (surf[i] === SURF.slide || open[i] || (def.deco === 'park' && surf[i] === SURF.sand && sx[i] < LY.fx(6160)) || near(tr.disc, 330) || near(tr.saws[0], 320)) tr.noSpawn[i] = 1; }
  for (const A of tr.arches) for (let k = -18; k <= 18; k++) tr.noSpawn[(A.i + k + N) % N] = 1;      // la main n'y descend pas : elle traverserait le portique
  for (const q of tr.pipes) for (let d = -q.h - q.lip - 22; d <= q.h + q.lip + 14; d++) tr.noSpawn[((q.c + d) % N + N) % N] = 1;      // ni dans un tuyau, ni juste devant
  for (const q of tr.caves) for (let d = -26; d <= q.n + 14; d++) tr.noSpawn[((q.i0 + d) % N + N) % N] = 1;      // ni sous terre
  for (const cu of tr.cuts) cu.gate = gateSpot(tr, cu);
  tr.hoops = []; if (def.key === 'dirt') for (let i = 0; i < N; i++) if (surf[i] === SURF.wood) for (const [k, q] of [[-1, i + 3], [1, i - 3]]) if (surf[(i + k + N) % N] !== SURF.wood) { const j = (q + N) % N; tr.hoops.push({ x: sx[j], z: sz[j], y: sy[j], ca: tx[j], sa: tz[j], w: half[j] + 60 }); }      // les deux portiques du pont suspendu (ponts.js, hangCables)
  if (relief) for (let i = 0; i < N; i++) if (!tr.noSpawn[i] && (Math.abs(sy[(i + 8) % N] - sy[(i - 8 + N) % N]) > 16 * step * .3 || spawnLats(tr, i).some(w => overhead(tr, sx[i] - tz[i] * w, sz[i] + tx[i] * w, sy[i])))) tr.noSpawn[i] = 1;
  for (const c of tr.cuts) if (c.deck && c.jump && !c.fly) { const j = c.j1 - 1; tr.solids.push({ x: c.sx[j], z: c.sz[j], a: Math.atan2(c.tz[j], c.tx[j]), c: c.tx[j], s: c.tz[j], hl: 6, hw: c.half + 4, top: c.sy[j] - 3, from: 1 }); }      // à contresens, le bout d'une planche est un mur
  // dans un tuyau, on roule aussi sur les parois : accélérateurs et caisses y sont accrochés, à l'angle ph (0 = en bas, π = au plafond). calm : la sortie donne sur un virage ou un obstacle, on y arrive roues en bas
  for (const q of tr.pipes) {
    const e = q.i0 + q.n, ax = tx[e % N], az = tz[e % N]; for (let k = 0; k * step < 660; k += 4) { const i = (e + k) % N; if (ax * tx[i] + az * tz[i] < .96 || sy[i] > 8 || tr.ramps.some(r => Math.hypot(r.x - sx[i], r.z - sz[i]) < 90) || tr.loops.some(r => Math.hypot(r.x - sx[i], r.z - sz[i]) < 120)) q.calm = true; }
    const s = (q.k + index) % 2 ? 1 : -1, A = [1.35 * s, -1.35 * s, Math.PI, 1.8 * s, -1.8 * s]; let n = 0; for (let u = 460; u < q.len - (q.calm ? 900 : 380); u += 560) { q.pads.push({ u, ph: A[n % 5] }); if (q.len > 1700 && n % 2) q.boxes.push({ u: u + 280, ph: [Math.PI, 2.2 * s, -1.6 * s][(n >> 1) % 3] }); n++; }
    for (const b of q.boxes) { const i = (q.i0 + Math.round(b.u / step)) % N, r = PIPE.R - 1, lat = r * Math.sin(b.ph); b.i = i; tr.boxSpots.push({ i, lat: 999, x: sx[i] - tz[i] * lat, z: sz[i] + tx[i] * lat, y: sy[i] + PIPE.R - r * Math.cos(b.ph), up: 0, wall: { q, u: b.u, ph: b.ph, a: Math.atan2(tz[i], tx[i]) } }); }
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
        const ey = main ? sy[j] : 0, bare = cu && cu.deck && j >= cu.j0 - 1 && j <= (cu.fly ? cu.jo - 1 : cu.j1) ? true : main && (open[j] || tr.pipe[j] > 0 || sy[j] < -.5 || surf[j] === SURF.wood || surf[j] === SURF.slide);   // les parties en bois et le toboggan ont leurs propres bords
        if (bare || trackHit(tr, px, pz, undefined, ey).m < 6 || px < 12 || px > WW - 12 || pz < 12 || pz > WH - 12) { if (last && tr.blocks.length) tr.blocks[tr.blocks.length - 1].end = true; last = null; first = true; continue; }
        if (!last) { last = [px, pz, ey]; continue; }
        const dx = px - last[0], dz = pz - last[1], d = Math.hypot(dx, dz);
        if (d >= 26) { tr.blocks.push({ x: (px + last[0]) / 2, z: (pz + last[1]) / 2, y: (ey + last[2]) / 2, p: Math.atan2(ey - last[2], d), a: Math.atan2(dz, dx), len: d, alive: true, end: first }); last = [px, pz, ey]; first = false; }
      }
    }
  };
  if (!LY.bare) edge(sx, sz, tx, tz, half, N, true, true);      // dans une salle, le bord est bâti d'un seul tenant (salles.js)
  for (const cu of tr.cuts) { onCut = cu.k; edge(cu.sx, cu.sz, cu.tx, cu.tz, cu.half, cu.M, false, false, cu); onCut = -1; }
  for (const cu of tr.cuts) if (cu.fly) {        // le fond du couloir d'atterrissage : une barrière en travers, qu'on ne passe que par les airs
    const j = cu.jo, a = Math.atan2(cu.tz[j], cu.tx[j]), n = 7, l = (2 * cu.half + 12) / n; tr.solids.push({ x: cu.sx[j], z: cu.sz[j], a, c: cu.tx[j], s: cu.tz[j], hl: 6, hw: cu.half + 4, top: 34, from: 1 });
    for (let k = 0; k < n; k++) { const d = (k + .5 - n / 2) * l; tr.blocks.push({ x: cu.sx[j] - cu.tz[j] * d, z: cu.sz[j] + cu.tx[j] * d, y: 0, p: 0, a: a + Math.PI / 2, len: l, alive: true, fixed: true }); }
  }
  tr.ends = tr.blocks.filter(b => b.end);         // les bouts de barrière forment des coins : ils sont testés un par un
  for (const s of tr.solids) if (s.rail) { const n = Math.max(1, Math.round(2 * s.hl / 28)), l = 2 * s.hl / n; for (let k = 0; k < n; k++) { const d = -s.hl + (k + .5) * l; tr.blocks.push({ x: s.x + s.c * d, z: s.z + s.s * d, y: 0, p: 0, a: s.a, len: l, alive: true, fixed: true }); } }
  return tr;
}
/* Chaque circuit n'est calculé que la première fois qu'on en a besoin : les calculer tous au lancement prenait l'essentiel du chargement. Pour un nom ou un décor, THEMES suffit. */
const TRACKS = []; THEMES.forEach((def, i) => { const set = q => Object.defineProperty(TRACKS, i, Object.assign({ enumerable: true, configurable: true }, q)); set({ get() { const value = buildTrack(def, i); set({ value, writable: true }); return value; } }); });
