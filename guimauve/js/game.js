'use strict';
/* Le Pays de Guimauve — le moteur : écran, doigt et clavier, animations, passage d'une scène à l'autre,
   barre du haut, étoile gagnée, main qui montre où toucher, sauvegarde. Les scènes sont dans scenes.js. */

const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
/* Qui a demandé moins d'animations n'a ni nuages qui défilent, ni neige qui tombe, ni lettres qui dansent. */
const CALM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- sauvegarde (sur cet appareil seulement) ---------- */
const save = { stars: {}, open: false, music: true, voice: true, at: 0, met: false, track: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem('guimauve.v1') || '{}')); } catch (e) {}
if (!save.stars || typeof save.stars !== 'object') save.stars = {};
if (!Array.isArray(save.track)) save.track = [];
function persist() { try { localStorage.setItem('guimauve.v1', JSON.stringify(save)); } catch (e) {} }
snd.music = save.music !== false; snd.voice = save.voice !== false;

/* ---------- état ---------- */
const view = { W: 0, H: 0, dpr: 1, U: 20, bar: 60, wide: true, safe: { t: 0, r: 0, b: 0, l: 0 } };
const G = { t: 0, gen: 0, name: '', scene: null, idle: 0, trans: null, parts: [], tweens: [], timers: [], focus: -1, prize: null, owed: null };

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
  if (G.name === 'carte') {
    a.push({ id: 'music', x: v.W - v.safe.r - v.bar * .5, y, r, tap: () => toggle('music') });
    if (canSpeak()) a.push({ id: 'voice', x: v.W - v.safe.r - v.bar * 1.38, y, r, tap: () => toggle('voice') });
  } else {
    const hx = v.safe.l + v.bar * .5;
    a.push({ id: 'home', x: hx, y, r, tap: () => { sfx.tap(); hush(); go('carte', { x: hx, y, data: G.owed ? { won: G.owed } : {} }); } });
    a.push({ id: 'guide', x: v.W - v.safe.r - v.bar * .5, y, r, tap: help });
  }
  return a;
}
function help() { sfx.giggle(); G.idle = 99; if (G.scene.help) G.scene.help(); }
function toggle(k) {
  snd[k] = !snd[k]; save[k] = snd[k]; persist(); applySound(); sfx.tap();
  if (k === 'music' && snd.music) startMusic();
  if (k === 'voice' && snd.voice) say('Coucou ! C\'est Praline, la petite licorne !', true);
}
function targets() {
  if (G.prize) return [{ x: view.W / 2, y: view.H / 2, r: 1e5, tap: leavePrize }];
  return hudTargets().concat(G.scene && G.scene.targets ? G.scene.targets() : []);
}
function tapAt(x, y) {
  G.idle = 0; G.focus = -1;
  if (G.trans || !G.scene) return;
  let best = null, bd = 1;
  for (const T of targets()) {
    const d = Math.hypot((x - T.x) / ((T.rx || T.r) * 1.1), (y - T.y) / ((T.ry || T.r) * 1.1)) - (T.id ? .5 : T.pri || 0);   // les boutons de la barre passent devant, et ce qu'une scène met en avant (pri)
    if (d < bd) { bd = d; best = T; }
  }
  if (best) best.tap(); else if (G.scene.tapEmpty) G.scene.tapEmpty(x, y); else { fx.sparkle(x, y, 4); sfx.tap(); }
}
/* Toucher, puis glisser : une scène qui le veut (ranger un objet, tracer une route) suit le doigt après le toucher,
   avec press() avant le toucher, dragMove(x, y) pendant et dragEnd(x, y) quand le doigt se lève. */
let drag = null;
canvas.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); if (G.name !== 'titre') startMusic();
  if (G.scene && G.scene.press) G.scene.press();
  tapAt(e.clientX, e.clientY);
  drag = G.scene && G.scene.dragMove && !G.trans && !G.prize ? { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, gen: G.gen } : null;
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

/* Au clavier : les flèches ou Tab passent d'une chose à toucher à la suivante, Entrée ou Espace la touche, Échap revient à la carte. */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !G.scene) return;
  const list = targets(), big = list.length === 1 && list[0].r > 5000;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault(); initAudio(); G.idle = 0; if (G.trans) return;
    if (big) list[0].tap(); else if (G.focus >= 0 && list[G.focus]) list[G.focus].tap(); else G.focus = Math.min(hudTargets().length, list.length - 1);
  } else if (['Tab', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) >= 0) {
    e.preventDefault(); G.idle = 0; if (!list.length) return;
    const prev = e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    G.focus = G.focus < 0 ? (prev ? list.length - 1 : 0) : mod(G.focus + (prev ? -1 : 1), list.length);
  } else if (e.key === 'Escape' && G.name !== 'titre' && G.name !== 'carte' && !G.prize) go('carte', { data: G.owed ? { won: G.owed } : {} });
});

/* ---------- passage d'une scène à l'autre : un rond qui se referme puis se rouvre ---------- */
function go(name, o) {
  if (G.trans) return; o = o || {};
  G.trans = { k: 0, dir: 1, x: o.x === undefined ? view.W / 2 : o.x, y: o.y === undefined ? view.H / 2 : o.y, next: name, data: o.data || {} };
  sfx.whoosh();
}
function swap(name, data) {
  G.gen++; G.timers = []; G.tweens = []; G.parts = []; G.prize = null; G.owed = null; G.idle = 0; G.focus = -1;
  G.name = name; G.scene = SCENES[name](data || {}); G.scene.layout(); if (G.scene.start) G.scene.start();
}
function stepTrans(dt) {
  const T = G.trans; T.k += dt * T.dir / .42;
  if (T.dir > 0 && T.k >= 1) { T.k = 1; T.dir = -1; swap(T.next, T.data); T.x = view.W / 2; T.y = view.H / 2; }
  else if (T.dir < 0 && T.k <= 0) G.trans = null;
}
function drawTrans(c) {
  const T = G.trans, v = view, far = Math.hypot(Math.max(T.x, v.W - T.x), Math.max(T.y, v.H - T.y)) + 14;
  const e = T.k * T.k * (3 - 2 * T.k), r = far * (1 - e);
  c.beginPath(); c.rect(-2, -2, v.W + 4, v.H + 4);
  if (r > .5) { c.moveTo(T.x + r, T.y); c.arc(T.x, T.y, r, 0, TAU, true); }
  c.fillStyle = K.rose; c.fill('evenodd');
  if (r > .5) { c.beginPath(); c.arc(T.x, T.y, r, 0, TAU); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(T.x, T.y, r + 11, 0, TAU); seam(c, '#fff', 2.6, [8, 9]); }
}

/* ---------- l'étoile gagnée à la fin d'une aventure ----------
   stay : on reste ensuite dans la scène pour continuer à jouer ; l'étoile rejoindra la carte quand on y retournera. */
function win(key, stay) {
  if (G.prize) return;
  save.stars[key] = true; persist();
  G.prize = { key, stay: !!stay, t: 0, s: 0, gone: false };
  sfx.star(); tw(G.prize, { s: 1 }, .7, back);
  for (let i = 0; i < 3; i++) after(i * .5, () => fx.confetti(22));
  after(4.2, leavePrize);
}
function leavePrize() {
  const P = G.prize; if (!P || P.gone || P.t < .9) return; P.gone = true;
  if (P.stay) { G.prize = null; G.owed = P.key; G.idle = 0; } else go('carte', { data: { won: P.key } });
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
    if (T.id === 'guide') { c.beginPath(); c.arc(0, 0, T.r - 2.5, 0, TAU); c.clip(); const s = T.r / 37; c.translate(0, 59 * s); c.scale(s, s); drawUnicorn(c, G.t, { mood: G.idle > 90 ? 'happy' : '' }); }
    else drawIcon(c, T.id, T.r, (T.id === 'music' && !snd.music) || (T.id === 'voice' && !snd.voice));
    c.restore();
  }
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
/* La main qui montre où toucher : elle vient quand on n'a rien touché depuis un moment, ou quand on demande à Praline. */
function drawHint(c) {
  if (G.trans || G.prize || !G.scene.hint) return;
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
  drawHint(c); drawFocus(c);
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
  swap(saved && saved.on ? 'carte' : 'titre', {});
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.load) document.fonts.load('40px "Cherry Bomb One"').catch(() => {});
}
/* Si la page est mise à jour pendant qu'on joue, on revient sur la carte plutôt qu'à l'écran de titre : les étoiles, elles, sont déjà sauvegardées. */
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ on: G.name !== 'titre' }));
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
