'use strict';
/* Le Pays de Guimauve — les scènes : le titre, la carte, cinq petites aventures et la fête au château.
   Rien ne se lit, rien ne se rate, rien ne presse : on touche, et il se passe quelque chose de gentil.
   Chaque scène range ses objets dans des cases calculées d'après l'écran, couché ou debout. */
const SCENES = {};

function gain(tok) { tok.got++; tok.at = G.t; }
function hopIt(o, h) { anim(.45, (e, k) => { o.jump = Math.sin(k * PI) * (h || 1); }, () => { o.jump = 0; }, lin); }
function snowfall(c, t, n) {
  const v = view; c.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < n; i++) {
    const y = mod(hash(i + 50) + (CALM ? 0 : t * (.03 + hash(i) * .04)), 1) * v.H, x = mod(hash(i + 90) * v.W + Math.sin(t * .8 + i) * v.U, v.W);
    c.beginPath(); c.arc(x, y, 1.5 + hash(i + 20) * 2.5, 0, TAU); c.fill();
  }
}
function clouds(c, t, n, top, span, col) {
  const v = view, U = v.U;
  for (let i = 0; i < n; i++) {
    const x = mod(hash(i) * v.W * 1.3 + (CALM ? 0 : t * U * (.2 + hash(i + 3) * .25)), v.W + U * 14) - U * 7;
    c.save(); c.translate(x, top + hash(i + 7) * span); drawCloud(c, U * (5 + hash(i + 11) * 3), col || '#fff', 0); c.restore();
  }
}

/* ---------- le ciel de guimauve du titre et de la carte ---------- */
function bgMap(c, t) {
  const v = view, W = v.W, H = v.H, U = v.U;
  skyFill(c, W, H, ['#ffcfe4', '#ffe6ef', '#fff6dc']);
  clouds(c, t, 5, H * .07, H * .3);
  hillBand(c, W, H, H * .46, U * .9, '#e3d4ff', 1.2, 0);
  hillBand(c, W, H, H * .61, U * 1.1, '#c9f0dc', 2.6, 0); hillSeam(c, W, H * .61 + U * .7, U * 1.1, 2.6);
  hillBand(c, W, H, H * .79, U * .9, '#ffdce8', 4.1, 0); hillSeam(c, W, H * .79 + U * .7, U * .9, 4.1);
}

/* ---------- le titre ---------- */
SCENES.titre = () => {
  const S = { b: { x: 0, y: 0, r: 0 }, patience: 3 };
  S.layout = () => {
    const v = view;
    S.lines = v.wide ? ['Le Pays de Guimauve'] : ['Le Pays', 'de Guimauve'];
    S.size = v.wide ? Math.min(v.W * .08, v.H * .2) : Math.min(v.W * .145, v.H * .09);
    S.ty = v.safe.t + v.H * (v.wide ? .17 : .16);
    S.b.r = Math.min(v.W, v.H) * .135;
    S.us = Math.min(v.H * (v.wide ? .52 : .32), v.W * .5) / 118;
    if (v.wide) { S.ux = v.W * .33; S.uy = v.H * .88; S.b.x = v.W * .68; S.b.y = v.H * .62; }
    else { S.ux = v.W * .5; S.uy = v.H * .62; S.b.x = v.W * .5; S.b.y = v.H * .8; }
  };
  S.draw = c => {
    const t = G.t, b = S.b; bgMap(c, t);
    drawTitle(c, S.lines, view.W / 2, S.ty, S.size, t, CALM);
    shadow(c, S.ux, S.uy, 40 * S.us);
    put(c, S.ux, S.uy - (CALM ? 0 : Math.abs(Math.sin(t * 2.2)) * 6 * S.us), S.us, () => drawUnicorn(c, t, { mood: mod(t, 5) < 1.4 ? 'happy' : '' }));
    const z = CALM ? 1 : 1 + Math.sin(t * 3) * .04;
    drawBtn(c, b.x, b.y, b.r * z, K.berry);
    shape(c, [[b.x - b.r * .26, b.y - b.r * .4], [b.x + b.r * .46, b.y], [b.x - b.r * .26, b.y + b.r * .4]], '#fff', 3);
  };
  S.targets = () => [{ x: S.b.x, y: S.b.y, r: 1e5, tap: () => { sfx.pop(2); startMusic(); go('carte', { x: S.b.x, y: S.b.y, data: { hello: true } }); } }];
  S.hint = () => ({ x: S.b.x + S.b.r * .1, y: S.b.y + S.b.r * .2 });
  return S;
};

/* ---------- la carte du pays ---------- */
const PLACES = [
  { key: 'noel', go: 'Allons voir le Père Noël !' },
  { key: 'rose', go: 'Allons chez la reine Rose !' },
  { key: 'gouter', go: 'C\'est l\'heure du goûter des animaux !' },
  { key: 'cache', go: 'On joue à cache-cache !' },
  { key: 'lune', go: 'Allons voir la reine Lune !' },
  { key: 'fete', go: 'Vive la fête au château !' },
];
const NODE_BG = { noel: '#5b4b9a', rose: '#ffd0e0', gouter: '#c9f0b8', cache: '#bfe6ff', lune: '#3b2a6b', fete: '#ffd9a8' };
/* La vignette ronde d'un lieu, dessinée pour un rayon de 60 puis mise à l'échelle. */
function drawNode(c, key, r, t, o) {
  oval(c, 0, r * .13, r, r, INK, 0);
  oval(c, 0, 0, r, r, key === 'fete' && o.asleep ? '#e6e0f2' : NODE_BG[key], 0);
  c.save(); c.beginPath(); c.arc(0, 0, r - 1, 0, TAU); c.clip(); c.scale(r / 60, r / 60);
  if (key === 'noel') { c.save(); c.translate(-60, -60); twinkles(c, 120, 70, t, 9, 4); c.restore(); oval(c, 0, 66, 84, 34, '#fff', 0); put(c, 0, 62, .92, () => drawSanta(c, t, {})); }
  else if (key === 'rose') { oval(c, 0, 72, 90, 34, '#b5ecb0', 0); put(c, 0, 76, 1, () => drawQueen(c, t, ROSE)); }
  else if (key === 'gouter') { oval(c, 0, 68, 90, 30, '#9fe3a8', 0); put(c, -13, 58, .95, () => drawAnimal(c, 'lapin', t, { ph: 1 })); c.save(); c.translate(34, 22); c.scale(1.35, 1.35); drawFood(c, 'carotte'); c.restore(); }
  else if (key === 'cache') { oval(c, 0, 68, 90, 30, '#b5ecb0', 0); put(c, 2, 36, .8, () => drawAnimal(c, 'ourson', t, { ph: 2 })); put(c, 0, 54, .85, () => drawHide(c, 'buisson', t)); }
  else if (key === 'lune') { c.translate(-60, -60); twinkles(c, 120, 120, t, 9, 6); c.translate(60, 60); c.save(); c.translate(-6, 0); drawMoon(c, 36, t); c.restore(); c.save(); c.translate(32, -26); drawStar(c, 13, true, t, 2, 1); c.restore(); }
  else { oval(c, 0, 70, 90, 30, o.asleep ? '#d5cde6' : '#ffc7d9', 0); put(c, 0, 56, .58, () => drawCastle(c, t, { sleep: o.asleep })); }
  c.restore();
  oval(c, 0, 0, r, r, null, Math.max(3, r * .06)); seamOval(c, 0, 0, r * .88, r * .88, 'rgba(255,255,255,.85)', Math.max(1.6, r * .03));
  if (o.done) { c.save(); c.translate(r * .72, -r * .72); c.rotate(.2); drawStar(c, r * .36, true, t, 1, 1); c.restore(); }
}

SCENES.carte = data => {
  const S = { nodes: [], r: 40, uni: { at: clamp(save.at | 0, 0, 5), from: 0, k: 1, busy: false, jump: 0 }, star: null, hide: null, wake: save.open ? 1 : 0, patience: 6 };
  S.uni.from = S.uni.at;
  const count = () => PLACES.filter(p => p.key !== 'fete' && save.stars[p.key]).length;
  const R0 = () => Math.min(view.W, view.H) * .2;
  S.layout = () => {
    const g = grid(6, areaRect(), 1.12);
    S.r = Math.min(g.cw, g.ch) * .36;
    // le chemin serpente : une ligne sur deux se lit de droite à gauche
    S.nodes = PLACES.map((p, i) => {
      const row = i / g.cols | 0, col = i % g.cols, inRow = Math.min(g.cols, 6 - row * g.cols), cl = g.cells[row * g.cols + (row % 2 ? inRow - 1 - col : col)], old = S.nodes[i] || {};
      return { i, key: p.key, x: cl.x - S.r * .12, y: cl.y - S.r * .12, shake: old.shake || 0, bump: old.bump || 0 };
    });
  };
  const spot = i => ({ x: S.nodes[i].x + S.r * .82, y: S.nodes[i].y + S.r * 1.04 });
  function openCastle() {
    const n = S.nodes[5]; save.open = true; persist(); sfx.fanfare(); G.idle = 0;
    tw(S, { wake: 1 }, 1.2, easeOut); fx.sparkle(n.x, n.y, 24); fx.confetti(40);
    say('Tu as gagné les cinq étoiles ! Le château se réveille. Viens vite faire la fête !', true);
  }
  S.start = () => {
    const n = data.won && S.nodes.find(q => q.key === data.won);
    if (n) {
      const tx = n.x + S.r * .72, ty = n.y - S.r * .72;
      S.hide = n.key; S.star = { x: view.W / 2, y: view.H / 2, s: 1 };
      anim(.8, e => { if (S.star) S.star.s = lerp(1, S.r * .36 / R0(), e); }, null, easeIO);
      fly(S.star, tx, ty, .8, view.U * 3, () => {
        S.star = null; S.hide = null; sfx.pop(4); fx.sparkle(tx, ty, 12); n.bump = 1; tw(n, { bump: 0 }, .5);
        if (count() === 5 && !save.open) after(.6, openCastle); else say(pick(['Bravo ! Une étoile de plus !', 'Bravo ! Tu as gagné une étoile !', 'Super ! Encore une étoile !']));
      });
    } else if (data.hello || !save.met) {
      say(save.met ? 'Coucou ! Où veux-tu aller ?' : 'Bienvenue au Pays de Guimauve ! Je suis Praline, la petite licorne. Touche un endroit pour partir à l\'aventure !');
      save.met = true; persist();
    }
  };
  function visit(n) {
    const u = S.uni, P = PLACES[n.i]; if (u.busy || S.star) return;
    if (P.key === 'fete' && !save.open) {
      n.shake = 1; tw(n, { shake: 0 }, .6, lin); sfx.nope();
      say('Le château dort encore. Aide d\'abord tous nos amis pour gagner les cinq étoiles !', true); return;
    }
    u.busy = true; sfx.tap(); say(P.go, true); n.bump = 1; tw(n, { bump: 0 }, .4);
    u.from = u.at; u.at = n.i; u.k = 0; save.at = n.i; persist();
    const far = u.from !== u.at, hops = far ? 3 : 1;
    for (let i = 0; i < hops; i++) after(i * .25, sfx.hop);
    anim(far ? .78 : .36, (e, k) => { u.k = far ? e : 1; u.jump = Math.abs(Math.sin(k * PI * hops)); }, () => { u.jump = 0; go(P.key, { x: n.x, y: n.y }); }, easeIO);
  }
  const uniPos = () => { const a = spot(S.uni.from), b = spot(S.uni.at), k = S.uni.k; return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; };
  S.targets = () => {
    const p = uniPos(), u = S.uni;
    return S.nodes.map(n => ({ x: n.x, y: n.y, r: S.r, tap: () => visit(n) })).concat([{ x: p.x, y: p.y - S.r * .6, r: S.r * .5, tap: () => { if (u.busy) return; sfx.giggle(); hopIt(u, 1); say('Hi hi ! Ça chatouille !', true); } }]);
  };
  S.hint = () => { if (S.uni.busy || S.star) return null; const n = S.nodes.find(q => q.key !== 'fete' && !save.stars[q.key]) || S.nodes[5]; return { x: n.x, y: n.y + S.r * .25 }; };
  S.draw = c => {
    const v = view, t = G.t, U = v.U, r = S.r;
    bgMap(c, t);
    // le chemin cousu qui relie les lieux
    c.beginPath(); S.nodes.forEach((n, i) => i ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y));
    c.lineJoin = c.lineCap = 'round'; c.lineWidth = r * .36; c.strokeStyle = INK; c.stroke(); c.lineWidth = r * .36 - 6; c.strokeStyle = K.cream; c.stroke(); seam(c, K.berry, 2.4, [8, 9]);
    // le nom du pays, à côté des boutons
    const room = v.W - v.safe.l - v.safe.r - v.bar * (canSpeak() ? 2.1 : 1.2) - U;
    let size = v.bar * .5; c.font = size + 'px ' + FONT; const w = c.measureText('Le Pays de Guimauve').width; if (w > room) size *= room / w;
    drawTitle(c, ['Le Pays de Guimauve'], v.safe.l + U * .5 + room / 2, v.safe.t + v.bar * .52, size, t, true);
    // l'arc-en-ciel du château réveillé
    if (S.wake > 0) {
      const n = S.nodes[5]; c.save(); c.globalAlpha = S.wake * .9; c.lineWidth = r * .09; c.lineCap = 'round';
      ['#ff7fa8', '#ffc27a', '#ffe27a', '#9fe3c4', '#8fd0ff', '#c7a9f5'].forEach((col, i) => { c.beginPath(); c.arc(n.x, n.y + r * .1, r * (1.62 - i * .09), PI * 1.12, PI * (1.12 + .76 * S.wake)); c.strokeStyle = col; c.stroke(); });
      c.restore();
    }
    for (const n of S.nodes) {
      const fete = n.key === 'fete', z = 1 + n.bump * .1;
      c.save(); c.translate(n.x + Math.sin(t * 40) * n.shake * r * .08, n.y); c.scale(z, z);
      drawNode(c, n.key, r, t, { done: !fete && save.stars[n.key] && S.hide !== n.key, asleep: fete && S.wake < .5 });
      if (fete && S.wake < .5) for (let i = 0; i < 5; i++) {   // les cinq étoiles à gagner pour réveiller le château
        const a = PI * (.2 + i * .15), got = i < count() - (S.hide ? 1 : 0);
        c.save(); c.translate(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16); starPath(c, r * .15, r * .075, -PI / 2); c.lineJoin = 'round'; paint(c, got ? K.sun : '#fff', 2.4); c.restore();
      }
      c.restore();
    }
    const p = uniPos(), us = r / 95;
    shadow(c, p.x, p.y, 26 * us);
    put(c, p.x, p.y - S.uni.jump * r * .42, us, () => drawUnicorn(c, t, { mood: S.uni.busy || S.star ? 'happy' : '' }));
    if (S.star) { c.save(); c.translate(S.star.x, S.star.y); drawStar(c, R0() * S.star.s, true, t, 0, 1); c.restore(); }
  };
  return S;
};

/* ---------- 1. Le Père Noël : retrouver les cadeaux dans la neige, puis les déposer dans les cheminées ---------- */
SCENES.noel = () => {
  const TELL1 = 'Le Père Noël a perdu ses cadeaux dans la neige ! Touche les tas de neige pour les retrouver.';
  const TELL2 = 'Touche les maisons, et le Père Noël dépose un cadeau dans chaque cheminée.';
  const S = { phase: 1, load: 0, lit: 0, fade: 0, busy: false, queue: [], fl: [], hy: 0, santa: { mood: '' }, sl: { jump: 0 }, rig: { x: 0, y: 0, s: 1, face: 1, mood: '' }, tok: { n: 6, got: 0, kind: 'gift' } };
  S.mounds = shuffle([0, 1, 2, 3, 4, 5]).map((col, i) => ({ i, col, open: 0, done: false, ph: i * 1.7 }));
  S.houses = ['#ffd9c2', '#cfe8ff', '#ffe9b0', '#e3d4ff'].map((col, i) => ({ i, col, lit: 0, on: false, wait: false, jump: 0 }));
  S.layout = () => {
    const v = view, A = areaRect();
    if (S.phase === 1) {
      const z = split(A, .36, .33), who = z.who;
      S.hy = v.wide ? A.y + A.h * .24 : who.y + who.h * .5;
      const gy = v.wide ? A.y + A.h * .93 : who.y + who.h * .97, hs = v.wide ? Math.min(A.h * .5, who.w * .42) : Math.min(who.h * .82, who.w * .3);
      Object.assign(S.santa, { x: who.x + who.w * .27, y: gy, s: hs / 112 });
      Object.assign(S.sl, { x: who.x + who.w * .68, y: gy, s: hs / 135 });
      const top = v.wide ? S.hy + A.h * .06 : z.play.y + z.play.h * .05, g = grid(6, { x: z.play.x, y: top, w: z.play.w, h: A.y + A.h - top }, 1.25);
      S.mounds.forEach((m, i) => { const cl = g.cells[i]; m.s = Math.min(g.cw / 116, g.ch / 84); m.x = cl.x + (hash(i + 2) - .5) * g.cw * .1; m.y = cl.y + 26 * m.s; });
    } else {
      const skyH = A.h * (v.wide ? .46 : .36), g = grid(4, { x: A.x, y: A.y + skyH, w: A.w, h: A.h - skyH }, .92);
      S.houses.forEach((h, i) => { const cl = g.cells[i]; h.s = Math.min(g.cw / 104, g.ch / 118); h.x = cl.x; h.y = cl.y + 52 * h.s; h.row = cl.row; });
      S.rows = g.rows; S.rig.s = Math.min(A.w * .6 / 260, skyH * .72 / 100); S.rig.y = A.y + skyH * .72;
      if (!S.busy) S.rig.x = clamp(S.rig.x || v.W / 2, A.x, A.x + A.w);
    }
  };
  function dig(m) {
    if (m.done) return;
    m.done = true; tw(m, { open: 1 }, .3, easeOut); sfx.poof(); fx.snow(m.x, m.y - 30 * m.s, 16);
    const g = { x: m.x, y: m.y - 20 * m.s, s: m.s * .2, col: m.col }; S.fl.push(g);
    tw(g, { s: m.s * 1.15, y: m.y - 62 * m.s }, .3, back, () => after(.3, () => {
      const tx = S.sl.x - 42 * S.sl.s, ty = S.sl.y - 74 * S.sl.s;
      tw(g, { s: S.sl.s * .7 }, .55, lin);
      fly(g, tx, ty, .55, view.U * 5, () => {
        S.fl.splice(S.fl.indexOf(g), 1); S.load++; gain(S.tok); sfx.pop(S.load); hopIt(S.sl, 1); fx.sparkle(tx, ty, 8);
        if (S.load === 1) say('Oh, un cadeau !');
        if (S.load === 6) loaded();
      });
    }));
  }
  function loaded() {
    S.busy = true; S.santa.mood = 'happy'; sfx.hoho(); sfx.jingle(); say('Ho ho ho ! Merci ! Tous les cadeaux sont là. En route !', true);
    after(2.4, () => tw(S, { fade: 1 }, .45, lin, () => {
      S.phase = 2; S.tok = { n: 4, got: 0, kind: 'house' }; S.busy = false; S.rig.x = view.W / 2; S.layout(); G.idle = 0;
      tw(S, { fade: 0 }, .5, lin); say(TELL2);
    }));
  }
  function ring(h) {
    if (h.on) { hopIt(h, .5); sfx.jingle(); return; }
    if (h.wait || S.lit === 4) return;
    h.wait = true; S.queue.push(h); sfx.tap(); if (!S.busy) deliver();
  }
  function deliver() {
    const h = S.queue.shift(); if (!h) { S.busy = false; return; }
    S.busy = true; const tx = h.x + 20 * h.s; S.rig.face = tx >= S.rig.x ? 1 : -1;
    tw(S.rig, { x: tx }, clamp(Math.abs(tx - S.rig.x) / (view.U * 24), .25, .9), easeIO, () => {
      const g = { x: tx, y: S.rig.y - 10 * S.rig.s, s: S.rig.s * .6, col: h.i + 1 }, ty = h.y - 106 * h.s; S.fl.push(g); sfx.jingle();
      tw(g, { y: ty, s: h.s * .5 }, .5, k => k * k, () => {
        S.fl.splice(S.fl.indexOf(g), 1); h.on = true; h.wait = false; tw(h, { lit: 1 }, .5, easeOut); hopIt(h, .5);
        sfx.plop(); fx.sparkle(tx, ty, 10); fx.hearts(h.x, h.y - 60 * h.s, 4); gain(S.tok); S.lit++;
        if (S.lit === 4) { S.rig.mood = 'happy'; sfx.hoho(); say('Ho ho ho ! Joyeux Noël ! Merci pour ton aide !', true); after(1.8, () => win('noel')); } else deliver();
      });
    });
  }
  S.start = () => say(TELL1);
  S.help = () => say(S.phase === 1 ? TELL1 : TELL2, true);
  S.targets = () => S.phase === 1
    ? S.mounds.filter(m => !m.done).map(m => ({ x: m.x, y: m.y - 22 * m.s, r: 40 * m.s, rx: 50 * m.s, ry: 36 * m.s, tap: () => dig(m) }))
    : S.houses.map(h => ({ x: h.x, y: h.y - 50 * h.s, r: 50 * h.s, rx: 46 * h.s, ry: 54 * h.s, tap: () => ring(h) }));
  S.hint = () => {
    if (S.phase === 1) { const m = S.mounds.find(q => !q.done); return m ? { x: m.x, y: m.y - 18 * m.s } : null; }
    const h = S.houses.find(q => !q.on && !q.wait); return h ? { x: h.x, y: h.y - 36 * h.s } : null;
  };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t;
    if (S.phase === 1) {
      skyFill(c, W, H, ['#5b4b9a', '#b58ad6', '#ffc7d9']);
      twinkles(c, W, S.hy * .9, t, 16, 3);
      hillBand(c, W, H, S.hy, U * .7, '#e6dcff', 1, 0);
      for (let i = 0; i < 7; i++) put(c, W * (i + .5) / 7 + (hash(i + 30) - .5) * U * 3, S.hy + U * (1.2 + hash(i + 8) * .6), U / 42 * (.8 + hash(i + 40) * .5), () => drawPine(c, true));
      hillBand(c, W, H, S.hy + U * 1.5, U * .45, '#fff', 2.3, 3); hillSeam(c, W, S.hy + U * 2.3, U * .45, 2.3, 'rgba(160,185,255,.9)');
      snowfall(c, t, 34);
      shadow(c, S.sl.x, S.sl.y, 70 * S.sl.s); put(c, S.sl.x, S.sl.y - S.sl.jump * 8 * S.sl.s, S.sl.s, () => drawSleigh(c, t, { load: S.load }));
      shadow(c, S.santa.x, S.santa.y, 30 * S.santa.s); put(c, S.santa.x, S.santa.y, S.santa.s, () => drawSanta(c, t, S.santa));
      for (const m of S.mounds.slice().sort((a, b) => a.y - b.y)) put(c, m.x, m.y, m.s, () => { if (!m.done && !CALM) c.rotate(Math.sin(t * 2.2 + m.ph) * .03); drawMound(c, t, m); });
    } else {
      skyFill(c, W, H, ['#2a2163', '#5b4b9a', '#b58ad6']);
      twinkles(c, W, H * .6, t, 26, 5);
      c.save(); c.translate(W * .12 + v.safe.l, v.safe.t + v.bar + U * 2.6); c.rotate(-.3); drawMoon(c, U * 1.9, t); c.restore();
      for (let r = 0; r < S.rows; r++) {
        const row = S.houses.filter(h => h.row === r);
        hillBand(c, W, H, row[0].y - 9 * row[0].s, U * .35, r % 2 ? '#f1f5ff' : '#fff', r * 2 + 1, 3);
        for (const h of row) put(c, h.x, h.y - h.jump * 8 * h.s, h.s, () => drawHouse(c, t, h));
      }
      snowfall(c, t, 34);
      const R = S.rig, bob = CALM ? 0 : Math.sin(t * 2) * U * .25;
      c.save(); c.translate(R.x, R.y + bob); c.scale(R.s * R.face, R.s);
      c.beginPath(); c.moveTo(58, -42); c.quadraticCurveTo(96, -34, 136, -44); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      c.save(); c.translate(118, 0); drawReindeer(c, t, { run: !CALM }); c.restore();
      drawSleigh(c, t, { load: 6 - S.lit * 1.5, rider: true, mood: R.mood });
      c.restore();
    }
    for (const g of S.fl) put(c, g.x, g.y, g.s, () => drawGift(c, g.col));
    if (S.fade > 0) { c.save(); c.globalAlpha = S.fade; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); }
  };
  return S;
};

/* ---------- 2. La reine Rose : retrouver les cinq bijoux de sa couronne, cachés dans les fleurs ---------- */
SCENES.rose = () => {
  const TELL = 'La reine Rose a perdu les bijoux de sa couronne ! Ils sont cachés dans les fleurs. Touche les fleurs pour les ouvrir.';
  const S = { found: 0, fl: [], crit: [], hy: 0, q: Object.assign({ mood: 'sad', gems: [false, false, false, false, false], turn: 0, jump: 0 }, ROSE), tok: { n: 5, got: 0, kind: 'gem' } };
  const cols = shuffle(FLOWER_COLS.slice());
  S.fls = shuffle(['g0', 'g1', 'g2', 'g3', 'g4', 'abeille', 'papillon', 'coccinelle']).map((what, i) => ({ i, what, col: cols[i], open: 0, done: false, ph: i * 1.1 }));
  S.layout = () => {
    const v = view, A = areaRect(), z = split(A, .32, .33), who = z.who;
    S.hy = v.wide ? A.y + A.h * .24 : who.y + who.h * .5;
    const hq = v.wide ? Math.min(A.h * .7, who.w * 1.2) : Math.min(who.h * .92, who.w * .62);
    Object.assign(S.q, { x: who.x + who.w * .5, y: v.wide ? A.y + A.h * .94 : who.y + who.h * .98, s: hq / 126 });
    const top = v.wide ? S.hy + A.h * .04 : z.play.y + z.play.h * .04, g = grid(8, { x: z.play.x, y: top, w: z.play.w, h: A.y + A.h - top }, .82);
    S.fls.forEach((f, i) => { const cl = g.cells[i]; f.s = Math.min(g.cw / 78, g.ch / 104); f.x = cl.x + (hash(i + 4) - .5) * g.cw * .12; f.y = cl.y + 46 * f.s; });
  };
  function open(f) {
    if (f.done) return;
    f.done = true; sfx.bloom(); tw(f, { open: 1 }, .45, back);
    after(.3, () => {
      const hx = f.x, hy = f.y - 62 * f.s;
      if (f.what[0] === 'g') {
        const i = +f.what[1], g = { x: hx, y: hy, s: f.s * .4, i }; S.fl.push(g); sfx.gem(S.found + S.fl.length - 1); fx.sparkle(hx, hy, 8);
        tw(g, { s: f.s * 1.5, y: hy - 34 * f.s }, .3, back, () => after(.35, () => {
          const tx = S.q.x, ty = S.q.y - 112 * S.q.s;
          tw(g, { s: S.q.s * .5 }, .6, lin);
          fly(g, tx, ty, .6, view.U * 4, () => {
            S.fl.splice(S.fl.indexOf(g), 1); S.q.gems[i] = true; S.found++; gain(S.tok); sfx.pop(S.found + 2); fx.sparkle(tx, ty, 10);
            S.q.mood = S.found === 5 ? 'happy' : ''; hopIt(S.q, .6);
            if (S.found === 1) say('Oh ! Un bijou !');
            if (S.found === 5) { say('Merci ! Ma couronne brille de nouveau !', true); fx.hearts(tx, ty, 8); tw(S.q, { turn: 1 }, 1, easeIO); after(1.8, () => win('rose')); }
          });
        }));
      } else {
        const cr = { kind: f.what, x: hx, y: hy, dir: hx > view.W / 2 ? -1 : 1 }; S.crit.push(cr); sfx.giggle(); say(CRITTER_NAME[f.what]);
        anim(2.6, (e, k) => { cr.x = hx + Math.sin(k * 10) * view.U * 1.6 + cr.dir * k * view.U * 7; cr.y = hy - k * k * (hy + view.U * 3) - Math.sin(k * PI) * view.U * 2; }, () => S.crit.splice(S.crit.indexOf(cr), 1), lin);
      }
    });
  }
  S.start = () => say(TELL);
  S.help = () => say(TELL, true);
  S.targets = () => S.fls.filter(f => !f.done).map(f => ({ x: f.x, y: f.y - 50 * f.s, r: 40 * f.s, rx: 36 * f.s, ry: 50 * f.s, tap: () => open(f) }));
  S.hint = () => { if (S.fl.length) return null; const f = S.fls.find(q => !q.done && q.what[0] === 'g'); return f ? { x: f.x, y: f.y - 58 * f.s } : null; };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t, q = S.q;
    skyFill(c, W, H, ['#8fd0ff', '#d6f0ff', '#fff3d6']);
    oval(c, W * .88 - v.safe.r, v.safe.t + v.bar + U * 1.6, U * 2.9, U * 2.9, 'rgba(255,226,122,.35)', 0); oval(c, W * .88 - v.safe.r, v.safe.t + v.bar + U * 1.6, U * 1.9, U * 1.9, K.sun, 0);
    clouds(c, t, 3, v.safe.t + v.bar * .9, S.hy * .4);
    c.save(); c.globalAlpha = .6; put(c, W * (v.wide ? .6 : .76), S.hy + U * .9, U / 30, () => drawCastle(c, t, {})); c.restore();
    hillBand(c, W, H, S.hy + U * .6, U * .5, '#8fd9a0', 1.7, 3);
    for (let i = 0; i < 12; i++) oval(c, W * (i + .5) / 12 + (hash(i) - .5) * U * 2, S.hy + U * (1.2 + hash(i + 3) * .7), U * .22, U * .22, i % 2 ? K.berry : '#fff0f5', 2);
    hillBand(c, W, H, S.hy + U * 2.4, U * .4, '#c9f2b8', 3.1, 3); hillSeam(c, W, S.hy + U * 3.2, U * .4, 3.1);
    shadow(c, q.x, q.y, 40 * q.s);
    c.save(); c.translate(q.x, q.y - q.jump * 8 * q.s); c.scale(q.s * Math.cos(q.turn * TAU), q.s); drawQueen(c, t, q); c.restore();
    for (const f of S.fls.slice().sort((a, b) => a.y - b.y)) put(c, f.x, f.y, f.s, () => drawFlower(c, t, f));
    for (const g of S.fl) put(c, g.x, g.y, g.s, () => drawGem(c, g.i));
    for (const cr of S.crit) put(c, cr.x, cr.y, U / 9, () => drawCritter(c, cr.kind, t));
  };
  return S;
};

/* ---------- 3. Le goûter : donner à chaque animal ce qu'il y a dans sa bulle ---------- */
SCENES.gouter = () => {
  const TELL = 'C\'est l\'heure du goûter ! Regarde la bulle de chaque animal, et donne-lui ce qu\'il veut manger.';
  const kinds = shuffle(ANIMAL_KEYS.slice());   // six animaux : deux tablées de trois
  const S = { wave: 0, an: [], food: null, menu: [], misses: 0, slide: 0, busy: false, ps: 1, plate: { x: 0, y: 0, jump: 0 }, tok: { n: 6, got: 0, kind: 'heart' } };
  function serve() {
    const k = S.menu.shift(); S.misses = 0; if (!k) { S.food = null; return; }
    S.food = { kind: k, z: 0, x: S.plate.x, y: S.plate.y, s: 1, fly: false }; tw(S.food, { z: 1 }, .35, back);
  }
  function seat() {
    S.an = kinds.slice(S.wave * 3, S.wave * 3 + 3).map((k, i) => ({ kind: k, fed: false, mood: '', ph: i * 1.3 + S.wave, jump: 0, pulse: 0 }));
    S.menu = shuffle(S.an.map(a => FOODS[a.kind])); serve();
  }
  S.layout = () => {
    const v = view, A = areaRect(); let R;
    if (v.wide) { const z = split(A, .3, 0); R = z.play; S.ps = Math.min(z.who.w / 150, A.h / 230); S.plate.x = z.who.x + z.who.w * .5; S.plate.y = A.y + A.h * .74; }
    else { R = { x: A.x, y: A.y, w: A.w, h: A.h * .58 }; S.ps = Math.min(A.w / 190, A.h * .36 / 170); S.plate.x = A.x + A.w * .5; S.plate.y = A.y + A.h * .87; }
    const g = grid(3, R, .53, 3);
    S.an.forEach((a, i) => { const cl = g.cells[i]; a.s = Math.min(g.cw / 104, g.ch / 198); a.x = cl.x; a.y = cl.y + 92 * a.s; });
    S.R = R;
  };
  function give(a) {
    const f = S.food; if (S.busy || !f || f.fly) return;
    if (a.fed) { hopIt(a, .6); sfx.giggle(); return; }
    if (FOODS[a.kind] === f.kind) {
      f.fly = true; sfx.pop(S.tok.got); tw(f, { s: a.s * 1.1 / (S.ps * 2.3) }, .45, lin);
      fly(f, a.x, a.y - 50 * a.s, .45, view.U * 4, () => {
        S.food = null; a.mood = 'eat'; sfx.munch(); say('Miam ! dit ' + ANIMAL_NAME[a.kind] + '.');
        after(.9, () => {
          a.fed = true; a.mood = 'happy'; gain(S.tok); fx.hearts(a.x, a.y - 90 * a.s, 5); hopIt(a, 1); after(1.3, () => { if (!S.busy) a.mood = ''; });
          if (S.an.every(b => b.fed)) after(.9, endWave); else after(.2, serve);
        });
      });
    } else {
      a.mood = 'no'; a.pulse = 1; tw(a, { pulse: 0 }, .7, lin); sfx.nope(); after(.7, () => { if (a.mood === 'no') a.mood = ''; });
      if (++S.misses >= 2) G.idle = 99;   // deux erreurs : la main montre le bon animal
    }
  }
  function endWave() {
    S.busy = true; S.an.forEach(a => { a.mood = 'happy'; hopIt(a, 1); });
    if (S.wave === 0) {
      say('Bravo ! Voici d\'autres amis qui ont faim !', true);
      after(1.3, () => tw(S, { slide: 1 }, .6, k => k * k, () => { S.wave = 1; seat(); S.layout(); S.slide = -1; tw(S, { slide: 0 }, .6, easeOut, () => { S.busy = false; G.idle = 0; }); }));
    } else { say('Tout le monde a bien mangé ! Merci beaucoup !', true); after(1.6, () => win('gouter')); }
  }
  seat();
  S.start = () => say(TELL);
  S.help = () => say(S.food ? 'Voici ' + FOOD_NAME[S.food.kind] + '. Qui en veut ? Regarde les bulles !' : TELL, true);
  S.update = () => { const f = S.food; if (f && !f.fly) { f.x = S.plate.x; f.y = S.plate.y - 30 * S.ps; } };
  S.targets = () => S.an.map(a => ({ x: a.x, y: a.y - 86 * a.s, r: 60 * a.s, rx: 48 * a.s, ry: 96 * a.s, tap: () => give(a) }))
    .concat([{ x: S.plate.x, y: S.plate.y - 26 * S.ps, r: 60 * S.ps, tap: () => { hopIt(S.plate, 1); sfx.tap(); if (S.food) say('C\'est ' + FOOD_NAME[S.food.kind] + ' ! Qui en veut ?', true); } }]);
  S.hint = () => { const f = S.food; if (S.busy || !f || f.fly) return null; const a = S.an.find(q => FOODS[q.kind] === f.kind); return a ? { x: a.x, y: a.y - 44 * a.s } : null; };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t, a0 = S.an[0], gy = a0.y - 34 * a0.s, p = S.plate;
    skyFill(c, W, H, ['#d9f7d0', '#bfeeb6', '#a8e3a3']);
    for (let i = 0; i < 7; i++) { const x = W * (i + .5) / 7 + (hash(i) - .5) * U * 3, w = U * (1.5 + hash(i + 4)); box(c, x - w / 2, -20, w, gy + 40, 0, i % 2 ? '#c9a37d' : '#d6b48f', 0); }
    for (let i = 0; i < 9; i++) oval(c, W * i / 8, v.safe.t + U * (hash(i + 2) * 1.5), U * 5, U * 3.4, i % 2 ? '#8fd9a0' : '#7fd49b', 0);
    hillBand(c, W, H, gy, U * .4, '#c9f2b8', 2, 3); hillSeam(c, W, gy + U * .8, U * .4, 2);
    for (let i = 0; i < 8; i++) oval(c, hash(i + 60) * W, gy + U * 1.5 + hash(i + 70) * (H - gy - U * 2), U * .2, U * .2, i % 2 ? '#fff' : K.sun, 2);
    // le rondin où les animaux sont assis
    const R = S.R, ly = a0.y - 8 * a0.s, lx = S.slide * W * 1.1;
    box(c, R.x + R.w * .03, ly, R.w * .94, 24 * a0.s, 12 * a0.s, K.wood, 3); oval(c, R.x + R.w * .97 - 10 * a0.s, ly + 12 * a0.s, 7 * a0.s, 10 * a0.s, '#f2d3ae', 2.5);
    for (const a of S.an) {
      const x = a.x + lx;
      put(c, x, a.y - a.jump * 14 * a.s, a.s, () => drawAnimal(c, a.kind, t, a));
      // la bulle : ce que l'animal veut manger, puis un cœur quand il a mangé
      c.save(); c.translate(x, a.y - 160 * a.s); const z = a.s * (1 + a.pulse * .22 * Math.abs(Math.sin(t * 14))); c.scale(z, z);
      if (a.kind !== 'lapin') { oval(c, -10, 34, 5, 5, '#fff', 2.5); oval(c, -6, 44, 3.2, 3.2, '#fff', 2.5); }
      oval(c, 0, 0, 27, 27, '#fff', 3); seamOval(c, 0, 0, 22.5, 22.5, 'rgba(90,45,92,.25)', 1.5);
      if (a.fed) { heartPath(c, 11); paint(c, K.berry, 2.6); } else { c.scale(1.05, 1.05); drawFood(c, FOODS[a.kind]); }
      c.restore();
    }
    // la nappe, l'assiette et ce qu'on offre
    c.save(); c.translate(p.x, p.y); c.scale(S.ps, S.ps);
    c.save(); c.scale(1, .5); c.rotate(PI / 4); rrPath(c, -54, -54, 108, 108, 8); c.restore();
    c.save(); c.clip(); c.scale(1, .5); c.rotate(PI / 4); c.fillStyle = K.cream; c.fillRect(-54, -54, 108, 108); c.fillStyle = K.berry;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(-54 + i * 27, -54 + j * 27, 27, 27);
    c.restore(); paint(c, null, 3);
    oval(c, 0, -6, 46, 15, '#fff', 3); seamOval(c, 0, -7, 31, 9, 'rgba(90,45,92,.25)', 1.5);
    c.restore();
    const f = S.food;
    if (f) { const z = S.ps * 2.3 * f.z * f.s; c.save(); c.translate(f.x, f.y - (f.fly ? 0 : (S.plate.jump * 10 + (CALM ? 0 : Math.sin(t * 2.4) * 2)) * S.ps)); c.scale(z, z); if (!f.fly) c.rotate(Math.sin(t * 20) * S.plate.jump * .2); drawFood(c, f.kind); c.restore(); }
  };
  return S;
};

/* ---------- 4. Cache-cache : cinq animaux cachés, on voit dépasser leurs oreilles ---------- */
SCENES.cache = () => {
  const TELL = 'Les animaux jouent à cache-cache ! Tu vois des oreilles qui dépassent ? Touche les cachettes pour les trouver.';
  const S = { found: 0, crit: [], hy: 0, tok: { n: 5, got: 0, kind: 'paw' } };
  S.spots = shuffle(Object.keys(HIDE_H)).map((hide, i) => ({ i, hide, animal: null, found: false, out: 0, peek: 0, ph: i * 1.9 + Math.random() * 3, shake: 0, jump: 0, mood: '', empty: false }));
  const idx = shuffle([0, 1, 2, 3, 4, 5]);
  shuffle(ANIMAL_KEYS.slice()).slice(0, 5).forEach((k, i) => { S.spots[idx[i]].animal = k; });
  S.layout = () => {
    const v = view, A = areaRect();
    S.hy = A.y + A.h * (v.wide ? .14 : .09);
    const top = S.hy + A.h * .07, g = grid(6, { x: A.x, y: top, w: A.w, h: A.y + A.h - top }, .88);
    S.spots.forEach((p, i) => {
      const cl = g.cells[i]; p.s = Math.min(g.cw / 134, g.ch / 152);
      // sur une seule rangée, les cachettes sont posées en quinconce plutôt qu'alignées
      p.x = cl.x - 12 * p.s; p.y = cl.y + 64 * p.s + (g.rows === 1 ? (i % 2 ? .3 : -.3) * (g.ch - 152 * p.s) : 0);
    });
  };
  function seek(p) {
    if (p.animal && !p.found) {
      p.found = true; p.mood = 'happy'; S.found++; gain(S.tok); sfx.coucou(); say('Coucou, ' + ANIMAL_NAME[p.animal] + ' !', true);
      tw(p, { out: 1 }, .45, easeOut, () => { hopIt(p, 1); fx.hearts(p.x + 46 * p.s, p.y - 90 * p.s, 5); });
      if (S.found === 5) after(1.3, () => { S.spots.forEach(q => { if (q.animal) hopIt(q, 1); }); say('Bravo ! Tu as trouvé tous les animaux !', true); after(1.6, () => win('cache')); });
      else after(2, () => { if (S.found < 5) p.mood = ''; });
    } else if (!p.animal) {
      p.shake = 1; tw(p, { shake: 0 }, .5, lin); fx.leaves(p.x, p.y - HIDE_H[p.hide] * p.s * .6, 8);
      if (p.empty) { sfx.tap(); return; }
      p.empty = true; sfx.giggle(); say('Oh, un papillon !');
      const hx = p.x, hy = p.y - HIDE_H[p.hide] * p.s, cr = { x: hx, y: hy, dir: hx > view.W / 2 ? -1 : 1 }; S.crit.push(cr);
      anim(2.6, (e, k) => { cr.x = hx + Math.sin(k * 10) * view.U * 1.6 + cr.dir * k * view.U * 7; cr.y = hy - k * k * (hy + view.U * 3) - Math.sin(k * PI) * view.U * 2; }, () => S.crit.splice(S.crit.indexOf(cr), 1), lin);
    } else { hopIt(p, 1); sfx.giggle(); }
  }
  S.start = () => say(TELL);
  S.help = () => say(TELL, true);
  S.update = () => { for (const p of S.spots) if (p.animal && !p.found) { const cyc = mod(G.t + p.ph, 4.2); p.peek = cyc < 1.1 ? Math.sin(cyc / 1.1 * PI) : 0; } };
  S.targets = () => S.spots.map(p => ({ x: p.x + (p.found ? 22 * p.s : 0), y: p.y - (HIDE_H[p.hide] * .5 + 8) * p.s, r: 60 * p.s, rx: (p.found ? 84 : 62) * p.s, ry: (HIDE_H[p.hide] * .5 + 26) * p.s, tap: () => seek(p) }));
  S.hint = () => { const p = S.spots.find(q => q.animal && !q.found); return p ? { x: p.x, y: p.y - HIDE_H[p.hide] * p.s * .5 } : null; };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t;
    skyFill(c, W, H, ['#8fd0ff', '#cdeeff', '#f1fbff']);
    oval(c, v.safe.l + W * .1, v.safe.t + v.bar + U * 1.2, U * 1.7, U * 1.7, K.sun, 0);
    clouds(c, t, 4, v.safe.t + v.bar * .6, S.hy * .5);
    hillBand(c, W, H, S.hy, U * .8, '#b5ecb0', .6, 0);
    hillBand(c, W, H, S.hy + U * 1.6, U * .5, '#c9f2b8', 2.2, 3); hillSeam(c, W, S.hy + U * 2.4, U * .5, 2.2);
    for (let i = 0; i < 14; i++) { const x = hash(i + 80) * W, y = S.hy + U * 2.6 + hash(i + 90) * (H - S.hy - U * 3); oval(c, x, y, U * .2, U * .2, ['#fff', K.sun, K.rose][i % 3], 2); }
    for (const p of S.spots.slice().sort((a, b) => a.y - b.y)) {
      const s = p.s;
      if (p.animal) {
        const as = s * .92, hidY = p.y - (HIDE_H[p.hide] + 17 + p.peek * 24) * s + ANIMAL_TOP[p.animal] * as;
        p.ax = lerp(p.x, p.x + 46 * s, p.out); p.ay = lerp(hidY, p.y + 5 * s, p.out);
        if (p.out <= .4) { c.save(); c.beginPath(); c.rect(p.x - 200 * s, p.y - 420 * s, 400 * s, 416 * s); c.clip(); put(c, p.ax, p.ay, as, () => drawAnimal(c, p.animal, t, { ph: p.ph })); c.restore(); }
      }
      c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(t * 38) * p.shake * .06); c.scale(s, s); drawHide(c, p.hide, t); c.restore();
      if (p.animal && p.out > .4) put(c, p.ax, p.ay - p.jump * 26 * s, s * .92, () => drawAnimal(c, p.animal, t, { ph: p.ph, mood: p.mood }));
    }
    for (const cr of S.crit) put(c, cr.x, cr.y, U / 9, () => drawCritter(c, 'papillon', t));
  };
  return S;
};

/* ---------- 5. La reine Lune : réveiller les étoiles, qui dessinent alors une image dans le ciel ---------- */
const SHAPES = [
  { name: 'un cœur', pts: [[.5, .98], [.06, .5], [.24, .08], [.5, .32], [.76, .08], [.94, .5]] },
  { name: 'une maison', pts: [[.14, .96], [.14, .46], [.5, .04], [.86, .46], [.86, .96]] },
  { name: 'une couronne', pts: [[.1, .92], [.04, .22], [.3, .56], [.5, .06], [.7, .56], [.96, .22], [.9, .92]] },
  { name: 'un petit chat', pts: [[.14, .06], [.36, .32], [.64, .32], [.86, .06], [.92, .66], [.5, .96], [.08, .66]] },
  { name: 'un poisson', pts: [[.04, .5], [.36, .12], [.68, .5], [.36, .88], [.96, .14], [.96, .86]], links: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 2]] },
  { name: 'un bateau', pts: [[.06, .66], [.28, .96], [.72, .96], [.94, .66], [.5, .04]], links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 3]] },
];
SCENES.lune = () => {
  const TELL = 'Chut… Les étoiles se sont endormies. Touche-les pour les réveiller !';
  const sh = pick(SHAPES), n = sh.pts.length;
  const S = { sh, lit: 0, link: 0, linking: false, R: 30, q: Object.assign({ mood: '', jump: 0 }, LUNE), tok: { n, got: 0, kind: 'star' } };
  S.links = sh.links || sh.pts.map((p, i) => [i, (i + 1) % n]);
  S.st = sh.pts.map((p, i) => ({ u: p[0], v: p[1], on: false, k: 1, n: 0, ph: i * 1.3, jump: 0 }));
  S.layout = () => {
    const v = view, A = areaRect(), z = split(A, .28, .27), who = z.who, P = z.play;
    const hq = v.wide ? Math.min(A.h * .56, who.w * 1.1) : Math.min(who.h * .84, who.w * .5);
    Object.assign(S.q, { x: who.x + who.w * .52, y: v.wide ? A.y + A.h * .86 : who.y + who.h * .94, s: hq / 126 });
    const bw = Math.min(P.w, P.h * 1.7), bh = Math.min(P.h, P.w * 1.3);
    let R = Math.min(62, v.U * 3.4);
    for (; R > 22; R -= 2) {   // la plus grande taille d'étoile qui ne les fait pas se toucher
      const w = bw - R * 2.5, h = bh - R * 2.5; let ok = w > 0 && h > 0;
      for (let i = 0; ok && i < n; i++) for (let j = i + 1; j < n; j++) if (Math.hypot((S.st[i].u - S.st[j].u) * w, (S.st[i].v - S.st[j].v) * h) < R * 2.15) { ok = false; break; }
      if (ok) break;
    }
    S.R = R; const x0 = P.x + (P.w - bw) / 2 + R * 1.25, y0 = P.y + (P.h - bh) / 2 + R * 1.25;
    S.st.forEach(st => { st.x = x0 + st.u * (bw - R * 2.5); st.y = y0 + st.v * (bh - R * 2.5); });
  };
  function wake(st) {
    if (S.linking) return;
    if (st.on) { sfx.note(st.n); hopIt(st, 1); return; }
    st.on = true; st.n = S.lit++; gain(S.tok); sfx.note(st.n); fx.sparkle(st.x, st.y, 10); st.k = 0; tw(st, { k: 1 }, .45, back);
    if (S.lit === 1) say('Bonjour, petite étoile !');
    if (S.lit === n) { S.linking = true; after(.7, trace); }
  }
  function trace() {
    let last = -1;
    anim(S.links.length * .3, (e, k) => { S.link = k * S.links.length; const j = Math.floor(S.link); if (j > last && j < S.links.length) { last = j; sfx.link(j); } }, () => {
      S.link = S.links.length; S.q.mood = 'happy'; hopIt(S.q, 1); sfx.fanfare(); say('Oh ! Les étoiles dessinent ' + sh.name + ' ! Merci !', true);
      S.st.forEach(st => { fx.sparkle(st.x, st.y, 6); hopIt(st, 1); }); after(2.6, () => win('lune'));
    }, lin);
  }
  S.start = () => say(TELL);
  S.help = () => say(TELL, true);
  S.targets = () => S.st.map(st => ({ x: st.x, y: st.y, r: S.R * 1.05, tap: () => wake(st) }));
  S.hint = () => { const st = S.st.find(q => !q.on); return st ? { x: st.x, y: st.y + S.R * .2 } : null; };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t, q = S.q, R = S.R;
    skyFill(c, W, H, ['#241b57', '#4a3a8c', '#8a6bc4']);
    twinkles(c, W, H, t, 34, 7);
    for (let i = 0; i < 5; i++) { c.save(); c.translate(W * (i + .3) / 4.4, H - U * (.2 + hash(i) * .8)); drawCloud(c, U * (8 + hash(i + 5) * 4), i % 2 ? '#6f5ab0' : '#7f69c0', 0); c.restore(); }
    c.save(); c.translate(q.x - 10 * q.s, q.y - 84 * q.s); c.rotate(-.25); drawMoon(c, 66 * q.s, t); c.restore();
    c.save(); c.translate(q.x, q.y + 6 * q.s); drawCloud(c, 120 * q.s, '#e9e4ff'); c.restore();
    put(c, q.x, q.y - q.jump * 8 * q.s, q.s, () => drawQueen(c, t, q));
    // les fils cousus entre les étoiles
    S.links.forEach((L, j) => {
      const k = clamp(S.link - j, 0, 1); if (k <= 0) return;
      const a = S.st[L[0]], b = S.st[L[1]];
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
      c.lineCap = 'round'; c.lineWidth = R * .5; c.strokeStyle = 'rgba(255,236,150,.2)'; c.stroke(); seam(c, '#fff6d6', Math.max(2.5, R * .1), [R * .22, R * .26]);
    });
    for (const st of S.st) { c.save(); c.translate(st.x, st.y - st.jump * R * .3); drawStar(c, R, st.on, t, st.ph, st.k); c.restore(); }
  };
  return S;
};

/* ---------- La fête au château : on touche le ciel pour les feux d'artifice, et les amis pour les faire sauter ---------- */
SCENES.fete = () => {
  const TELL = 'Bravo ! Grâce à toi, tout le monde fait la fête ! Touche le ciel pour lancer des feux d\'artifice.';
  const three = shuffle(ANIMAL_KEYS.slice());
  const S = { n: 0, auto: 1.5, mine: 0, patience: 7, sky: null };
  S.cast = [{ type: 'animal', kind: three[0] }, { type: 'santa' }, { type: 'queen', o: ROSE }, { type: 'uni' }, { type: 'queen', o: LUNE }, { type: 'animal', kind: three[1] }, { type: 'animal', kind: three[2] }]
    .map((p, i) => Object.assign(p, { jump: 0, ph: i * .9 }));
  S.layout = () => {
    const v = view, A = areaRect(), top = A.y + A.h * (v.wide ? .5 : .56), g = grid(7, { x: A.x, y: top, w: A.w, h: A.y + A.h - top }, .74);
    S.cast.forEach((p, i) => { const cl = g.cells[i]; p.s = Math.min(g.cw / 92, g.ch / 136) * (p.type === 'animal' ? .86 : 1); p.x = cl.x; p.y = cl.y + g.ch * .44; });
    S.cs = Math.min(A.w * (v.wide ? .34 : .72) / 170, A.h * (v.wide ? .6 : .42) / 200); S.cx = v.W / 2; S.cy = top + A.h * (v.wide ? .14 : .04); S.gy = top;
    S.sky = { x: A.x, y: A.y, w: A.w, h: top - A.y };
  };
  function boom(x, y) { fx.boom(x, y); sfx.boom(S.n++); }
  S.start = () => say(TELL);
  S.help = () => say(TELL, true);
  S.tapEmpty = (x, y) => { S.mine++; boom(x, y); };
  S.update = dt => { S.auto -= dt; if (S.auto <= 0) { S.auto = rnd(1.6, 3); const k = S.sky; boom(k.x + rnd(.1, .9) * k.w, k.y + rnd(.1, .8) * k.h); } };
  S.targets = () => S.cast.map(p => ({ x: p.x, y: p.y - 55 * p.s, r: 50 * p.s, rx: 40 * p.s, ry: 62 * p.s, tap: () => {
    hopIt(p, 1); fx.hearts(p.x, p.y - 100 * p.s, 3);
    if (p.type === 'santa') sfx.hoho(); else if (p.type === 'queen') sfx.gem(S.n++); else if (p.type === 'uni') sfx.giggle(); else sfx.coucou();
  } }));
  S.hint = () => S.mine ? null : { x: S.sky.x + S.sky.w * .22, y: S.sky.y + S.sky.h * .45 };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t;
    skyFill(c, W, H, ['#33266b', '#7a55b5', '#ff9fc0', '#ffd9a8']);
    twinkles(c, W, S.gy, t, 26, 11);
    hillBand(c, W, H, S.gy - U * .4, U * .5, '#e3d4ff', 1.4, 3);
    put(c, S.cx, S.cy, S.cs, () => drawCastle(c, t, {}));
    // les fanions
    for (const dir of [-1, 1]) {
      const x0 = S.cx + dir * 40 * S.cs, y0 = S.cy - 150 * S.cs, x1 = dir < 0 ? -10 : W + 10, y1 = v.safe.t + v.bar * 1.1, my = Math.max(y0, y1) + U * 2;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, my, x1, y1); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      for (let i = 1; i < 8; i++) { const k = i / 8, a = 1 - k, x = a * a * x0 + 2 * a * k * (x0 + x1) / 2 + k * k * x1, y = a * a * y0 + 2 * a * k * my + k * k * y1; shape(c, [[x - U * .45, y], [x + U * .45, y], [x, y + U * .9]], TITLE_COLS[i % 6], 2.4); }
    }
    hillBand(c, W, H, S.gy + U * 1.1, U * .4, '#ffd0e0', 3.3, 3); hillSeam(c, W, S.gy + U * 1.9, U * .4, 3.3);
    for (const p of S.cast.slice().sort((a, b) => a.y - b.y)) {
      const y = p.y - (p.jump * 22 + (CALM ? 0 : Math.abs(Math.sin(t * 3 + p.ph)) * 5)) * p.s;
      shadow(c, p.x, p.y, 30 * p.s);
      put(c, p.x, y, p.s, () => {
        if (p.type === 'santa') drawSanta(c, t, { mood: 'happy' }); else if (p.type === 'queen') drawQueen(c, t, Object.assign({ mood: 'happy' }, p.o));
        else if (p.type === 'uni') drawUnicorn(c, t, { mood: 'happy' }); else drawAnimal(c, p.kind, t, { mood: 'happy', ph: p.ph });
      });
    }
  };
  return S;
};
