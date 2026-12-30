'use strict';
/* L'atelier : toutes les pièces d'une voiture, leur prix, leur effet et leur forme en 3D. Une tenue (look) est la liste des dix numéros de pièces, dans l'ordre de LOOK_KEYS.
   Les effets ne comptent que quand on joue seul ; à deux et en ligne, on voit la tenue de chacun mais toutes les voitures roulent pareil.
   Effets : p puissance · h adhérence sur sol dur · l adhérence sur terre, sable et gravier · a dégâts reçus (moins = mieux) · b recharge du boost · s suspension (0 à 1) · w appui de l'aileron à grande vitesse · full : toutes les jauges au maximum, quelles que soient les autres pièces. */
const KIT = [
  { k: 'body', n: ['Carrosserie', 'Body'], items: [['Buggy', 'Buggy', 0], ['Camion du désert', 'Desert truck', 300, { a: .78, l: 1.03 }], ['Rallye', 'Rally', 450, { h: 1.05, l: 1.08 }], ['Prototype', 'Prototype', 700, { p: 1.046, h: 1.06, a: 1.08 }], ['Requin', 'Shark', 1000, { b: 1.23, p: 1.016 }], ['Bolide à bulle', 'Bubble hot rod', 600, { p: 1.054 }], ['Blindé', 'Armoured', 850, { a: .66, p: .99 }], ['Formule', 'Formula', 1250, { h: 1.11, p: 1.031, a: 1.1 }], ['Fusée', 'Rocket', 1500, { b: 1.38 }], ['Dragon', 'Dragon', 2000, { b: 1.19, a: .89, l: 1.06 }], ['La Parfaite', 'The Perfect One', 25000, { full: 1 }]] },
  { k: 'tyres', n: ['Pneus', 'Tyres'], items: [['Crampons d\'origine', 'Stock knobbies', 0], ['Mini-picots', 'Mini pins', 60, { h: 1.06, l: 1.06 }], ['Gros crampons', 'Big lugs', 140, { h: 1.05, l: 1.17 }], ['Slicks', 'Slicks', 220, { h: 1.25, l: .99 }], ['Pelles à sable', 'Sand paddles', 340, { h: 1, l: 1.28 }], ['Compétition', 'Competition', 650, { h: 1.26, l: 1.26 }], ['Pluie', 'Rain', 180, { h: 1.16, l: 1.11 }], ['Tracteur', 'Tractor', 260, { h: 1.02, l: 1.25 }], ['Semi-slicks', 'Semi-slicks', 380, { h: 1.23, l: 1.11 }], ['Clous', 'Studs', 460, { h: 1.16, l: 1.22 }], ['Ballons', 'Balloons', 300, { l: 1.2, s: .2 }], ['Néon', 'Neon', 900, { h: 1.28, l: 1.19 }]] },
  { k: 'rims', n: ['Jantes', 'Rims'], items: [['Cinq branches', 'Five spokes', 0], ['Blanches pleines', 'White dish', 40], ['Étoile noire', 'Black star', 80], ['Rayons dorés', 'Gold spokes', 140], ['Turbine chromée', 'Chrome turbine', 200], ['Couleur carrosserie', 'Body colour', 120], ['Trois lames', 'Three blades', 160], ['Nid d\'abeille', 'Honeycomb', 220], ['Anneau vissé', 'Bolted ring', 260], ['Marguerite', 'Daisy', 180], ['Lame de scie', 'Saw blade', 300], ['Disque carbone', 'Carbon disc', 360], ['Néon', 'Neon', 600]] },
  { k: 'wing', n: ['Aileron', 'Wing'], items: [['D\'origine', 'Stock', 0], ['Haut', 'High', 90, { w: .08 }], ['Double', 'Biplane', 190, { w: .136 }], ['Carbone géant', 'Giant carbon', 320, { w: .192 }], ['Sans aileron', 'No wing', 20], ['Bec de canard', 'Ducktail', 70, { w: .056 }], ['Triple', 'Triplane', 280, { w: .168 }], ['Col de cygne', 'Swan neck', 420, { w: .208 }], ['Chauve-souris', 'Bat wings', 500, { w: .112 }], ['Double dérive', 'Twin fins', 380, { w: .144 }], ['Turbine', 'Turbine', 900, { w: .232 }]] },
  { k: 'motor', lift: 1, n: ['Moteur', 'Motor'], items: [['D\'origine', 'Stock', 0], ['Sport', 'Sport', 70, { p: 1.034 }], ['Course', 'Race', 160, { p: 1.068 }], ['Sans balais', 'Brushless', 320, { p: 1.102 }], ['Sans balais long', 'Long brushless', 580, { p: 1.136 }], ['Double turbine', 'Twin fan', 950, { p: 1.171 }], ['Cuivre rétro', 'Retro copper', 240, { p: 1.085 }], ['Bimoteur', 'Twin motor', 760, { p: 1.155 }], ['Petit V8', 'Mini V8', 1200, { p: 1.18 }], ['Réacteur', 'Jet', 1700, { p: 1.191 }], ['Plasma', 'Plasma', 2500, { p: 1.201 }]] },
  { k: 'battery', lift: 1, n: ['Batterie', 'Battery'], items: [['D\'origine', 'Stock', 0], ['3 000 mAh', '3,000 mAh', 70, { b: 1.19 }], ['4 200 mAh', '4,200 mAh', 160, { b: 1.38 }], ['LiPo 2S', 'LiPo 2S', 300, { b: 1.57 }], ['LiPo 3S', 'LiPo 3S', 520, { b: 1.76 }], ['LiPo 4S', 'LiPo 4S', 850, { b: 1.95 }], ['Quatorze cellules', 'Fourteen cells', 220, { b: 1.48 }], ['Double étage', 'Double stack', 680, { b: 1.85 }], ['Graphène', 'Graphene', 1100, { b: 2.03 }], ['Hydrogène', 'Hydrogen', 1500, { b: 2.1 }], ['Cœur d\'énergie', 'Energy core', 2200, { b: 2.2 }]] },
  { k: 'shocks', lift: 1, n: ['Amortisseurs', 'Shocks'], items: [['D\'origine', 'Stock', 0], ['Souples', 'Soft', 80, { s: .3 }], ['À huile', 'Oil-filled', 180, { s: .55 }], ['Long débattement', 'Long travel', 340, { s: .8 }], ['Compétition', 'Competition', 600, { s: 1 }], ['Doubles ressorts', 'Twin springs', 130, { s: .45 }], ['À air', 'Air', 260, { s: .7 }], ['Magnétiques', 'Magnetic', 450, { s: .9 }], ['Géants', 'Giant', 850, { s: 1, l: 1.03 }]] },
  { k: 'armor', n: ['Protections', 'Bumpers'], items: [['Aucune', 'None', 0], ['Pare-chocs avant', 'Front bumper', 60, { a: .88 }], ['Avant et arrière', 'Front and rear', 140, { a: .77 }], ['Barres latérales', 'Side bars', 260, { a: .66 }], ['Pare-buffle à phares', 'Bull bar with lights', 460, { a: .56 }], ['Tout titane', 'Full titanium', 800, { a: .46 }], ['Petits pneus', 'Little tyres', 180, { a: .73 }], ['Bulldozer', 'Bulldozer', 380, { a: .61 }], ['Cage intégrale', 'Full cage', 620, { a: .51 }], ['Pics', 'Spikes', 520, { a: .58 }], ['Carbone', 'Carbon', 700, { a: .52, h: 1.02 }], ['Forteresse', 'Fortress', 1300, { a: .42 }]] },
  { k: 'paint', n: ['Peinture', 'Paint'], items: [['Rouge', 'Red', 0], ['Bleu', 'Blue', 30], ['Jaune', 'Yellow', 30], ['Vert', 'Green', 30], ['Orange', 'Orange', 30], ['Violet', 'Purple', 30], ['Rose', 'Pink', 30], ['Turquoise', 'Turquoise', 30], ['Blanc nacré', 'Pearl white', 90], ['Noir mat', 'Matt black', 120], ['Caméléon', 'Chameleon', 350], ['Chrome', 'Chrome', 500], ['Or', 'Gold', 800],
    ['Bleu ciel', 'Sky blue', 40], ['Vert pomme', 'Apple green', 40], ['Corail', 'Coral', 40], ['Bordeaux', 'Burgundy', 40], ['Bleu nuit', 'Midnight blue', 40], ['Sable', 'Sand', 40], ['Gris béton', 'Concrete grey', 40], ['Chocolat', 'Chocolate', 40], ['Kaki mat', 'Matt khaki', 110], ['Rouge mat', 'Matt red', 110], ['Bleu mat', 'Matt blue', 110], ['Jaune fluo', 'Neon yellow', 150], ['Vert fluo', 'Neon green', 150], ['Rose fluo', 'Neon pink', 150], ['Orange fluo', 'Neon orange', 150], ['Rouge métal', 'Metallic red', 220], ['Bleu métal', 'Metallic blue', 220], ['Vert métal', 'Metallic green', 220], ['Violet métal', 'Metallic purple', 220], ['Argent', 'Silver', 300], ['Titane', 'Titanium', 320], ['Cuivre', 'Copper', 380], ['Chrome noir', 'Black chrome', 600], ['Chrome bleu', 'Blue chrome', 650], ['Or rose', 'Rose gold', 700], ['Caméléon feu', 'Fire chameleon', 700], ['Caméléon lagon', 'Lagoon chameleon', 700], ['Paillettes', 'Glitter', 750], ['Galaxie', 'Galaxy', 1200]] },
  { k: 'decor', n: ['Déco', 'Decals'], items: [['Sans', 'None', 0], ['Bandes', 'Stripes', 50], ['Damier', 'Checkers', 70], ['Éclairs', 'Lightning', 90], ['Flammes', 'Flames', 110], ['Camouflage', 'Camouflage', 130], ['Étoiles', 'Stars', 80], ['Vagues', 'Waves', 120], ['Zèbre', 'Zebra', 140], ['Léopard', 'Leopard', 160], ['Toile d\'araignée', 'Spider web', 150], ['Éclaboussures', 'Paint splats', 170], ['Pixels', 'Pixels', 180], ['Numéro 8', 'Number 8', 200], ['Circuit imprimé', 'Circuit board', 220], ['Monstre', 'Monster', 300]] },
];
const KITS = {}; for (const c of KIT) KITS[c.k] = c; const LOOK_KEYS = KIT.map(c => c.k), LOOK0 = LOOK_KEYS.map(() => 0);
/* Les éléments qu'on peut repeindre un par un : clé, rayon, nom, prix (en part du prix de la peinture). Dans une tenue, leurs couleurs suivent les dix pièces : 0 = couleur d'origine, sinon numéro de peinture + 1. L'ordre circule en ligne : on n'ajoute qu'à la fin. */
const ZONES = [['front', 'paint', ['Avant', 'Nose'], .5], ['roof', 'paint', ['Toit', 'Roof'], .5], ['low', 'paint', ['Bas de caisse', 'Sills'], .5], ['rear', 'paint', ['Arrière', 'Tail'], .5], ['glass', 'paint', ['Vitres', 'Windows'], .5],
  ['rub', 'tyres', ['Gomme', 'Rubber'], .6], ['band', 'tyres', ['Marquage', 'Markings'], .4], ['rim', 'rims', ['Jante', 'Rim'], .6], ['lip', 'rims', ['Bord', 'Edge'], .4], ['nut', 'rims', ['Écrou', 'Nut'], .25],
  ['foil', 'wing', ['Aile', 'Blade'], .6], ['plate', 'wing', ['Côtés', 'Sides'], .4], ['post', 'wing', ['Supports', 'Struts'], .3], ['can', 'motor', ['Carter', 'Casing'], .6], ['fin', 'motor', ['Ailettes', 'Fins'], .4], ['wire', 'motor', ['Câbles', 'Wires'], .3],
  ['pack', 'battery', ['Enveloppe', 'Wrap'], .6], ['tag', 'battery', ['Étiquette', 'Label'], .3], ['coil', 'shocks', ['Ressorts', 'Springs'], .6], ['tube', 'shocks', ['Corps', 'Body'], .4], ['bar', 'armor', ['Tubes', 'Bars'], .6], ['pad', 'armor', ['Pare-chocs', 'Pads'], .5], ['lamp', 'armor', ['Phares', 'Lights'], .4],
  ['ink1', 'decor', ['Couleur 1', 'Colour 1'], .4], ['ink2', 'decor', ['Couleur 2', 'Colour 2'], .4], ['ink3', 'decor', ['Couleur 3', 'Colour 3'], .4]];
const ZI = {}; ZONES.forEach((z, i) => { ZI[z[0]] = i; }); const LK = LOOK_KEYS.length, MECH0 = ZI.rub, MECHN = ZI.lamp - ZI.rub + 2;      // les zones des petites pièces, numérotées à partir de 1 dans les maillages
const cleanLook = L => LOOK_KEYS.map((k, i) => Array.isArray(L) && okInt(L[i], 0, i ? KITS[k].items.length - 1 : COQUES.length - 1) ? L[i] : 0).concat(ZONES.map((z, i) => Array.isArray(L) && okInt(L[LK + i], 0, PAINTS.length) ? L[LK + i] : 0));
/* Prix d'une couleur sur un élément : une part du prix de la peinture, au moins 10 pièces. Revenir à l'origine est gratuit. */
const paintPrice = (z, c) => c ? Math.max(10, Math.round(Math.max(30, KITS.paint.items[c - 1][2]) * ZONES[z][3] / 5) * 5) : 0;
/* Ce que possède le joueur, et ce qui est monté. Les améliorations de l'ancien garage sont reprises : toutes les pièces jusqu'au cran atteint, et la meilleure est montée. */
let atelier = store('atelier');
{ const old = store('garage'), A = atelier && typeof atelier === 'object' ? atelier : null, conv = { motor: 'motor', tyres: 'tyres', battery: 'turbo', armor: 'armor' }, S = { on: {}, own: {} };
  for (const { k, items } of KIT) { const n = items.length - 1, l = !A && old && conv[k] && okInt(old[conv[k]], 0, 5) ? Math.min(n, old[conv[k]]) : 0, own = A && A.own && Array.isArray(A.own[k]) ? A.own[k].filter(i => okInt(i, 1, n)) : Array.from({ length: l }, (_, i) => i + 1); S.own[k] = [0, ...new Set(own)]; const on = A && A.on ? A.on[k] : l; S.on[k] = S.own[k].includes(on) ? on : 0; }
  const N = KITS.paint.items.length; S.z = {}; S.zo = {}; for (const [k] of ZONES) { const o = A && A.zo && Array.isArray(A.zo[k]) ? A.zo[k].filter(i => okInt(i, 1, N)) : []; S.zo[k] = [0, ...new Set(o)]; const on = A && A.z ? A.z[k] : 0; S.z[k] = S.zo[k].includes(on) ? on : 0; }
  atelier = S; if (!A && old) store('atelier', atelier); }
const owns = (k, i) => atelier.own[k].includes(i), shopLook = () => LOOK_KEYS.map(k => atelier.on[k]).concat(ZONES.map(z => atelier.z[z[0]]));
/* La voiture cachée au fond de l'accueil (voir accueil.js) : elle n'est pas au garage, elle a sa propre tenue, et ses effets sont à part. got : trouvée ; on : c'est elle qu'on conduit. */
const SEC = (s => ({ got: !!(s && s.got === true), on: !!(s && s.got === true && s.on === true) }))(store('secrete')), SEC_BODY = 11, SEC_CODE = 'BOLIDE10020', secLook = () => { const L = LOOK_KEYS.map(k => ({ body: SEC_BODY, tyres: 11, rims: 11, shocks: 4 })[k] || 0).concat(ZONES.map(() => 0)), n = PAINTS.length, dark = PAINTS.findIndex(q => q.fr === 'noir') + 1; for (const z of ['band', 'lip', 'nut']) L[LK + ZI[z]] = n; for (const z of ['coil', 'tube']) L[LK + ZI[z]] = dark; return L; };
/* Un cran de vitesse au-dessus du réglage choisi : elle vit un peu plus vite que les autres (t), si bien qu'elle roule en « Normale » exactement comme tout le monde en « Rapide ». a à 0 : incassable. */
const SEC_KIT = { p: 1.15, h: 1.6, l: 1.6, a: 0, b: 5, s: 1, w: 0 }, secT = () => { const i = SPEED_LIST.indexOf(SPEED); return i < SPEED_LIST.length - 1 ? SPEEDS[SPEED_LIST[i + 1]] / SPD : 1.2; };
function secTake(on) { SEC.on = !!on && SEC.got; store('secrete', SEC); lookChanged(); }
function secCode(t) { if (codeOf(t) !== SEC_CODE) return false; SEC.got = true; secTake(true); return true; }
const myLook = () => SEC.on ? secLook() : shopLook();
/* Couleur d'un élément : on la paie une fois, elle reste ensuite à soi pour cet élément. */
const ownsTint = (z, c) => atelier.zo[ZONES[z][0]].includes(c);
function wearTint(z, c) { if (!ZONES[z] || !ownsTint(z, c)) return false; atelier.z[ZONES[z][0]] = c; store('atelier', atelier); lookChanged(); return true; }
function buyTint(z, c) { if (!ZONES[z] || !okInt(c, 1, KITS.paint.items.length) || ownsTint(z, c) || wallet < paintPrice(z, c)) return false; earn(-paintPrice(z, c)); atelier.zo[ZONES[z][0]].push(c); return wearTint(z, c); }
function wearPart(k, i) { if (!KITS[k] || !owns(k, i)) return false; atelier.on[k] = i; store('atelier', atelier); lookChanged(); return true; }
function buyPart(k, i) { const it = KITS[k] && KITS[k].items[i]; if (!it || owns(k, i) || wallet < it[2]) return false; earn(-it[2]); atelier.own[k].push(i); atelier.on[k] = i; store('atelier', atelier); lookChanged(); return true; }
function lookChanged() { NET.cr++; NET.sendT = 0; }
/* Les effets réunis d'une tenue. KMAX : ce que vaut une jauge pleine. */
const KMAX = { p: 1.32, h: 1.6, l: 1.6, a: .2, b: 3.4, s: 1 };
function kitOf(L) { const r = { p: 1, h: 1, l: 1, a: 1, b: 1, s: 0, w: 0 }; let full = false; L.slice(0, LK).forEach((i, q) => { const f = (KIT[q].items[i] || [])[3]; if (f) for (const k in f) if (k === 'full') full = true; else if (k === 's' || k === 'w') r[k] += f[k]; else r[k] *= f[k]; }); if (full) for (const k in KMAX) r[k] = k === 'a' ? Math.min(r.a, KMAX.a) : Math.max(r[k], KMAX[k]); return r; }
function garageKit() { return SEC.on ? Object.assign({}, SEC_KIT, { t: secT() }) : kitOf(shopLook()); }
/* Les mêmes, en barres de 0 à 1 pour le garage. */
const KIT_BARS = [['p', ['Vitesse', 'Speed']], ['h', ['Route', 'Tarmac']], ['l', ['Terre et sable', 'Dirt and sand']], ['a', ['Solidité', 'Toughness']], ['b', ['Boost', 'Boost']], ['s', ['Suspension', 'Suspension']]];
function kitBars(L) { const q = kitOf(L), f = (v, a, b) => .16 + .84 * clamp((v - a) / (b - a), 0, 1); return { p: f(q.p, 1, KMAX.p), h: f(q.h + q.w * .5, .99, KMAX.h), l: f(q.l + q.w * .5, .99, KMAX.l), a: f(1 / q.a, 1 / 1.1, 1 / KMAX.a), b: f(q.b, 1, KMAX.b), s: f(q.s, 0, KMAX.s) }; }
/* Les codes secrets à taper en bas du garage. Une pièce de voiture est montée tout de suite ; un nombre donne autant de pièces d'or, une seule fois par joueur (les codes déjà utilisés sont retenus sur son téléphone).
   Majuscules, accents et espaces ne comptent pas. Rend la pièce offerte, le nombre de pièces d'or, 0 si le code a déjà servi, ou null s'il n'existe pas. */
const CODES = { BOLIDE100: ['body', 10], PIGEON50: 50, TURBO100: 100, TREMPLIN200: 200, DERAPAGE300: 300, KABOUM500: 500, JACKPOT1000: 1000 };
const codeOf = t => String(t).normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '');
function useCode(t) {
  const c = codeOf(t), g = Object.prototype.hasOwnProperty.call(CODES, c) ? CODES[c] : null; if (!g) return null;
  if (typeof g === 'number') { const S = store('codes'), used = Array.isArray(S) ? S : []; if (used.includes(c)) return 0; used.push(c); store('codes', used); earn(g); return g; }
  const [k, i] = g; if (!owns(k, i)) atelier.own[k].push(i); wearPart(k, i); return g;
}

/* ---------- couleurs ---------- */
/* fin : [brillance (0 miroir, 1 mat), métal, effet], env : force des reflets. Les huit premières sont celles des adversaires. */
const PAINTS = CAR_COLORS.map((c, i) => Object.assign({ rgb: PAINT[i], fin: [-1, 0, 0], env: .3 }, c)).concat([
  { fr: 'blanc', en: 'white', hex: 0xf1eee6, css: '#f1eee6', rgb: 0xe8e4da, fin: [.2, .12, 0], env: .5 }, { fr: 'noir', en: 'black', hex: 0x2b2d31, css: '#3a3d43', rgb: 0x1c1d20, fin: [.78, 0, 0], env: .3 },
  { fr: 'caméléon', en: 'chameleon', hex: 0x6b3fd6, css: '#5b4fe0', rgb: 0x5a2fc4, fin: [.24, .55, 1], env: .8 }, { fr: 'chrome', en: 'chrome', hex: 0xcfd5dc, css: '#cfd5dc', rgb: 0xe6e9ee, fin: [.07, 1, 0], env: 1.1 }, { fr: 'or', en: 'gold', hex: 0xe0a326, css: '#e0a326', rgb: 0xf2b13c, fin: [.16, 1, 0], env: 1 },
  { fr: 'bleu ciel', en: 'sky blue', hex: 0x5cb6f4, css: '#5cb6f4', rgb: 0x5cb6f4, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'vert pomme', en: 'apple green', hex: 0x8ed01c, css: '#8ed01c', rgb: 0x8ed01c, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'corail', en: 'coral', hex: 0xff6f5a, css: '#ff6f5a', rgb: 0xff6f5a, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'bordeaux', en: 'burgundy', hex: 0x7c1428, css: '#7c1428', rgb: 0x7c1428, fin: [-1, 0, 0], env: 0.35 },
  { fr: 'bleu nuit', en: 'midnight blue', hex: 0x16275a, css: '#16275a', rgb: 0x16275a, fin: [-1, 0, 0], env: 0.4 },
  { fr: 'sable', en: 'sand', hex: 0xd8bc88, css: '#d8bc88', rgb: 0xd8bc88, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'gris', en: 'grey', hex: 0x8b9197, css: '#8b9197', rgb: 0x8b9197, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'chocolat', en: 'chocolate', hex: 0x5c3823, css: '#5c3823', rgb: 0x5c3823, fin: [-1, 0, 0], env: 0.3 },
  { fr: 'kaki', en: 'khaki', hex: 0x5f6442, css: '#5f6442', rgb: 0x5f6442, fin: [0.82, 0, 0], env: 0.3 },
  { fr: 'rouge mat', en: 'matt red', hex: 0xb5221f, css: '#b5221f', rgb: 0xb5221f, fin: [0.8, 0, 0], env: 0.3 },
  { fr: 'bleu mat', en: 'matt blue', hex: 0x2f5e9e, css: '#2f5e9e', rgb: 0x2f5e9e, fin: [0.8, 0, 0], env: 0.3 },
  { fr: 'jaune fluo', en: 'neon yellow', hex: 0xe9ff1f, css: '#e9ff1f', rgb: 0xe9ff1f, fin: [0.5, 0, 6], env: 0.3 },
  { fr: 'vert fluo', en: 'neon green', hex: 0x2dff45, css: '#2dff45', rgb: 0x2dff45, fin: [0.5, 0, 6], env: 0.3 },
  { fr: 'rose fluo', en: 'neon pink', hex: 0xff2fae, css: '#ff2fae', rgb: 0xff2fae, fin: [0.5, 0, 6], env: 0.3 },
  { fr: 'orange fluo', en: 'neon orange', hex: 0xff6a0a, css: '#ff6a0a', rgb: 0xff6a0a, fin: [0.5, 0, 6], env: 0.3 },
  { fr: 'rouge métal', en: 'metallic red', hex: 0xd01522, css: '#d01522', rgb: 0xd01522, fin: [0.24, 0.62, 0], env: 0.75 },
  { fr: 'bleu métal', en: 'metallic blue', hex: 0x1767dc, css: '#1767dc', rgb: 0x1767dc, fin: [0.24, 0.62, 0], env: 0.75 },
  { fr: 'vert métal', en: 'metallic green', hex: 0x0f9a55, css: '#0f9a55', rgb: 0x0f9a55, fin: [0.24, 0.62, 0], env: 0.75 },
  { fr: 'violet métal', en: 'metallic purple', hex: 0x7a2ad6, css: '#7a2ad6', rgb: 0x7a2ad6, fin: [0.24, 0.62, 0], env: 0.75 },
  { fr: 'argent', en: 'silver', hex: 0xb7bcc4, css: '#b7bcc4', rgb: 0xb7bcc4, fin: [0.3, 0.9, 0], env: 0.8 },
  { fr: 'titane', en: 'titanium', hex: 0x9a8f80, css: '#9a8f80', rgb: 0x9a8f80, fin: [0.36, 0.95, 0], env: 0.8 },
  { fr: 'cuivre', en: 'copper', hex: 0xd2743c, css: '#d2743c', rgb: 0xd2743c, fin: [0.2, 1, 0], env: 1 },
  { fr: 'chrome noir', en: 'black chrome', hex: 0x4a4d55, css: '#4a4d55', rgb: 0x4a4d55, fin: [0.08, 1, 0], env: 1.1 },
  { fr: 'chrome bleu', en: 'blue chrome', hex: 0x4d8dff, css: '#4d8dff', rgb: 0x4d8dff, fin: [0.08, 1, 0], env: 1.1 },
  { fr: 'or rose', en: 'rose gold', hex: 0xf0a48c, css: '#f0a48c', rgb: 0xf0a48c, fin: [0.16, 1, 0], env: 1 },
  { fr: 'caméléon feu', en: 'fire chameleon', hex: 0xd8401c, css: '#d8401c', rgb: 0xd8401c, fin: [0.24, 0.55, 2], env: 0.8 },
  { fr: 'caméléon lagon', en: 'lagoon chameleon', hex: 0x129ab8, css: '#129ab8', rgb: 0x129ab8, fin: [0.24, 0.55, 3], env: 0.8 },
  { fr: 'paillettes', en: 'glitter', hex: 0xc9a8ff, css: '#c9a8ff', rgb: 0xc9a8ff, fin: [0.3, 0.4, 4], env: 0.7 },
  { fr: 'galaxie', en: 'galaxy', hex: 0x3a2a86, css: '#3a2a86', rgb: 0x3a2a86, fin: [0.18, 0.2, 5], env: 0.7 },
  { fr: 'néon', en: 'neon', hex: 0x1fd8ff, css: '#1fd8ff', rgb: 0x10ccff, fin: [.4, 0, 6], env: .45 }]);      // la dernière n'est pas à vendre : c'est la lumière de la voiture cachée
let SEATP = [0, 1, 2, 3, 4, 5, 6, 7];
const colOf = k => PAINTS[SEATP[k]];
/* Qui porte quoi. Seul ou à deux, la voiture 0 est la mienne ; l'ordinateur qui avait ma couleur prend l'ancienne. En ligne, chacun garde la couleur de sa place. */
const AI_LOOKS = [[0, 0, 0, 0], [1, 1, 2, 1], [2, 0, 1, 2], [3, 1, 3, 3], [4, 0, 2, 5], [6, 4, 7, 6], [9, 4, 2, 11], [2, 2, 5, 1]], AI_DECO = [0, 1, 0, 2, 4, 3, 0, 1];
const AI_TINT = [{}, { lip: 9, nut: 3 }, { rim: 13, band: 9 }, { foil: 9, coil: 5 }, { rim: 3, lip: 9 }, { rim: 9, lip: 5, bar: 3 }, { low: 13, rim: 13, glass: 25 }, { roof: 9, rim: 9 }];
const aiLook = k => { const [b, w, t, r] = AI_LOOKS[k]; return cleanLook([b, t, r, w, 0, 0, 0, 0, 0, AI_DECO[k], ...ZONES.map(z => AI_TINT[k][z[0]] || 0)]); };
function paintSeats(on) { SEATP = [0, 1, 2, 3, 4, 5, 6, 7]; if (on) return; const p = SEC.on ? PAINTS.length - 1 : atelier.on.paint; if (p < 8) SEATP[p] = 0; SEATP[0] = p; }
function lookOf(k) { if (NET.on) { const id = netSeatPeer(k); if (!id) return aiLook(k); const L = id === NET.me ? myLook() : (NET.cards.get(id) || {}).k; return cleanLook(L); } return k === 0 ? myLook() : k < humans && gstate !== 'menu' ? LOOK0 : aiLook(k); }
function dressAll() { for (const c of cars) if (c.vis) { c.color = colOf(c.id); dress(c.vis, lookOf(c.id), SEATP[c.id]); } }

/* ---------- petites formes, réunies en un seul maillage ----------
   Chaque sommet porte sa couleur, sa brillance (négative : il éclaire), son métal, et un numéro : l'élément à repeindre auquel il appartient, plus une demie s'il prend d'origine la peinture de la voiture. */
const mech = () => ({ P: [], N: [], C: [], R: [], I: [], z: 0, Z: new Set() });
const zn = (M, k) => { M.z = k ? ZI[k] - MECH0 + 1 : 0; return M; };
const place = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
function fit(M, g, hex, rough, metal, m, own) {
  const p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3(), o = M.P.length / 3, r = (hex >> 16 & 255) / 255, gr = (hex >> 8 & 255) / 255, b = (hex & 255) / 255; if (m) nm.getNormalMatrix(m);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); M.P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i); if (m) v.applyMatrix3(nm).normalize(); M.N.push(v.x, v.y, v.z); M.C.push(r, gr, b); M.R.push(rough, metal, M.z + (own ? .5 : 0)); } if (M.z) M.Z.add(M.z + MECH0 - 1);
  if (g.index) for (let i = 0; i < g.index.count; i++) M.I.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) M.I.push(o + i); return M;
}
function mechGeo(M) { const g = new THREE.BufferGeometry(), a = (n, d, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); a('position', M.P, 3); a('normal', M.N, 3); a('color', M.C, 3); a('aRM', M.R, 3); g.setIndex(M.I); g.computeBoundingSphere(); g.userData.z = M.Z; return g; }
/* Boîte aux arêtes arrondies. */
function block(w, h, d, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map(x => x * .98)), v = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < P.count; i++) { let l = 0; for (let a = 0; a < 3; a++) { const c = P.getComponent ? P.getComponent(i, a) : P.array[i * 3 + a], s = Math.sign(c), e = Math.abs(c) > .3 ? H[a] : H[a] - R; v[a] = s * e; q[a] = v[a] - clamp(v[a], -(H[a] - R), H[a] - R); l += q[a] * q[a]; } l = Math.sqrt(l) || 1; P.setXYZ(i, ...v.map((x, a) => x - q[a] + q[a] / l * R)); N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); }
  return g;
}
/* Pavé de pneu : cinq faces, sommet plus étroit que la base. */
function lug(w, h, d, t) { const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * t); P.setZ(i, P.getZ(i) * t); } g.computeVertexNormals(); const I = Array.from(g.index.array); I.splice(18, 6); g.setIndex(I); return g; }
const pipe = (pts, r, n, closed) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!closed, 'catmullrom', .35), n || 20, r, 7, !!closed);
const can = (r0, r1, h, n) => new THREE.CylinderGeometry(r0, r1, h, n || 18);
/* Solide de révolution autour de l'axe z. En suivant les points vers +z, le dehors est du côté des grands rayons. */
let latheSign = 0;
function turned(pts, seg) {
  const mk = (p, s) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), s); if (!latheSign) { const t = mk([[1, 0], [1, 1]], 8), N = t.attributes.normal, P = t.attributes.position; latheSign = N.getX(0) * P.getX(0) + N.getZ(0) * P.getZ(0) > 0 ? 1 : -1; }
  const g = mk(pts, seg || 36); if (latheSign < 0) { const I = Array.from(g.index.array); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } return g.rotateX(Math.PI / 2);
}
function cutout(draw, depth, bevel, seg) { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: seg || 6 }); }

/* ---------- roues ---------- */
const RUB = 0x1d1d1f, WCACHE = {};
function rimParts(M, r) {
  const lip = (hex, ro, me, own) => fit(zn(M, 'lip'), turned([[7.95, 5.2], [7.95, 6.1], [7.5, 6.35], [7, 6], [6.75, 4.6], [6.6, .8]], 40), hex, ro, me, null, own), back = (hex, ro, me) => fit(zn(M, ''), turned([[6.7, .8], [0, .8]], 28), hex, ro, me);
  const nut = hex => { fit(zn(M, 'nut'), can(1.5, 1.5, 1.7, 6).rotateX(Math.PI / 2), hex, .28, 1, place(0, 0, 5)); fit(zn(M, ''), can(.6, .6, 1, 8).rotateX(Math.PI / 2), 0xb9bcc2, .3, 1, place(0, 0, 5.9)); }, ring = (n, f) => { for (let i = 0; i < n; i++) f(i * TAU / n); };
  if (r === 0) { lip(0xcfd2d6, .3, .75); back(0x141416, .8, 0); const g = cutout(s => { s.moveTo(-1.5, 1.2); s.lineTo(-1.15, 6.9); s.lineTo(1.15, 6.9); s.lineTo(1.5, 1.2); }, 1.3, .3); ring(5, a => fit(zn(M, 'rim'), g, 0xcfd2d6, .3, .75, place(0, 0, 2.7, 0, 0, a))); fit(M, turned([[2.6, 2], [2.4, 4.3], [0, 4.5]], 20), 0xcfd2d6, .3, .75); nut(0x2f6fed); }
  else if (r === 1) { lip(0xf2f1ec, .42, 0); fit(zn(M, 'rim'), turned([[6.6, 1.2], [6.1, 1.9], [4, 3.2], [2.3, 4], [0, 4.1]], 40), 0xf2f1ec, .42, 0); ring(6, a => fit(zn(M, ''), can(.75, .75, .5, 12).rotateX(Math.PI / 2), 0x18181a, .8, 0, place(4.7 * Math.cos(a), 4.7 * Math.sin(a), 2.85))); nut(0xd8362a); }
  else if (r === 2) { lip(0xb9bdc4, .22, 1); back(0x0e0e10, .8, 0); const g = cutout(s => { s.moveTo(-1.1, 1); s.lineTo(-1, 3.6); s.lineTo(-2.5, 6.7); s.lineTo(-1.4, 6.95); s.lineTo(0, 4.4); s.lineTo(1.4, 6.95); s.lineTo(2.5, 6.7); s.lineTo(1, 3.6); s.lineTo(1.1, 1); }, 1.2, .25); ring(6, a => fit(zn(M, 'rim'), g, 0x17181b, .34, .3, place(0, 0, 3, 0, 0, a))); fit(M, turned([[2.4, 2.4], [2.1, 4.5], [0, 4.7]], 18), 0x17181b, .34, .3); nut(0xd8362a); }
  else if (r === 3) { lip(0xe0a83a, .24, 1); back(0x101012, .8, 0); const g = can(.42, .42, 5.6, 6); ring(16, a => fit(zn(M, 'rim'), g, 0xe0a83a, .24, 1, new THREE.Matrix4().makeRotationZ(a).multiply(place(0, 4.2, 3.2 + (Math.round(a / TAU * 16) % 2 ? .7 : -.7))))); fit(M, turned([[2.3, 1.6], [2.1, 4.6], [0, 4.8]], 18), 0xe0a83a, .24, 1); nut(0x23252b); }
  else if (r === 4) { lip(0xe3e7ec, .08, 1); back(0x1a1b1f, .5, .6); const g = cutout(s => { s.moveTo(-.55, 1.3); s.quadraticCurveTo(.4, 4.4, 2.1, 6.7); s.lineTo(3.2, 6.1); s.quadraticCurveTo(1.6, 3.8, .75, 1.3); }, .7, .22, 5); ring(9, a => fit(zn(M, 'rim'), g, 0xe3e7ec, .08, 1, place(0, 0, 3.1, .16, 0, a))); fit(M, turned([[2, 2], [1.9, 4.6], [1.2, 5.1], [0, 5.2]], 20), 0xe3e7ec, .08, 1); nut(0xe3e7ec); }
  else if (r > 5) rimMore(M, r, { lip, back, nut, ring });
  else { lip(0xffffff, .3, 0, 1); back(0x131315, .8, 0); const g = cutout(s => { s.moveTo(-2, 1.4); s.quadraticCurveTo(-1, 4, -2.7, 6.6); s.quadraticCurveTo(0, 7.1, 2.7, 6.6); s.quadraticCurveTo(1, 4, 2, 1.4); }, 1.3, .3, 5); ring(5, a => fit(zn(M, 'rim'), g, 0xffffff, .3, 0, place(0, 0, 2.7, 0, 0, a), 1)); fit(M, turned([[2.8, 2], [2.5, 4.3], [0, 4.5]], 20), 0xffffff, .3, 0, null, 1); nut(0x23252b); }
  fit(zn(M, ''), turned([[0, -4.6], [7.6, -4.9]], 24), 0x161618, .85, 0);
}
function tyreParts(M, t) {
  const [w, core, slick] = TYRE_BODY[t], prof = [[7.5, -5.2], [8.4, -6.2], [10.2, -6.6], [core - .55, -6], [core - .1, -4.9]], W = (z, r) => [r, z * w];
  const P = prof.map(([r, z]) => W(z, r)); if (slick) for (const z of [-2.6, 0, 2.6]) P.push(W(z - .5, core), W(z - .42, core - .7), W(z + .42, core - .7), W(z + .5, core)); else P.push(W(-2, core + .08), W(2, core + .08)); P.push(...prof.slice().reverse().map(([r, z]) => W(-z, r)));
  fit(zn(M, 'rub'), turned(P, 44), RUB, slick ? .62 : .84, 0); const ring = (n, f) => { for (let i = 0; i < n; i++) f(new THREE.Matrix4().makeRotationZ(i * TAU / n), i); }, band = (hex, r0, r1, ro) => { fit(zn(M, 'band'), turned([W(6.68, r1), W(6.74, r0)], 44), hex, ro || .7, 0); };
  const L = (g, m, x, y, z, ry, ro) => fit(zn(M, 'rub'), g, RUB, ro || .86, 0, m.clone().multiply(place(x, y, z, 0, ry || 0, 0)));
  if (t === 0) { const a = lug(2.6, 1.5, 4.6, .82), b = lug(2.1, 1.5, 2.2, .8); ring(18, m => { L(a, m, 0, core + .6, 2.6, .5); L(a, m, 0, core + .6, -2.6, -.5); }); ring(18, (m, i) => { const q = m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 36)); L(b, q, 0, core + .3, 5.6, 0); L(b, q, 0, core + .3, -5.6, 0); }); band(RUB, 9.1, 9.9); }
  else if (t === 1) { const g = lug(1.35, 1.3, 1.35, .6); for (let k = 0; k < 6; k++) ring(30, m => L(g, m.clone().multiply(new THREE.Matrix4().makeRotationZ(k % 2 ? TAU / 60 : 0)), 0, core + .5 - (k === 0 || k === 5 ? .35 : 0), (k - 2.5) * 2.05)); band(0xf0efe8, 9.3, 9.9); }
  else if (t === 2) { const a = lug(3.5, 2.4, 8, .8), b = lug(2.6, 2, 2.6, .8); ring(12, m => { L(a, m, 0, core + .6, 3.5, .62); L(a, m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 24)), 0, core + .6, -3.5, -.62); L(b, m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 24)), 0, core, 6.6, .3); L(b, m, 0, core, -6.6, -.3); }); band(RUB, 9.1, 9.9); }
  else if (t === 3) { band(0xffcf1f, 9.2, 10); band(0xffcf1f, 8.5, 8.7); }
  else if (t === 4) { const g = lug(1.3, 3, 11.6, .7), e = lug(1.2, 2.6, 2.6, .7); ring(13, m => { L(g, m, 0, core + 1.1, 0, 0); L(e, m, -.7, core + .8, 5.9, .55); L(e, m, -.7, core + .8, -5.9, -.55); }); band(RUB, 8.9, 9.7); }
  else if (t > 5) tyreMore(M, t, core, ring, band, L);
  else { const a = lug(1.5, 1.5, 3.4, .84), b = lug(1.7, 1.5, 1.7, .84), e = lug(1.5, 1.5, 1.8, .8); ring(26, m => { L(a, m, 0, core + .55, 2.9, .45); L(a, m, 0, core + .55, -2.9, -.45); const q = m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 52)); L(b, q, 0, core + .6, 0, 0); L(e, q, 0, core + .25, 5.6, 0); L(e, q, 0, core + .25, -5.6, 0); }); band(0xe2231a, 8.9, 10); }
}
/* side : 1 pour les roues de droite (jante vers +z), -1 pour celles de gauche. */
function kitWheel(t, r, side) { const k = t + '_' + r + '_' + side; if (WCACHE[k]) return WCACHE[k]; const M = mech(); tyreParts(M, t); rimParts(M, r); const g = mechGeo(M); if (side < 0) g.rotateY(Math.PI); return WCACHE[k] = g; }

/* ---------- châssis : platine, batterie, moteur, électronique ----------
   On le voit dans le garage quand on soulève la coque, et en course quand elle s'est envolée. */
const MOTORS = [[0x9ea3aa, .4, 6.2, 13], [0x2b63d8, .32, 6.2, 13], [0xc62828, .3, 6.4, 14], [0xe8761a, .28, 6.6, 14], [0x7a3fe0, .26, 6.6, 17], [0xe2ad3a, .22, 6.8, 18], [0xc9743a, .3, 6.5, 15], [0xd22a22, .28, 6, 13], [0, 0, 6, 13], [0, 0, 6, 13], [0, 0, 6, 13]], PACKS = [[0x4a4f57, 0xd9d6cc], [0x1f8f4d, 0xf4f1e6], [0x1f5fd0, 0xf4f1e6], [0xe07a12, 0x1b1c1f], [0x6d35cf, 0xf4f1e6], [0x17181b, 0xe2ad3a]];
const SPRINGS = [null, 0x2f7dff, 0xe5322d, 0x18c2b0, 0xff5fc0, 0xff8a12, 0x3c4048, 0x35e6ff, 0x9be21a], DCACHE = {};
function packParts(M, ba) {
  if (ba > 5) packMore(M, ba); else {
  zn(M, 'pack'); const [pc, pl] = PACKS[ba], big = ba >= 3 ? 1 : 0, bh = 8.6 + big * 1.6; if (ba < 3) for (let i = 0; i < 6; i++) fit(M, can(4.1, 4.1, 9.2, 16), pc, .32, 0, place(-11.8 + i * 6.2, 13, -7.6, 0, 0, 0, 1, .92, 1)); if (ba < 3) fit(M, block(38, 7.4, 9.4, 2.6), pc, .3, 0, place(3, 12.7, -7.6)); else fit(M, block(38, bh, 11.4, 1.2), pc, .34, .1, place(3, 8.6 + bh / 2, -7.8));
  fit(zn(M, 'tag'), block(17, .5, 7.4, .2), pl, .4, 0, place(2, ba < 3 ? 17.55 : 8.8 + bh, -7.7)); for (const x of [-9.5, 15]) fit(zn(M, ''), block(3.2, bh + 1.3, 12.6, 1), 0x24252a, .92, 0, place(x, 8.8 + bh / 2, -7.7)); }
  fit(zn(M, 'wire'), pipe([[-15, 14, -9], [-19, 17, -7], [-15, 19, 1], [-3, 16, 6]], .75, 16), 0xc81e1e, .5, 0); fit(M, pipe([[-15, 12.5, -6.5], [-20, 14.5, -4], [-15, 17, 3], [-3, 14.8, 8]], .75, 16), 0x111214, .5, 0); fit(zn(M, ''), block(4.4, 3, 5, .8), 0xf0b418, .5, 0, place(-17, 17.2, -4));
}
/* Le moteur est en travers, avec sa couronne et ses fils. */
function motorParts(M, mo, dx, dy) {
  const blk = 0x17181b, [mc, mr, r, l] = MOTORS[mo], mx = -19 + (dx || 0), my = 8.6 + r + (dy || 0), mz = 4; if (mo > 7 && motorMore(M, mo, mx, mz)) return; if (mo === 7 && !dx) motorParts(M, mo, 5.5, 12.4); fit(zn(M, 'can'), turned([[0, -l / 2], [r - .7, -l / 2], [r, -l / 2 + .7], [r, l / 2 - 2.6], [r - .5, l / 2 - 2.4], [r - .5, l / 2 - .6], [r - 1.4, l / 2], [0, l / 2]], 28), mc, mr, mo ? .75 : .9, place(mx, my, mz)); fit(zn(M, 'fin'), turned([[r - .2, l / 2 - 2.5], [r + .1, l / 2 - 2.3], [r + .1, l / 2 - .5], [r - 1.6, l / 2 + .2], [0, l / 2 + .2]], 24), blk, .5, 0, place(mx, my, mz)); fit(zn(M, ''), can(1, 1, 4, 10).rotateX(Math.PI / 2), 0xd5d8dc, .25, 1, place(mx, my, mz - l / 2 - 1.8)); fit(M, turned([[0, -1], [5.4, -1], [5.4, 1], [0, 1]], 22), 0xe9e7e0, .5, 0, place(mx - 8, my - 1.6, mz - l / 2 - 2.6));
  if (mo === 6) { zn(M, 'can'); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; fit(M, pipe([[mx + Math.cos(a) * 5.6, my + Math.sin(a) * 5.6, mz + l / 2 - 1], [mx + Math.cos(a) * 7.3, my + Math.sin(a) * 7.3, mz + l / 2 + 1], [mx + Math.cos(a + .5) * 7, my + Math.sin(a + .5) * 7, mz + l / 2 + 2.2], [mx + Math.cos(a + .7) * 4.6, my + Math.sin(a + .7) * 4.6, mz + l / 2 + .6]], .75, 10), 0xd98545, .22, 1); } zn(M, 'fin'); for (const z of [-4.4, 0, 4.4]) fit(M, turned([[r, -.7], [r + .8, -.6], [r + .8, .6], [r, .7]], 26), 0x2a1c14, .5, .2, place(mx, my, mz + z)); }
  if (mo >= 2 && mo !== 6) for (let i = 0; i < (mo === 4 || mo === 5 ? 7 : 5); i++) fit(zn(M, 'fin'), turned([[r, -.35], [r + 1.5, -.35], [r + 1.5, .35], [r, .35]], 26), mo === 5 || mo === 7 ? 0x1b1c20 : mc, mr, .8, place(mx, my, mz - l / 2 + 2.4 + i * 1.55));
  if (mo >= 3) [[0xc81e1e, 0], [0xf0b418, 1], [0x1f5fd0, 2]].forEach(([h, i]) => fit(zn(M, 'wire'), pipe([[mx + 3 - i * 2.4, my + 3, mz + l / 2], [mx + 6, my + 6 - i, mz + l / 2 + 1.5], [-6, 17.5 - i, 8 + i], [-2, 14.6, 5 + i * 1.8]], .6, 14), h, .5, 0));
  if (mo === 5) for (const x of [-3.4, 3.4]) { zn(M, 'fin'); fit(M, block(6.4, 2, 6.4, .5), 0x17181b, .5, 0, place(mx + x, my + r + 1.6, mz)); for (let i = 0; i < 5; i++) fit(M, block(2.6, .4, .8, .15), 0xd8362a, .4, 0, new THREE.Matrix4().makeTranslation(mx + x, my + r + 2.9, mz).multiply(place(0, 0, 0, 0, i * TAU / 5, 0)).multiply(place(1.4, 0, 0, .5))); fit(M, can(.9, .9, .9, 10), 0xe2ad3a, .3, .8, place(mx + x, my + r + 3, mz)); }
}
/* Un amortisseur seul, couché, pour les vignettes du garage. */
function shockGeo(i) {
  if (DCACHE['s' + i]) return DCACHE['s' + i]; const M = mech(), al = i >= 3 ? 0x2a2c31 : i ? 0xb9bdc4 : 0x26272b, hex = SPRINGS[i] || 0xe9b91c, L = i === 8 ? 46 : i === 3 || i === 4 ? 44 : 36, P = []; for (let k = 0; k <= 110; k++) { const a = k / 110 * TAU * 7.5; P.push(new THREE.Vector3(-L * .42 + k / 110 * L * .8, Math.cos(a) * 5.4, Math.sin(a) * 5.4)); }
  if (i > 4) shockMore(M, i, hex, L); else {
  fit(zn(M, 'coil'), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 220, .95, 7), hex, .3, .55); fit(zn(M, 'tube'), can(3.6, 3.6, L * .62, 22).rotateZ(Math.PI / 2), al, .25, .9, place(L * .16, 0, 0)); fit(zn(M, ''), can(1.2, 1.2, L * .6, 12).rotateZ(Math.PI / 2), 0xe4e7eb, .12, 1, place(-L * .28, 0, 0)); for (const [x, r] of [[-L * .46, 6.2], [L * .42, 6.4]]) fit(zn(M, 'tube'), can(r, r, 2, 24).rotateZ(Math.PI / 2), al, .3, .8, place(x, 0, 0));
  }
  for (const x of [-L * .56, L * .54]) { fit(zn(M, ''), new THREE.TorusGeometry(2.6, 1.3, 10, 20), 0x1b1c1f, .5, 0, place(x, 0, 0)); fit(M, can(1.4, 1.4, 4.4, 12).rotateX(Math.PI / 2), 0xd8dbe0, .25, 1, place(x, 0, 0)); }
  if (i === 3 || i === 4) { fit(zn(M, 'tube'), can(3.2, 3.2, L * .4, 20).rotateZ(Math.PI / 2), hex, .28, .85, place(L * .2, 9.6, 0)); fit(zn(M, ''), block(3, 7, 3, .8), 0x1b1c1f, .5, 0, place(L * .36, 5, 0)); } if (i === 4) for (const x of [-.3, 0, .3]) fit(M, can(3.45, 3.45, 1, 20).rotateZ(Math.PI / 2), 0xf4f2ec, .3, .6, place(L * (.2 + x * .4), 9.6, 0));
  return DCACHE['s' + i] = mechGeo(M);
}
const partGeo = (k, i) => DCACHE[k + i] || (() => { const M = mech(); (k === 'motor' ? motorParts : packParts)(M, i); return DCACHE[k + i] = mechGeo(M); })();
function deckGeo(mo, ba, sh) {
  const key = mo + '_' + ba + '_' + sh; if (DCACHE[key]) return DCACHE[key]; const M = mech(), scr = (x, y, z) => fit(M, can(.8, .8, .5, 10), 0xb9bdc4, .3, 1, place(x, y, z));
  const plate = cutout(s => { s.moveTo(35, -9); s.lineTo(35, 9); s.lineTo(24, 9); s.quadraticCurveTo(19, 13.5, 13, 15); s.lineTo(-14, 15); s.quadraticCurveTo(-20, 13.5, -24, 9); s.lineTo(-35, 9); s.lineTo(-35, -9); s.lineTo(-24, -9); s.quadraticCurveTo(-20, -13.5, -14, -15); s.lineTo(13, -15); s.quadraticCurveTo(19, -13.5, 24, -9); }, 1.4, .25, 5).rotateX(-Math.PI / 2);
  fit(M, plate, 0x1b1c20, .38, .1, place(0, 7.2, 0)); for (const z of [-14.6, 14.6]) fit(M, block(30, 3.4, 1.4, .6), 0x222327, .6, 0, place(-.5, 9.6, z)); for (const x of [30, -30]) { fit(M, block(11, 9, 15, 1.8), 0x202125, .55, 0, place(x, 13, 0)); fit(M, block(3, 15, 26, 1.2), 0x1a1b1e, .5, 0, place(x + (x > 0 ? -6 : 6), 20, 0)); for (const z of [-5, 5]) scr(x, 17.7, z); }
  fit(M, can(.9, .9, 52, 10).rotateZ(Math.PI / 2), 0xaeb3ba, .3, 1, place(0, 11, 1)); for (const x of [-22, -8, 8, 22]) for (const z of [-7.5, 7.5]) scr(x, 9, z);
  for (const x of [26, -26]) for (const z of [-11, 11]) { fit(M, can(.7, .8, 14, 8), 0x101114, .5, 0, place(x, 15, z)); }
  packParts(M, ba); zn(M, '');
  // variateur, servo, récepteur
  fit(M, block(13, 7.6, 11, 1.2), 0x1c1d21, .4, .2, place(4, 12.8, 7.4)); for (let i = 0; i < 5; i++) fit(M, block(11, 2.4, .8, .2), 0x9aa0a8, .35, .9, place(4, 17.4, 3.8 + i * 1.8)); fit(M, block(6.4, 7.6, 12, .8), 0x111215, .45, 0, place(21, 13, 3.4)); fit(M, can(2.2, 2.2, 1.6, 14), 0xc9a22c, .4, .5, place(21, 17.6, 6.8)); fit(M, block(9, 1.1, 2.4, .5), 0xe9e7e0, .5, 0, place(24, 18.6, 6.8, 0, .35, 0)); fit(M, pipe([[11, 14, 9], [14, 16, 9.5], [18, 14.5, 7]], .45, 10), 0xf07b1c, .5, 0);
  motorParts(M, mo);
  zn(M, 'tube'); const big = sh === 8 ? 1.5 : 1; for (const x of [30, -30]) for (const z of [-1, 1]) { fit(M, can(1.3 * big, 1.3 * big, sh === 3 || sh === 4 || sh === 8 ? 7 : 4, 12), sh ? sh === 6 ? 0xe2ad3a : SPRINGS[sh] : 0x2a2c31, .3, .8, place(x * .96, 24, z * 15.5, z * -.5)); }      // têtes d'amortisseurs, avec un réservoir d'huile pour les plus longs
  return DCACHE[key] = mechGeo(M);
}

/* ---------- ailerons : accrochés au point WINGS de chaque coque ---------- */
const COQUES = ['', 'camion', 'rallye', 'proto', 'requin', 'bulle', 'blinde', 'mono', 'fusee', 'dragon', 'parfaite', 'furtive'], WINGS = [[-38, 37], [-41, 36], [-42, 36], [-42, 34], [-43, 33], [-42, 33], [-42, 36], [-42, 34], [-40, 36], [-42, 33], [-43, 34], [-43, 33]], WGCACHE = {}, FINNED = [4, 5, 6, 8, 9, 10, 11];      // coques livrées sans aileron : elles ont leurs propres ailerons moulés, ou n'en veulent pas

const foil = (c, w) => cutout(s => { s.moveTo(c / 2, .5); s.quadraticCurveTo(c * .2, -1.7, -c / 2, 2.3); s.lineTo(-c / 2, 2.9); s.quadraticCurveTo(c * .1, .4, c / 2, 1.5); s.quadraticCurveTo(c / 2 + .6, 1, c / 2, .5); }, w, 0, 7).translate(0, 0, -w / 2);
function wingGeo(b, w) {
  const k = (b ? 1 : 0) + '_' + w; if (WGCACHE[k]) return WGCACHE[k]; const M = mech(), post = (h, x, z, top) => fit(zn(M, 'post'), pipe([[0, -7, z], [-1, h * .4, z], [x, top || h, z]], .85, 8), 0x26272c, .35, .5), end = (x, y, z, l, h, own, hex) => fit(zn(M, 'plate'), block(l, h, 1.3, .6), hex || 0xffffff, .32, 0, place(x, y, z, 0, 0, .06), own);
  if (w === 0) { fit(zn(M, 'foil'), foil(9, 38), 0xffffff, .3, 0, place(-6, 5, 0), 1); for (const z of [-19, 19]) end(-6, 5.6, z, 11, 5, 0, 0x1a1b1e); for (const z of [-9, 9]) post(5, -5, z); }
  else if (w === 1) { fit(zn(M, 'foil'), foil(13, 50), 0xffffff, .3, 0, place(-7, 14, 0, 0, 0, -.12), 1); for (const z of [-25, 25]) end(-7.5, 14.5, z, 17, 9, 0, 0x1a1b1e); for (const z of [-10, 10]) post(14, -6, z); }
  else if (w === 2) { fit(zn(M, 'foil'), foil(12, 50), 0xffffff, .3, 0, place(-5, 9, 0, 0, 0, -.06), 1); fit(zn(M, 'foil'), foil(10, 50), 0xffffff, .3, 0, place(-11, 17.5, 0, 0, 0, -.26), 1); for (const z of [-25, 25]) end(-8, 13.5, z, 19, 14, 0, 0xf4f2ec); for (const z of [-9, 9]) post(9, -5, z); }
  else if (w > 3) wingMore(M, w, post, end);
  else { fit(zn(M, 'foil'), foil(16, 60), 0x202226, .24, .35, place(-10, 18, 0, 0, 0, -.16)); fit(zn(M, 'plate'), block(1.2, 2, 60, .4), 0xe2231a, .3, 0, place(-18.4, 21.8, 0)); for (const z of [-30, 30]) end(-11, 17.5, z, 22, 12, 0, 0x202226); for (const z of [-11, 11]) fit(zn(M, 'post'), pipe([[0, -7, z], [2, 8, z], [-1, 22, z], [-7, 24, z], [-10, 20, z]], 1, 18), 0x9aa0a8, .25, 1); }
  return WGCACHE[k] = mechGeo(M);
}
/* ---------- protections ---------- */
const GCACHE = {}, ROOFS = [49, 50, 47, 44, 50, 46, 48, 46, 59, 46, 46];      // hauteur du toit de chaque coque
function guardGeo(a, b) {
  const key = a + (a === 8 ? '_' + (b || 0) : ''); if (GCACHE[key]) return GCACHE[key]; const M = mech(); if (a > 5) { guardMore(M, a, ROOFS[b || 0]); return GCACHE[key] = mechGeo(M); }
  const ti = a === 5, hex = ti ? 0xc2ab84 : 0x1b1c1f, ro = ti ? .26 : .55, me = ti ? 1 : 0, bar = (p, r, n) => fit(zn(M, 'bar'), pipe(p, r, n || 22), hex, ro, me), pad = (w, h, d, x, y) => fit(zn(M, 'pad'), block(w, h, d, 2), ti ? 0x2a3f74 : 0x26272b, ti ? .3 : .8, ti ? .9 : 0, place(x, y, 0));
  pad(5.5, 6, 48, 51.5, 11.5); for (const z of [-9, 9]) fit(zn(M, ''), block(16, 2.6, 4, .8), 0x1b1c1f, .55, 0, place(43, 10.5, z)); bar([[47, 12, -20], [54, 17, -17], [55, 19.5, 0], [54, 17, 17], [47, 12, 20]], 1.35);
  if (a >= 2) { pad(5, 5.5, 44, -51, 13); for (const z of [-8, 8]) fit(zn(M, ''), block(16, 2.6, 4, .8), 0x1b1c1f, .55, 0, place(-43, 12, z)); bar([[-46, 13, -19], [-53, 19, -15], [-54, 21, 0], [-53, 19, 15], [-46, 13, 19]], 1.35); }
  if (a >= 3) for (const z of [-1, 1]) { zn(M, 'bar'); fit(M, pipe([[16, 8, 14 * z], [16, 8.5, 31 * z], [13, 9, 34 * z], [0, 9, 34.5 * z], [-13, 9, 34 * z], [-16, 8.5, 31 * z], [-16, 8, 14 * z]], 1.5, 34), ti ? hex : 0xb4b8be, ti ? ro : .3, 1); fit(M, pipe([[10, 9, 34 * z], [6, 15, 34.5 * z], [-6, 15, 34.5 * z], [-10, 9, 34 * z]], 1.1, 18), ti ? hex : 0xb4b8be, ti ? ro : .3, 1); }
  if (a >= 4) { for (const z of [-13, 13]) bar([[50, 10, z], [56, 18, z], [55, 27, z * .92], [50, 31, z * .8]], 1.45, 16); bar([[50, 31, -10.4], [51, 31.5, 0], [50, 31, 10.4]], 1.45, 10); for (const z of [-7, 7]) { fit(zn(M, 'bar'), turned([[0, -2], [2.6, -2], [3.5, 0], [3.6, 1.6], [3.1, 1.7]], 20).rotateY(Math.PI / 2), 0x1b1c1f, .35, .3, place(54, 25, z)); fit(zn(M, 'lamp'), turned([[3.1, 0], [2, .7], [0, 1]], 20).rotateY(Math.PI / 2), 0xfff6da, -.2, 0, place(55.5, 25, z)); } bar([[54.6, 25, -12.4], [54.4, 25, 12.4]], .9, 4); }
  return GCACHE[key] = mechGeo(M);
}

/* ---------- déco : un dessin posé sur la peinture, vu de dessus (moitié haute) et de côté (moitié basse) ----------
   Trois encres seulement (voir INK dans formes.js), pour que chaque couleur se change à l'écran sans refaire l'image. */
const DECOS = {};
function decoTex(d) {
  if (DECOS[d]) return DECOS[d]; const R = seeded(77 + d);
  return DECOS[d] = canvasTex(1024, 1024, (c, W) => {
    const top = f => { c.save(); c.beginPath(); c.rect(0, 0, W, 512); c.clip(); f(); c.restore(); }, side = f => { c.save(); c.translate(0, 512); c.beginPath(); c.rect(0, 0, W, 512); c.clip(); f(); c.restore(); }, poly = (p, col) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); };
    if (d === 1) { top(() => { c.fillStyle = INK[0]; c.fillRect(0, 184, W, 54); c.fillRect(0, 274, W, 54); }); side(() => { c.fillStyle = INK[0]; c.fillRect(0, 372, W, 34); }); }
    else if (d === 2) { const q = 42; top(() => { for (let i = 0; i < 6; i++) for (let k = 0; k < 13; k++) { c.fillStyle = (i + k) % 2 ? INK[0] : INK[1]; c.fillRect(700 + i * q, k * q - 16, q + 1, q + 1); c.fillRect(96 + i * q, k * q - 16, q + 1, q + 1); } }); side(() => { for (let i = 0; i < 26; i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? INK[0] : INK[1]; c.fillRect(i * q, 350 + k * 36, q + 1, 37); } }); }
    else if (d === 3) { const bolt = (x, y, s, f) => { const P = [[0, 0], [250, -34], [214, 26], [470, -8], [400, 60], [640, 40], [350, 118], [388, 62], [150, 104], [196, 38], [-70, 74]].map(([a, b]) => [x + a * s, y + b * s * f]); c.lineJoin = 'round'; c.strokeStyle = INK[1]; c.lineWidth = 26 * s; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.stroke(); poly(P, INK[0]); }; top(() => { bolt(250, 96, .95, 1); bolt(250, 416, .95, -1); }); side(() => bolt(180, 300, 1, 1)); }
    else if (d === 4) { const fire = (y0, h, flip) => { for (const [col, k] of [[INK[0], 1], [INK[1], .78], [INK[2], .5]]) { c.fillStyle = col; c.beginPath(); c.moveTo(1040, y0); const n = 7; let x = 1040 - 250 * k; c.lineTo(1040, y0 + flip * h); for (let i = 0; i < n; i++) { const t = i / (n - 1), yy = y0 + flip * h * (1 - t), len = (330 + 210 * Math.sin(i * 2.3 + 1)) * k; c.quadraticCurveTo(1010 - len * .5, yy + flip * 6, 1000 - len, yy - flip * h * .02); c.quadraticCurveTo(1000 - len * .45, yy - flip * h * .06, 940 - 60 * k, yy - flip * h * .11); } c.closePath(); c.fill(); } }; top(() => { fire(256, 250, 1); fire(256, 250, -1); }); side(() => { c.translate(0, 0); fire(210, 290, 1); }); }
    else if (d === 5) { const blobs = (w, h) => { for (const col of INK) for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 34 + R() * 46; c.fillStyle = col; c.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * TAU, q = r * (.6 + .55 * R()), px = x + Math.cos(a) * q * 1.6, py = y + Math.sin(a) * q; if (k) c.quadraticCurveTo(x + Math.cos(a - .35) * q * 2, y + Math.sin(a - .35) * q * 1.2, px, py); else c.moveTo(px, py); } c.fill(); } }; top(() => blobs(W, 512)); side(() => blobs(W, 512)); }
    else decoMore(c, d, R, top, side, poly);
  });
}

/* ---------- habiller une voiture ---------- */
const COQ = {};
function loadCoque(n, then) {
  const q = COQ[n] || (COQ[n] = { ok: false, L: [] }); if (q.ok) return then(); q.L.push(then); if (q.L.length > 1) return;
  const s = document.createElement('script'), free = hold(); s.onerror = () => { free(); s.remove(); q.L = []; COQ[n] = null; }; s.src = 'js/gens/coque_' + n + '.js'; s.onload = () => {
    s.remove(); const bin = atob(SCAN_GLB['coque_' + n]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete SCAN_GLB['coque_' + n];
    new THREE.GLTFLoader().parse(buf.buffer, '', g => { free(); g.scene.traverse(o => { if (o.isMesh) q[o.name] = o; }); if (!q.shell || !q.shell.material.map) return; q.map = q.shell.material.map; q.map.encoding = THREE.LinearEncoding; q.map.anisotropy = maxAniso; q.map.needsUpdate = true; q.geo = q.shell.geometry; q.geo.computeBoundingSphere(); q.ok = true; for (const f of q.L.splice(0)) f(); }, free);
  }; document.head.appendChild(s);
}
/* La silhouette qui projette l'ombre : la coque simplifiée, et quatre roues très simples. */
function coqueShadow(n) {
  const q = COQ[n]; if (q.cast || !q.shadow) return q.cast; const g = q.shadow.geometry, P = Array.from(g.attributes.position.array), I = Array.from(g.index.array); for (const w of CARART.wheels) { const c = can(12.6, 12.6, 12.4, 9).rotateX(Math.PI / 2), o = P.length / 3; for (let i = 0; i < c.attributes.position.count; i++) P.push(c.attributes.position.getX(i) + w.pos.x, c.attributes.position.getY(i) + w.pos.y, c.attributes.position.getZ(i) + w.pos.z); for (let i = 0; i < c.index.count; i++) I.push(o + c.index.getX(i)); }
  const d = can(1, 1, 1, 4); for (const [x, y, z, sx, sy, sz] of [[0, 9, 0, 44, 5, 20]]) { const o = P.length / 3, p = d.attributes.position; for (let i = 0; i < p.count; i++) P.push(x + p.getX(i) * sx, y + p.getY(i) * sy, z + p.getZ(i) * sz); for (let i = 0; i < d.index.count; i++) I.push(o + d.index.getX(i)); }
  q.cast = new THREE.BufferGeometry(); q.cast.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.cast.setIndex(I); return q.cast;
}
/* Matière des petites pièces : couleur, brillance et métal viennent des sommets ; poussière et boue comme sur le reste de la voiture. */
function mechMat(U, wheel) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .55 }), u = m.userData.u = U; m.defines = Object.assign({}, m.defines, wheel ? { WHEEL: 1, MB_DRY: 1 } : { DECK: 1, MB_DRY: 1 });
  m.onBeforeCompile = sh => {
    // couleur choisie pour l'élément : elle remplace celle du sommet ; vRM.z : 0 couleur propre, 1 peinture de la voiture, 2 et plus effet de la couleur choisie
    Object.assign(sh.uniforms, u); sh.vertexShader = `attribute vec3 aRM; uniform vec4 uZc[${MECHN}]; uniform vec3 uZf[${MECHN}]; varying vec3 vRM, vLp; varying float vGl;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vLp = position; vGl = aRM.x < 0.0 ? 1.0 : 0.0; vRM = vec3(abs(aRM.x), aRM.y, step(0.25, fract(aRM.z))); int zi = int(aRM.z + 0.01);
 if (uZc[zi].a > 0.5) { vColor = uZc[zi].rgb; vRM = vec3(zi == 1 ? max(uZf[zi].x, 0.42) : uZf[zi].x, uZf[zi].y, 2.0 + uZf[zi].z); }`);
    sh.fragmentShader = 'uniform vec3 uPaint, uMud, uFin; uniform vec4 uDust; uniform vec2 uWear; uniform float uSolid; varying vec3 vRM, vLp; varying float vGl;\n' + GRAIN_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float own = step(0.5, vRM.z) * step(vRM.z, 1.5), fx = vRM.z > 1.5 ? vRM.z - 2.0 : own * uFin.z; if (own > 0.5) diffuseColor.rgb = uPaint; diffuseColor.rgb = paintFx(fx, diffuseColor.rgb, vLp, abs(dot(normalize(vNormal), normalize(vViewPosition)))); float gr = grain3(vLp * 0.21) * 0.6 + grain3(vLp * 0.83) * 0.4;
  #ifdef WHEEL
  float film = uDust.a * 0.75 * smoothstep(0.3, 0.8, gr + (vRM.x - 0.6) * 0.3);
  #else
  float film = uDust.a * (0.12 + 0.6 * smoothstep(24.0, 6.0, vLp.y)) * smoothstep(0.25, 0.8, gr);
  #endif
  film *= 1.0 - 0.7 * vGl; float mud = smoothstep(0.45, 0.7, uWear.y + (gr - 0.5) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb, film); diffuseColor.rgb = mix(diffuseColor.rgb, uMud * (0.7 + 0.5 * gr), mud * 0.85); film = max(film, mud);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(own > 0.5 && uFin.x >= 0.0 ? uFin.x : vRM.x, 0.96, min(1.0, film * 1.2));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = (own > 0.5 ? uFin.y : vRM.y) * (1.0 - film);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (vGl * 0.9 + 0.22 * step(5.5, fx)) * (1.0 - film);').replace('gl_FragColor.rgb = mbView(gl_FragColor.rgb);', 'gl_FragColor = vec4(mbView(gl_FragColor.rgb), uSolid > 0.5 ? 0.0 : gl_FragColor.a);');
  };
  return m;
}
function setTintsNone(u) { Object.assign(u, { uZc: { value: Array.from({ length: MECHN }, () => new THREE.Vector4(0, 0, 0, 0)) }, uZf: { value: Array.from({ length: MECHN }, () => new THREE.Vector3()) } }); }
/* Range les couleurs choisies d'une tenue là où les cartes graphiques les lisent. */
function setTints(u, L, B) {
  if (!u.uZc) setTintsNone(u);
  const of = z => PAINTS[L[LK + z] - 1], c = new THREE.Color(); for (let i = 1; i < MECHN; i++) { const q = of(MECH0 + i - 1); if (!q) { u.uZc.value[i].w = 0; continue; } c.set(q.rgb); u.uZc.value[i].set(c.r, c.g, c.b, 1); u.uZf.value[i].set(q.fin[0] < 0 ? .3 : q.fin[0], q.fin[1], q.fin[2]); }
  for (let i = 0; i < 5; i++) { const q = of(i); if (!q) { u.uBz.value[i].w = 0; continue; } c.set(q.rgb); u.uBz.value[i].set(c.r, c.g, c.b, 1); u.uBf.value[i].fromArray(q.fin); }
  const D = DECO_INK[L[9]]; for (let i = 0; i < 3; i++) { const q = of(ZI.ink1 + i); u.uInk.value[i].set(q ? q.rgb : D[i] || 0); } u.uBb.value.fromArray(CUTS[B]); u.uBg.value.fromArray(GLASS[B]);
}
/* Où s'arrêtent les couleurs du toit, du bas, de l'avant et de l'arrière sur chaque coque ; et où sont ses vitres : au-dessus de y, entre x et x, plus sombres que la clarté donnée. */
const CUTS = [[36, 20, 22, -26], [40, 21, 24, -24], [38, 21, 24, -26], [33, 18, 22, -24], [34, 20, 26, -26], [36, 18, 24, -24], [38, 20, 24, -24], [33, 16, 20, -22], [40, 18, 24, -24], [36, 18, 24, -26], [39, 20, 24, -26], [36, 18, 24, -26]], GLASS = [[25, -15, 26, .11], [24, -30, 40, .45], [24, -42, 40, .45], [22, -12, 26, 2], [24, -34, 34, .45], [27, -26, 15, 2], [32, -20, 22.5, .45], [26, 10.5, 24, 2], [26, -30, 30, 2], [34, 0, 20, 2], [29, -40, 24, .45], [29, -20, 24, 2]];
/* Les éléments à repeindre qui se voient vraiment sur la tenue L, dans le rayon k. */
function tintsOf(k, L) {
  const on = new Set(), add = g => { for (const z of g.userData.z) on.add(z); }; if (k === 'paint') for (let i = 0; i < 5; i++) on.add(i); if (k === 'tyres' || k === 'rims') add(kitWheel(L[1], L[2], 1)); if (k === 'wing' && L[3] !== 4) add(wingGeo(1, L[3])); if (k === 'motor') add(partGeo('motor', L[4])); if (k === 'battery') add(partGeo('battery', L[5])); if (k === 'shocks') { on.add(ZI.coil); on.add(ZI.tube); } if (k === 'armor' && L[7]) add(guardGeo(L[7], L[0])); if (k === 'decor') DECO_INK[L[9]].forEach((_, i) => on.add(ZI.ink1 + i));
  return ZONES.map((z, i) => i).filter(i => ZONES[i][1] === k && on.has(i));
}
/* Met la tenue L sur la voiture v, avec la peinture p. Une coque pas encore chargée garde le buggy en attendant. */
function dress(v, L, p) {
  if (!v.model) return; L = cleanLook(L); const [b, ty, ri, wi, mo, ba, sh, ar, , de] = L, tint = (...k) => k.some(q => L[LK + ZI[q]]), n = COQUES[b], ready = !n || (COQ[n] && COQ[n].ok), key = L.join() + '/' + p + '/' + ready; if (v.look === key) return; v.look = key;
  if (!ready) loadCoque(n, () => { if (v.want === key) { v.look = ''; dress(v, L, p); } }); v.want = key; const q = PAINTS[p] || PAINTS[0], u = v.modelMat.userData.u, wu = v.wheelMat.userData.u, B = ready ? b : 0, Q = B ? COQ[n] : null;
  u.uPaint.value.set(q.rgb); u.uFin.value.set(...q.fin); wu.uPaint.value.copy(u.uPaint.value); setTints(u, L, B); const cz = PAINTS[L[LK + ZI.coil] - 1], sp = cz ? cz.rgb : SPRINGS[sh]; v.hex = q.hex; v.ring.material.color.set(q.hex); u.uSpring.value.setHex(sp || 0); u.uSpringK.value = sp ? 1 : 0;
  // coque : la matière du buggy, ou la même avec la photo d'une autre coque ; bosses, usure et couleur restent communes
  v.glow = B === SEC_BODY; u.uGlow.value = 1; const deco = de ? 1 : 0, duo = tint('front', 'roof', 'low', 'rear', 'glass'); u.tDeco.value = de ? decoTex(de) : null; const setDeco = m => { const d = Object.assign({}, m.defines); if (deco) d.DECO = 1; else delete d.DECO; if (duo) d.DUO = 1; else delete d.DUO; if (v.glow) d.GLOW = 1; else delete d.GLOW; if (!!m.defines.DECO !== !!deco || !!m.defines.DUO !== !!duo || !!m.defines.GLOW !== !!v.glow) { m.defines = d; m.needsUpdate = true; } };
  if (Q) { if (!v.coqMat) { v.coqMat = paintMat(v.ci); Object.assign(v.coqMat.userData.u, u); v.coqMat.color = v.modelMat.color; v.coqMat.normalMap = v.coqMat.roughnessMap = null; v.coqMat.roughness = .3; v.coqMat.side = THREE.DoubleSide; v.coqMat.defines = Object.assign({}, v.coqMat.defines, { COQUE: 1 }); } if (v.coqMat.map !== Q.map) { v.coqMat.map = Q.map; v.coqMat.needsUpdate = true; } setDeco(v.coqMat); v.coqMat.envMapIntensity = v.glow ? .5 : q.env; v.coqMat.roughness = v.glow ? .4 : .3; } else setDeco(v.modelMat);
  v.modelMat.envMapIntensity = Q ? .3 : q.env; v.mshell.geometry = Q ? Q.geo : CARART.shell; v.mshell.material = v.skin = Q ? v.coqMat : v.modelMat; if (v.caster) v.caster.geometry = Q ? coqueShadow(n) || CARART.shadow : CARART.shadow;
  // petites pièces
  if (!v.mechMat) { const U = { uPaint: u.uPaint, uFin: u.uFin, uDust: u.uDust, uWear: u.uWear, uMud: u.uMud, uSolid: u.uSolid, uZc: u.uZc, uZf: u.uZf }; v.mechMat = mechMat(U); v.kitMat = mechMat(Object.assign({}, U, { uWear: wu.uWear, uMud: wu.uMud }), true); v.deck = new THREE.Mesh(new THREE.BufferGeometry(), v.mechMat); v.guard = new THREE.Mesh(new THREE.BufferGeometry(), v.mechMat); v.sprung.add(v.deck, v.guard); }
  v.deck.geometry = deckGeo(mo, ba, sh); v.guard.visible = ar > 0; if (ar) v.guard.geometry = guardGeo(ar, B); const [wx, wy] = WINGS[B], G = v.mwing; G.clear(); G.position.set(wx, wy, 0); v.hasWing = wi !== 4 && (wi > 0 || !FINNED.includes(B));
  if (!B && !wi && !tint('foil', 'plate', 'post')) { const w = new THREE.Mesh(CARART.wing, v.modelMat); w.position.copy(WING_AT).negate(); G.add(w); } else if (v.hasWing) G.add(new THREE.Mesh(wingGeo(B || 1, wi), v.mechMat));
  v.wheels.forEach((w, i) => { const kit = ty || ri || tint('rub', 'band', 'rim', 'lip', 'nut'); w.tyre.geometry = kit ? kitWheel(ty, ri, i % 2 ? 1 : -1) : CARART.wheels[i].geo; w.tyre.material = kit ? v.kitMat : v.wheelMat; });
  if (!WAIT.on && !STAGE.open) warmAsk(v.root);
}
