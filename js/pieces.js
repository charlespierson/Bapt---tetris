'use strict';
/* L'atelier : toutes les pièces d'une voiture, leur prix, leur effet et leur forme en 3D. Une tenue (look) est la liste des dix numéros de pièces, dans l'ordre de LOOK_KEYS.
   Les effets ne comptent que quand on joue seul ; à deux et en ligne, on voit la tenue de chacun mais toutes les voitures roulent pareil.
   Effets : p puissance · h adhérence sur sol dur · l adhérence sur terre, sable et gravier · a dégâts reçus (moins = mieux) · b recharge du boost · s suspension (0 à 1) · w appui de l'aileron à grande vitesse. */
const KIT = [
  { k: 'body', n: ['Carrosserie', 'Body'], items: [['Buggy', 'Buggy', 0], ['Camion du désert', 'Desert truck', 300, { a: .84, l: 1.02 }], ['Rallye', 'Rally', 450, { h: 1.03, l: 1.05 }], ['Prototype', 'Prototype', 700, { p: 1.03, h: 1.04, a: 1.08 }], ['Requin', 'Shark', 1000, { b: 1.12, p: 1.01 }]] },
  { k: 'tyres', n: ['Pneus', 'Tyres'], items: [['Crampons d\'origine', 'Stock knobbies', 0], ['Mini-picots', 'Mini pins', 60, { h: 1.04, l: 1.04 }], ['Gros crampons', 'Big lugs', 140, { h: 1.03, l: 1.11 }], ['Slicks', 'Slicks', 220, { h: 1.16, l: .99 }], ['Pelles à sable', 'Sand paddles', 340, { h: 1, l: 1.18 }], ['Compétition', 'Competition', 650, { h: 1.17, l: 1.17 }]] },
  { k: 'rims', n: ['Jantes', 'Rims'], items: [['Cinq branches', 'Five spokes', 0], ['Blanches pleines', 'White dish', 40], ['Étoile noire', 'Black star', 80], ['Rayons dorés', 'Gold spokes', 140], ['Turbine chromée', 'Chrome turbine', 200], ['Couleur carrosserie', 'Body colour', 120]] },
  { k: 'wing', n: ['Aileron', 'Wing'], items: [['D\'origine', 'Stock', 0], ['Haut', 'High', 90, { w: .05 }], ['Double', 'Biplane', 190, { w: .085 }], ['Carbone géant', 'Giant carbon', 320, { w: .12 }]] },
  { k: 'motor', lift: 1, n: ['Moteur', 'Motor'], items: [['D\'origine', 'Stock', 0], ['Sport', 'Sport', 70, { p: 1.022 }], ['Course', 'Race', 160, { p: 1.044 }], ['Sans balais', 'Brushless', 320, { p: 1.066 }], ['Sans balais long', 'Long brushless', 580, { p: 1.088 }], ['Double turbine', 'Twin fan', 950, { p: 1.11 }]] },
  { k: 'battery', lift: 1, n: ['Batterie', 'Battery'], items: [['D\'origine', 'Stock', 0], ['3 000 mAh', '3,000 mAh', 70, { b: 1.1 }], ['4 200 mAh', '4,200 mAh', 160, { b: 1.2 }], ['LiPo 2S', 'LiPo 2S', 300, { b: 1.3 }], ['LiPo 3S', 'LiPo 3S', 520, { b: 1.4 }], ['LiPo 4S', 'LiPo 4S', 850, { b: 1.5 }]] },
  { k: 'shocks', lift: 1, n: ['Amortisseurs', 'Shocks'], items: [['D\'origine', 'Stock', 0], ['Souples', 'Soft', 80, { s: .3 }], ['À huile', 'Oil-filled', 180, { s: .55 }], ['Long débattement', 'Long travel', 340, { s: .8 }], ['Compétition', 'Competition', 600, { s: 1 }]] },
  { k: 'armor', n: ['Protections', 'Bumpers'], items: [['Aucune', 'None', 0], ['Pare-chocs avant', 'Front bumper', 60, { a: .915 }], ['Avant et arrière', 'Front and rear', 140, { a: .83 }], ['Barres latérales', 'Side bars', 260, { a: .745 }], ['Pare-buffle à phares', 'Bull bar with lights', 460, { a: .66 }], ['Tout titane', 'Full titanium', 800, { a: .575 }]] },
  { k: 'paint', n: ['Peinture', 'Paint'], items: [['Rouge', 'Red', 0], ['Bleu', 'Blue', 30], ['Jaune', 'Yellow', 30], ['Vert', 'Green', 30], ['Orange', 'Orange', 30], ['Violet', 'Purple', 30], ['Rose', 'Pink', 30], ['Turquoise', 'Turquoise', 30], ['Blanc nacré', 'Pearl white', 90], ['Noir mat', 'Matt black', 120], ['Caméléon', 'Chameleon', 350], ['Chrome', 'Chrome', 500], ['Or', 'Gold', 800]] },
  { k: 'decor', n: ['Déco', 'Decals'], items: [['Sans', 'None', 0], ['Bandes', 'Stripes', 50], ['Damier', 'Checkers', 70], ['Éclairs', 'Lightning', 90], ['Flammes', 'Flames', 110], ['Camouflage', 'Camouflage', 130]] },
];
const KITS = {}; for (const c of KIT) KITS[c.k] = c; const LOOK_KEYS = KIT.map(c => c.k), LOOK0 = LOOK_KEYS.map(() => 0);
const cleanLook = L => LOOK_KEYS.map((k, i) => Array.isArray(L) && okInt(L[i], 0, KITS[k].items.length - 1) ? L[i] : 0);
/* Ce que possède le joueur, et ce qui est monté. Les améliorations de l'ancien garage sont reprises : toutes les pièces jusqu'au cran atteint, et la meilleure est montée. */
let atelier = store('atelier');
{ const old = store('garage'), A = atelier && typeof atelier === 'object' ? atelier : null, conv = { motor: 'motor', tyres: 'tyres', battery: 'turbo', armor: 'armor' }, S = { on: {}, own: {} };
  for (const { k, items } of KIT) { const n = items.length - 1, l = !A && old && conv[k] && okInt(old[conv[k]], 0, 5) ? Math.min(n, old[conv[k]]) : 0, own = A && A.own && Array.isArray(A.own[k]) ? A.own[k].filter(i => okInt(i, 1, n)) : Array.from({ length: l }, (_, i) => i + 1); S.own[k] = [0, ...new Set(own)]; const on = A && A.on ? A.on[k] : l; S.on[k] = S.own[k].includes(on) ? on : 0; }
  atelier = S; if (!A && old) store('atelier', atelier); }
const owns = (k, i) => atelier.own[k].includes(i), myLook = () => LOOK_KEYS.map(k => atelier.on[k]);
function wearPart(k, i) { if (!KITS[k] || !owns(k, i)) return false; atelier.on[k] = i; store('atelier', atelier); lookChanged(); return true; }
function buyPart(k, i) { const it = KITS[k] && KITS[k].items[i]; if (!it || owns(k, i) || wallet < it[2]) return false; earn(-it[2]); atelier.own[k].push(i); atelier.on[k] = i; store('atelier', atelier); lookChanged(); return true; }
function lookChanged() { NET.cr++; NET.sendT = 0; }
/* Les effets réunis d'une tenue. */
function kitOf(L) { const r = { p: 1, h: 1, l: 1, a: 1, b: 1, s: 0, w: 0 }; L.forEach((i, q) => { const f = KIT[q].items[i][3]; if (f) for (const k in f) if (k === 's' || k === 'w') r[k] += f[k]; else r[k] *= f[k]; }); return r; }
function garageKit() { return kitOf(myLook()); }
/* Les mêmes, en barres de 0 à 1 pour le garage. */
const KIT_BARS = [['p', ['Puissance', 'Power']], ['h', ['Route', 'Tarmac']], ['l', ['Terre et sable', 'Dirt and sand']], ['a', ['Solidité', 'Toughness']], ['b', ['Boost', 'Boost']], ['s', ['Suspension', 'Suspension']]];
function kitBars(L) { const q = kitOf(L), f = (v, a, b) => .16 + .84 * clamp((v - a) / (b - a), 0, 1); return { p: f(q.p, 1, 1.155), h: f(q.h + q.w * .5, .99, 1.31), l: f(q.l + q.w * .5, .99, 1.31), a: f(1 / q.a, 1 / 1.08, 2.07), b: f(q.b, 1, 1.68), s: f(q.s, 0, 1) }; }

/* ---------- couleurs ---------- */
/* fin : [brillance (0 miroir, 1 mat), métal, changeant], env : force des reflets. Les huit premières sont celles des adversaires. */
const PAINTS = CAR_COLORS.map((c, i) => Object.assign({ rgb: PAINT[i], fin: [-1, 0, 0], env: .3 }, c)).concat([
  { fr: 'blanc', en: 'white', hex: 0xf1eee6, css: '#f1eee6', rgb: 0xe8e4da, fin: [.2, .12, 0], env: .5 }, { fr: 'noir', en: 'black', hex: 0x2b2d31, css: '#3a3d43', rgb: 0x1c1d20, fin: [.78, 0, 0], env: .3 },
  { fr: 'caméléon', en: 'chameleon', hex: 0x6b3fd6, css: '#5b4fe0', rgb: 0x5a2fc4, fin: [.24, .55, 1], env: .8 }, { fr: 'chrome', en: 'chrome', hex: 0xcfd5dc, css: '#cfd5dc', rgb: 0xe6e9ee, fin: [.07, 1, 0], env: 1.1 }, { fr: 'or', en: 'gold', hex: 0xe0a326, css: '#e0a326', rgb: 0xf2b13c, fin: [.16, 1, 0], env: 1 }]);
let SEATP = [0, 1, 2, 3, 4, 5, 6, 7];
const colOf = k => PAINTS[SEATP[k]];
/* Qui porte quoi. Seul ou à deux, la voiture 0 est la mienne ; l'ordinateur qui avait ma couleur prend l'ancienne. En ligne, chacun garde la couleur de sa place. */
const AI_LOOKS = [[0, 0, 0, 0], [1, 1, 2, 1], [2, 0, 1, 2], [3, 1, 3, 3], [4, 0, 2, 5], [0, 2, 1, 2], [1, 0, 4, 3], [2, 2, 5, 1]], AI_DECO = [0, 1, 0, 2, 4, 3, 5, 1];
const aiLook = k => { const [b, w, t, r] = AI_LOOKS[k]; return cleanLook([b, t, r, w, 0, 0, 0, 0, 0, AI_DECO[k]]); };
function paintSeats(on) { SEATP = [0, 1, 2, 3, 4, 5, 6, 7]; if (on) return; const p = atelier.on.paint; if (p < 8) SEATP[p] = 0; SEATP[0] = p; }
function lookOf(k) { if (NET.on) { const id = netSeatPeer(k); if (!id) return aiLook(k); const L = id === NET.me ? myLook() : (NET.cards.get(id) || {}).k; return cleanLook(L); } return k === 0 ? myLook() : k < humans && gstate !== 'menu' ? LOOK0 : aiLook(k); }
function dressAll() { for (const c of cars) if (c.vis) { c.color = colOf(c.id); dress(c.vis, lookOf(c.id), SEATP[c.id]); } }

/* ---------- petites formes, réunies en un seul maillage ----------
   Chaque sommet porte sa couleur, sa brillance, son métal, et s'il prend la peinture de la voiture. */
const mech = () => ({ P: [], N: [], C: [], R: [], I: [] });
const place = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
function fit(M, g, hex, rough, metal, m, own) {
  const p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3(), o = M.P.length / 3, r = (hex >> 16 & 255) / 255, gr = (hex >> 8 & 255) / 255, b = (hex & 255) / 255; if (m) nm.getNormalMatrix(m);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); M.P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i); if (m) v.applyMatrix3(nm).normalize(); M.N.push(v.x, v.y, v.z); M.C.push(r, gr, b); M.R.push(rough, metal, own ? 1 : 0); }
  if (g.index) for (let i = 0; i < g.index.count; i++) M.I.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) M.I.push(o + i); return M;
}
function mechGeo(M) { const g = new THREE.BufferGeometry(), a = (n, d, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); a('position', M.P, 3); a('normal', M.N, 3); a('color', M.C, 3); a('aRM', M.R, 3); g.setIndex(M.I); g.computeBoundingSphere(); return g; }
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
  const lip = (hex, ro, me, own) => fit(M, turned([[7.95, 5.2], [7.95, 6.1], [7.5, 6.35], [7, 6], [6.75, 4.6], [6.6, .8]], 40), hex, ro, me, null, own), back = (hex, ro, me) => fit(M, turned([[6.7, .8], [0, .8]], 28), hex, ro, me);
  const nut = hex => { fit(M, can(1.5, 1.5, 1.7, 6).rotateX(Math.PI / 2), hex, .28, 1, place(0, 0, 5)); fit(M, can(.6, .6, 1, 8).rotateX(Math.PI / 2), 0xb9bcc2, .3, 1, place(0, 0, 5.9)); }, ring = (n, f) => { for (let i = 0; i < n; i++) f(i * TAU / n); };
  if (r === 0) { lip(0xcfd2d6, .3, .75); back(0x141416, .8, 0); const g = cutout(s => { s.moveTo(-1.5, 1.2); s.lineTo(-1.15, 6.9); s.lineTo(1.15, 6.9); s.lineTo(1.5, 1.2); }, 1.3, .3); ring(5, a => fit(M, g, 0xcfd2d6, .3, .75, place(0, 0, 2.7, 0, 0, a))); fit(M, turned([[2.6, 2], [2.4, 4.3], [0, 4.5]], 20), 0xcfd2d6, .3, .75); nut(0x2f6fed); }
  else if (r === 1) { lip(0xf2f1ec, .42, 0); fit(M, turned([[6.6, 1.2], [6.1, 1.9], [4, 3.2], [2.3, 4], [0, 4.1]], 40), 0xf2f1ec, .42, 0); ring(6, a => fit(M, can(.75, .75, .5, 12).rotateX(Math.PI / 2), 0x18181a, .8, 0, place(4.7 * Math.cos(a), 4.7 * Math.sin(a), 2.85))); nut(0xd8362a); }
  else if (r === 2) { lip(0xb9bdc4, .22, 1); back(0x0e0e10, .8, 0); const g = cutout(s => { s.moveTo(-1.1, 1); s.lineTo(-1, 3.6); s.lineTo(-2.5, 6.7); s.lineTo(-1.4, 6.95); s.lineTo(0, 4.4); s.lineTo(1.4, 6.95); s.lineTo(2.5, 6.7); s.lineTo(1, 3.6); s.lineTo(1.1, 1); }, 1.2, .25); ring(6, a => fit(M, g, 0x17181b, .34, .3, place(0, 0, 3, 0, 0, a))); fit(M, turned([[2.4, 2.4], [2.1, 4.5], [0, 4.7]], 18), 0x17181b, .34, .3); nut(0xd8362a); }
  else if (r === 3) { lip(0xe0a83a, .24, 1); back(0x101012, .8, 0); const g = can(.42, .42, 5.6, 6); ring(16, a => fit(M, g, 0xe0a83a, .24, 1, new THREE.Matrix4().makeRotationZ(a).multiply(place(0, 4.2, 3.2 + (Math.round(a / TAU * 16) % 2 ? .7 : -.7))))); fit(M, turned([[2.3, 1.6], [2.1, 4.6], [0, 4.8]], 18), 0xe0a83a, .24, 1); nut(0x23252b); }
  else if (r === 4) { lip(0xe3e7ec, .08, 1); back(0x1a1b1f, .5, .6); const g = cutout(s => { s.moveTo(-.55, 1.3); s.quadraticCurveTo(.4, 4.4, 2.1, 6.7); s.lineTo(3.2, 6.1); s.quadraticCurveTo(1.6, 3.8, .75, 1.3); }, .7, .22, 5); ring(9, a => fit(M, g, 0xe3e7ec, .08, 1, place(0, 0, 3.1, .16, 0, a))); fit(M, turned([[2, 2], [1.9, 4.6], [1.2, 5.1], [0, 5.2]], 20), 0xe3e7ec, .08, 1); nut(0xe3e7ec); }
  else { lip(0xffffff, .3, 0, 1); back(0x131315, .8, 0); const g = cutout(s => { s.moveTo(-2, 1.4); s.quadraticCurveTo(-1, 4, -2.7, 6.6); s.quadraticCurveTo(0, 7.1, 2.7, 6.6); s.quadraticCurveTo(1, 4, 2, 1.4); }, 1.3, .3, 5); ring(5, a => fit(M, g, 0xffffff, .3, 0, place(0, 0, 2.7, 0, 0, a), 1)); fit(M, turned([[2.8, 2], [2.5, 4.3], [0, 4.5]], 20), 0xffffff, .3, 0, null, 1); nut(0x23252b); }
  fit(M, turned([[0, -4.6], [7.6, -4.9]], 24), 0x161618, .85, 0);
}
function tyreParts(M, t) {
  const w = t === 2 ? 1.14 : t === 3 ? 1.08 : 1, core = t === 3 ? 12.95 : t === 4 ? 11.6 : 12.1, prof = [[7.5, -5.2], [8.4, -6.2], [10.2, -6.6], [core - .55, -6], [core - .1, -4.9]], W = (z, r) => [r, z * w];
  const P = prof.map(([r, z]) => W(z, r)); if (t === 3) for (const z of [-2.6, 0, 2.6]) P.push(W(z - .5, core), W(z - .42, core - .7), W(z + .42, core - .7), W(z + .5, core)); else P.push(W(-2, core + .08), W(2, core + .08)); P.push(...prof.slice().reverse().map(([r, z]) => W(-z, r)));
  fit(M, turned(P, 44), RUB, t === 3 ? .62 : .84, 0); const ring = (n, f) => { for (let i = 0; i < n; i++) f(new THREE.Matrix4().makeRotationZ(i * TAU / n), i); }, band = (hex, r0, r1) => { fit(M, turned([W(6.68, r1), W(6.74, r0)], 44), hex, .7, 0); };
  const L = (g, m, x, y, z, ry, ro) => fit(M, g, RUB, ro || .86, 0, m.clone().multiply(place(x, y, z, 0, ry || 0, 0)));
  if (t === 0) { const a = lug(2.6, 1.5, 4.6, .82), b = lug(2.1, 1.5, 2.2, .8); ring(18, m => { L(a, m, 0, core + .6, 2.6, .5); L(a, m, 0, core + .6, -2.6, -.5); }); ring(18, (m, i) => { const q = m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 36)); L(b, q, 0, core + .3, 5.6, 0); L(b, q, 0, core + .3, -5.6, 0); }); }
  else if (t === 1) { const g = lug(1.35, 1.3, 1.35, .6); for (let k = 0; k < 6; k++) ring(30, m => L(g, m.clone().multiply(new THREE.Matrix4().makeRotationZ(k % 2 ? TAU / 60 : 0)), 0, core + .5 - (k === 0 || k === 5 ? .35 : 0), (k - 2.5) * 2.05)); band(0xf0efe8, 9.3, 9.9); }
  else if (t === 2) { const a = lug(3.5, 2.4, 8, .8), b = lug(2.6, 2, 2.6, .8); ring(12, m => { L(a, m, 0, core + .6, 3.5, .62); L(a, m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 24)), 0, core + .6, -3.5, -.62); L(b, m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 24)), 0, core, 6.6, .3); L(b, m, 0, core, -6.6, -.3); }); }
  else if (t === 3) { band(0xffcf1f, 9.2, 10); band(0xffcf1f, 8.5, 8.7); }
  else if (t === 4) { const g = lug(1.3, 3, 11.6, .7), e = lug(1.2, 2.6, 2.6, .7); ring(13, m => { L(g, m, 0, core + 1.1, 0, 0); L(e, m, -.7, core + .8, 5.9, .55); L(e, m, -.7, core + .8, -5.9, -.55); }); }
  else { const a = lug(1.5, 1.5, 3.4, .84), b = lug(1.7, 1.5, 1.7, .84), e = lug(1.5, 1.5, 1.8, .8); ring(26, m => { L(a, m, 0, core + .55, 2.9, .45); L(a, m, 0, core + .55, -2.9, -.45); const q = m.clone().multiply(new THREE.Matrix4().makeRotationZ(TAU / 52)); L(b, q, 0, core + .6, 0, 0); L(e, q, 0, core + .25, 5.6, 0); L(e, q, 0, core + .25, -5.6, 0); }); band(0xe2231a, 8.9, 10); }
}
/* side : 1 pour les roues de droite (jante vers +z), -1 pour celles de gauche. */
function kitWheel(t, r, side) { const k = t + '_' + r + '_' + side; if (WCACHE[k]) return WCACHE[k]; const M = mech(); tyreParts(M, t); rimParts(M, r); const g = mechGeo(M); if (side < 0) g.rotateY(Math.PI); return WCACHE[k] = g; }

/* ---------- châssis : platine, batterie, moteur, électronique ----------
   On le voit dans le garage quand on soulève la coque, et en course quand elle s'est envolée. */
const MOTORS = [[0x9ea3aa, .4, 6.2, 13], [0x2b63d8, .32, 6.2, 13], [0xc62828, .3, 6.4, 14], [0xe8761a, .28, 6.6, 14], [0x7a3fe0, .26, 6.6, 17], [0xe2ad3a, .22, 6.8, 18]], PACKS = [[0x4a4f57, 0xd9d6cc], [0x1f8f4d, 0xf4f1e6], [0x1f5fd0, 0xf4f1e6], [0xe07a12, 0x1b1c1f], [0x6d35cf, 0xf4f1e6], [0x17181b, 0xe2ad3a]];
const SPRINGS = [null, 0x2f7dff, 0xe5322d, 0x18c2b0, 0xff5fc0], DCACHE = {};
function packParts(M, ba) {
  const [pc, pl] = PACKS[ba], big = ba >= 3 ? 1 : 0, bh = 8.6 + big * 1.6; if (ba < 3) for (let i = 0; i < 6; i++) fit(M, can(4.1, 4.1, 9.2, 16), pc, .32, 0, place(-11.8 + i * 6.2, 13, -7.6, 0, 0, 0, 1, .92, 1)); if (ba < 3) fit(M, block(38, 7.4, 9.4, 2.6), pc, .3, 0, place(3, 12.7, -7.6)); else fit(M, block(38, bh, 11.4, 1.2), pc, .34, .1, place(3, 8.6 + bh / 2, -7.8));
  fit(M, block(17, .5, 7.4, .2), pl, .4, 0, place(2, ba < 3 ? 17.55 : 8.8 + bh, -7.7)); for (const x of [-9.5, 15]) fit(M, block(3.2, bh + 1.3, 12.6, 1), 0x24252a, .92, 0, place(x, 8.8 + bh / 2, -7.7));
  fit(M, pipe([[-15, 14, -9], [-19, 17, -7], [-15, 19, 1], [-3, 16, 6]], .75, 16), 0xc81e1e, .5, 0); fit(M, pipe([[-15, 12.5, -6.5], [-20, 14.5, -4], [-15, 17, 3], [-3, 14.8, 8]], .75, 16), 0x111214, .5, 0); fit(M, block(4.4, 3, 5, .8), 0xf0b418, .5, 0, place(-17, 17.2, -4));
}
/* Le moteur est en travers, avec sa couronne et ses fils. */
function motorParts(M, mo) {
  const blk = 0x17181b;
  const [mc, mr, r, l] = MOTORS[mo], mx = -19, my = 8.6 + r, mz = 4; fit(M, turned([[0, -l / 2], [r - .7, -l / 2], [r, -l / 2 + .7], [r, l / 2 - 2.6], [r - .5, l / 2 - 2.4], [r - .5, l / 2 - .6], [r - 1.4, l / 2], [0, l / 2]], 28), mc, mr, mo ? .75 : .9, place(mx, my, mz)); fit(M, turned([[r - .2, l / 2 - 2.5], [r + .1, l / 2 - 2.3], [r + .1, l / 2 - .5], [r - 1.6, l / 2 + .2], [0, l / 2 + .2]], 24), blk, .5, 0, place(mx, my, mz)); fit(M, can(1, 1, 4, 10).rotateX(Math.PI / 2), 0xd5d8dc, .25, 1, place(mx, my, mz - l / 2 - 1.8)); fit(M, turned([[0, -1], [5.4, -1], [5.4, 1], [0, 1]], 22), 0xe9e7e0, .5, 0, place(mx - 8, my - 1.6, mz - l / 2 - 2.6));
  if (mo >= 2) for (let i = 0; i < (mo >= 4 ? 7 : 5); i++) fit(M, turned([[r, -.35], [r + 1.5, -.35], [r + 1.5, .35], [r, .35]], 26), mo >= 5 ? 0x1b1c20 : mc, mr, .8, place(mx, my, mz - l / 2 + 2.4 + i * 1.55));
  if (mo >= 3) [[0xc81e1e, 0], [0xf0b418, 1], [0x1f5fd0, 2]].forEach(([h, i]) => fit(M, pipe([[mx + 3 - i * 2.4, my + 3, mz + l / 2], [mx + 6, my + 6 - i, mz + l / 2 + 1.5], [-6, 17.5 - i, 8 + i], [-2, 14.6, 5 + i * 1.8]], .6, 14), h, .5, 0));
  if (mo === 5) for (const x of [-3.4, 3.4]) { fit(M, block(6.4, 2, 6.4, .5), 0x17181b, .5, 0, place(mx + x, my + r + 1.6, mz)); for (let i = 0; i < 5; i++) fit(M, block(2.6, .4, .8, .15), 0xd8362a, .4, 0, new THREE.Matrix4().makeTranslation(mx + x, my + r + 2.9, mz).multiply(place(0, 0, 0, 0, i * TAU / 5, 0)).multiply(place(1.4, 0, 0, .5))); fit(M, can(.9, .9, .9, 10), 0xe2ad3a, .3, .8, place(mx + x, my + r + 3, mz)); }
}
/* Un amortisseur seul, couché, pour les vignettes du garage. */
function shockGeo(i) {
  if (DCACHE['s' + i]) return DCACHE['s' + i]; const M = mech(), al = i >= 3 ? 0x2a2c31 : i ? 0xb9bdc4 : 0x26272b, hex = SPRINGS[i] || 0xe9b91c, L = i >= 3 ? 44 : 36, P = []; for (let k = 0; k <= 110; k++) { const a = k / 110 * TAU * 7.5; P.push(new THREE.Vector3(-L * .42 + k / 110 * L * .8, Math.cos(a) * 5.4, Math.sin(a) * 5.4)); }
  fit(M, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 220, .95, 7), hex, .3, .55); fit(M, can(3.6, 3.6, L * .62, 22).rotateZ(Math.PI / 2), al, .25, .9, place(L * .16, 0, 0)); fit(M, can(1.2, 1.2, L * .6, 12).rotateZ(Math.PI / 2), 0xe4e7eb, .12, 1, place(-L * .28, 0, 0)); for (const [x, r] of [[-L * .46, 6.2], [L * .42, 6.4]]) fit(M, can(r, r, 2, 24).rotateZ(Math.PI / 2), al, .3, .8, place(x, 0, 0));
  for (const x of [-L * .56, L * .54]) { fit(M, new THREE.TorusGeometry(2.6, 1.3, 10, 20), 0x1b1c1f, .5, 0, place(x, 0, 0)); fit(M, can(1.4, 1.4, 4.4, 12).rotateX(Math.PI / 2), 0xd8dbe0, .25, 1, place(x, 0, 0)); }
  if (i >= 3) { fit(M, can(3.2, 3.2, L * .4, 20).rotateZ(Math.PI / 2), hex, .28, .85, place(L * .2, 9.6, 0)); fit(M, block(3, 7, 3, .8), 0x1b1c1f, .5, 0, place(L * .36, 5, 0)); } if (i >= 4) for (const x of [-.3, 0, .3]) fit(M, can(3.45, 3.45, 1, 20).rotateZ(Math.PI / 2), 0xf4f2ec, .3, .6, place(L * (.2 + x * .4), 9.6, 0));
  return DCACHE['s' + i] = mechGeo(M);
}
const partGeo = (k, i) => DCACHE[k + i] || (() => { const M = mech(); (k === 'motor' ? motorParts : packParts)(M, i); return DCACHE[k + i] = mechGeo(M); })();
function deckGeo(mo, ba, sh) {
  const key = mo + '_' + ba + '_' + sh; if (DCACHE[key]) return DCACHE[key]; const M = mech(), scr = (x, y, z) => fit(M, can(.8, .8, .5, 10), 0xb9bdc4, .3, 1, place(x, y, z));
  const plate = cutout(s => { s.moveTo(35, -9); s.lineTo(35, 9); s.lineTo(24, 9); s.quadraticCurveTo(19, 13.5, 13, 15); s.lineTo(-14, 15); s.quadraticCurveTo(-20, 13.5, -24, 9); s.lineTo(-35, 9); s.lineTo(-35, -9); s.lineTo(-24, -9); s.quadraticCurveTo(-20, -13.5, -14, -15); s.lineTo(13, -15); s.quadraticCurveTo(19, -13.5, 24, -9); }, 1.4, .25, 5).rotateX(-Math.PI / 2);
  fit(M, plate, 0x1b1c20, .38, .1, place(0, 7.2, 0)); for (const z of [-14.6, 14.6]) fit(M, block(30, 3.4, 1.4, .6), 0x222327, .6, 0, place(-.5, 9.6, z)); for (const x of [30, -30]) { fit(M, block(11, 9, 15, 1.8), 0x202125, .55, 0, place(x, 13, 0)); fit(M, block(3, 15, 26, 1.2), 0x1a1b1e, .5, 0, place(x + (x > 0 ? -6 : 6), 20, 0)); for (const z of [-5, 5]) scr(x, 17.7, z); }
  fit(M, can(.9, .9, 52, 10).rotateZ(Math.PI / 2), 0xaeb3ba, .3, 1, place(0, 11, 1)); for (const x of [-22, -8, 8, 22]) for (const z of [-7.5, 7.5]) scr(x, 9, z);
  for (const x of [26, -26]) for (const z of [-11, 11]) { fit(M, can(.7, .8, 14, 8), 0x101114, .5, 0, place(x, 15, z)); }
  packParts(M, ba);
  // variateur, servo, récepteur
  fit(M, block(13, 7.6, 11, 1.2), 0x1c1d21, .4, .2, place(4, 12.8, 7.4)); for (let i = 0; i < 5; i++) fit(M, block(11, 2.4, .8, .2), 0x9aa0a8, .35, .9, place(4, 17.4, 3.8 + i * 1.8)); fit(M, block(6.4, 7.6, 12, .8), 0x111215, .45, 0, place(21, 13, 3.4)); fit(M, can(2.2, 2.2, 1.6, 14), 0xc9a22c, .4, .5, place(21, 17.6, 6.8)); fit(M, block(9, 1.1, 2.4, .5), 0xe9e7e0, .5, 0, place(24, 18.6, 6.8, 0, .35, 0)); fit(M, pipe([[11, 14, 9], [14, 16, 9.5], [18, 14.5, 7]], .45, 10), 0xf07b1c, .5, 0);
  motorParts(M, mo);
  if (sh >= 3) for (const x of [30, -30]) for (const z of [-1, 1]) { fit(M, can(1.3, 1.3, 7, 12), SPRINGS[sh], .3, .8, place(x * .96, 24, z * 15.5, z * -.5)); }      // réservoirs d'huile séparés des longs amortisseurs
  return DCACHE[key] = mechGeo(M);
}

/* ---------- ailerons : accrochés au point WINGS de chaque coque ---------- */
const COQUES = ['', 'camion', 'rallye', 'proto', 'requin'], WINGS = [[-38, 37], [-41, 36], [-42, 36], [-42, 34], [-43, 33]], WGCACHE = {};
const foil = (c, w) => cutout(s => { s.moveTo(c / 2, .5); s.quadraticCurveTo(c * .2, -1.7, -c / 2, 2.3); s.lineTo(-c / 2, 2.9); s.quadraticCurveTo(c * .1, .4, c / 2, 1.5); s.quadraticCurveTo(c / 2 + .6, 1, c / 2, .5); }, w, 0, 7).translate(0, 0, -w / 2);
function wingGeo(b, w) {
  const k = (b ? 1 : 0) + '_' + w; if (WGCACHE[k]) return WGCACHE[k]; const M = mech(), post = (h, x, z, top) => fit(M, pipe([[0, -7, z], [-1, h * .4, z], [x, top || h, z]], .85, 8), 0x26272c, .35, .5), end = (x, y, z, l, h, own, hex) => fit(M, block(l, h, 1.3, .6), hex || 0xffffff, .32, 0, place(x, y, z, 0, 0, .06), own);
  if (w === 0) { fit(M, foil(9, 38), 0xffffff, .3, 0, place(-6, 5, 0), 1); for (const z of [-19, 19]) end(-6, 5.6, z, 11, 5, 0, 0x1a1b1e); for (const z of [-9, 9]) post(5, -5, z); }
  else if (w === 1) { fit(M, foil(13, 50), 0xffffff, .3, 0, place(-7, 14, 0, 0, 0, -.12), 1); for (const z of [-25, 25]) end(-7.5, 14.5, z, 17, 9, 0, 0x1a1b1e); for (const z of [-10, 10]) post(14, -6, z); }
  else if (w === 2) { fit(M, foil(12, 50), 0xffffff, .3, 0, place(-5, 9, 0, 0, 0, -.06), 1); fit(M, foil(10, 50), 0xffffff, .3, 0, place(-11, 17.5, 0, 0, 0, -.26), 1); for (const z of [-25, 25]) end(-8, 13.5, z, 19, 14, 0, 0xf4f2ec); for (const z of [-9, 9]) post(9, -5, z); }
  else { fit(M, foil(16, 60), 0x202226, .24, .35, place(-10, 18, 0, 0, 0, -.16)); fit(M, block(1.2, 2, 60, .4), 0xe2231a, .3, 0, place(-18.4, 21.8, 0)); for (const z of [-30, 30]) end(-11, 17.5, z, 22, 12, 0, 0x202226); for (const z of [-11, 11]) fit(M, pipe([[0, -7, z], [2, 8, z], [-1, 22, z], [-7, 24, z], [-10, 20, z]], 1, 18), 0x9aa0a8, .25, 1); }
  return WGCACHE[k] = mechGeo(M);
}
/* ---------- protections ---------- */
const GCACHE = {};
function guardGeo(a) {
  if (GCACHE[a]) return GCACHE[a]; const M = mech(), ti = a === 5, hex = ti ? 0xc2ab84 : 0x1b1c1f, ro = ti ? .26 : .55, me = ti ? 1 : 0, bar = (p, r, n) => fit(M, pipe(p, r, n || 22), hex, ro, me), pad = (w, h, d, x, y) => fit(M, block(w, h, d, 2), ti ? 0x2a3f74 : 0x26272b, ti ? .3 : .8, ti ? .9 : 0, place(x, y, 0));
  pad(5.5, 6, 48, 51.5, 11.5); for (const z of [-9, 9]) fit(M, block(16, 2.6, 4, .8), 0x1b1c1f, .55, 0, place(43, 10.5, z)); bar([[47, 12, -20], [54, 17, -17], [55, 19.5, 0], [54, 17, 17], [47, 12, 20]], 1.35);
  if (a >= 2) { pad(5, 5.5, 44, -51, 13); for (const z of [-8, 8]) fit(M, block(16, 2.6, 4, .8), 0x1b1c1f, .55, 0, place(-43, 12, z)); bar([[-46, 13, -19], [-53, 19, -15], [-54, 21, 0], [-53, 19, 15], [-46, 13, 19]], 1.35); }
  if (a >= 3) for (const z of [-1, 1]) { fit(M, pipe([[16, 8, 14 * z], [16, 8.5, 31 * z], [13, 9, 34 * z], [0, 9, 34.5 * z], [-13, 9, 34 * z], [-16, 8.5, 31 * z], [-16, 8, 14 * z]], 1.5, 34), ti ? hex : 0xb4b8be, ti ? ro : .3, 1); fit(M, pipe([[10, 9, 34 * z], [6, 15, 34.5 * z], [-6, 15, 34.5 * z], [-10, 9, 34 * z]], 1.1, 18), ti ? hex : 0xb4b8be, ti ? ro : .3, 1); }
  if (a >= 4) { for (const z of [-13, 13]) bar([[50, 10, z], [56, 18, z], [55, 27, z * .92], [50, 31, z * .8]], 1.45, 16); bar([[50, 31, -10.4], [51, 31.5, 0], [50, 31, 10.4]], 1.45, 10); for (const z of [-7, 7]) { fit(M, turned([[0, -2], [2.6, -2], [3.5, 0], [3.6, 1.6], [3.1, 1.7]], 20).rotateY(Math.PI / 2), 0x1b1c1f, .35, .3, place(54, 25, z)); fit(M, turned([[3.1, 0], [2, .7], [0, 1]], 20).rotateY(Math.PI / 2), 0xfff6da, .12, 0, place(55.5, 25, z)); } bar([[54.6, 25, -12.4], [54.4, 25, 12.4]], .9, 4); }
  return GCACHE[a] = mechGeo(M);
}

/* ---------- déco : un dessin posé sur la peinture, vu de dessus (moitié haute) et de côté (moitié basse) ---------- */
const DECOS = {};
function decoTex(d) {
  if (DECOS[d]) return DECOS[d]; const R = seeded(77 + d);
  return DECOS[d] = canvasTex(1024, 1024, (c, W) => {
    const top = f => { c.save(); c.beginPath(); c.rect(0, 0, W, 512); c.clip(); f(); c.restore(); }, side = f => { c.save(); c.translate(0, 512); c.beginPath(); c.rect(0, 0, W, 512); c.clip(); f(); c.restore(); }, poly = (p, col) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); };
    if (d === 1) { top(() => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 184, W, 54); c.fillRect(0, 274, W, 54); }); side(() => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 372, W, 34); }); }
    else if (d === 2) { const q = 42; top(() => { for (let i = 0; i < 6; i++) for (let k = 0; k < 13; k++) { c.fillStyle = (i + k) % 2 ? '#fbfaf5' : '#151619'; c.fillRect(700 + i * q, k * q - 16, q + 1, q + 1); c.fillRect(96 + i * q, k * q - 16, q + 1, q + 1); } }); side(() => { for (let i = 0; i < 26; i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? '#fbfaf5' : '#151619'; c.fillRect(i * q, 350 + k * 36, q + 1, 37); } }); }
    else if (d === 3) { const bolt = (x, y, s, f) => { const P = [[0, 0], [250, -34], [214, 26], [470, -8], [400, 60], [640, 40], [350, 118], [388, 62], [150, 104], [196, 38], [-70, 74]].map(([a, b]) => [x + a * s, y + b * s * f]); c.lineJoin = 'round'; c.strokeStyle = '#151619'; c.lineWidth = 26 * s; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.stroke(); poly(P, '#ffd21e'); }; top(() => { bolt(250, 96, .95, 1); bolt(250, 416, .95, -1); }); side(() => bolt(180, 300, 1, 1)); }
    else if (d === 4) { const fire = (y0, h, flip) => { for (const [col, k] of [['#ffd21e', 1], ['#ff8a12', .78], ['#e5331a', .5]]) { c.fillStyle = col; c.beginPath(); c.moveTo(1040, y0); const n = 7; let x = 1040 - 250 * k; c.lineTo(1040, y0 + flip * h); for (let i = 0; i < n; i++) { const t = i / (n - 1), yy = y0 + flip * h * (1 - t), len = (330 + 210 * Math.sin(i * 2.3 + 1)) * k; c.quadraticCurveTo(1010 - len * .5, yy + flip * 6, 1000 - len, yy - flip * h * .02); c.quadraticCurveTo(1000 - len * .45, yy - flip * h * .06, 940 - 60 * k, yy - flip * h * .11); } c.closePath(); c.fill(); } }; top(() => { fire(256, 250, 1); fire(256, 250, -1); }); side(() => { c.translate(0, 0); fire(210, 290, 1); }); }
    else if (d === 5) { const blobs = (w, h) => { for (const col of ['#1f231c', '#6f6a4c', '#c9bd95']) for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 34 + R() * 46; c.fillStyle = col; c.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * TAU, q = r * (.6 + .55 * R()), px = x + Math.cos(a) * q * 1.6, py = y + Math.sin(a) * q; if (k) c.quadraticCurveTo(x + Math.cos(a - .35) * q * 2, y + Math.sin(a - .35) * q * 1.2, px, py); else c.moveTo(px, py); } c.fill(); } }; top(() => blobs(W, 512)); side(() => blobs(W, 512)); }
  });
}

/* ---------- habiller une voiture ---------- */
const COQ = {};
function loadCoque(n, then) {
  const q = COQ[n] || (COQ[n] = { ok: false, L: [] }); if (q.ok) return then(); q.L.push(then); if (q.L.length > 1) return;
  const s = document.createElement('script'); s.onerror = () => { s.remove(); q.L = []; COQ[n] = null; }; s.src = 'js/gens/coque_' + n + '.js'; s.onload = () => {
    s.remove(); const bin = atob(SCAN_GLB['coque_' + n]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete SCAN_GLB['coque_' + n];
    new THREE.GLTFLoader().parse(buf.buffer, '', g => { g.scene.traverse(o => { if (o.isMesh) q[o.name] = o; }); if (!q.shell || !q.shell.material.map) return; q.map = q.shell.material.map; q.map.encoding = THREE.LinearEncoding; q.map.anisotropy = maxAniso; q.map.needsUpdate = true; q.geo = q.shell.geometry; q.geo.computeBoundingSphere(); q.ok = true; for (const f of q.L.splice(0)) f(); }, () => {});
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
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .55 }), u = m.userData.u = U; m.defines = Object.assign({}, m.defines, wheel ? { WHEEL: 1 } : { DECK: 1 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute vec3 aRM; varying vec3 vRM, vLp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRM = aRM; vLp = position;');
    sh.fragmentShader = 'uniform vec3 uPaint, uMud, uFin; uniform vec4 uDust; uniform vec2 uWear; uniform float uSolid; varying vec3 vRM, vLp;\n' + GRAIN_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vRM.z > 0.5) diffuseColor.rgb = uPaint; float gr = grain3(vLp * 0.21) * 0.6 + grain3(vLp * 0.83) * 0.4;
  #ifdef WHEEL
  float film = uDust.a * 0.75 * smoothstep(0.3, 0.8, gr + (vRM.x - 0.6) * 0.3);
  #else
  float film = uDust.a * (0.12 + 0.6 * smoothstep(24.0, 6.0, vLp.y)) * smoothstep(0.25, 0.8, gr);
  #endif
  float mud = smoothstep(0.45, 0.7, uWear.y + (gr - 0.5) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb, film); diffuseColor.rgb = mix(diffuseColor.rgb, uMud * (0.7 + 0.5 * gr), mud * 0.85); film = max(film, mud);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(vRM.z > 0.5 && uFin.x >= 0.0 ? uFin.x : vRM.x, 0.96, min(1.0, film * 1.2));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = (vRM.z > 0.5 ? uFin.y : vRM.y) * (1.0 - film);').replace('gl_FragColor.rgb = mbView(gl_FragColor.rgb);', 'gl_FragColor = vec4(mbView(gl_FragColor.rgb), uSolid > 0.5 ? 0.0 : gl_FragColor.a);');
  };
  return m;
}
/* Met la tenue L sur la voiture v, avec la peinture p. Une coque pas encore chargée garde le buggy en attendant. */
function dress(v, L, p) {
  if (!v.model) return; L = cleanLook(L); const [b, ty, ri, wi, mo, ba, sh, ar, , de] = L, n = COQUES[b], ready = !n || (COQ[n] && COQ[n].ok), key = L.join() + '/' + p + '/' + ready; if (v.look === key) return; v.look = key;
  if (!ready) loadCoque(n, () => { if (v.want === key) { v.look = ''; dress(v, L, p); } }); v.want = key; const q = PAINTS[p] || PAINTS[0], u = v.modelMat.userData.u, wu = v.wheelMat.userData.u, B = ready ? b : 0, Q = B ? COQ[n] : null;
  u.uPaint.value.set(q.rgb); u.uFin.value.set(...q.fin); wu.uPaint.value.copy(u.uPaint.value); v.hex = q.hex; v.ring.material.color.set(q.hex); u.uSpring.value.setHex(SPRINGS[sh] || 0); u.uSpringK.value = SPRINGS[sh] ? 1 : 0;
  // coque : la matière du buggy, ou la même avec la photo d'une autre coque ; bosses, usure et couleur restent communes
  const deco = de ? 1 : 0; u.tDeco.value = de ? decoTex(de) : null; const setDeco = m => { const d = Object.assign({}, m.defines); if (deco) d.DECO = 1; else delete d.DECO; if (!!m.defines.DECO !== !!deco) { m.defines = d; m.needsUpdate = true; } };
  if (Q) { if (!v.coqMat) { v.coqMat = paintMat(v.ci); Object.assign(v.coqMat.userData.u, u); v.coqMat.color = v.modelMat.color; v.coqMat.normalMap = v.coqMat.roughnessMap = null; v.coqMat.roughness = .3; v.coqMat.side = THREE.DoubleSide; v.coqMat.defines = Object.assign({}, v.coqMat.defines, { COQUE: 1 }); } if (v.coqMat.map !== Q.map) { v.coqMat.map = Q.map; v.coqMat.needsUpdate = true; } setDeco(v.coqMat); v.coqMat.envMapIntensity = q.env; } else setDeco(v.modelMat);
  v.modelMat.envMapIntensity = Q ? .3 : q.env; v.mshell.geometry = Q ? Q.geo : CARART.shell; v.mshell.material = v.skin = Q ? v.coqMat : v.modelMat; if (v.caster) v.caster.geometry = Q ? coqueShadow(n) || CARART.shadow : CARART.shadow;
  // petites pièces
  if (!v.mechMat) { const U = { uPaint: u.uPaint, uFin: u.uFin, uDust: u.uDust, uWear: u.uWear, uMud: u.uMud, uSolid: u.uSolid }; v.mechMat = mechMat(U); v.kitMat = mechMat(Object.assign({}, U, { uWear: wu.uWear, uMud: wu.uMud }), true); v.deck = new THREE.Mesh(new THREE.BufferGeometry(), v.mechMat); v.guard = new THREE.Mesh(new THREE.BufferGeometry(), v.mechMat); v.sprung.add(v.deck, v.guard); }
  v.deck.geometry = deckGeo(mo, ba, sh); v.guard.visible = ar > 0; if (ar) v.guard.geometry = guardGeo(ar); const [wx, wy] = WINGS[B], G = v.mwing; G.clear(); G.position.set(wx, wy, 0); v.hasWing = !(B === 4 && !wi);
  if (!B && !wi) { const w = new THREE.Mesh(CARART.wing, v.modelMat); w.position.copy(WING_AT).negate(); G.add(w); } else if (v.hasWing) G.add(new THREE.Mesh(wingGeo(B, wi), v.mechMat));
  v.wheels.forEach((w, i) => { const kit = ty || ri; w.tyre.geometry = kit ? kitWheel(ty, ri, i % 2 ? 1 : -1) : CARART.wheels[i].geo; w.tyre.material = kit ? v.kitMat : v.wheelMat; });
}
