'use strict';
/* Tous les dessins du jeu, tracés au canvas (aucune image) : style papier découpé, aplats vifs et gros contour encre. */
const TAU = Math.PI * 2;
const INK = '#2b1b3d';

const THEMES = {
  garden: { grass: '#62c63f', grassHi: '#93e466', soil: '#c2793d', soilDark: '#a9652f', water: '#49b5ea', plank: '#eeb061', plankDark: '#c98a3f' },
  forest: { grass: '#2fae7c', grassHi: '#63d6a2', soil: '#8a5648', soilDark: '#6f4238', water: '#3fa7d6', plank: '#ff8757', plankDark: '#e2633a' },
  roofs: { grass: '#f6e6c4', grassHi: '#fff6dd', soil: '#1f8a9c', soilDark: '#176f80', water: null, plank: '#ffa23f', plankDark: '#e07d1f' },
};

/* ---------- outils ---------- */
function mod(a, n) { return ((a % n) + n) % n; }
function hash2(a, b) { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function paint(c, fill, lw) { c.fillStyle = fill; c.fill(); if (lw !== 0) { c.lineWidth = lw || 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } }
function rrect(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function ellipse(c, x, y, rx, ry, fill, lw) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); paint(c, fill, lw); }
function disc(c, x, y, r, fill, lw) { c.beginPath(); c.arc(x, y, Math.max(.1, r), 0, TAU); paint(c, fill, lw); }
function starPath(c, x, y, R, r, n, rot) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, d = i % 2 ? r : R, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); }
function heartPath(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .95); c.bezierCurveTo(x - s * 1.55, y - s * .05, x - s * .8, y - s * 1.15, x, y - s * .35); c.bezierCurveTo(x + s * .8, y - s * 1.15, x + s * 1.55, y - s * .05, x, y + s * .95); c.closePath(); }

/* ---------- Tissou, le héros ---------- */
/* h : { x, y (pieds), face, vx, vy, ground, moving, walk, sx, sy, power, mood ('', 'ouch', 'dizzy', 'yay'), blink } */
function drawHero(c, h, t) {
  const face = h.face || 1, by = -29, mood = h.mood || '';
  c.save();
  c.translate(h.x, h.y); c.scale(h.sx || 1, h.sy || 1);
  c.lineCap = 'round'; c.lineJoin = 'round';
  // aura arc-en-ciel du champignon magique
  if (h.power > 0) {
    c.globalAlpha = h.power < 2 && Math.sin(t * 22) < 0 ? .3 : .95; c.lineWidth = 5;
    for (let i = 0; i < 2; i++) { c.strokeStyle = 'hsl(' + ((t * 260 + i * 130) % 360) + ' 95% 62%)'; c.beginPath(); c.arc(0, by, 35 + i * 7 + Math.sin(t * 9 + i) * 2, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
  }
  // les huit pattes, avec leurs petites bottes jaunes
  const air = !h.ground;
  for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 4; k++) {
    const ph = (h.walk || 0) + k * 1.7 + (s > 0 ? Math.PI : 0);
    const hipX = s * (11 + k * 2.4), hipY = by + 5 + k * 1.6;
    let fx = s * (18 + k * 6.6), fy = 0;
    if (air) { fx = s * (25 + k * 4.5); fy = by + 20 - k * 10 + (h.vy < 0 ? 5 : -5); }
    else if (h.moving) { fx += Math.sin(ph) * 5; fy = -Math.max(0, Math.cos(ph)) * 6; }
    const kx = (hipX + fx) / 2 + s * 6, ky = Math.min(hipY, fy) - 13 + k * 1.2;
    c.beginPath(); c.moveTo(hipX, hipY); c.quadraticCurveTo(kx, ky, fx, fy - 3);
    c.lineWidth = 7.5; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 3.5; c.strokeStyle = '#5b33c4'; c.stroke();
    ellipse(c, fx + s * 1.5, fy - 3.5, 4.8, 3.8, '#ffc934', 2.2);
  }
  // les deux pans du foulard, qui flottent derrière
  const wv = Math.sin(t * 9 + h.x * .05) * 4, sp = Math.min(1, Math.abs(h.vx || 0) / 250);
  const kx0 = -face * 19, ky0 = by + 13;
  for (let i = 0; i < 2; i++) {
    const len = 20 + i * 6 + sp * 8, dy = (i ? 9 : -2) + wv * (i ? 1 : -1) - sp * 4;
    c.beginPath(); c.moveTo(kx0, ky0 - 4); c.quadraticCurveTo(kx0 - face * len * .5, ky0 + dy - 8, kx0 - face * len, ky0 + dy);
    c.lineTo(kx0 - face * (len - 3), ky0 + dy + 8); c.quadraticCurveTo(kx0 - face * len * .5, ky0 + dy + 2, kx0, ky0 + 5); c.closePath(); paint(c, '#ffc934', 2.5);
  }
  // le corps tout rond
  ellipse(c, 0, by, 24, 23, '#8a4be8', 0);
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(-8, by - 11, 10, 6, -.5, 0, TAU); c.fill();
  // le foulard jaune noué autour du cou
  c.save(); c.beginPath(); c.ellipse(0, by, 24, 23, 0, 0, TAU); c.clip();
  c.beginPath(); c.moveTo(-26, by + 9); c.quadraticCurveTo(0, by + 22, 26, by + 9); c.lineTo(26, by + 30); c.lineTo(-26, by + 30); c.closePath(); c.fillStyle = '#ffc934'; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(-26, by + 9); c.quadraticCurveTo(0, by + 22, 26, by + 9); c.stroke();
  c.restore();
  c.beginPath(); c.ellipse(0, by, 24, 23, 0, 0, TAU); c.lineWidth = 3.2; c.strokeStyle = INK; c.stroke();
  ellipse(c, -face * 20, by + 12, 5, 4.5, '#ffb300', 2.2);
  // la petite mèche
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.moveTo(-3, by - 22); c.quadraticCurveTo(-8, by - 32, -3, by - 34); c.moveTo(1, by - 23); c.quadraticCurveTo(2, by - 35, 8, by - 35); c.stroke();
  // les joues
  const ex = face * 4, ey = by - 5;
  c.fillStyle = 'rgba(255,120,165,.6)';
  c.beginPath(); c.ellipse(ex * .5 - 15, by + 4, 4, 2.6, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(ex * .5 + 15, by + 4, 4, 2.6, 0, 0, TAU); c.fill();
  // les yeux
  for (let s = -1; s <= 1; s += 2) {
    const x = ex + s * 9.5;
    c.lineWidth = 3; c.strokeStyle = INK;
    if (mood === 'ouch') { c.beginPath(); c.moveTo(x + s * 5, ey - 5); c.lineTo(x - s * 3, ey); c.lineTo(x + s * 5, ey + 5); c.stroke(); }
    else if (mood === 'dizzy') { c.beginPath(); c.arc(x, ey, 6, t * 9, t * 9 + 4.6); c.stroke(); c.beginPath(); c.arc(x, ey, 2.4, t * 9 + 3, t * 9 + 7.6); c.stroke(); }
    else if (mood === 'yay') { c.beginPath(); c.arc(x, ey + 3, 6, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); }
    else if (h.blink) { c.beginPath(); c.moveTo(x - 6, ey + 1); c.lineTo(x + 6, ey + 1); c.stroke(); }
    else {
      ellipse(c, x, ey, 8, 9.5, '#fff', 2.6);
      const px = x + face * 2.4, py = ey + Math.max(-2.5, Math.min(2.5, (h.vy || 0) / 400));
      disc(c, px, py, 4, INK, 0); disc(c, px + 1.3, py - 1.5, 1.4, '#fff', 0);
    }
  }
  // la bouche
  c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath();
  if (mood === 'ouch' || mood === 'dizzy') { c.ellipse(ex, by + 8, 3.2, 4, 0, 0, TAU); c.fillStyle = '#5a1f3a'; c.fill(); c.stroke(); }
  else if (mood === 'yay') { c.arc(ex, by + 4.5, 7, .08 * Math.PI, .92 * Math.PI); c.closePath(); c.fillStyle = '#ff6b8f'; c.fill(); c.stroke(); }
  else { c.arc(ex, by + 3.5, 5.5, .15 * Math.PI, .85 * Math.PI); c.stroke(); }
  c.restore();
}

/* ---------- les petits méchants ---------- */
function drawCocoon(c, e, t) {
  c.save(); c.rotate(Math.sin(t * 6 + e.seed) * .07 * (1 + (e.wob || 0) * 4));
  ellipse(c, 0, 0, 19, 22, '#f7f4ff', 3);
  c.save(); c.beginPath(); c.ellipse(0, 0, 18, 21, 0, 0, TAU); c.clip();
  c.strokeStyle = '#c9c3e6'; c.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(-20, i * 8 + 3); c.quadraticCurveTo(0, i * 8 - 4, 20, i * 8 + 4); c.stroke(); }
  c.restore();
  for (let s = -1; s <= 1; s += 2) { disc(c, s * 6, -4, 3.6, INK, 0); disc(c, s * 6 + 1, -5.2, 1.2, '#fff', 0); c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(s * 10, -11); c.lineTo(s * 2.5, -8.5); c.stroke(); }
  c.restore();
}
function grumpFace(c, d, by, angry) {
  for (let s = -1; s <= 1; s += 2) {
    const x = d * 3 + s * 7;
    ellipse(c, x, by - 1, 5.2, 6, '#fff', 2.2); disc(c, x + d * 1.6, by, 2.6, INK, 0);
    c.lineWidth = 3.2; c.strokeStyle = INK; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * 6.5, by - 12 - (angry ? 1.5 : 0)); c.lineTo(x - s * 5, by - 6.5); c.stroke();
  }
}
/* Le grognon : une boule orange toute hérissée, qui trottine. e.y = le sol sous ses pieds. */
function drawGrump(c, e, t) {
  c.save(); c.translate(e.x, e.y);
  if (e.state === 'wrap') { c.translate(0, -22); drawCocoon(c, e, t); c.restore(); return; }
  if (e.state === 'squash') c.scale(1.35, .3);
  const r = 18, by = -r - 5, st = Math.sin(e.walk * 2), d = e.dir || 1;
  ellipse(c, -8 + st * 3, -3, 6.5, 4.2, '#b5321f', 2.4); ellipse(c, 8 - st * 3, -3, 6.5, 4.2, '#b5321f', 2.4);
  c.beginPath(); const n = 13;
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * TAU + Math.sin(t * 2 + e.seed) * .06, rad = i % 2 ? r + 6.5 + (e.angry ? 2.5 : 0) : r;
    const px = Math.cos(a) * rad, py = by + Math.sin(a) * rad * .95; if (i) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath(); paint(c, e.angry ? '#ff5a3c' : '#ff7d4f', 3);
  grumpFace(c, d, by, e.angry);
  c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath();
  if (e.angry) { c.moveTo(d * 3 - 6, by + 10); c.lineTo(d * 3 - 3, by + 7.5); c.lineTo(d * 3, by + 10); c.lineTo(d * 3 + 3, by + 7.5); c.lineTo(d * 3 + 6, by + 10); }
  else c.arc(d * 3, by + 12.5, 5, Math.PI * 1.15, Math.PI * 1.85);
  c.stroke();
  c.restore();
}
/* Le zinzin : un moustique turquoise qui vole. e.y = 20 sous son centre (pour s'aligner sur les marcheurs). */
function drawBuzz(c, e, t) {
  c.save(); c.translate(e.x, e.y - 20);
  if (e.state === 'wrap') {
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -1500); c.stroke();
    drawCocoon(c, e, t); c.restore(); return;
  }
  if (e.state === 'squash') c.scale(1.3, .35);
  const d = e.dir || 1, fl = Math.sin(t * 42 + e.seed) * .5 + .5;
  c.lineWidth = 2; c.strokeStyle = INK;
  for (let s = -1; s <= 1; s += 2) { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(s * 7 - d * 3, -16, 6 + fl * 3, 13, s * (.45 + fl * .5), 0, TAU); c.fill(); c.stroke(); }
  // le nez pointu
  c.beginPath(); c.moveTo(d * 13, -1); c.lineTo(d * 31, 5); c.lineTo(d * 13, 8); c.closePath(); paint(c, '#ffb13d', 2.4);
  ellipse(c, 0, 0, 17, 15, '#22c1d6', 0);
  c.save(); c.beginPath(); c.ellipse(0, 0, 17, 15, 0, 0, TAU); c.clip(); c.fillStyle = '#1593a8'; c.fillRect(-d * 4 - 3, -16, 6, 32); c.fillRect(-d * 14 - 3, -16, 6, 32); c.restore();
  c.beginPath(); c.ellipse(0, 0, 17, 15, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  grumpFace(c, d * 1.6, 0, e.angry);
  c.restore();
}

/* ---------- les choses à attraper ---------- */
/* (x, y) = le centre de l'objet ; s = taille. */
function drawCoin(c, x, y, t, s) {
  const w = Math.max(.2, Math.abs(Math.cos(t * 4)));
  c.save(); c.translate(x, y); c.scale(s || 1, s || 1);
  ellipse(c, 0, 0, 15 * w, 15, '#ffc934', 3);
  ellipse(c, 0, 0, 10.5 * w, 10.5, '#ffe58a', 0);
  if (w > .45) { c.save(); c.scale(w, 1); starPath(c, 0, .5, 6.8, 3.1, 5, -Math.PI / 2); c.fillStyle = '#f09a1a'; c.fill(); c.restore(); }
  c.restore();
}
function drawMush(c, x, y, t, s, plain) {
  c.save(); c.translate(x, y); c.scale(s || 1, s || 1);
  if (!plain) {
    const g = c.createRadialGradient(0, -2, 4, 0, -2, 36); g.addColorStop(0, 'rgba(255,244,160,.7)'); g.addColorStop(1, 'rgba(255,244,160,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -2, 36, 0, TAU); c.fill();
    c.translate(0, Math.sin(t * 3 + x) * 1.5);
  }
  rrect(c, -8, -3, 16, 21, 7); paint(c, '#fff3d6', 3);
  c.beginPath(); c.moveTo(-21, 2); c.bezierCurveTo(-23, -27, 23, -27, 21, 2); c.quadraticCurveTo(0, 9, -21, 2); c.closePath(); paint(c, '#f23fa8', 3);
  c.fillStyle = '#ffe14a';
  starPath(c, -9, -6, 4.6, 2, 5, -Math.PI / 2 + t); c.fill(); starPath(c, 7, -10, 5.6, 2.4, 5, -Math.PI / 2 - t); c.fill(); starPath(c, 11, 0, 3.2, 1.4, 5, 0); c.fill();
  if (!plain) { // petits éclats
    c.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * 2.1, k = .5 + .5 * Math.sin(t * 5 + i * 2); starPath(c, Math.cos(a) * 27, -4 + Math.sin(a) * 20, 4.5 * k, 1.4 * k, 4, 0); c.fill(); }
  }
  c.restore();
}
const PETALS = ['#ffffff', '#ff9d3b', '#6fb8ff', '#c79bff', '#ffe14a'];
function drawFlowerHead(c, x, y, s, col, rot) {
  c.save(); c.translate(x, y); c.scale(s || 1, s || 1); c.rotate(rot || 0);
  for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); ellipse(c, 0, -10.5, 6.2, 8.4, col, 2.4); c.restore(); }
  disc(c, 0, 0, 6.4, col === '#ffe14a' ? '#ff9d3b' : '#ffd23f', 2.4);
  c.restore();
}
/* (x, y) = le pied de la fleur ; pot = vrai sur les toits. */
function drawFlower(c, x, y, t, col, pot) {
  const sw = Math.sin(t * 1.8 + x) * 3, base = pot ? y - 18 : y;
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + sw * .4, base - 16, x + sw, y - 34);
  c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#3fae4a'; c.stroke();
  c.save(); c.translate(x + sw * .3, base - 10); c.rotate(-.6); ellipse(c, -7, 0, 7.5, 3.6, '#4cc257', 2.2); c.restore();
  c.save(); c.translate(x + sw * .3, base - 14); c.rotate(.6); ellipse(c, 7, 0, 7.5, 3.6, '#4cc257', 2.2); c.restore();
  if (pot) { c.beginPath(); c.moveTo(x - 13, y - 20); c.lineTo(x + 13, y - 20); c.lineTo(x + 9, y); c.lineTo(x - 9, y); c.closePath(); paint(c, '#e2633a', 3); rrect(c, x - 15, y - 24, 30, 7, 3); paint(c, '#f08257', 2.6); }
  drawFlowerHead(c, x + sw, y - 36, 1, col, sw * .03);
}
/* Le gros caca : (x, y) = le milieu de sa base. plain = sans mouches ni odeur (pour le compteur). */
function drawPoop(c, x, y, t, s, plain) {
  c.save(); c.translate(x, y); c.scale(s || 1, s || 1);
  const wob = plain ? 0 : Math.sin(t * 4 + x) * .8;
  if (!plain) {
    c.strokeStyle = 'rgba(120,190,60,.9)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = -1; i <= 1; i += 2) { const o = (t * 14 + i * 5) % 16; c.globalAlpha = 1 - o / 16; c.beginPath(); c.moveTo(i * 13, -44 - o); c.quadraticCurveTo(i * 13 + 5, -49 - o, i * 13, -54 - o); c.quadraticCurveTo(i * 13 - 5, -59 - o, i * 13, -64 - o); c.stroke(); }
    c.globalAlpha = 1;
  }
  ellipse(c, 0, -9, 22, 10, '#8b5a2b', 3);
  ellipse(c, wob, -20, 16, 9, '#99642f', 3);
  ellipse(c, wob * 1.6, -30, 10, 7.5, '#a9713a', 3);
  c.beginPath(); c.moveTo(wob * 1.6 - 4, -35); c.quadraticCurveTo(wob * 2, -46, wob * 2 + 7, -41); c.quadraticCurveTo(wob * 2 + 3, -38, wob * 1.6 + 5, -34); c.closePath(); paint(c, '#a9713a', 2.6);
  c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-9, -12, 6, 2.6, -.2, 0, TAU); c.fill();
  // deux gros yeux ronds et un sourire
  for (let i = -1; i <= 1; i += 2) { disc(c, i * 6 + wob, -20, 4.6, '#fff', 2); disc(c, i * 6 + wob + .8, -19.5, 2, INK, 0); }
  c.lineWidth = 2.4; c.strokeStyle = INK; c.lineCap = 'round'; c.beginPath(); c.arc(0, -11, 5.5, .15 * Math.PI, .85 * Math.PI); c.stroke();
  if (!plain) { // les mouches
    for (let i = 0; i < 2; i++) {
      const a = t * (3.2 + i) + i * 3, fx = Math.cos(a) * (26 + i * 5), fy = -36 + Math.sin(a * 1.7) * 12;
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(fx - 2.5, fy - 2.5, 3.2, 2, -.6, 0, TAU); c.fill(); c.beginPath(); c.ellipse(fx + 2.5, fy - 2.5, 3.2, 2, .6, 0, TAU); c.fill();
      disc(c, fx, fy, 2.4, INK, 0);
    }
  }
  c.restore();
}
function drawHeart(c, x, y, t, s) {
  const k = (s || 1) * (1 + Math.sin(t * 5) * .06);
  c.save(); c.translate(x, y); c.scale(k, k);
  heartPath(c, 0, 0, 13); paint(c, '#ff4d6d', 3);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-6, -5, 3.6, 2.4, -.6, 0, TAU); c.fill();
  c.restore();
}
/* Petite image d'un objet, pour les compteurs et les bulles. */
function drawIcon(c, type, x, y, s) {
  if (type === 'coin') drawCoin(c, x, y, 0, s);
  else if (type === 'mush') drawMush(c, x, y + 2 * s, 0, s * .82, true);
  else if (type === 'flower') drawFlowerHead(c, x, y, s * .86, '#ffffff', 0);
  else if (type === 'poop') drawPoop(c, x, y + 15 * s, 0, s * .74, true);
  else if (type === 'heart') drawHeart(c, x, y + 1 * s, 0, s * .95);
}

/* ---------- l'escabeau ---------- */
function drawLadder(c, lad, t, ready, noStar) {
  const x = lad.x, y = lad.y, R = LADDER, topY = y - R.rise * (R.steps + 1), tx = x + R.topX;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const steel = '#dfe5f0', steelD = '#aeb8cc', tread = '#ff8a3c';
  const rail = (x0, y0, x1, y1, w, col) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w + 5.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  // pieds arrière et entretoise
  rail(tx + R.topW - 58, topY + 8, tx + R.topW + 24, y - 5, 7, steelD);
  rail(tx + R.topW - 6, topY + 8, tx + R.topW + 78, y - 5, 8, steelD);
  rail(x + 84, y - 78, tx + R.topW + 44, y - 78, 4.5, steelD);
  // arceau de sécurité
  c.beginPath(); c.moveTo(tx + R.topW - 44, topY + 4); c.lineTo(tx + R.topW - 44, topY - 40); c.arcTo(tx + R.topW - 44, topY - 58, tx + R.topW - 26, topY - 58, 16); c.arcTo(tx + R.topW - 6, topY - 58, tx + R.topW - 6, topY - 40, 16); c.lineTo(tx + R.topW - 6, topY + 4);
  c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5.5; c.strokeStyle = steel; c.stroke();
  // les deux montants avant
  rail(x + 6, y - 5, tx + 6, topY + 8, 8, steel);
  rail(x + 62, y - 5, tx + 62, topY + 8, 8, steel);
  // patins
  for (const fx of [x + 6, x + 62, tx + R.topW + 24, tx + R.topW + 78]) ellipse(c, fx, y - 3, 8, 4.5, INK, 0);
  // marches et plateau
  for (let k = 1; k <= R.steps; k++) { rrect(c, x + R.run * k - 8, y - R.rise * k, R.stepW + 4, 11, 5); paint(c, tread, 3); }
  rrect(c, tx - 6, topY, R.topW + 12, 14, 6); paint(c, tread, 3);
  c.fillStyle = 'rgba(255,255,255,.35)'; rrect(c, tx, topY + 3, R.topW, 3.5, 2); c.fill();
  // l'étoile au-dessus : grise tant qu'il manque des choses, dorée quand tout est trouvé
  const sx = tx + R.topW / 2 - 14, sy = topY - 104 + Math.sin(t * 3) * 6;
  if (ready) {
    const g = c.createRadialGradient(sx, sy, 6, sx, sy, 62); g.addColorStop(0, 'rgba(255,240,140,.85)'); g.addColorStop(1, 'rgba(255,240,140,0)'); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 62, 0, TAU); c.fill();
    c.save(); c.translate(sx, sy); c.rotate(t * .8); c.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(-3, -34); c.lineTo(0, -48 - Math.sin(t * 6 + i) * 5); c.lineTo(3, -34); c.closePath(); c.fill(); }
    c.restore();
    starPath(c, sx, sy, 27, 12.5, 5, -Math.PI / 2 + Math.sin(t * 2) * .15); paint(c, '#ffd23f', 3.5);
  } else if (!noStar) {
    c.save(); c.setLineDash([7, 7]); starPath(c, sx, sy, 22, 10, 5, -Math.PI / 2); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore();
  }
}

/* ---------- le terrain ---------- */
function drawSolid(c, s, theme, x0, x1, idx, t) {
  const T = THEMES[theme], a = Math.max(s.x, x0), b = Math.min(s.x + s.w, x1);
  if (b <= a) return;
  if (theme === 'roofs') { drawBuilding(c, s, a, b, idx); return; }
  c.fillStyle = T.soil; c.fillRect(s.x, s.y, s.w, s.h);
  // cailloux et mottes dans la terre
  c.fillStyle = T.soilDark;
  const depth = Math.min(s.h, 420);
  for (let i = Math.floor(a / 70); i <= Math.floor(b / 70); i++) {
    const px = i * 70 + hash2(i, 11) * 50, py = s.y + 36 + hash2(i, 23) * (depth - 44);
    if (px < s.x + 10 || px > s.x + s.w - 10 || py > s.y + s.h - 8) continue;
    c.beginPath(); c.ellipse(px, py, 7 + hash2(i, 5) * 9, 4 + hash2(i, 9) * 4, 0, 0, TAU); c.fill();
  }
  // l'herbe et ses festons
  const g0 = Math.floor((a - s.x) / 26) * 26 + s.x, g1 = Math.min(s.x + s.w, b + 26);
  c.fillStyle = T.grass; c.beginPath(); c.moveTo(g0, s.y); c.lineTo(g1, s.y); c.lineTo(g1, s.y + 14);
  for (let gx = g1; gx > g0; gx -= 26) { const nx = Math.max(g0, gx - 26); c.quadraticCurveTo((gx + nx) / 2, s.y + 30, nx, s.y + 14); }
  c.closePath(); c.fill();
  c.fillStyle = T.grassHi; c.fillRect(Math.max(s.x, a), s.y, b - Math.max(s.x, a), 5);
  // contour
  c.lineWidth = 3.5; c.strokeStyle = INK; c.lineJoin = 'round'; c.beginPath();
  c.moveTo(s.x, s.y + Math.min(s.h, 1200)); c.lineTo(s.x, s.y); c.lineTo(s.x + s.w, s.y); c.lineTo(s.x + s.w, s.y + Math.min(s.h, 1200)); c.stroke();
}
const FACADES = [['#1f8a9c', '#156878'], ['#2b78c2', '#1d5a96'], ['#23a08a', '#187a69'], ['#3b6fd1', '#2a52a3']];
function drawBuilding(c, s, a, b, idx) {
  const F = FACADES[idx % FACADES.length];
  c.fillStyle = F[0]; c.fillRect(s.x, s.y, s.w, s.h);
  // fenêtres, certaines allumées
  const c0 = Math.max(0, Math.floor((a - s.x - 30) / 58)), c1 = Math.floor((b - s.x - 30) / 58);
  for (let i = c0; i <= c1; i++) {
    const wx = s.x + 30 + i * 58; if (wx + 30 > s.x + s.w - 16) break;
    for (let j = 0; j < 9; j++) {
      const wy = s.y + 46 + j * 66, lit = hash2(i + idx * 31, j) > .45;
      rrect(c, wx, wy, 30, 38, 5); c.fillStyle = lit ? '#ffe08a' : F[1]; c.fill();
      if (lit) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(wx + 4, wy + 4, 9, 30); }
    }
  }
  c.lineWidth = 3.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(s.x, s.y + 1200); c.lineTo(s.x, s.y); c.moveTo(s.x + s.w, s.y); c.lineTo(s.x + s.w, s.y + 1200); c.stroke();
  // la corniche du toit
  rrect(c, s.x - 7, s.y, s.w + 14, 16, 5); paint(c, '#f6e6c4', 3.5);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(Math.max(a, s.x), s.y + 3, Math.min(b, s.x + s.w) - Math.max(a, s.x), 3);
}
function drawWater(c, x0, x1, theme, t) {
  const T = THEMES[theme]; if (!T.water) return;
  c.fillStyle = T.water; c.beginPath(); c.moveTo(x0, 1400); c.lineTo(x0, 30);
  for (let x = x0; x <= x1; x += 12) c.lineTo(x, 30 + Math.sin(x * .07 + t * 3) * 3);
  c.lineTo(x1, 1400); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
  for (let x = x0 + 14; x < x1 - 20; x += 46) { const y = 44 + Math.sin(x * .3 + t * 2) * 4; c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 5, x + 16, y); }
  c.stroke();
}
/* Tiges des champignons-plateformes : dessinées avant le sol, qui cache leur pied. */
function drawPlatStem(c, p) {
  if (p.kind !== 'cap') return;
  rrect(c, p.x + p.w / 2 - 14, p.y + 12, 28, 1300, 8); paint(c, '#fbeccb', 3);
  c.fillStyle = 'rgba(180,140,90,.25)'; c.fillRect(p.x + p.w / 2 + 4, p.y + 24, 6, 1200);
}
function drawPlat(c, p, theme, t) {
  const T = THEMES[theme], k = p.kind;
  if (k === 'step' || k === 'top') return;
  if (k === 'tramp') { // la toile-trampoline, tendue entre deux piquets
    const yb = p.base, yt = p.y, sag = 5 + (p.sq || 0) * 20, xa = p.x + 6, xb = p.x + p.w - 6, mx = (xa + xb) / 2;
    rrect(c, xa - 6, yt - 6, 12, yb - yt + 6, 5); paint(c, '#c98a3f', 3); rrect(c, xb - 6, yt - 6, 12, yb - yt + 6, 5); paint(c, '#c98a3f', 3);
    c.beginPath(); c.moveTo(xa, yt); c.quadraticCurveTo(mx, yt + sag * 2, xb, yt); c.quadraticCurveTo(mx, yt + sag * 2 + 16, xa, yt); c.closePath(); paint(c, '#ffffff', 2.6);
    c.strokeStyle = '#b9b3d9'; c.lineWidth = 1.6; c.beginPath();
    for (let i = 1; i < 6; i++) { const u = i / 6, px = xa + (xb - xa) * u, top = yt + sag * 2 * 2 * u * (1 - u); c.moveTo(px, top); c.lineTo(px + (mx - px) * .12, top + 8 * 4 * u * (1 - u)); }
    c.stroke();
    return;
  }
  if (k === 'stone') { rrect(c, p.x - 5, p.y, p.w + 10, 90, 18); paint(c, '#aab1c2', 3.2); c.fillStyle = 'rgba(255,255,255,.4)'; rrect(c, p.x + 4, p.y + 5, p.w - 22, 6, 3); c.fill(); return; }
  if (k === 'cap') { // chapeau de champignon géant
    rrect(c, p.x - 12, p.y, p.w + 24, 28, 14); paint(c, T.plank, 3.4);
    c.save(); rrect(c, p.x - 12, p.y, p.w + 24, 28, 14); c.clip(); c.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < p.w / 38; i++) { c.beginPath(); c.ellipse(p.x + 14 + i * 38 + hash2(i, p.x) * 10, p.y + 9 + hash2(i, 3) * 9, 8, 5.5, 0, 0, TAU); c.fill(); }
    c.restore();
    return;
  }
  // planche suspendue à deux fils de soie
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p.x + 16, p.y + 4); c.lineTo(p.x + 16, p.y - 1500); c.moveTo(p.x + p.w - 16, p.y + 4); c.lineTo(p.x + p.w - 16, p.y - 1500); c.stroke();
  rrect(c, p.x - 3, p.y, p.w + 6, 19, 7); paint(c, T.plank, 3.2);
  c.strokeStyle = T.plankDark; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 3; i++) { const lx = p.x + 16 + i * (p.w - 50) / 2; c.moveTo(lx, p.y + 10); c.lineTo(lx + 22, p.y + 10); }
  c.stroke();
  disc(c, p.x + 16, p.y + 6, 3, '#fff', 2); disc(c, p.x + p.w - 16, p.y + 6, 3, '#fff', 2);
}

/* ---------- le décor posé sur le sol (on ne peut pas l'attraper) ---------- */
function drawDecor(c, d, theme, t) {
  const x = d.x, y = d.y + 3, s = d.s;
  if (d.k === 'bush') { const col = theme === 'forest' ? '#25956a' : '#4fb233', dark = theme === 'forest' ? '#1b7a55' : '#3d9426'; c.fillStyle = col; c.beginPath(); c.arc(x - 20 * s, y - 14 * s, 18 * s, 0, TAU); c.arc(x, y - 22 * s, 24 * s, 0, TAU); c.arc(x + 22 * s, y - 13 * s, 17 * s, 0, TAU); c.fill(); c.fillStyle = dark; c.beginPath(); c.arc(x + 6 * s, y - 8 * s, 12 * s, 0, TAU); c.fill(); }
  else if (d.k === 'rock') { c.fillStyle = theme === 'forest' ? '#7f9aa0' : '#b9b3a6'; c.beginPath(); c.ellipse(x, y - 8 * s, 20 * s, 12 * s, 0, Math.PI, 0); c.lineTo(x + 20 * s, y); c.lineTo(x - 20 * s, y); c.closePath(); c.fill(); }
  else if (d.k === 'fence') { c.fillStyle = '#fffdf5'; for (let i = 0; i < 4; i++) { const fx = x + i * 22; c.beginPath(); c.moveTo(fx, y); c.lineTo(fx, y - 34); c.lineTo(fx + 7, y - 42); c.lineTo(fx + 14, y - 34); c.lineTo(fx + 14, y); c.closePath(); c.fill(); } c.fillRect(x - 4, y - 26, 88, 6); c.fillRect(x - 4, y - 13, 88, 5); }
  else if (d.k === 'tuft') { c.strokeStyle = theme === 'forest' ? '#1f8f63' : '#3f9e2a'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(x + i * 5, y); c.quadraticCurveTo(x + i * 8, y - 10 * s, x + i * 13 + Math.sin(t * 2 + x) * 2, y - 17 * s); } c.stroke(); }
  else if (d.k === 'fern') { c.strokeStyle = '#1f8f63'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + i * 16 * s, y - 34 * s, x + i * 38 * s + Math.sin(t * 1.5 + x + i) * 2, y - 22 * s); c.stroke(); } }
  else if (d.k === 'chimney') { c.fillStyle = '#d2563f'; c.fillRect(x - 14 * s, y - 46 * s, 28 * s, 46 * s); c.fillStyle = '#a83e2b'; c.fillRect(x - 18 * s, y - 52 * s, 36 * s, 9 * s); c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 3; i++) { const o = (t * .35 + i / 3) % 1; c.globalAlpha = (1 - o) * .6; c.beginPath(); c.arc(x + Math.sin(o * 5 + i) * 8, y - 58 * s - o * 60, 7 + o * 12, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  else if (d.k === 'antenna') { c.strokeStyle = '#4b3a66'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 62 * s); c.moveTo(x - 16 * s, y - 50 * s); c.lineTo(x + 16 * s, y - 50 * s); c.moveTo(x - 11 * s, y - 38 * s); c.lineTo(x + 11 * s, y - 38 * s); c.stroke(); }
  else if (d.k === 'tank') { c.fillStyle = '#4b3a66'; c.fillRect(x - 15 * s, y - 16 * s, 4, 16 * s); c.fillRect(x + 11 * s, y - 16 * s, 4, 16 * s); c.fillStyle = '#c26a4a'; rrect(c, x - 21 * s, y - 52 * s, 42 * s, 38 * s, 6); c.fill(); c.fillStyle = '#9c4c33'; c.beginPath(); c.moveTo(x - 24 * s, y - 50 * s); c.lineTo(x, y - 68 * s); c.lineTo(x + 24 * s, y - 50 * s); c.closePath(); c.fill(); }
}

/* ---------- les fonds, en plusieurs plans qui défilent ---------- */
function cloud(c, x, y, s, col) {
  c.fillStyle = col; rrect(c, x - 54 * s, y - 8 * s, 112 * s, 24 * s, 12 * s); c.fill();
  c.beginPath(); c.arc(x - 24 * s, y - 6 * s, 20 * s, 0, TAU); c.arc(x + 6 * s, y - 16 * s, 28 * s, 0, TAU); c.arc(x + 34 * s, y - 4 * s, 18 * s, 0, TAU); c.fill();
}
function hillY(u, amp) { return amp * (.55 + .3 * Math.sin(u * .0045) + .15 * Math.sin(u * .012 + 2)); }
function hills(c, vw, vh, off, hy, amp, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, vh);
  for (let x = 0; x <= vw + 30; x += 30) c.lineTo(x, hy - hillY(x + off, amp));
  c.lineTo(vw + 30, vh); c.closePath(); c.fill();
}
function drawBackdrop(c, theme, vw, vh, camX, camY, t) {
  const hy = -camY; // où tombe le sol (y = 0) à l'écran
  if (theme === 'garden') {
    const g = c.createLinearGradient(0, 0, 0, Math.max(60, hy)); g.addColorStop(0, '#63c5ff'); g.addColorStop(1, '#d3f4ff'); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    const sx = vw * .76, sy = Math.max(84, hy - 340);
    c.save(); c.translate(sx, sy); c.rotate(t * .15); c.fillStyle = '#ffe680';
    for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(-9, -54); c.lineTo(0, -80); c.lineTo(9, -54); c.closePath(); c.fill(); }
    c.restore(); disc(c, sx, sy, 46, '#ffd23f', 0); disc(c, sx - 12, sy - 12, 14, 'rgba(255,255,255,.35)', 0);
    for (let i = 0; i < 7; i++) { const w = vw + 400, x = mod(i * 310 + hash2(i, 7) * 200 - camX * .08 + t * (5 + (i % 3) * 2), w) - 200, y = hy - 180 - hash2(i, 3) * 300; cloud(c, x, y, .7 + hash2(i, 5) * .6, '#ffffff'); }
    hills(c, vw, vh, camX * .16, hy, 170, '#b9eda0');
    const off = camX * .34 + 500; hills(c, vw, vh, off, hy, 90, '#93de78');
    for (let i = Math.floor(off / 230) - 1; i <= Math.floor((off + vw) / 230) + 1; i++) {
      const u = i * 230 + hash2(i, 2) * 120, x = u - off, y = hy - hillY(u, 90) + 6, r = 26 + hash2(i, 4) * 14;
      c.fillStyle = '#c59052'; c.fillRect(x - 5, y - 40, 10, 42); c.fillStyle = '#6fcf57'; c.beginPath(); c.arc(x, y - 40 - r * .7, r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(x - r * .3, y - 44 - r * .9, r * .4, 0, TAU); c.fill();
    }
  } else if (theme === 'forest') {
    const g = c.createLinearGradient(0, 0, 0, Math.max(60, hy)); g.addColorStop(0, '#8fe0cf'); g.addColorStop(1, '#f6fbcf'); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    // rayons de lumière
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (let i = 0; i < 3; i++) { const x = vw * (.2 + i * .3) - camX * .05 % 200; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x - 130, hy + 40); c.lineTo(x - 250, hy + 40); c.closePath(); c.fill(); }
    // troncs lointains et grands champignons pâles
    let off = camX * .14;
    for (let i = Math.floor(off / 190) - 1; i <= Math.floor((off + vw) / 190) + 1; i++) {
      const u = i * 190 + hash2(i, 1) * 90, x = u - off, w = 34 + hash2(i, 6) * 30; c.fillStyle = '#a9e6d1'; c.fillRect(x, 0, w, hy + 20);
      if (hash2(i, 8) > .5) { const mx = x + 110, mh = 90 + hash2(i, 9) * 110; c.fillStyle = '#ffe3ea'; c.fillRect(mx - 8, hy - mh, 16, mh + 20); c.fillStyle = '#ffc9d6'; c.beginPath(); c.ellipse(mx, hy - mh, 54, 34, 0, Math.PI, 0); c.closePath(); c.fill(); }
    }
    off = camX * .36 + 300;
    for (let i = Math.floor(off / 330) - 1; i <= Math.floor((off + vw) / 330) + 1; i++) {
      const u = i * 330 + hash2(i, 12) * 140, x = u - off, w = 64 + hash2(i, 16) * 44; c.fillStyle = '#6fd0b2'; c.fillRect(x, 0, w, hy + 20);
      c.fillStyle = '#58bb9d'; c.beginPath(); c.ellipse(x + w * .5, hy - 170 - hash2(i, 3) * 120, w * .2, 20, 0, 0, TAU); c.fill(); c.fillRect(x + w - 10, 0, 10, hy + 20);
    }
    // le feuillage, tout en haut
    for (let row = 0; row < 2; row++) { c.fillStyle = row ? '#2f9f7a' : '#45bd95'; const o = camX * (.2 + row * .2), base = 44 - row * 30; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, base); for (let x = -mod(o, 90); x <= vw + 90; x += 90) c.arc(x + 45, base, 48, Math.PI, 0, true); c.lineTo(vw + 90, 0); c.closePath(); c.fill(); }
    // lucioles
    for (let i = 0; i < 12; i++) { const x = mod(i * 173 + Math.sin(t * .5 + i) * 40 - camX * .5, vw + 100) - 50, y = hy - 70 - hash2(i, 20) * 320 + Math.sin(t * 1.3 + i * 2) * 14, a = .5 + .5 * Math.sin(t * 3 + i); c.fillStyle = 'rgba(255,250,170,' + (.25 * a) + ')'; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,252,200,' + (.4 + .6 * a) + ')'; c.beginPath(); c.arc(x, y, 3.2, 0, TAU); c.fill(); }
  } else {
    const g = c.createLinearGradient(0, 0, 0, hy + 160); g.addColorStop(0, '#4d3aa6'); g.addColorStop(.5, '#ff8a8f'); g.addColorStop(1, '#ffd27a'); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    for (let i = 0; i < 26; i++) { const x = hash2(i, 40) * vw, y = hash2(i, 41) * Math.max(40, hy - 330), a = .4 + .6 * Math.abs(Math.sin(t * 1.5 + i)); c.fillStyle = 'rgba(255,255,255,' + a + ')'; starPath(c, x, y, 3.4, 1.2, 4, 0); c.fill(); }
    const sx = vw * .7, sy = hy - 20;
    const hg = c.createRadialGradient(sx, sy, 60, sx, sy, 260); hg.addColorStop(0, 'rgba(255,246,190,.7)'); hg.addColorStop(1, 'rgba(255,246,190,0)'); c.fillStyle = hg; c.beginPath(); c.arc(sx, sy, 260, 0, TAU); c.fill();
    disc(c, sx, sy, 112, '#fff3b8', 0);
    for (let i = 0; i < 6; i++) { const w = vw + 500, x = mod(i * 370 + hash2(i, 50) * 200 - camX * .06 + t * 4, w) - 250, y = hy - 210 - hash2(i, 51) * 250; cloud(c, x, y, .9 + hash2(i, 52) * .7, 'rgba(255,190,200,.8)'); }
    // la ville au loin, en deux plans
    let off = camX * .12;
    for (let i = Math.floor(off / 110) - 1; i <= Math.floor((off + vw) / 110) + 1; i++) { const x = i * 110 - off, h = 50 + hash2(i, 60) * 210; c.fillStyle = '#f58b95'; c.fillRect(x, hy - h, 112, vh); if (hash2(i, 61) > .6) c.fillRect(x + 40, hy - h - 26, 14, 30); }
    off = camX * .3 + 200;
    for (let i = Math.floor(off / 150) - 1; i <= Math.floor((off + vw) / 150) + 1; i++) {
      const x = i * 150 - off, h = hash2(i, 70) * 150 - 10, w = 118 + hash2(i, 71) * 34; c.fillStyle = '#d9667f'; c.fillRect(x, hy - h, w, vh);
      c.fillStyle = '#ffd98a';
      for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) if (hash2(i * 7 + j, k + 80) > .6) c.fillRect(x + 16 + j * 26, hy - h + 16 + k * 30, 12, 16);
    }
  }
}
