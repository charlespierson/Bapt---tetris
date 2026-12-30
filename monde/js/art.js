'use strict';
/* Mon Petit Monde — tous les dessins, faits à la main sur le canevas (aucune image).
   Le parti pris : un monde de doudous cousus. Formes rondes, contour prune, points de couture clairs.
   Chaque personnage est dessiné pieds en (0, 0) et mesure une centaine d'unités de haut :
   l'appelant le place et le met à l'échelle. */

const TAU = Math.PI * 2, PI = Math.PI;
const INK = '#5a2d5c';
const FONT = '"Cherry Bomb One", "Baloo 2", "Trebuchet MS", system-ui, sans-serif';
const K = {
  cream: '#fff6ea', berry: '#ff7fa8', rose: '#ffb3cb', mint: '#9fe3c4', leaf: '#7fd49b', apricot: '#ffc27a',
  sun: '#ffe27a', gold: '#ffc93c', lilac: '#c7a9f5', sky: '#a8dcff', red: '#f0566e', wood: '#b9825a',
};

const mod = (a, n) => ((a % n) + n) % n;
const lerp = (a, b, k) => a + (b - a) * k;
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/* ---------- outils ---------- */
function paint(c, fill, lw) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw !== 0) { c.lineWidth = lw || 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
function oval(c, x, y, rx, ry, fill, lw, rot) { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot || 0, 0, TAU); paint(c, fill, lw); }
function rrPath(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function box(c, x, y, w, h, r, fill, lw) { rrPath(c, x, y, w, h, r); paint(c, fill, lw); }
function shape(c, pts, fill, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); paint(c, fill, lw); }
/* Trait épais à deux tons (tige, queue, bois) : le chemin courant, contour prune puis couleur. */
function rope(c, col, w) { c.lineCap = c.lineJoin = 'round'; c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
/* Points de couture : le chemin courant, en pointillés clairs. */
function seam(c, col, lw, dash) { c.save(); c.setLineDash(dash || [5, 6]); c.lineWidth = lw || 1.8; c.strokeStyle = col || 'rgba(255,255,255,.9)'; c.lineCap = 'round'; c.stroke(); c.restore(); }
function seamOval(c, x, y, rx, ry, col, lw) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); seam(c, col, lw); }
function heartPath(c, r) {
  c.beginPath(); c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.5, -r * .1, -r * .8, -r * 1.2, 0, -r * .45); c.bezierCurveTo(r * .8, -r * 1.2, r * 1.5, -r * .1, 0, r * .9); c.closePath();
}
function starPath(c, R, r, rot) {
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * PI / 5, q = i % 2 ? r : R; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath();
}
function sparklePath(c, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = i % 2 ? r * .28 : r; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }

/* ---------- visages ---------- */
const blinks = (t, ph) => mod(t + ph * 1.7, 3.6) < .13;
function eyes(c, x, y, gap, r, mode) {
  c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = r * .62;
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    if (mode === 'happy') { c.beginPath(); c.arc(ex, y + r * .5, r, PI * 1.15, PI * 1.85); c.stroke(); }
    else if (mode === 'sleep' || mode === 'blink') { c.beginPath(); c.arc(ex, y - r * .5, r, PI * .15, PI * .85); c.stroke(); }
    else { oval(c, ex, y, r, r * 1.2, INK, 0); oval(c, ex - r * .3, y - r * .45, r * .4, r * .4, '#fff', 0); oval(c, ex + r * .28, y + r * .42, r * .2, r * .2, '#fff', 0); }
  }
}
function cheeks(c, x, y, gap, r) { c.save(); c.globalAlpha *= .55; oval(c, x - gap, y, r, r * .7, '#ff8fb0', 0); oval(c, x + gap, y, r, r * .7, '#ff8fb0', 0); c.restore(); }
function smile(c, x, y, w, kind) {
  c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = Math.max(1.8, w * .32);
  if (kind === 'open') { c.beginPath(); c.arc(x, y - w * .2, w, 0, PI); c.closePath(); paint(c, '#e2506e', c.lineWidth); }
  else if (kind === 'sad') { c.beginPath(); c.arc(x, y + w * .7, w, PI * 1.25, PI * 1.75); c.stroke(); }
  else if (kind === 'o') oval(c, x, y, w * .45, w * .55, '#e2506e', c.lineWidth);
  else { c.beginPath(); c.arc(x, y - w * .55, w, PI * .2, PI * .8); c.stroke(); }
}

/* ---------- les petits animaux ---------- */
const ANIMALS = {
  lapin: { fur: '#fff4f0', belly: '#ffffff', inner: '#ffb3cb', nose: '#ff8fb0' },
  ecureuil: { fur: '#eb9a5e', belly: '#ffe6c7', inner: '#ffcfa3', nose: '#7a4a3a' },
  ourson: { fur: '#bb8760', belly: '#f2d3ae', inner: '#f2d3ae', nose: '#5a3a2e' },
  souris: { fur: '#cbc5d9', belly: '#f3eff8', inner: '#ffb3cb', nose: '#ff8fb0' },
  herisson: { fur: '#f3d9b8', belly: '#fff0dc', inner: '#f3d9b8', nose: '#5a3a2e', spikes: '#a0714f' },
  chaton: { fur: '#ffc27a', belly: '#fff0dc', inner: '#ffb3cb', nose: '#ff8fb0', stripe: '#f09a45' },
};
const ANIMAL_KEYS = Object.keys(ANIMALS);
const ANIMAL_TOP = { lapin: 128, ecureuil: 103, ourson: 98, souris: 100, herisson: 106, chaton: 101 };   // hauteur, oreilles comprises
const ANIMAL_NAME = { lapin: 'le lapin', ecureuil: 'l\'écureuil', ourson: 'l\'ourson', souris: 'la souris', herisson: 'le hérisson', chaton: 'le chaton' };

function drawAnimal(c, kind, t, o) {
  o = o || {}; const A = ANIMALS[kind], ph = o.ph || 0, mood = o.mood || '', happy = mood === 'happy';
  const br = Math.sin(t * 2 + ph) * 1.2;
  // la queue, derrière
  if (kind === 'lapin') oval(c, 23, -13, 9, 9, '#fff', 3);
  else if (kind === 'ecureuil') { c.save(); c.translate(24, -30); c.rotate(.22 + Math.sin(t * 2.4 + ph) * .06); oval(c, 8, -16, 17, 33, A.fur, 3); oval(c, 10, -20, 8, 20, A.belly, 0); c.restore(); }
  else if (kind === 'souris') { c.beginPath(); c.moveTo(20, -8); c.bezierCurveTo(46, -4, 48, -30, 37, -40); rope(c, '#f6a9c0', 3); }
  else if (kind === 'chaton') { c.beginPath(); c.moveTo(20, -10); c.bezierCurveTo(48, -8, 46, -40, 35, -50); rope(c, A.fur, 7); }
  else if (kind === 'herisson') {
    c.beginPath();
    for (let i = 0; i <= 26; i++) { const a = PI * .86 + i / 26 * PI * 1.28, q = i % 2 ? 1.17 : 1; const x = Math.cos(a) * 41 * q, y = -46 + Math.sin(a) * 50 * q; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath(); paint(c, A.spikes, 3);
  }
  // le corps assis, avec son ventre cousu
  oval(c, 0, -24, 25, 24, A.fur, 3);
  oval(c, 0, -20, 15, 16, A.belly, 0); seamOval(c, 0, -20, 12, 13, 'rgba(90,45,92,.28)', 1.5);
  oval(c, -13, -3, 9, 6, A.fur, 3); oval(c, 13, -3, 9, 6, A.fur, 3);
  for (const s of [-1, 1]) { c.save(); c.translate(s * 21, -38); c.rotate(-s * (happy ? 2.3 + Math.sin(t * 12 + ph) * .25 : .3)); oval(c, 0, 9, 6.5, 11, A.fur, 3); c.restore(); }
  // la tête
  c.save(); c.translate(0, -62 + br);
  if (mood === 'no') c.rotate(Math.sin(t * 16) * .17); else if (happy) c.rotate(Math.sin(t * 7 + ph) * .06);
  for (const s of [-1, 1]) {
    if (kind === 'lapin') { c.save(); c.translate(s * 12, -20); c.rotate(s * (.14 + (happy ? Math.sin(t * 10) * .08 : 0))); oval(c, 0, -22, 8.5, 24, A.fur, 3); oval(c, 0, -20, 4, 16, A.inner, 0); c.restore(); }
    else if (kind === 'ecureuil') { shape(c, [[s * 27, -10], [s * 23, -41], [s * 7, -23]], A.fur, 3); shape(c, [[s * 23, -16], [s * 21.5, -32], [s * 13, -22]], A.inner, 0); }
    else if (kind === 'ourson') { oval(c, s * 22, -20, 11, 11, A.fur, 3); oval(c, s * 22, -20, 5.5, 5.5, A.inner, 0); }
    else if (kind === 'souris') { oval(c, s * 26, -19, 16, 16, A.fur, 3); oval(c, s * 26, -19, 9.5, 9.5, A.inner, 0); }
    else if (kind === 'herisson') oval(c, s * 21, -19, 6.5, 6.5, A.fur, 3);
    else { shape(c, [[s * 28, -7], [s * 24, -39], [s * 6, -24]], A.fur, 3); shape(c, [[s * 24, -13], [s * 22.5, -31], [s * 12, -22]], A.inner, 0); }
  }
  oval(c, 0, 0, 30, 27, A.fur, 3);
  if (kind === 'chaton') { c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = A.stripe; for (const x of [-7, 0, 7]) { c.beginPath(); c.moveTo(x, -25 + Math.abs(x) * .25); c.lineTo(x, -17); c.stroke(); } }
  if (kind !== 'lapin' && kind !== 'souris') oval(c, 0, 9, 13, 9.5, A.belly, 0);
  eyes(c, 0, -3, 12, 4.6, happy || mood === 'eat' ? 'happy' : blinks(t, ph) ? 'blink' : '');
  if (kind === 'chaton' || kind === 'souris' || kind === 'lapin') {
    c.save(); c.globalAlpha *= .55; c.strokeStyle = INK; c.lineWidth = 1.4; c.lineCap = 'round';
    for (const s of [-1, 1]) for (const dy of [-1, 3]) { c.beginPath(); c.moveTo(s * 15, 7 + dy * .4); c.lineTo(s * 28, 5 + dy * 1.6); c.stroke(); }
    c.restore();
  }
  cheeks(c, 0, 7, 19, 5);
  if (mood === 'eat') oval(c, 0, 13, 5, 2.5 + Math.abs(Math.sin(t * 13)) * 3.5, '#e2506e', 2);
  else if (happy) smile(c, 0, 11, 6, 'open');
  else if (mood === 'no') smile(c, 0, 13, 4, 'o');
  else { c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 3.5, 8.5, 3.5, 0, PI); c.stroke(); } if (kind === 'lapin') box(c, -2.6, 12, 5.2, 5, 1.5, '#fff', 1.6); }
  oval(c, 0, 5, kind === 'herisson' ? 5.5 : 4, kind === 'herisson' ? 4.5 : 3, A.nose, 0);
  c.restore();
}

/* Ce que chacun aime manger. */
const FOODS = { lapin: 'carotte', ecureuil: 'gland', ourson: 'miel', souris: 'fromage', herisson: 'pomme', chaton: 'poisson' };
const FOOD_NAME = { carotte: 'une carotte', gland: 'un gland', miel: 'un pot de miel', fromage: 'un bout de fromage', pomme: 'une pomme', poisson: 'un petit poisson' };
function drawFood(c, kind) {
  if (kind === 'carotte') {
    c.save(); c.rotate(.5);
    for (const a of [-.5, 0, .5]) oval(c, a * 11, -17, 3.6, 8, K.leaf, 2.5, a);
    c.beginPath(); c.moveTo(-8, -10); c.quadraticCurveTo(0, -15, 8, -10); c.quadraticCurveTo(5, 10, 0, 21); c.quadraticCurveTo(-5, 10, -8, -10); paint(c, '#ff9a4a', 3);
    c.strokeStyle = '#e07a2c'; c.lineWidth = 1.8; for (const y of [-3, 4, 11]) { c.beginPath(); c.moveTo(-3, y); c.lineTo(2, y + 1); c.stroke(); }
    c.restore();
  } else if (kind === 'gland') {
    oval(c, 0, 4, 10.5, 13, '#e3ab6a', 3);
    c.beginPath(); c.ellipse(0, -4, 13, 9, 0, PI, TAU); c.closePath(); paint(c, '#9a6a4a', 3);
    c.beginPath(); c.moveTo(0, -13); c.lineTo(2, -19); rope(c, '#9a6a4a', 2); oval(c, -4, 6, 2.5, 5, 'rgba(255,255,255,.4)', 0, .3);
  } else if (kind === 'miel') {
    box(c, -13, -9, 26, 26, 9, '#ffb845', 3); box(c, -15, -15, 30, 9, 4, '#fff1c9', 3);
    c.beginPath(); c.moveTo(-9, -6); c.quadraticCurveTo(-8, 4, -4, 3); c.quadraticCurveTo(-2, -2, 2, -3); c.quadraticCurveTo(5, 6, 9, -6); c.closePath(); paint(c, '#ffe08a', 0);
    c.save(); c.translate(0, 8); heartPath(c, 4.5); paint(c, '#fff6ea', 0); c.restore();
  } else if (kind === 'fromage') {
    shape(c, [[-17, 11], [17, 11], [17, -3], [-13, -12]], '#ffd85e', 3);
    oval(c, -6, 2, 3.5, 3.5, '#f2b93a', 0); oval(c, 6, 5, 2.6, 2.6, '#f2b93a', 0); oval(c, 9, -2, 2, 2, '#f2b93a', 0);
  } else if (kind === 'pomme') {
    oval(c, 0, 3, 15, 14, K.red, 3); oval(c, -6, -2, 3.5, 5.5, 'rgba(255,255,255,.45)', 0, .4);
    c.beginPath(); c.moveTo(0, -10); c.lineTo(1, -17); rope(c, '#8a5a3c', 2); oval(c, 8, -15, 6.5, 3.4, K.leaf, 2.5, -.5);
  } else {
    shape(c, [[9, 0], [21, -10], [21, 10]], '#7fc4f5', 3); oval(c, -2, 0, 15, 10, '#7fc4f5', 3);
    oval(c, -4, 3, 9, 4.5, '#d6efff', 0); oval(c, -9, -2, 2.2, 2.6, INK, 0); c.beginPath(); c.arc(1, 0, 5, -1, 1); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
  }
}

/* ---------- le sapin ---------- */
function drawPine(c, snow) {
  box(c, -5, -12, 10, 12, 2, '#9a6a4a', 3);
  [[-26, -10, -48], [-21, -34, -68], [-15, -56, -86]].forEach(r => shape(c, [[r[0], r[1]], [0, r[2]], [-r[0], r[1]]], '#62b991', 3));
  if (snow) { shape(c, [[-9, -70], [0, -86], [9, -70], [3, -74], [-3, -70]], '#fff', 0); oval(c, -13, -37, 6, 3, '#fff', 0); oval(c, 12, -15, 7, 3, '#fff', 0); }
}

/* ---------- les fleurs et les petites bêtes ---------- */
const FLOWER_COLS = ['#ff8fb5', '#ffb86b', '#c79bf2', '#ff6f8a', '#7fc4f5', '#ffd85e', '#ff9fd0', '#f79a7a'];
function drawFlower(c, t, o) {
  c.save(); c.rotate(Math.sin(t * 1.8 + o.ph) * .05 + (o.shake || 0) * Math.sin(t * 34) * .12);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(7, -28, 0, -57); rope(c, '#62b991', 4);
  oval(c, -13, -20, 13, 6, K.leaf, 3, .5); oval(c, 14, -31, 13, 6, K.leaf, 3, -.5);
  c.translate(0, -62); const k = o.open || 0;
  if (k < .5) {
    const z = 1 + k * .5; c.scale(z, z);
    oval(c, -6, -7, 8, 15, o.col, 3, -.28); oval(c, 6, -7, 8, 15, o.col, 3, .28); oval(c, 0, -9, 8, 16, o.col, 3);
    oval(c, 0, 5, 11, 6, K.leaf, 3);
  } else {
    const q = (k - .5) * 2;
    for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6 + q * .5); oval(c, 0, -17 * q - 2, 10, 14, o.col, 3); c.restore(); }
    oval(c, 0, 0, 12, 12, K.sun, 3); eyes(c, 0, -1.5, 4.5, 1.9, 'happy'); smile(c, 0, 4.5, 2.6);
  }
  c.restore();
}
const CRITTER_NAME = { abeille: 'Oh, une abeille !', papillon: 'Oh, un papillon !', coccinelle: 'Oh, une coccinelle !' };
function drawCritter(c, kind, t) {
  const flap = Math.abs(Math.sin(t * 26));
  if (kind === 'abeille') {
    for (const s of [-1, 1]) oval(c, s * 4 - 1, -9, 5.5, 4 + 7 * flap, 'rgba(255,255,255,.9)', 2, s * .5);
    oval(c, 0, 0, 12, 9, K.sun, 3); c.save(); c.beginPath(); c.ellipse(0, 0, 12, 9, 0, 0, TAU); c.clip(); box(c, -3, -10, 4, 20, 0, INK, 0); box(c, 4.5, -10, 4, 20, 0, INK, 0); c.restore();
    oval(c, -7, -1, 1.6, 2, INK, 0); smile(c, -6.5, 3.5, 2);
  } else if (kind === 'papillon') {
    for (const s of [-1, 1]) { c.save(); c.scale(s * (.35 + .65 * flap), 1); oval(c, 9, -6, 9, 10, K.lilac, 2.6, .4); oval(c, 7, 7, 7, 7, K.berry, 2.6, -.3); oval(c, 9, -6, 3, 3.5, '#fff', 0); c.restore(); }
    oval(c, 0, 0, 3, 10, INK, 0);
    c.beginPath(); c.moveTo(-1, -9); c.lineTo(-5, -16); c.moveTo(1, -9); c.lineTo(5, -16); c.lineWidth = 1.6; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke();
  } else {
    for (const s of [-1, 1]) oval(c, s * 6, -8, 5, 3 + 6 * flap, 'rgba(255,255,255,.9)', 2, s * .6);
    oval(c, 0, 0, 12, 10, K.red, 3); oval(c, -9, -1, 5.5, 6.5, INK, 0);
    for (const p of [[-1, -4], [5, 2], [-1, 4], [6, -5]]) oval(c, p[0], p[1], 2, 2, INK, 0);
    oval(c, -10.5, -2, 1.3, 1.3, '#fff', 0);
  }
}

/* ---------- les cachettes : toutes assez larges pour cacher un animal, sauf ses oreilles ---------- */
const HIDE_H = { buisson: 72, tonneau: 82, souche: 58, rocher: 62, pot: 94, foin: 74 };
function drawHide(c, kind, t) {
  if (kind === 'buisson') {
    [[-34, -26, 26], [34, -26, 26], [-14, -46, 28], [16, -48, 26], [0, -24, 30]].forEach(p => oval(c, p[0], p[1], p[2], p[2], '#7fd49b', 3));
    [[-34, -26, 22], [34, -26, 22], [-14, -46, 24], [16, -48, 22], [0, -24, 27]].forEach(p => oval(c, p[0], p[1], p[2], p[2], '#7fd49b', 0));
    box(c, -58, -22, 116, 22, 11, '#7fd49b', 0); c.beginPath(); c.moveTo(-58, -12); c.quadraticCurveTo(-60, 0, -46, 0); c.lineTo(46, 0); c.quadraticCurveTo(60, 0, 58, -12); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    for (const p of [[-30, -34], [8, -52], [30, -24], [-8, -18], [-44, -14]]) oval(c, p[0], p[1], 4, 4, K.berry, 2);
    c.beginPath(); c.arc(-12, -44, 17, PI * 1.1, PI * 1.6); seam(c, 'rgba(255,255,255,.7)');
  } else if (kind === 'tonneau') {
    box(c, -38, -82, 76, 82, 14, '#c9925e', 3);
    c.strokeStyle = 'rgba(90,45,92,.3)'; c.lineWidth = 2; for (const x of [-19, 0, 19]) { c.beginPath(); c.moveTo(x, -78); c.lineTo(x, -4); c.stroke(); }
    box(c, -41, -66, 82, 10, 3, '#9aa3c9', 3); box(c, -41, -26, 82, 10, 3, '#9aa3c9', 3);
  } else if (kind === 'souche') {
    box(c, -46, -52, 92, 52, 10, '#b9825a', 3); oval(c, 0, -52, 46, 12, '#f2d3ae', 3); oval(c, 0, -52, 30, 7, null, 0);
    c.beginPath(); c.ellipse(0, -52, 30, 7, 0, 0, TAU); seam(c, 'rgba(90,45,92,.35)', 1.6); c.beginPath(); c.ellipse(0, -52, 14, 3.4, 0, 0, TAU); seam(c, 'rgba(90,45,92,.35)', 1.6);
    oval(c, -52, -4, 12, 7, '#b9825a', 3, -.3); oval(c, 52, -4, 12, 7, '#b9825a', 3, .3);
    oval(c, 34, -60, 8, 4, K.leaf, 2.5, -.6);
  } else if (kind === 'rocher') {
    c.beginPath(); c.moveTo(-52, 0); c.bezierCurveTo(-60, -34, -34, -64, -6, -62); c.bezierCurveTo(26, -66, 58, -40, 52, 0); c.closePath(); paint(c, '#cfc7e3', 3);
    c.beginPath(); c.moveTo(-36, -30); c.quadraticCurveTo(-24, -52, -4, -54); seam(c, 'rgba(255,255,255,.85)');
    oval(c, 24, -50, 16, 8, '#9fe3c4', 2.5, .25); oval(c, -40, -6, 12, 6, '#9fe3c4', 2.5);
  } else if (kind === 'pot') {
    [[-22, -66, 22], [22, -66, 22], [0, -76, 22], [0, -58, 26]].forEach(p => oval(c, p[0], p[1], p[2], p[2], '#7fd49b', 3));
    [[-22, -66, 18], [22, -66, 18], [0, -76, 18], [0, -58, 23]].forEach(p => oval(c, p[0], p[1], p[2], p[2], '#7fd49b', 0));
    [[-24, -72, '#ff8fb5'], [4, -84, '#ffd85e'], [26, -66, '#c79bf2'], [-4, -60, '#ff6f8a']].forEach(p => { for (let j = 0; j < 5; j++) oval(c, p[0] + Math.cos(j * TAU / 5) * 6, p[1] + Math.sin(j * TAU / 5) * 6, 4.6, 4.6, p[2], 2); oval(c, p[0], p[1], 3.4, 3.4, '#fff6ea', 0); });
    shape(c, [[-36, -44], [36, -44], [28, 0], [-28, 0]], '#e08a62', 3); box(c, -41, -52, 82, 13, 5, '#ee9d77', 3);
  } else {
    c.beginPath(); c.moveTo(-52, 0); c.bezierCurveTo(-56, -50, -30, -76, 0, -74); c.bezierCurveTo(30, -76, 56, -50, 52, 0); c.closePath(); paint(c, '#ffe08a', 3);
    c.strokeStyle = '#e0b34a'; c.lineWidth = 2.2; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const x = -40 + i * 10, y = -14 - hash(i) * 40; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (hash(i + 9) - .5) * 8, y - 14); c.stroke(); }
    c.beginPath(); c.moveTo(-49, -24); c.quadraticCurveTo(0, -14, 49, -24); rope(c, K.red, 3);
  }
}

/* ---------- le ciel de nuit ---------- */
function moonPath(c, R) {
  c.beginPath(); c.arc(0, 0, R, PI * .25, PI * 1.62); c.arc(R * .45, -R * .12, R * .78, PI * 1.48, PI * .38, true); c.closePath();
}
function drawMoon(c, R, t) {
  moonPath(c, R); paint(c, K.sun, Math.max(3, R * .05));
  c.save(); c.translate(-R * .5, R * .02); eyes(c, 0, 0, R * .14, R * .07, 'sleep'); smile(c, 0, R * .2, R * .08); c.restore();
}
/* Une étoile avec un visage : endormie (grise) ou réveillée (dorée). k : de 0 à 1 pendant le réveil. */
function drawStar(c, R, on, t, ph, k) {
  if (on) { const g = c.createRadialGradient(0, 0, R * .3, 0, 0, R * 1.9); g.addColorStop(0, 'rgba(255,236,150,.55)'); g.addColorStop(1, 'rgba(255,236,150,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.9, 0, TAU); c.fill(); }
  c.save(); c.rotate(on ? Math.sin(t * 2 + ph) * .1 : Math.sin(t * .8 + ph) * .04); const z = on ? .85 + .15 * (k === undefined ? 1 : k) : .85; c.scale(z, z);
  c.lineJoin = 'round'; starPath(c, R, R * .58, -PI / 2); paint(c, on ? K.sun : '#aaa4d8', Math.max(3, R * .1));
  eyes(c, 0, -R * .02, R * .23, R * .085, on ? (blinks(t, ph) ? 'blink' : '') : 'sleep');
  cheeks(c, 0, R * .16, R * .36, R * .09);
  if (on) smile(c, 0, R * .24, R * .12, 'open'); else oval(c, 0, R * .26, R * .05, R * .06, INK, 0);
  c.restore();
}
function drawCloud(c, w, col, lw) {
  const h = w * .32;
  [[-w * .3, 0, h * .7], [w * .3, 0, h * .75], [0, -h * .35, h], [-w * .1, h * .1, h * .7]].forEach(p => oval(c, p[0], p[1], p[2] * 1.1, p[2], col, lw === undefined ? 3 : lw));
  [[-w * .3, 0, h * .7], [w * .3, 0, h * .75], [0, -h * .35, h], [-w * .1, h * .1, h * .7]].forEach(p => oval(c, p[0], p[1], p[2] * 1.1 - 2, p[2] - 2, col, 0));
}

/* ---------- décors partagés ---------- */
function skyFill(c, W, H, stops) { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
/* Une colline : tout ce qui est sous une ligne ondulée, jusqu'en bas de l'écran. */
function hillBand(c, W, H, y, amp, col, seed, lw) {
  const n = 6; c.beginPath(); c.moveTo(-12, H + 12); c.lineTo(-12, y + Math.sin(seed) * amp);
  for (let i = 1; i <= n; i++) c.quadraticCurveTo(W * (i - .5) / n, y + Math.sin((i - .5) * 1.9 + seed) * amp * 1.7, W * i / n + (i === n ? 12 : 0), y + Math.sin(i * 1.9 + seed) * amp);
  c.lineTo(W + 12, H + 12); c.closePath(); paint(c, col, lw === undefined ? 3 : lw);
}
function hillSeam(c, W, y, amp, seed, col) {
  const n = 6; c.beginPath(); c.moveTo(-12, y + Math.sin(seed) * amp);
  for (let i = 1; i <= n; i++) c.quadraticCurveTo(W * (i - .5) / n, y + Math.sin((i - .5) * 1.9 + seed) * amp * 1.7, W * i / n + (i === n ? 12 : 0), y + Math.sin(i * 1.9 + seed) * amp);
  seam(c, col, 2, [7, 8]);
}
function twinkles(c, W, H, t, n, seed) {
  for (let i = 0; i < n; i++) { const a = .35 + .65 * Math.abs(Math.sin(t * (.6 + hash(i + seed) * 1.2) + i)); c.save(); c.globalAlpha *= a; c.translate(hash(i * 3 + seed) * W, hash(i * 7 + seed + 1) * H); sparklePath(c, 2.5 + hash(i + 5) * 4); c.fillStyle = '#fff6d6'; c.fill(); c.restore(); }
}

/* ---------- le titre : une lettre, une couleur de bonbon ---------- */
const TITLE_COLS = ['#ff7fa8', '#ffc27a', '#9fe3c4', '#c7a9f5', '#ffe27a', '#8fd0ff'];
function drawTitle(c, lines, cx, cy, size, t, still) {
  c.save(); c.font = size + 'px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round';
  let n = 0; const glyphs = [];
  lines.forEach((txt, li) => {
    let x = cx - c.measureText(txt).width / 2; const y = cy + (li - (lines.length - 1) / 2) * size * 1.04;
    for (const ch of txt) { const w = c.measureText(ch).width; if (ch !== ' ') glyphs.push({ ch, x: x + w / 2, y, i: n++ }); x += w; }
  });
  for (let pass = 0; pass < 2; pass++) for (const g of glyphs) {
    c.save(); c.translate(g.x, g.y + Math.sin(g.i * 1.3 + (still ? 0 : t * 1.6)) * size * .035); c.rotate(Math.sin(g.i * 2.1) * .07);
    if (!pass) { c.lineWidth = size * .2; c.strokeStyle = INK; c.strokeText(g.ch, 0, size * .07); c.strokeText(g.ch, 0, 0); }
    else { c.fillStyle = TITLE_COLS[g.i % 6]; c.fillText(g.ch, 0, 0); }
    c.restore();
  }
  c.restore();
}

/* ---------- boutons, jetons et main qui montre ---------- */
function drawBtn(c, x, y, r, fill, down) {
  oval(c, x, y + r * .16, r, r, INK, 0); oval(c, x, y + (down ? r * .1 : 0), r, r, fill || K.cream, 3); seamOval(c, x, y + (down ? r * .1 : 0), r * .8, r * .8, 'rgba(90,45,92,.3)', 1.6);
}
function drawIcon(c, kind, r, off) {
  if (kind === 'back') { shape(c, [[-r * .56, 0], [-r * .02, -r * .5], [-r * .02, -r * .2], [r * .52, -r * .2], [r * .52, r * .2], [-r * .02, r * .2], [-r * .02, r * .5]], K.berry, 2.6); }
  else if (kind === 'music') { c.beginPath(); c.moveTo(-r * .2, r * .3); c.lineTo(-r * .2, -r * .42); c.lineTo(r * .36, -r * .54); c.lineTo(r * .36, r * .18); c.lineWidth = r * .13; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(); oval(c, -r * .36, r * .32, r * .2, r * .15, K.berry, 2.4, -.3); oval(c, r * .2, r * .2, r * .2, r * .15, K.berry, 2.4, -.3); }
  else if (kind === 'voice') { box(c, -r * .52, -r * .46, r * 1.04, r * .72, r * .26, K.mint, 2.6); shape(c, [[-r * .2, r * .22], [-r * .28, r * .54], [r * .06, r * .24]], K.mint, 2.6); box(c, -r * .26, r * .12, r * .36, r * .12, 0, K.mint, 0); for (const dx of [-.24, 0, .24]) oval(c, r * dx, -r * .1, r * .07, r * .07, INK, 0); }
  else if (kind === 'redo') {   // la flèche qui tourne : tout recommencer
    const R = r * .4, a0 = PI * .2, a1 = PI * 1.68, px = Math.cos(a1) * R, py = Math.sin(a1) * R, tx = -Math.sin(a1), ty = Math.cos(a1), h = r * .4, w = r * .3;
    c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, R, a0, a1); c.lineWidth = r * .32; c.strokeStyle = INK; c.stroke(); c.lineWidth = r * .15; c.strokeStyle = K.apricot; c.stroke();
    shape(c, [[px + tx * h, py + ty * h], [px + Math.cos(a1) * w, py + Math.sin(a1) * w], [px - Math.cos(a1) * w, py - Math.sin(a1) * w]], K.apricot, 2.6);
  }
  else if (kind === 'yes' || kind === 'no') {   // oui : une coche ; non : une croix
    c.lineCap = c.lineJoin = 'round'; c.beginPath();
    if (kind === 'yes') { c.moveTo(-r * .4, r * .04); c.lineTo(-r * .12, r * .32); c.lineTo(r * .42, -r * .28); }
    else { c.moveTo(-r * .3, -r * .3); c.lineTo(r * .3, r * .3); c.moveTo(r * .3, -r * .3); c.lineTo(-r * .3, r * .3); }
    c.lineWidth = r * .36; c.strokeStyle = INK; c.stroke(); c.lineWidth = r * .2; c.strokeStyle = '#fff'; c.stroke();
  }
  if (off) { c.beginPath(); c.moveTo(-r * .58, r * .58); c.lineTo(r * .58, -r * .58); c.lineCap = 'round'; c.lineWidth = r * .3; c.strokeStyle = K.cream; c.stroke(); c.lineWidth = r * .14; c.strokeStyle = K.red; c.stroke(); }
}
function drawToken(c, kind, i) {
  if (kind === 'heart') { heartPath(c, 8.5); paint(c, K.berry, 2.4); }
  else if (kind === 'ball') { oval(c, 0, 0, 9, 9, '#ff8fb5', 2.4); starPath(c, 4.6, 2.2, -PI / 2); c.fillStyle = '#fff'; c.fill(); }
  else if (kind === 'tooth') { box(c, -7.5, -1, 6.5, 11, 3, '#fff', 2.4); box(c, 1, -1, 6.5, 11, 3, '#fff', 2.4); box(c, -9, -10, 18, 14, 6, '#fff', 2.4); box(c, -6, -2, 12, 5, 0, '#fff', 0); }
  else if (kind === 'wood') { box(c, -11, -6.5, 22, 13, 4, '#e7b27c', 2.4); c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); seam(c, '#fff', 2, [3, 3.5]); }
  else { starPath(c, 10, 5, -PI / 2); c.lineJoin = 'round'; paint(c, K.sun, 2.4); }
}
/* La main qui montre où toucher : le bout du doigt est en (0, 0). k : 0 = levée, 1 = posée. */
function drawHand(c, k) {
  c.save(); c.translate((1 - k) * 9, (1 - k) * 16); c.rotate(-.42);
  box(c, -14, 24, 30, 27, 10, '#fff', 3); oval(c, -16, 32, 6, 9.5, '#fff', 3, -.5); box(c, -6.5, 0, 13, 32, 6.5, '#fff', 3);
  box(c, -11, 27, 24, 12, 4, '#fff', 0); box(c, -12, 46, 26, 9, 4, K.berry, 3);
  c.restore();
}

/* ---------- la chambre à ranger ---------- */
/* Ce qui traîne par terre, et le meuble où chaque chose se range. */
const STUFF = { ballon: 'coffre', cube: 'coffre', canard: 'coffre', livre0: 'etagere', livre1: 'etagere', livre2: 'etagere', chaussette: 'panier', tshirt: 'panier', pantalon: 'panier' };
const STUFF_NAME = { ballon: 'le ballon', cube: 'le cube', canard: 'le petit canard', livre0: 'le livre rose', livre1: 'le livre bleu', livre2: 'le livre vert', chaussette: 'la chaussette', tshirt: 'le tee-shirt', pantalon: 'le pantalon' };
const BOOK_COLS = ['#ff8fb5', '#7fc4f5', '#8fd9a0'];
/* Un objet, dessiné autour de (0, 0), une cinquantaine d'unités de large. */
function drawStuff(c, kind) {
  if (kind === 'ballon') {
    oval(c, 0, 0, 22, 22, '#ff8fb5', 3);
    c.save(); c.beginPath(); c.arc(0, 0, 20.5, 0, TAU); c.clip(); oval(c, -25, 0, 15, 30, K.sun, 0); oval(c, 25, 0, 15, 30, '#8fd0ff', 0); c.restore();
    oval(c, 0, 0, 22, 22, null, 3);
    starPath(c, 7.5, 3.6, -PI / 2); c.lineJoin = 'round'; paint(c, '#fff', 2);
  } else if (kind === 'cube') {
    box(c, -20, -20, 40, 40, 7, '#8fd0ff', 3); rrPath(c, -14.5, -14.5, 29, 29, 4); seam(c, 'rgba(255,255,255,.9)', 1.8);
    heartPath(c, 8); paint(c, K.berry, 2.2);
  } else if (kind === 'canard') {
    shape(c, [[-18, 6], [-30, -6], [-14, -2]], K.sun, 3);
    shape(c, [[19, -14], [32, -9], [19, -4]], '#ff9f4a', 2.6);
    oval(c, -2, 8, 21, 14, K.sun, 3); oval(c, 10, -10, 12.5, 12, K.sun, 3); oval(c, 2, 1, 9, 6, K.sun, 0);
    c.beginPath(); c.arc(-5, 6, 9, PI * .1, PI * .9); c.lineWidth = 2; c.strokeStyle = 'rgba(90,45,92,.4)'; c.lineCap = 'round'; c.stroke();
    oval(c, 13, -13, 2.3, 2.8, INK, 0); c.save(); c.globalAlpha = .5; oval(c, 8, -5, 3.5, 2.4, '#ff8fb0', 0); c.restore();
  } else if (kind.slice(0, 5) === 'livre') {
    const i = +kind[5];
    c.save(); c.rotate(-.1);
    box(c, -14, -19, 33, 41, 4, '#fff', 3); box(c, -19, -23, 34, 42, 4, BOOK_COLS[i], 3);
    c.beginPath(); c.moveTo(-12, -22); c.lineTo(-12, 18); c.lineWidth = 2; c.strokeStyle = 'rgba(90,45,92,.35)'; c.stroke();
    c.translate(2, -2);
    if (i === 0) { heartPath(c, 7.5); paint(c, '#fff', 2); } else if (i === 1) { starPath(c, 8.5, 4, -PI / 2); c.lineJoin = 'round'; paint(c, '#fff', 2); } else { moonPath(c, 9); paint(c, '#fff', 2); }
    c.restore();
  } else if (kind === 'chaussette') {
    const sock = () => { c.beginPath(); c.moveTo(-9, -22); c.lineTo(9, -22); c.lineTo(9, 2); c.quadraticCurveTo(27, 6, 25, 16); c.quadraticCurveTo(22, 25, 8, 23); c.lineTo(-3, 21); c.quadraticCurveTo(-11, 18, -9, 6); c.closePath(); };
    sock(); paint(c, '#fff', 3);
    c.save(); sock(); c.clip(); c.fillStyle = '#8fd0ff'; c.fillRect(-12, -12, 24, 5); c.fillRect(-12, -2, 24, 5); oval(c, 22, 18, 9, 9, K.berry, 0); c.restore();
    sock(); paint(c, null, 3); box(c, -11, -27, 22, 9, 4, K.berry, 3);
  } else if (kind === 'tshirt') {
    c.beginPath(); c.moveTo(-8, -20); c.quadraticCurveTo(0, -12, 8, -20); c.lineTo(25, -12); c.lineTo(19, 1); c.lineTo(13, -2); c.lineTo(13, 22); c.lineTo(-13, 22); c.lineTo(-13, -2); c.lineTo(-19, 1); c.lineTo(-25, -12); c.closePath(); paint(c, K.mint, 3);
    c.beginPath(); c.moveTo(-9, 17); c.lineTo(9, 17); seam(c, 'rgba(255,255,255,.9)', 1.6);
    c.save(); c.translate(0, 5); starPath(c, 7, 3.4, -PI / 2); c.lineJoin = 'round'; paint(c, '#fff', 2); c.restore();
  } else {
    shape(c, [[-15, -20], [15, -20], [19, 22], [4, 22], [0, -2], [-4, 22], [-19, 22]], '#8fb4f0', 3);
    box(c, -16, -25, 32, 8, 3.5, '#7b9fe0', 3);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 9, -15); c.quadraticCurveTo(sx * 13, -9, sx * 15, -8); seam(c, 'rgba(255,255,255,.9)', 1.6, [3, 3]); c.beginPath(); c.moveTo(sx * 6, 17); c.lineTo(sx * 17, 17); seam(c, 'rgba(255,255,255,.9)', 1.6, [3, 3]); }
  }
}
/* Les trois meubles où l'on range, dessinés pieds en (0, 0). inside : ce qu'on y a déjà rangé. */
const FURN_NAME = { coffre: 'le coffre à jouets', etagere: 'l\'étagère des livres', panier: 'le panier à linge' };
const FURN_TOP = { coffre: 66, etagere: 76, panier: 66 };   // hauteur de l'endroit où les choses atterrissent
function drawFurniture(c, kind, t, inside) {
  if (kind === 'coffre') {
    shape(c, [[-50, -52], [50, -52], [44, -98], [-44, -98]], '#c9925e', 3);     // le couvercle, ouvert
    c.beginPath(); c.moveTo(-40, -60); c.lineTo(-36, -90); c.lineTo(36, -90); c.lineTo(40, -60); seam(c, 'rgba(255,255,255,.6)');
    inside.forEach((k, i) => { c.save(); c.translate(-30 + i * 30, -68); c.rotate((i - 1) * .2); c.scale(.82, .82); drawStuff(c, k); c.restore(); });
    box(c, -56, -56, 112, 56, 10, '#e7b27c', 3); rrPath(c, -49, -49, 98, 42, 6); seam(c, 'rgba(255,255,255,.85)');
    c.save(); c.translate(0, -28); starPath(c, 13, 6.5, -PI / 2); c.lineJoin = 'round'; paint(c, K.sun, 2.5); c.restore();
  } else if (kind === 'etagere') {
    box(c, -48, -106, 96, 106, 9, '#e7b27c', 3);
    box(c, -39, -97, 78, 40, 4, '#b9825a', 2.5); box(c, -39, -50, 78, 42, 4, '#b9825a', 2.5);
    [[-34, 10, 30, '#c7a9f5'], [-23, 10, 34, '#ffc27a'], [-12, 9, 26, '#fff6ea']].forEach(b => box(c, b[0], -8 - b[2], b[1], b[2], 2, b[3], 2.2));   // les livres déjà en place, en bas
    box(c, 8, -27, 24, 19, 4, K.mint, 2.2); c.save(); c.translate(20, -17); heartPath(c, 5); paint(c, '#fff', 1.6); c.restore();
    inside.forEach((k, i) => { const x = -33 + i * 18; box(c, x, -91, 15, 34, 2.5, BOOK_COLS[+k[5]], 2.5); box(c, x + 3.5, -84, 8, 5, 1.5, '#fff', 0); });  // ceux qu'on range, en haut
    c.beginPath(); c.moveTo(-38, -101.5); c.lineTo(38, -101.5); seam(c, 'rgba(255,255,255,.8)');
  } else {
    inside.forEach((k, i) => { c.save(); c.translate(-22 + i * 22, -66); c.rotate((i - 1) * .3); c.scale(.8, .8); drawStuff(c, k); c.restore(); });
    const body = [[-42, -56], [42, -56], [33, 0], [-33, 0]];
    shape(c, body, '#f3cf8f', 3);
    c.save(); c.beginPath(); body.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.clip();   // le tressage
    c.strokeStyle = 'rgba(176,122,60,.5)'; c.lineWidth = 2;
    for (let x = -90; x < 70; x += 14) { c.beginPath(); c.moveTo(x, -56); c.lineTo(x + 40, 0); c.stroke(); c.beginPath(); c.moveTo(x + 40, -56); c.lineTo(x, 0); c.stroke(); }
    c.restore(); shape(c, body, null, 3);
    box(c, -46, -64, 92, 13, 6.5, '#e3b267', 3); c.beginPath(); c.moveTo(-36, -57.5); c.lineTo(36, -57.5); seam(c, 'rgba(255,255,255,.8)');
  }
}
/* Le lit, vu de côté, pieds en (0, 0) : la tête de lit est à gauche. */
function drawBed(c) {
  box(c, -96, -96, 20, 96, 9, '#e7b27c', 3); box(c, 76, -60, 18, 60, 8, '#e7b27c', 3);
  box(c, -82, -30, 164, 16, 6, '#d49a63', 3); box(c, -80, -50, 160, 24, 9, '#fff', 3);
  oval(c, -52, -56, 24, 12, '#fff', 3, -.08); seamOval(c, -52, -56, 18, 7.5, 'rgba(90,45,92,.25)', 1.5);
  rrPath(c, -24, -58, 104, 40, 11); paint(c, K.rose, 3);
  c.save(); rrPath(c, -24, -58, 104, 40, 11); c.clip(); c.fillStyle = '#ffd0e0';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) c.fillRect(-24 + i * 21, -58 + j * 20, 21, 20);
  c.restore(); rrPath(c, -24, -58, 104, 40, 11); paint(c, null, 3); rrPath(c, -19, -53, 94, 30, 8); seam(c, '#fff', 1.8);
}

/* ---------- le circuit en bois ---------- */
const CAR_COLS = ['#f0566e', '#5fb0f5', '#ffc93c'];
const BOLT = [[4, -12], [-7, 2], [-1, 2], [-4, 12], [7, -2], [1, -2]];
/* Une petite voiture électrique vue de dessus, l'avant vers la droite, 46 unités de long. */
function drawCar(c, col) {
  for (const p of [[-12, -13.5], [12, -13.5], [-12, 13.5], [12, 13.5]]) box(c, p[0] - 6.5, p[1] - 4, 13, 8, 3.5, INK, 0);
  box(c, -23, -13, 46, 26, 11, col, 3);
  box(c, -10, -9.5, 23, 19, 6.5, '#d9f1ff', 2.4); box(c, -6.5, -8, 12, 16, 4.5, K.cream, 2.2);
  c.save(); c.translate(-.5, 0); c.scale(.46, .46); shape(c, BOLT, K.gold, 2.6); c.restore();           // l'éclair sur le toit : elle est électrique
  oval(c, 20.6, -7.5, 2.4, 3.4, '#fffbd0', 1.6); oval(c, 20.6, 7.5, 2.4, 3.4, '#fffbd0', 1.6);
  oval(c, -21.6, -7.5, 1.6, 2.8, '#ffb3cb', 1.4); oval(c, -21.6, 7.5, 1.6, 2.8, '#ffb3cb', 1.4);
  c.beginPath(); c.moveTo(16, -6); c.lineTo(16, 6); seam(c, 'rgba(255,255,255,.8)', 1.5, [3, 3]);
}

/* ---------- la cabane en rondins, dehors ---------- */
function mixCol(a, b, k) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), f = s => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, k)); return 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; }
const CABIN_PART = ['Le plancher !', 'Les murs !', 'Le toit !', 'La porte !', 'Les fenêtres !', 'La cheminée !'];
/* Pieds en (0, 0), 240 de large, 190 de haut (sans la fumée). n : nombre de morceaux déjà posés (0 à 6) :
   le plancher, les murs en rondins, le toit de bardeaux, la porte, les fenêtres et leurs volets, la cheminée. lit : les fenêtres sont éclairées. */
function drawCabin(c, t, n, lit) {
  const glass = lit ? '#ffe9a8' : '#bfe6ff', calm = typeof CALM !== 'undefined' && CALM;
  if (n < 3) {   // ce qu'il reste à construire, en pointillés
    c.beginPath(); c.moveTo(-90, -2); c.lineTo(-90, -100); c.lineTo(-116, -100); c.lineTo(0, -188); c.lineTo(116, -100); c.lineTo(90, -100); c.lineTo(90, -2); c.closePath();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.fill(); seam(c, 'rgba(90,45,92,.55)', 3, [9, 9]);
  }
  if (n >= 6) {   // la cheminée en pierres, et sa fumée
    for (let i = 0; i < 3; i++) {
      const k = calm ? i / 3 + .12 : mod(t * .22 + i / 3, 1);
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 1.6) * .95; oval(c, 60 + Math.sin(k * 5 + i * 2) * 5 + k * 22, -195 - k * 26, 5 + k * 6, 4.5 + k * 4.5, '#fff', 2.2); c.restore();
    }
    box(c, 46, -180, 28, 66, 5, '#e6d3cf', 3);
    for (const q of [[50, -166, 11], [63, -166, 8], [49, -152, 7], [58, -152, 13], [51, -138, 12]]) box(c, q[0], q[1], q[2], 9, 3.5, '#cfb5b3', 0);
    box(c, 42, -188, 36, 12, 5, '#b99aa6', 3);
  }
  if (n >= 1) {   // le plancher
    box(c, -102, -15, 204, 15, 6, '#c9925e', 3); c.beginPath(); c.moveTo(-90, -8.5); c.lineTo(90, -8.5); seam(c, 'rgba(255,255,255,.6)', 1.6, [14, 8]);
  }
  if (n >= 2) {   // les murs : des rondins empilés, dont on voit les bouts ronds aux coins
    for (let i = 0; i < 5; i++) {
      const y = -32 - i * 17.5, col = i % 2 ? '#e7b27c' : '#dba46c';
      if (i % 2) box(c, -96, y, 192, 18, 9, col, 3);
      else { box(c, -86, y, 172, 18, 9, col, 3); for (const s of [-1, 1]) { oval(c, s * 89, y + 9, 10, 9.5, '#c9925e', 3); oval(c, s * 89, y + 9, 5.6, 5.2, '#f2d3ae', 0); } }
      const x = -70 + hash(i + 2) * 90; c.beginPath(); c.moveTo(x, y + 9); c.lineTo(x + 24 + hash(i) * 22, y + 9); seam(c, 'rgba(255,255,255,.55)', 1.6);
    }
  }
  if (n >= 3) {   // le toit : des bardeaux en écailles, une frise sous la gouttière, un œil-de-bœuf
    const roof = () => { c.beginPath(); c.moveTo(-116, -98); c.lineTo(0, -188); c.lineTo(116, -98); c.closePath(); };
    c.save(); roof(); c.fillStyle = '#ee6f88'; c.fill(); c.clip(); c.lineWidth = 1.8; c.strokeStyle = 'rgba(90,45,92,.5)';
    for (let r = 0; r < 6; r++) for (let x = -121 + (r % 2) * 11; x <= 121; x += 22) { c.beginPath(); c.arc(x, -102 - r * 15, 12.5, 0, TAU); c.fillStyle = r % 2 ? '#f58da2' : '#ee6f88'; c.fill(); c.stroke(); }
    c.restore();
    roof(); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.moveTo(-90, -106); c.lineTo(0, -175); c.lineTo(90, -106); seam(c, 'rgba(255,255,255,.9)', 2);
    for (let x = -105; x <= 105; x += 15) oval(c, x, -92, 7.5, 7, K.cream, 2.4);
    box(c, -121, -105, 242, 13, 6.5, '#ffd0dc', 3);
    oval(c, 0, -137, 13.5, 13.5, '#fff', 3); oval(c, 0, -137, 9.5, 9.5, glass, 2); c.beginPath(); c.moveTo(0, -146.5); c.lineTo(0, -127.5); c.moveTo(-9.5, -137); c.lineTo(9.5, -137); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  }
  if (n >= 4) {   // la porte arrondie, sa marche et son petit cœur
    const arch = (w, top) => { c.beginPath(); c.moveTo(-w, -13); c.lineTo(-w, top); c.arc(0, top, w, PI, 0); c.lineTo(w, -13); c.closePath(); };
    box(c, -33, -13, 66, 10, 4.5, '#dba46c', 3);
    arch(27, -62); paint(c, '#b9825a', 3); arch(21, -62); paint(c, '#7fcdb5', 2.6);
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(90,45,92,.3)'; for (const x of [-7, 7]) { c.beginPath(); c.moveTo(x, -15); c.lineTo(x, -80); c.stroke(); }
    arch(16.5, -62); seam(c, 'rgba(255,255,255,.8)', 1.6);
    c.save(); c.translate(0, -62); heartPath(c, 8); paint(c, lit ? '#ffe9a8' : '#fff', 2.2); c.restore();
    oval(c, 13, -38, 3.4, 3.4, K.gold, 2);
  }
  if (n >= 5) for (const x of [-75, 45]) {   // les fenêtres, leurs volets et leurs jardinières
    for (const sx of [x - 9, x + 30]) { box(c, sx, -87, 9, 37, 3.5, '#7fcdb5', 2.6); c.beginPath(); c.moveTo(sx + 4.5, -82); c.lineTo(sx + 4.5, -55); seam(c, 'rgba(255,255,255,.75)', 1.4, [3, 4]); }
    box(c, x, -87, 30, 36, 6, '#fff', 3); box(c, x + 4, -83, 22, 27, 3, glass, 2);
    c.beginPath(); c.moveTo(x + 15, -83); c.lineTo(x + 15, -56); c.moveTo(x + 4, -70); c.lineTo(x + 26, -70); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    for (let j = 0; j < 2; j++) oval(c, x + 9.5 + j * 11, -55, 4.5, 2.6, K.leaf, 0);
    box(c, x - 4, -52, 38, 9, 3.5, '#f0788f', 2.6);
    for (let j = 0; j < 3; j++) oval(c, x + 4 + j * 11, -56, 3.8, 3.8, [K.sun, '#fff', K.lilac][j], 1.8);
  }
}
/* Le tas de rondins (vus par le bout) : il en reste n. */
function drawPile(c, n) {
  const P = [[-32, -14], [0, -14], [32, -14], [-16, -40], [16, -40], [0, -66]];
  for (let i = 0; i < Math.min(6, n); i++) { const p = P[i]; oval(c, p[0], p[1], 16, 14, i % 2 ? '#dba46c' : '#c9925e', 3); oval(c, p[0], p[1], 9.5, 8, '#f2d3ae', 0); seamOval(c, p[0], p[1], 5, 4, 'rgba(90,45,92,.35)', 1.4); }
  if (!n) { c.beginPath(); c.ellipse(0, -4, 44, 8, 0, 0, TAU); seam(c, 'rgba(90,45,92,.4)', 2.4, [7, 7]); }
}
function drawLog(c) { box(c, -30, -8, 60, 16, 8, '#c9925e', 3); oval(c, 27, 0, 4, 6, '#f2d3ae', 2); c.beginPath(); c.moveTo(-20, -2); c.lineTo(8, -2); seam(c, 'rgba(255,255,255,.55)', 1.6); }
function drawHammer(c) {   // le bout du manche est en (0, 0), la tête en haut
  box(c, -4, -46, 8, 48, 4, '#c9925e', 3); box(c, -17, -62, 34, 18, 6, '#9aa3c9', 3); c.beginPath(); c.moveTo(-10, -57); c.lineTo(8, -57); seam(c, 'rgba(255,255,255,.8)', 1.6);
}

/* ---------- le feu de camp et les guimauves ---------- */
/* Pieds en (0, 0). logs : 0 à 3 bûches ; lit : 0 (éteint) à 1 (bien allumé). */
function drawFire(c, t, logs, lit, calm) {
  const stone = s => oval(c, s[0], s[1], s[2], s[2] * .72, '#cfc7e3', 3);
  [[-34, -14, 12], [-12, -20, 12], [12, -20, 12], [34, -14, 12]].forEach(stone);
  if (logs >= 1) { c.save(); c.translate(-4, -14); c.rotate(-.42); box(c, -32, -7.5, 64, 15, 7.5, '#b9825a', 3); oval(c, 29, 0, 3.6, 5.5, '#f2d3ae', 2); c.restore(); }
  if (logs >= 2) { c.save(); c.translate(4, -14); c.rotate(.42); box(c, -32, -7.5, 64, 15, 7.5, '#c9925e', 3); oval(c, -29, 0, 3.6, 5.5, '#f2d3ae', 2); c.restore(); }
  if (lit > 0) [[30, 80, '#ff8f4a', 3], [21, 57, K.gold, 0], [12, 34, '#fff6b0', 0]].forEach((f, i) => {
    const h = f[1] * lit * (1 + (calm ? 0 : Math.sin(t * 9 + i * 2) * .09)), w = f[0] * (.5 + lit * .5), sx = calm ? 0 : Math.sin(t * 5 + i * 1.7) * 6, b = -10;
    c.beginPath(); c.moveTo(0, b); c.bezierCurveTo(-w * 1.3, b, -w * 1.15, b - h * .5, sx, b - h); c.bezierCurveTo(w * 1.15, b - h * .5, w * 1.3, b, 0, b); c.closePath(); paint(c, f[2], f[3]);
  });
  if (logs >= 3) box(c, -30, -17, 60, 14, 7, '#dba46c', 3);
  [[-44, -2, 13], [-22, 4, 13], [0, 6, 13], [22, 4, 13], [44, -2, 13]].forEach(stone);
}
/* La brochette : la main tient le bâton en (0, 0), la guimauve est au bout, à gauche. toast : 0 (blanche) à 1 (dorée). */
function drawSkewer(c, toast) {
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-84, 0); rope(c, '#c9925e', 3.5);
  box(c, -100, -12, 28, 24, 8, mixCol('#ffffff', '#f2bd72', toast), 3);
  if (toast > .6) { c.save(); c.globalAlpha *= (toast - .6) / .4; oval(c, -91, -4, 5, 3.5, '#d9954e', 0); oval(c, -82, 5, 4, 3, '#d9954e', 0); c.restore(); }
  c.beginPath(); c.moveTo(-95, -6); c.lineTo(-95, 3); seam(c, 'rgba(255,255,255,.9)', 1.6, [2.5, 3]);
}
function drawBag(c) {   // le sachet de guimauves, pieds en (0, 0)
  [[-13, -56], [4, -61], [16, -54]].forEach((p, i) => { c.save(); c.translate(p[0], p[1]); c.rotate((i - 1) * .3); box(c, -9, -8, 18, 16, 5, i === 1 ? '#ffd0e0' : '#fff', 2.5); c.restore(); });
  const sack = () => { c.beginPath(); c.moveTo(-27, -50); c.quadraticCurveTo(-37, -22, -30, 0); c.lineTo(30, 0); c.quadraticCurveTo(37, -22, 27, -50); c.closePath(); };
  sack(); paint(c, K.cream, 3);
  c.save(); sack(); c.clip(); c.fillStyle = '#ffd0e0'; for (let x = -40; x < 40; x += 16) c.fillRect(x, -52, 8, 54); c.restore(); sack(); paint(c, null, 3);
  oval(c, 0, -24, 14, 14, '#fff', 2.5); c.save(); c.translate(0, -23); heartPath(c, 7); paint(c, K.berry, 2); c.restore();
  box(c, -30, -56, 60, 10, 5, K.berry, 3);
}

/* ---------- dans la cabane ---------- */
/* Une porte, pieds en (0, 0), 76 de large et 118 de haut. Sa couleur et son écriteau disent où elle mène. */
function drawDoor(c, kind) {
  const arch = (w, h) => { c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -h + w); c.arc(0, -h + w, w, PI, 0); c.lineTo(w, 0); c.closePath(); };
  arch(38, 118); paint(c, '#b9825a', 3);
  arch(30, 110); paint(c, kind === 'cuisine' ? '#ffb3cb' : kind === 'biblio' ? '#a8dcff' : kind === 'veto' ? '#c7a9f5' : '#9fe3c4', 3);
  arch(24, 104); seam(c, 'rgba(255,255,255,.85)', 1.8);
  oval(c, 21, -44, 3.6, 3.6, K.gold, 2);
  oval(c, 0, -76, 20, 20, K.cream, 3);
  c.save(); c.translate(0, -76);
  if (kind === 'cuisine') {          // une casserole qui fume
    box(c, -11, -3, 22, 13, 4, K.berry, 2.2); box(c, -13, -7, 26, 6, 3, '#ff9fb8', 2); box(c, 11, -1, 7, 4, 2, INK, 0);
    for (const x of [-5, 3]) { c.beginPath(); c.moveTo(x, -10); c.quadraticCurveTo(x + 3, -13, x, -16); c.lineWidth = 1.8; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); }
  } else if (kind === 'biblio') {    // un livre ouvert
    shape(c, [[0, -7], [-13, -10], [-13, 7], [0, 10]], '#fff', 2.2); shape(c, [[0, -7], [13, -10], [13, 7], [0, 10]], '#fff', 2.2);
    c.lineWidth = 1.5; c.strokeStyle = K.berry; for (const s of [-1, 1]) for (const y of [-3, 2]) { c.beginPath(); c.moveTo(s * 3, y); c.lineTo(s * 10, y - 1.5); c.stroke(); }
  } else if (kind === 'veto') drawPaw(c, 13, K.berry);   // une patte : c'est le cabinet du vétérinaire
  else { c.translate(0, 13); c.scale(.3, .3); drawPine(c, false); }   // un sapin : c'est la porte pour sortir
  c.restore();
}
function miniCar(c, col) {   // une petite voiture vue de côté, les roues en y = 0
  box(c, -8, -19, 17, 11, 5, col, 2.4); box(c, -15, -12, 30, 10, 5, col, 2.4); box(c, -4.5, -16.5, 9, 6, 2, '#d9f1ff', 1.6);
  for (const x of [-8, 8]) { oval(c, x, -1, 4.2, 4.2, INK, 0); oval(c, x, -1, 1.5, 1.5, '#fff', 0); }
}
/* La boîte des petites voitures en bois, pieds en (0, 0). */
function drawCarBox(c) {
  c.lineCap = 'round'; c.beginPath(); c.arc(-18, -40, 26, PI * 1.08, PI * 1.72); c.lineWidth = 18; c.strokeStyle = INK; c.stroke(); c.lineWidth = 12; c.strokeStyle = '#efc390'; c.stroke();
  c.save(); c.translate(24, -44); c.rotate(-.22); miniCar(c, CAR_COLS[0]); c.restore();
  c.save(); c.translate(-6, -46); c.rotate(.12); miniCar(c, CAR_COLS[1]); c.restore();
  box(c, -52, -46, 104, 46, 9, '#e7b27c', 3); rrPath(c, -45, -39, 90, 32, 5); seam(c, 'rgba(255,255,255,.85)');
  c.save(); c.translate(0, -15); c.scale(1.05, 1.05); miniCar(c, CAR_COLS[2]); c.restore();
}
/* Le bazar : tout ce qui traîne par terre, en tas, autour de (0, 0). */
function drawMess(c) {
  [['tshirt', -40, -16, .3], ['livre1', 36, -14, -.5], ['pantalon', 56, -34, .9], ['cube', -58, -38, .2], ['ballon', 0, -26, 0], ['chaussette', -20, -54, .5], ['canard', 24, -52, 0]]
    .forEach(q => { c.save(); c.translate(q[1], q[2]); c.rotate(q[3]); c.scale(.8, .8); drawStuff(c, q[0]); c.restore(); });
}
/* Une fenêtre vue de l'intérieur, centrée en (0, 0) : on aperçoit la forêt. */
function drawWindow(c) {
  box(c, -36, -32, 72, 64, 10, '#fff', 3);
  c.save(); rrPath(c, -29, -25, 58, 50, 6); c.clip(); c.fillStyle = '#bfe6ff'; c.fillRect(-30, -26, 60, 52); c.fillStyle = '#c9f2b8'; c.fillRect(-30, 12, 60, 14);
  c.translate(-10, 20); c.scale(.42, .42); drawPine(c, false); c.translate(62, 4); drawPine(c, false); c.restore();
  rrPath(c, -29, -25, 58, 50, 6); paint(c, null, 2.4);
  c.beginPath(); c.moveTo(0, -25); c.lineTo(0, 25); c.moveTo(-29, 0); c.lineTo(29, 0); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 40, -36); c.lineTo(s * 14, -36); c.quadraticCurveTo(s * 20, -6, s * 38, 6); c.lineTo(s * 42, 30); c.closePath(); paint(c, K.rose, 2.6); }
  c.beginPath(); c.moveTo(-46, -38); c.lineTo(46, -38); rope(c, '#c9925e', 3);
}

/* ---------- la cuisine ---------- */
const INGR = ['farine', 'oeuf', 'lait', 'beurre', 'sucre'];
const INGR_NAME = { farine: 'La farine !', oeuf: 'Un œuf !', lait: 'Le lait !', beurre: 'Le beurre !', sucre: 'Le sucre !' };
function drawIngredient(c, kind) {   // autour de (0, 0), une cinquantaine d'unités de haut
  if (kind === 'farine') { box(c, -18, -18, 36, 42, 6, K.cream, 3); box(c, -18, -27, 36, 13, 5, '#f2e3c8', 3); box(c, -18, -4, 36, 15, 0, '#8fd0ff', 2.2); oval(c, -5, 3.5, 3, 4.5, K.sun, 1.6, -.4); oval(c, 5, 3.5, 3, 4.5, K.sun, 1.6, .4); }
  else if (kind === 'oeuf') { oval(c, 0, 2, 16, 20, '#fff0dc', 3); c.beginPath(); c.arc(-2, 0, 11, PI * 1.1, PI * 1.5); seam(c, 'rgba(255,255,255,.95)', 2); }
  else if (kind === 'lait') { box(c, -7, -27, 14, 16, 4, '#fff', 3); box(c, -14, -14, 28, 38, 8, '#fff', 3); box(c, -8.5, -31, 17, 8, 3, '#7fc4f5', 2.5); box(c, -14, -3, 28, 15, 0, '#bfe6ff', 2.2); oval(c, 0, 4.5, 3.4, 4.4, '#fff', 1.6); }
  else if (kind === 'beurre') { oval(c, 0, 19, 27, 6.5, '#fff', 2.6); box(c, -19, -9, 38, 26, 6, '#ffe58a', 3); box(c, -19, -9, 17, 26, 6, '#fff6d6', 3); c.beginPath(); c.moveTo(3, -2); c.lineTo(14, -2); seam(c, 'rgba(255,255,255,.95)', 2); }
  else { box(c, -17, -14, 34, 38, 7, '#ffd0e0', 3); box(c, -19, -22, 38, 11, 5, K.berry, 3); for (const p of [[-6, 3], [5, 1], [0, 12]]) box(c, p[0] - 4, p[1] - 4, 8, 8, 2, '#fff', 1.8); }
}
/* Le saladier, pieds en (0, 0). fill : ce qu'on y a versé (0 à 1) ; mix : mélangé (0 à 1) ; spoon : angle de la cuillère, ou null. */
function drawBowl(c, fill, mix, spoon) {
  oval(c, 0, -46, 56, 13, '#e8f7ef', 3);
  if (fill > 0) {
    c.save(); c.beginPath(); c.ellipse(0, -46, 53, 11, 0, 0, TAU); c.clip(); const y = -36 - fill * 8;
    oval(c, 0, y, 52, 10, mixCol('#fff6ea', '#ffe08a', mix), 0);
    if (mix < 1) { c.globalAlpha = 1 - mix; oval(c, -16, y - 1, 12, 4, K.gold, 0); oval(c, 18, y + 1, 14, 4, '#fff', 0); }
    c.restore();
  }
  if (spoon !== null && spoon !== undefined) { const sx = Math.cos(spoon) * 26, sy = -44 + Math.sin(spoon) * 5; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx * .6 + 20, -92); rope(c, '#c9925e', 5); }
  c.beginPath(); c.moveTo(-56, -46); c.bezierCurveTo(-54, -8, -34, 0, -20, 0); c.lineTo(20, 0); c.bezierCurveTo(34, 0, 54, -8, 56, -46); c.bezierCurveTo(30, -29, -30, -29, -56, -46); c.closePath(); paint(c, K.mint, 3);
  c.beginPath(); c.moveTo(-42, -22); c.quadraticCurveTo(0, -10, 42, -22); seam(c, 'rgba(255,255,255,.9)', 2);
}
/* Le four, pieds en (0, 0). hot : 0 à 1 ; inside : ce qu'on voit par la vitre ('', 'moule' ou 'gateau'). */
function drawOven(c, t, hot, inside) {
  box(c, -62, -128, 124, 128, 12, K.cream, 3);
  for (let i = 0; i < 3; i++) oval(c, -28 + i * 28, -113, 6, 6, [K.berry, K.sun, K.mint][i], 2.4);
  box(c, -50, -92, 100, 78, 10, mixCol('#5a4a7a', '#ff9f4a', hot), 3);
  if (hot > 0) { c.save(); c.globalAlpha = hot * .55; oval(c, 0, -52, 38, 26, K.sun, 0); c.restore(); }
  if (inside) {
    if (inside === 'gateau') { c.beginPath(); c.ellipse(0, -44, 27, 17, 0, PI, 0); c.closePath(); paint(c, '#f2bd72', 2.5); } else oval(c, 0, -44, 28, 5, '#ffe08a', 2.2);
    shape(c, [[-30, -44], [30, -44], [25, -27], [-25, -27]], '#b9c0de', 2.5);
  }
  rrPath(c, -44, -86, 88, 66, 7); seam(c, 'rgba(255,255,255,.5)', 1.8);
  box(c, -40, -103, 80, 8, 4, K.lilac, 2.5);
}
function drawTin(c) { oval(c, 0, -8, 34, 7, '#ffe08a', 3); shape(c, [[-34, -8], [34, -8], [28, 12], [-28, 12]], '#b9c0de', 3); c.beginPath(); c.ellipse(0, -8, 34, 7, 0, 0, PI); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
const TOPS = ['fraise', 'creme', 'bougie'];
const TOP_X = [-36, -18, 0, 18, 36];
function drawTop(c, kind, t) {   // une décoration, posée en (0, 0)
  if (kind === 'fraise') { c.save(); c.translate(0, -9); heartPath(c, 9); paint(c, K.red, 2.4); for (const p of [[-3, -2], [3, -1], [0, 4]]) oval(c, p[0], p[1], 1, 1.4, '#fff6b0', 0); oval(c, -3.5, -8.5, 4.5, 2.4, K.leaf, 2, -.4); oval(c, 3.5, -8.5, 4.5, 2.4, K.leaf, 2, .4); c.restore(); }
  else if (kind === 'creme') { oval(c, 0, -5, 10, 6, '#fff', 2.2); oval(c, 0, -11.5, 7, 5, '#fff', 2.2); oval(c, 0, -17, 3.8, 3.6, '#fff', 2.2); }
  else {
    box(c, -3.5, -22, 7, 22, 2.5, '#8fd0ff', 2.2); c.beginPath(); c.moveTo(-3.5, -13); c.lineTo(3.5, -16); c.moveTo(-3.5, -6); c.lineTo(3.5, -9); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
    oval(c, 0, -28, 3.2, 5 * (1 + Math.sin(t * 11) * .12), K.gold, 2);
  }
}
/* Le gâteau sur son plat, pieds en (0, 0). tops : ses décorations ; eaten : ce qui est déjà mangé (0 à 1). */
function drawCake(c, t, tops, eaten) {
  oval(c, 0, -3, 66, 9, '#fff', 3); seamOval(c, 0, -3, 54, 5.5, 'rgba(90,45,92,.25)', 1.5);
  if (eaten >= 1) { for (let i = 0; i < 5; i++) oval(c, -24 + i * 12, -7 - (i % 2) * 2.5, 3, 2, '#f2bd72', 0); return; }
  c.save(); if (eaten > 0) { c.beginPath(); c.rect(-70, -130, 140 * (1 - eaten), 140); c.clip(); }
  box(c, -50, -50, 100, 46, 9, '#f2bd72', 3); c.fillStyle = K.cream; c.fillRect(-48.5, -31, 97, 6);
  for (const x of [-36, -12, 14, 38]) oval(c, x, -42, 8, 11, K.rose, 3);
  box(c, -53, -62, 106, 20, 10, K.rose, 3); c.beginPath(); c.moveTo(-42, -55); c.lineTo(42, -55); seam(c, 'rgba(255,255,255,.9)', 1.8);
  tops.forEach((e, i) => { if (e.on) { c.save(); c.translate(TOP_X[i], -61); drawTop(c, e.kind, t); c.restore(); } });
  c.restore();
}

/* ---------- la bibliothèque ---------- */
const BOOK_WHO = ['lapin', 'ecureuil', 'souris', 'trex'];
const BOOK_COVER = BOOK_COLS.concat(['#ffc27a']);
/* Un grand livre vu de face, centré en (0, 0), 80 de large et 106 de haut. */
function drawBook(c, i, t) {
  box(c, -34, -47, 74, 100, 8, '#fff', 3); box(c, -40, -52, 76, 102, 8, BOOK_COVER[i % 4], 3);
  c.beginPath(); c.moveTo(-30, -51); c.lineTo(-30, 49); c.lineWidth = 2.2; c.strokeStyle = 'rgba(90,45,92,.35)'; c.stroke();
  c.save(); rrPath(c, -24, -42, 54, 62, 8); c.clip(); c.fillStyle = K.cream; c.fillRect(-24, -42, 54, 62); c.translate(i % 4 === 3 ? -10 : 3, 32); c.scale(.55, .55); drawPal(c, BOOK_WHO[i % 4], t, { ph: i }); c.restore();
  rrPath(c, -24, -42, 54, 62, 8); paint(c, null, 2.4);
  c.save(); c.translate(3, 35);
  if (i % 4 === 0) { heartPath(c, 7); paint(c, '#fff', 2); } else if (i % 4 === 1) drawNut(c, .55); else if (i % 4 === 3) { c.scale(.8, .8); drawToken(c, 'tooth', 0); } else { c.rotate(-.3); moonPath(c, 8); paint(c, K.sun, 2); }
  c.restore();
}
function drawNut(c, s) {   // une noisette, centrée en (0, 0)
  c.save(); c.scale(s || 1, s || 1);
  c.beginPath(); c.moveTo(0, -16); c.bezierCurveTo(20, -14, 19, 14, 0, 15); c.bezierCurveTo(-19, 14, -20, -14, 0, -16); c.closePath(); paint(c, '#c98a52', 3);
  c.save(); c.clip(); oval(c, 0, 16, 17, 8, '#ecd0a4', 0); c.restore();
  oval(c, -6, -4, 3, 6, 'rgba(255,255,255,.4)', 0, .3);
  c.restore();
}
/* L'image d'une page : un ciel, un sol, et des personnages placés en fractions de l'image (x, y de 0 à 1 ; une unité = h / 220). */
function drawPic(c, pic, t, w, h) {
  const u = h / 220, gy = h * .74, night = pic.sky === 'nuit', dusk = pic.sky === 'soir';
  skyFill(c, w, h, night ? ['#241b57', '#4a3a8c', '#8a6bc4'] : dusk ? ['#7a55b5', '#ff9fa0', '#ffd9a8'] : ['#a8dcff', '#dff3ff', '#fff6dc']);
  if (night) twinkles(c, w, gy * .85, t, 14, 3);
  hillBand(c, w, h, gy - 16 * u, 9 * u, night ? '#4d5aa0' : dusk ? '#9a7fc0' : '#9fd9b0', 1.3, 0);
  hillBand(c, w, h, gy, 5 * u, night ? '#6f9a8f' : dusk ? '#9fd0a0' : '#c9f2b8', 2.3, 3);
  for (const q of pic.items) {
    const s = (q[3] || 1) * u;
    c.save(); c.translate(q[1] * w, q[2] * h); c.scale(s, s);
    if (q[0] === 'a') drawPal(c, q[4], t, { mood: q[5] || '', ph: q[1] * 7, flip: q[6] });
    else if (q[0] === 'pine') drawPine(c, false);
    else if (q[0] === 'hide') drawHide(c, q[4], t);
    else if (q[0] === 'moon') { c.rotate(-.3); drawMoon(c, 40, t); }
    else if (q[0] === 'star') drawStar(c, 16, true, t, q[1] * 9, 1);
    else if (q[0] === 'doudou') drawStar(c, 15, false, t, 0, 1);
    else if (q[0] === 'nut') drawNut(c, 1);
    else if (q[0] === 'brush') { c.rotate(-.5); drawBrush(c, true); }
    else if (q[0] === 'cabin') drawCabin(c, t, 6, night || dusk);
    else if (q[0] === 'heart') { heartPath(c, 12); paint(c, K.berry, 3); }
    else if (q[0] === 'pond') {
      oval(c, 0, 0, 74, 17, '#8fd0ff', 3); seamOval(c, 0, 0, 60, 11, 'rgba(255,255,255,.8)', 2);
      if (q[4]) { c.translate(-6, 0); c.scale(1, .5); c.rotate(-.3); c.globalAlpha = .9; moonPath(c, 17); c.fillStyle = K.sun; c.fill(); }
    }
    c.restore();
  }
}

/* ---------- les dinosaures ----------
   Cinq doudous vus de profil, la tête à droite, les pieds en (0, 0) : deux qui marchent debout (le tyrannosaure et le
   vélociraptor, qui mangent de la viande) et trois à quatre pattes (le tricératops, le stégosaure et le diplodocus,
   qui mangent des plantes). */
const DINOS = {
  trex: { fur: '#8fd9a0', belly: '#eaffd9', dark: '#6cc487', extra: '#5fb586' },
  raptor: { fur: '#84d3e0', belly: '#e6fbff', dark: '#62bccb', extra: '#ff7fa8' },
  tricera: { fur: '#bcaaf3', belly: '#efe8ff', dark: '#a391e2', extra: '#ffb3cb' },
  stego: { fur: '#ffc27a', belly: '#fff0dc', dark: '#f0a85e', extra: '#f0788f' },
  diplo: { fur: '#8fd0ff', belly: '#e6f5ff', dark: '#72bdf0', extra: '#5fb0f5' },
};
const DINO_KEYS = Object.keys(DINOS);
const DINO_NAME = { trex: 'le tyrannosaure', raptor: 'le vélociraptor', tricera: 'le tricératops', stego: 'le stégosaure', diplo: 'le diplodocus' };
const DINO_TOP = { trex: 118, raptor: 104, tricera: 98, stego: 90, diplo: 136 };          // hauteur
const DINO_MOUTH = { trex: [52, -84], raptor: [46, -80], tricera: [68, -40], stego: [60, -27], diplo: [76, -108] };   // où va ce qu'on lui donne à manger
function drawDino(c, kind, t, o) {
  o = o || {}; const D = DINOS[kind], ph = o.ph || 0, mood = o.mood || '', happy = mood === 'happy', eat = mood === 'eat';
  const wag = Math.sin(t * 2.6 + ph) * 3, br = Math.sin(t * 2 + ph), em = happy || eat ? 'happy' : blinks(t, ph) ? 'blink' : '';
  const nod = () => { if (mood === 'no') c.rotate(Math.sin(t * 16) * .14); else if (happy) c.rotate(Math.sin(t * 7 + ph) * .05); };
  const cheek = (x, y, r) => { c.save(); c.globalAlpha *= .55; oval(c, x, y, r, r * .7, '#ff8fb0', 0); c.restore(); };
  const mouth = (x, y, w) => {
    if (eat) oval(c, x, y, w * .7, 1.5 + Math.abs(Math.sin(t * 13)) * w * .7, '#e2506e', 2);
    else if (happy) smile(c, x, y, w, 'open'); else if (mood === 'no') smile(c, x, y + 1, w * .8, 'o'); else smile(c, x, y, w);
  };
  const tri3 = (x, y, w, h, rot, col, lw) => { c.save(); c.translate(x, y); c.rotate(rot); c.lineJoin = 'round'; shape(c, [[-w, 0], [0, -h], [w, 0]], col, lw); c.restore(); };
  c.save(); if (o.flip) c.scale(-1, 1);
  if (kind === 'trex' || kind === 'raptor') {
    const rex = kind === 'trex', open = eat ? Math.abs(Math.sin(t * 13)) : happy ? .75 : mood === 'no' ? .25 : 0;
    // la queue, et ce qui dépasse du dos
    c.beginPath(); c.moveTo(-6, -60); c.quadraticCurveTo(-48, -54, -68, -24 + wag); c.quadraticCurveTo(-40, -18, -4, -20); c.closePath(); paint(c, D.fur, 3);
    if (rex) for (const q of [[-30, -44, .5], [-42, -35, .7], [-53, -27, .85]]) { c.beginPath(); c.moveTo(q[0] - 3, q[1] - 4); c.lineTo(q[0] + 3, q[1] + 5); c.lineCap = 'round'; c.lineWidth = 3.4; c.strokeStyle = D.extra; c.stroke(); }
    else for (let i = 0; i < 3; i++) oval(c, -66 + i * 3, -27 + wag + i * 3, 10, 4, D.extra, 2.2, -.9 + i * .45);
    oval(c, -13, -5, 13, 6, D.dark, 3); oval(c, 10, -70, rex ? 14 : 11, 18, D.fur, 3);
    // le corps et son ventre cousu
    c.save(); c.translate(0, -44); c.rotate(.12); oval(c, 0, 0, rex ? 27 : 23, rex ? 33 : 30, D.fur, 3); oval(c, 9, 5, 14, 22, D.belly, 0); seamOval(c, 9, 5, 11, 18, 'rgba(90,45,92,.28)', 1.5); c.restore();
    oval(c, 0, -19, 15, 17, D.fur, 3); oval(c, 9, -5, 15, 6.5, D.fur, 3); for (const dx of [14, 19]) oval(c, dx, -3.5, 1.8, 2.2, '#fff', 0);
    c.save(); c.translate(21, -52); c.rotate(happy ? -1.1 + Math.sin(t * 12 + ph) * .3 : .55); oval(c, rex ? 6 : 8, 0, rex ? 8 : 11, 4.5, D.fur, 3); c.restore();
    // la tête : une grande gueule, et des dents pour le tyrannosaure
    c.save(); c.translate(12, -80 + br); nod(); if (!rex) c.scale(.84, .84);
    if (rex) oval(c, 12, -33, 10, 6, D.fur, 3);
    else for (let i = 0; i < 3; i++) oval(c, -6 + i * 7, -37, 4.5, 11, D.extra, 2.2, -.5 + i * .3);
    if (open > .05) shape(c, [[6, -8], [48, -8], [46, 4 + open * 10], [6, 0]], '#c2415d', 0);
    c.save(); c.translate(-2, -5); c.rotate(open * .3); box(c, 0, 0, 46, 12, 6, D.fur, 3); c.restore();
    box(c, -18, -35, 68, 34, 16, D.fur, 3);
    if (rex) for (const x of [22, 31, 40]) { c.lineJoin = 'round'; shape(c, [[x - 4, -2], [x + 4, -2], [x, 5.5]], '#fff', 1.8); }
    eyes(c, 12, -20, 0, 5, em); oval(c, 43, -27, 1.7, 2.3, INK, 0); cheek(27, -10, 6.5);
    c.restore();
  } else {
    const dip = kind === 'diplo', stg = kind === 'stego';
    if (dip) { c.beginPath(); c.moveTo(-30, -38); c.quadraticCurveTo(-66, -44, -86, -13 + wag); rope(c, D.fur, 10); }
    else { c.beginPath(); c.moveTo(-34, -54); c.quadraticCurveTo(-66, -46, -80, -20 + wag); c.quadraticCurveTo(-56, -17, -32, -19); c.closePath(); paint(c, D.fur, 3); }
    if (stg) { tri3(-74, -25 + wag, 4, 13, -1.0, K.cream, 2.2); tri3(-67, -31 + wag, 4, 13, -.5, K.cream, 2.2); }
    for (const x of [-30, 14]) box(c, x - 8, -23, 16, 22, 7, D.dark, 3);
    if (stg) for (const q of [[-33, -52, .75, -.5], [-17, -60, .95, -.25], [0, -63, 1.15, 0], [17, -60, .95, .25], [31, -52, .75, .5]]) tri3(q[0], q[1], 10 * q[2], 19 * q[2], q[3], D.extra, 3);
    if (dip) { c.beginPath(); c.moveTo(22, -42); c.quadraticCurveTo(54, -56, 57, -106 + br); rope(c, D.fur, 15); }
    // le corps
    oval(c, -4, -38, 40, 25, D.fur, 3);
    c.save(); c.beginPath(); c.ellipse(-4, -38, 38.5, 23.5, 0, 0, TAU); c.clip(); oval(c, -4, -17, 32, 13, D.belly, 0); c.restore();
    c.beginPath(); c.moveTo(-30, -27); c.quadraticCurveTo(-4, -34, 22, -27); seam(c, 'rgba(90,45,92,.28)', 1.5);
    if (dip) for (const q of [[-20, -48, 5], [-6, -53, 4], [8, -47, 4.5]]) oval(c, q[0], q[1], q[2], q[2] * .8, D.dark, 0);
    for (const x of [-20, 24]) { box(c, x - 9, -25, 18, 25, 8, D.fur, 3); for (const dx of [-5, 0, 5]) oval(c, x + dx, -3, 1.9, 2.3, '#fff', 0); }
    // la tête
    if (dip) {
      c.save(); c.translate(57, -108 + br); nod(); oval(c, 8, -2, 18, 12.5, D.fur, 3);
      eyes(c, 8, -5, 0, 4.2, em); oval(c, 21, -6, 1.5, 2, INK, 0); cheek(13, 3, 5); mouth(19, 3, 3.4); c.restore();
    } else if (stg) {
      c.save(); c.translate(38, -33 + br); nod(); oval(c, 11, 2, 18, 14, D.fur, 3);
      eyes(c, 12, -2, 0, 4.4, em); oval(c, 25, -1, 1.5, 2, INK, 0); cheek(16, 8, 5.5); mouth(22, 7, 3.6); c.restore();
    } else {   // le tricératops : sa collerette, ses trois cornes, son bec
      c.save(); c.translate(34, -50 + br); nod();
      for (let i = 0; i < 6; i++) { const a = PI * .62 + i * PI * .2; oval(c, -3 + Math.cos(a) * 23, -9 + Math.sin(a) * 27, 6, 6, D.extra, 3); }
      oval(c, -3, -9, 23, 27, D.extra, 3); oval(c, -3, -9, 15, 19, '#ffd0e0', 0); seamOval(c, -3, -9, 15, 19, 'rgba(255,255,255,.9)', 1.6);
      c.lineJoin = 'round'; shape(c, [[-1, -12], [10, -15], [12, -42]], '#f2e3c8', 3);
      shape(c, [[35, -4], [48, 5], [34, 11]], K.cream, 3);
      oval(c, 17, 2, 23, 19, D.fur, 3);
      shape(c, [[9, -12], [21, -15], [29, -44]], K.cream, 3); shape(c, [[29, -9], [39, -7], [38, -22]], K.cream, 3);
      eyes(c, 20, -1, 0, 4.8, em); cheek(26, 9, 6); mouth(33, 12, 3.6); c.restore();
    }
  }
  c.restore();
}
/* Animal de la forêt ou dinosaure : le même geste pour les dessiner, les nommer, leur donner à manger. */
const PAL_NAME = Object.assign({}, ANIMAL_NAME, DINO_NAME);
function drawPal(c, kind, t, o) { if (DINOS[kind]) drawDino(c, kind, t, o); else drawAnimal(c, kind, t, o); }
const palTop = kind => DINOS[kind] ? DINO_TOP[kind] : ANIMAL_TOP[kind];
const palMouth = kind => DINOS[kind] ? DINO_MOUTH[kind] : [0, -50];

/* ---------- chez le vétérinaire ---------- */
/* Ce que chacun mange : de la viande, ou des plantes. */
const DIET = { trex: 'viande', raptor: 'viande', chaton: 'viande', tricera: 'plantes', stego: 'plantes', diplo: 'plantes', lapin: 'plantes' };
const DIET_NAME = { viande: 'de la viande', plantes: 'des plantes' };
/* Une assiette et ce qu'il y a dedans, centrée en (0, 0), 120 de large. */
function drawMeal(c, kind) {
  oval(c, 0, 12, 60, 20, '#fff', 3); seamOval(c, 0, 12, 46, 13, 'rgba(90,45,92,.25)', 1.6);
  if (kind === 'viande') {   // un gros morceau de viande autour de son os
    c.save(); c.translate(0, -8); c.rotate(-.32);
    box(c, -46, -5, 92, 10, 5, '#fff', 3); for (const s of [-1, 1]) for (const dy of [-5.5, 5.5]) oval(c, s * 46, dy, 7, 6.5, '#fff', 3);
    box(c, -42, -3.5, 84, 7, 3, '#fff', 0);
    oval(c, 0, 0, 30, 22, '#ea7b8e', 3); c.beginPath(); c.ellipse(0, 0, 21, 14, 0, PI * 1.05, PI * 1.6); seam(c, 'rgba(255,255,255,.9)', 2);
    oval(c, 9, 7, 7, 4, '#f6a3b0', 0, -.3);
    c.restore();
  } else {   // un bouquet de feuilles bien vertes
    [[-1.15, 30, '#62b991'], [1.15, 30, '#62b991'], [-.6, 40, '#8fd9a0'], [.6, 40, '#8fd9a0'], [0, 46, K.leaf]].forEach(q => {
      c.save(); c.translate(0, 12); c.rotate(q[0]);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-13, -q[1] * .55, 0, -q[1]); c.quadraticCurveTo(13, -q[1] * .55, 0, 0); c.closePath(); c.lineJoin = 'round'; paint(c, q[2], 3);
      c.beginPath(); c.moveTo(0, -5); c.lineTo(0, -q[1] + 8); seam(c, 'rgba(255,255,255,.85)', 1.6, [4, 4]); c.restore();
    });
  }
}
/* La tête d'un dinosaure vue de face, la gueule grande ouverte, centrée en (0, 0), 230 de large. Huit dents : quatre en haut,
   quatre en bas, pointues pour ceux qui mangent de la viande, plates pour ceux qui mangent des plantes.
   o.teeth : la saleté de chaque dent (1 à 0) ; o.foam : la mousse du dentifrice (0 à 1). */
const JAW_TEETH = [[-48, -16, 1], [-16, -16, 1], [16, -16, 1], [48, -16, 1], [-48, 88, -1], [-16, 88, -1], [16, 88, -1], [48, 88, -1]];   // x, y de la racine, sens
const jawTooth = i => ({ x: JAW_TEETH[i][0], y: JAW_TEETH[i][1] + JAW_TEETH[i][2] * 20 });   // le milieu de la dent
function drawJaw(c, kind, t, o) {
  o = o || {}; const D = DINOS[kind], sharp = DIET[kind] === 'viande', happy = o.mood === 'happy';
  const tri3 = (x, y, w, h, rot, col) => { c.save(); c.translate(x, y); c.rotate(rot); c.lineJoin = 'round'; shape(c, [[-w, 0], [0, -h], [w, 0]], col, 3.5); c.restore(); };
  // ce qui dépasse derrière la tête
  if (kind === 'tricera') {
    for (let i = 0; i < 9; i++) { const a = PI * 1.02 + i * PI * .12; oval(c, Math.cos(a) * 124, -52 + Math.sin(a) * 96, 15, 15, D.extra, 3.5); }
    oval(c, 0, -52, 124, 96, D.extra, 3.5); oval(c, 0, -56, 98, 74, '#ffd0e0', 0); seamOval(c, 0, -56, 98, 74, 'rgba(255,255,255,.9)', 2);
    tri3(-58, -88, 15, 62, -.28, K.cream); tri3(58, -88, 15, 62, .28, K.cream);
  } else if (kind === 'stego') for (const q of [[-62, -84, -.5, .85], [0, -98, 0, 1.1], [62, -84, .5, .85]]) tri3(q[0], q[1], 30 * q[3], 50 * q[3], q[2], D.extra);
  else if (kind === 'raptor') for (let i = 0; i < 5; i++) oval(c, -36 + i * 18, -108 - (2 - Math.abs(i - 2)) * 7, 9, 24, D.extra, 3, -.5 + i * .25);
  else if (kind === 'trex') for (const s of [-1, 1]) oval(c, s * 48, -92, 28, 18, D.fur, 3.5);
  // la tête
  box(c, -112, -104, 224, 212, 86, D.fur, 3.5);
  if (kind === 'diplo') for (const q of [[-70, -70, 12], [-40, -86, 8], [66, -78, 11], [84, -48, 7]]) oval(c, q[0], q[1], q[2], q[2] * .85, D.dark, 0);
  if (kind === 'tricera') tri3(0, -50, 13, 36, 0, K.cream); else for (const s of [-1, 1]) oval(c, s * 11, -44, 3, 4.5, 'rgba(90,45,92,.7)', 0);
  eyes(c, 0, -66, 48, 9.5, happy ? 'happy' : blinks(t, 1) ? 'blink' : ''); cheeks(c, 0, -34, 86, 13);
  // la gueule, la langue, puis les dents qui sortent des gencives
  const lips = () => rrPath(c, -80, -22, 160, 116, 34);
  lips(); paint(c, '#c2415d', 0);
  c.save(); lips(); c.clip();
  oval(c, 0, 92, 54, 30, '#ff8fb0', 0); c.beginPath(); c.moveTo(0, 70); c.lineTo(0, 94); seam(c, 'rgba(194,65,93,.6)', 2);
  JAW_TEETH.forEach((q, i) => {
    const d = o.teeth ? o.teeth[i] : 0, f = o.foam ? o.foam[i] : 0;
    c.save(); c.translate(q[0], q[1]); c.scale(1, q[2]);
    if (sharp) { c.beginPath(); c.moveTo(-14, -6); c.lineTo(14, -6); c.lineTo(14, 8); c.lineTo(3, 34); c.quadraticCurveTo(0, 38, -3, 34); c.lineTo(-14, 8); c.closePath(); c.lineJoin = 'round'; paint(c, mixCol('#ffffff', '#f1dc86', d), 3); }
    else box(c, -14, -8, 28, 42, 10, mixCol('#ffffff', '#f1dc86', d), 3);
    if (d > 0) { c.globalAlpha = Math.min(1, d * 1.3); oval(c, -5, 10, 4.5, 3.2, '#a9b86a', 0); oval(c, 5, 19, 3.4, 2.6, '#b98f5a', 0); oval(c, 2, 5, 2.2, 1.8, '#b98f5a', 0); c.globalAlpha = 1; }
    if (f > 0) { c.globalAlpha = Math.min(1, f * 1.4); for (const b of [[-7, 12, 6], [4, 6, 7.5], [6, 20, 5.5], [-3, 24, 5]]) oval(c, b[0], b[1], b[2], b[2], '#fff', 1.5); c.globalAlpha = 1; }
    c.restore();
  });
  c.restore();
  lips(); paint(c, null, 3.5);
}
/* La brosse à dents : les poils en (0, 0), tournés vers le haut, le manche vers la droite. paste : il y a du dentifrice dessus. */
function drawBrush(c, paste) {
  box(c, 12, 5, 122, 15, 7.5, '#7fc4f5', 3); box(c, -24, 3, 46, 19, 8, '#7fc4f5', 3); c.beginPath(); c.moveTo(40, 12.5); c.lineTo(118, 12.5); seam(c, 'rgba(255,255,255,.85)', 1.8);
  box(c, -21, -13, 40, 17, 4, '#fff', 3); c.lineWidth = 1.5; c.strokeStyle = 'rgba(90,45,92,.3)'; for (const x of [-11, -1, 9]) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 2); c.stroke(); }
  if (paste) { c.beginPath(); c.moveTo(-15, -16); c.quadraticCurveTo(-8, -24, -1, -17); c.quadraticCurveTo(6, -10, 13, -18); rope(c, K.mint, 6); }
}
/* Le tube de dentifrice, pieds en (0, 0), une soixantaine d'unités de haut. */
function drawTube(c) {
  box(c, -8, -70, 16, 13, 4, K.berry, 3);
  c.beginPath(); c.moveTo(-11, -58); c.lineTo(11, -58); c.lineTo(20, -4); c.quadraticCurveTo(0, 2, -20, -4); c.closePath(); c.lineJoin = 'round'; paint(c, '#fff', 3);
  box(c, -15, -40, 30, 20, 5, K.mint, 2.4); c.save(); c.translate(0, -30); starPath(c, 6, 3, -PI / 2); c.fillStyle = '#fff'; c.fill(); c.restore();
  c.beginPath(); c.moveTo(-15, -10); c.lineTo(15, -10); seam(c, 'rgba(90,45,92,.3)', 1.6);
}
/* Le verre d'eau pour se rincer, pieds en (0, 0). */
function drawGlass(c) {
  shape(c, [[-22, -56], [22, -56], [17, 0], [-17, 0]], 'rgba(255,255,255,.75)', 3);
  shape(c, [[-19.6, -40], [19.6, -40], [16, -2.5], [-16, -2.5]], '#8fd0ff', 0); oval(c, 0, -40, 19.6, 4, '#bfe6ff', 0);
  c.beginPath(); c.moveTo(-13, -48); c.lineTo(-10, -12); seam(c, 'rgba(255,255,255,.95)', 2.2, [6, 5]);
  shape(c, [[-22, -56], [22, -56], [17, 0], [-17, 0]], null, 3);
}
/* La trousse du vétérinaire, pieds en (0, 0) : une mallette avec une patte dessus. */
function drawPaw(c, r, col) { oval(c, 0, r * .28, r * .52, r * .42, col, 0); for (const q of [[-.62, -.2], [-.22, -.62], [.22, -.62], [.62, -.2]]) oval(c, q[0] * r, q[1] * r, r * .2, r * .24, col, 0); }
