'use strict';
/* Les signes de la course : tout ce qui se voit au lieu de se lire. Feux du départ, flammes du boost, filets d'air, pourcentages qui filent dans la jauge, pièces qui sautent du schéma, cœur brisé, ombre de la main, mâchoires du chien…
   say(voiture, clé) allume un signe (SIGNES : clé -> durée en secondes) et, pour les mots qui restent, le message au milieu de l'écran (MOTS : clé -> couleur). Chargé avant game.js, qui les allume, et ui.js, qui les dessine. */
const SIGNES = { full: .7, cutNo: 1, giftGauge: 1.3, spray: 1.3, shower: 1.3, wing: 1.7, shell: 1.7, wheel: 1.7, gift: 1.5, giftShell: 1.5, giftNew: 1.5, life: 1.6, noTarget: .7, finish: 2.8, croc: 1.5 };
const MOTS = { cutOk: '#4be08a', wreck: '#ff8a5b', giftNew: '#4be08a', fall: '#ff8a5b', ko: '#7dffb0', sent: '#c79bff', p_jam: '#c79bff', p_battery: '#ff8a5b', lastLap: '#ffd24a', danger: '#ff5b5b', elim: '#ff5b5b', record: '#ffd24a', flop: '#ff8a5b', croc: '#ff5b5b' };
const PANNES = { wing: 1, shell: 1, wheel: 1 }, SOINS = { gift: 1, giftShell: 1, giftNew: 1 }, VOLS = { giftGauge: 25, spray: 8, shower: 12 };
function say(c, k, v) {
  if (!c.human || !k) return; if (SIGNES[k]) { const S = c.signs || (c.signs = {}); if (PANNES[k] || SOINS[k]) for (const q in S) if (PANNES[q] || SOINS[q]) delete S[q]; S[k] = { t: 0, T: SIGNES[k], v }; }
  if (MOTS[k]) c.msg = { k, t: 1.7 }; else if (k === 'life') c.msg = null;
}
function stepSigns(c, dt) { const S = c.signs; if (S) for (const k in S) if ((S[k].t += dt) > S[k].T) delete S[k]; if (c.msg && (c.msg.t -= dt) <= 0) c.msg = null; }
const signOf = (c, k) => c.signs && c.signs[k], anySign = (c, L) => { if (c.signs) for (const k in L) if (c.signs[k]) return k; return ''; };
/* Le nom d'un objet ne s'affiche que la première fois qu'on l'obtient ; ensuite, son dessin suffit. Un carnet par joueur, gardé sur l'appareil. */
const CONNUS = [store('connus') || [], store('connus2') || []];
function firstTime(c, it) { const p = views.length > 1 && cars[views[1].ci] === c ? 1 : 0, L = CONNUS[p]; if (!Array.isArray(L) || L.includes(it)) return false; L.push(it); store(p ? 'connus2' : 'connus', L); return true; }

/* ---------- outils ---------- */
const ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, popIn = t => t < .09 ? 1.55 - .7 * t / .09 : t < .17 ? .85 + .15 * (t - .09) / .08 : 1;
const ENCRE = 'rgba(15,18,30,.85)', _sg = new THREE.Vector3(), SPRITES = {};
/* Petites images préparées une fois pour toutes. */
function sprite(k, w, h, f) { if (!SPRITES[k]) { const e = SPRITES[k] = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d'), w, h); } return SPRITES[k]; }
/* Où est la voiture sur l'écran de ce joueur ? */
function onScreen(V, c, up) { _sg.set(c.x, c.y + (up || 16), c.z).project(V.cam); if (_sg.z > 1) return [V.w / 2, V.h * .62]; let x = (_sg.x + 1) / 2 * V.w, y = (1 - _sg.y) / 2 * V.h; if (V.flip) { x = V.w - x; y = V.h - y; } return [clamp(x, V.w * .1, V.w * .9), clamp(y, V.h * .2, V.h * .95)]; }
/* Un mot lancé en travers de l'écran : penché, il claque en arrivant. t : temps écoulé. */
function claque(c, V, txt, y, size, col, t) {
  c.save(); c.font = `italic 900 ${Math.round(size)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const w = c.measureText(txt).width, k = Math.min(1, V.w * .93 / w) * (calm() ? 1 : popIn(t)); c.translate(V.w / 2, y); c.rotate(-.035); c.scale(k, k);
  c.lineWidth = size * .24; c.strokeStyle = ENCRE; c.strokeText(txt, 0, size * .05); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillText(txt, size * .03, size * .09); c.fillStyle = col; c.fillText(txt, 0, 0); c.restore(); return Math.min(w, V.w * .93);
}
function trait(c, x, col, w) { c.lineJoin = c.lineCap = 'round'; c.lineWidth = w * 2.6; c.strokeStyle = ENCRE; c.stroke(x); c.lineWidth = w; c.strokeStyle = col; c.stroke(x); }

/* ---------- le départ ---------- */
/* Trois feux dans leur boîtier : un de plus s'allume à chaque seconde, puis tout passe au vert. on : combien sont allumés ; go : vert. */
function lampArt(k) {
  return sprite('feu' + k, 160, 160, (c, S) => {
    const [a, b, d, e] = k === 'r' ? ['#fff1dc', '#ff4a2c', '#c80f12', 'rgba(255,40,20,'] : k === 'v' ? ['#f4ffe6', '#4dfb7c', '#0c9c46', 'rgba(60,255,120,'] : ['#4a3a38', '#2c1a1a', '#160c0d', 'rgba(0,0,0,'];
    if (k !== 'n') { const g = c.createRadialGradient(80, 80, 30, 80, 80, 80); g.addColorStop(0, e + '.75)'); g.addColorStop(.5, e + '.28)'); g.addColorStop(1, e + '0)'); c.fillStyle = g; c.fillRect(0, 0, S, S); }
    c.save(); c.beginPath(); c.arc(80, 80, 46, 0, TAU); c.clip(); const g = c.createRadialGradient(74, 70, 4, 80, 80, 48); g.addColorStop(0, a); g.addColorStop(.42, b); g.addColorStop(1, d); c.fillStyle = g; c.fillRect(0, 0, S, S);
    // les petites facettes du verre
    c.lineWidth = 1; for (let y = -6; y < 7; y++) for (let x = -6; x < 7; x++) { const px = 80 + (x + (y & 1) * .5) * 9, py = 80 + y * 7.8; c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.arc(px - 1.2, py - 1.4, 2.3, 0, TAU); c.fill(); c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(px + 1.3, py + 1.5, 2.3, 0, TAU); c.fill(); }
    const h = c.createLinearGradient(0, 34, 0, 78); h.addColorStop(0, 'rgba(255,255,255,.5)'); h.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = h; c.beginPath(); c.ellipse(80, 52, 32, 17, 0, 0, TAU); c.fill(); c.restore(); c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 4; c.beginPath(); c.arc(80, 80, 46, 0, TAU); c.stroke();
  });
}
function caseArt() {
  return sprite('boitier', 480, 176, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4a4d55'); g.addColorStop(.12, '#24262c'); g.addColorStop(.85, '#15161b'); g.addColorStop(1, '#0a0b0e'); c.fillStyle = g; rr(c, 6, 14, W - 12, H - 24, 30); c.fill(); c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineWidth = 5; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2; rr(c, 11, 19, W - 22, H - 34, 26); c.stroke();
    const R = seeded(4); for (let k = 0; k < 900; k++) { c.fillStyle = R() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.12)'; c.fillRect(12 + R() * (W - 24), 20 + R() * (H - 36), 1.5, 1.5); }
    for (const x of [26, W - 26]) for (const y of [36, H - 32]) { c.fillStyle = '#6a6d75'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); c.strokeStyle = '#101115'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 4, y - 2); c.lineTo(x + 4, y + 2); c.stroke(); }
    for (let i = 0; i < 3; i++) { const x = 100 + i * 140, y = 92; c.fillStyle = '#050507'; c.beginPath(); c.arc(x, y, 60, 0, TAU); c.fill(); }
  });
}
function visorArt() { return sprite('visiere', 160, 160, c => { const g = c.createLinearGradient(0, 14, 0, 84); g.addColorStop(0, '#5a5d66'); g.addColorStop(.3, '#26282e'); g.addColorStop(1, 'rgba(12,13,16,.96)'); c.fillStyle = g; c.beginPath(); c.arc(80, 82, 62, Math.PI, 0); c.quadraticCurveTo(136, 66, 126, 62); c.quadraticCurveTo(80, 26, 34, 62); c.quadraticCurveTo(24, 66, 18, 82); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2; c.beginPath(); c.arc(80, 82, 61, Math.PI * 1.03, Math.PI * 1.97); c.stroke(); }); }
/* Retourne le bas du boîtier. */
function drawLights(c, V, on, go, t) {
  const h = Math.min(V.h * .23, V.w * .19), w = h * 480 / 176, out = go ? ease((t - .55) / .35) : 0, y = V.h * .115 + (V.w > 560 && views.length < 2 ? 14 : V.w <= 560 ? V.h * .08 : 0) - out * h * 1.6, x = (V.w - w) / 2, k = h / 176, lit = go ? 'v' : 'r'; c.save(); c.globalAlpha = 1 - out; c.drawImage(caseArt(), x, y, w, h);
  for (let i = 0; i < 3; i++) { const cx = x + (100 + i * 140) * k, cy = y + 92 * k, yes = go || i < on, s = 160 * k * 1.06; c.drawImage(lampArt(yes ? lit : 'n'), cx - s / 2, cy - s / 2, s, s); if (yes && !go) { c.font = `italic 900 ${Math.round(54 * k)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(70,0,0,.62)'; c.fillText(3 - i, cx - 2 * k, cy + 6 * k); c.fillStyle = '#fff'; c.fillText(3 - i, cx - 3 * k, cy + 4 * k); } c.drawImage(visorArt(), cx - 80 * k, cy - 84 * k, 160 * k, 160 * k); }
  c.restore(); return y + h;
}

/* ---------- la jauge et le boost ---------- */
/* Le bouton du boost prend feu quand la jauge est pleine. Derrière le bouton, des langues de feu qui montent. */
function flameArt(n) { return sprite('flamme' + n, 96, 96, (c, S) => { const L = [['255,252,214', '255,206,70', '255,130,20'], ['255,214,96', '255,132,24', '226,52,10'], ['255,140,40', '222,58,14', '120,18,8']][n], g = c.createRadialGradient(48, 56, 2, 48, 50, 46); g.addColorStop(0, `rgba(${L[0]},.95)`); g.addColorStop(.32, `rgba(${L[1]},.7)`); g.addColorStop(.68, `rgba(${L[2]},.28)`); g.addColorStop(1, `rgba(${L[2]},0)`); c.fillStyle = g; c.fillRect(0, 0, S, S); }); }
function drawFire(c, r, t, k) {
  const N = 34, T = calm() ? 0 : t; c.save(); c.globalCompositeOperation = 'lighter';
  for (let n = 2; n >= 0; n--) for (let i = n; i < N; i += 3) { const q = (i * .618) % 1, p = (T * (1.05 + q * .7) + i * .37) % 1, a = i * 2.39996, sx = Math.cos(a) * r * .92, sy = Math.sin(a) * r * .7 + r * .15, w = (1 - p * .72) * r * (.95 - n * .02) * k, x = sx * (1 - p * .72) + Math.sin(T * 7 + i * 1.7) * r * .13 * p, y = sy - p * r * (1.25 + q * .8) * k; c.globalAlpha = Math.sin(Math.PI * Math.min(1, p * 1.15 + .08)) * .52; c.drawImage(flameArt(n), x - w * .42, y - w * .75, w * .84, w * 1.5); }
  for (let i = 0; i < 7; i++) { const p = (T * (.8 + i * .09) + i * .31) % 1, x = Math.sin(i * 4.1 + T * 2) * r * .8, y = -r * (.4 + p * 2.2); c.globalAlpha = (1 - p) * .9; c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, r * .035 * (1.4 - p), 0, TAU); c.fill(); }      // étincelles
  c.restore();
}
/* Raccourci pris sans assez de jauge : la jauge, en grand, tremble en rouge et montre ce qui manque. */
function drawShort(c, V, s) {
  const [g, cost] = s.v || [.2, .5], w = Math.min(V.w * .5, V.h * .72), h = w * .13, a = clamp((s.T - s.t) * 5, 0, 1), z = calm() ? 0 : Math.sin(s.t * 70) * 5 * clamp(1 - s.t, .2, 1), x = V.w / 2 - w / 2 + z, y = Math.max(V.h * .27, V.w > 560 ? 0 : (V.top || 0) + 14); c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(15,18,30,.86)'; rr(c, x - h * .3, y - h * .3, w + h * .6, h * 1.6, h * .8); c.fill();
  c.fillStyle = Math.floor(s.t * 9) % 2 ? 'rgba(255,60,50,.85)' : 'rgba(255,60,50,.4)'; const x1 = x + w * cost; c.save(); rr(c, x, y, w * cost, h, h / 2); c.clip(); c.fillRect(x, y, w, h); c.fillStyle = '#ff5b4a'; c.fillRect(x, y, w * clamp(g, 0, cost), h); const G = c.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, 'rgba(255,255,255,.45)'); G.addColorStop(.5, 'rgba(255,255,255,0)'); c.fillStyle = G; c.fillRect(x, y, w, h); c.restore();
  c.fillStyle = '#fff'; if (cost < .99) c.fillRect(x1 - 1.5, y - h * .18, 3, h * 1.36); c.translate(x + h * .8, y + h / 2); bolt(c, h / 22); c.restore();
}
/* Un pourcentage gagné : il jaillit de la voiture et file dans la jauge. n : combien ; wet : avec une goutte d'eau. */
function dropPath(c, s) { c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * .2, -s * .4, s * .72, .05 * s, s * .72, s * .42); c.arc(0, s * .42, s * .72, 0, Math.PI); c.bezierCurveTo(-s * .72, .05 * s, -s * .2, -s * .4, 0, -s); c.closePath(); }
function drawFly(c, V, car, k, s) {
  const [x0, y0] = V.fly && V.fly.s === s ? V.fly.at : (V.fly = { s, at: onScreen(V, car, 60) }).at, G = V.gp || [80, 80], u = clamp((s.t - .45) / .6, 0, 1), e = u * u * (2 - u), size = Math.min(V.h * .15, V.w * .1) * (1 - .62 * e) * (s.t < .45 && !calm() ? popIn(s.t) : 1), x = x0 + (G[0] - x0) * e, y = y0 - V.h * .1 * (1 - e) + (G[1] - y0) * e - Math.sin(Math.PI * e) * V.h * .08; if (u >= 1) return;
  const txt = '+' + VOLS[k] + (lang === 'fr' ? ' %' : '%'); c.save(); c.font = `italic 900 ${Math.round(size)}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'; c.translate(x, y); const wet = k !== 'giftGauge', w = c.measureText(txt).width;
  if (wet) { c.save(); c.translate(-w / 2 - size * .5, 0); dropPath(c, size * .46); const g = c.createRadialGradient(-size * .1, size * .3, size * .05, 0, size * .1, size * .6); g.addColorStop(0, '#f2fcff'); g.addColorStop(.45, '#8fdcff'); g.addColorStop(1, '#1d8fd6'); c.lineWidth = size * .14; c.strokeStyle = ENCRE; c.stroke(); c.fillStyle = g; c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(-size * .13, size * .02, size * .05, size * .12, .4, 0, TAU); c.fill(); c.restore(); }
  c.lineWidth = size * .22; c.strokeStyle = ENCRE; c.strokeText(txt, 0, 0); c.fillStyle = wet ? '#aee8ff' : '#6df0ff'; c.fillText(txt, 0, 0); c.restore();
}
/* Aspiration : l'air ouvert par la voiture de devant glisse de chaque côté de la tienne. */
function drawAir(c, V, car) {
  const k = clamp((car.tow - .3) / .6, 0, 1); if (k <= 0 || car.dead > 0 || PSET[V.p] && PSET[V.p].cam === 'top') return; const [cx, cy] = onScreen(V, car), t = calm() ? 0 : simTime, W = V.w, H = V.h; c.save(); c.fillStyle = '#eaf7ff';
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const h = (t * (1.15 + (i * .37 % 1) * .5) + i * .29 + (s > 0 ? .13 : 0)) % 1.45, n = 9, ax = cx + s * W * (.012 + i * .007), ay = cy - H * (.2 + i * .012), bx = cx + s * W * (.075 + i * .042), by = cy - H * .02 + i * H * .012, dx = cx + s * W * (.2 + i * .085), dy = H * 1.04, wd = Math.min(W, H) * .007 * (1 - i * .08), P = []; if (h <= 0) continue;
    for (let q = 0; q <= n; q++) { const f = clamp(h - .42 * (1 - q / n), 0, 1), g = 1 - f, x = g * g * ax + 2 * g * f * bx + f * f * dx, y = g * g * ay + 2 * g * f * by + f * f * dy, tx = 2 * g * (bx - ax) + 2 * f * (dx - bx), ty = 2 * g * (by - ay) + 2 * f * (dy - by), l = Math.hypot(tx, ty) || 1, e = Math.sin(Math.PI * q / n) * wd * (.35 + 1.5 * f); P.push([x - ty / l * e, y + tx / l * e, x + ty / l * e, y - tx / l * e]); }
    c.globalAlpha = k * .5 * (1 - i * .09) * Math.min(1, (1.45 - h) * 3); c.beginPath(); P.forEach((p, q) => q ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); for (let q = n; q >= 0; q--) c.lineTo(P[q][2], P[q][3]); c.closePath(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(20,45,75,.55)'; c.stroke(); c.fill();
  }
  c.restore();
}

/* ---------- le schéma de la voiture ---------- */
/* Il grossit quand une pièce est perdue ou réparée. Retourne son échelle. */
function stateZoom(car) { const k = anySign(car, PANNES) || anySign(car, SOINS), s = k && signOf(car, k); return s ? 1 + .95 * ease(s.t / .14) * ease((s.T - s.t) / .25) : 1; }
/* La pièce perdue saute du schéma en tournant ; une réparation passe la clé et repeint le schéma en vert. x, y, h : comme drawCarState. */
function drawStateFx(c, car, x, y, h) {
  const k = anySign(car, PANNES) || anySign(car, SOINS), s = k && signOf(car, k); if (!s) return; const q = h / 40, t = s.t; c.save(); c.translate(x, y); c.scale(q, q);
  if (PANNES[k]) {
    const u = clamp((t - .12) / 1.05, 0, 1), i = car.wheelOff, [px, py] = k === 'wing' ? [0, 37] : k === 'shell' ? [0, 17] : [i % 2 ? 11.5 : -11.5, i < 2 ? 10 : 31], blink = t < .12 || Math.floor(t * 12) % 2; c.globalAlpha = 1 - ease((u - .72) / .28); c.translate(px + u * (k === 'wheel' && !(i % 2) ? 30 : 42), py - 62 * u + 78 * u * u); c.rotate(u * 7.5); c.fillStyle = blink ? '#ff4b4b' : '#fff'; c.strokeStyle = ENCRE; c.lineWidth = 1.6;
    if (k === 'wing') { rr(c, -10, -2.2, 20, 5, 1.6); c.stroke(); c.fill(); c.fillRect(-10.5, -3.4, 2, 7); c.fillRect(8.5, -3.4, 2, 7); } else if (k === 'wheel') { c.beginPath(); c.arc(0, 0, 5.6, 0, TAU); c.stroke(); c.fill(); c.fillStyle = '#23262e'; c.beginPath(); c.arc(0, 0, 2.4, 0, TAU); c.fill(); }
    else { c.beginPath(); c.moveTo(-5, -15); c.lineTo(5, -15); c.lineTo(7, -4); c.lineTo(7, 10); c.lineTo(6, 17); c.lineTo(-6, 17); c.lineTo(-7, 10); c.lineTo(-7, -4); c.closePath(); c.stroke(); c.fill(); c.fillStyle = 'rgba(15,18,30,.55)'; rr(c, -4.6, -3, 9.2, 8, 2); c.fill(); }
  } else {
    const u = clamp(t / .7, 0, 1), yy = 40 * u; c.save(); c.beginPath(); c.rect(-18, 0, 36, 42); c.clip(); const g = c.createLinearGradient(0, yy - 16, 0, yy + 3); g.addColorStop(0, 'rgba(75,240,140,0)'); g.addColorStop(.8, 'rgba(120,255,170,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; if (u < 1) c.fillRect(-16, yy - 16, 32, 19); c.restore();
    c.globalAlpha = ease(t / .12) * ease((s.T - t) / .25); c.translate(24, 24); c.rotate(-.5 + (calm() ? 0 : Math.sin(Math.min(t, 1) * 15) * .42)); wrench(c, 11);
  }
  c.restore();
}
function wrench(c, s) { const p = () => { c.beginPath(); c.arc(0, -s * .95, s * .5, -Math.PI * .28, Math.PI * 1.28); c.lineTo(-s * .16, -s * 1.02); c.lineTo(0, -s * .86); c.lineTo(s * .16, -s * 1.02); c.closePath(); }, b = () => { rr(c, -s * .19, -s * .55, s * .38, s * 1.6, s * .18); }; c.strokeStyle = ENCRE; c.lineWidth = s * .22; c.lineJoin = 'round'; p(); c.stroke(); b(); c.stroke(); const g = c.createLinearGradient(-s * .4, 0, s * .4, 0); g.addColorStop(0, '#f4f7fa'); g.addColorStop(.5, '#b9c2cc'); g.addColorStop(1, '#7f8a96'); c.fillStyle = g; p(); c.fill(); b(); c.fill(); }

/* ---------- arène et farces ---------- */
/* Une vie perdue : le cœur bat, se fend et se brise. */
function drawHeart(c, V, s) {
  const S = Math.min(V.w, V.h) * .15, t = s.t, u = ease((t - .3) / .9), a = ease((s.T - t) / .35); c.save(); c.globalAlpha = a; c.translate(V.w / 2, Math.max(V.h * .33, V.w > 560 ? 0 : (V.top || 0) + S * 1.2)); const z = calm() ? 1 : t < .3 ? 1 + .22 * Math.sin(t / .3 * Math.PI) : 1; c.scale(z, z); const crack = [[0, -.62], [-.16, -.3], [.12, -.08], [-.1, .2], [.1, .42], [0, 1.1]];
  for (const d of [-1, 1]) {
    c.save(); c.translate(d * S * .5 * u, S * .9 * u * u); c.rotate(d * .5 * u); c.save(); c.beginPath(); c.moveTo(d * S * 2, -S * 2); c.lineTo(0, -S * 2); crack.forEach(([x, y]) => c.lineTo(x * S, y * S)); c.lineTo(0, S * 2); c.lineTo(d * S * 2, S * 2); c.closePath(); if (t > .3) c.clip();
    c.beginPath(); c.moveTo(0, S * .95); c.bezierCurveTo(-S * 1.6, -S * .15, -S * .85, -S * 1.25, 0, -S * .42); c.bezierCurveTo(S * .85, -S * 1.25, S * 1.6, -S * .15, 0, S * .95); c.closePath(); c.lineWidth = S * .14; c.strokeStyle = ENCRE; c.stroke(); const g = c.createRadialGradient(-S * .35, -S * .4, S * .05, 0, 0, S * 1.15); g.addColorStop(0, '#ff9aa2'); g.addColorStop(.35, '#ff3b4f'); g.addColorStop(1, '#8f0a1c'); c.fillStyle = g; c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-S * .5, -S * .42, S * .2, S * .1, -.7, 0, TAU); c.fill(); c.restore();
    if (t > .3) { c.lineWidth = S * .06; c.strokeStyle = '#5d0713'; c.lineJoin = 'round'; c.beginPath(); crack.slice(1, 5).forEach(([x, y], i) => i ? c.lineTo(x * S, y * S) : c.moveTo(x * S, y * S)); c.stroke(); } c.restore(); if (t <= .3) break;
  }
  c.restore();
}
/* Pile à plat : elle clignote sous le mot. */
function drawPile(c, V, y, s) {
  if (Math.floor(simTime * 4) % 2 && !calm()) c.globalAlpha *= .35; c.save(); c.translate(V.w / 2, y); c.lineJoin = 'round'; rr(c, -s, -s * .48, s * 2, s * .96, s * .2); c.lineWidth = s * .34; c.strokeStyle = ENCRE; c.stroke(); c.fillStyle = 'rgba(15,18,30,.6)'; c.fill(); c.lineWidth = s * .13; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; rr(c, s * 1.1, -s * .2, s * .18, s * .4, s * .06); c.fill(); c.fillStyle = '#ff4b4b'; rr(c, -s * .82, -s * .3, s * .3, s * .6, s * .06); c.fill(); c.restore();
}
/* La main géante arrive : son ombre grandit sur la voiture, floue d'abord, puis de plus en plus nette. */
function handArt(blur) {
  return sprite('main' + blur, 420, 420, (c, S) => {
    c.shadowColor = '#000'; c.shadowBlur = blur; c.shadowOffsetX = 2000; c.fillStyle = '#000'; c.translate(-2000 + S / 2, S / 2 + 26); const f = (x, y, a, l, w) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * .86, -l + w); c.arc(0, -l + w * .9, w * .86, Math.PI, 0); c.lineTo(w, 0); c.closePath(); c.fill(); c.restore(); };
    c.beginPath(); c.moveTo(-56, 6); c.quadraticCurveTo(-66, 74, -40, 112); c.lineTo(-34, 190); c.lineTo(40, 190); c.lineTo(44, 112); c.quadraticCurveTo(66, 74, 60, 2); c.quadraticCurveTo(0, -30, -56, 6); c.closePath(); c.fill(); f(-44, 12, -.2, 118, 17); f(-14, 0, -.05, 142, 18); f(17, 0, .09, 134, 18); f(47, 12, .25, 104, 16); f(-48, 76, -1.02, 108, 19);
  });
}
function drawHandShadow(c, V, car) {
  const k = car.handT > 0 ? 1 - car.handT / HAND_T : car.carry && !car.carry.drop && !car.carry.gone && car.carry.t < .5 && car.handUp ? 1 + car.carry.t * 2 : 0; if (k <= 0) return; const [x, y] = onScreen(V, car, 0), e = ease(Math.min(1, k)), s = Math.min(V.w * .9, V.h * 1.35) * (.45 + .75 * e) * (k > 1 ? 1 : 1); c.save(); c.globalAlpha = (k > 1 ? Math.max(0, 2 - k) : 1) * (.18 + .5 * e); c.translate(x, y); c.scale(1, .52); c.rotate(-.2 + (calm() ? 0 : Math.sin(k * 5) * .05)); const I = handArt(e < .4 ? 34 : e < .75 ? 20 : 9); c.drawImage(I, -s / 2, -s * .52, s, s); c.restore();
}
const HAND_T = .85;                               // le temps que l'ombre met à grandir avant que la main n'attrape (le bouclier la repousse encore)
function stepHand(c, dt) {
  if (!(c.handT > 0) || (c.handT -= dt) > 0) return; c.handT = 0; if (c.dead > 0 || c.out || c.carry || c.finished) return;
  if (c.shield > 0) { c.shield = 0; sfx.shieldPop(); puff(c.x, c.y + 24, c.z, 0x9fe8ff, 10, 170, 6, .4, 80, 300); return; } c.handUp = true; c.gauge = Math.min(c.gauge, .5); pickUp(c, false, 0, MODE === 'arena' ? 0 : 150);
}
/* Le chien : ses mâchoires claquent sur l'écran, et les crocs laissent leurs marques dans la vitre. */
function toothPath(c, w, h, k) { c.beginPath(); c.moveTo(-w / 2, -h * .3); c.bezierCurveTo(-w * .52, h * .3, -w * .16 + k * w, h * .82, k * w * 1.3, h); c.bezierCurveTo(w * .2 + k * w, h * .8, w * .54, h * .3, w / 2, -h * .3); c.closePath(); }
const CROCS = [[-.46, .5, .05], [-.35, .66, .06], [-.235, 1.2, .1], [-.13, .5, .03], [-.045, .44, .01], [.045, .44, -.01], [.13, .5, -.03], [.235, 1.2, -.1], [.35, .66, -.06], [.46, .5, -.05]];
function jawArt() {
  return sprite('machoire', 1000, 330, (c, W) => {
    const g = c.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, '#1b0d0f'); g.addColorStop(.55, '#5b2329'); g.addColorStop(1, '#a5515a'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 74); for (let i = 20; i >= 0; i--) c.quadraticCurveTo((i + .5) * 50, 120 + (i % 2) * 14, i * 50, 88 + 6 * Math.sin(i)); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,205,205,.35)'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 20; i++) c.quadraticCurveTo((i - .5) * 50, 108 + (i % 2) * 12, i * 50, 82 + 6 * Math.sin(i)); c.stroke();
    for (const [x, l, k] of CROCS) { const h = 150 * l, w = l > 1 ? 82 : 74; c.save(); c.translate(W / 2 + x * W * .94, 92); toothPath(c, w, h, k); const q = c.createLinearGradient(-w / 2, 0, w / 2, 0); q.addColorStop(0, '#b9a883'); q.addColorStop(.32, '#fffaf0'); q.addColorStop(.62, '#f3e8d0'); q.addColorStop(1, '#8d7c5c'); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillStyle = q; c.fill(); c.shadowColor = 'transparent'; c.clip(); const v = c.createLinearGradient(0, -h * .3, 0, h * .5); v.addColorStop(0, 'rgba(120,60,40,.75)'); v.addColorStop(1, 'rgba(150,110,60,0)'); c.fillStyle = v; c.fillRect(-w, -h, w * 2, h * 2); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 6; c.beginPath(); c.moveTo(-w * .12, h * .12); c.quadraticCurveTo(-w * .08, h * .5, k * w, h * .78); c.stroke(); c.restore(); }
  });
}
function crackArt() { return sprite('impact', 260, 260, (c, S) => { const R = seeded(31); c.translate(130, 130); const g = c.createRadialGradient(0, 0, 0, 0, 0, 34); g.addColorStop(0, 'rgba(10,12,18,.85)'); g.addColorStop(.35, 'rgba(235,245,250,.75)'); g.addColorStop(1, 'rgba(235,245,250,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.fill(); for (let i = 0; i < 15; i++) { let a = i / 15 * TAU + R() * .3, x = 0, y = 0; const l = 40 + R() * 84; for (const [col, o, w] of [['rgba(10,14,22,.55)', 1.2, 1.6], ['rgba(255,255,255,.85)', 0, 1.3]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(o, o); x = y = 0; let b = a; for (let q = 0; q < 5; q++) { b += (((i * 7 + q * 13) % 10) / 10 - .5) * .5; x += Math.cos(b) * l / 5; y += Math.sin(b) * l / 5; c.lineTo(x + o, y + o); } c.stroke(); } } for (const r of [26, 52]) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 15; i++) { const a = i / 15 * TAU, q = r * (.8 + .4 * R()); if (i && i % 4) c.lineTo(Math.cos(a) * q, Math.sin(a) * q); else c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.stroke(); } }); }
function drawBite(c, V, s) {
  const t = s.t, W = Math.max(Math.min(V.w, V.h * 1.9), V.h * .95), H = W * .33, shut = t < .1 ? ease(t / .1) : t < .3 ? 1 : 1 - ease((t - .3) / .22), I = jawArt(); c.save();
  if (t > .1) { c.globalAlpha = ease((s.T - t) / .5); for (const [x, y, k, r] of [[-.235, -.16, 1, .3], [.235, -.17, 1.1, 2], [-.2, .19, .85, 4], [.21, .18, .9, 1]]) { const S = W * .2 * k; c.save(); c.translate(V.w / 2 + x * W, V.h * .5 + y * V.h); c.rotate(r); c.drawImage(crackArt(), -S / 2, -S / 2, S, S); c.restore(); } c.globalAlpha = 1; }
  if (shut > 0) for (const d of [1, -1]) { c.save(); c.translate(V.w / 2, d > 0 ? 0 : V.h); c.scale(d > 0 ? 1.08 : 1.02, d); c.drawImage(I, -W / 2, -H + (V.h * .5 - H * .16 + H * .3) * shut * 1, W, H); if (V.h * .5 * shut > H * .8) { const q = Math.max(0, (V.h * .5 + H * .14) * shut - H + 3), g = c.createLinearGradient(0, 0, 0, q); g.addColorStop(0, '#050203'); g.addColorStop(1, '#1b0d0f'); c.fillStyle = g; c.fillRect(-V.w * .55, -2, V.w * 1.1, q); } c.restore(); }
  c.restore();
}

/* ---------- drapeaux, bords rouges, pictogrammes ---------- */
/* Drapeau à damier qui claque au vent. x, y : le haut de la hampe. */
function drawFlag(c, x, y, w, t) {
  const N = 24, h = w * .62, A = w * .055, T = calm() ? 0 : t * 8; c.save(); const g = c.createLinearGradient(x - w * .03, 0, x + w * .03, 0); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#b8bcc4'); g.addColorStop(1, '#5d626c'); c.fillStyle = g; c.strokeStyle = ENCRE; c.lineWidth = w * .035; rr(c, x - w * .025, y - w * .05, w * .05, h * 1.75, w * .025); c.stroke(); c.fill();
  const at = i => { const f = i / N; return [x + w * f, y + Math.sin(f * 6.2 - T) * A * (.25 + f) + f * h * .05]; }; c.beginPath(); for (let i = 0; i <= N; i++) { const [a, b] = at(i); i ? c.lineTo(a, b) : c.moveTo(a, b); } for (let i = N; i >= 0; i--) { const [a, b] = at(i); c.lineTo(a, b + h); } c.closePath(); c.stroke();
  for (let i = 0; i < N; i++) { const [a, b] = at(i), [a1, b1] = at(i + 1), sh = Math.cos(i / N * 6.2 - T) * (.35 + i / N); for (let r = 0; r < 4; r++) { const wh = ((i / 4 | 0) + r) % 2 === 0, l = wh ? 232 + 23 * sh : 22 + 16 * sh; c.fillStyle = `rgb(${l | 0},${l | 0},${(wh ? l + 3 : l + 4) | 0})`; c.beginPath(); c.moveTo(a, b + h * r / 4); c.lineTo(a1 + .6, b1 + h * r / 4); c.lineTo(a1 + .6, b1 + h * (r + 1) / 4 + .5); c.lineTo(a, b + h * (r + 1) / 4 + .5); c.fill(); } }
  c.restore();
}
/* Le même, tout petit, pour la pastille du tour. h : hauteur. */
function flagIcon(c, x, y, h) { const q = h * .2; c.fillStyle = '#fff'; c.fillRect(x, y, h * .11, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.28)' : '#fff'; c.fillRect(x + h * .11 + i * q, y + j * q, q, q); } }
/* Dernier : le bord de l'écran bat en rouge. */
function drawDanger(c, V, a) { const D = V.red && V.red.w === V.w && V.red.h === V.h ? V.red : (V.red = { w: V.w, h: V.h, g: (() => { const m = Math.min(V.w, V.h) * .2; return [[0, 0, m, 0, 0, 0, m, V.h], [V.w, 0, V.w - m, 0, V.w - m, 0, m, V.h], [0, 0, 0, m, 0, 0, V.w, m], [0, V.h, 0, V.h - m, 0, V.h - m, V.w, m]].map(q => { const g = c.createLinearGradient(q[0], q[1], q[2], q[3]); g.addColorStop(0, 'rgba(255,20,24,.85)'); g.addColorStop(.35, 'rgba(240,16,20,.35)'); g.addColorStop(1, 'rgba(230,10,16,0)'); return [g, q]; }); })() }); c.save(); c.globalAlpha = a * (calm() ? .7 : .55 + .45 * Math.sin(simTime * 11)); for (const [g, q] of D.g) { c.fillStyle = g; c.fillRect(q[4], q[5], q[6], q[7]); } c.restore(); }
function eyeIcon(c, x, y, s) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x, y - s * 1.15, x + s, y); c.quadraticCurveTo(x, y + s * 1.15, x - s, y); c.fill(); c.fillStyle = '#0f121e'; c.beginPath(); c.arc(x, y, s * .34, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s * .11, y - s * .12, s * .1, 0, TAU); c.fill(); }
function cupIcon(c, x, y, s) { c.fillStyle = c.strokeStyle = '#ffd24a'; c.beginPath(); c.moveTo(x - s * .52, y - s * .8); c.lineTo(x + s * .52, y - s * .8); c.quadraticCurveTo(x + s * .52, y + s * .1, x + s * .12, y + s * .2); c.lineTo(x + s * .12, y + s * .52); c.lineTo(x + s * .42, y + s * .52); c.lineTo(x + s * .42, y + s * .78); c.lineTo(x - s * .42, y + s * .78); c.lineTo(x - s * .42, y + s * .52); c.lineTo(x - s * .12, y + s * .52); c.lineTo(x - s * .12, y + s * .2); c.quadraticCurveTo(x - s * .52, y + s * .1, x - s * .52, y - s * .8); c.fill(); c.lineWidth = s * .16; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * s * .52, y - s * .6); c.quadraticCurveTo(x + d * s * 1.02, y - s * .55, x + d * s * .4, y + s * .02); c.stroke(); } }
/* Une flèche droite (dir : 1 vers la droite, -1 vers la gauche) ; q : demi-hauteur. */
function arrowTri(c, dir, q) { c.beginPath(); c.moveTo(dir * q, 0); c.lineTo(-dir * q * .7, -q); c.lineTo(-dir * q * .7, q); c.closePath(); c.fill(); }
function backIcon(c, q) { c.beginPath(); c.moveTo(0, q); c.lineTo(-q * .92, q * .02); c.lineTo(-q * .36, q * .02); c.lineTo(-q * .36, -q * .92); c.lineTo(q * .36, -q * .92); c.lineTo(q * .36, q * .02); c.lineTo(q * .92, q * .02); c.closePath(); c.lineJoin = 'round'; c.fill(); }
/* À contresens : une grande flèche de demi-tour qui se dessine et se redessine, du côté où il faut tourner. */
function drawUturn(c, V, car) {
  const t = car.wrongT - .6; if (t <= 0) return; const s = Math.min(V.w, V.h) * .25, dir = car.wrongA >= 0 ? 1 : -1, y = V.h * .36, P = V.uturn || (V.uturn = {}); if (!(simTime - P.at < .3 && simTime >= P.at)) P.t0 = simTime; P.at = simTime; const u = calm() ? 1 : ease(((simTime - P.t0) % 1.15) / .62), L = s * (.72 + Math.PI * .52 + .3);
  c.save(); c.globalAlpha = clamp(t * 5 + .2, 0, 1); c.translate(V.w / 2, y); c.scale(dir, 1); c.lineJoin = 'round'; c.lineCap = 'butt'; const path = () => { c.beginPath(); c.moveTo(-s * .52, s * .62); c.lineTo(-s * .52, -s * .1); c.arc(0, -s * .1, s * .52, Math.PI, 0); c.lineTo(s * .52, s * .2); }, head = () => { c.beginPath(); c.moveTo(s * .02, s * .1); c.lineTo(s * 1.02, s * .1); c.lineTo(s * .52, s * .72); c.closePath(); };
  c.strokeStyle = ENCRE; c.lineWidth = s * .46; path(); c.stroke(); c.lineWidth = s * .16; head(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = s * .3; path(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.28)'; head(); c.fill(); c.strokeStyle = c.fillStyle = '#ff4b3a'; c.setLineDash([L * u, L * 2]); path(); c.stroke(); c.setLineDash([]); if (u > .9) { head(); c.fill(); } c.restore();
}
/* Tout ce qui se passe pour la voiture du joueur, par-dessus la course. Appelé avant les textes. */
function drawSigns(c, V, car) {
  if (gstate === 'race') { drawHandShadow(c, V, car); drawAir(c, V, car); } const S = car.signs; if (!S) return;
  if (S.croc) drawBite(c, V, S.croc); if (S.cutNo) drawShort(c, V, S.cutNo); for (const k in VOLS) if (S[k]) drawFly(c, V, car, k, S[k]); if (S.life && !V.pow) drawHeart(c, V, S.life);
  if (S.finish) { const s = S.finish, w = Math.min(V.w * .34, V.h * .5), k = ease(s.t / .25), a = ease((s.T - s.t) / .4); c.save(); c.globalAlpha = a; drawFlag(c, V.w / 2 - w / 2, Math.max(V.h * .2, V.w > 560 ? 0 : (V.top || 0) + 10) - (1 - k) * V.h * .3, w, s.t); c.restore(); }
}
/* Ce qui accompagne un mot : la pile sous « PLUS DE JUS ! », le drapeau du dernier tour, le bord rouge du dernier. */
function drawMot(c, V, car, y, size) {
  const m = car.msg, t = 1.7 - m.t, a = Math.min(1, m.t * 3); c.globalAlpha = a; if (m.k === 'danger') drawDanger(c, V, a); if (m.k === 'lastLap') { const w = size * 1.9; y = Math.max(y, 52 + size * 2); drawFlag(c, V.w / 2 - w / 2, y - size * 2, w, simTime); }      // sous les boutons du haut
  claque(c, V, T('m_' + m.k), y, size, MOTS[m.k], t); if (m.k === 'p_battery') drawPile(c, V, y + size * 1.3, size * .62); c.globalAlpha = 1;
}
