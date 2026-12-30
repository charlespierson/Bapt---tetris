'use strict';
/* Mon Petit Monde — le moteur : écran, doigt et clavier, animations, passage d'un endroit à l'autre,
   barre du haut, étoiles gagnées, main qui montre où toucher, sauvegarde. Les endroits et les jeux sont dans scenes.js.
   Le monde est fait d'endroits emboîtés : la forêt, la cabane dans la forêt, et dans la cabane les jeux qu'on y ouvre.
   La flèche de la barre du haut ramène toujours à l'endroit d'où l'on vient (PARENT, dans scenes.js). */

const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
/* Qui a demandé moins d'animations n'a ni nuages qui défilent, ni neige qui tombe, ni lettres qui dansent. */
const CALM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- sauvegarde (sur cet appareil seulement) ---------- */
/* cabin : nombre de morceaux de la cabane déjà posés (0 à 6) ; in : on y est déjà entré ; tidy : elle est rangée ; track : le circuit en bois ;
   read : les livres déjà écoutés ; stars : les étoiles de la guirlande. */
const save = { stars: {}, music: true, voice: true, cabin: 0, in: false, tidy: false, track: [], read: {}, all: false };
try { Object.assign(save, JSON.parse(localStorage.getItem('monde.v1') || '{}')); } catch (e) {}
if (!save.stars || typeof save.stars !== 'object') save.stars = {};
if (!save.read || typeof save.read !== 'object') save.read = {};
if (!Array.isArray(save.track)) save.track = [];
save.cabin = Math.max(0, Math.min(6, save.cabin | 0));
save.all = !!save.all && STARS.every(k => save.stars[k]);   // deux étoiles se sont ajoutées à la guirlande : la fête attendra qu'elles soient allumées
function persist() { try { localStorage.setItem('monde.v1', JSON.stringify(save)); } catch (e) {} }
snd.music = save.music !== false; snd.voice = save.voice !== false;

/* ---------- état ---------- */
const view = { W: 0, H: 0, dpr: 1, U: 20, bar: 60, wide: true, safe: { t: 0, r: 0, b: 0, l: 0 } };
const G = { t: 0, gen: 0, name: '', scene: null, idle: 0, trans: null, parts: [], tweens: [], timers: [], focus: -1, prize: null, fresh: null, pop: null, ask: null };

/* ---------- animations : minuteries et interpolations, toutes oubliées quand on change de scène ---------- */
const lin = k => k, easeOut = k => 1 - (1 - k) * (1 - k), easeIO = k => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
const back = k => { k -= 1; return k * k * (2.7 * k + 1.7) + 1; };
function after(sec, fn) { G.timers.push({ t: sec, fn, gen: G.gen }); }
function anim(dur, step, done, ease) { G.tweens.push({ t: 0, dur, step, done, ease: ease || easeOut, gen: G.gen }); }
function tw(o, to, dur, ease, done) { const from = {}; for (const k in to) from[k] = o[k]; anim(dur, e => { for (const k in to) o[k] = from[k] + (to[k] - from[k]) * e; }, done, ease); }
/* Vol en cloche jusqu'à (x1, y1). */
function fly(o, x1, y1, dur, arc, done) { const x0 = o.x, y0 = o.y; anim(dur, (e, k) => { o.x = x0 + (x1 - x0) * k; o.y = y0 + (y1 - y0) * k - Math.sin(k * PI) * arc; }, done, lin); }
function stepAnims(dt) {
  const ts = G.timers; G.timers = [];
  for (const m of ts) { if (m.gen !== G.gen) continue; m.t -= dt; if (m.t > 0) G.timers.push(m); else m.fn(); }
  const ws = G.tweens; G.tweens = [];
  for (const w of ws) { if (w.gen !== G.gen) continue; w.t += dt; const k = Math.min(1, w.t / w.dur); w.step(w.ease(k), k); if (k < 1) G.tweens.push(w); else if (w.done) w.done(); }
}

/* ---------- petites étincelles ---------- */
function part(x, y, o) { if (G.parts.length < 280) G.parts.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, drag: 0, life: 1, age: 0, size: 6, kind: 'dot', col: '#fff', rot: rnd(0, TAU), vr: 0 }, o)); }
function burst(x, y, n, o) {
  const U = view.U;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), sp = rnd(.35, 1) * o.sp * U;
    part(x, y, { kind: o.kind, col: o.cols ? pick(o.cols) : o.col, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0) * U, g: (o.g || 0) * U, drag: o.drag || 0, size: rnd(.6, 1.2) * o.size * U, life: rnd(.7, 1.2) * o.life, vr: o.vr ? rnd(-o.vr, o.vr) : 0 });
  }
}
const BOOMS = [['#ff7fa8', '#ffd0e0', '#fff'], ['#ffe27a', '#ffc27a', '#fff'], ['#9fe3c4', '#d6fff0', '#fff'], ['#c7a9f5', '#8fd0ff', '#fff']];
const fx = {
  sparkle: (x, y, n) => burst(x, y, n || 10, { kind: 'spark', cols: ['#fff', '#ffe27a', '#ffd0e0'], sp: 9, size: .65, life: .7, drag: 2.5 }),
  hearts: (x, y, n) => burst(x, y, n || 5, { kind: 'heart', cols: ['#ff7fa8', '#ff9fb8', '#f0566e'], sp: 4, up: 5, size: .7, life: 1.2, g: -2, drag: 1.2 }),
  snow: (x, y, n) => burst(x, y, n || 14, { kind: 'dot', col: '#fff', sp: 9, up: 5, size: .5, life: .7, g: 26 }),
  leaves: (x, y, n) => burst(x, y, n || 8, { kind: 'leaf', cols: ['#7fd49b', '#9fe3c4', '#62b991'], sp: 8, up: 4, size: .55, life: .8, g: 20, vr: 6 }),
  boom: (x, y) => { burst(x, y, 36, { kind: 'dot', cols: pick(BOOMS), sp: 17, size: .4, life: 1.2, g: 6, drag: 1.7 }); burst(x, y, 8, { kind: 'spark', col: '#fff', sp: 8, size: .7, life: .8, drag: 2 }); },
  confetti: n => { const v = view, U = v.U; for (let i = 0; i < n; i++) part(rnd(0, v.W), rnd(-U * 3, -U), { kind: 'conf', col: pick(TITLE_COLS), vx: rnd(-2, 2) * U, vy: rnd(5, 11) * U, g: 4 * U, life: rnd(2, 3), size: rnd(.5, .8) * U, vr: rnd(-7, 7) }); },
};
function stepParts(dt) {
  const ps = G.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.age += dt; if (p.age >= p.life) { ps.splice(i, 1); continue; }
    const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
}
function drawParts(c) {
  for (const p of G.parts) {
    const k = p.age / p.life; c.save(); c.globalAlpha = k > .7 ? (1 - k) / .3 : 1; c.translate(p.x, p.y); if (p.kind !== 'heart') c.rotate(p.rot);
    if (p.kind === 'spark') { sparklePath(c, p.size); c.fillStyle = p.col; c.fill(); }
    else if (p.kind === 'heart') { heartPath(c, p.size); paint(c, p.col, 2); }
    else if (p.kind === 'conf') { c.fillStyle = p.col; c.fillRect(-p.size * .5, -p.size * .3, p.size, p.size * .6 * Math.cos(p.rot * 2)); }
    else if (p.kind === 'leaf') oval(c, 0, 0, p.size, p.size * .5, p.col, 0);
    else oval(c, 0, 0, p.size, p.size, p.col, 0);
    c.restore();
  }
}

/* ---------- mise en page : des cases calculées d'après l'écran, couché ou debout ---------- */
function areaRect() {
  const v = view, m = v.U * .5;
  return { x: v.safe.l + m, y: v.safe.t + v.bar, w: v.W - v.safe.l - v.safe.r - 2 * m, h: v.H - v.safe.t - v.bar - v.safe.b - m };
}
/* Écran couché : une bande à gauche pour le personnage. Écran debout : une bande en haut. Le reste est pour jouer. */
function split(A, fw, fh) {
  if (view.wide) { const w = A.w * fw; return { who: { x: A.x, y: A.y, w, h: A.h }, play: { x: A.x + w, y: A.y, w: A.w - w, h: A.h } }; }
  const h = A.h * fh; return { who: { x: A.x, y: A.y, w: A.w, h }, play: { x: A.x, y: A.y + h, w: A.w, h: A.h - h } };
}
/* Range n objets dans le rectangle R : choisit le nombre de colonnes qui donne les plus grandes cases (ratio = largeur / hauteur voulue). */
function grid(n, R, ratio, cols) {
  let best = null;
  for (let k = cols || 1; k <= (cols || n); k++) {
    const rows = Math.ceil(n / k), cw = R.w / k, ch = R.h / rows, size = Math.min(cw / ratio, ch);
    if (!best || size > best.size + .01) best = { cols: k, rows, cw, ch, size };
  }
  best.cells = [];
  for (let i = 0; i < n; i++) {
    const row = i / best.cols | 0, col = i % best.cols, inRow = row === best.rows - 1 ? n - row * best.cols : best.cols;
    best.cells.push({ x: R.x + (R.w - inRow * best.cw) / 2 + (col + .5) * best.cw, y: R.y + (row + .5) * best.ch, row, col, inRow });
  }
  return best;
}
function put(c, x, y, s, fn) { c.save(); c.translate(x, y); c.scale(s, s); fn(); c.restore(); }
function shadow(c, x, y, w) { c.save(); c.globalAlpha = .16; oval(c, x, y, w, w * .2, INK, 0); c.restore(); }

/* ---------- ce qu'on peut toucher ---------- */
function hudTargets() {
  const v = view, r = v.bar * .36, y = v.safe.t + v.bar * .5, a = [];
  if (G.name === 'titre' || G.prize) return a;
  const hx = v.safe.l + v.bar * .5;
  if (PARENT[G.name]) a.push({ id: 'back', x: hx, y, r, tap: () => { sfx.tap(); leave(hx, y); } });   // depuis la forêt, la flèche ramène à l'écran d'accueil
  a.push({ id: 'guide', x: v.W - v.safe.r - v.bar * .5, y, r, tap: help });
  return a;
}
/* On referme la boîte, on repasse la porte : retour à l'endroit d'où l'on vient. */
function leave(x, y) { hush(); go(PARENT[G.name], { x, y, data: G.scene.back ? G.scene.back() : {} }); }
function help() { sfx.giggle(); G.idle = 99; if (G.scene.help) G.scene.help(); }
function toggle(k) {
  snd[k] = !snd[k]; save[k] = snd[k]; persist(); applySound(); sfx.tap();
  if (k === 'music' && snd.music) startMusic();
  if (k === 'voice' && snd.voice) say('Coucou ! C\'est Noisette, le petit écureuil !', true);
}
/* ---------- tout recommencer ----------
   Le bouton à la flèche qui tourne, sur l'écran d'accueil, remet le monde à neuf : plus de cabane, plus d'étoiles, tout est à refaire.
   Comme un petit doigt touche à tout, il faut dire oui une deuxième fois sur un panneau ; toucher ailleurs, c'est non. */
function hasProgress() { return save.cabin > 0 || Object.keys(save.stars).length > 0 || save.in || WORLD.logs > 0; }
function askReset() {
  if (G.ask || G.trans || G.prize) return;
  G.ask = { t: G.t, k: 0, kb: G.focus >= 0 }; tw(G.ask, { k: 1 }, .3, back); sfx.pop(1); if (G.ask.kb) G.focus = 0;
  say('Tu veux tout recommencer depuis le début ? Touche le bouton vert pour dire oui, ou la croix pour dire non.', true);
}
function closeAsk() {
  const A = G.ask; if (!A) return; G.ask = null; G.idle = 0; hush(); sfx.tap();
  G.focus = A.kb ? targets().findIndex(T => T.id === 'redo') : -1;
}
function resetWorld() {
  Object.assign(save, { stars: {}, cabin: 0, in: false, tidy: false, track: [], read: {}, all: false }); persist();
  WORLD.logs = 0; WORLD.lit = false; WORLD.night = false; WORLD.dent = 0; G.fresh = null; G.pop = null;
}
function doReset() {
  const L = askLayout(); G.ask = null; G.idle = 0; G.focus = -1; resetWorld();
  sfx.fanfare(); fx.sparkle(L.yes.x, L.yes.y, 16); fx.confetti(30);
  say('C\'est reparti ! Ton petit monde est tout neuf. Touche le gros bouton pour jouer.', true);
}
function askLayout() {
  const v = view, U = v.U, w = Math.min(v.W - v.safe.l - v.safe.r - U * 1.2, U * 19), h = Math.min(v.H - v.safe.t - v.safe.b - U * 3, U * 12.5);
  const x = v.safe.l + (v.W - v.safe.l - v.safe.r - w) / 2, y = v.safe.t + (v.H - v.safe.t - v.safe.b - h) / 2 + U * .6, r = Math.min(w * .15, h * .17, U * 2.2), by = y + h - r * 1.5;
  return { x, y, w, h, r, no: { x: x + w / 2 - r * 1.8, y: by }, yes: { x: x + w / 2 + r * 1.8, y: by } };
}
function askTargets() {
  const L = askLayout();
  return [{ x: L.no.x, y: L.no.y, r: L.r, tap: closeAsk }, { x: L.yes.x, y: L.yes.y, r: L.r, tap: doReset }];
}
function drawAsk(c) {
  const A = G.ask, v = view, U = v.U, L = askLayout(), cx = L.x + L.w / 2, z = .6 + .4 * A.k, BODY = 'system-ui, "Trebuchet MS", "Segoe UI", sans-serif';
  c.save(); c.globalAlpha = Math.min(.5, (G.t - A.t) * 2.4); c.fillStyle = '#3b2a6b'; c.fillRect(0, 0, v.W, v.H); c.restore();
  c.save(); c.translate(cx, L.y + L.h / 2); c.scale(z, z); c.translate(-cx, -(L.y + L.h / 2));
  box(c, L.x, L.y + 7, L.w, L.h, U * 1.5, INK, 0); box(c, L.x, L.y, L.w, L.h, U * 1.5, K.cream, 4);
  rrPath(c, L.x + 9, L.y + 9, L.w - 18, L.h - 18, U * 1.1); seam(c, 'rgba(90,45,92,.3)', 2, [7, 8]);
  // la pastille du haut : la flèche qui tourne
  const br = Math.min(U * 1.5, L.h * .15); drawBtn(c, cx, L.y, br, '#fff'); c.save(); c.translate(cx, L.y); drawIcon(c, 'redo', br); c.restore();
  // la question, pour les grands qui lisent ; la voix la pose aux petits
  const title = 'Tout recommencer ?'; let fs = Math.min(U * 1.55, L.h * .15);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = fs + 'px ' + FONT;
  const tw_ = c.measureText(title).width; if (tw_ > L.w * .84) { fs *= L.w * .84 / tw_; c.font = fs + 'px ' + FONT; }
  const ty = L.y + br + fs * .95; c.lineWidth = fs * .22; c.strokeStyle = INK; c.strokeText(title, cx, ty); c.fillStyle = K.berry; c.fillText(title, cx, ty);
  const bs = Math.max(11, Math.min(U * .82, L.h * .075)); c.font = '600 ' + bs + 'px ' + BODY; c.fillStyle = INK;
  wrapText(c, 'La cabane, les étoiles et les jeux repartent de zéro.', L.w * .84).slice(0, 2).forEach((l, i) => c.fillText(l, cx, ty + fs * .95 + i * bs * 1.3));
  for (const k of ['no', 'yes']) { const b = L[k]; drawBtn(c, b.x, b.y, L.r, k === 'yes' ? K.leaf : K.rose); c.save(); c.translate(b.x, b.y); drawIcon(c, k, L.r); c.restore(); }
  c.restore();
}

function targets() {
  if (G.prize) return [{ x: view.W / 2, y: view.H / 2, r: 1e5, tap: leavePrize }];
  if (G.ask) return askTargets();
  return hudTargets().concat(G.scene && G.scene.targets ? G.scene.targets() : []);
}
function tapAt(x, y) {
  G.idle = 0; G.focus = -1;
  if (G.trans || !G.scene) return;
  if (G.ask && G.t - G.ask.t < .45) return;   // un double toucher sur le bouton ne répond pas à la question
  let best = null, bd = 1;
  for (const T of targets()) {
    const d = Math.hypot((x - T.x) / ((T.rx || T.r) * 1.1), (y - T.y) / ((T.ry || T.r) * 1.1)) - (T.id ? .5 : T.pri || 0);   // les boutons de la barre passent devant, et ce qu'une scène met en avant (pri)
    if (d < bd) { bd = d; best = T; }
  }
  if (best) best.tap(); else if (G.ask) closeAsk(); else if (G.scene.tapEmpty) G.scene.tapEmpty(x, y); else { fx.sparkle(x, y, 4); sfx.tap(); }
}
/* Toucher, puis glisser : une scène qui le veut (ranger un objet, tracer une route) suit le doigt après le toucher,
   avec press() avant le toucher, dragMove(x, y) pendant et dragEnd(x, y) quand le doigt se lève. */
let drag = null;
canvas.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); if (G.name !== 'titre') startMusic();
  if (G.scene && G.scene.press) G.scene.press();
  tapAt(e.clientX, e.clientY);
  drag = G.scene && G.scene.dragMove && !G.trans && !G.prize && !G.ask ? { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, gen: G.gen } : null;
  if (drag) try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
}, { passive: false });
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.gen !== G.gen || G.trans || G.prize) { drag = null; return; }
  if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > view.U * .6) drag.on = true;
  if (drag.on) { G.idle = 0; G.scene.dragMove(e.clientX, e.clientY); }
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (d.on && d.gen === G.gen && !G.trans && G.scene.dragEnd) G.scene.dragEnd(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', e => e.preventDefault());

/* Au clavier : les flèches ou Tab passent d'une chose à toucher à la suivante, Entrée ou Espace la touche, Échap revient à l'endroit d'avant. */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !G.scene) return;
  const list = targets(), big = list.length === 1 && list[0].r > 5000;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault(); initAudio(); G.idle = 0; if (G.trans) return;
    if (big) list[0].tap(); else if (G.focus >= 0 && list[G.focus]) list[G.focus].tap(); else G.focus = G.ask ? 0 : Math.min(hudTargets().length, list.length - 1);
  } else if (['Tab', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) >= 0) {
    e.preventDefault(); G.idle = 0; if (!list.length) return;
    const prev = e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    G.focus = G.focus < 0 ? (prev ? list.length - 1 : 0) : mod(G.focus + (prev ? -1 : 1), list.length);
  } else if (e.key === 'Escape' && G.ask) closeAsk();
  else if (e.key === 'Escape' && PARENT[G.name] && !G.prize) leave(view.W / 2, view.H / 2);
});

/* ---------- passage d'une scène à l'autre : un rond qui se referme puis se rouvre ---------- */
function go(name, o) {
  if (G.trans) return; o = o || {};
  G.trans = { k: 0, dir: 1, x: o.x === undefined ? view.W / 2 : o.x, y: o.y === undefined ? view.H / 2 : o.y, next: name, data: o.data || {} };
  sfx.whoosh();
}
/* La scène reçoit, en plus de ses données, l'endroit d'où l'on arrive (from). */
function swap(name, data) {
  const from = G.name;
  G.gen++; G.timers = []; G.tweens = []; G.parts = []; G.prize = null; G.ask = null; G.idle = 0; G.focus = -1;
  G.name = name; G.scene = SCENES[name](Object.assign({ from }, data)); G.scene.layout(); if (G.scene.start) G.scene.start();
}
function stepTrans(dt) {
  const T = G.trans; T.k += dt * T.dir / .42;
  if (T.dir > 0 && T.k >= 1) {   // le rond se rouvre sur ce qu'on vient de quitter (la boîte, la porte), si la scène dit où c'est
    T.k = 1; T.dir = -1; swap(T.next, T.data);
    const p = G.scene.entry ? G.scene.entry() : null; T.x = p ? p.x : view.W / 2; T.y = p ? p.y : view.H / 2;
  }
  else if (T.dir < 0 && T.k <= 0) G.trans = null;
}
function drawTrans(c) {
  const T = G.trans, v = view, far = Math.hypot(Math.max(T.x, v.W - T.x), Math.max(T.y, v.H - T.y)) + 14;
  const e = T.k * T.k * (3 - 2 * T.k), r = far * (1 - e);
  c.beginPath(); c.rect(-2, -2, v.W + 4, v.H + 4);
  if (r > .5) { c.moveTo(T.x + r, T.y); c.arc(T.x, T.y, r, 0, TAU, true); }
  c.fillStyle = K.mint; c.fill('evenodd');
  if (r > .5) { c.beginPath(); c.arc(T.x, T.y, r, 0, TAU); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(T.x, T.y, r + 11, 0, TAU); seam(c, '#fff', 2.6, [8, 9]); }
}

/* ---------- l'étoile gagnée à la fin d'un jeu ----------
   stay : on reste ensuite dans la scène pour continuer à jouer ; sinon on revient à l'endroit d'avant.
   Une étoile gagnée pour la première fois va s'allumer sur la guirlande dès qu'on la voit. */
function win(key, stay) {
  if (G.prize) return;
  if (!save.stars[key]) G.fresh = key;
  save.stars[key] = true; persist();
  G.prize = { key, stay: !!stay, t: 0, s: 0, gone: false };
  sfx.star(); tw(G.prize, { s: 1 }, .7, back);
  for (let i = 0; i < 3; i++) after(i * .5, () => fx.confetti(22));
  after(4.2, leavePrize);
}
function leavePrize() {
  const P = G.prize; if (!P || P.gone || P.t < .9) return; P.gone = true;
  if (P.stay) { G.prize = null; G.idle = 0; } else go(PARENT[G.name] || 'foret', { data: G.scene.back ? G.scene.back() : {} });
}
function drawPrize(c) {
  const P = G.prize, v = view, R = Math.min(v.W, v.H) * .2;
  c.save(); c.globalAlpha = Math.min(.45, P.t * 1.2); c.fillStyle = '#3b2a6b'; c.fillRect(0, 0, v.W, v.H); c.restore();
  c.save(); c.translate(v.W / 2, v.H / 2); c.scale(P.s, P.s);
  c.save(); c.rotate(CALM ? 0 : P.t * .5); c.globalAlpha = .26; c.fillStyle = '#fff6d6';
  for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(-R * .34, -R * 2.7); c.lineTo(R * .34, -R * 2.7); c.closePath(); c.fill(); }
  c.restore();
  c.translate(0, CALM ? 0 : Math.sin(P.t * 4) * R * .05); drawStar(c, R, true, G.t, 0, 1);
  c.restore();
}

/* ---------- barre du haut ---------- */
function drawHud(c) {
  const v = view, y = v.safe.t + v.bar * .5;
  for (const T of hudTargets()) {
    drawBtn(c, T.x, T.y, T.r, T.id === 'guide' ? '#fff' : K.cream);
    c.save(); c.translate(T.x, T.y);
    if (T.id === 'guide') { c.beginPath(); c.arc(0, 0, T.r - 2.5, 0, TAU); c.clip(); const s = T.r / 42; c.translate(0, 66 * s); c.scale(s, s); drawAnimal(c, GUIDE, G.t, { mood: G.idle > 90 ? 'happy' : '', ph: 2 }); }
    else drawIcon(c, T.id, T.r, (T.id === 'music' && !snd.music) || (T.id === 'voice' && !snd.voice));
    c.restore();
  }
  if (G.scene.garland) drawGarland(c);
  const tok = G.scene.tok;
  if (tok) {
    const room = v.W - v.safe.l - v.safe.r - v.bar * 2.5, step = Math.min(v.bar * .6, room / (tok.n + .6)), s = step / 30, x0 = v.W / 2 - step * (tok.n - 1) / 2;
    box(c, x0 - step * .8, y - step * .54, step * (tok.n + .6), step * 1.08, step * .54, 'rgba(255,246,234,.9)', 3);
    for (let i = 0; i < tok.n; i++) {
      c.save(); c.translate(x0 + i * step, y);
      if (i < tok.got) { const z = s * (i === tok.got - 1 ? 1 + clamp(.5 - (G.t - (tok.at || 0)), 0, .5) : 1); c.scale(z, z); drawToken(c, tok.kind, i); }
      else { c.beginPath(); c.arc(0, 0, step * .27, 0, TAU); seam(c, 'rgba(90,45,92,.5)', 2, [4, 5]); }
      c.restore();
    }
  }
}
/* La guirlande d'étoiles, en haut de la forêt et de la cabane : une étoile par jeu réussi. */
function drawGarland(c) {
  const v = view, n = STARS.length, y = v.safe.t + v.bar * .5;
  const L = v.safe.l + v.bar, Rr = v.W - v.safe.r - v.bar, cx = (L + Rr) / 2;
  const step = Math.min(v.bar * .62, (Rr - L) / (n + .6)), x0 = cx - step * (n - 1) / 2, R = step * .36, top = y - step * .5;
  const hang = i => { const k = (i - (n - 1) / 2) / (n / 2); return top + step * .42 * (1 - k * k); };   // la ficelle pend un peu au milieu
  c.beginPath(); c.moveTo(x0 - step * .7, top); c.quadraticCurveTo(cx, top + step * .84, x0 + step * (n - .3), top); c.lineWidth = 2.6; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke();
  STARS.forEach((key, i) => {
    const x = x0 + i * step, sy = hang(i) + R * 1.25;
    if (G.fresh === key && !G.trans) {   // la nouvelle étoile s'allume
      G.fresh = null; G.pop = { key, t: G.t }; sfx.gem(i); fx.sparkle(x, sy, 14);
      if (!save.all && STARS.every(q => save.stars[q])) { save.all = true; persist(); after(1, () => { sfx.fanfare(); fx.confetti(50); say('Bravo ! Tu as allumé toutes les étoiles de ton petit monde !', true); }); }
    }
    const on = !!save.stars[key] && G.fresh !== key, z = G.pop && G.pop.key === key ? 1 + clamp(1 - (G.t - G.pop.t) / .7, 0, 1) * 1.5 : 1;
    c.beginPath(); c.moveTo(x, hang(i)); c.lineTo(x, sy - R * .8); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.save(); c.translate(x, sy); c.rotate(CALM ? 0 : Math.sin(G.t * 1.6 + i) * .12); c.scale(z, z);
    if (on) { c.globalAlpha = .5; oval(c, 0, 0, R * 1.55, R * 1.55, '#fff6b0', 0); c.globalAlpha = 1; }
    starPath(c, R, R * .55, -PI / 2); c.lineJoin = 'round'; paint(c, on ? K.sun : '#e4dcf3', 2.4);
    c.restore();
  });
}
/* La main qui montre où toucher : elle vient quand on n'a rien touché depuis un moment, ou quand on demande à Noisette. */
function drawHint(c) {
  if (G.trans || G.prize || G.ask || !G.scene.hint) return;
  const wait = G.scene.patience || 5; if (G.idle < wait) return;
  const h = G.scene.hint(); if (!h) return;
  const k = CALM ? 1 : Math.abs(Math.sin(G.t * 3.2)), s = view.U / 15;
  c.save(); c.globalAlpha = clamp((G.idle - wait) * 2, 0, 1); c.translate(h.x, h.y);
  c.beginPath(); c.arc(0, 0, view.U * (1 + (1 - k) * .9), 0, TAU); c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,255,' + (.25 + k * .7) + ')'; c.stroke();
  c.scale(s, s); drawHand(c, k); c.restore();
}
function drawFocus(c) {
  if (G.focus < 0 || G.trans) return;
  const T = targets()[G.focus]; if (!T || T.r > 5000) return;
  c.beginPath(); c.ellipse(T.x, T.y, (T.rx || T.r) + 7, (T.ry || T.r) + 7, 0, 0, TAU); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); seam(c, '#fff', 3, [9, 8]);
}

/* ---------- écran et boucle ---------- */
function resize() {
  const v = view, dpr = Math.min(window.devicePixelRatio || 1, 2);
  v.W = Math.max(240, window.innerWidth); v.H = Math.max(240, window.innerHeight); v.dpr = dpr;
  canvas.width = Math.round(v.W * dpr); canvas.height = Math.round(v.H * dpr);
  const cs = getComputedStyle($('probe'));
  v.safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  v.U = clamp(Math.sqrt(v.W * v.H) / 28, 13, 42); v.bar = clamp(v.U * 3.1, 52, 96); v.wide = v.W >= v.H * 1.05;
  if (G.scene) G.scene.layout();
}
function render() {
  const c = ctx, v = view; c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.globalAlpha = 1;
  G.scene.draw(c);
  if (!G.prize) drawHud(c);
  drawHint(c); if (G.ask) drawAsk(c); drawFocus(c);
  if (G.prize) drawPrize(c);
  drawParts(c);
  if (G.trans) drawTrans(c);
}
let lastFrame = 0;
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
  G.t += dt; G.idle += dt;
  if (G.trans) stepTrans(dt);
  stepAnims(dt);
  if (G.scene.update) G.scene.update(dt);
  stepParts(dt);
  if (G.prize) G.prize.t += dt;
  render();
  requestAnimationFrame(frame);
}

/* ---------- démarrage ---------- */
function start(saved) {
  addEventListener('resize', resize); resize();
  swap(saved && saved.on ? (saved.at === 'cabane' && save.cabin >= 6 ? 'cabane' : 'foret') : 'titre', {});
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.load) document.fonts.load('40px "Cherry Bomb One"').catch(() => {});
}
/* Si la page est mise à jour pendant qu'on joue, on revient dans la forêt ou dans la cabane plutôt qu'à l'écran de titre : le reste est déjà sauvegardé. */
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ on: G.name !== 'titre', at: G.name === 'foret' || G.name === 'titre' ? 'foret' : 'cabane' }));
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
