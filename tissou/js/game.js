'use strict';
/* Tissou la petite araignée — le moteur : commandes, physique, méchants, caméra, affichage et écrans. */

const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const approach = (v, target, step) => v < target ? Math.min(v + step, target) : Math.max(v - step, target);

const HERO_HW = 17, HERO_H = 46;                 // demi-largeur et hauteur de la boîte du héros
const GRAV = 1900, JUMP = 780, JUMP2 = 680, BOUNCE = 1100, SPEED = 250;
const TRAMP_H = 30;                              // hauteur de la toile-trampoline
const NEED = ['coin', 'mush', 'flower', 'poop']; // ce qu'il faut tout attraper avant l'escabeau
const STEP = 1 / 120;
const NAMES = {
  coin: 'Une pièce d\'or !', mush: 'Un champignon magique ! Tissou devient super fort !', flower: 'Une jolie fleur !',
  poop: 'Un gros caca ! Beurk !', heart: 'Un cœur de vie !',
};

/* ---------- sauvegarde (sur cet appareil seulement) ---------- */
const save = { done: [false, false, false], sound: true, music: true, voice: true, last: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem('tissou.v1') || '{}')); } catch (e) {}
if (!Array.isArray(save.done)) save.done = [false, false, false];
function persist() { try { localStorage.setItem('tissou.v1', JSON.stringify(save)); } catch (e) {} }
snd.sound = save.sound !== false; snd.music = save.music !== false; snd.voice = save.voice !== false;

/* ---------- état du jeu ---------- */
const view = { W: 0, H: 0, dpr: 1, scale: 1, vw: 0, vh: 0, below: 110, hud: 1, safe: { t: 0, r: 0, b: 0, l: 0 } };
const G = {
  mode: 'menu', paused: false, li: 0, L: null, hero: null, cam: { x: 0, y: 0, lead: 1 }, t: 0,
  parts: [], shots: [], flies: [], jumpBuf: 0, webCd: 0, ready: false, readyT: 0, winT: 0, winShown: false,
  sinceGot: 0, spawnT: 0, shake: 0, named: {}, toldMissing: false, hudPos: {}, pulse: {}, grrT: 0, wrapSaid: false,
};

/* ---------- commandes : clavier et gros boutons tactiles ---------- */
const kb = {}, pd = {};
const held = k => !!(kb[k] || pd[k]);
function press(k) { if (k === 'jump') G.jumpBuf = .16; else if (k === 'web') shoot(); }
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', Space: 'jump', KeyW: 'jump', KeyX: 'web', KeyF: 'web', Enter: 'web', ShiftLeft: 'web' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.mode === 'play') togglePause(); return; }
  const k = KEYMAP[e.code]; if (!k || G.mode === 'menu' || G.paused) return;
  e.preventDefault(); if (!kb[k]) { kb[k] = true; press(k); }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) kb[k] = false; });
addEventListener('blur', () => { for (const k in kb) kb[k] = false; for (const k in pd) pd[k] = false; padPointers.clear(); paintPad(); });

const padPointers = new Map(); // doigt -> bouton tenu
function padKeyAt(x, y) { const el = document.elementFromPoint(x, y), b = el && el.closest ? el.closest('[data-key]') : null; return b ? b.dataset.key : null; }
function refreshPad() {
  const now = {}; for (const k of padPointers.values()) if (k) now[k] = true;
  for (const k of ['left', 'right', 'jump', 'web']) { if (now[k] && !pd[k]) { pd[k] = true; press(k); } else if (!now[k]) pd[k] = false; }
  paintPad();
}
function paintPad() { document.querySelectorAll('[data-key]').forEach(b => b.classList.toggle('down', !!pd[b.dataset.key])); }
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('[data-key]'); if (!b) return;
  e.preventDefault(); padPointers.set(e.pointerId, b.dataset.key); refreshPad();
}, { passive: false });
document.addEventListener('pointermove', e => { if (!padPointers.has(e.pointerId)) return; const k = padKeyAt(e.clientX, e.clientY); if (k !== padPointers.get(e.pointerId)) { padPointers.set(e.pointerId, k); refreshPad(); } });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => { if (padPointers.delete(e.pointerId)) refreshPad(); });
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#pad')) e.preventDefault(); });

/* ---------- taille de l'écran ---------- */
function resize() {
  const v = view;
  v.dpr = Math.min(window.devicePixelRatio || 1, 2);
  v.W = window.innerWidth; v.H = window.innerHeight;
  canvas.width = Math.round(v.W * v.dpr); canvas.height = Math.round(v.H * v.dpr);
  v.scale = Math.min(v.H / 500, v.W / 600);
  v.vw = v.W / v.scale; v.vh = v.H / v.scale;
  v.below = 105 + Math.max(0, v.vh - 500) * .45;   // place sous le sol (plus grande en portrait, pour les boutons)
  v.hud = clamp(Math.min(v.W, v.H) / 430, .75, 1.5);
  const cs = getComputedStyle($('probe'));
  v.safe.t = parseFloat(cs.paddingTop) || 0; v.safe.r = parseFloat(cs.paddingRight) || 0; v.safe.b = parseFloat(cs.paddingBottom) || 0; v.safe.l = parseFloat(cs.paddingLeft) || 0;
}
addEventListener('resize', () => { resize(); if (G.mode === 'menu') layoutMenuHero(); });

/* ---------- chargement d'un monde ---------- */
function loadLevel(i) {
  const src = LEVELS[i];
  const L = {
    i, name: src.name, theme: src.theme, length: src.length, spawnEvery: src.spawnEvery,
    solids: src.solids.map(s => Object.assign({}, s)),
    plats: src.plats.map(p => { const q = Object.assign({ kind: 'plank', sq: 0 }, p); if (q.kind === 'tramp') { q.base = q.y; q.y -= TRAMP_H; } return q; }),
    items: src.items.map((a, k) => ({ t: a[0], x: a[1], gy: a[2], lift: a[3] === undefined ? LIFT[a[0]] : a[3], taken: false, col: PETALS[k % PETALS.length], ph: k * 1.3 })),
    foes: src.foes.map((a, k) => a[0] === 'walker'
      ? { kind: 'walker', x: a[1], y: a[2], min: a[3], max: a[4], dir: k % 2 ? 1 : -1, walk: 0, state: 'live', seed: k * 2.4, t: 0 }
      : { kind: 'flyer', x: a[1], y: a[2], by: a[2], min: a[3], max: a[4], dir: k % 2 ? 1 : -1, state: 'live', seed: k * 2.4, t: 0 }),
    ladder: Object.assign({}, src.ladder), total: {}, got: {}, gaps: [], decor: [],
  };
  for (const n of NEED) { L.total[n] = L.items.filter(it => it.t === n).length; L.got[n] = 0; }
  const lad = L.ladder;
  for (let k = 1; k <= LADDER.steps; k++) L.plats.push({ x: lad.x + LADDER.run * k - 6, y: lad.y - LADDER.rise * k, w: LADDER.stepW, kind: 'step' });
  L.plats.push({ x: lad.x + LADDER.topX, y: lad.y - LADDER.rise * (LADDER.steps + 1), w: LADDER.topW, kind: 'top' });
  // les trous entre deux morceaux de sol (remplis d'eau au jardin et dans la forêt)
  const grounds = L.solids.filter(s => !s.mound).sort((a, b) => a.x - b.x);
  for (let k = 0; k + 1 < grounds.length; k++) L.gaps.push({ x0: grounds[k].x + grounds[k].w, x1: grounds[k + 1].x });
  // décor posé au hasard (toujours le même pour un monde donné)
  const kinds = { garden: ['bush', 'tuft', 'tuft', 'rock', 'fence', 'tuft'], forest: ['fern', 'bush', 'tuft', 'rock', 'fern', 'tuft'], roofs: ['chimney', 'antenna', 'tank', 'antenna'] }[L.theme];
  L.solids.forEach((s, si) => {
    let x = Math.max(s.x, -200) + 50 + hash2(si, 1) * 80, n = 0;
    const end = Math.min(s.x + s.w, L.length + 400) - 60;
    while (x < end) {
      const r = hash2(si * 97 + n, 3), k = kinds[Math.floor(hash2(si * 31 + n, 7) * kinds.length)];
      const nearLadder = x > lad.x - 90 && x < lad.x + 340, nearTramp = L.plats.some(p => p.kind === 'tramp' && x > p.x - 50 && x < p.x + p.w + 50);
      if (!nearLadder && !nearTramp && !(s.mound && (x < s.x + 30 || x > s.x + s.w - 30))) L.decor.push({ k, x, y: s.y, s: .8 + r * .5 });
      x += (L.theme === 'roofs' ? 200 : 120) + r * 190; n++;
    }
  });
  G.L = L; G.li = i;
  G.hero = { x: src.start, y: 0, vx: 0, vy: 0, face: 1, ground: true, moving: false, coyote: 0, air: 1, walk: 0, sx: 1, sy: 1, inv: 0, power: 0, hearts: 3, mood: '', moodT: 0, dizzy: 0, thread: 0, safeX: src.start, safeY: 0, blink: false, onTop: false };
  G.parts.length = 0; G.shots.length = 0; G.flies.length = 0;
  G.ready = false; G.readyT = 0; G.winT = 0; G.winShown = false; G.sinceGot = 0; G.spawnT = 0; G.toldMissing = false; G.jumpBuf = 0; G.shake = 0; G.pulse = {};
  stepCam(1, true);
}
function remaining() { let n = 0; for (const k of NEED) n += G.L.total[k] - G.L.got[k]; return n; }
function itemPos(it) { return { x: it.x, y: it.gy - it.lift + (it.t === 'coin' || it.t === 'heart' ? Math.sin(G.t * 3 + it.ph) * 4 : 0) }; }

/* ---------- particules ---------- */
function part(o) { if (G.parts.length < 400) G.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, life: .6, sz: 5, col: '#fff', rot: 0, vr: 0, k: 'dot' }, o, { max: o.life || .6 })); }
function burst(x, y, k, n, col, speed) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (speed || 170) * (.4 + Math.random() * .8); part({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 500, life: .45 + Math.random() * .4, sz: 4 + Math.random() * 5, col: Array.isArray(col) ? col[i % col.length] : col, rot: Math.random() * 6, vr: (Math.random() - .5) * 12 }); } }
function puff(x, y, n) { for (let i = 0; i < n; i++) part({ k: 'puff', x: x + (Math.random() - .5) * 26, y: y - 3, vx: (Math.random() - .5) * 90, vy: -20 - Math.random() * 40, life: .35, sz: 7 + Math.random() * 6, col: 'rgba(255,255,255,.85)' }); }
function stepParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { G.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
}
function drawParts(c) {
  for (const p of G.parts) {
    const a = clamp(p.life / p.max * 1.6, 0, 1); c.globalAlpha = a; c.fillStyle = p.col;
    if (p.k === 'star' || p.k === 'spark') { starPath(c, p.x, p.y, p.sz * 1.5, p.sz * .6, p.k === 'spark' ? 4 : 5, p.rot); c.fill(); }
    else if (p.k === 'conf' || p.k === 'petal') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); if (p.k === 'petal') { c.beginPath(); c.ellipse(0, 0, p.sz, p.sz * .6, 0, 0, TAU); c.fill(); } else c.fillRect(-p.sz, -p.sz * .45, p.sz * 2, p.sz * .9); c.restore(); }
    else if (p.k === 'heart') { heartPath(c, p.x, p.y, p.sz); c.fill(); }
    else if (p.k === 'ring') { c.strokeStyle = p.col; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, (1 - p.life / p.max) * p.sz * 6 + 6, 0, TAU); c.stroke(); }
    else { c.beginPath(); c.arc(p.x, p.y, p.sz * (p.k === 'puff' ? 1.3 - a * .5 : 1), 0, TAU); c.fill(); }
  }
  c.globalAlpha = 1;
}

/* ---------- le héros ---------- */
function setMood(m, d) { G.hero.mood = m; G.hero.moodT = d; }
function respawn() {
  const h = G.hero;
  h.x = h.safeX; h.y = h.safeY - 240; h.vx = 0; h.vy = 0; h.thread = 1; h.inv = Math.max(h.inv, 1.4); h.ground = false; sfx.hop();
}
function hurt(fromX) {
  const h = G.hero; if (h.inv > 0 || h.power > 0 || h.dizzy > 0) return;
  h.hearts--; h.inv = 1.7; h.vx = (h.x < fromX ? -1 : 1) * 300; h.vy = -430; h.ground = false; setMood('ouch', .7); G.shake = .25; sfx.ouch(); G.pulse.heart = 1;
  burst(h.x, h.y - 26, 'star', 5, '#fff', 150);
  if (h.hearts <= 0) { h.dizzy = 1.5; setMood('dizzy', 1.5); sfx.dizzy(); say('Oh là là ! Tissou a la tête qui tourne. On repart !', true); }
}
function stepHero(dt) {
  const h = G.hero, L = G.L, play = G.mode === 'play';
  // humeur, clignement, invincibilité, pouvoir
  if (h.moodT > 0) { h.moodT -= dt; if (h.moodT <= 0 && G.mode !== 'win') h.mood = ''; }
  h.blink = (G.t % 3.4) > 3.25;
  h.inv = Math.max(0, h.inv - dt);
  if (h.power > 0) { h.power = Math.max(0, h.power - dt); if (Math.random() < dt * 22) part({ k: 'spark', x: h.x + (Math.random() - .5) * 44, y: h.y - 8 - Math.random() * 50, vy: -30, life: .5, sz: 4, col: 'hsl(' + (Math.random() * 360 | 0) + ' 95% 65%)' }); }
  if (h.dizzy > 0) { h.dizzy -= dt; if (h.dizzy <= 0) { h.hearts = 3; G.pulse.heart = 1; respawn(); } }

  let dir = 0;
  if (play && h.dizzy <= 0 && h.thread <= 0) dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
  h.vx = approach(h.vx, dir * SPEED * (h.power > 0 ? 1.15 : 1), (h.ground ? 2600 : 1800) * dt);
  if (dir) h.face = dir;
  h.moving = h.ground && Math.abs(h.vx) > 30;
  if (h.moving) h.walk += Math.abs(h.vx) * dt * .075;

  // saut (avec un peu de marge : juste après avoir quitté le bord, ou juste avant de toucher le sol) et deuxième saut en l'air
  h.coyote = h.ground ? .12 : Math.max(0, h.coyote - dt);
  if (G.jumpBuf > 0 && play && h.dizzy <= 0 && h.thread <= 0) {
    if (h.coyote > 0) { h.vy = -JUMP * (h.power > 0 ? 1.1 : 1); h.coyote = 0; h.ground = false; G.jumpBuf = 0; h.sx = .8; h.sy = 1.25; sfx.jump(); puff(h.x, h.y, 3); }
    else if (h.air > 0) { h.air--; h.vy = -JUMP2; G.jumpBuf = 0; h.sx = .85; h.sy = 1.2; sfx.jump2(); part({ k: 'ring', x: h.x, y: h.y - 6, life: .35, sz: 6, col: '#fff' }); }
  }
  G.jumpBuf = Math.max(0, G.jumpBuf - dt);
  h.vy = Math.min(h.vy + GRAV * dt, 1050);
  if (h.thread > 0) h.vy = Math.min(h.vy, 250);   // il redescend doucement au bout de son fil

  // déplacement horizontal, puis murs
  h.x = clamp(h.x + h.vx * dt, 26, L.length - 26);
  for (const s of L.solids) {
    if (h.y > s.y + 10 && h.y - HERO_H < s.y + s.h && h.x + HERO_HW > s.x && h.x - HERO_HW < s.x + s.w) {
      h.x = h.x < s.x + s.w / 2 ? s.x - HERO_HW : s.x + s.w + HERO_HW; h.vx = 0;
    }
  }
  // déplacement vertical, puis atterrissage sur la surface la plus haute traversée
  const prev = h.y, wasGround = h.ground; h.y += h.vy * dt; h.ground = false; h.onTop = false;
  let land = null;
  if (h.vy >= 0) {
    for (const s of L.solids) if (h.x + HERO_HW > s.x && h.x - HERO_HW < s.x + s.w && prev <= s.y + 10 && h.y >= s.y && (!land || s.y < land.y)) land = s;
    for (const p of L.plats) if (h.x + HERO_HW - 4 > p.x && h.x - HERO_HW + 4 < p.x + p.w && prev <= p.y + 4 && h.y >= p.y && (!land || p.y < land.y)) land = p;
  }
  if (land) {
    h.y = land.y;
    if (land.kind === 'tramp') { h.vy = -BOUNCE; land.sq = 1; h.air = 1; h.sx = .75; h.sy = 1.3; sfx.boing(); if (h.thread > 0) h.thread = 0; }
    else {
      if (!wasGround && h.vy > 320) { h.sx = 1.25; h.sy = .78; sfx.land(); puff(h.x, h.y, 3); }
      h.vy = 0; h.ground = true; h.air = 1; h.thread = 0;
      if (land.kind === 'top') h.onTop = true;
      if (land.h && h.x - 22 > land.x && h.x + 22 < land.x + land.w) { h.safeX = h.x; h.safeY = land.y; }
    }
  }
  // tombé dans un trou : un fil de soie le ramène, sans rien perdre
  if (h.y > 330) { if (THEMES[L.theme].water) { sfx.splash(); burst(h.x, 40, 'dot', 10, '#bfe9ff', 220); } respawn(); }
  // le corps reprend sa forme
  h.sx += (1 - h.sx) * Math.min(1, dt * 12); h.sy += (1 - h.sy) * Math.min(1, dt * 12);
  for (const p of L.plats) if (p.sq > 0) p.sq = Math.max(0, p.sq - dt * 4);
}

/* ---------- la toile ---------- */
function shoot() {
  const h = G.hero; if (G.mode !== 'play' || G.paused || G.webCd > 0 || h.dizzy > 0 || h.thread > 0) return;
  G.webCd = .3;
  // vise tout seul le méchant le plus proche
  let best = null, bd = 440;
  for (const e of G.L.foes) { if (e.dead || e.state !== 'live') continue; const d = Math.hypot(e.x - h.x, (e.y - 20) - (h.y - 28)); if (d < bd) { bd = d; best = e; } }
  if (best) h.face = best.x >= h.x ? 1 : -1;
  G.shots.push({ x: h.x + h.face * 18, y: h.y - 28, vx: h.face * 720, vy: 0, life: .6, target: best });
  sfx.web();
}
function stepShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i], e = s.target; s.life -= dt;
    if (e && !e.dead && e.state === 'live') { const dx = e.x - s.x, dy = (e.y - 20) - s.y, d = Math.hypot(dx, dy) || 1; s.vx = dx / d * 720; s.vy = dy / d * 720; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    let hit = null;
    for (const f of G.L.foes) if (!f.dead && f.state === 'live' && Math.hypot(f.x - s.x, (f.y - 20) - s.y) < 26) { hit = f; break; }
    if (hit) {
      hit.state = 'wrap'; hit.wob = 1; sfx.wrap(); burst(hit.x, hit.y - 20, 'dot', 8, '#fff', 160);
      if (!G.wrapSaid) { G.wrapSaid = true; say('Dans la toile !'); }
      G.shots.splice(i, 1);
    } else if (s.life <= 0) { puff(s.x, s.y + 3, 2); G.shots.splice(i, 1); }
  }
}

/* ---------- les petits méchants ---------- */
function stepFoes(dt) {
  const h = G.hero, L = G.L, play = G.mode === 'play';
  G.grrT -= dt;
  for (let i = L.foes.length - 1; i >= 0; i--) {
    const e = L.foes[i]; e.t += dt;
    if (e.dead) { L.foes.splice(i, 1); continue; }
    if (e.state === 'squash') { e.st -= dt; if (e.st <= 0) { e.dead = true; burst(e.x, e.y - 14, 'star', 6, ['#fff', '#ffe14a']); } continue; }
    if (e.state === 'wrap') { e.wob = Math.max(0, e.wob - dt * 2); }
    else {
      const dx = h.x - e.x, near = play && h.dizzy <= 0 && Math.abs(dx) < 300 && Math.abs(h.y - (e.kind === 'walker' ? e.y : e.by + 60)) < 190;
      if (e.kind === 'walker') {
        const was = e.angry; e.angry = near && h.x > e.min - 60 && h.x < e.max + 60;
        if (e.angry && !was && G.grrT <= 0) { sfx.grr(); G.grrT = 2.5; }
        const sp = e.angry ? 76 : 40;
        if (e.angry) { if (Math.abs(dx) > 6) { e.dir = dx > 0 ? 1 : -1; e.x = clamp(e.x + e.dir * sp * dt, e.min, e.max); e.walk += sp * dt * .12; } }
        else { e.x += e.dir * sp * dt; e.walk += sp * dt * .12; if (e.x <= e.min) { e.x = e.min; e.dir = 1; } else if (e.x >= e.max) { e.x = e.max; e.dir = -1; } }
      } else {
        e.angry = near || !!e.free;
        if (e.free) { if (Math.abs(dx) > 6) { e.dir = dx > 0 ? 1 : -1; e.x += e.dir * 58 * dt; } e.by = approach(e.by, h.y - 62, 44 * dt); }
        else if (near) { const tx = clamp(h.x, e.min, e.max); if (Math.abs(tx - e.x) > 6) { e.dir = tx > e.x ? 1 : -1; e.x += e.dir * 60 * dt; } }
        else { e.x += e.dir * 34 * dt; if (e.x <= e.min) { e.x = e.min; e.dir = 1; } else if (e.x >= e.max) { e.x = e.max; e.dir = -1; } }
        e.y = e.by + Math.sin(e.t * 1.7 + e.seed) * (e.free ? 20 : 36) + 20;
      }
    }
    // rencontre avec Tissou
    if (!play || h.dizzy > 0) continue;
    const ey = e.y - 20;
    if (Math.abs(h.x - e.x) < HERO_HW + 19 && h.y > ey - 20 && h.y - HERO_H < ey + 19) {
      const above = h.vy > 60 && h.y - h.vy * dt * 2 <= ey + 6;
      if (e.state === 'wrap') { if (above) { h.vy = -720; h.air = 1; e.wob = 1; sfx.boing(); } continue; }
      if (h.power > 0 || above) {
        e.state = 'squash'; e.st = .45; sfx.stomp(); burst(e.x, ey, 'star', 6, '#fff', 190);
        if (above) { h.vy = -560; h.air = 1; h.sx = .85; h.sy = 1.2; }
      } else hurt(e.x);
    }
  }
  // de temps en temps, un zinzin arrive de loin pour embêter Tissou (un seul à la fois, jamais près de l'escabeau)
  if (play && !G.ready) {
    G.spawnT += dt;
    if (G.spawnT > L.spawnEvery) {
      const busy = L.foes.some(e => e.state === 'live' && (e.free || Math.abs(e.x - h.x) < 560));
      if (!busy && h.x < L.ladder.x - 380 && h.x > 300) {
        const side = h.face, x = side > 0 ? G.cam.x + view.vw + 60 : G.cam.x - 60;
        L.foes.push({ kind: 'flyer', free: true, x, y: h.y - 100, by: h.y - 120, min: -1e9, max: 1e9, dir: -side, state: 'live', seed: Math.random() * 6, t: 0 });
        sfx.buzz(); G.spawnT = 0;
      } else G.spawnT = L.spawnEvery - 5;
    }
  }
}

/* ---------- ramasser ---------- */
function collect(it) {
  const L = G.L, h = G.hero, p = itemPos(it);
  it.taken = true; G.sinceGot = 0; G.pulse[it.t] = 1;
  if (it.t === 'coin') { L.got.coin++; sfx.coin(L.got.coin); burst(p.x, p.y, 'spark', 6, ['#ffe14a', '#fff']); }
  else if (it.t === 'mush') { L.got.mush++; sfx.mush(); h.power = 8; setMood('yay', 1.2); burst(p.x, p.y, 'star', 12, ['#ff5fa8', '#ffe14a', '#6fe3ff', '#b6ff6a'], 240); }
  else if (it.t === 'flower') { L.got.flower++; sfx.flower(); burst(p.x, p.y, 'petal', 9, [it.col, '#ffd23f']); }
  else if (it.t === 'poop') { L.got.poop++; sfx.poop(); for (let i = 0; i < 8; i++) part({ k: 'puff', x: p.x + (Math.random() - .5) * 30, y: p.y - 10, vx: (Math.random() - .5) * 130, vy: -50 - Math.random() * 90, life: .8, sz: 10 + Math.random() * 8, col: 'rgba(150,200,70,.75)' }); setMood('ouch', .5); }
  else if (it.t === 'heart') { h.hearts = Math.min(5, h.hearts + 1); G.pulse.heart = 1; sfx.heart(); burst(p.x, p.y, 'heart', 7, ['#ff4d6d', '#ff9db0']); }
  // l'objet s'envole vers son compteur
  const v = view; G.flies.push({ t: it.t, x: (p.x - G.cam.x) * v.scale, y: (p.y - G.cam.y) * v.scale, k: 0 });
  // la voix dit le nom de la chose la première fois
  if (!G.named[it.t]) { G.named[it.t] = true; say(NAMES[it.t]); } else if (it.t === 'poop' && Math.random() < .5) say('Beurk !');
  if (!G.ready && remaining() === 0) { G.ready = true; G.readyT = 0; sfx.ready(); say('Bravo ! Tu as tout trouvé ! Maintenant, saute tout en haut de l\'escabeau !', true); }
}
function stepItems() {
  const h = G.hero; if (G.mode !== 'play') return;
  const reach = h.power > 0 ? 50 : 40;
  for (const it of G.L.items) { if (it.taken) continue; const p = itemPos(it); if (Math.abs(p.x - h.x) < reach && Math.abs(p.y - (h.y - 24)) < reach + 4) collect(it); }
}

/* ---------- la flèche qui montre où aller ---------- */
function hintTarget() {
  const L = G.L, h = G.hero;
  if (G.mode !== 'play') return null;
  const topY = L.ladder.y - LADDER.rise * (LADDER.steps + 1);
  if (G.ready) return { x: L.ladder.x + LADDER.topX + LADDER.topW / 2, y: topY - 46, t: 'ladder' };
  if (remaining() > 3 && h.x < L.ladder.x - 420 && G.sinceGot < 14) return null;
  let best = null, bd = 1e9;
  for (const it of L.items) { if (it.taken || it.t === 'heart') continue; const d = Math.abs(it.x - h.x) + Math.abs(it.gy - h.y) * .5; if (d < bd) { bd = d; best = it; } }
  return best ? { x: best.x, y: best.gy - best.lift - 34, t: best.t } : null;
}
function arrow(c, x, y, ang, k) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(k, k);
  c.beginPath(); c.moveTo(0, 20); c.lineTo(-17, 0); c.lineTo(-7, 0); c.lineTo(-7, -20); c.lineTo(7, -20); c.lineTo(7, 0); c.lineTo(17, 0); c.closePath(); paint(c, '#ffc934', 3.5);
  c.restore();
}
function drawHint(c) {
  const tg = hintTarget(); if (!tg) return;
  const v = view, x0 = G.cam.x + 46, x1 = G.cam.x + v.vw - 46, bob = Math.sin(G.t * 6) * 6;
  if (tg.x < x0 || tg.x > x1) { // hors de l'écran : flèche sur le bord, avec l'image de ce qu'on cherche
    const left = tg.x < x0, ax = left ? x0 + bob : x1 - bob, ay = clamp(tg.y, G.cam.y + 150, -70);
    arrow(c, ax, ay, left ? Math.PI / 2 : -Math.PI / 2, 1.15);
    if (tg.t === 'ladder') { starPath(c, ax + (left ? 46 : -46), ay, 15, 7, 5, -Math.PI / 2); paint(c, '#ffd23f', 3); }
    else { disc(c, ax + (left ? 48 : -48), ay, 21, '#fffdf5', 3); drawIcon(c, tg.t, ax + (left ? 48 : -48), ay, .9); }
  } else if (tg.t === 'ladder') arrow(c, tg.x - 14, tg.y - 110 + bob, 0, 1.2);
  else arrow(c, tg.x, tg.y + bob, 0, .95);
}
/* Bulle au-dessus de l'escabeau : ce qu'il manque encore. */
function missingShown() { const L = G.L; return !G.ready && G.mode === 'play' && G.hero.x > L.ladder.x - 330; }
function drawMissing(c) {
  const L = G.L; if (!missingShown()) return;
  const list = NEED.filter(k => L.total[k] > L.got[k]); if (!list.length) return;
  const w = list.length * 74 + 18, x = L.ladder.x + LADDER.topX + LADDER.topW / 2 - 14 - w / 2, y = L.ladder.y - LADDER.rise * (LADDER.steps + 1) - 150;
  rrect(c, x, y, w, 50, 18); paint(c, '#fffdf5', 3.5);
  c.beginPath(); c.moveTo(x + w / 2 - 11, y + 49); c.lineTo(x + w / 2, y + 64); c.lineTo(x + w / 2 + 11, y + 49); c.fillStyle = '#fffdf5'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#fffdf5'; c.fillRect(x + w / 2 - 10, y + 44, 20, 6);
  c.font = '800 22px "Baloo 2", system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
  list.forEach((k, i) => { const cx = x + 30 + i * 74; drawIcon(c, k, cx, y + 25, .78); c.fillStyle = INK; c.fillText('×' + (L.total[k] - L.got[k]), cx + 17, y + 27); });
}

/* ---------- caméra ---------- */
function stepCam(dt, snap) {
  const h = G.hero, L = G.L, v = view, cam = G.cam;
  cam.lead += (h.face - cam.lead) * Math.min(1, dt * 2.2);
  let tx = h.x - v.vw * (G.mode === 'win' && v.W > v.H ? .76 : .5 - .12 * cam.lead);
  tx = L.length > v.vw ? clamp(tx, 0, L.length - v.vw) : (L.length - v.vw) / 2;
  const base = v.below - v.vh, ty = Math.min(base, h.y - HERO_H - v.vh * .34);
  if (snap) { cam.x = tx; cam.y = ty; cam.lead = h.face; }
  else { cam.x += (tx - cam.x) * Math.min(1, dt * 7); cam.y += (ty - cam.y) * Math.min(1, dt * 4); }
}

/* ---------- une tranche de temps ---------- */
function update(dt) {
  G.t += dt; G.webCd = Math.max(0, G.webCd - dt); G.shake = Math.max(0, G.shake - dt); G.sinceGot += dt;
  for (const k in G.pulse) G.pulse[k] = Math.max(0, G.pulse[k] - dt * 2.5);
  stepHero(dt); stepFoes(dt); stepShots(dt); stepItems(); stepParts(dt); stepCam(dt);
  for (let i = G.flies.length - 1; i >= 0; i--) { G.flies[i].k += dt * 2.2; if (G.flies[i].k >= 1) G.flies.splice(i, 1); }
  const h = G.hero, L = G.L;
  if (G.mode === 'play') {
    if (G.ready) G.readyT += dt;
    if (h.onTop && h.ground) {
      if (G.ready) win();
      else if (!G.toldMissing) { G.toldMissing = true; say('Il manque encore des choses ! Suis la flèche !', true); }
    } else if (h.x < L.ladder.x - 400) G.toldMissing = false;
  } else if (G.mode === 'win') {
    G.winT += dt;
    if (G.winT < 3.2 && Math.random() < dt * 60) part({ k: 'conf', x: G.cam.x + Math.random() * view.vw, y: G.cam.y - 10, vx: (Math.random() - .5) * 120, vy: 120 + Math.random() * 160, g: 120, life: 3, sz: 5 + Math.random() * 4, col: ['#ff4d6d', '#ffc934', '#6fe3ff', '#8a4be8', '#62c63f', '#fff'][Math.random() * 6 | 0], rot: Math.random() * 6, vr: (Math.random() - .5) * 14 });
    if (h.ground && (G.winT * 1.6 % 1) < .05) { h.vy = -520; h.ground = false; h.face = -h.face; }
    if (!G.winShown && G.winT > 1.7) { G.winShown = true; showWin(); }
  }
}

/* ---------- affichage ---------- */
function render() {
  const c = ctx, v = view, L = G.L, h = G.hero, cam = G.cam;
  c.setTransform(v.dpr * v.scale, 0, 0, v.dpr * v.scale, 0, 0);
  c.lineCap = 'round'; c.lineJoin = 'round';
  drawBackdrop(c, L.theme, v.vw, v.vh, cam.x, cam.y, G.t);
  c.save();
  const sh = G.shake > 0 ? G.shake * 20 : 0;
  c.translate(-cam.x + (Math.random() - .5) * sh, -cam.y + (Math.random() - .5) * sh);
  const x0 = cam.x - 120, x1 = cam.x + v.vw + 120;
  for (const p of L.plats) if (p.x < x1 && p.x + p.w > x0) drawPlatStem(c, p);
  for (const p of L.plats) if (p.kind === 'stone' && p.x < x1 && p.x + p.w > x0) drawPlat(c, p, L.theme, G.t);
  for (const g of L.gaps) if (g.x0 < x1 && g.x1 > x0) drawWater(c, g.x0 - 4, g.x1 + 4, L.theme, G.t);
  for (const d of L.decor) if (d.x > x0 - 60 && d.x < x1 + 60) drawDecor(c, d, L.theme, G.t);
  L.solids.forEach((s, i) => { if (!s.mound) drawSolid(c, s, L.theme, x0, x1, i, G.t); });
  L.solids.forEach((s, i) => { if (s.mound) drawSolid(c, s, L.theme, x0, x1, i, G.t); });
  if (L.ladder.x < x1 && L.ladder.x + 320 > x0) drawLadder(c, L.ladder, G.t, G.ready, missingShown());
  for (const p of L.plats) if (p.kind !== 'stone' && p.x < x1 && p.x + p.w > x0) drawPlat(c, p, L.theme, G.t);
  for (const it of L.items) {
    if (it.taken || it.x < x0 || it.x > x1) continue;
    const p = itemPos(it);
    if (it.t === 'coin') drawCoin(c, p.x, p.y, G.t + it.ph, 1);
    else if (it.t === 'mush') drawMush(c, p.x, p.y, G.t, 1);
    else if (it.t === 'flower') drawFlower(c, it.x, it.gy, G.t, it.col, L.theme === 'roofs');
    else if (it.t === 'poop') drawPoop(c, it.x, it.gy, G.t, 1);
    else drawHeart(c, p.x, p.y, G.t, 1);
  }
  for (const e of L.foes) if (e.x > x0 && e.x < x1) (e.kind === 'walker' ? drawGrump : drawBuzz)(c, e, G.t);
  // les jets de toile
  for (const s of G.shots) {
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.beginPath(); c.moveTo(h.x + h.face * 14, h.y - 28); c.lineTo(s.x, s.y); c.stroke();
    disc(c, s.x, s.y, 8, '#fff', 2.6); c.strokeStyle = '#b9b3d9'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(s.x - 7, s.y); c.lineTo(s.x + 7, s.y); c.moveTo(s.x, s.y - 7); c.lineTo(s.x, s.y + 7); c.stroke();
  }
  // Tissou (il clignote quand il vient de se faire embêter), au bout de son fil s'il revient d'un trou
  if (h.thread > 0) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.beginPath(); c.moveTo(h.x, h.y - 52); c.lineTo(h.x, cam.y - 20); c.stroke(); }
  if (!(h.inv > 0 && h.dizzy <= 0 && Math.sin(G.t * 40) > .2)) {
    c.fillStyle = 'rgba(43,27,61,.18)'; if (h.ground) { c.beginPath(); c.ellipse(h.x, h.y + 1, 26, 6, 0, 0, TAU); c.fill(); }
    drawHero(c, h, G.t);
  }
  if (h.dizzy > 0) for (let i = 0; i < 3; i++) { const a = G.t * 6 + i * TAU / 3; c.fillStyle = '#ffe14a'; starPath(c, h.x + Math.cos(a) * 26, h.y - 62 + Math.sin(a) * 7, 7, 3, 5, a); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
  drawParts(c);
  drawMissing(c);
  drawHint(c);
  c.restore();
  if (G.mode === 'menu') drawMenuHero(c); else drawHud(c);
}
function drawHud(c) {
  const v = view, s = v.hud, L = G.L, h = G.hero;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const top = v.safe.t + 10 * s, left = v.safe.l + 12 * s;
  // les cœurs de vie
  const nh = Math.max(3, h.hearts);
  for (let i = 0; i < nh; i++) {
    const on = i < h.hearts, k = s * (on ? 1 + (i === h.hearts - 1 ? (G.pulse.heart || 0) * .45 : 0) : .9);
    c.save(); c.translate(left + 16 * s + i * 31 * s, top + 19 * s); c.scale(k, k); heartPath(c, 0, 0, 11); paint(c, on ? '#ff4d6d' : 'rgba(255,255,255,.55)', on ? 3 : 2.4); c.restore();
  }
  // les quatre compteurs
  const cw = 86 * s, ch = 38 * s, gap = 7 * s, total = 4 * cw + 3 * gap;
  const two = (v.W - total) / 2 < left + 5 * 31 * s + 12 * s || (v.W - total) / 2 < v.safe.r + 70;
  const x0 = (v.W - total) / 2, y0 = top + (two ? 56 * s : 0);
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 ' + (19 * s) + 'px "Baloo 2", system-ui, sans-serif';
  NEED.forEach((k, i) => {
    const x = x0 + i * (cw + gap), done = L.got[k] >= L.total[k], pu = G.pulse[k] || 0;
    rrect(c, x, y0, cw, ch, ch / 2); paint(c, done ? '#c4f59a' : '#fffdf5', 2.8 * s);
    drawIcon(c, k, x + 21 * s, y0 + ch / 2, s * (.72 + pu * .35));
    c.fillStyle = INK; c.fillText(L.got[k] + '/' + L.total[k], x + 40 * s, y0 + ch / 2 + 1.5 * s);
    G.hudPos[k] = { x: x + 21 * s, y: y0 + ch / 2 };
  });
  G.hudPos.heart = { x: left + 16 * s + (h.hearts - 1) * 31 * s, y: top + 19 * s };
  for (const f of G.flies) { const p = G.hudPos[f.t]; if (!p) continue; const e = f.k * f.k * (3 - 2 * f.k); drawIcon(c, f.t, f.x + (p.x - f.x) * e, f.y + (p.y - f.y) * e - Math.sin(f.k * Math.PI) * 40, s * (1.1 - e * .35)); }
}
/* Sur l'écran d'accueil : un grand Tissou qui se balance au bout de son fil. */
const menuHero = { x: 0, top: 0, s: 2 };
function layoutMenuHero() {
  const v = view, lg = document.querySelector('.logo').getBoundingClientRect(), tg = document.querySelector('.tagline').getBoundingClientRect(), wr = $('worlds').getBoundingClientRect();
  if (!wr.width) return;
  // deux places possibles : à droite du titre, ou entre le titre et les mondes ; on garde celle où il est le plus grand
  const right = Math.max(lg.right, tg.right) + 14, wTop = wr.top - 12, mast = tg.bottom + 10;
  const aW = v.W - v.safe.r - right, aH = wTop - v.safe.t, sA = Math.min(aW / 104, (aH - 12) / 72);
  const bH = wTop - mast, sB = Math.min(v.W / 104, (bH - 12) / 72);
  if (sA >= sB) { menuHero.s = clamp(sA, .8, 3.2); menuHero.x = right + aW * .64; menuHero.top = v.safe.t + (aH - 72 * menuHero.s) * .7; }
  else { menuHero.s = clamp(sB, .8, 3.2); menuHero.x = v.W * .62; menuHero.top = mast + (bH - 72 * menuHero.s) * .6; }
}
function drawMenuHero(c) {
  const v = view; c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const s = menuHero.s, len = Math.max(6, menuHero.top) + 20;
  c.save(); c.translate(menuHero.x, -20); c.rotate(Math.sin(G.t * 1.3) * Math.min(.14, 26 / len));
  c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len + 12 * s); c.stroke();
  c.translate(0, len + 64 * s); c.scale(s, s);
  drawHero(c, { x: 0, y: 0, face: -1, ground: false, vy: 60, vx: 0, sx: 1, sy: 1, mood: (G.t % 5) > 3.6 ? 'yay' : '', blink: (G.t % 3.4) > 3.25 }, G.t);
  c.restore();
}

/* ---------- boucle ---------- */
let lastT = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now;
  if (!G.L) return;
  if (!G.paused && !document.hidden) { acc += dt; let n = 0; while (acc >= STEP && n++ < 8) { update(STEP); acc -= STEP; } if (n >= 8) acc = 0; }
  render();
}

/* ---------- écrans : accueil, pause, bravo ---------- */
const touchy = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
function show(id, on) { $(id).hidden = !on; }
function startLevel(i) {
  initAudio(); startMusic(); hush();
  loadLevel(i); G.mode = 'play'; G.paused = false; save.last = i; persist();
  show('menu', false); show('win', false); show('pause', false); show('topbar', true); show('pad', touchy);
  say(i === 0 && !save.done[0] ? 'C\'est parti ! Attrape les pièces, les champignons, les fleurs, et les gros cacas ! Après, saute en haut de l\'escabeau !' : 'C\'est parti !', true);
}
function goMenu() {
  hush(); stopMusic(); G.mode = 'menu'; G.paused = false; loadLevel(save.last || 0);
  show('menu', true); show('win', false); show('pause', false); show('topbar', false); show('pad', false);
  paintMenu(); layoutMenuHero();
}
function togglePause() {
  if (G.mode !== 'play') return;
  G.paused = !G.paused; show('pause', G.paused); if (G.paused) { hush(); for (const k in pd) pd[k] = false; padPointers.clear(); paintPad(); }
}
function win() {
  G.mode = 'win'; G.winT = 0; setMood('yay', 99); for (const k in kb) kb[k] = false;
  sfx.win(); say('Bravo ! Tu as gagné !', true);
  save.done[G.li] = true; persist(); show('pad', false);
}
function showWin() {
  const last = G.li >= LEVELS.length - 1;
  $('win-text').textContent = last ? 'Tissou a fini tous les mondes !' : 'Tissou a tout trouvé et grimpé en haut de l\'escabeau !';
  $('win-next').textContent = last ? 'Les mondes' : 'Monde suivant';
  show('win', true);
}
function paintMenu() {
  document.querySelectorAll('.world').forEach(b => { const i = +b.dataset.level; b.querySelector('.wstar').hidden = !save.done[i]; });
  document.querySelectorAll('[data-opt]').forEach(b => b.setAttribute('aria-pressed', String(!!snd[b.dataset.opt])));
}
function buildMenu() {
  const box = $('worlds');
  LEVELS.forEach((L, i) => {
    const b = document.createElement('button'); b.className = 'world'; b.dataset.level = i; b.type = 'button';
    b.innerHTML = '<canvas width="320" height="200" aria-hidden="true"></canvas><span class="wnum">' + (i + 1) + '</span><span class="wname"></span><span class="wstar" hidden aria-label="monde réussi">★</span>';
    b.querySelector('.wname').textContent = L.name;
    const c = b.querySelector('canvas').getContext('2d');
    drawBackdrop(c, L.theme, 320, 200, 260, -150, 1.2);
    drawSolid(c, { x: -40, y: 150, w: 400, h: 200 }, L.theme, -40, 360, i, 0);
    if (i === 0) { drawFlower(c, 70, 150, 0, '#ffffff', false); drawCoin(c, 150, 100, 0, 1.3); drawPoop(c, 240, 150, 0, 1.1, true); }
    else if (i === 1) { drawMush(c, 90, 126, 0, 1.5, true); drawCoin(c, 190, 96, 0, 1.3); drawFlower(c, 260, 150, 0, '#ff9d3b', false); }
    else { drawFlower(c, 70, 150, 0, '#6fb8ff', true); drawCoin(c, 160, 92, 0, 1.3); drawHeart(c, 250, 110, 0, 1.4); }
    b.addEventListener('click', () => { sfx.click(); startLevel(i); });
    box.appendChild(b);
  });
  document.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.opt; snd[k] = !snd[k]; save[k] = snd[k]; persist(); initAudio(); applySound(); sfx.click(); paintMenu();
    if (k === 'voice' && snd.voice) say('Coucou ! C\'est Tissou !', true);
  }));
  $('btn-pause').addEventListener('click', togglePause);
  $('pause-go').addEventListener('click', togglePause);
  $('pause-again').addEventListener('click', () => startLevel(G.li));
  $('pause-menu').addEventListener('click', goMenu);
  $('win-again').addEventListener('click', () => startLevel(G.li));
  $('win-next').addEventListener('click', () => { if (G.li >= LEVELS.length - 1) goMenu(); else startLevel(G.li + 1); });
}

/* ---------- démarrage ---------- */
function start(saved) {
  resize(); buildMenu();
  if (saved && Number.isInteger(saved.li) && LEVELS[saved.li]) save.last = saved.li;
  goMenu();
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (G.mode === 'menu') layoutMenuHero(); });
}
/* Quand la page est republiée pendant qu'on joue, on retrouve le monde en cours. */
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ li: G.li }));
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
