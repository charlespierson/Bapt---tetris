'use strict';
/* Mon Petit Monde — les endroits et les jeux.
   Dehors, la forêt : on y construit sa cabane, on y fait un feu de camp et des brochettes de guimauve.
   Dans la cabane : le bazar à ranger, la boîte des petites voitures, et trois portes : la cuisine, la bibliothèque et le
   cabinet du vétérinaire, où les amis dinosaures attendent leur repas et leur brossage de dents.
   Chaque chose qu'on ouvre mène à un jeu ; quand on la referme, on se retrouve là où l'on était.
   Rien ne se lit (sauf les histoires, que la voix raconte), rien ne se rate, rien ne presse. */
const SCENES = {};
/* D'où l'on vient : la flèche de la barre du haut y ramène. */
const PARENT = { foret: 'titre', cabane: 'foret', ranger: 'cabane', circuit: 'cabane', cuisine: 'cabane', biblio: 'cabane', histoire: 'biblio', veto: 'cabane', repas: 'veto', dents: 'veto' };
/* Les étoiles de la guirlande, une par jeu. */
const STARS = ['cabane', 'feu', 'range', 'circuit', 'gateau', 'histoire', 'repas', 'dents'];
const GUIDE = 'ecureuil';   // Noisette, qui aide quand on touche son bouton
/* Ce qui dure le temps d'une partie sans être sauvegardé : le feu de camp, et s'il fait jour ou nuit. */
const WORLD = { logs: 0, lit: false, night: false };

function gain(tok) { tok.got++; tok.at = G.t; }
function hopIt(o, h) { anim(.45, (e, k) => { o.jump = Math.sin(k * PI) * (h || 1); }, () => { o.jump = 0; }, lin); }
function clouds(c, t, n, top, span, col) {
  const v = view, U = v.U;
  for (let i = 0; i < n; i++) {
    const x = mod(hash(i) * v.W * 1.3 + (CALM ? 0 : t * U * (.2 + hash(i + 3) * .25)), v.W + U * 14) - U * 7;
    c.save(); c.translate(x, top + hash(i + 7) * span); drawCloud(c, U * (5 + hash(i + 11) * 3), col || '#fff', 0); c.restore();
  }
}
function woodFloor(c, y0) {
  const v = view, U = v.U, h = U * 2.6;
  c.fillStyle = '#f6d9b4'; c.fillRect(0, y0, v.W, v.H - y0);
  c.strokeStyle = 'rgba(176,122,60,.26)'; c.lineWidth = 2;
  for (let y = y0, r = 0; y < v.H; y += h, r++) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(v.W, y); c.stroke();
    for (let x = (r % 2 ? 3.5 : 0) * U + hash(r) * U * 3; x < v.W; x += U * 7) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.stroke(); }
  }
}
/* Le mur en rondins de la cabane, vu de l'intérieur, jusqu'à la ligne du sol. */
function logWall(c, y1) {
  const v = view, lh = v.U * 1.9;
  c.fillStyle = '#f8e3c3'; c.fillRect(0, 0, v.W, y1);
  for (let y = y1 - lh, i = 0; y > -lh; y -= lh, i++) {
    if (i % 2) { c.fillStyle = '#f4d7ae'; c.fillRect(0, y, v.W, lh); }
    c.beginPath(); c.moveTo(0, y); c.lineTo(v.W, y); c.lineWidth = 2; c.strokeStyle = 'rgba(176,122,60,.3)'; c.stroke();
  }
}

/* ---------- la forêt : le ciel (jour ou nuit, nk de 0 à 1), les collines, les sapins du fond, la clairière ---------- */
function bgForest(c, t, nk, gy, mid) {
  const v = view, W = v.W, H = v.H, U = v.U;
  skyFill(c, W, H, ['#a8dcff', '#dff3ff', '#fff6dc']);
  if (nk > 0) { c.save(); c.globalAlpha = nk; skyFill(c, W, H, ['#241b57', '#4a3a8c', '#8a6bc4']); twinkles(c, W, gy * .9, t, 22, 3); c.restore(); }
  if (nk < 1) { c.save(); c.globalAlpha = 1 - nk; clouds(c, t, 4, v.safe.t + v.bar * .7, gy * .3); c.restore(); }
  hillBand(c, W, H, gy - U * 1.7, U * .7, '#8fd3a8', 1.2, 0);
  for (let i = 0; i < 9; i++) { const s = U / 34 * (.8 + hash(i) * .7); put(c, (i + .2 + hash(i + 4) * .6) / 9 * W, gy - U * .2 + hash(i + 8) * U * .5, s, () => drawPine(c, false)); }
  if (mid) mid();   // ce qui se cache derrière la colline de devant
  hillBand(c, W, H, gy, U * .6, '#bfeeb4', 2.6, 3); hillSeam(c, W, gy + U * .6, U * .6, 2.6, 'rgba(255,255,255,.8)');
}
/* Le diplodocus qui passe la tête derrière la colline. d.up : 0 = on ne voit que sa tête, 1 = il se dresse. */
function peekDiplo(c, d, gy, t) { put(c, d.x, gy + (76 - d.up * 30) * d.s, d.s, () => drawDino(c, 'diplo', t, { mood: d.up > .5 ? 'happy' : '', ph: 3, flip: d.flip })); }
const diploHead = (d, gy) => ({ x: d.x + (d.flip ? -1 : 1) * 64 * d.s, y: gy + (76 - d.up * 30 - 108) * d.s });
function drawSun(c, r, t) {
  c.save(); c.rotate(CALM ? 0 : t * .25); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); box(c, -r * .11, -r * 1.55, r * .22, r * .4, r * .11, K.gold, 2.4); } c.restore();
  oval(c, 0, 0, r, r, K.sun, 3); eyes(c, 0, -r * .1, r * .36, r * .13, 'happy'); cheeks(c, 0, r * .2, r * .56, r * .14); smile(c, 0, r * .32, r * .2);
}

/* ---------- le titre ---------- */
SCENES.titre = () => {
  const S = { b: { x: 0, y: 0, r: 0 }, patience: 3, small: [], dz: { x: 0, s: 1, up: .5, flip: true } };
  const play = () => { sfx.pop(2); startMusic(); go('foret', { x: S.b.x, y: S.b.y }); };
  S.layout = () => {
    const v = view;
    // les petits boutons du bas : la musique et la voix à droite, tout recommencer à gauche
    const r = v.bar * .36, y = v.H - v.safe.b - v.bar * .5, xr = v.W - v.safe.r - v.bar * .5;
    S.small = [{ id: 'music', x: canSpeak() ? xr - v.bar * .88 : xr, y, r, tap: () => toggle('music') }];
    if (canSpeak()) S.small.push({ id: 'voice', x: xr, y, r, tap: () => toggle('voice') });
    S.small.push({ id: 'redo', x: v.safe.l + v.bar * .5, y, r, tap: askReset });
    S.lines = v.wide ? ['Mon Petit Monde'] : ['Mon Petit', 'Monde'];
    S.size = v.wide ? Math.min(v.W * .095, v.H * .2) : Math.min(v.W * .17, v.H * .09);
    S.ty = v.safe.t + v.H * (v.wide ? .17 : .15);
    S.gy = v.H * (v.wide ? .58 : .52); S.dz.s = v.U / 19; S.dz.x = v.W * (v.wide ? .9 : .92);
    S.b.r = Math.min(v.W, v.H) * .135;
    S.cs = Math.min(v.H * (v.wide ? .5 : .28), v.W * (v.wide ? .34 : .6)) / 190;
    if (v.wide) { S.cx = v.W * .3; S.cy = v.H * .93; S.b.x = v.W * .72; S.b.y = v.H * .64; }
    else { S.cx = v.W * .44; S.cy = v.H * .64; S.b.x = v.W * .5; S.b.y = v.H * .83; }
  };
  S.draw = c => {
    const t = G.t, b = S.b, s = S.cs; S.dz.up = CALM ? .6 : .5 + .5 * Math.sin(t * .9); bgForest(c, t, 0, S.gy, () => peekDiplo(c, S.dz, S.gy, t));
    drawTitle(c, S.lines, view.W / 2, S.ty, S.size, t, CALM);
    shadow(c, S.cx, S.cy, 112 * s); put(c, S.cx, S.cy, s, () => drawCabin(c, t, 6, false));
    shadow(c, S.cx + 142 * s, S.cy + 6 * s, 26 * s);
    put(c, S.cx + 142 * s, S.cy + 6 * s - (CALM ? 0 : Math.abs(Math.sin(t * 2.2)) * 6 * s), s * .82, () => drawAnimal(c, GUIDE, t, { mood: mod(t, 5) < 1.4 ? 'happy' : '' }));
    const z = CALM ? 1 : 1 + Math.sin(t * 3) * .04;
    drawBtn(c, b.x, b.y, b.r * z, K.berry);
    shape(c, [[b.x - b.r * .26, b.y - b.r * .4], [b.x + b.r * .46, b.y], [b.x - b.r * .26, b.y + b.r * .4]], '#fff', 3);
    for (const q of shown()) { drawBtn(c, q.x, q.y, q.r, K.cream); c.save(); c.translate(q.x, q.y); drawIcon(c, q.id, q.r, (q.id === 'music' && !snd.music) || (q.id === 'voice' && !snd.voice)); c.restore(); }
  };
  /* Le bouton pour tout recommencer n'est là que s'il y a quelque chose à recommencer. */
  const shown = () => S.small.filter(q => q.id !== 'redo' || hasProgress());
  S.targets = () => [{ x: S.b.x, y: S.b.y, r: S.b.r, pri: .3, tap: play }].concat(shown());
  S.tapEmpty = play;   // toucher n'importe où ailleurs lance aussi le jeu
  S.hint = () => ({ x: S.b.x + S.b.r * .1, y: S.b.y + S.b.r * .2 });
  return S;
};

/* ---------- la forêt ----------
   On touche le tas de bois (ou l'emplacement de la cabane) : un rondin s'envole, trois coups de marteau, et un morceau
   de cabane de plus. Six morceaux, et l'on peut entrer. À côté, le feu de camp : trois bûches, on l'allume, puis on prend
   une guimauve dans le sachet, elle dore au-dessus du feu, et on la donne à un ami : le lapin ou le tricératops.
   Derrière la colline, un diplodocus passe la tête. */
SCENES.foret = data => {
  const TELL = 'Bienvenue dans ton petit monde ! On construit ta cabane ? Touche le tas de bois.';
  const S = { garland: true, patience: 6, busy: false, invite: false, pop: -9, spin: -9, gy: 0, nk: WORLD.night ? 1 : 0, flame: WORLD.lit ? 1 : 0, log: null, ham: null, sk: null, mm: null,
    cab: { x: 0, y: 0, s: 1 }, pile: { x: 0, y: 0, s: 1, jump: 0 }, fire: { x: 0, y: 0, s: 1 }, bag: { x: 0, y: 0, s: 1, jump: 0 }, sun: { x: 0, y: 0, r: 1 }, stump: { x: 0, y: 0, s: 1, up: 0 }, dz: { x: 0, s: 1, up: 0, flip: false }, A: null, flowers: [] };
  S.pals = [{ kind: 'lapin', side: -1 }, { kind: 'tricera', side: 1, flip: true }].map((p, i) => Object.assign(p, { x: 0, y: 0, s: 1, mood: '', jump: 0, ph: i * 2 + 1, ate: 0 }));
  S.bugs = ['papillon', 'coccinelle'];
  const bugAt = i => {
    const A = S.A, t = CALM ? 0 : G.t;
    return { x: A.x + A.w * (.5 + .42 * Math.sin(t * (.21 + i * .07) + i * 2.4)), y: S.gy - A.h * (.02 + .09 * (1 + Math.sin(t * (.37 + i * .1) + i))) };
  };
  S.layout = () => {
    const v = view, A = areaRect(), U = v.U, cab = S.cab, f = S.fire; S.A = A;
    const at = (o, fx_, fy) => { o.x = A.x + A.w * fx_; o.y = A.y + A.h * fy; };
    if (v.wide) {
      S.gy = A.y + A.h * .46;
      cab.s = Math.min(A.w * .42 / 236, A.h * .74 / 190); at(cab, .27, .8);
      f.s = Math.min(A.w * .15 / 100, A.h * .3 / 100); at(f, .76, .8);
      S.pile.s = f.s; at(S.pile, .495, .95);
      S.stump.s = f.s * .62; at(S.stump, .045, .97);
      at(S.sun, .6, .15); S.sun.r = U * 1.45;
      S.flowers = [[.46, .64], [.93, .62], [.6, .995]]; at(S.dz, .5, 0); S.dz.flip = false;
    } else {
      S.gy = A.y + A.h * .3;
      cab.s = Math.min(A.w * .78 / 236, A.h * .36 / 190); at(cab, .46, .5);
      f.s = Math.min(A.w * .3 / 100, A.h * .14 / 100); at(f, .5, .86);
      S.pile.s = f.s; at(S.pile, .2, .665);
      S.stump.s = f.s * .7; at(S.stump, .82, .66);
      at(S.sun, .84, .075); S.sun.r = U * 1.4;
      S.flowers = [[.06, .52], [.95, .55], [.5, .63], [.08, .98], [.93, .97]]; at(S.dz, .95, 0); S.dz.flip = true;
    }
    S.dz.s = U / 19;
    S.pals.forEach(p => { const d = !!DINOS[p.kind]; p.s = f.s * (d ? .72 : .82); p.x = f.x + p.side * (d ? 122 : 108) * f.s; p.y = f.y + 8 * f.s; });
    S.bag.s = f.s * .7; S.bag.x = f.x + 62 * f.s; S.bag.y = f.y + 60 * f.s;
    if (S.sk && S.sk.st !== 'in') { S.sk.x = f.x + 92 * f.s; S.sk.y = f.y - 84 * f.s; }
  };
  const hungry = () => S.pals.slice().sort((p, q) => p.ate - q.ate)[0];
  /* Un rondin part du tas et vole jusqu'à (x, y). */
  function toss(x, y, done) {
    const pl = S.pile; S.busy = true; hopIt(pl, .6); sfx.hop(); S.log = { x: pl.x, y: pl.y - 40 * pl.s };
    fly(S.log, x, y, .46, view.U * 4, () => { S.log = null; done(); });
  }
  function build() {
    if (S.busy || save.cabin >= 6) return;
    const n = save.cabin, cab = S.cab;
    toss(cab.x + 64 * cab.s, cab.y - 76 * cab.s, () => {
      S.ham = G.t; sfx.knock();
      after(.56, () => {
        S.ham = null; save.cabin = n + 1; persist(); S.pop = G.t; sfx.pop(n); fx.sparkle(cab.x, cab.y - 90 * cab.s, 12); S.busy = false;
        if (n + 1 < 6) { say(CABIN_PART[n], true); return; }
        S.busy = true; sfx.fanfare(); fx.hearts(cab.x, cab.y - 150 * cab.s, 7); cheer(2.2);
        say('La cheminée ! Bravo, ta cabane est construite !', true);
        after(2.4, () => { S.busy = false; S.invite = true; win('cabane', true); });
      });
    });
  }
  function cheer(sec) { S.pals.forEach(p => { p.mood = 'happy'; hopIt(p, 1); }); after(sec, () => S.pals.forEach(p => { if (p.mood === 'happy') p.mood = ''; })); }
  function enter() { if (S.busy) return; const cab = S.cab; sfx.door(); go('cabane', { x: cab.x, y: cab.y - 48 * cab.s }); }
  function stoke() {
    const f = S.fire; if (S.busy) return;
    if (WORLD.logs < 3) {
      const n = WORLD.logs;
      toss(f.x, f.y - 20 * f.s, () => {
        S.busy = false; WORLD.logs = n + 1; sfx.toc(n); fx.sparkle(f.x, f.y - 20 * f.s, 6);
        say(['Une bûche !', 'Deux bûches !', 'Trois bûches ! Touche encore le feu pour l\'allumer.'][n], true);
      });
    } else if (!WORLD.lit) {
      WORLD.lit = true; tw(S, { flame: 1 }, 1.4, easeOut); sfx.fire(); cheer(1.8);
      say('Oh, le beau feu de camp ! Prends une guimauve dans le sachet.', true);
    } else { sfx.crackle(); fx.sparkle(f.x, f.y - 60 * f.s, 8); }
  }
  function takeMallow() {
    const b = S.bag, f = S.fire; hopIt(b, .6);
    if (!WORLD.lit) {
      sfx.nope(); G.idle = 99;
      say(WORLD.logs < 3 ? 'Il faut d\'abord faire un feu de camp ! Touche les pierres pour y mettre des bûches.' : 'Il faut d\'abord allumer le feu ! Touche-le.', true); return;
    }
    if (S.sk) { sfx.tap(); return; }
    sfx.pop(3); S.sk = { st: 'in', toast: 0, x: b.x, y: b.y - 40 * b.s, k: 0 };
    tw(S.sk, { x: f.x + 92 * f.s, y: f.y - 84 * f.s, k: 1 }, .45, easeOut, () => { if (S.sk) S.sk.st = 'toast'; });
    say('Une guimauve ! On la fait dorer au-dessus du feu.', true);
  }
  function give(p) {
    const sk = S.sk, f = S.fire; if (!sk || sk.st !== 'ready') return;
    sk.st = 'fly'; S.mm = { x: sk.x - 86 * f.s, y: sk.y - 8 * f.s }; sfx.hop(); const m = palMouth(p.kind);
    fly(S.mm, p.x + (p.flip ? -1 : 1) * m[0] * p.s, p.y + m[1] * p.s, .4, view.U * 2.5, () => {
      S.mm = null; S.sk = null; p.mood = 'eat'; p.ate++; sfx.munch(); fx.hearts(p.x, p.y - 100 * p.s, 5);
      say(pick(['Miam !', 'Mmm, c\'est bon !', 'Merci beaucoup !']), true);
      after(1.3, () => { p.mood = 'happy'; hopIt(p, 1); after(1.2, () => { if (p.mood === 'happy') p.mood = ''; }); });
      if (!save.stars.feu && S.pals.every(q => q.ate > 0)) after(1.9, () => win('feu', true));
    });
  }
  function poke(p) {
    if (S.sk && S.sk.st === 'ready') { give(p); return; }
    hopIt(p, 1); sfx.giggle(); if (!S.sk) say('Coucou ! C\'est ' + PAL_NAME[p.kind] + ' !', true);
  }
  function flip() {
    WORLD.night = !WORLD.night; tw(S, { nk: WORLD.night ? 1 : 0 }, 1.2, easeIO); S.spin = G.t; sfx.bloom();
    say(WORLD.night ? 'Bonne nuit, le soleil ! Voici la lune.' : 'Bonjour, le soleil !', true);
  }
  function peek() {
    const st = S.stump; if (st.up > .05) return;
    sfx.coucou(); tw(st, { up: 1 }, .3, back, () => after(1.3, () => tw(st, { up: 0 }, .3, easeIO)));
    say('Coucou ! C\'est la petite souris !', true);
  }
  function rise() {
    const d = S.dz; if (d.up > .05) return;
    sfx.coucou(); tw(d, { up: 1 }, .4, back, () => after(1.8, () => tw(d, { up: 0 }, .5, easeIO)));
    say('Coucou ! C\'est le diplodocus !', true);
  }
  S.start = () => {
    if (save.cabin >= 6 && !save.stars.cabane) after(1.2, () => win('cabane', true));
    if (data.from !== 'cabane') say(save.cabin < 6 ? TELL : 'Coucou ! Te revoilà dans ta forêt. Touche ta cabane pour entrer, ou fais un feu de camp !');
  };
  S.help = () => say(save.cabin < 6 ? TELL
    : S.sk ? 'Quand la guimauve est bien dorée, touche un ami pour la lui donner.'
    : 'Touche ta cabane pour entrer. Tu peux aussi faire un feu de camp : touche les pierres pour y mettre des bûches, puis prends une guimauve dans le sachet.', true);
  S.entry = () => data.from === 'cabane' ? { x: S.cab.x, y: S.cab.y - 48 * S.cab.s } : null;
  S.update = dt => {
    const sk = S.sk, f = S.fire;
    if (sk && sk.st === 'toast') {
      sk.toast += dt / 2.8;
      if (sk.toast >= 1) { sk.toast = 1; sk.st = 'ready'; G.idle = 0; sfx.ding(); fx.sparkle(sk.x - 86 * f.s, sk.y - 8 * f.s, 10); say('Mmm, elle est toute dorée ! À qui la donnes-tu ?', true); }
    }
    if (S.invite && !G.prize) { S.invite = false; G.idle = S.patience - 1.5; say('Touche ta cabane pour entrer !', true); }
  };
  S.tapEmpty = (x, y) => { if (y > S.gy) fx.leaves(x, y, 5); else fx.sparkle(x, y, 4); sfx.tap(); };
  S.targets = () => {
    const a = [], cab = S.cab, f = S.fire, pl = S.pile, b = S.bag, sn = S.sun, st = S.stump, sk = S.sk;
    a.push({ x: cab.x, y: cab.y - 80 * cab.s, r: 100 * cab.s, rx: 108 * cab.s, ry: 92 * cab.s, tap: () => save.cabin < 6 ? build() : enter() });
    a.push({ x: pl.x, y: pl.y - 34 * pl.s, r: 52 * pl.s, tap: () => save.cabin < 6 ? build() : stoke() });
    a.push({ x: f.x, y: f.y - 34 * f.s, r: 58 * f.s, tap: stoke });
    a.push({ x: b.x, y: b.y - 28 * b.s, r: 42 * b.s, pri: .2, tap: takeMallow });
    for (const p of S.pals) { const d = !!DINOS[p.kind]; a.push({ x: p.x, y: p.y - (d ? 42 : 52) * p.s, r: 50 * p.s, rx: (d ? 62 : 36) * p.s, ry: (d ? 50 : 60) * p.s, tap: () => poke(p) }); }
    if (sk && sk.st === 'ready') a.push({ x: sk.x - 86 * f.s, y: sk.y - 8 * f.s, r: 30 * f.s, pri: .4, tap: () => give(hungry()) });
    a.push({ x: st.x, y: st.y - 34 * st.s, r: 50 * st.s, tap: peek });
    a.push({ x: sn.x, y: sn.y, r: sn.r * 1.4, tap: flip });
    const dh = diploHead(S.dz, S.gy); a.push({ x: dh.x, y: dh.y, r: 24 * S.dz.s, tap: rise });
    S.bugs.forEach((kind, i) => { const p = bugAt(i); a.push({ x: p.x, y: p.y, r: view.U * 1.3, tap: () => { sfx.giggle(); fx.hearts(p.x, p.y, 3); say(CRITTER_NAME[kind], true); } }); });
    return a;
  };
  S.hint = () => {
    const f = S.fire, cab = S.cab, sk = S.sk, door = { x: cab.x, y: cab.y - 40 * cab.s };
    if (S.busy) return null;
    if (sk) { if (sk.st !== 'ready') return null; const p = hungry(); return { x: p.x, y: p.y - 46 * p.s }; }
    if (save.cabin < 6) return { x: S.pile.x, y: S.pile.y - 26 * S.pile.s };
    if (!save.in) return door;
    if (!save.stars.feu) return WORLD.lit ? { x: S.bag.x, y: S.bag.y - 22 * S.bag.s } : { x: f.x, y: f.y - 14 * f.s };
    return STARS.some(k => !save.stars[k]) ? door : null;
  };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, A = S.A, cab = S.cab, f = S.fire, pl = S.pile, b = S.bag, sn = S.sun, st = S.stump, nk = S.nk, sk = S.sk;
    bgForest(c, t, nk, S.gy, () => peekDiplo(c, S.dz, S.gy, t));
    // le soleil ou la lune : on le touche pour changer
    const sp = clamp((t - S.spin) / .5, 0, 1);
    c.save(); c.translate(sn.x, sn.y); c.scale(.55 + .45 * back(sp), .55 + .45 * back(sp));
    if (nk < .5) drawSun(c, sn.r, t); else { c.rotate(-.3); drawMoon(c, sn.r * 1.15, t); }
    c.restore();
    S.flowers.forEach((q, i) => put(c, A.x + A.w * q[0], A.y + A.h * q[1], U / 44, () => drawFlower(c, t, { col: FLOWER_COLS[(i * 3 + 1) % FLOWER_COLS.length], ph: i * 1.7, open: 1 })));
    // la cabane, avec le morceau qu'on vient de poser qui fait « pop »
    shadow(c, cab.x, cab.y, 112 * cab.s);
    put(c, cab.x, cab.y, cab.s * (1 + clamp(1 - (t - S.pop) / .3, 0, 1) * .06), () => drawCabin(c, t, save.cabin, nk > .5));
    // la souche et la petite souris qui s'y cache
    c.save(); c.beginPath(); c.rect(st.x - 80 * st.s, st.y - 260 * st.s, 160 * st.s, 256 * st.s); c.clip();
    put(c, st.x, st.y + (22 - st.up * 32) * st.s, st.s * .9, () => drawAnimal(c, 'souris', t, { mood: st.up > .5 ? 'happy' : '', ph: 4 })); c.restore();
    put(c, st.x, st.y, st.s, () => drawHide(c, 'souche', t));
    // la nuit tombe sur la clairière ; le feu, lui, éclaire
    if (nk > 0) { c.fillStyle = 'rgba(36,27,87,' + (.34 * nk) + ')'; c.fillRect(0, 0, v.W, v.H); }
    if (S.flame > 0) {
      const g = c.createRadialGradient(f.x, f.y - 40 * f.s, 8 * f.s, f.x, f.y - 40 * f.s, 190 * f.s);
      g.addColorStop(0, 'rgba(255,214,122,' + (.22 + .38 * nk) * S.flame + ')'); g.addColorStop(1, 'rgba(255,214,122,0)');
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y - 40 * f.s, 190 * f.s, 0, TAU); c.fill();
    }
    shadow(c, f.x, f.y + 6 * f.s, 62 * f.s); put(c, f.x, f.y, f.s, () => drawFire(c, t, WORLD.logs, S.flame, CALM));
    for (const p of S.pals) { shadow(c, p.x, p.y, (DINOS[p.kind] ? 46 : 27) * p.s); put(c, p.x, p.y - p.jump * 14 * p.s, p.s, () => drawPal(c, p.kind, t, p)); }
    // la brochette au-dessus du feu ; quand la guimauve est dorée, un rond clair invite à la toucher
    if (sk && sk.st !== 'fly') {
      const z = f.s * (sk.st === 'in' ? .5 + .5 * sk.k : 1);
      if (sk.st === 'ready') { c.beginPath(); c.arc(sk.x - 86 * f.s, sk.y - 8 * f.s, (24 + (CALM ? 0 : Math.sin(t * 6) * 3)) * f.s, 0, TAU); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); seam(c, K.berry, 2.4, [6, 7]); }
      c.save(); c.translate(sk.x, sk.y); c.rotate(.1); c.scale(z, z); drawSkewer(c, sk.toast); c.restore();
    }
    shadow(c, pl.x, pl.y, 50 * pl.s); put(c, pl.x, pl.y - pl.jump * 8 * pl.s, pl.s, () => drawPile(c, Math.max(3, 6 - save.cabin)));
    shadow(c, b.x, b.y, 32 * b.s); put(c, b.x, b.y - b.jump * 8 * b.s, b.s, () => drawBag(c));
    if (S.mm) put(c, S.mm.x, S.mm.y, f.s, () => box(c, -14, -12, 28, 24, 8, '#f2bd72', 3));
    if (S.log) { c.save(); c.translate(S.log.x, S.log.y); c.rotate(t * 9); c.scale(pl.s, pl.s); drawLog(c); c.restore(); }
    if (S.ham !== null) { c.save(); c.translate(cab.x + 96 * cab.s, cab.y - 60 * cab.s); c.rotate(-.35 - Math.abs(Math.sin((t - S.ham) / .52 * PI * 3)) * .85); c.scale(cab.s * 1.3, cab.s * 1.3); drawHammer(c); c.restore(); }
    // les petites bêtes, et la nuit les lucioles
    S.bugs.forEach((kind, i) => { const p = bugAt(i); put(c, p.x, p.y, U / 15, () => drawCritter(c, kind, t)); });
    if (nk > 0) for (let i = 0; i < 12; i++) {
      const x = A.x + A.w * mod(hash(i + 2) + Math.sin(t * .3 + i) * .04, 1), y = S.gy + (A.y + A.h - S.gy) * hash(i + 31) * .9 + Math.sin(t * .7 + i * 2) * U * .6;
      c.save(); c.globalAlpha = nk * (.35 + .65 * Math.abs(Math.sin(t * 1.3 + i * 1.9))); oval(c, x, y, U * .34, U * .34, 'rgba(255,246,160,.35)', 0); oval(c, x, y, U * .13, U * .13, '#fff8b0', 0); c.restore();
    }
  };
  return S;
};

/* ---------- dans la cabane ----------
   Quatre portes (la forêt, le vétérinaire, la cuisine, la bibliothèque), le bazar à ranger et la boîte des petites voitures.
   Une fois tout rangé, le coffre à jouets est plein : si on le touche, tout retombe, et l'on peut ranger encore. */
SCENES.cabane = data => {
  const TOYS = ['ballon', 'cube', 'canard'];
  const S = { garland: true, patience: 7, hy: 0, spill: -9, pal: { mood: 'happy', jump: 0, ph: 2 },
    win: { x: 0, y: 0, s: 1 }, mess: { x: 0, y: 0, s: 1, jump: 0 }, box: { x: 0, y: 0, s: 1, jump: 0 } };
  S.doors = [['sortie', 'foret'], ['veto', 'veto'], ['cuisine', 'cuisine'], ['biblio', 'biblio']].map(d => ({ kind: d[0], to: d[1], x: 0, y: 0, s: 1, jump: 0 }));
  S.layout = () => {
    const v = view, A = areaRect(), m = S.mess, b = S.box;
    S.hy = A.y + A.h * (v.wide ? .58 : .44);
    const wh = S.hy - A.y, fh = A.y + A.h - S.hy, ds = v.wide ? Math.min(A.w * .16 / 76, wh * .9 / 122) : Math.min(A.w * .22 / 76, wh * .62 / 122);
    (v.wide ? [.08, .47, .68, .9] : [.125, .375, .625, .875]).forEach((k, i) => { const d = S.doors[i]; d.s = ds; d.x = A.x + A.w * k; d.y = S.hy; });
    if (v.wide) {
      S.win.s = Math.min(A.w * .15 / 92, wh * .62 / 76); S.win.x = A.x + A.w * .275; S.win.y = A.y + wh * .48;
      m.s = Math.min(A.w * .34 / 170, fh * .9 / 96); m.x = A.x + A.w * .3; m.y = S.hy + fh * .96;
      b.s = Math.min(A.w * .22 / 108, fh * .86 / 84); b.x = A.x + A.w * .74; b.y = S.hy + fh * .95;
    } else {
      const top = wh - 122 * ds;
      S.win.s = Math.min(A.w * .3 / 92, top * .74 / 76); S.win.x = A.x + A.w * .5; S.win.y = A.y + top * .5;
      m.s = Math.min(A.w * .72 / 170, fh * .38 / 96); m.x = A.x + A.w * .5; m.y = S.hy + fh * .47;
      b.s = Math.min(A.w * .5 / 108, fh * .32 / 84); b.x = A.x + A.w * .5; b.y = S.hy + fh * .94;
    }
  };
  const at = d => ({ x: d.x, y: d.y - 58 * d.s });
  function open(d) { hopIt(d, 1); sfx.door(); go(d.to, at(d)); }
  function tidy() {
    const m = S.mess; hopIt(m, 1);
    if (!save.tidy) { sfx.pop(1); go('ranger', { x: m.x, y: m.y - 36 * m.s }); return; }
    save.tidy = false; persist(); S.spill = G.t; sfx.boom(2); fx.sparkle(m.x, m.y - 50 * m.s, 12);   // le coffre déborde : tout retombe
    say('Badaboum ! Tout est retombé par terre ! Touche le bazar pour ranger encore.', true);
  }
  S.start = () => {
    const first = !save.in; if (first) { save.in = true; persist(); }
    if (data.from === 'foret' || !data.from) say(first ? 'Bienvenue dans ta cabane ! Oh là là, quel bazar ! Touche le bazar pour tout ranger.' : 'Te voilà dans ta cabane ! À quoi veux-tu jouer ?');
  };
  S.help = () => say('Touche le bazar pour ranger, ou la boîte pour jouer aux petites voitures. La porte violette, c\'est le vétérinaire des dinosaures. La porte rose, c\'est la cuisine. La porte bleue, c\'est la bibliothèque. Et la porte verte ramène dans la forêt.', true);
  S.entry = () => {
    const d = S.doors.find(q => q.to === data.from), m = S.mess, b = S.box;
    return d ? at(d) : data.from === 'ranger' ? { x: m.x, y: m.y - 36 * m.s } : data.from === 'circuit' ? { x: b.x, y: b.y - 30 * b.s } : null;
  };
  S.targets = () => {
    const m = S.mess, b = S.box, w = S.win;
    const a = S.doors.map(d => ({ x: d.x, y: d.y - 58 * d.s, r: 50 * d.s, rx: 42 * d.s, ry: 64 * d.s, tap: () => open(d) }));
    a.push({ x: m.x, y: m.y - 38 * m.s, r: 70 * m.s, rx: 88 * m.s, ry: 54 * m.s, tap: tidy });
    a.push({ x: b.x, y: b.y - 34 * b.s, r: 56 * b.s, rx: 60 * b.s, ry: 46 * b.s, tap: () => { hopIt(b, 1); sfx.toc(2); go('circuit', { x: b.x, y: b.y - 30 * b.s }); } });
    a.push({ x: w.x, y: w.y, r: 42 * w.s, tap: () => { sfx.coucou(); fx.sparkle(w.x, w.y, 8); say('Coucou, la forêt !', true); } });
    return a;
  };
  S.hint = () => {
    const m = S.mess, b = S.box;
    if (!save.stars.range) return save.tidy ? null : { x: m.x, y: m.y - 30 * m.s };
    if (!save.stars.circuit) return { x: b.x, y: b.y - 24 * b.s };
    if (!save.stars.gateau) return at(S.doors[2]);
    if (!save.stars.histoire) return at(S.doors[3]);
    if (!save.stars.repas || !save.stars.dents) return at(S.doors[1]);
    return null;
  };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, m = S.mess, b = S.box, w = S.win;
    logWall(c, S.hy); woodFloor(c, S.hy); box(c, -10, S.hy - U * .3, v.W + 20, U * .6, 0, '#e7b27c', 3);
    put(c, w.x, w.y, w.s, () => drawWindow(c));
    for (const d of S.doors) put(c, d.x, d.y - d.jump * 5 * d.s, d.s, () => drawDoor(c, d.kind));
    // le tapis, puis le bazar ou le coffre bien rangé
    oval(c, m.x, m.y - 20 * m.s, 96 * m.s, 36 * m.s, '#ffd0e0', 3); seamOval(c, m.x, m.y - 20 * m.s, 84 * m.s, 28 * m.s, '#fff', 2.2);
    const z = m.s * (1 + clamp(1 - (t - S.spill) / .35, 0, 1) * .12), up = m.jump * 8 * m.s;
    if (save.tidy) {
      put(c, m.x - 26 * m.s, m.y - 4 * m.s - up, m.s * .92, () => drawFurniture(c, 'coffre', t, TOYS));
      put(c, m.x + 58 * m.s, m.y - 2 * m.s, m.s * .62, () => drawAnimal(c, 'chaton', t, S.pal));
    } else put(c, m.x, m.y - up, z, () => drawMess(c));
    shadow(c, b.x, b.y, 56 * b.s); put(c, b.x, b.y - b.jump * 8 * b.s, b.s, () => drawCarBox(c));
  };
  return S;
};

/* ---------- le bazar de la cabane : ranger chaque chose à sa place (on touche l'objet puis le meuble, ou on le fait glisser) ---------- */
SCENES.ranger = () => {
  const who = pick(ANIMAL_KEYS);
  const TELL = 'Oh là là, quel bazar dans la cabane ! On range avec ' + ANIMAL_NAME[who] + ' ? Touche un objet, puis l\'endroit où il se range.';
  const IN = { coffre: 'Dans le coffre à jouets !', etagere: 'Sur l\'étagère !', panier: 'Dans le panier à linge !' };
  const S = { held: null, grab: false, misses: 0, done: 0, hy: 0, rug: null, bed: { x: 0, y: 0, s: 1 }, pal: { mood: 'no', jump: 0, ph: 1 }, tok: { n: 9, got: 0, kind: 'ball' } };
  S.furn = ['etagere', 'coffre', 'panier'].map(kind => ({ kind, inside: [], shake: 0, jump: 0 }));
  S.items = shuffle(Object.keys(STUFF)).map((kind, i) => ({ i, kind, to: STUFF[kind], done: false, fly: false, drag: false, lift: 0, rot: (hash(i + 3) - .5) * .8, x: 0, y: 0, hx: 0, hy: 0, s: 1, k: 1 }));
  S.layout = () => {
    const v = view, A = areaRect(), z = split(A, .27, .2), Wz = z.who, P = z.play;
    S.hy = A.y + A.h * (v.wide ? .3 : .11);
    S.bed.s = v.wide ? Math.min(Wz.w / 200, A.h * .6 / 138) : Math.min(Wz.w * .6 / 200, Wz.h / 138);
    S.bed.x = Wz.x + Wz.w * (v.wide ? .5 : .4); S.bed.y = v.wide ? A.y + A.h * .72 : Wz.y + Wz.h * .98;
    const R1 = v.wide ? { x: P.x, y: A.y + A.h * .03, w: P.w, h: A.h * .43 } : { x: P.x, y: P.y + P.h * .04, w: P.w, h: P.h * .27 };
    const g1 = grid(3, R1, 1.05, 3);
    S.furn.forEach((f, i) => { f.s = Math.min(g1.cw / 124, g1.ch / 112); f.x = g1.cells[i].x; f.y = R1.y + R1.h; });
    const R2 = v.wide ? { x: P.x, y: A.y + A.h * .52, w: P.w, h: A.h * .48 } : { x: P.x, y: P.y + P.h * .37, w: P.w, h: P.h * .63 };
    S.rug = R2;
    const g2 = grid(9, { x: R2.x + R2.w * .05, y: R2.y + R2.h * .06, w: R2.w * .9, h: R2.h * .88 }, 1);
    S.items.forEach((it, i) => {
      const cl = g2.cells[i]; it.s = Math.min(g2.cw / 68, g2.ch / 56);
      it.hx = cl.x + (hash(i + 11) - .5) * g2.cw * .16; it.hy = cl.y + (hash(i + 5) - .5) * g2.ch * .08;
      if (!it.fly && !it.drag) { it.x = it.hx; it.y = it.hy; }
    });
  };
  const rest = it => { it.drag = false; tw(it, { x: it.hx, y: it.hy, lift: S.held === it ? 1 : 0 }, .25, easeOut); };
  function take(it) {
    if (it.done || it.fly) return;
    S.grab = true; if (S.held === it) return;
    if (S.held) { const old = S.held; S.held = null; rest(old); }
    S.held = it; S.misses = 0; sfx.hop(); tw(it, { lift: 1 }, .2, back);
    say('Où va ' + STUFF_NAME[it.kind] + ' ?', true);
  }
  function store(f) {
    const it = S.held;
    if (!it || it.fly) { hopIt(f, .6); sfx.tap(); say('C\'est ' + FURN_NAME[f.kind] + '.', true); return; }
    if (it.to !== f.kind) {   // pas le bon meuble : il fait non, et au deuxième essai la main montre le bon
      f.shake = 1; tw(f, { shake: 0 }, .5, lin); sfx.nope(); if (++S.misses >= 2) G.idle = 99;
      return;
    }
    S.held = null; it.fly = true; it.drag = false;
    const tx = f.x, ty = f.y - FURN_TOP[f.kind] * f.s;
    tw(it, { k: .75, lift: 0 }, .4, lin);
    fly(it, tx, ty, .4, view.U * 3, () => {
      it.done = true; it.fly = false; f.inside.push(it.kind); hopIt(f, .6); gain(S.tok); S.done++; sfx.pop(S.done); fx.sparkle(tx, ty, 8);
      if (S.done === 9) finish(); else say(IN[f.kind]);
    });
  }
  function finish() {
    S.pal.mood = 'happy'; hopIt(S.pal, 1); sfx.fanfare(); say('Bravo ! Ta cabane est toute rangée !', true);
    S.furn.forEach(f => { fx.sparkle(f.x, f.y - 50 * f.s, 8); hopIt(f, .6); }); fx.hearts(S.bed.x + 26 * S.bed.s, S.bed.y - 130 * S.bed.s, 6);
    save.tidy = true; persist(); after(2.2, () => win('range'));
  }
  S.start = () => { say(TELL); after(1.8, () => { if (S.pal.mood === 'no') S.pal.mood = ''; }); };
  S.help = () => say(S.held ? 'Où va ' + STUFF_NAME[S.held.kind] + ' ? Dans le coffre à jouets, sur l\'étagère, ou dans le panier à linge ?' : TELL, true);
  // au doigt, on peut aussi faire glisser l'objet jusqu'à son meuble
  S.press = () => { S.grab = false; };
  S.dragMove = (x, y) => { const it = S.held; if (!it || !S.grab || it.fly) return; it.drag = true; it.x = x; it.y = y - view.U * 1.2; };
  S.dragEnd = () => {
    const it = S.held; if (!it || !it.drag) return;
    const f = S.furn.find(q => Math.abs(it.x - q.x) < 68 * q.s && it.y > q.y - 128 * q.s && it.y < q.y + 34 * q.s);
    if (f) store(f);
    if (S.held === it) rest(it);
  };
  S.targets = () => S.items.filter(it => !it.done && !it.fly).map(it => ({ x: it.x, y: it.y, r: 31 * it.s, tap: () => take(it) }))
    .concat(S.furn.map(f => ({ x: f.x, y: f.y - 52 * f.s, r: 55 * f.s, rx: 58 * f.s, ry: 56 * f.s, tap: () => store(f) })))
    .concat([{ x: S.bed.x + 26 * S.bed.s, y: S.bed.y - 92 * S.bed.s, r: 40 * S.bed.s, tap: () => { hopIt(S.pal, 1); sfx.giggle(); } }]);
  S.hint = () => {
    const it = S.held;
    if (it) { if (it.fly || it.drag) return null; const f = S.furn.find(q => q.kind === it.to); return { x: f.x, y: f.y - 40 * f.s }; }
    const n = S.items.find(q => !q.done && !q.fly); return n ? { x: n.x, y: n.y + 6 * n.s } : null;
  };
  S.draw = c => {
    const v = view, W = v.W, U = v.U, t = G.t, b = S.bed, r = S.rug;
    // le mur en rondins, le plancher, la plinthe
    logWall(c, S.hy); woodFloor(c, S.hy); box(c, -10, S.hy - U * .3, W + 20, U * .6, 0, '#e7b27c', 3);
    // le tapis où tout traîne
    box(c, r.x + U * .2, r.y, r.w - U * .4, r.h, U * 1.6, '#ffd0e0', 3); rrPath(c, r.x + U * .8, r.y + U * .6, r.w - U * 1.6, r.h - U * 1.2, U * 1.1); seam(c, '#fff', 2.4, [8, 9]);
    // le lit, et l'ami qui regarde
    shadow(c, b.x, b.y, 98 * b.s); put(c, b.x, b.y, b.s, () => drawBed(c));
    put(c, b.x + 26 * b.s, b.y - (52 + S.pal.jump * 12) * b.s, b.s * .78, () => drawAnimal(c, who, t, S.pal));
    // les trois meubles
    for (const f of S.furn) {
      shadow(c, f.x, f.y, 58 * f.s);
      c.save(); c.translate(f.x + Math.sin(t * 40) * f.shake * 5 * f.s, f.y - f.jump * 10 * f.s); c.scale(f.s, f.s); drawFurniture(c, f.kind, t, f.inside); c.restore();
    }
    // ce qui traîne ; l'objet choisi est soulevé, entouré, et dessiné par-dessus les autres
    const one = it => {
      const held = it === S.held, up = it.drag || it.fly ? 0 : it.lift * 13 * it.s, z = it.s * it.k * (1 + it.lift * .18 + (held && !CALM ? Math.sin(t * 6) * .04 : 0));
      if (!it.fly) shadow(c, it.x, it.y + 23 * it.s, 22 * it.s);
      if (held) { c.beginPath(); c.arc(it.x, it.y - up, 35 * it.s, 0, TAU); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(); seam(c, K.berry, 2.6, [7, 8]); }
      c.save(); c.translate(it.x, it.y - up); c.rotate(it.rot * (1 - it.lift)); c.scale(z, z); drawStuff(c, it.kind); c.restore();
    };
    for (const it of S.items) if (!it.done && !it.fly && it !== S.held) one(it);
    for (const it of S.items) if (!it.done && (it.fly || it === S.held)) one(it);
  };
  return S;
};

/* ---------- la boîte des petites voitures : le circuit en bois. On pose des morceaux de route sur le tapis, puis les petites voitures électriques roulent dessus ----------
   Le tapis est une grille de 7 cases sur 4 (écran debout : 4 sur 7). Deux morceaux voisins s'emboîtent tout seuls :
   ligne droite, virage, croisement. Une voiture suit la route, choisit au hasard aux croisements et fait demi-tour au bout.
   Si on touche un morceau de route déjà posé, il devient un tremplin : les voitures y décollent, et sautent même par-dessus
   un trou d'une case s'il y a de la route en face. On le touche encore : il s'en va. La boîte, à côté du garage, range tout
   d'un coup pour refaire un circuit. Le circuit est gardé d'une fois sur l'autre (un tremplin y est noté 1000 + sa case). */
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // les quatre côtés d'une case : haut, droite, bas, gauche
SCENES.circuit = () => {
  const C = 7, R = 4, N = C * R, NEED = 8;
  const TELL = 'Construis un circuit en bois pour les petites voitures ! Touche le tapis, ou glisse ton doigt, pour poser des morceaux de route.';
  const TELL2 = 'Maintenant, touche une petite voiture électrique pour la faire rouler !';
  const TELL3 = 'Quel beau circuit ! Maintenant, touche un morceau de route : il se change en tremplin !';
  const LOOP = [[2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [2, 1]].map(p => p[1] * C + p[0]);   // la boucle que la main propose de construire
  const S = { on: [], cs: 40, x0: 0, y0: 0, gar: null, bays: [], bayA: 0, paint: false, last: -1, told: false, drive: 0, won: !!save.stars.circuit, pops: [], patience: 6, tok: null, jumped: false, cheers: 0, kit: { x: 0, y: 0, jump: 0 } };
  for (let i = 0; i < N; i++) S.on.push(0);   // 0 : rien, 1 : un morceau de route, 2 : un tremplin
  save.track.forEach(q => { const i = q % 1000 | 0; if (q >= 0 && i < N) S.on[i] = q >= 1000 ? 2 : 1; });
  const ramps = () => S.on.some(v => v === 2);
  const count = () => S.on.filter(Boolean).length;
  if (!S.won) S.tok = { n: NEED, got: Math.min(NEED, count()), kind: 'wood' };
  S.cars = CAR_COLS.map((col, i) => ({ i, col, st: 'park', cell: 0, in: 3, out: 1, k: 0, x: 0, y: 0, a: 0, jump: 0, boost: 0, sp: 1.5 + i * .22, air: null, gap: false }));
  const ctr = i => { const cc = i % C, rr = i / C | 0; return view.wide ? { x: S.x0 + (cc + .5) * S.cs, y: S.y0 + (rr + .5) * S.cs } : { x: S.x0 + (rr + .5) * S.cs, y: S.y0 + (cc + .5) * S.cs }; };
  const vec = s => view.wide ? SIDES[s] : [SIDES[s][1], SIDES[s][0]];   // le même côté, vu à l'écran
  const nb = (i, s) => { const cc = i % C + SIDES[s][0], rr = (i / C | 0) + SIDES[s][1]; return cc < 0 || cc >= C || rr < 0 || rr >= R ? -1 : rr * C + cc; };
  const mask = i => { const m = []; for (let s = 0; s < 4; s++) { const j = nb(i, s); if (j >= 0 && S.on[j]) m.push(s); } return m; };
  const cellAt = (x, y) => { const u = Math.floor((x - S.x0) / S.cs), w = Math.floor((y - S.y0) / S.cs), cc = view.wide ? u : w, rr = view.wide ? w : u; return cc < 0 || cc >= C || rr < 0 || rr >= R ? -1 : rr * C + cc; };
  S.layout = () => {
    const v = view, A = areaRect(), U = v.U, pad = U * .5, gap = U * .8, nc = v.wide ? C : R, nr = v.wide ? R : C;
    S.cs = v.wide ? Math.min((A.w - 2 * pad - gap) / (nc + 1.5), (A.h - 2 * pad) / nr) : Math.min((A.w - 2 * pad) / nc, (A.h - 2 * pad - gap) / (nr + 1.25));
    const cs = S.cs, gw = v.wide ? cs * 1.5 : nc * cs, gh = v.wide ? Math.min(A.h - 2 * pad, cs * 4) : cs * 1.25;
    if (v.wide) { const tot = gw + gap + nc * cs; S.gar = { x: A.x + (A.w - tot) / 2, y: A.y + (A.h - gh) / 2, w: gw, h: gh }; S.x0 = S.gar.x + gw + gap; S.y0 = A.y + (A.h - nr * cs) / 2; }
    else { const tot = nr * cs + gap + gh; S.x0 = A.x + (A.w - nc * cs) / 2; S.y0 = A.y + (A.h - tot) / 2; S.gar = { x: S.x0, y: S.y0 + nr * cs + gap, w: gw, h: gh }; }
    S.bayA = v.wide ? 0 : -PI / 2;
    const slot = i => v.wide ? { x: S.gar.x + gw / 2, y: S.gar.y + gh * (i + .5) / 4 } : { x: S.gar.x + gw * (i + .5) / 4, y: S.gar.y + gh / 2 };   // trois places pour les voitures, une pour la boîte
    S.bays = S.cars.map((car, i) => slot(i)); Object.assign(S.kit, slot(3));
    for (const car of S.cars) if (car.st === 'park') { car.x = S.bays[car.i].x; car.y = S.bays[car.i].y; car.a = S.bayA; }
  };
  /* Où est la voiture dans sa case : entrée par le côté a, sortie par le côté b, k de 0 à 1. */
  function along(i, a, b, k) {
    const p = ctr(i), h = S.cs / 2, va = vec(a), vb = vec(b);
    if (a === b) { const q = Math.abs(1 - 2 * k) * h; return { x: p.x + va[0] * q, y: p.y + va[1] * q }; }          // demi-tour : jusqu'au milieu, et retour
    if ((a + 2) % 4 === b) { const q = (1 - 2 * k) * h; return { x: p.x + va[0] * q, y: p.y + va[1] * q }; }        // tout droit
    const a0 = Math.atan2(-vb[1], -vb[0]); let d = Math.atan2(-va[1], -va[0]) - a0;                                 // virage : un quart de cercle autour du coin de la case
    while (d > PI) d -= TAU; while (d < -PI) d += TAU;
    return { x: p.x + (va[0] + vb[0]) * h + Math.cos(a0 + d * k) * h, y: p.y + (va[1] + vb[1]) * h + Math.sin(a0 + d * k) * h };
  }
  const span = (a, b) => a !== b && (a + 2) % 4 !== b ? PI / 4 : 1;   // longueur du trajet, en cases
  function exitFor(i, a) {
    const m = mask(i), o = m.filter(s => s !== a);
    if (S.on[i] === 2) {   // un tremplin au bord d'un trou : s'il y a de la route en face, on saute par-dessus
      const s = (a + 2) % 4, j = nb(i, s), far = j >= 0 ? nb(j, s) : -1;
      if (j >= 0 && !S.on[j] && far >= 0 && S.on[far] && (!o.length || Math.random() < .7)) return s;
    }
    if (!m.length) return (a + 2) % 4; return o.length ? pick(o) : a;
  }
  /* Au milieu d'un tremplin, la voiture décolle : une case de vol, ou deux s'il faut franchir un trou. */
  function takeOff(car) {
    const s = car.out, j = nb(car.cell, s), far = j >= 0 ? nb(j, s) : -1, hole = (car.in + 2) % 4 === s && j >= 0 && !S.on[j] && far >= 0 && !!S.on[far];
    car.air = { d: 0, len: hole ? 2 : 1 }; S.jumped = true; sfx.boing();
    if (S.cheers++ % 5 === 0) say(pick(['Youpi ! Quel saut !', 'Waouh, elle s\'envole !', 'Hop là !']));
  }
  /* Quand la route change sous ses roues, la voiture repart du milieu de sa case vers une sortie qui existe. */
  function replan() {
    for (const car of S.cars) {
      if (car.st !== 'run' || !S.on[car.cell]) continue;
      const m = mask(car.cell), hasIn = m.indexOf(car.in) >= 0, hasOut = m.indexOf(car.out) >= 0;
      if (!m.length) { if (car.in % 2 === 0 || (car.in + 2) % 4 !== car.out) { car.in = 3; car.out = 1; car.k = .5; } }
      else if (!(hasOut && (hasIn || car.k >= .5))) { car.in = car.out = hasOut ? car.out : hasIn ? car.in : pick(m); car.k = .5; }
    }
  }
  const keep = () => { save.track = []; S.on.forEach((v, i) => { if (v === 1 || v === 2) save.track.push(v === 2 ? 1000 + i : i); }); persist(); };
  function home(car) { car.st = 'back'; car.boost = 0; car.air = null; car.gap = false; sfx.hop(); const b = S.bays[car.i]; fly(car, b.x, b.y, .5, view.U * 3, () => { car.st = 'park'; car.a = S.bayA; car.x = S.bays[car.i].x; car.y = S.bays[car.i].y; }); }
  function launch(car) {
    const cells = []; S.on.forEach((v, i) => { if (v) cells.push(i); });
    if (!cells.length) { sfx.nope(); hopIt(car, 1); say('Pose d\'abord un morceau de route sur le tapis !', true); return; }
    const i = S.last >= 0 && S.on[S.last] ? S.last : pick(cells), m = mask(i), p = ctr(i);
    car.st = 'out'; car.cell = i; car.k = .5; car.air = null; car.gap = false; if (m.length) car.in = car.out = pick(m); else { car.in = 3; car.out = 1; }
    sfx.zoom(); if (!S.cars.some(q => q.st === 'run')) say(pick(['Vroum ! C\'est parti !', 'En route !', 'Attention, ça roule !']));
    fly(car, p.x, p.y, .5, view.U * 3, () => { car.st = 'run'; if (S.on[car.cell] === 2) takeOff(car); });   // posée sur un tremplin : elle saute tout de suite
  }
  function poke(car) {
    S.paint = false;
    if (car.st === 'park') launch(car);
    else if (car.st === 'run') { sfx.honk(car.i); hopIt(car, 1); car.boost = 1.6; }
  }
  function add(i) {
    if (S.on[i]) return;
    S.on[i] = 1; S.last = i; keep(); replan(); sfx.toc(count()); S.pops.push({ i, t: G.t });
    if (S.tok && S.tok.got < Math.min(NEED, count())) gain(S.tok);
    if (!S.told && count() >= NEED && S.cars.every(q => q.st === 'park')) { S.told = true; G.idle = 0; say(ramps() ? TELL2 : TELL3, true); }
  }
  function ramp(i) {
    const p = ctr(i), first = !ramps(); S.on[i] = 2; S.last = i; keep(); sfx.pop(5); S.pops.push({ i, t: G.t }); fx.sparkle(p.x, p.y, 8); G.idle = 0;
    say(first ? 'Un tremplin ! Les voitures vont sauter dessus.' + (S.cars.every(q => q.st === 'park') ? ' Touche une petite voiture pour la faire rouler !' : '') : 'Un tremplin !', true);
  }
  /* La boîte : tous les morceaux y retournent, et l'on peut refaire un circuit tout neuf. */
  function clearAll() {
    hopIt(S.kit, 1); S.paint = false;
    if (!count()) { sfx.nope(); say('Il n\'y a rien à ranger ! Touche le tapis pour poser des morceaux de route.', true); return; }
    for (const car of S.cars) if (car.st === 'run') home(car);
    let n = 0; S.on.forEach((v, i) => { if (!v) return; const k = n++; S.on[i] = 3; after(k * .045, () => { const p = ctr(i); S.on[i] = 0; fx.sparkle(p.x, p.y, 4); sfx.toc(k); }); });
    save.track = []; persist(); S.last = -1; S.told = false; sfx.whoosh(); G.idle = 0;
    say('Hop ! Tous les morceaux retournent dans la boîte. On construit un nouveau circuit ?', true);
  }
  function remove(i) {
    S.on[i] = 0; if (S.last === i) S.last = -1; keep(); replan(); sfx.plop(); const p = ctr(i); fx.sparkle(p.x, p.y, 5);
    for (const car of S.cars) if (car.st === 'run' && car.cell === i) home(car);
  }
  function touch(i) { if (S.on[i] === 3) return; if (S.on[i] === 1) { S.paint = false; ramp(i); } else if (S.on[i]) { S.paint = false; remove(i); } else { S.paint = true; add(i); } }
  S.start = () => say(!count() ? 'La boîte des petites voitures est ouverte ! ' + TELL : ramps() ? 'Voici ton circuit ! Tu peux l\'agrandir, puis toucher une petite voiture pour la faire rouler.' : 'Voici ton circuit ! Touche un morceau de route pour le changer en tremplin, puis touche une petite voiture.');
  S.help = () => say(count() >= NEED ? (ramps() ? TELL2 : TELL3) + ' Pour enlever un tremplin, touche-le encore. Et pour tout recommencer, touche la boîte.' : TELL, true);
  S.press = () => { S.paint = false; };
  S.dragMove = (x, y) => { if (!S.paint) return; const i = cellAt(x, y); if (i >= 0 && !S.on[i]) add(i); };
  S.tapEmpty = (x, y) => { const i = cellAt(x, y); if (i >= 0) touch(i); else { fx.sparkle(x, y, 4); sfx.tap(); } };
  S.update = dt => {
    let running = 0;
    for (const car of S.cars) {
      if (car.st !== 'run') continue;
      if (!S.on[car.cell] && !car.gap) { home(car); continue; }
      running++; car.boost = Math.max(0, car.boost - dt);
      const step = dt * car.sp * (car.boost > 0 ? 1.9 : 1), k0 = car.k;
      car.k += step / span(car.in, car.out);
      if (car.air) { car.air.d += step; if (car.air.d >= car.air.len) { car.air = null; sfx.toc(car.i); fx.sparkle(car.x, car.y, 6); } }
      if (!car.air && !car.gap && S.on[car.cell] === 2 && k0 < .5 && car.k >= .5) takeOff(car);
      while (car.k >= 1 && car.st === 'run') {
        car.k -= 1; const j = nb(car.cell, car.out);
        if (j >= 0 && S.on[j]) { car.cell = j; car.in = (car.out + 2) % 4; car.gap = false; car.out = exitFor(car.cell, car.in); }
        else if (car.air && car.air.len === 2 && !car.gap && j >= 0) { car.cell = j; car.in = (car.out + 2) % 4; car.gap = true; }   // au-dessus du trou, tout droit
        else if (car.gap) home(car);                                                                                               // la route d'en face a disparu pendant le saut
        else { car.in = car.out; car.out = exitFor(car.cell, car.in); }                                                            // au bout de la route : demi-tour
      }
      if (car.st !== 'run') continue;
      const p = along(car.cell, car.in, car.out, car.k), q = along(car.cell, car.in, car.out, Math.min(1, car.k + .04)), f = Math.min(1, dt * 14);
      car.x += (p.x - car.x) * f; car.y += (p.y - car.y) * f;
      if (Math.hypot(q.x - p.x, q.y - p.y) > .01) { let d = Math.atan2(q.y - p.y, q.x - p.x) - car.a; while (d > PI) d -= TAU; while (d < -PI) d += TAU; car.a += d * Math.min(1, dt * 12); }
    }
    if (!S.won && running && count() >= NEED && S.jumped) {
      S.drive += dt;
      if (S.drive > 3) { S.won = true; say('Bravo ! Quel beau circuit ! Les petites voitures l\'adorent !', true); after(1.6, () => win('circuit', true)); }
    }
  };
  S.targets = () => {
    const a = [], cs = S.cs;
    for (const car of S.cars) if (car.st === 'park' || car.st === 'run') a.push({ x: car.x, y: car.y, r: cs * .42, pri: .45, tap: () => poke(car) });
    S.cars.forEach((car, i) => { if (car.st === 'run') a.push({ x: S.bays[i].x, y: S.bays[i].y, r: cs * .5, tap: () => { S.paint = false; home(car); } }); });
    a.push({ x: S.kit.x, y: S.kit.y, r: cs * .5, tap: clearAll });
    for (let i = 0; i < N; i++) { const p = ctr(i); a.push({ x: p.x, y: p.y, r: cs * .5, tap: () => touch(i) }); }
    return a;
  };
  S.hint = () => {
    if (S.cars.some(q => q.st !== 'park')) return null;
    if (count() < NEED) { const i = LOOP.find(j => !S.on[j]); if (i !== undefined) return ctr(i); }
    if (!ramps() && !S.jumped) { let i = [LOOP[1], LOOP[5]].find(j => S.on[j] === 1); if (i === undefined) i = S.on.indexOf(1); if (i >= 0) return ctr(i); }   // un tremplin, d'abord
    return { x: S.cars[0].x, y: S.cars[0].y };
  };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, cs = S.cs, g = S.gar, h = cs / 2;
    const mw = (v.wide ? C : R) * cs, mh = (v.wide ? R : C) * cs, pad = cs * .13;
    woodFloor(c, 0);
    // le tapis de jeu, avec un point là où l'on peut poser un morceau
    box(c, S.x0 - pad, S.y0 - pad + 5, mw + 2 * pad, mh + 2 * pad, cs * .3, INK, 0);
    box(c, S.x0 - pad, S.y0 - pad, mw + 2 * pad, mh + 2 * pad, cs * .3, '#bfe8c9', 3);
    rrPath(c, S.x0 - pad * .2, S.y0 - pad * .2, mw + pad * .4, mh + pad * .4, cs * .22); seam(c, '#fff', 2.2, [8, 9]);
    for (let i = 0; i < N; i++) if (!S.on[i]) { const p = ctr(i); oval(c, p.x, p.y, cs * .055, cs * .055, 'rgba(255,255,255,.8)', 0); }
    // la route en bois : chaque morceau prend la forme que demandent ses voisins
    const trace = i => {
      const p = ctr(i), m = mask(i), E = s => { const d = vec(s); return [p.x + d[0] * h, p.y + d[1] * h]; };
      c.beginPath();
      if (!m.length) { const d = vec(1); c.moveTo(p.x - d[0] * h * .45, p.y - d[1] * h * .45); c.lineTo(p.x + d[0] * h * .45, p.y + d[1] * h * .45); }
      else if (m.length === 1) { const e = E(m[0]), d = vec(m[0]); c.moveTo(e[0], e[1]); c.lineTo(p.x - d[0] * h * .2, p.y - d[1] * h * .2); }
      else if (m.length === 2 && (m[0] + 2) % 4 !== m[1]) { const a = E(m[0]), b = E(m[1]); c.moveTo(a[0], a[1]); c.arcTo(p.x, p.y, b[0], b[1], h); c.lineTo(b[0], b[1]); }
      else for (const s of m) { const e = E(s); c.moveTo(p.x, p.y); c.lineTo(e[0], e[1]); }
    };
    const w = cs * .52; c.lineCap = c.lineJoin = 'round';
    for (const q of [[w + 6, INK], [w, '#d49a63'], [w - cs * .13, '#efc390']]) { c.lineWidth = q[0]; c.strokeStyle = q[1]; for (let i = 0; i < N; i++) if (S.on[i]) { trace(i); c.stroke(); } }
    for (let i = 0; i < N; i++) if (S.on[i]) { trace(i); seam(c, 'rgba(255,255,255,.95)', Math.max(2, cs * .035), [cs * .09, cs * .12]); }
    // les tremplins : une bosse rayée posée sur la route, dans le sens où l'on roule
    for (let i = 0; i < N; i++) if (S.on[i] === 2) {
      const p = ctr(i), m = mask(i), ax = m.length === 1 || (m.length === 2 && (m[0] + 2) % 4 === m[1]) ? vec(m[0]) : m.length ? null : vec(1), u = cs / 100;
      c.save(); c.translate(p.x, p.y);
      if (ax) {
        c.rotate(Math.atan2(ax[1], ax[0])); box(c, -33 * u, -27 * u + 5 * u, 66 * u, 58 * u, 12 * u, 'rgba(90,45,92,.35)', 0); box(c, -33 * u, -29 * u, 66 * u, 58 * u, 12 * u, K.sun, 3);
        c.lineCap = c.lineJoin = 'round'; c.lineWidth = 6 * u; c.strokeStyle = K.berry;
        for (const s of [-1, 1]) for (const x of [9, 21]) { c.beginPath(); c.moveTo(s * (x - 7) * u, -17 * u); c.lineTo(s * x * u, 0); c.lineTo(s * (x - 7) * u, 17 * u); c.stroke(); }
        c.beginPath(); c.moveTo(0, -22 * u); c.lineTo(0, 22 * u); seam(c, '#fff', 2.2 * u + 1, [5 * u, 6 * u]);
      } else { oval(c, 0, 4 * u, 31 * u, 31 * u, 'rgba(90,45,92,.35)', 0); oval(c, 0, 0, 31 * u, 31 * u, K.sun, 3); starPath(c, 17 * u, 8 * u, -PI / 2); c.lineJoin = 'round'; paint(c, K.berry, 2.4); }
      c.restore();
    }
    S.pops = S.pops.filter(q => t - q.t < .4);
    for (const q of S.pops) { const p = ctr(q.i), k = (t - q.t) / .4; c.beginPath(); c.arc(p.x, p.y, cs * (.3 + k * .45), 0, TAU); c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; c.stroke(); }
    // le garage : trois places où les voitures se rechargent, et la boîte où tout se range
    box(c, g.x, g.y + 5, g.w, g.h, U * .9, INK, 0); box(c, g.x, g.y, g.w, g.h, U * .9, '#e7b27c', 3);
    rrPath(c, g.x + 6, g.y + 6, g.w - 12, g.h - 12, U * .6); seam(c, 'rgba(255,255,255,.85)', 2);
    for (const b of S.bays) {
      c.save(); c.translate(b.x, b.y); c.rotate(S.bayA); box(c, -cs * .52, -cs * .35, cs * 1.04, cs * .7, cs * .14, K.cream, 2.4);
      c.rotate(-S.bayA); c.scale(cs / 62, cs / 62); shape(c, BOLT, K.sun, 2.4); c.restore();
    }
    put(c, S.kit.x, S.kit.y + cs * .3 - S.kit.jump * cs * .1, cs / 140, () => drawCarBox(c));
    drawBtn(c, S.kit.x + cs * .3, S.kit.y - cs * .28, cs * .17, '#fff'); c.save(); c.translate(S.kit.x + cs * .3, S.kit.y - cs * .28); drawIcon(c, 'redo', cs * .17); c.restore();
    // les voitures : celles qui roulent, puis celles qui sautent par-dessus
    const one = car => {
      const air = car.st === 'out' || car.st === 'back', k = car.air ? car.air.d / car.air.len : 0, h = car.air ? Math.sin(k * PI) : 0, z = cs / 95 * (air ? 1.2 : 1 + h * .45);   // en l'air : plus grosse, plus haute, et elle tourne sur elle-même
      shadow(c, car.x, car.y + cs * .1, cs * .22 * (1 - h * .3));
      c.save(); c.translate(car.x, car.y - (car.jump * .16 + h * .42) * cs); c.rotate(car.a + (air && !CALM ? Math.sin(t * 20) * .2 : 0) + (car.air && !CALM ? k * TAU : 0)); c.scale(z, z); drawCar(c, car.col); c.restore();
    };
    for (const car of S.cars) if ((car.st === 'park' || car.st === 'run') && !car.air) one(car);
    for (const car of S.cars) if (car.st === 'out' || car.st === 'back' || car.air) one(car);
  };
  return S;
};

/* ---------- la cuisine : un gâteau, du saladier au goûter ----------
   0 : on met les cinq ingrédients dans le saladier ; 1 : on mélange (on touche le saladier, ou on y tourne le doigt) ;
   2 : le moule va au four ; 3 : ça cuit ; 4 : on sort le gâteau ; 5 : on le décore ; 6 : les amis viennent le manger. */
SCENES.cuisine = () => {
  const SAY = [
    'On fait un gâteau ? Touche la farine, l\'œuf, le lait, le beurre et le sucre pour les mettre dans le saladier.',
    'Maintenant, on mélange ! Touche le saladier, plusieurs fois.',
    'La pâte est dans le moule ! Touche le moule pour le mettre au four.',
    'Ça cuit ! Encore un peu de patience.',
    'Ding ! Le gâteau est cuit ! Touche le four pour le sortir.',
    'Mmm, ça sent bon ! Décore ton gâteau : touche les fraises, la crème ou les bougies.',
    'À table, les amis !'];
  const TOP_NAME = { fraise: 'Une fraise !', creme: 'De la crème !', bougie: 'Une bougie !' };
  const ORDER = [2, 0, 4, 1, 3];   // où se posent les décorations, l'une après l'autre
  const S = { step: 0, n: 0, fill: 0, mix: 0, taps: 0, spoon: -.6, hot: 0, inside: '', eaten: 0, nTop: 0, busy: false, stream: 0, cy: 0, px: 0, shelf: null, lx: null, ly: 0, far: 0, flying: [], patience: 5,
    tok: { n: 4, got: 0, kind: 'heart' },
    oven: { x: 0, y: 0, s: 1, jump: 0 }, bowl: { x: 0, y: 0, s: 1, jump: 0, k: 1, rot: 0, dx: 0, dy: 0 }, tin: { x: 0, y: 0, s: 1, k: 0, on: false, p: null }, cake: { x: 0, y: 0, s: 1, k: 1, on: false, p: null } };
  S.tops = TOP_X.map(() => ({ kind: '', on: false }));
  S.ingr = INGR.map(kind => ({ kind, x: 0, y: 0, hx: 0, hy: 0, s: 1, rot: 0, a: 1, used: false, fly: false }));
  S.jars = TOPS.map(kind => ({ kind, x: 0, y: 0, s: 1, jump: 0 }));
  S.pals = [{ kind: 'chaton', side: -1 }, { kind: 'diplo', side: 1, flip: true }].map((p, i) => Object.assign(p, { x: 0, y: 0, s: 1, up: 0, mood: 'happy', jump: 0, ph: i * 2 }));
  S.layout = () => {
    const v = view, A = areaRect(), z = split(A, .3, .27), Wz = z.who, P = z.play, U = v.U, o = S.oven, b = S.bowl;
    if (v.wide) {
      S.cy = A.y + A.h * .72; o.s = Math.min(Wz.w * .86 / 128, A.h * .8 / 132); o.x = Wz.x + Wz.w * .5; o.y = A.y + A.h * .98;
      S.shelf = { x: P.x + P.w * .05, y: A.y + A.h * .02, w: P.w * .9, h: A.h * .33 }; b.s = Math.min(P.w * .3 / 116, A.h * .26 / 62);
    } else {
      S.cy = P.y + P.h * .68; o.s = Math.min(Wz.w * .6 / 128, Wz.h * .94 / 132); o.x = Wz.x + Wz.w * .5; o.y = Wz.y + Wz.h;
      S.shelf = { x: P.x + P.w * .02, y: P.y + P.h * .08, w: P.w * .96, h: P.h * .22 }; b.s = Math.min(P.w * .5 / 116, P.h * .2 / 62);
    }
    S.px = v.wide ? P.x : -40;
    b.x = P.x + P.w * .5; b.y = S.cy + U * .9;
    S.tin.s = b.s * 1.15; S.tin.x = b.x; S.tin.y = b.y - 12 * S.tin.s; S.cake.s = b.s * (v.wide ? 1 : .95); S.cake.x = b.x; S.cake.y = b.y;
    const sh = S.shelf, g1 = grid(INGR.length, sh, 1, INGR.length), g2 = grid(3, sh, 1, 3);
    S.ingr.forEach((it, i) => { it.s = Math.min(g1.cw / 62, sh.h / 64); it.hx = g1.cells[i].x; it.hy = sh.y + sh.h - 25 * it.s; if (!it.fly) { it.x = it.hx; it.y = it.hy; } });
    S.jars.forEach((j, i) => { j.s = Math.min(g2.cw / 72, sh.h / 68); j.x = g2.cells[i].x; j.y = sh.y + sh.h - 20 * j.s; });
    S.pals.forEach(p => { const d = !!DINOS[p.kind]; p.s = b.s * (v.wide ? .86 : .72) * (d ? .8 : 1); p.x = b.x + p.side * Math.min(P.w * (v.wide ? .37 : .39), 150 * b.s) * (d ? 1.1 : 1); p.y = S.cy; });
  };
  const tell = () => say(SAY[S.step], true);
  function next(step) { S.step = step; G.idle = 0; tell(); }
  function addIngr(it) {
    if (S.step !== 0 || it.used || it.fly) return;
    const b = S.bowl; it.fly = true; sfx.hop(); say(INGR_NAME[it.kind], true);
    fly(it, b.x + 30 * b.s, b.y - 100 * b.s, .42, view.U * 2.5, () => tw(it, { rot: -2 }, .22, easeOut, () => {
      sfx.pour(); S.n++; fx.snow(b.x, b.y - 52 * b.s, 9); hopIt(b, .4);
      tw(it, { a: 0 }, .35, lin, () => { it.used = true; it.fly = false; if (S.ingr.every(q => q.used)) { gain(S.tok); sfx.pop(2); next(1); } });
    }));
  }
  function stir(d) {
    if (S.step !== 1 || S.busy) return;
    S.mix = Math.min(1, S.mix + d); if (S.mix >= 1) pourOut();
  }
  function tapBowl() {
    const b = S.bowl;
    if (S.step === 0) { hopIt(b, .5); sfx.tap(); tell(); return; }
    if (S.step !== 1 || S.busy) return;
    sfx.stir(S.taps++); hopIt(b, .35); tw(S, { spoon: S.spoon + TAU }, .45, easeIO); stir(.2);
  }
  /* Bien mélangé : le saladier se penche, la pâte coule dans le moule. */
  function pourOut() {
    const b = S.bowl, tn = S.tin; S.busy = true; gain(S.tok); sfx.pop(4); say('Bravo, c\'est bien mélangé !', true);
    after(.8, () => {
      tn.on = true; tw(tn, { k: 1 }, .35, back);
      tw(b, { dx: -66, dy: -58, rot: .95 }, .45, easeIO, () => {
        sfx.pour(); tw(S, { stream: 1 }, .15, lin);
        after(.7, () => { tw(S, { stream: 0 }, .15, lin); tw(b, { k: 0 }, .3, lin, () => { S.busy = false; next(2); }); });
      });
    });
  }
  function toOven() {
    if (S.step !== 2 || S.busy) return;
    const o = S.oven, tn = S.tin; S.busy = true; sfx.hop(); tn.p = { x: tn.x, y: tn.y };
    tw(tn, { k: .55 }, .5, lin);
    fly(tn.p, o.x, o.y - 50 * o.s, .5, view.U * 3, () => {
      tn.on = false; tn.p = null; S.inside = 'moule'; sfx.door(); hopIt(o, .5); S.busy = false; next(3);
      for (let i = 1; i < 9; i++) after(i * .5, sfx.tick);
      after(2.4, () => { S.inside = 'gateau'; hopIt(o, .3); });   // à mi-cuisson, le gâteau a gonflé
      tw(S, { hot: 1 }, 4.6, lin, () => { sfx.ding(); gain(S.tok); next(4); });
    });
  }
  function takeOut() {
    const o = S.oven, ck = S.cake; S.busy = true; S.inside = ''; tw(S, { hot: 0 }, .8, lin); sfx.hop(); hopIt(o, .5);
    ck.on = true; ck.k = .5; ck.p = { x: o.x, y: o.y - 30 * o.s }; tw(ck, { k: 1 }, .55, lin);
    fly(ck.p, ck.x, ck.y, .55, view.U * 3, () => { ck.p = null; S.busy = false; sfx.plop(); next(5); });
  }
  function tapOven() {
    const o = S.oven;
    if (S.step === 2) toOven();
    else if (S.step === 4) { if (!S.busy) takeOut(); }
    else { hopIt(o, .4); sfx.tick(); say(S.step === 3 ? SAY[3] : 'C\'est le four ! Il fera cuire le gâteau.', true); }
  }
  function addTop(j) {
    const n = S.nTop, ck = S.cake; if (S.step !== 5 || n >= 5) return;
    S.nTop++; hopIt(j, .6); sfx.hop(); say(TOP_NAME[j.kind], true);
    const i = ORDER[n], e = S.tops[i], o = { x: j.x, y: j.y, kind: j.kind }; e.kind = j.kind; S.flying.push(o);
    fly(o, ck.x + TOP_X[i] * ck.s, ck.y - 61 * ck.s, .4, view.U * 2.5, () => {
      S.flying.splice(S.flying.indexOf(o), 1); e.on = true; sfx.pop(n + 2); fx.sparkle(o.x, o.y, 6);
      if (n === 4) feast();
    });
  }
  function feast() {
    const ck = S.cake; S.step = 6; G.idle = 0; gain(S.tok); sfx.fanfare(); say('Bravo ! Quel beau gâteau ! À table, les amis !', true);
    S.pals.forEach((p, i) => after(.5 + i * .3, () => { tw(p, { up: 1 }, .4, back); sfx.coucou(); }));
    after(3, () => {
      S.pals.forEach(p => { p.mood = 'eat'; }); for (let i = 0; i < 4; i++) after(i * .62, sfx.munch);
      tw(S, { eaten: 1 }, 2.6, lin, () => {
        S.pals.forEach(p => { p.mood = 'happy'; hopIt(p, 1); }); fx.hearts(ck.x, ck.y - 60 * ck.s, 8); say('Miam ! Merci, c\'était délicieux !', true);
        after(2, () => win('gateau'));
      });
    });
  }
  S.start = () => say(SAY[0]);
  S.help = tell;
  // on peut aussi mélanger en tournant le doigt dans le saladier
  S.press = () => { S.lx = null; };
  S.dragMove = (x, y) => {
    const b = S.bowl, cx = b.x, cy = b.y - 44 * b.s;
    if (S.step !== 1 || S.busy || Math.hypot(x - cx, y - cy) > 120 * b.s) { S.lx = null; return; }
    if (S.lx !== null) { const d = Math.hypot(x - S.lx, y - S.ly); stir(d / (view.U * 42)); S.spoon = Math.atan2((y - cy) * 3, x - cx); S.far += d; if (S.far > view.U * 5) { S.far = 0; sfx.stir(S.taps++); } }
    S.lx = x; S.ly = y;
  };
  S.update = dt => { S.fill += (S.n / INGR.length - S.fill) * Math.min(1, dt * 6); };
  S.targets = () => {
    const a = [], b = S.bowl, o = S.oven, tn = S.tin, ck = S.cake;
    if (S.step === 0) for (const it of S.ingr) if (!it.used && !it.fly) a.push({ x: it.x, y: it.y, r: 34 * it.s, tap: () => addIngr(it) });
    if (S.step <= 1) a.push({ x: b.x, y: b.y - 40 * b.s, r: 60 * b.s, rx: 66 * b.s, ry: 54 * b.s, tap: tapBowl });
    if (S.step === 2 && tn.on && !tn.p) a.push({ x: tn.x, y: tn.y, r: 46 * tn.s, tap: toOven });
    a.push({ x: o.x, y: o.y - 64 * o.s, r: 66 * o.s, tap: tapOven });
    if (S.step === 5) for (const j of S.jars) a.push({ x: j.x, y: j.y - 10 * j.s, r: 36 * j.s, tap: () => addTop(j) });
    if (ck.on && !ck.p) a.push({ x: ck.x, y: ck.y - 40 * ck.s, r: 58 * ck.s, tap: () => { sfx.tap(); fx.sparkle(ck.x, ck.y - 70 * ck.s, 5); if (S.step === 5) tell(); } });
    for (const p of S.pals) if (p.up > .5) a.push({ x: p.x, y: p.y - 60 * p.s, r: 34 * p.s, tap: () => { hopIt(p, 1); sfx.giggle(); } });
    return a;
  };
  S.hint = () => {
    const b = S.bowl, o = S.oven;
    if (S.busy) return null;
    if (S.step === 0) { const it = S.ingr.find(q => !q.used && !q.fly); return it ? { x: it.x, y: it.y + 6 * it.s } : null; }
    if (S.step === 1) return { x: b.x, y: b.y - 30 * b.s };
    if (S.step === 2) return { x: S.tin.x, y: S.tin.y };
    if (S.step === 4) return { x: o.x, y: o.y - 50 * o.s };
    if (S.step === 5) { const j = S.jars[S.nTop % 3]; return { x: j.x, y: j.y - 6 * j.s }; }
    return null;
  };
  S.draw = c => {
    const v = view, W = v.W, H = v.H, U = v.U, t = G.t, o = S.oven, b = S.bowl, tn = S.tin, ck = S.cake, sh = S.shelf, q = U * 2.3;
    // le mur carrelé et le sol
    c.fillStyle = '#fff3e2'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,208,224,.5)';
    for (let j = 0; j * q < H; j++) for (let i = j % 2; i * q < W; i += 2) c.fillRect(i * q, j * q, q, q);
    woodFloor(c, H - U * 1.1);
    // l'étagère et ce qu'il y a dessus : les ingrédients, puis de quoi décorer
    box(c, sh.x - U * .5, sh.y + sh.h, sh.w + U, U * .6, U * .2, '#e7b27c', 3);
    if (S.step === 5) for (const j of S.jars) {
      c.save(); c.translate(j.x, j.y - j.jump * 8 * j.s); c.scale(j.s, j.s); oval(c, 0, 10, 30, 9, '#fff', 3); seamOval(c, 0, 10, 23, 5, 'rgba(90,45,92,.25)', 1.5);
      c.translate(0, 10); c.scale(1.6, 1.6); drawTop(c, j.kind, t); c.restore();
    }
    // les amis attendent derrière le plan de travail
    for (const p of S.pals) if (p.up > 0) put(c, p.x, p.y + ((DINOS[p.kind] ? 126 : 118) - p.up * 98 - p.jump * 10) * p.s, p.s, () => drawPal(c, p.kind, t, p));
    // le plan de travail
    box(c, S.px, S.cy + U * .5, W - S.px + 40, H - S.cy + 40, U * .6, '#ffc9d9', 3);
    for (let x = S.px + U * 4.5; x < W; x += U * 9) { c.beginPath(); c.moveTo(x, S.cy + U * 2); c.lineTo(x, H); c.lineWidth = 2.4; c.strokeStyle = 'rgba(90,45,92,.3)'; c.stroke(); }
    box(c, S.px - U * .4, S.cy - U * .1, W - S.px + 40, U * 1.5, U * .5, K.cream, 3);
    c.beginPath(); c.moveTo(S.px + U * .6, S.cy + U * .95); c.lineTo(W, S.cy + U * .95); seam(c, 'rgba(90,45,92,.25)', 1.8);
    // le four, avec sa minuterie pendant la cuisson
    if (!v.wide) box(c, o.x - 76 * o.s, o.y - 2, 152 * o.s, U * .55, U * .2, '#e7b27c', 3);
    put(c, o.x, o.y - o.jump * 6 * o.s, o.s, () => drawOven(c, t, S.hot, S.inside));
    if (S.step === 3) { const r = 11 * o.s, x = o.x, y = o.y - 113 * o.s; oval(c, x, y, r, r, '#fff', 2.4); c.beginPath(); c.moveTo(x, y); c.arc(x, y, r - 2, -PI / 2, -PI / 2 + TAU * S.hot); c.closePath(); c.fillStyle = K.berry; c.fill(); }
    // sur le plan de travail : le moule, le saladier, puis le gâteau
    if (tn.on) { const p = tn.p || tn; put(c, p.x, p.y, tn.s * tn.k, () => drawTin(c)); }
    if (S.stream > 0) { c.save(); c.globalAlpha = S.stream; c.beginPath(); c.moveTo(b.x - 22 * b.s, b.y - 74 * b.s); c.quadraticCurveTo(b.x - 4 * b.s, b.y - 60 * b.s, tn.x, tn.y - 6 * tn.s); rope(c, '#ffe08a', 7 * b.s); c.restore(); }
    if (b.k > 0) {
      c.save(); c.translate(b.x + b.dx * b.s, b.y + (b.dy - b.jump * 6) * b.s); c.translate(0, -23 * b.s); c.rotate(b.rot); c.translate(0, 23 * b.s); c.scale(b.s * b.k, b.s * b.k);
      drawBowl(c, S.fill, S.mix, S.step === 1 && b.rot === 0 ? S.spoon : null); c.restore();
    }
    if (ck.on) { const p = ck.p || ck; put(c, p.x, p.y, ck.s * ck.k, () => drawCake(c, t, S.tops, S.eaten)); }
    // ce qui vole : un ingrédient vers le saladier, une décoration vers le gâteau
    for (const it of S.ingr) if (!it.used && S.step === 0) { c.save(); c.globalAlpha = it.a; c.translate(it.x, it.y); c.rotate(it.rot); c.scale(it.s, it.s); drawIngredient(c, it.kind); c.restore(); }
    for (const f of S.flying) put(c, f.x, f.y, ck.s * 1.2, () => drawTop(c, f.kind, t));
  };
  return S;
};

/* ---------- le cabinet du vétérinaire ----------
   Une pièce de la cabane où attendent les amis dinosaures. Deux jeux s'y ouvrent : la table du repas (à chacun son assiette :
   de la viande, ou des plantes ?) et le coin des dents (dentifrice, brossage, rinçage). */
function bgVet(c, hy) {
  const v = view, U = v.U;
  c.fillStyle = '#e2f6ec'; c.fillRect(0, 0, v.W, hy);
  for (let j = 0; j * U * 3 < hy; j++) for (let i = 0; i * U * 3.4 < v.W + U * 3; i++) { c.save(); c.translate(i * U * 3.4 + (j % 2) * U * 1.7, j * U * 3 + U * 1.2); c.rotate((i + j) % 2 ? .3 : -.3); drawPaw(c, U * .5, 'rgba(255,255,255,.75)'); c.restore(); }
  woodFloor(c, hy); box(c, -10, hy - U * .3, v.W + 20, U * .6, 0, K.cream, 3);
}
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
SCENES.veto = data => {
  const TELL = 'Voici le cabinet du vétérinaire, avec tes amis les dinosaures ! Touche les assiettes pour leur donner à manger, ou la brosse à dents pour leur laver les dents.';
  const S = { garland: true, patience: 7, hy: 0, meal: { x: 0, y: 0, s: 1, jump: 0 }, sink: { x: 0, y: 0, s: 1, jump: 0 } };
  S.pals = [{ kind: 'trex' }, { kind: 'diplo' }, { kind: 'tricera', flip: true }].map((p, i) => Object.assign(p, { x: 0, y: 0, s: 1, mood: '', jump: 0, ph: i * 2 + 1 }));
  S.layout = () => {
    const v = view, A = areaRect(), m = S.meal, k = S.sink;
    if (v.wide) {
      S.hy = A.y + A.h * .5; const fh = A.y + A.h - S.hy, ps = Math.min(A.w * .12 / 120, A.h * .5 / 130);
      [[.34, .62], [.51, .3], [.68, .62]].forEach((q, i) => { const p = S.pals[i]; p.s = ps * (i === 1 ? 1.15 : 1); p.x = A.x + A.w * q[0]; p.y = S.hy + fh * q[1]; });
      m.s = Math.min(A.w * .25 / 150, A.h * .5 / 100); m.x = A.x + A.w * .135; m.y = A.y + A.h * .96;
      k.s = Math.min(A.w * .2 / 124, A.h * .56 / 130); k.x = A.x + A.w * .88; k.y = A.y + A.h * .96;
    } else {
      S.hy = A.y + A.h * .34; const fh = A.y + A.h - S.hy, ps = Math.min(A.w * .26 / 120, A.h * .19 / 130);
      [[.17, .3], [.56, .1], [.8, .36]].forEach((q, i) => { const p = S.pals[i]; p.s = ps * (i === 1 ? 1.1 : 1); p.x = A.x + A.w * q[0]; p.y = S.hy + fh * q[1]; });
      m.s = Math.min(A.w * .46 / 150, A.h * .2 / 100); m.x = A.x + A.w * .26; m.y = A.y + A.h * .95;
      k.s = Math.min(A.w * .4 / 124, A.h * .22 / 130); k.x = A.x + A.w * .75; k.y = A.y + A.h * .95;
    }
  };
  const mAt = () => ({ x: S.meal.x, y: S.meal.y - 52 * S.meal.s }), kAt = () => ({ x: S.sink.x, y: S.sink.y - 60 * S.sink.s });
  S.start = () => { if (data.from === 'cabane' || !data.from) say(TELL); };
  S.help = () => say(TELL, true);
  S.entry = () => data.from === 'repas' ? mAt() : data.from === 'dents' ? kAt() : null;
  S.targets = () => {
    const m = S.meal, k = S.sink;
    const a = [{ x: m.x, y: m.y - 46 * m.s, r: 70 * m.s, rx: 80 * m.s, ry: 56 * m.s, tap: () => { hopIt(m, 1); sfx.pop(1); go('repas', mAt()); } },
      { x: k.x, y: k.y - 62 * k.s, r: 70 * k.s, rx: 66 * k.s, ry: 72 * k.s, tap: () => { hopIt(k, 1); sfx.pop(3); go('dents', kAt()); } }];
    for (const p of S.pals) a.push({ x: p.x, y: p.y - 46 * p.s, r: 52 * p.s, tap: () => { hopIt(p, 1); sfx.giggle(); p.mood = 'happy'; after(1.4, () => { p.mood = ''; }); say('Coucou ! C\'est ' + PAL_NAME[p.kind] + ' !', true); } });
    return a;
  };
  S.hint = () => !save.stars.repas ? { x: S.meal.x, y: S.meal.y - 40 * S.meal.s } : !save.stars.dents ? { x: S.sink.x, y: S.sink.y - 50 * S.sink.s } : null;
  S.draw = c => {
    const t = G.t, m = S.meal, k = S.sink;
    bgVet(c, S.hy);
    for (const p of S.pals.slice().sort((a, b) => a.y - b.y)) { shadow(c, p.x, p.y, 46 * p.s); put(c, p.x, p.y - p.jump * 12 * p.s, p.s, () => drawPal(c, p.kind, t, p)); }
    // la table du repas : deux assiettes, la viande et les plantes
    oval(c, m.x, m.y - 6 * m.s, 86 * m.s, 20 * m.s, K.rose, 3); seamOval(c, m.x, m.y - 6 * m.s, 74 * m.s, 13 * m.s, '#fff', 2);
    put(c, m.x, m.y - m.jump * 8 * m.s, m.s, () => {
      for (const x of [-52, 44]) box(c, x, -40, 9, 36, 4, '#c9925e', 3);
      box(c, -68, -50, 136, 13, 6, '#e7b27c', 3); c.beginPath(); c.moveTo(-56, -43.5); c.lineTo(56, -43.5); seam(c, 'rgba(255,255,255,.7)', 1.6);
      c.save(); c.translate(-33, -62); c.scale(.5, .5); drawMeal(c, 'viande'); c.restore(); c.save(); c.translate(33, -62); c.scale(.5, .5); drawMeal(c, 'plantes'); c.restore();
    });
    // le coin des dents : un petit meuble, le verre, la brosse et le dentifrice
    oval(c, k.x, k.y - 6 * k.s, 72 * k.s, 18 * k.s, K.sky, 3); seamOval(c, k.x, k.y - 6 * k.s, 60 * k.s, 11 * k.s, '#fff', 2);
    put(c, k.x, k.y - k.jump * 8 * k.s, k.s, () => {
      box(c, -48, -66, 96, 62, 9, '#fff', 3); rrPath(c, -41, -59, 82, 48, 6); seam(c, 'rgba(90,45,92,.25)', 1.6);
      c.save(); c.translate(0, -34); c.scale(1.7, 1.7); drawToken(c, 'tooth', 0); c.restore();
      c.save(); c.translate(-24, -112); c.rotate(PI / 2 - .12); c.scale(.42, .42); drawBrush(c, false); c.restore();
      c.save(); c.translate(-22, -74); c.scale(.62, .62); drawGlass(c); c.restore();
      c.save(); c.translate(24, -74); c.scale(.62, .62); drawTube(c); c.restore();
      box(c, -54, -76, 108, 12, 6, K.mint, 3);
    });
  };
  return S;
};

/* ---------- le repas des amis : de la viande, ou des plantes ? ----------
   Les amis viennent l'un après l'autre. On touche la bonne assiette : elle s'envole jusqu'à sa bouche. Si ce n'est pas
   la bonne, l'ami fait non de la tête et la main montre l'autre. */
SCENES.repas = () => {
  const N = 6, list = shuffle(Object.keys(DIET)).slice(0, N);
  const S = { i: 0, busy: true, patience: 6, hy: 0, tok: { n: N, got: 0, kind: 'heart' }, food: null, table: null,
    pal: { kind: list[0], x: 0, y: 0, hx: 0, s: 1, k: 0, mood: '', jump: 0, ph: 1 } };
  S.plates = ['viande', 'plantes'].map(kind => ({ kind, x: 0, y: 0, s: 1, jump: 0 }));
  const size = () => DINOS[S.pal.kind] ? 1 : 1.08;   // les animaux de la forêt sont plus petits que les dinosaures
  S.layout = () => {
    const v = view, A = areaRect(), p = S.pal, U = v.U;
    if (v.wide) {
      S.hy = A.y + A.h * .56; p.s = Math.min(A.w * .36 / 165, A.h * .82 / 140); p.hx = A.x + A.w * .27; p.y = A.y + A.h * .96;
      S.plates.forEach((q, i) => { q.s = Math.min(A.w * .21 / 124, A.h * .4 / 80); q.x = A.x + A.w * (.63 + i * .25); q.y = A.y + A.h * .56; });
    } else {
      S.hy = A.y + A.h * .4; p.s = Math.min(A.w * .92 / 165, A.h * .36 / 140); p.hx = A.x + A.w * .5; p.y = A.y + A.h * .6;
      S.plates.forEach((q, i) => { q.s = Math.min(A.w * .44 / 124, A.h * .17 / 80); q.x = A.x + A.w * (.26 + i * .48); q.y = A.y + A.h * .8; });
    }
    const a = S.plates[0], b = S.plates[1];
    S.table = { x: a.x - 74 * a.s, y: a.y + 26 * a.s, w: b.x - a.x + 148 * a.s, h: U * .9 };
    p.x = p.hx - (1 - p.k) * v.W * .7;
  };
  const who = () => capital(PAL_NAME[S.pal.kind]);
  function arrive() {
    const p = S.pal; p.kind = list[S.i]; p.mood = ''; p.k = 0; S.busy = true; S.layout(); sfx.hop();
    tw(p, { k: 1 }, .7, easeOut, () => { S.busy = false; G.idle = 0; hopIt(p, .6); });
    say('Voici ' + PAL_NAME[p.kind] + '. Il a faim ! Qu\'est-ce qu\'il mange : de la viande, ou des plantes ?', true);
  }
  function choose(q) {
    const p = S.pal; if (S.busy) return;
    hopIt(q, .6);
    if (DIET[p.kind] !== q.kind) {   // ce n'est pas ce qu'il mange
      sfx.nope(); p.mood = 'no'; G.idle = S.patience - 1.2; after(1.5, () => { if (p.mood === 'no') p.mood = ''; });
      say(q.kind === 'viande' ? 'Beurk ! ' + who() + ' ne mange pas de viande. Il mange des plantes !' : 'Non merci ! ' + who() + ' ne mange pas de plantes. Il mange de la viande !', true);
      return;
    }
    S.busy = true; sfx.hop(); const m = palMouth(p.kind), z = p.s * size();
    S.food = { x: q.x, y: q.y - 10 * q.s, kind: q.kind, s: q.s, k: 1 };
    tw(S.food, { k: .45 }, .5, lin);
    fly(S.food, p.x + m[0] * z, p.y + m[1] * z, .5, view.U * 3, () => {
      S.food = null; p.mood = 'eat'; sfx.munch(); gain(S.tok); fx.hearts(p.x, p.y - palTop(p.kind) * z, 5);
      say('Miam ! ' + who() + ' mange ' + DIET_NAME[q.kind] + (q.kind === 'viande' ? '. C\'est un carnivore.' : '. C\'est un herbivore.'), true);
      after(1.5, () => { p.mood = 'happy'; hopIt(p, 1); sfx.giggle(); });
      after(3.3, () => {
        if (++S.i < N) { sfx.whoosh(); tw(p, { k: 0 }, .5, easeIO, arrive); return; }
        sfx.fanfare(); say('Bravo ! Tous les amis ont bien mangé !', true); after(1.8, () => win('repas'));
      });
    });
  }
  S.start = () => arrive();
  S.help = () => say('Touche l\'assiette de ce que mange ' + PAL_NAME[S.pal.kind] + ' : la viande, ou les plantes.', true);
  S.update = () => { S.pal.x = S.pal.hx - (1 - S.pal.k) * view.W * .7; };
  S.targets = () => {
    const p = S.pal, z = p.s * size();
    const a = S.plates.map(q => ({ x: q.x, y: q.y - 6 * q.s, r: 62 * q.s, rx: 66 * q.s, ry: 46 * q.s, tap: () => choose(q) }));
    if (!S.busy) a.push({ x: p.x, y: p.y - palTop(p.kind) * z * .5, r: 60 * z, tap: () => { hopIt(p, 1); sfx.giggle(); S.help(); } });
    return a;
  };
  S.hint = () => { if (S.busy) return null; const q = S.plates.find(e => e.kind === DIET[S.pal.kind]); return { x: q.x, y: q.y + 4 * q.s }; };
  S.draw = c => {
    const t = G.t, p = S.pal, T = S.table, z = p.s * size();
    bgVet(c, S.hy);
    shadow(c, p.x, p.y, (DINOS[p.kind] ? 50 : 30) * z); put(c, p.x, p.y - p.jump * 12 * z, z, () => drawPal(c, p.kind, t, p));
    // la table et les deux assiettes
    for (const x of [T.x + T.w * .12, T.x + T.w * .88]) box(c, x - T.h * .3, T.y + T.h * .5, T.h * .6, view.H, 0, '#c9925e', 3);
    box(c, T.x, T.y, T.w, T.h, T.h * .45, '#e7b27c', 3); c.beginPath(); c.moveTo(T.x + T.h, T.y + T.h * .5); c.lineTo(T.x + T.w - T.h, T.y + T.h * .5); seam(c, 'rgba(255,255,255,.7)', 1.8);
    for (const q of S.plates) put(c, q.x, q.y - q.jump * 8 * q.s, q.s, () => drawMeal(c, q.kind));
    if (S.food) put(c, S.food.x, S.food.y, S.food.s * S.food.k, () => drawMeal(c, S.food.kind));
  };
  return S;
};

/* ---------- le brossage des dents ----------
   0 : on met du dentifrice sur la brosse ; 1 : on frotte les huit dents (on les touche, ou on glisse le doigt dessus) ;
   2 : on rince avec le verre d'eau ; 3 : les dents brillent. Le dinosaure change à chaque fois. */
SCENES.dents = () => {
  const ORDER = ['trex', 'tricera', 'raptor', 'stego', 'diplo'], kind = ORDER[(WORLD.dent = (WORLD.dent || 0) + 1) % ORDER.length];
  const SAY = ['Oh, les dents toutes sales ! Touche le tube pour mettre du dentifrice sur la brosse.',
    'Maintenant, frotte les dents ! Touche chaque dent, ou glisse ton doigt dessus.',
    'Bravo, tout est bien frotté ! Touche le verre d\'eau pour rincer.', ''];
  const S = { step: 0, mood: '', patience: 6, tok: { n: 8, got: 0, kind: 'tooth' }, teeth: [], foam: [], clean: [], rub: [], lx: null, ly: 0, far: 0, scrub: -9,
    jaw: { x: 0, y: 0, s: 1 }, tube: { x: 0, y: 0, s: 1, jump: 0 }, glass: { x: 0, y: 0, s: 1, jump: 0 }, brush: { x: 0, y: 0, hx: 0, hy: 0, s: 1, paste: false, held: false }, tray: null };
  for (let i = 0; i < 8; i++) { S.teeth.push(1); S.foam.push(0); S.clean.push(false); S.rub.push(false); }
  S.layout = () => {
    const v = view, A = areaRect(), j = S.jaw, U = v.U, b = S.brush;
    if (v.wide) {
      j.s = Math.min(A.w * .5 / 290, A.h * .9 / 250); j.x = A.x + A.w * .37; j.y = A.y + A.h * .56;
      const ts = Math.min(A.w * .1 / 44, A.h * .3 / 70);
      S.tube.s = S.glass.s = ts; S.tube.x = A.x + A.w * .76; S.glass.x = A.x + A.w * .91; S.tube.y = S.glass.y = A.y + A.h * .5;
      S.tray = { x: A.x + A.w * .67, y: S.tube.y, w: A.w * .32, h: U * .8 }; b.hx = A.x + A.w * .76; b.hy = A.y + A.h * .8;
    } else {
      j.s = Math.min(A.w * .9 / 290, A.h * .5 / 250); j.x = A.x + A.w * .5; j.y = A.y + A.h * .36;
      const ts = Math.min(A.w * .2 / 44, A.h * .13 / 70);
      S.tube.s = S.glass.s = ts; S.tube.x = A.x + A.w * .2; S.glass.x = A.x + A.w * .82; S.tube.y = S.glass.y = A.y + A.h * .86;
      S.tray = { x: A.x + A.w * .04, y: S.tube.y, w: A.w * .92, h: U * .8 }; b.hx = A.x + A.w * .42; b.hy = A.y + A.h * .8;
    }
    b.s = j.s * .95; if (!b.held) { b.x = b.hx; b.y = b.hy; }
  };
  const at = i => { const q = jawTooth(i), j = S.jaw; return { x: j.x + q.x * j.s, y: j.y + q.y * j.s }; };
  const tell = () => say(SAY[S.step], true);
  function next(step) { S.step = step; G.idle = 0; tell(); }
  function paste() {
    const tb = S.tube, b = S.brush; hopIt(tb, 1);
    if (S.step !== 0) { sfx.tap(); return; }
    sfx.plop(); b.paste = true; fx.sparkle(b.x - 4 * b.s, b.y - 14 * b.s, 8); next(1);
  }
  function cleaned(i) {
    if (S.clean[i]) return; S.clean[i] = true; S.teeth[i] = 0; S.foam[i] = 1; const p = at(i);
    gain(S.tok); sfx.pop(i); fx.sparkle(p.x, p.y, 8);
    if (S.clean.every(Boolean)) after(.6, () => { S.brush.held = false; tw(S.brush, { x: S.brush.hx, y: S.brush.hy }, .3, easeIO); next(2); });
  }
  function tapTooth(i) {
    const b = S.brush, p = at(i);
    if (S.step === 0) { sfx.nope(); G.idle = 99; say('Il faut d\'abord du dentifrice ! Touche le tube.', true); return; }
    if (S.step !== 1 || S.clean[i] || S.rub[i]) return;
    S.rub[i] = true; b.held = true; S.scrub = G.t; tw(b, { x: p.x + 14 * b.s, y: p.y + 10 * b.s }, .16, easeOut);
    for (let k = 0; k < 3; k++) after(k * .14, sfx.brush);
    const d0 = S.teeth[i]; anim(.5, e => { S.teeth[i] = d0 * (1 - e); S.foam[i] = Math.max(S.foam[i], e); }, () => cleaned(i), lin);
  }
  function rinse() {
    const g = S.glass, j = S.jaw; hopIt(g, 1);
    if (S.step !== 2) { sfx.tap(); if (S.step < 2) tell(); return; }
    S.step = 3; G.idle = 0; sfx.splash(); for (let i = 0; i < 3; i++) after(i * .12, () => fx.snow(j.x + (i - 1) * 40 * j.s, j.y + 30 * j.s, 10));
    anim(.7, e => { for (let i = 0; i < 8; i++) S.foam[i] = 1 - e; }, () => {
      S.mood = 'happy'; sfx.fanfare(); for (let i = 0; i < 8; i++) after(i * .09, () => { const p = at(i); fx.sparkle(p.x, p.y, 7); });
      say('Oh, comme ses dents brillent ! ' + capital(DINO_NAME[kind]) + ' te dit merci !', true); after(3, () => win('dents'));
    }, lin);
  }
  S.start = () => say('Voici ' + DINO_NAME[kind] + '. ' + SAY[0]);
  S.help = tell;
  // on peut aussi frotter en glissant le doigt sur les dents
  S.press = () => { S.lx = null; };
  S.dragMove = (x, y) => {
    const b = S.brush, j = S.jaw; if (S.step !== 1) return;
    b.held = true; b.x = x + 14 * b.s; b.y = y + 10 * b.s;
    if (S.lx !== null) {
      const d = Math.hypot(x - S.lx, y - S.ly); S.far += d; if (S.far > view.U * 2.5) { S.far = 0; sfx.brush(); S.scrub = G.t; }
      for (let i = 0; i < 8; i++) {
        const p = at(i); if (S.clean[i] || S.rub[i] || Math.hypot(x - p.x, y - p.y) > 24 * j.s) continue;
        S.teeth[i] = Math.max(0, S.teeth[i] - d / (view.U * 4.5)); S.foam[i] = Math.max(S.foam[i], 1 - S.teeth[i]); if (S.teeth[i] <= 0) cleaned(i);
      }
    }
    S.lx = x; S.ly = y;
  };
  S.dragEnd = () => { S.lx = null; };
  S.targets = () => {
    const a = [], j = S.jaw, tb = S.tube, g = S.glass;
    a.push({ x: tb.x, y: tb.y - 34 * tb.s, r: 40 * tb.s, pri: .2, tap: paste }, { x: g.x, y: g.y - 28 * g.s, r: 38 * g.s, pri: .2, tap: rinse });
    if (S.step <= 1) for (let i = 0; i < 8; i++) { const p = at(i); a.push({ x: p.x, y: p.y, r: 21 * j.s, tap: () => tapTooth(i) }); }
    a.push({ x: j.x, y: j.y - 62 * j.s, r: 60 * j.s, rx: 100 * j.s, ry: 40 * j.s, tap: () => { sfx.giggle(); if (S.step < 3) tell(); } });
    return a;
  };
  S.hint = () => {
    if (S.step === 0) return { x: S.tube.x, y: S.tube.y - 26 * S.tube.s };
    if (S.step === 1) { const i = S.clean.findIndex((v, k) => !v && !S.rub[k]); return i < 0 ? null : at(i); }
    if (S.step === 2) return { x: S.glass.x, y: S.glass.y - 22 * S.glass.s };
    return null;
  };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, j = S.jaw, tb = S.tube, g = S.glass, b = S.brush, T = S.tray;
    c.fillStyle = '#e2f6ec'; c.fillRect(0, 0, v.W, v.H);
    for (let r = 0; r * U * 3 < v.H; r++) for (let i = 0; i * U * 3.4 < v.W + U * 3; i++) { c.save(); c.translate(i * U * 3.4 + (r % 2) * U * 1.7, r * U * 3 + U * 1.2); c.rotate((i + r) % 2 ? .3 : -.3); drawPaw(c, U * .5, 'rgba(255,255,255,.75)'); c.restore(); }
    put(c, j.x, j.y, j.s, () => drawJaw(c, kind, t, { teeth: S.teeth, foam: S.foam, mood: S.mood }));
    // la tablette : le dentifrice et le verre d'eau
    box(c, T.x, T.y, T.w, T.h, T.h * .45, K.mint, 3); c.beginPath(); c.moveTo(T.x + T.h, T.y + T.h * .5); c.lineTo(T.x + T.w - T.h, T.y + T.h * .5); seam(c, 'rgba(255,255,255,.8)', 1.8);
    put(c, tb.x, tb.y - tb.jump * 8 * tb.s, tb.s, () => drawTube(c)); put(c, g.x, g.y - g.jump * 8 * g.s, g.s, () => drawGlass(c));
    // la brosse : elle frotte en tremblant
    const w = t - S.scrub < .5 && !CALM ? Math.sin(t * 42) * 5 * b.s : 0;
    c.save(); c.translate(b.x + w, b.y + (b.held ? 0 : 0)); c.rotate(b.held ? .5 : .12); c.scale(b.s, b.s); drawBrush(c, b.paste && S.step < 2); c.restore();
  };
  return S;
};

/* ---------- la bibliothèque : quatre livres ; on en touche un, et la voix raconte son histoire ---------- */
function wrapText(c, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const tst = line ? line + ' ' + w : w; if (line && c.measureText(tst).width > maxW) { out.push(line); line = w; } else line = tst; }
  if (line) out.push(line);
  return out;
}
/* Les histoires. Chaque page : son texte, son ciel (jour, soir, nuit) et son image, faite de personnages posés en fractions de l'image
   [quoi, x, y, taille, lequel, humeur] : voir drawPic dans art.js. Ce qui est écrit en premier est dessiné derrière. */
const STORIES = [
  { title: 'Le gros câlin de Petit Lapin', pages: [
    { text: 'Ce matin, Petit Lapin se réveille tout content. Il a un gros câlin à donner !', sky: 'jour',
      items: [['pine', .1, .8, .9], ['cabin', .7, .84, .6], ['a', .3, .94, .85, 'lapin', 'happy'], ['heart', .3, .3, 1.3]] },
    { text: 'Il court voir l\'écureuil. « Tu veux mon câlin ? » « Oh oui ! » Et hop, un câlin tout doux.', sky: 'jour',
      items: [['pine', .92, .8, 1], ['pine', .07, .78, .7], ['a', .36, .94, .85, 'lapin', 'happy'], ['a', .66, .94, .85, 'ecureuil', 'happy'], ['heart', .51, .3, 1.4]] },
    { text: 'Il court voir le hérisson. « Tu veux mon câlin ? » « Oui ! Mais attention, je pique un petit peu ! »', sky: 'jour',
      items: [['hide', .88, .82, .6, 'buisson'], ['pine', .08, .8, .9], ['a', .34, .94, .85, 'lapin', 'happy'], ['a', .65, .94, .85, 'herisson', 'happy'], ['heart', .5, .3, 1.4]] },
    { text: 'Il court voir la petite souris. « Tu veux mon câlin ? » « Oui ! Un tout petit câlin, alors ! »', sky: 'jour',
      items: [['hide', .12, .84, .7, 'souche'], ['pine', .92, .8, .9], ['a', .4, .94, .85, 'lapin', 'happy'], ['a', .68, .94, .6, 'souris', 'happy'], ['heart', .55, .38, 1.1]] },
    { text: 'Le soir, Petit Lapin est tout fatigué. Oh non ! Il a donné tous ses câlins : il n\'en a plus pour lui.', sky: 'soir',
      items: [['pine', .14, .8, 1], ['pine', .88, .78, .8], ['a', .5, .94, .9, 'lapin', '']] },
    { text: 'Mais voilà ses amis : « Un gros câlin pour toi, Petit Lapin ! » Et tout le monde s\'endort, le cœur tout chaud.', sky: 'nuit',
      items: [['moon', .86, .2, .8], ['a', .2, .9, .62, 'ecureuil', 'happy'], ['a', .8, .9, .62, 'herisson', 'happy'], ['a', .5, .95, .9, 'lapin', 'happy'], ['a', .68, .97, .5, 'souris', 'happy'], ['heart', .3, .34, 1], ['heart', .5, .2, 1.3], ['heart', .7, .36, 1]] }] },
  { title: 'Le trésor de Noisette', pages: [
    { text: 'Noisette l\'écureuil a trouvé une belle noisette. C\'est son trésor !', sky: 'jour',
      items: [['pine', .9, .8, 1.1], ['a', .36, .94, .85, 'ecureuil', 'happy'], ['nut', .64, .87, 1.2]] },
    { text: 'Mais la noisette roule, roule, roule… et disparaît ! Où est-elle passée ?', sky: 'jour',
      items: [['pine', .08, .8, .9], ['a', .26, .94, .8, 'ecureuil', 'no'], ['nut', .84, .86, .8]] },
    { text: 'Est-elle derrière le buisson ? Non ! C\'est le lapin, qui fait la sieste.', sky: 'jour',
      items: [['a', .66, .87, .8, 'lapin', ''], ['hide', .66, .94, .9, 'buisson'], ['a', .22, .94, .8, 'ecureuil', '']] },
    { text: 'Est-elle au bord de la mare ? Non ! C\'est le chaton, qui regarde les poissons.', sky: 'jour',
      items: [['pond', .56, .9, 1], ['a', .86, .88, .7, 'chaton', 'happy'], ['a', .18, .94, .8, 'ecureuil', '']] },
    { text: 'Est-elle sous le grand sapin ? Oui ! La voilà… avec plein d\'autres noisettes !', sky: 'jour',
      items: [['pine', .66, .9, 1.7], ['nut', .5, .92, .7], ['nut', .61, .96, .7], ['nut', .73, .93, .7], ['nut', .84, .96, .6], ['a', .22, .94, .8, 'ecureuil', 'happy']] },
    { text: 'Alors Noisette invite tous ses amis. Miam ! Un trésor, c\'est encore meilleur quand on le partage.', sky: 'soir',
      items: [['a', .15, .92, .68, 'lapin', 'happy'], ['a', .38, .94, .68, 'ecureuil', 'eat'], ['a', .62, .94, .68, 'chaton', 'eat'], ['a', .85, .92, .55, 'souris', 'happy'], ['nut', .265, .96, .5], ['nut', .5, .97, .5], ['nut', .74, .96, .5], ['heart', .5, .26, 1.2]] }] },
  { title: 'Mimi et la lune', pages: [
    { text: 'Mimi la petite souris regarde la lune. Qu\'elle est belle ! Mimi voudrait tant la toucher.', sky: 'nuit',
      items: [['moon', .78, .24, 1], ['pine', .12, .8, 1], ['a', .38, .94, .8, 'souris', '']] },
    { text: 'Elle grimpe sur une souche. Hop ! Mais non… la lune est encore trop loin.', sky: 'nuit',
      items: [['moon', .8, .22, .9], ['hide', .42, .94, 1, 'souche'], ['a', .42, .685, .62, 'souris', '']] },
    { text: 'Elle grimpe sur le toit de la cabane. Hop, hop ! Mais non… la lune est encore trop loin.', sky: 'nuit',
      items: [['moon', .86, .18, .8], ['cabin', .44, .95, .6], ['a', .44, .46, .45, 'souris', '']] },
    { text: 'Elle grimpe tout en haut du grand sapin. Hop, hop, hop ! Mais non… Mimi est toute triste.', sky: 'nuit',
      items: [['moon', .86, .16, .7], ['pine', .42, .96, 1.6], ['a', .42, .35, .42, 'souris', 'no']] },
    { text: 'Alors Mimi va boire à la mare. Oh ! La lune est là, dans l\'eau, tout près d\'elle !', sky: 'nuit',
      items: [['moon', .8, .2, .8], ['pond', .62, .9, 1.15, true], ['a', .2, .94, .8, 'souris', 'happy']] },
    { text: 'Du bout du nez, Mimi touche la lune. Plouf ! « Bonne nuit, la lune. » « Bonne nuit, Mimi. »', sky: 'nuit',
      items: [['moon', .8, .2, .8], ['star', .2, .16, 1], ['star', .46, .1, .8], ['pond', .62, .9, 1.15, true], ['a', .3, .92, .8, 'souris', 'happy'], ['heart', .3, .4, 1]] }] },
  { title: 'Le sourire de Petit Rex', pages: [
    { text: 'Petit Rex est un tyrannosaure. Il adore croquer, mâcher, grignoter. Mais il n\'aime pas du tout se brosser les dents !', sky: 'jour',
      items: [['pine', .1, .8, 1], ['pine', .9, .78, .8], ['a', .46, .95, 1, 'trex', 'eat']] },
    { text: '« Viens jouer ! » dit Tricé le tricératops. Petit Rex fait un grand sourire. Oh là là ! Ses dents sont toutes jaunes.', sky: 'jour',
      items: [['pine', .5, .78, .8], ['a', .25, .95, .85, 'trex', 'happy'], ['a', .76, .95, .85, 'tricera', 'no', true]] },
    { text: '« Pouah ! » dit Dodo le diplodocus. « Ça sent le vieux chou ! » Petit Rex est tout gêné.', sky: 'jour',
      items: [['a', .7, .96, .95, 'diplo', 'no', true], ['a', .22, .95, .8, 'trex', '']] },
    { text: 'Alors Petit Rex prend sa brosse à dents. Il frotte en haut, il frotte en bas, il frotte partout !', sky: 'soir',
      items: [['pine', .88, .8, 1], ['a', .36, .95, 1, 'trex', 'happy'], ['brush', .6, .52, .5], ['star', .8, .3, .6], ['star', .62, .2, .5]] },
    { text: 'Ses dents brillent comme des étoiles. « Que tu es beau ! » disent ses amis.', sky: 'soir',
      items: [['a', .5, .95, .95, 'trex', 'happy'], ['a', .16, .94, .62, 'tricera', 'happy'], ['a', .86, .95, .66, 'diplo', 'happy', true], ['star', .3, .2, .9], ['star', .52, .12, 1.1], ['star', .72, .22, .8]] },
    { text: 'Maintenant, Petit Rex se brosse les dents le matin et le soir. Et il sourit tout le temps !', sky: 'nuit',
      items: [['moon', .84, .2, .8], ['pine', .12, .8, 1], ['a', .46, .95, 1, 'trex', 'happy'], ['heart', .7, .42, 1.2]] }] },
];

SCENES.biblio = data => {
  const TELL = 'Voici la petite bibliothèque ! Choisis un livre, et je te raconte son histoire.';
  const S = { garland: true, patience: 6, hy: 0, R: null, g: null, pal: { x: 0, y: 0, s: 1, mood: '', jump: 0, ph: 1 } };
  S.books = STORIES.map((st, i) => ({ i, x: 0, y: 0, s: 1, jump: 0 }));
  S.layout = () => {
    const v = view, A = areaRect(), U = v.U, p = S.pal;
    if (v.wide) {
      const z = split(A, .26, 0); S.R = { x: z.play.x + U * .6, y: A.y + A.h * .08, w: z.play.w - U * 1.6, h: A.h * .62 }; S.hy = A.y + A.h * .82;
      p.s = Math.min(z.who.w * .7 / 70, A.h * .42 / 110); p.x = z.who.x + z.who.w * .5; p.y = A.y + A.h * .96;
    } else {
      S.R = { x: A.x + U * .9, y: A.y + A.h * .05, w: A.w - U * 1.8, h: A.h * .6 }; S.hy = A.y + A.h * .76;
      p.s = Math.min(A.w * .32 / 70, A.h * .17 / 110); p.x = A.x + A.w * .5; p.y = A.y + A.h * .97;
    }
    const g = S.g = grid(S.books.length, S.R, .8, v.wide ? S.books.length : 0);
    S.books.forEach((b, i) => { b.s = Math.min(g.cw / 98, g.ch / 128); b.x = g.cells[i].x; b.y = g.cells[i].y - 4 * b.s; });
  };
  function open(b) { hopIt(b, 1); sfx.page(); go('histoire', { x: b.x, y: b.y, data: { i: b.i } }); }
  S.start = () => { if (data.from !== 'histoire') say(TELL); };
  S.help = () => say(TELL, true);
  S.entry = () => { const b = data.from === 'histoire' ? S.books[data.i | 0] : null; return b ? { x: b.x, y: b.y } : null; };
  S.targets = () => S.books.map(b => ({ x: b.x, y: b.y, r: 50 * b.s, rx: 44 * b.s, ry: 58 * b.s, tap: () => open(b) }))
    .concat([{ x: S.pal.x, y: S.pal.y - 52 * S.pal.s, r: 44 * S.pal.s, tap: () => { hopIt(S.pal, 1); sfx.giggle(); say('Moi, j\'adore les histoires !', true); } }]);
  S.hint = () => { const b = S.books.find(q => !save.read[q.i]); return b ? { x: b.x, y: b.y + 10 * b.s } : null; };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, R = S.R, g = S.g, p = S.pal;
    // le mur, le plancher, puis le grand meuble à livres et ses planches
    c.fillStyle = '#dcd4ff'; c.fillRect(0, 0, v.W, S.hy); c.fillStyle = 'rgba(255,255,255,.6)';
    for (let j = 0; j * U * 2.2 < S.hy; j++) for (let i = 0; i * U * 2.6 < v.W + U * 2; i++) { c.save(); c.translate(i * U * 2.6 + (j % 2) * U * 1.3, j * U * 2.2 + U * .9); heartPath(c, U * .22); c.fill(); c.restore(); }
    woodFloor(c, S.hy); box(c, -10, S.hy - U * .3, v.W + 20, U * .6, 0, K.cream, 3);
    box(c, R.x - U * .7, R.y - U * .7, R.w + U * 1.4, S.hy - R.y + U * .5, U * .7, '#e7b27c', 3);
    box(c, R.x - U * .1, R.y - U * .1, R.w + U * .2, R.h + U * .5, U * .4, '#b9825a', 3);
    for (let r = 0; r < g.rows; r++) box(c, R.x - U * .1, R.y + (r + 1) * g.ch - U * .3, R.w + U * .2, U * .6, U * .2, '#e7b27c', 3);
    for (const b of S.books) {
      put(c, b.x, b.y - b.jump * 10 * b.s, b.s, () => drawBook(c, b.i, t));
      if (save.read[b.i]) { c.save(); c.translate(b.x + 30 * b.s, b.y - 44 * b.s); c.scale(b.s * 1.5, b.s * 1.5); c.rotate(.2); drawToken(c, 'star', 0); c.restore(); }   // déjà écouté : une étoile sur la couverture
    }
    // le hérisson sur son coussin
    oval(c, p.x, p.y - 4 * p.s, 58 * p.s, 15 * p.s, K.rose, 3); seamOval(c, p.x, p.y - 4 * p.s, 46 * p.s, 9 * p.s, '#fff', 2);
    put(c, p.x, p.y - (12 + p.jump * 12) * p.s, p.s, () => drawAnimal(c, 'herisson', t, p));
  };
  return S;
};

/* ---------- une histoire : une image et quelques lignes par page ; la voix lit, la grosse flèche tourne la page ---------- */
SCENES.histoire = data => {
  const i = clamp(data.i | 0, 0, STORIES.length - 1), ST = STORIES[i], N = ST.pages.length, COL = BOOK_COVER[i % 4];
  const BODY = 'system-ui, "Trebuchet MS", "Segoe UI", sans-serif';
  const S = { p: 0, fade: 1, patience: 8, done: false, frame: null, panel: null, lines: [], fs: 16, next: { x: 0, y: 0, r: 1 }, prev: { x: 0, y: 0, r: 1 } };
  const text = () => ST.pages[S.p].text;
  /* Découpe le texte en lignes, avec les plus grandes lettres qui tiennent dans le cadre. Les espaces devant « ? ! » ne se coupent pas. */
  function fit() {
    const c = ctx, P = S.panel, shown = text().replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), head = S.p === 0 ? 1 : 0;
    for (let fs = Math.min(view.U * 1.7, 34); ; fs -= .5) {
      c.font = '600 ' + fs + 'px ' + BODY; const lines = wrapText(c, shown, P.w);
      c.font = fs * 1.25 + 'px ' + FONT; const tl = head ? wrapText(c, ST.title, P.w) : [];
      if (lines.length * fs * 1.36 + tl.length * fs * 1.5 + (head ? fs * .5 : 0) <= P.h || fs <= 9) { S.fs = fs; S.lines = lines; S.tl = tl; return; }
    }
  }
  S.layout = () => {
    const v = view, A = areaRect(), U = v.U, r = clamp(U * 1.7, 26, 44), F = {}, P = {};
    if (v.wide) {
      F.w = Math.min(A.w * .56, A.h * 1.5); F.h = Math.min(A.h - U * .5, F.w / 1.38); F.x = A.x + U * .4; F.y = A.y + (A.h - U * .3 - F.h) / 2;   // l'image garde sa forme de paysage, même sur une tablette
      P.x = F.x + F.w + U * 1; P.y = A.y + U * .5; P.w = A.x + A.w - P.x - U * .7; P.h = A.h - r * 2 - U * 1.9;
    } else {
      F.w = A.w - U * .6; F.h = Math.min(A.h * .46, F.w * .8); F.x = A.x + U * .3; F.y = A.y + U * .1;
      P.x = A.x + U * 1; P.y = F.y + F.h + U * 1; P.w = A.w - U * 2; P.h = A.y + A.h - P.y - r * 2 - U * 1.5;
    }
    S.frame = F; S.panel = P;
    S.next = { x: A.x + A.w - r - U * .6, y: A.y + A.h - r - U * .5, r }; S.prev = { x: P.x + r * .72, y: S.next.y, r: r * .72 };
    fit();
  };
  function show() { fit(); S.fade = 0; tw(S, { fade: 1 }, .35, lin); S.patience = 4 + text().length * .075; say((S.p === 0 ? ST.title + '. ' : '') + text(), true); }
  function fwd() {
    if (S.done) return;
    if (S.p < N - 1) { S.p++; sfx.page(); show(); return; }
    S.done = true; save.read[i] = true; persist(); sfx.fanfare(); fx.hearts(S.frame.x + S.frame.w / 2, S.frame.y + S.frame.h / 2, 9);
    say('Fin ! Quelle belle histoire !', true); after(1.6, () => win('histoire'));
  }
  function bwd() { if (S.p > 0 && !S.done) { S.p--; sfx.page(); show(); } }
  function again() { const F = S.frame; sfx.tap(); fx.sparkle(F.x + F.w / 2, F.y + F.h / 2, 6); say(text(), true); }
  S.back = () => ({ i });
  S.start = show;
  S.help = () => say(text() + ' Pour tourner la page, touche la grosse flèche.', true);
  S.targets = () => {
    const F = S.frame, a = [{ x: S.next.x, y: S.next.y, r: S.next.r, pri: .3, tap: fwd }];
    if (S.p > 0) a.push({ x: S.prev.x, y: S.prev.y, r: S.prev.r, pri: .3, tap: bwd });
    a.push({ x: F.x + F.w / 2, y: F.y + F.h / 2, r: F.h / 2, rx: F.w / 2, ry: F.h / 2, tap: again });
    return a;
  };
  S.hint = () => S.done ? null : { x: S.next.x, y: S.next.y + S.next.r * .2 };
  S.draw = c => {
    const v = view, U = v.U, t = G.t, F = S.frame, P = S.panel, A = areaRect(), nx = S.next, pv = S.prev, last = S.p === N - 1;
    // la couverture du livre tout autour, la page crème au milieu
    c.fillStyle = COL; c.fillRect(0, 0, v.W, v.H);
    box(c, A.x - U * .1, A.y - U * .35, A.w + U * .2, A.h + U * .6, U * 1.1, K.cream, 3);
    // l'image
    c.save(); rrPath(c, F.x, F.y, F.w, F.h, U * .9); c.clip(); c.translate(F.x, F.y); drawPic(c, ST.pages[S.p], t, F.w, F.h); c.restore();
    rrPath(c, F.x, F.y, F.w, F.h, U * .9); paint(c, null, 3.5); rrPath(c, F.x + 6, F.y + 6, F.w - 12, F.h - 12, U * .7); seam(c, 'rgba(255,255,255,.85)', 2, [7, 8]);
    // le texte, écrit pour le grand qui voudrait le lire lui-même
    c.save(); c.globalAlpha = S.fade; c.textAlign = 'left'; c.textBaseline = 'top'; let y = P.y;
    if (S.p === 0) { c.font = S.fs * 1.25 + 'px ' + FONT; c.fillStyle = K.berry; c.lineJoin = 'round'; for (const l of S.tl) { c.lineWidth = S.fs * .22; c.strokeStyle = INK; c.strokeText(l, P.x, y); c.fillText(l, P.x, y); y += S.fs * 1.5; } y += S.fs * .5; }
    c.font = '600 ' + S.fs + 'px ' + BODY; c.fillStyle = INK; for (const l of S.lines) { c.fillText(l, P.x, y); y += S.fs * 1.36; }
    c.restore();
    // les pages (un point par page), la petite flèche pour revenir, la grosse pour continuer
    const x0 = (pv.x + pv.r + nx.x - nx.r) / 2 - (N - 1) * U * .45;
    for (let k = 0; k < N; k++) oval(c, x0 + k * U * .9, nx.y, U * (k === S.p ? .3 : .2), U * (k === S.p ? .3 : .2), k === S.p ? K.berry : 'rgba(90,45,92,.25)', 0);
    if (S.p > 0) { drawBtn(c, pv.x, pv.y, pv.r, '#fff'); shape(c, [[pv.x + pv.r * .26, pv.y - pv.r * .4], [pv.x - pv.r * .42, pv.y], [pv.x + pv.r * .26, pv.y + pv.r * .4]], K.berry, 2.6); }
    const z = CALM || S.done ? 1 : 1 + Math.sin(t * 3) * .04;
    drawBtn(c, nx.x, nx.y, nx.r * z, last ? K.sun : K.berry);
    if (last) { c.save(); c.translate(nx.x, nx.y); heartPath(c, nx.r * .44); paint(c, '#fff', 3); c.restore(); }
    else shape(c, [[nx.x - nx.r * .26, nx.y - nx.r * .4], [nx.x + nx.r * .46, nx.y], [nx.x - nx.r * .26, nx.y + nx.r * .4]], '#fff', 3);
  };
  return S;
};
