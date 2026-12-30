'use strict';
/* Les mondes de Tissou.
   Repère : le sol principal est à y = 0 et « vers le haut » est négatif.
   - solids : blocs pleins (sol, buttes, immeubles) ;
   - plats  : plateformes qu'on traverse par en dessous ; kind 'tramp' = toile-trampoline (y = le sol où elle est posée), 'stone' = pierre dans l'eau ;
   - items  : [type, x, y de la surface où l'objet est posé, hauteur au-dessus (facultatif)] ;
   - foes   : ['walker', x, y du sol, x min, x max] ou ['flyer', x, y moyen, x min, x max] ;
   - ladder : l'escabeau de la fin (x du pied gauche, y du sol). */

/* Géométrie de l'escabeau, partagée entre le dessin et les collisions. */
const LADDER = { rise: 46, run: 34, steps: 3, stepW: 62, topX: 128, topW: 92 };

const ground = (x0, x1, top) => ({ x: x0, y: top || 0, w: x1 - x0, h: 1600 });
const block = (x0, x1, top, base) => ({ x: x0, y: top, w: x1 - x0, h: (base || 0) - top, mound: true });

const LEVELS = [
  {
    name: 'Le jardin', theme: 'garden', length: 3500, start: 130, spawnEvery: 30,
    solids: [ground(-800, 4400), block(1500, 1760, -70)],
    plats: [
      { x: 520, y: -115, w: 180 }, { x: 1000, y: -115, w: 180 }, { x: 1230, y: -215, w: 175 },
      { x: 2050, y: -120, w: 180 }, { x: 2330, y: 0, w: 96, kind: 'tramp' }, { x: 2470, y: -250, w: 220 },
    ],
    items: [
      ['coin', 270, 0], ['coin', 350, 0], ['coin', 430, 0], ['coin', 610, -115], ['coin', 1090, -115], ['coin', 1285, -215],
      ['coin', 1630, -70], ['coin', 2140, -120], ['coin', 2520, -250], ['coin', 2645, -250],
      ['mush', 1365, -215], ['mush', 2900, 0],
      ['flower', 720, 0], ['flower', 1140, 0], ['flower', 1880, 0], ['flower', 2780, 0],
      ['poop', 1700, -70], ['poop', 2120, 0],
      ['heart', 2582, -250],
    ],
    foes: [['walker', 880, 0, 770, 990], ['walker', 2100, 0, 1960, 2260]],
    ladder: { x: 3080, y: 0 },
  },
  {
    name: 'La forêt', theme: 'forest', length: 4850, start: 120, spawnEvery: 22,
    solids: [ground(-800, 1400), ground(1550, 2900), ground(3070, 5800), block(600, 820, -80), block(2200, 2520, -90), block(2340, 2520, -180, -90)],
    plats: [
      { x: 950, y: -130, w: 160, kind: 'cap' }, { x: 1160, y: -230, w: 160, kind: 'cap' },
      { x: 1443, y: -8, w: 64, kind: 'stone' },
      { x: 1640, y: 0, w: 96, kind: 'tramp' }, { x: 1760, y: -280, w: 200, kind: 'cap' }, { x: 2030, y: -200, w: 140, kind: 'cap' },
      { x: 2650, y: -130, w: 160, kind: 'cap' },
      { x: 2953, y: -8, w: 64, kind: 'stone' },
      { x: 3250, y: -120, w: 160, kind: 'cap' }, { x: 3460, y: -220, w: 160, kind: 'cap' }, { x: 3670, y: -320, w: 180, kind: 'cap' },
      { x: 3950, y: -130, w: 150, kind: 'cap' },
    ],
    items: [
      ['coin', 210, 0], ['coin', 290, 0], ['coin', 690, -80], ['coin', 1030, -130], ['coin', 1210, -230], ['coin', 1475, -8, 62],
      ['coin', 1800, -280], ['coin', 1920, -280], ['coin', 2100, -200], ['coin', 2270, -90], ['coin', 2730, -130],
      ['coin', 3330, -120], ['coin', 3540, -220], ['coin', 3715, -320],
      ['mush', 1280, -230], ['mush', 2440, -180], ['mush', 3800, -320],
      ['flower', 450, 0], ['flower', 1135, 0], ['flower', 2000, 0], ['flower', 3150, 0], ['flower', 4230, 0],
      ['poop', 770, -80], ['poop', 2620, 0], ['poop', 4060, -130],
      ['heart', 1860, -280], ['heart', 3985, -130],
    ],
    foes: [
      ['walker', 380, 0, 300, 560], ['walker', 1950, 0, 1820, 2150], ['walker', 3180, 0, 3100, 3420], ['walker', 4100, 0, 3900, 4230],
      ['flyer', 1250, -165, 1100, 1380], ['flyer', 2760, -120, 2620, 2880],
    ],
    ladder: { x: 4420, y: 0 },
  },
  {
    name: 'Les toits', theme: 'roofs', length: 5400, start: 110, spawnEvery: 18,
    solids: [
      ground(-800, 700), ground(790, 1300, -60), ground(1400, 1900), ground(1990, 2500, -100),
      ground(2620, 3100, -40), ground(3200, 3700, -120), ground(3800, 4300, -40), ground(4400, 6400),
    ],
    plats: [
      { x: 250, y: -120, w: 170 }, { x: 900, y: -180, w: 165 }, { x: 1560, y: -120, w: 165 }, { x: 2120, y: -220, w: 170 },
      { x: 2700, y: -40, w: 96, kind: 'tramp' }, { x: 2840, y: -300, w: 200 },
      { x: 3360, y: -240, w: 170 }, { x: 3960, y: -160, w: 170 }, { x: 4520, y: -130, w: 170 },
    ],
    items: [
      ['coin', 160, 0], ['coin', 240, 0], ['coin', 335, -120], ['coin', 950, -180], ['coin', 1130, -60], ['coin', 1600, -120], ['coin', 1800, 0],
      ['coin', 2205, -220], ['coin', 2380, -100], ['coin', 2880, -300], ['coin', 3000, -300], ['coin', 3410, -240], ['coin', 3610, -120],
      ['coin', 4045, -160], ['coin', 4605, -130],
      ['mush', 1020, -180], ['mush', 2940, -300], ['mush', 4210, -40],
      ['flower', 530, 0], ['flower', 1235, -60], ['flower', 1490, 0], ['flower', 2455, -100], ['flower', 3260, -120], ['flower', 4480, 0],
      ['poop', 610, 0], ['poop', 1700, 0], ['poop', 3050, -40], ['poop', 3880, -40],
      ['heart', 1685, -120], ['heart', 3482, -240],
    ],
    foes: [
      ['walker', 500, 0, 390, 665], ['walker', 1650, 0, 1450, 1860], ['walker', 3450, -120, 3250, 3660], ['walker', 4600, 0, 4450, 4800],
      ['flyer', 1050, -175, 830, 1260], ['flyer', 2900, -150, 2650, 3070], ['flyer', 4050, -165, 3830, 4270],
    ],
    ladder: { x: 4950, y: 0 },
  },
];

/* Hauteur du centre de chaque objet au-dessus de la surface où il est posé. */
const LIFT = { coin: 44, mush: 18, flower: 32, poop: 18, heart: 48 };
