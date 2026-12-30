'use strict';
/* Le Pays de Guimauve — tous les dessins, faits à la main sur le canevas (aucune image).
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

/* ---------- Praline, la petite licorne qui guide ---------- */
function drawUnicorn(c, t, o) {
  o = o || {}; const happy = o.mood === 'happy', br = Math.sin(t * 2.2) * 1.2;
  c.save(); c.translate(21, -26); c.rotate(.5 + Math.sin(t * 3) * .12);
  oval(c, 11, 0, 13, 7, K.rose, 3); oval(c, 15, 7, 11, 6, K.lilac, 3); oval(c, 10, 12, 9, 5, K.mint, 3); c.restore();
  for (const s of [-1, 1]) { box(c, s * 14 - 5, -17, 10, 17, 5, '#fff', 3); box(c, s * 14 - 5, -6, 10, 6, 3, K.rose, 3); }
  oval(c, 0, -27, 24, 19, '#fff', 3); seamOval(c, 0, -27, 19, 14, 'rgba(90,45,92,.22)', 1.5);
  for (const s of [-1, 1]) { box(c, s * 6.5 - 4.5, -15, 9, 15, 4.5, '#fff', 3); box(c, s * 6.5 - 4.5, -5, 9, 5, 2.5, K.rose, 3); }
  c.save(); c.translate(0, -61 + br); c.rotate(Math.sin(t * 1.6) * .04 + (happy ? Math.sin(t * 10) * .08 : 0));
  oval(c, 23, -6, 11, 13, K.lilac, 3); oval(c, 26, 10, 10, 12, K.mint, 3); oval(c, 19, -20, 11, 11, K.rose, 3);
  for (const s of [-1, 1]) { shape(c, [[s * 25, -11], [s * 23, -37], [s * 9, -23]], '#fff', 3); shape(c, [[s * 22, -15], [s * 21, -30], [s * 13, -22]], K.rose, 0); }
  shape(c, [[-7, -23], [0, -55], [7, -23]], K.gold, 3);
  c.strokeStyle = '#f09a45'; c.lineWidth = 2; c.lineCap = 'round'; for (const y of [-31, -39, -47]) { c.beginPath(); c.moveTo(-(55 + y) * .2, y + 2); c.lineTo((55 + y) * .2, y - 2); c.stroke(); }
  oval(c, 0, 0, 28, 25, '#fff', 3);
  oval(c, -9, -21, 11, 8, K.rose, 3, -.3); oval(c, 6, -22, 9, 7, K.lilac, 3, .3);
  oval(c, 0, 11, 15, 10, '#ffe3ec', 0); oval(c, -5, 10, 1.6, 2.2, '#e79bb5', 0); oval(c, 5, 10, 1.6, 2.2, '#e79bb5', 0);
  const mode = happy ? 'happy' : blinks(t, 2) ? 'blink' : '';
  eyes(c, 0, -3, 13, 5.4, mode);
  if (!mode) { c.strokeStyle = INK; c.lineWidth = 1.8; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 17.5, -7); c.lineTo(s * 21.5, -10); c.moveTo(s * 18, -4); c.lineTo(s * 22.5, -5); c.stroke(); } }
  cheeks(c, 0, 5, 21, 5); smile(c, 0, 16, 5, happy ? 'open' : '');
  c.restore();
}

/* ---------- le Père Noël, son traîneau, son renne ---------- */
function drawSanta(c, t, o) {
  o = o || {}; const happy = o.mood === 'happy', br = Math.sin(t * 2) * 1;
  oval(c, -13, -4, 11, 7, '#4a2a3e', 3); oval(c, 13, -4, 11, 7, '#4a2a3e', 3);
  for (const s of [-1, 1]) { c.save(); c.translate(s * 25, -54); c.rotate(-s * (happy ? 2.3 + Math.sin(t * 12) * .2 : .45)); oval(c, 0, 12, 8, 15, K.red, 3); oval(c, 0, 27, 7.5, 7.5, '#fff', 3); c.restore(); }
  oval(c, 0, -36, 30, 32, K.red, 0);
  c.save(); c.beginPath(); c.ellipse(0, -36, 30, 32, 0, 0, TAU); c.clip();
  box(c, -5, -70, 10, 70, 0, '#fff', 0); box(c, -34, -17, 68, 16, 0, '#fff', 0); box(c, -34, -40, 68, 9, 0, '#4a2a3e', 0);
  c.restore();
  oval(c, 0, -36, 30, 32, null, 3); box(c, -7, -42.5, 14, 14, 3, K.gold, 3); box(c, -3, -38.5, 6, 6, 1.5, '#4a2a3e', 0);
  c.save(); c.translate(0, -80 + br); if (happy) c.rotate(Math.sin(t * 8) * .05);
  oval(c, 0, 0, 21, 20, '#ffd9c2', 3);
  c.beginPath(); c.moveTo(-21, -2); c.bezierCurveTo(-27, 22, -10, 35, 0, 35); c.bezierCurveTo(10, 35, 27, 22, 21, -2); c.bezierCurveTo(12, 7, -12, 7, -21, -2); paint(c, '#fff', 3);
  if (happy) oval(c, 0, 14, 4.5, 3.5, '#b33a55', 0);
  oval(c, -7, 8, 8.5, 4.6, '#fff', 2.5, -.25); oval(c, 7, 8, 8.5, 4.6, '#fff', 2.5, .25);
  oval(c, 0, 4, 4.6, 4, '#ff9aa8', 2.5);
  eyes(c, 0, -5, 9, 3.6, happy ? 'happy' : blinks(t, 4) ? 'blink' : ''); cheeks(c, 0, 1, 14, 4.5);
  c.beginPath(); c.moveTo(-21, -9); c.bezierCurveTo(-20, -34, 6, -41, 22, -31); c.bezierCurveTo(34, -24, 37, -10, 33, 0); c.bezierCurveTo(29, -11, 23, -16, 21, -9); c.closePath(); paint(c, K.red, 3);
  box(c, -24, -16, 48, 10, 5, '#fff', 3); oval(c, 33, 3, 7, 7, '#fff', 3);
  c.restore();
}

const GIFT_COLS = [['#ff7fa8', '#ffe27a'], ['#7fc4f5', '#ffffff'], ['#9fe3c4', '#f0566e'], ['#c7a9f5', '#ffe27a'], ['#ffc27a', '#f0566e'], ['#f0566e', '#fff6ea']];
function drawGift(c, i) {
  const a = GIFT_COLS[i % 6][0], b = GIFT_COLS[i % 6][1];
  box(c, -16, -26, 32, 26, 4, a, 3); box(c, -3.5, -26, 7, 26, 0, b, 0); box(c, -18, -33, 36, 10, 4, a, 3); box(c, -3.5, -32, 7, 8, 0, b, 0);
  oval(c, -8, -38, 7.5, 5, b, 2.5, -.4); oval(c, 8, -38, 7.5, 5, b, 2.5, .4); oval(c, 0, -36, 3.6, 3.6, b, 2.5);
}

/* Le traîneau vu de côté, patins en (0, 0), tourné vers la droite. o.load : cadeaux dans la hotte ; o.rider : le Père Noël assis dedans. */
function drawSleigh(c, t, o) {
  o = o || {}; const load = o.load || 0;
  c.beginPath(); c.moveTo(-72, -3); c.lineTo(50, -3); c.bezierCurveTo(76, -3, 80, -30, 61, -31); rope(c, K.gold, 4.5);
  for (const x of [-46, 26]) { c.beginPath(); c.moveTo(x, -3); c.lineTo(x, -18); rope(c, K.gold, 3.5); }
  [[-56, 1], [-38, 3], [-26, 5]].forEach((p, i) => { if (load >= p[1]) { c.save(); c.translate(p[0], -66 - i % 2 * 5); c.rotate((i - 1) * .22); c.scale(.62, .62); drawGift(c, i + 1); c.restore(); } });
  const b = Math.min(load, 6) * 1.6;
  c.beginPath(); c.moveTo(-70, -24); c.bezierCurveTo(-88, -50, -74, -74 - b, -42, -74 - b); c.bezierCurveTo(-12, -74 - b, -6, -50, -14, -24); c.closePath(); paint(c, '#d19c68', 3);
  c.beginPath(); c.moveTo(-66, -50); c.quadraticCurveTo(-42, -42, -18, -50); seam(c, 'rgba(255,246,234,.8)');
  if (o.rider) { c.save(); c.translate(6, -22); c.scale(.66, .66); drawSanta(c, t, { mood: o.mood }); c.restore(); }
  c.beginPath(); c.moveTo(-74, -17); c.lineTo(46, -17); c.bezierCurveTo(60, -17, 67, -32, 58, -47); c.bezierCurveTo(52, -38, 40, -36, 28, -38); c.lineTo(-40, -38);
  c.bezierCurveTo(-52, -38, -60, -46, -66, -60); c.bezierCurveTo(-82, -46, -82, -26, -74, -17); c.closePath(); paint(c, K.red, 3);
  c.beginPath(); c.moveTo(-68, -24); c.lineTo(44, -24); seam(c, K.sun, 2.2, [6, 6]);
  c.save(); c.translate(-12, -30); starPath(c, 5.5, 2.6, -PI / 2); paint(c, K.sun, 0); c.restore();
}

/* Un renne vu de côté, tourné vers la droite (truffe brune : c'est un renne tout simple). */
function drawReindeer(c, t, o) {
  const run = o && o.run ? Math.sin(t * 9) : 0, fur = '#c48f63';
  [[-19, 1], [-11, -1], [11, -1], [19, 1]].forEach(p => { c.save(); c.translate(p[0], -26); c.rotate(p[1] * run * .45); box(c, -3.5, 0, 7, 25, 3.5, '#a8734f', 3); box(c, -3.5, 19, 7, 6, 3, '#5a3a2e', 0); c.restore(); });
  oval(c, -27, -40, 5, 5, K.cream, 2.5); oval(c, 0, -35, 27, 16, fur, 3);
  c.save(); c.translate(21, -42); c.rotate(.55); box(c, -8, -27, 16, 31, 8, fur, 3); c.restore();
  c.save(); c.translate(36, -72 + Math.sin(t * 2.3) * 1);
  for (const dx of [0, 7]) { c.beginPath(); c.moveTo(-5 + dx, -10); c.quadraticCurveTo(-12 + dx, -24, -5 + dx, -35); c.moveTo(-9 + dx, -22); c.lineTo(-17 + dx, -28); rope(c, '#8a5a3c', 2.6); }
  oval(c, -11, -7, 4, 7.5, fur, 3, -.7); oval(c, 0, 0, 15, 13, fur, 3); oval(c, 12, 4, 8.5, 6.8, '#ecd0ac', 3); oval(c, 18.5, 2, 3.2, 2.8, '#5a3a2e', 0);
  oval(c, 3, -3, 2.7, 3.3, INK, 0); oval(c, 2.2, -4.3, 1, 1, '#fff', 0); c.save(); c.globalAlpha *= .55; oval(c, 4, 5, 3.6, 2.5, '#ff8fb0', 0); c.restore();
  c.restore();
  c.beginPath(); c.moveTo(13, -50); c.lineTo(27, -34); rope(c, K.red, 3.5); oval(c, 21, -37, 4.2, 4.2, K.sun, 2.5);
}

function drawMound(c, t, o) {
  const k = o.open || 0, h = lerp(46, 13, k), w = lerp(46, 52, k);
  c.beginPath(); c.moveTo(-w, 0); c.bezierCurveTo(-w, -h * 1.36, w, -h * 1.36, w, 0); c.closePath(); paint(c, '#fff', 3);
  c.beginPath(); c.moveTo(w * .15, -2); c.bezierCurveTo(w * .7, -3, w * .82, -h * .5, w * .7, -h * .7); c.bezierCurveTo(w * .98, -h * .4, w * .9, -2, w * .9, -2); c.closePath(); paint(c, '#e2ecff', 0);
  if (k < .5) { c.save(); c.globalAlpha *= .6 + .4 * Math.sin(t * 3 + o.ph); c.translate(-w * .35, -h * .62); sparklePath(c, 6); paint(c, '#bfe3ff', 0); c.restore(); }
}

function drawPine(c, snow) {
  box(c, -5, -12, 10, 12, 2, '#9a6a4a', 3);
  [[-26, -10, -48], [-21, -34, -68], [-15, -56, -86]].forEach(r => shape(c, [[r[0], r[1]], [0, r[2]], [-r[0], r[1]]], '#62b991', 3));
  if (snow) { shape(c, [[-9, -70], [0, -86], [9, -70], [3, -74], [-3, -70]], '#fff', 0); oval(c, -13, -37, 6, 3, '#fff', 0); oval(c, 12, -15, 7, 3, '#fff', 0); }
}

/* Une maison sous la neige. o.col : le mur ; o.lit : de 0 (endormie) à 1 (fenêtres allumées). Le haut de la cheminée est en (20, -100). */
function drawHouse(c, t, o) {
  const lit = o.lit || 0;
  box(c, 12, -97, 16, 34, 2, '#d47a7a', 3);
  box(c, -34, -52, 68, 52, 4, o.col, 3);
  shape(c, [[-44, -50], [0, -88], [44, -50]], '#9a6fd0', 3);
  c.beginPath(); c.moveTo(-43, -51); c.lineTo(0, -88); c.lineTo(43, -51); rope(c, '#fff', 7);
  box(c, 8.5, -103, 23, 9, 4, '#fff', 3);
  for (const x of [-27, 12]) {
    if (lit > 0) { c.save(); c.globalAlpha *= lit * .35; oval(c, x + 7.5, -34.5, 15, 15, K.sun, 0); c.restore(); }
    box(c, x, -42, 15, 15, 3, lit > .5 ? K.sun : '#6a66a3', 3);
    c.beginPath(); c.moveTo(x + 7.5, -42); c.lineTo(x + 7.5, -27); c.moveTo(x, -34.5); c.lineTo(x + 15, -34.5); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  }
  box(c, -8, -25, 16, 25, 7, K.wood, 3); oval(c, 4, -11, 1.6, 1.6, K.sun, 0);
  c.beginPath(); c.arc(0, -17, 5, 0, TAU); c.lineWidth = 3; c.strokeStyle = '#62b991'; c.stroke(); oval(c, 0, -12, 2, 2, K.red, 0);
}

/* ---------- les reines ---------- */
const GEMS = ['#f0566e', '#5fb0f5', '#5fd09a', '#ffb845', '#b98af0'];
const ROSE = { skin: '#ffd9c2', hair: '#b06a4f', dress: '#ff8fb5', trim: '#ffd0e0', motif: 'fleur' };
const LUNE = { skin: '#c98d6b', hair: '#e9e4ff', dress: '#5b4bb0', trim: '#9d8cf0', motif: 'etoile', crest: true };

function drawGem(c, i) {
  const col = GEMS[i % 5];
  if (i % 5 === 0) { heartPath(c, 10); paint(c, col, 2.6); }
  else if (i % 5 === 1) oval(c, 0, 0, 10, 10, col, 2.6);
  else if (i % 5 === 2) box(c, -9, -9, 18, 18, 5, col, 2.6);
  else if (i % 5 === 3) { c.beginPath(); c.moveTo(0, -12); c.bezierCurveTo(10, -1, 10, 10, 0, 10); c.bezierCurveTo(-10, 10, -10, -1, 0, -12); paint(c, col, 2.6); }
  else shape(c, [[0, -12], [10, 0], [0, 12], [-10, 0]], col, 2.6);
  oval(c, -3, -3, 3, 2, 'rgba(255,255,255,.75)', 0, -.6);
}
/* o.gems : tableau de 5 booléens (bijoux retrouvés) ; absent = couronne complète. */
function drawCrown(c, o) {
  shape(c, [[-18, 0], [-21, -14], [-13.5, -7], [-9, -17], [-4.5, -7], [0, -20], [4.5, -7], [9, -17], [13.5, -7], [21, -14], [18, 0]], K.gold, 3);
  [[-21, -15], [-9, -18], [0, -21], [9, -18], [21, -15]].forEach((p, i) => {
    const on = !o.gems || o.gems[i];
    oval(c, p[0], p[1], 3.8, 3.8, on ? (o.crest ? '#fff' : GEMS[i]) : '#d9a93a', 2.2);
    if (on) oval(c, p[0] - 1, p[1] - 1.2, 1.2, 1.2, 'rgba(255,255,255,.85)', 0);
  });
}
function drawQueen(c, t, o) {
  const happy = o.mood === 'happy', sad = o.mood === 'sad', br = Math.sin(t * 2 + 1) * 1;
  c.beginPath(); c.moveTo(-23, -94); c.bezierCurveTo(-42, -72, -36, -44, -31, -32); c.lineTo(31, -32); c.bezierCurveTo(36, -44, 42, -72, 23, -94); c.closePath(); paint(c, o.hair, 3);
  const gown = () => { c.beginPath(); c.moveTo(-11, -60); c.bezierCurveTo(-16, -36, -41, -22, -41, -4); c.quadraticCurveTo(0, 7, 41, -4); c.bezierCurveTo(41, -22, 16, -36, 11, -60); c.closePath(); };
  gown(); paint(c, o.dress, 0);
  c.save(); gown(); c.clip(); c.beginPath(); c.moveTo(-46, -13); c.quadraticCurveTo(0, -3, 46, -13); c.lineTo(46, 10); c.lineTo(-46, 10); c.closePath(); paint(c, o.trim, 0); c.restore();
  gown(); paint(c, null, 3);
  c.beginPath(); c.moveTo(-36, -19); c.quadraticCurveTo(0, -9, 36, -19); seam(c);
  [[-18, -30], [0, -34], [18, -30]].forEach((p, i) => {
    c.save(); c.translate(p[0], p[1]);
    if (o.motif === 'etoile') { starPath(c, 5, 2.3, -PI / 2 + i); paint(c, K.sun, 0); } else { for (let j = 0; j < 5; j++) oval(c, Math.cos(j * TAU / 5) * 3.4, Math.sin(j * TAU / 5) * 3.4, 2.6, 2.6, '#fff0f5', 0); oval(c, 0, 0, 2, 2, K.sun, 0); }
    c.restore();
  });
  for (const s of [-1, 1]) { c.save(); c.translate(s * 11, -58); c.rotate(-s * (happy ? 2.2 + Math.sin(t * 11) * .2 : .6)); oval(c, 0, 11, 4.6, 13, o.skin, 3); c.restore(); }
  box(c, -12, -65, 24, 17, 7, o.trim, 3);
  c.save(); c.translate(0, -84 + br); if (happy) c.rotate(Math.sin(t * 6) * .06);
  oval(c, 0, 0, 21, 20, o.skin, 3);
  c.beginPath(); c.moveTo(-21, -1); c.bezierCurveTo(-25, -27, 25, -27, 21, -1); c.bezierCurveTo(15, -12, 6, -15, 0, -12); c.bezierCurveTo(-6, -15, -15, -12, -21, -1); paint(c, o.hair, 3);
  const mode = happy ? 'happy' : blinks(t, o.crest ? 5 : 3) ? 'blink' : '';
  eyes(c, 0, 2, 9, 3.8, mode);
  if (!mode) { c.strokeStyle = INK; c.lineWidth = 1.6; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 12, -1); c.lineTo(s * 15.5, -3.5); c.stroke(); } }
  if (sad) { c.strokeStyle = INK; c.lineWidth = 1.8; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 5, -6.5); c.lineTo(s * 12, -4.5); c.stroke(); } oval(c, -12, 9, 2, 3, '#8fd0ff', 1.4); }
  cheeks(c, 0, 8, 13, 4.2); smile(c, 0, sad ? 11 : 12, 4.5, happy ? 'open' : sad ? 'sad' : '');
  c.translate(0, -19); drawCrown(c, o);
  if (o.crest) { c.save(); c.translate(0, -30); c.scale(.3, .3); moonPath(c, 22); paint(c, K.sun, 6); c.restore(); }
  c.restore();
}

/* ---------- le jardin : fleurs, bijoux, petites bêtes ---------- */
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

/* ---------- le château ---------- */
function drawCastle(c, t, o) {
  const P = o && o.sleep ? { wall: '#e2dcee', wall2: '#d5cde6', roofA: '#b8add3', roofB: '#aa9fc9', door: '#a59bbf', win: '#948bb5', flag: '#b8add3' }
    : { wall: '#fff3f7', wall2: '#ffe3ec', roofA: '#ff8fb5', roofB: '#b98af0', door: K.wood, win: K.sun, flag: K.sun };
  for (const s of [-1, 1]) {
    box(c, s * 58 - 17, -92, 34, 92, 4, P.wall2, 3); shape(c, [[s * 58 - 23, -90], [s * 58, -136], [s * 58 + 23, -90]], P.roofB, 3);
    box(c, s * 58 - 6, -74, 12, 18, 6, P.win, 3);
  }
  c.beginPath(); c.moveTo(0, -174); c.lineTo(0, -196); rope(c, INK, .5);
  const fw = Math.sin(t * 5) * 2; shape(c, [[0, -196], [18, -190 + fw], [0, -183]], P.flag, 2.6);
  box(c, -20, -130, 40, 72, 4, P.wall, 3); shape(c, [[-27, -127], [0, -176], [27, -127]], P.roofA, 3); box(c, -7, -114, 14, 20, 7, P.win, 3);
  for (let i = 0; i < 5; i++) box(c, -44 + i * 19.25, -77, 11, 14, 2, P.wall, 3);
  box(c, -44, -66, 88, 66, 4, P.wall, 3);
  c.beginPath(); c.moveTo(-38, -58); c.lineTo(38, -58); seam(c, 'rgba(90,45,92,.25)', 1.6);
  c.beginPath(); c.moveTo(-15, 0); c.lineTo(-15, -27); c.arc(0, -27, 15, PI, 0); c.lineTo(15, 0); c.closePath(); paint(c, P.door, 3);
  c.save(); c.translate(0, -24); heartPath(c, 5); paint(c, o && o.sleep ? '#c9c0de' : K.berry, 0); c.restore();
  for (const s of [-1, 1]) box(c, s * 29 - 5, -46, 10, 14, 5, P.win, 3);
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
  if (kind === 'home') { shape(c, [[-r * .62, -r * .05], [0, -r * .62], [r * .62, -r * .05]], K.berry, 2.6); box(c, -r * .42, -r * .08, r * .84, r * .56, r * .08, '#fff', 2.6); box(c, -r * .12, r * .14, r * .24, r * .34, r * .06, K.wood, 2); }
  else if (kind === 'music') { c.beginPath(); c.moveTo(-r * .2, r * .3); c.lineTo(-r * .2, -r * .42); c.lineTo(r * .36, -r * .54); c.lineTo(r * .36, r * .18); c.lineWidth = r * .13; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(); oval(c, -r * .36, r * .32, r * .2, r * .15, K.berry, 2.4, -.3); oval(c, r * .2, r * .2, r * .2, r * .15, K.berry, 2.4, -.3); }
  else if (kind === 'voice') { box(c, -r * .52, -r * .46, r * 1.04, r * .72, r * .26, K.mint, 2.6); shape(c, [[-r * .2, r * .22], [-r * .28, r * .54], [r * .06, r * .24]], K.mint, 2.6); box(c, -r * .26, r * .12, r * .36, r * .12, 0, K.mint, 0); for (const dx of [-.24, 0, .24]) oval(c, r * dx, -r * .1, r * .07, r * .07, INK, 0); }
  if (off) { c.beginPath(); c.moveTo(-r * .58, r * .58); c.lineTo(r * .58, -r * .58); c.lineCap = 'round'; c.lineWidth = r * .3; c.strokeStyle = K.cream; c.stroke(); c.lineWidth = r * .14; c.strokeStyle = K.red; c.stroke(); }
}
function drawToken(c, kind, i) {
  if (kind === 'gift') { c.translate(0, 9); c.scale(.5, .5); drawGift(c, i); }
  else if (kind === 'gem') { c.scale(.82, .82); drawGem(c, i); }
  else if (kind === 'heart') { heartPath(c, 8.5); paint(c, K.berry, 2.4); }
  else if (kind === 'house') { shape(c, [[-10, -1], [0, -10], [10, -1]], '#9a6fd0', 2.4); box(c, -7.5, -1, 15, 10, 2, K.sun, 2.4); }
  else if (kind === 'paw') { oval(c, 0, 3, 6.5, 5.5, '#c48f63', 2.2); for (const p of [[-7, -3], [0, -6.5], [7, -3]]) oval(c, p[0], p[1], 2.8, 3.2, '#c48f63', 2.2); }
  else if (kind === 'ball') { oval(c, 0, 0, 9, 9, '#ff8fb5', 2.4); starPath(c, 4.6, 2.2, -PI / 2); c.fillStyle = '#fff'; c.fill(); }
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
