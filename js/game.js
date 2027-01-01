'use strict';
/* Règles du jeu : voitures, physique, jauge de boost, raccourcis, objets, dégâts, ordinateurs, déroulement de la course. */
let track = TRACKS[TRACK_ORDER[0]], trackIdx = TRACK_ORDER[0], gstate = 'menu', cars = [], raceTime = 0, countT = 0, goT = 0, doneT = 0, shake = 0, simTime = 0, firstFinT = -1;
let LAPS = 3, humanKey = null, lastBeep = 0, giftT = [], onRaceEnd = null;
let missiles = [], mines = [], oils = [], boxes = [], wrenches = [], props = [], booms = [];
/* Commandes d'un joueur : kl/kr/kb = clavier, tl/tr/tb = boutons tactiles, fire = objet, boost = boost,
   sm/sa = joystick en direction absolue (vue de dessus), rel/sx = joystick en volant (vue poursuite). */
const input = [0, 1].map(() => ({ kl: false, kr: false, kb: false, tl: false, tr: false, tb: false, fire: false, boost: false, sa: 0, sm: 0, rel: false, sx: 0, px: 0, assist: true }));
const carVis = [];
/* Niveau des ordinateurs. pow : puissance ; lo, hi : élastique (ils ralentissent un peu quand on est loin derrière, accélèrent quand on est loin devant) ; gauge : vitesse de recharge du boost ;
   err : temps moyen entre deux fautes ; save : envie de garder son boost pour un raccourci ; aim : promptitude à se servir des objets ; hurt : dégâts reçus. */
const LEVELS = { easy: { pow: .95, lo: .8, hi: 1.08, gauge: .7, err: .7, save: .25, aim: 1.6, hurt: 1.5 }, normal: { pow: 1.1, lo: .91, hi: 1.31, gauge: 1, err: 1.5, save: .45, aim: 1, hurt: 1.55 }, hard: { pow: 1.16, lo: .98, hi: 1.37, gauge: 1.3, err: 3, save: .6, aim: .5, hurt: 1.4 } };
let LEVEL = 'normal'; const lvl = () => LEVELS[LEVEL] || LEVELS.normal;
/* Mode de jeu. race : course ; elim : à chaque tour, le dernier est éliminé ; arena : pas de circuit, la dernière voiture qui roule gagne ; time : seul contre son meilleur tour.
   LIVES : vies dans l'arène ; SUDDEN : au bout de ce temps, dans l'arène, les chocs font deux fois plus mal et il n'y a plus de réparation ; AIK : force des ordinateurs (championnat, garage). */
/* Vitesse du jeu, choisie avant la partie. Tout le monde (voitures, objets) avance d'autant plus vite : les sauts et les virages restent les mêmes, il faut juste réagir plus tôt.
   Le moteur compte en temps « normal » ; les durées montrées au joueur sont ramenées en vraies secondes (voir fmt). */
const SPEEDS = { slow: .78, normal: 1, fast: 1.3, crazy: 1.75 }, SPEED_LIST = Object.keys(SPEEDS); let SPEED = 'normal', SPD = 1;
function setSpeed(k) { SPEED = SPEEDS[k] ? k : 'normal'; SPD = SPEEDS[SPEED]; }
/* Nombre de voitures : quatre sur les circuits ; dans l'arène, celui choisi avant la partie (ARN : 4, 6 ou 8). */
const CAR_CHOICES = [4, 6, 8]; let ARN = 8;
let suddenSaid = false, MODE = 'race', LIVES = 3, AIK = 1, farcesOnly = false, slowT = 0, slowAt = -99, news = null;
const SUDDEN = 90, sudden = () => MODE === 'arena' && gstate === 'race' && raceTime > SUDDEN * SPD, alive = () => cars.filter(c => !c.out);
const stats = { figs: 0, flips: 0, outs: 0, pranks: 0, coins: 0, wrecks: 0, items: 0, jumps: 0, loops: 0, booms: 0, parts: 0, cuts: 0, boosts: 0, drifts: 0, near: 0, falls: 0, tows: 0, gifts: 0 };
const ITEMS = ['recharge', 'missile', 'oil', 'mine', 'shield', 'shock', 'jam', 'battery', 'hand'];      // les trois derniers sont les farces de télécommande
const ITEM_W = [[3, 1, 2, 2, 2, 1, 1, 1, 0], [3, 3, 2, 2, 1, 2, 2, 2, 1], [3, 4, 2, 2, 1, 2, 2, 2, 2], [4, 4, 1, 1, 1, 3, 2, 2, 3]], ITEM_WA = [1, 5, 1, 3, 2, 3, 2, 2, 1];   // selon la place : les derniers reçoivent les objets les plus forts
const PROP = { cone: { r: 11, slow: .02 }, tyre: { r: 19, slow: .12 }, crate: { r: 19, slow: .18 }, barrel: { r: 15, slow: .14 }, ball: { r: 30, slow: .015 }, puck: { r: 27, slow: .01 }, amphora: { r: 16, slow: .03 } };
const AIO = { steer: 0, throttle: 0, fire: false, boost: false };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapPi = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const rnd = k => (Math.random() - .5) * k;
function carKey(c) { return c.lap * track.N + c.prog; }
function trackLat(x, z, y) { nearestOn(track, x, z, y); const i = NEAR.i; return { i, lat: -(x - track.sx[i]) * track.tz[i] + (z - track.sz[i]) * track.tx[i] }; }
function tell(k, c) { news = { k, c, t: 2.6 }; }                    // annonce affichée à tout le monde
/* Ralenti sur les gros chocs : seulement quand on joue seul (à plusieurs, le temps est le même pour tous). */
function slowmo(d) { if (NET.on || gstate !== 'race' || views.length !== 1 || simTime - slowAt < 7) return; slowT = d; slowAt = simTime; sfx.slow(); }

/* ---------- figures ----------
   Sauts, tonneaux, saltos, loopings, frôlements : des points et de l'énergie. Enchaînées en moins de cinq secondes, elles comptent de plus en plus. [points, jauge] */
const FIG = { ceil: [90, .08], spin: [220, .2], tube: [180, .15], jump: [60, .05], big: [120, .1], roll: [200, .18], flip: [260, .24], loop: [150, .12], near: [80, .12], pass: [70, .07], drift1: [80, 0], drift2: [160, 0] };
function figure(c, k) {
  if (c.net || gstate !== 'race' || c.finished || c.out || c.dead > 0) return; const f = FIG[k]; c.combo = simTime - c.comboT < 5 ? Math.min(5, c.combo + 1) : 1; c.comboT = simTime; stats.figs++;
  const m = 1 + .5 * (c.combo - 1), p = Math.round(f[0] * m / 10) * 10; c.score += p; if (c.flat <= 0) c.gauge = Math.min(1, c.gauge + f[1] * m * (c.pl ? 1 : .5)); if (c.human) { if (p >= 60) crowdHit(4, c.x, c.z, clamp(p / 300, .2, .9)); c.figs.unshift({ k, p, n: c.combo, t: 1.9 }); if (c.figs.length > 3) c.figs.length = 3; sfx.trick(c.combo); }
}
/* En l'air : tourner lance un tonneau, la marche arrière un salto. La figure est calée sur la durée du vol : on retombe toujours sur ses roues si on s'y prend à temps. */
function airTrick(c, dt, steer, back) {
  const F = c.flipA;
  if (F) { F.t += dt; const u = Math.min(1, F.t / F.T), e = u >= 1 ? 0 : TAU * F.d * u * u * (3 - 2 * u); if (F.k === 'tube') c.tumble = F.from * (1 - u * u * (3 - 2 * u)); else if (F.k === 'roll') c.tumble = e; else c.flip = e; return; }
  if (c.tumbleRate || c.airT < .03 || simTime - c.tossT < c.airT + .1) return; const g = track.relief ? track.grav : GRAV, h = Math.max(0, c.y - c.gy), t = (c.vy + Math.sqrt(Math.max(0, c.vy * c.vy + 2 * g * h))) / g; if (t < .36) return;
  if (c.auto && c.airPick === undefined) { c.airPick = Math.random() < .35 ? (Math.random() < .5 ? -1 : 1) : 0; steer = 0; } const s = c.auto ? c.airPick : Math.abs(steer) > .5 ? Math.sign(steer) : 0; if (!back && !s) return;
  c.flipA = { k: back ? 'flip' : 'roll', d: back ? 1 : s, t: 0, T: clamp(t * .9, .32, 1.15) }; stats.flips++; if (c.human) sfx.whoosh();
}
function airLand(c) {
  const t = c.airT, F = c.flipA; c.flipA = null; c.airPick = undefined; if (simTime - c.tossT < t + .1) return;
  if (F && F.k === 'tube') { if (F.ok) figure(c, 'tube'); } else if (F) { if (F.t / F.T > .7) figure(c, F.k); else { c.combo = 0; say(c, 'flop'); c.vx *= .85; c.vz *= .85; } } else if (t > .8) figure(c, 'big'); else if (t > .44) figure(c, 'jump');
}
/* Doubler une voiture en la frôlant, sans la toucher. */
function closePass(c) {
  if (c.dead > 0 || c.loop || !c.pl) return; const fx = Math.cos(c.a), fz = Math.sin(c.a), v = c.vx * fx + c.vz * fz, S = c.passS || (c.passS = []);
  for (const o of cars) { if (o === c || o.dead > 0) continue; const dx = o.x - c.x, dz = o.z - c.z, u = dx * fx + dz * fz, w = Math.abs(-dx * fz + dz * fx), was = S[o.id]; S[o.id] = Math.abs(u) > 260 || Math.abs(o.y - c.y) > 60 ? 0 : u > 0 ? 1 : -1; if (was === 1 && S[o.id] === -1 && w < 112 && v > 330 && !o.loop && !(simTime - (c.bumpT === undefined ? -9 : c.bumpT) < .8)) figure(c, 'pass'); }
}

/* ---------- formes de choc ----------
   Chaque voiture est un rectangle aux mesures exactes du modèle affiché : ce qu'on voit se toucher est ce qui se touche. */
const BA = {}, BB = {}, BC = {}, OV = { d: 0, nx: 0, nz: 0, px: 0, pz: 0 };
function carBox(c, o) { o.x = c.x; o.z = c.z; o.c = Math.cos(c.a); o.s = Math.sin(c.a); o.hl = CAR_HL; o.hw = CAR_HW; return o; }
/* Deux rectangles se touchent-ils ? Si oui, OV contient l'enfoncement, la direction de A vers B et le point de contact. */
function boxHit(A, B) {
  const dx = B.x - A.x, dz = B.z - A.z; let best = 1e9, own = 0;
  for (let k = 0; k < 4; k++) {
    const Q = k < 2 ? A : B, ax = k % 2 ? -Q.s : Q.c, az = k % 2 ? Q.c : Q.s, t = dx * ax + dz * az;
    const o = A.hl * Math.abs(A.c * ax + A.s * az) + A.hw * Math.abs(A.c * az - A.s * ax) + B.hl * Math.abs(B.c * ax + B.s * az) + B.hw * Math.abs(B.c * az - B.s * ax) - Math.abs(t);
    if (o <= 0) return false; if (o < best - .01) { best = o; own = k; const g = t < 0 ? -1 : 1; OV.nx = ax * g; OV.nz = az * g; }
  }
  // point de contact : le coin le plus enfoncé ; deux faces parallèles se touchent en leur milieu
  const V = own < 2 ? B : A, W = own < 2 ? A : B, g = own < 2 ? -1 : 1, q = v => clamp(v * 7, -1, 1), nx = OV.nx * g, nz = OV.nz * g, i = q(V.c * nx + V.s * nz) * V.hl, j = q(V.c * nz - V.s * nx) * V.hw;
  const px = V.x + V.c * i - V.s * j, pz = V.z + V.s * i + V.c * j, u = clamp((px - W.x) * W.c + (pz - W.z) * W.s, -W.hl, W.hl), w = clamp((pz - W.z) * W.c - (px - W.x) * W.s, -W.hw, W.hw);
  OV.d = best; OV.px = W.x + W.c * u - W.s * w; OV.pz = W.z + W.s * u + W.c * w; return true;
}
/* Distance d'un point à la carrosserie (négative : dedans). OV contient le point le plus proche et la direction vers l'extérieur. */
function carDist(c, x, z) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), u = (x - c.x) * ca + (z - c.z) * sa, w = (z - c.z) * ca - (x - c.x) * sa, qu = clamp(u, -CAR_HL, CAR_HL), qw = clamp(w, -CAR_HW, CAR_HW);
  let du = u - qu, dw = w - qw, d = Math.hypot(du, dw), eu = qu, ew = qw;
  if (d > .001) { du /= d; dw /= d; }
  else { const a = CAR_HL - Math.abs(u), b = CAR_HW - Math.abs(w); if (a < b) { du = u < 0 ? -1 : 1; dw = 0; d = -a; eu = du * CAR_HL; } else { du = 0; dw = w < 0 ? -1 : 1; d = -b; ew = dw * CAR_HW; } }
  OV.d = d; OV.nx = du * ca - dw * sa; OV.nz = du * sa + dw * ca; OV.px = c.x + eu * ca - ew * sa; OV.pz = c.z + eu * sa + ew * ca; return d;
}
/* La voiture bute sur quelque chose de fixe : n = direction qui l'en éloigne, (px, pz) = point touché. Elle rebondit un peu et pivote selon l'endroit du choc. Retourne la force du choc. */
function bounceOff(c, nx, nz, px, pz) {
  const vn = -(c.vx * nx + c.vz * nz); if (vn <= 0) return 0;
  c.vx += nx * vn * 1.2; c.vz += nz * vn * 1.2; c.vx *= .985; c.vz *= .985;
  c.spin = clamp(c.spin + ((px - c.x) * nz - (pz - c.z) * nx) * Math.min(vn, 320) * .00017, -5, 5); return vn;
}
/* Décalage latéral à viser pour passer à côté d'un looping (0 partout ailleurs). */
function besideLoop(i) { for (const L of track.loops) { const d = (i - L.i + track.N * 1.5) % track.N - track.N / 2; if (d > -26 && d < 22) return L.bypass; } return 0; }

/* ---------- départ ---------- */
function addProp(kind, x, z, i) { const vis = makePropVis(kind), y = groundY(track, x, z, i); vis.position.set(x, y + (kind === 'ball' ? PROP.ball.r : 0), z); vis.rotation.y = Math.random() * TAU; dynGroup.add(vis); props.push({ kind, x, z, y, g: y, i, vx: 0, vz: 0, vy: 0, r: PROP[kind].r, vis, alive: true }); }
/* on : partie en ligne { seat : ma voiture, order : places sur la grille, pl : voitures pilotées par une personne, local : voitures simulées sur cet appareil }. */
function startRace(nHumans, newState, on) {
  gstate = newState; raceTime = 0; countT = 3; goT = 0; doneT = 0; shake = 0; lastBeep = 0; humanKey = null; giftT = [5, 6, 7]; firstFinT = -1;
  for (const i of input) { i.fire = false; i.boost = false; }
  for (const k in stats) stats[k] = 0;
  suddenSaid = false; powClear(); slowT = 0; slowAt = -99; news = null; resetTrackWorld(track); missiles = []; mines = []; oils = []; boxes = []; wrenches = []; props = []; booms = [];
  if (MODE !== 'time') for (const s of track.boxSpots) { const vis = makeBoxVis(); vis.position.set(s.x, s.y + s.up, s.z); vis.rotation.y = s.x * 1.7 + s.z; if (s.wall) vis.rotation.set(-s.wall.ph, -s.wall.a, 0, 'YXZ'); dynGroup.add(vis); if (track.cave && track.cave[s.i] || track.pipe[s.i] > .5) dryBox(vis); boxes.push({ wall: s.wall, x: s.x, z: s.z, y: s.y + s.up, i: s.i, lat: s.lat, t: 0, vis }); }
  for (const s of track.propSpots) addProp(s.kind, s.x, s.z, s.i);
  resetLife();
  const n = on ? on.order.length : track.arena ? ARN : 4, order = on ? on.order : Array.from({ length: n }, (_, k) => k).sort(() => Math.random() - .5), skills = Array.from({ length: n }, (_, k) => .99 - .12 * k / (n - 1)).sort(() => Math.random() - .5);
  cars = []; paintSeats(on); const up = !on && nHumans === 1 && newState !== 'menu' ? garageKit() : null;
  for (let k = 0; k < n; k++) {
    if (!carVis[k]) carVis[k] = makeCarVis(k);
    const vis = carVis[k], g = track.grid(order[k]), human = on ? k === on.seat : k < nHumans, U = human && up ? up : { p: 1, h: 1, l: 1, a: 1, b: 1, s: 0, w: 0, t: 1 }; ghostLook(vis, false); resetCarVis(vis); undent(vis, 0); dynGroup.add(vis.root, vis.ring);
    // human : joueur sur cet appareil ; pl : voiture pilotée par une personne (ici ou à distance) ; net : voiture simulée sur un autre appareil
    cars.push({ id: k, human, pl: on ? !!on.pl[k] : human, inp: on ? 0 : k, net: on ? !on.local[k] : false, nt: null, auto: !human, color: colOf(k), vis,
      x: g.x, z: g.z, a: g.a, vx: 0, vz: 0, y: g.y, vy: 0, gy: g.y, gy0: null, vg: 0, slope: 0, pitchG: 0, rollG: 0, airT: 0, carry: null, hand: 0, handT: 0, handUp: false, signs: null, drift: 0, driftT: 0, driftOff: 0, spin: 0, air: false, ramp: null, loop: null, tube: null, tumble: 0, tumbleRate: 0, sus: 0, susV: 0, pitchV: 0, rollV: 0, steerV: 0, steerH: 0, slip: 0,
      prog: g.i, lap: 0, hp: 100, stage: 0, wheelOff: -1, wing: 0, wrongT: 0, wrongA: 0, hist: [], histK: -1, badWheel: Math.floor(Math.random() * 4), zone: [0, 0, 0, 0], mud: 0, mudC: 0x6b4a2c, coat: 0, slick: 0, yawL: 0, item: null, pending: null, roul: 0, itemT: 0, boost: 0, boostPow: 0, gauge: .3, cleanT: 0, cut: null, rampA: 0,
      off: 0, pace: 0, tow: 0, towN: 0, cutLap: -9, aiErr: 6 + Math.random() * 12, shield: 0, spinOut: 0, spinDir: 1, oilImm: 0, dead: 0, inv: 0, hitT: 0, wallCd: 0, msg: null, lastLapSaid: false,
      finished: false, time: 0, rank: k + 1, offT: 0, stuckT: 0, revN: 0, dustT: 0, smokeT: 0, skidT: 0,
      out: false, outAt: 0, lives: MODE === 'arena' ? LIVES : 0, kos: 0, lastBy: null, lastByT: -9, jam: 0, flat: 0, score: 0, combo: 0, comboT: -9, figs: [], coins: 0, flipA: null, flip: 0, tossT: -9, wet: 0, drops: 0, uP: U.p, uG: U.h, uL: U.l, uA: U.a, uB: U.b, uS: U.s, uW: U.w, uT: U.t || 1, lapT0: 0, lapMax: 1, laps: [], ghost: null, runT: 0,
      power: human ? 1 : skills[k], base: skills[k], aiOff: rnd(90), aiLat: 0, aiLook: 13 + Math.floor(Math.random() * 5), aiRev: 0, aiItemT: 1 + Math.random() * 3, aiSave: null, aiPlan: -1, aiVia: null });
  }
  dressAll();
  if (MODE === 'time') { for (const c of cars) if (!c.human) { c.out = true; c.dead = 1e9; c.x = c.z = -5000; } ghostStart(); }
  resetCoins(newState !== 'menu' && !on && MODE !== 'arena');
}

/* ---------- dégâts ---------- */
function refreshVis(c) {
  const v = c.vis; resetCarVis(v);
  if (c.stage >= 1) { v.shell.rotation.set(.07, 0, -.06); v.shellMat.color.setScalar(.68); }
  if (c.stage >= 2) v.shell.visible = false;
  if (c.stage >= 3 && c.wheelOff >= 0) v.wheels[c.wheelOff].g.visible = false; else c.wheelOff = -1;
  if (v.model) {                                 // le buggy modélisé : la carrosserie se déboîte, puis s'envole et laisse le châssis nu
    v.modelMat.color.setScalar(c.stage >= 2 ? .74 : c.stage >= 1 ? .86 : 1);
    if (c.stage >= 2) { v.mshell.visible = false; if (v.caster) v.caster.scale.y = .55; } else if (c.stage >= 1) { v.mshell.rotation.set(.07, 0, -.055); v.mshell.position.y = 1.5; }
  }
}
/* Une voiture abîmée fume par l'arrière : un filet clair au début, une fumée noire quand elle est très touchée. Assez légère pour ne pas cacher la voiture. */
function damageSmoke(c) {
  const fx = Math.cos(c.a), fz = Math.sin(c.a);
  puff(c.x - fx * 26, 34 + c.y, c.z - fz * 26, c.stage >= 3 ? 0x34353b : c.stage >= 2 ? 0x5d5e66 : 0xb9bac2, 1, 14, 3.2 + 1.3 * c.stage, .75, 85, -60, .32 + .07 * c.stage);
}
function throwWheel(c, w, spd) {
  const fx = Math.cos(c.a), fz = Math.sin(c.a), lx = w < 2 ? 27 : -27, lz = w % 2 ? 25 : -25, sgn = w % 2 ? 1 : -1;
  const m = looseWheel(c.vis, w);
  addDebris(m, c.x + fx * lx - fz * lz, c.y + 14, c.z + fz * lx + fx * lz, c.vx * .6 - fz * sgn * spd + rnd(80), 260 + Math.random() * 160, c.vz * .6 + fx * sgn * spd + rnd(80), m.userData.rest);
  debris[debris.length - 1].flat = true;
}
function applyStage(c, st, wheel) {
  const v = c.vis;
  if (st === 1) { puff(c.x, c.y + 26, c.z, 0xffd24a, 6, 150, 3, .35, 120, 600); if (c.human) sfx.part(); }
  else if (st === 2) {                           // la carrosserie s'envole
    if (v.model) { const holder = loosePart(v, true); holder.rotation.y = -c.a; addDebris(holder, c.x, c.y + 30, c.z, c.vx * .5 + rnd(160), 400 + Math.random() * 120, c.vz * .5 + rnd(160), holder.userData.rest); debris[debris.length - 1].flat = true; }
    else { const sh = v.shell.clone(); sh.material = v.shellMat.clone(); sh.position.y = -26; sh.rotation.set(0, 0, 0); const holder = grp(sh); holder.rotation.y = -c.a; addDebris(holder, c.x, c.y + 28, c.z, c.vx * .5 + rnd(160), 400 + Math.random() * 120, c.vz * .5 + rnd(160), 9); debris[debris.length - 1].flat = true; }
    puff(c.x, c.y + 30, c.z, 0xffffff, 8, 170, 4, .4, 140, 600); sfx.part();
  } else if (st === 3) { c.wheelOff = wheel >= 0 ? wheel : c.badWheel; throwWheel(c, c.wheelOff, 170); puff(c.x, c.y + 14, c.z, 0xffd24a, 8, 190, 3, .4, 150, 700); sfx.part(); }
  if (st === 2) say(c, 'shell'); else if (st === 3) say(c, 'wheel');
  stats.parts++; if (st < 4) refreshVis(c); else wreck(c);
}
/* L'aileron suit l'état de la voiture : il se tord d'abord, puis s'arrache. */
function checkWing(c) {
  const w = c.hp < 60 ? 2 : c.hp < 84 ? 1 : 0; if (w === c.wing) return; const was = c.wing; c.wing = w; if (w < was || !c.vis.model || c.dead > 0) return;
  if (c.vis.hasWing === false) return; if (w === 2 && c.stage < 2) { const m = looseWing(c.vis); m.rotation.y = -c.a; addDebris(m, c.x - Math.cos(c.a) * 38, c.y + 40, c.z - Math.sin(c.a) * 38, c.vx * .4 + rnd(140), 330 + Math.random() * 120, c.vz * .4 + rnd(140), m.userData.rest); debris[debris.length - 1].flat = true; say(c, 'wing'); if (c.human) sfx.part(); stats.parts++; }
  else if (w === 1 && c.human) sfx.part();
}
/* Ce qu'on voit à chaque choc : une bosse à l'endroit touché, des étincelles et des éclats de peinture. force : de 0 à 1. */
function showHit(c, px, pz, force) {
  if (px === undefined) { const a = Math.random() * TAU; px = c.x + Math.cos(a) * 44; pz = c.z + Math.sin(a) * 44; }
  if (c.uA !== 0) dentCar(c, px, pz, 2.2 + 6.5 * force); const ca = Math.cos(c.a), sa = Math.sin(c.a), u = ((px - c.x) * ca + (pz - c.z) * sa) / CAR_HL, w = ((pz - c.z) * ca - (px - c.x) * sa) / CAR_HW, z = Math.abs(u) > Math.abs(w) ? (u > 0 ? 0 : 1) : w < 0 ? 2 : 3; if (c.uA !== 0) c.zone[z] = Math.min(1, c.zone[z] + .12 + .4 * force);
  if (!inSight(px, pz)) return; const n = Math.round(3 + 12 * force), dx = c.x - px, dz = c.z - pz, d = Math.hypot(dx, dz) || 1;
  puff(px, c.y + 16, pz, 0xffd24a, Math.round(3 + 7 * force), 150 + 160 * force, 2.6, .3, 130, 700);
  for (let i = 0; i < n; i++) clod(px + rnd(14), c.y + 14 + Math.random() * 16, pz + rnd(14), c.vx * .4 + dx / d * 90 * force + rnd(260), 120 + Math.random() * 260 * (.5 + force), c.vz * .4 + dz / d * 90 * force + rnd(260), 1.2 + Math.random() * 2.6, .8, c.stage >= 2 ? 0x24262b : i % 4 ? c.color.hex : 0xd9dadf, 900);
}
/* Retourne true si le coup a porté (false : bouclier, invulnérabilité...). */
function damageCar(c, amt, px, pz, by) {
  if (c.parked) return false;                     // la voiture de l'accueil : rien ne la touche, sinon elle resterait figée en l'air
  if (by && by !== c) { c.lastBy = by; c.lastByT = simTime; }
  if (c.net || c.dead > 0 || c.inv > 0 || c.loop) return false;   // une voiture distante ne subit de dégâts que sur l'appareil de son joueur
  if (c.uA === 0) { if (amt >= 2) showHit(c, px, pz, Math.min(.35, amt / 30)); return false; }      // incassable : des étincelles, et c'est tout
  if (c.shield > 0) { if (amt >= 6) { c.shield = 0; sfx.shieldPop(); puff(c.x, c.y + 24, c.z, 0x9fe8ff, 10, 170, 6, .4, 80, 300); } return false; }
  if (sudden()) amt *= 2; amt *= c.uA; if (c.human && amt >= 15) slowmo(.8); if (amt >= 11) crowdHit(2, c.x, c.z, clamp(amt / 26, .3, .95));
  if (!c.pl) amt *= lvl().hurt;                         // l'ordinateur évite mieux les murs que nous : ses chocs comptent plus, pour que tout le monde s'use au même rythme
  if (c.hp < 30 && amt < 8) amt *= .6;            // presque en miettes : elle tient encore un peu
  c.hp -= amt; c.hitT = .3; showHit(c, px, pz, Math.min(1, amt / 11)); checkWing(c);
  const st = c.hp <= 0 ? 4 : c.hp < 24 ? 3 : c.hp < 48 ? 2 : c.hp < 72 ? 1 : 0;
  while (c.stage < st && c.dead <= 0) { c.stage++; applyStage(c, c.stage); }
  return true;
}
/* Usure : les petits coups répétés (gravier, atterrissages, frottements) abîment aussi, sans éclat ni choc à l'écran. */
function wearCar(c, amt, zone) {
  if (c.parked || c.uA === 0 || c.net || c.dead > 0 || c.inv > 0 || c.shield > 0 || c.loop || gstate !== 'race' || c.finished) return; if (!c.pl) amt *= lvl().hurt;
  amt *= c.uA; c.hp = Math.max(9, c.hp - amt); if (zone !== undefined) c.zone[zone] = Math.min(1, c.zone[zone] + amt * .02); checkWing(c); const st = c.hp < 24 ? 3 : c.hp < 48 ? 2 : c.hp < 72 ? 1 : 0; while (c.stage < st && c.dead <= 0) { c.stage++; applyStage(c, c.stage); }
}
function wreck(c) {
  for (let w = 0; w < 4; w++) if (w !== c.wheelOff) throwWheel(c, w, 240);
  const ch = c.vis.model ? loosePart(c.vis, false) : shadowed(boxMesh(72, 6, 26, lam(0x23262e), 0, 0, 0)); ch.rotation.y = -c.a; addDebris(ch, c.x, c.y + 16, c.z, c.vx * .4 + rnd(120), 330, c.vz * .4 + rnd(120), c.vis.model ? ch.userData.rest : 3.5); debris[debris.length - 1].flat = true;
  flash(c.x, c.y + 20, c.z, 95, 0xffc23d, .3); puff(c.x, c.y + 18, c.z, 0xff8a1f, 12, 240, 14, .5, 170, 500); puff(c.x, c.y + 26, c.z, 0x5a5a62, 9, 110, 17, 1, 90, -60); scorchMark(c.x, c.z, 52, undefined, c.gy, c.prog);
  stats.wrecks++; crowdHit(1, c.x, c.z, 1); crowdCheer(.35); sfx.wreck(); shake = Math.max(shake, .4); c.dead = 2.3; c.vx = c.vz = c.vy = 0; c.drift = 0; c.carry = null; c.boost = 0; c.shield = 0; c.spinOut = 0; c.loop = c.tube = null; c.cut = null;
  say(c, 'wreck'); const by = !c.net && c.lastBy && simTime - c.lastByT < 5 ? c.lastBy : null; if (by && gstate === 'race') { creditKo(by, c); netEv('ko', by.id, c.id); } if (c.human && !POW.on) slowmo(1.25);
  if (by && POW.on && POW.on.x === c.x) powBlast(c, ch);
  if (MODE === 'arena' && gstate === 'race' && !c.net) { if (--c.lives <= 0) { c.lives = 0; c.out = true; c.outAt = raceTime; c.dead = 1e9; stats.outs++; tell('outArena', c); return; } say(c, 'life'); }
  if (!c.net) { c.dead = 0; pickUp(c, true, 1.15); }   // la main rapporte une voiture réparée
}
function respawn(c, repaired) {
  const N = track.N, q = c.carry ? c.carry.p1 : respawnSpot(c), j = q.j;
  if ((j - c.prog + N * 1.5) % N - N / 2 < 0 && j > c.prog) c.lap--;       // il a reculé de l'autre côté de la ligne d'arrivée : pas de tour gratuit en la repassant
  c.x = q.x; c.z = q.z; c.a = q.a; c.prog = j; c.vx = c.vz = c.vy = 0; c.y = c.gy = q.y; c.gy0 = null; c.vg = 0; c.spin = 0; c.tumble = 0; c.tumbleRate = 0; c.air = false; c.airT = 0; c.ramp = null; c.loop = c.tube = null; c.cut = null; c.drift = c.driftT = 0;
  c.offT = c.stuckT = 0; c.revN = 0; c.aiRev = 0; c.dead = 0; c.handT = 0; c.handUp = false; c.inv = 2; c.steerH = 0; c.aiPlan = -1; if (c.carry) c.hand = .001; c.carry = null;
  if (repaired) { healCar(c, 100, true); c.stage = 0; c.wheelOff = -1; refreshVis(c); if (c.human) sfx.repair(); }
}
/* Rend des points de vie. full : voiture remise à neuf ; sinon (cadeau de réparation) les bosses et les rayures s'atténuent seulement, on garde les traces de la course. */
function healCar(c, amt, full) { if (!full) c.fixT = .6; c.hp = Math.min(100, c.hp + amt); const k = full ? 0 : .7; undent(c.vis, k); c.zone = c.zone.map(z => z * k); c.wing = c.hp < 60 ? 2 : c.hp < 84 ? 1 : 0; if (!k) { c.mud = 0; c.badWheel = Math.floor(Math.random() * 4); } }
function repairCar(c, amt) {
  const was = c.stage; healCar(c, amt); const st = c.hp < 24 ? 3 : c.hp < 48 ? 2 : c.hp < 72 ? 1 : 0;
  if (st < was) { c.stage = st; refreshVis(c); } return was > 1 && c.stage < 2;
}
/* Cadeau de réparation : 40 points de vie, et la carrosserie arrachée revient toujours. Voiture intacte : un peu d'énergie à la place. */
function openGift(c) {
  if (c.hp > 97) { c.gauge = Math.min(1, c.gauge + .25); say(c, 'giftGauge'); if (c.human) sfx.box(); return; }
  const back = repairCar(c, Math.max(40, 62 - c.hp)); say(c, c.hp > 97 ? 'giftNew' : back ? 'giftShell' : 'gift'); stats.gifts++; if (c.human) sfx.repair();
  puff(c.x, c.y + 34, c.z, 0x35d873, 12, 130, 5, .7, 190, 260); puff(c.x, c.y + 34, c.z, 0xffffff, 6, 110, 3.5, .6, 170, 260);
}
/* L'hôte (ou la partie locale) garde un cadeau dans chaque tiers de la piste ; il revient ailleurs dans ce tiers quelque temps après avoir été pris. */
function stepGifts(dt) {
  for (let s = 0; s < giftT.length; s++) {
    if (wrenches.some(w => w.s === s) || (giftT[s] -= dt) > 0) continue; giftT[s] = .1;
    const i = Math.floor((s + .1 + Math.random() * .8) / giftT.length * track.N) % track.N, lat = rnd(track.rd[i] * 1.1), x = track.sx[i] - track.tz[i] * lat, z = track.sz[i] + track.tx[i] * lat;
    if (badSpot(track, i, lat, x, z)) continue; const id = netId(), y = groundY(track, x, z, i); spawnWrench(x, z, id, y); wrenches[wrenches.length - 1].s = s; netEv('w', id, x, z, r1(y));
  }
}
/* Une voiture mise en miettes compte pour celle qui l'a touchée en dernier. */
function creditKo(c, lost) { c.kos++; if (!(lost && powMoment(c, lost))) say(c, 'ko'); criWin(c, lost); if (MODE === 'arena' && c.pl && !c.net) { c.score += 200; c.gauge = Math.min(1, c.gauge + .35); } }
function toss(c, nx, nz, push, up) {
  if (c.parked) return;
  c.tossT = simTime; c.flipA = null; c.flip = 0;
  c.vx += nx * push; c.vz += nz * push; c.vy = Math.max(c.vy, up); c.y = Math.max(c.y, 2); c.air = true;
  c.spin += rnd(10); c.tumbleRate = (Math.random() < .5 ? -1 : 1) * (7 + Math.random() * 5);
}
function breakCrate(p) {
  p.alive = false; dynGroup.remove(p.vis); if (p.kind === 'amphora') { shatter(p); return; } puff(p.x, p.y + 16, p.z, 0xc08a4c, 8, 160, 5, .5, 150, 600);
  for (let i = 0; i < 4; i++) { const m = boxMesh(30, 4, 9, lam(i % 2 ? 0xc08a4c : 0x8e5f2c), 0, 0, 0); m.castShadow = true; addDebris(m, p.x, p.y + 14, p.z, rnd(360), 200 + Math.random() * 220, rnd(360), 2.5); debris[debris.length - 1].flat = true; }
}
function explode(x, z, y, i, by) {
  y = y || 0;
  const R = 125; stats.booms++; crowdHit(2, x, z, .5); sfx.explode(); shake = Math.max(shake, .35);
  flash(x, y + 22, z, R * .72, 0xffc23d, .28); flash(x, y + 3, z, R * 1.15, 0xfff1c0, .38, true);
  puff(x, y + 16, z, 0xff8a1f, 12, 260, 15, .5, 170, 500); puff(x, y + 20, z, 0xffd24a, 8, 190, 11, .4, 230, 500); puff(x, y + 26, z, 0x5a5a62, 9, 110, 17, 1, 90, -60);
  scorchMark(x, z, R * .46, undefined, y, i); scorchMark(x + rnd(30), z + rnd(30), R * .26, undefined, y, i); dogScare(x, z, 380); knockBlocks(track, x, z, R * .55, 0, 0, 320, y);
  for (const c of cars) {
    if (c.dead > 0 || c.loop || Math.abs(c.y - y) > 110) continue; const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d > R) continue;
    const f = 1 - d / R; if (damageCar(c, 8 + 20 * f, x, z, by) && c.dead <= 0) toss(c, d > 1 ? dx / d : 1, d > 1 ? dz / d : 0, 120 + 420 * f, 250 + 270 * f);
  }
  for (const p of props) {
    if (!p.alive || Math.abs(p.y - y) > 110) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > R) continue; const f = 1 - d / R;
    if (p.kind === 'barrel') { p.alive = false; dynGroup.remove(p.vis); booms.push({ x: p.x, z: p.z, y: p.y, i: p.i, by, t: .12 + Math.random() * .1 }); }
    else if ((p.kind === 'crate' || p.kind === 'amphora') && f > .3) breakCrate(p);
    else { p.vx += (d > 1 ? dx / d : 1) * 460 * f; p.vz += (d > 1 ? dz / d : 0) * 460 * f; p.vy = 120 + 320 * f; }
  }
  for (const m of mines) if (!m.dead && Math.abs(m.y - y) < 80 && Math.hypot(m.x - x, m.z - z) < R * .8) { m.dead = true; booms.push({ x: m.x, z: m.z, y: m.y, i: m.i, t: .1 }); }
}

/* ---------- boost et objets ---------- */
/* Le boost vide la jauge : plus elle est pleine, plus l'accélération est forte et longue. */
function useBoost(c) {
  if (c.gauge < .12 || c.boost > 0 || c.loop || c.dead > 0 || c.cut || c.flat > 0) return false;
  const g = c.gauge; c.gauge = 0; c.boost = .4 + 1.5 * g; c.boostPow = 1.35 + .8 * g; stats.boosts++; sfx.nitro(c.human); return true;
}
function rollItem(rank) { let w = MODE === 'arena' ? ITEM_WA : ITEM_W[clamp(rank - 1, 0, 3)]; if (farcesOnly) w = [0, 0, 0, 0, 1, 0, 3, 3, rank > 1 ? 3 : 0]; let t = 0; for (const v of w) t += v; let r = Math.random() * t; for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return ITEMS[i]; } return 'recharge'; }
function spawnMissile(x, z, y, a, prog, owner, id) { const vis = makeMissileVis(owner.color.hex); dynGroup.add(vis); missiles.push({ id, x, z, y, a, prog, owner, life: 3.2, vis, smoke: 0 }); sfx.missile(); }
function spawnOil(x, z, id, y) { const vis = makeOilVis(44), q = trackLat(x, z, y || 0); y = floorY(track, x, z, q.i, y || 0); vis.position.set(x, y + 1.5, z); layOn(vis, track, x, z, q.i); dynGroup.add(vis); oils.push({ id, x, z, y, r: 44, life: 26, vis, i: q.i, lat: q.lat }); sfx.drop(); }
function spawnMine(x, z, id, y, by) { const vis = makeMineVis(), q = trackLat(x, z, y || 0); y = floorY(track, x, z, q.i, y || 0); vis.position.set(x, y, z); layOn(vis, track, x, z, q.i); dynGroup.add(vis); mines.push({ id, by, x, z, y, arm: .7, vis, i: q.i, lat: q.lat, dead: false }); sfx.drop(); }
function spawnWrench(x, z, id, y) { const vis = makeGiftVis(), q = trackLat(x, z, y || 0); y = y || 0; vis.position.set(x, y + 15, z); vis.rotation.y = x + z; dynGroup.add(vis); wrenches.push({ id, x, z, y, vis, i: q.i, lat: q.lat }); }
function shockAt(x, z, src, y) {
  y = y || 0; sfx.shock(); shake = Math.max(shake, .25); flash(x, y + 6, z, 300, 0x9fe8ff, .45, true); flash(x, y + 12, z, 200, 0xffffff, .3, true);
  knockBlocks(track, x, z, 130, 0, 0, 260, y);
  for (const o of cars) { if (o === src || o.dead > 0 || o.loop || Math.abs(o.y - y) > 140) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > 300) continue; const f = 1 - d / 300; if (damageCar(o, 5 + 12 * f, x, z, src) && o.dead <= 0) toss(o, dx / (d || 1), dz / (d || 1), 200 + 420 * f, 160 + 240 * f); }
  for (const p of props) { if (!p.alive || Math.abs(p.y - y) > 140) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 260) { const f = 1 - d / 260; p.vx += dx / (d || 1) * 500 * f; p.vz += dz / (d || 1) * 500 * f; p.vy = 150 + 250 * f; } }
}
function useItem(c) {
  const it = c.item, fx = Math.cos(c.a), fz = Math.sin(c.a), [bx, bz, by] = tubeLow(c, c.x - fx * 66, c.z - fz * 66), [mx, mz] = tubeLow(c, c.x + fx * 52, c.z + fz * 52), id = netId(); c.item = null; stats.items++;
  if (it === 'recharge') { c.gauge = 1; puff(c.x, c.y + 26, c.z, 0x4fd8ff, 10, 150, 5, .45, 140, 300); if (c.human) { sfx.full(); say(c, 'full'); } }
  else if (it === 'missile') { spawnMissile(mx, mz, c.y + 20, c.a, c.prog, c, id); netEv('m', id, mx, mz, c.y + 20, c.a, c.prog, c.id); }
  else if (it === 'oil') { spawnOil(bx, bz, id, by); netEv('o', id, bx, bz, r1(by)); }
  else if (it === 'mine') { spawnMine(bx, bz, id, by, c); netEv('n', id, bx, bz, r1(by)); }
  else if (it === 'shield') { c.shield = 7; sfx.shield(); }
  else if (it === 'shock') { shockAt(c.x, c.z, c, c.gy); netEv('s', c.x, c.z, c.id, r1(c.gy)); }
  else { const o = prankTarget(c); if (!o) { c.item = it; say(c, 'noTarget'); return; } stats.pranks++; prank(o, it, c); netEv('p', PRANKS.indexOf(it), o.id, c.id); say(c, 'sent'); }
}
/* ---------- farces de télécommande ----------
   jam : les commandes de la victime sont inversées ; battery : sa pile se vide ; hand : la main géante la prend et la repose plus loin derrière. Le bouclier protège de tout. */
const PRANKS = ['jam', 'battery', 'hand'], PRANK_T = { jam: 3.6, battery: 3.4 };
/* La victime : la voiture juste devant ; en tête (ou dans l'arène), la plus proche. */
function prankTarget(c) {
  let best = null, bd = 1e9; for (const o of cars) { if (o === c || o.dead > 0 || o.out || o.finished) continue; const k = (carKey(o) - carKey(c)) * track.L / track.N, d = Math.hypot(o.x - c.x, o.z - c.z), q = MODE === 'arena' ? d : k > 0 ? k : 1e6 + d; if (q < bd) { bd = q; best = o; } } return best;
}
function prank(o, it, by) {
  if (by) zap(by, o); if (inSight(o.x, o.z)) sfx.prank(it); if (o.net || o.dead > 0 || o.out) return; if (o.shield > 0) { o.shield = 0; sfx.shieldPop(); puff(o.x, o.y + 24, o.z, 0x9fe8ff, 10, 170, 6, .4, 80, 300); return; } if (o.inv > 0) return;
  if (by) { o.lastBy = by; o.lastByT = simTime; } say(o, 'p_' + it);
  if (it === 'jam') o.jam = PRANK_T.jam; else if (it === 'battery') { o.flat = PRANK_T.battery; o.gauge = 0; o.boost = 0; } else { o.handT = HAND_T; }      // l'ombre de la main d'abord, la main ensuite (stepHand)
}
/* Une onde radio part de l'antenne de la voiture qui fait la farce. */
function zap(a, b) { if (!inSight(a.x, a.z) && !inSight(b.x, b.z)) return; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, n = Math.min(26, Math.round(d / 34)); for (let i = 0; i <= n; i++) { const f = i / n; puff(a.x + dx * f + rnd(14), a.y + 60 + (b.y - a.y) * f + Math.sin(f * Math.PI) * 60, a.z + dz * f + rnd(14), i % 2 ? 0xb57bff : 0x9fe8ff, 1, 20, 6, .3 + .3 * f, 0, 0); } flash(b.x, b.y + 5, b.z, 90, 0xb57bff, .45, true); }
function slipOut(c) { if (c.oilImm > 0 || c.shield > 0 || c.inv > 0) return; c.spinOut = 1; c.spinDir = Math.random() < .5 ? -1 : 1; c.oilImm = 2.2; if (c.human) sfx.spin(); }

/* ---------- ordinateurs ---------- */
function aiWantsFire(c) {
  const fx = Math.cos(c.a), fz = Math.sin(c.a); let ahead = false, behind = false, near = false;
  for (const o of cars) {
    if (o === c || o.dead > 0) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), al = dx * fx + dz * fz;
    if (d < 520 && al > d * .82) ahead = true; if (d < 270 && al < -d * .6) behind = true; if (d < 230) near = true;
  }
  const late = c.aiItemT < -4, lead = c.rank === 1 && MODE !== 'arena';
  switch (c.item) {
    case 'recharge': return c.gauge < .5;
    case 'missile': return ahead || late;
    case 'oil': case 'mine': return behind || late;
    case 'shield': return true;
    case 'shock': return near || c.aiItemT < -6;
    case 'jam': case 'battery': { const o = prankTarget(c); return !!o && (late || (!lead && Math.hypot(o.x - c.x, o.z - c.z) < 1500)); }
    case 'hand': return !lead || late;
  }
  return false;
}
/* Ordinateur dans l'arène : il choisit une proie et fonce dessus, ramasse un objet ou une croix de réparation au passage. */
function aiArena(c, dt, go) {
  const Y = track.LY, dist = o => Math.hypot(o.x - c.x, o.z - c.z); let tx, tz, boost = false, throttle = go ? 1 : 0, hunt = false;
  if ((c.aiPick = (c.aiPick || 0) - dt) <= 0 || !c.aiT || c.aiT.out || c.aiT.dead > 0) { c.aiPick = 2.5 + Math.random() * 3; c.aiT = null; let b = 1e9; for (const o of cars) { if (o === c || o.dead > 0 || o.out) continue; const q = dist(o) + o.hp * 3 + rnd(700) + (o.pl ? { easy: 300, normal: 0, hard: -250 }[LEVEL] : 0); if (q < b) { b = q; c.aiT = o; } } }
  const T = c.aiT; let g = null; if (c.hp < 60) for (const w of wrenches) if (dist(w) < 900 && (!g || dist(w) < dist(g))) g = w;
  if (!g && !c.item && c.roul <= 0) for (const b of boxes) if (b.t <= 0 && dist(b) < 520 && (!g || dist(b) < dist(g))) g = b;
  if (g) { tx = g.x; tz = g.z; } else if (T) { const t = Math.min(.9, dist(T) / Math.max(320, Math.hypot(c.vx, c.vz)) * .7); tx = T.x + T.vx * t; tz = T.z + T.vz * t; hunt = true; } else { tx = Y.cx; tz = Y.cz; }
  if (Y.round) { tx = Y.cx + clamp(tx - Y.cx, 90 - Y.rx, Y.rx - 90); tz = Y.cz + clamp(tz - Y.cz, 90 - Y.rz, Y.rz - 90); }
  { const k = Y.round ? 1.16 : 1, dx = tx - Y.cx, dz = tz - Y.cz, r = Math.hypot(dx / (Y.rx - 90), dz / (Y.rz - 90)) / k; if (r > 1) { tx = Y.cx + dx / r; tz = Y.cz + dz / r; } }      // jamais dans le mur
  const D = Math.hypot(tx - c.x, tz - c.z); for (const b of track.bumpers) { const u = ((b.x - c.x) * (tx - c.x) + (b.z - c.z) * (tz - c.z)) / (D || 1), w = -(b.x - c.x) * (tz - c.z) / (D || 1) + (b.z - c.z) * (tx - c.x) / (D || 1), m = b.r + 46; if (u > 0 && u < Math.min(D, 240 + b.r * 2) && Math.abs(w) < m) { const s = w > 0 ? -1 : 1, q = m + 34 - Math.abs(w) + (b.statue ? 40 : 0), ax = (tx - c.x) / (D || 1), az = (tz - c.z) / (D || 1); tx = c.x + ax * u - az * s * q; tz = c.z + az * u + ax * s * q; break; } }
  const diff = wrapPi(Math.atan2(tz - c.z, tx - c.x) - wayOf(c)); let steer = clamp(diff * 3, -1, 1); if (Math.abs(diff) > 1.2 && D < 420) throttle *= .55;
  if (c.aiRev > 0) { c.aiRev -= dt; throttle = -.65; steer = -steer; } else if (go && c.stuckT > .7 && !c.air) { c.aiRev = .8; c.stuckT = 0; }
  if (hunt && go && Math.abs(diff) < .2 && D > 170 && D < 640 && c.gauge > .35 && Math.random() < dt * 3) boost = true;
  c.power = c.base * lvl().pow * AIK; let fire = false; if (go && c.item) { c.aiItemT -= dt; if (c.aiItemT <= 0) fire = aiWantsFire(c); }
  AIO.steer = steer; AIO.throttle = throttle; AIO.fire = fire; AIO.boost = boost; return AIO;
}
function aiControl(c, dt, go) {
  if (track.arena) return aiArena(c, dt, go);
  const tr = track, N = tr.N; let throttle = go ? 1 : 0, want = c.aiOff, boost = false, tgx, tgz;
  // à partir de 45 % de jauge, l'ordinateur choisit : garder son boost pour un raccourci (au plus un par tour), ou s'en servir en ligne droite
  if (c.gauge >= .45) { if (c.aiSave === null) c.aiSave = c.cutLap !== c.lap && Math.random() < lvl().save; else if (c.aiSave && (c.cutLap === c.lap || (c.gauge >= 1 && (c.aiFull = (c.aiFull || 0) + dt) > 4))) { c.aiSave = false; c.aiFull = 0; } } else if (!c.cut) c.aiSave = null;
  let plan = null, j = -1;
  if (c.cut) { plan = tr.cuts[c.cut.k]; j = c.cut.j + c.aiLook; c.aiPlan = -1; }
  else {
    if (c.aiPlan < 0 && c.aiSave && c.cutLap !== c.lap) for (const cu of tr.cuts) if (c.gauge >= cu.cost && (cu.iA - c.prog + N) % N < 45) { c.aiPlan = cu.k; break; }
    if (c.aiPlan >= 0) {                          // il vise l'entrée du raccourci, et garde ce cap tant qu'il n'y est pas entré
      const cu = tr.cuts[c.aiPlan], d = (cu.iA - c.prog + N) % N, past = (c.prog - cu.iA + N) % N;
      if (d >= 45 && (past > (cu.fly ? cu.j1 + 12 : cu.g0 + 25) || (tr.T && !cu.fly && past > cu.g0 - 4 && Math.hypot(cu.sx[Math.min(past, cu.M - 1)] - c.x, cu.sz[Math.min(past, cu.M - 1)] - c.z) > cu.half + 10))) { c.aiPlan = -1; c.cutLap = c.lap; } else { plan = cu; j = c.aiLook + (d < 45 ? -d : past) + 4; }
    }
  }
  if (plan && j >= 0) {
    if (j < plan.M) { tgx = plan.sx[j]; tgz = plan.sz[j]; } else { const q = (plan.iB + (j - plan.M) + 2) % N; tgx = tr.sx[q]; tgz = tr.sz[q]; }
  } else {
    if (!c.item && c.roul <= 0) for (const b of boxes) { if (b.t > 0) continue; const d = (b.i - c.prog + N) % N; if (d > 3 && d < 45 && Math.abs(b.lat - c.aiLat) < 85) { want = b.lat; break; } }
    if (c.hp < 50) for (const w of wrenches) { const d = (w.i - c.prog + N) % N; if (d > 3 && d < 45 && Math.abs(w.lat - c.aiLat) < 85) { want = w.lat; break; } }      // abîmé, il va chercher le cadeau s'il est à sa portée
    for (const list of [WX.obst, oils, mines]) for (const o of list) { const d = (o.i - c.prog + N) % N; if (d > 1 && d < 30 && Math.abs(o.lat - want) < 68) want = o.lat + (o.lat > 0 ? -92 : 92); }
    if (gstate === 'menu' && EGG.on) { const d = (EGG.i - c.prog + N) % N; if (d > 1 && d < 45 && Math.abs(EGG.lat - want) < 135) want = EGG.lat + (EGG.lat > 0 ? -140 : 140); }      // la voiture du fond de l'accueil est garée là
    let nearLoop = false;                         // looping en vue : il choisit une bonne fois d'y entrer ou de passer à côté
    for (const L of tr.loops) { const d = (L.i - c.prog + N * 1.5) % N - N / 2; if (d > 85 || d < -24) continue; nearLoop = true; if (c.aiVia === null) c.aiVia = Math.random() < .6; want = c.aiVia && d > -2 ? L.lat : L.bypass; }
    if (!nearLoop) c.aiVia = null;
    if (tr.disc) { const d = (tr.disc.i - c.prog + N * 1.5) % N - N / 2; if (d < 60 && d > -24) want = -118; }        // tourniquet : du côté qui tourne dans le bon sens
    if (tr.tide) want = aiTide(c, want); if (tr.LY.dog) want = aiDog(tr, c, want);
    if (tr.open[(c.prog + 20) % N] || tr.open[c.prog]) want *= .3;                                                     // sur le pont, il reste au milieu
    // il lui arrive de se rater : il sort large et mord dans le gravier
    if (go && (c.aiErr -= dt) < 0) { if (c.aiErr < -1.1 || nearLoop) c.aiErr = (9 + Math.random() * 14 * c.base) * lvl().err; else want = c.aiOff > 0 ? 400 : -400; }
    c.aiLat += (want - c.aiLat) * Math.min(1, dt * 4);
    const q = (c.prog + Math.round(c.aiLook * (1 + Math.max(0, Math.hypot(c.vx, c.vz) - 420) / 900))) % N, lim = c.aiErr < 0 ? tr.half[q] - 58 : Math.min(tr.rd[q] - 46, tr.pipe[q] > 0 ? tr.pr[q] * .43 : 999), lat = clamp(c.aiLat, -lim, lim);
    tgx = tr.sx[q] - tr.tz[q] * lat; tgz = tr.sz[q] + tr.tx[q] * lat;
  }
  const diff = c.tube ? 0 : wrapPi(Math.atan2(tgz - c.z, tgx - c.x) - wayOf(c));
  let steer = c.tube ? tubeSteer(c, tubeWish(c)) : clamp(diff * 3, -1, 1); if (Math.abs(diff) > 1.1) throttle *= .5;
  if (c.slick > .22 && !c.air && !c.tube && !c.cut && throttle > 0) { const v = tooFast(c, Math.hypot(c.vx, c.vz)); if (v > 1) throttle = v > 1.12 ? -.65 : 0; }      // sur sol glissant, il freine avant le virage
  if (c.aiRev > 0) { c.aiRev -= dt; throttle = -.65; steer = -steer; }
  else if (go && c.stuckT > .8 && !c.air) { c.aiRev = .75; c.stuckT = 0; c.revN++; }
  if (humanKey !== null) { const Q = lvl(); c.power = c.base * Q.pow * AIK * (tr.LY.ai || 1) * clamp(1 - (carKey(c) - humanKey) / N * 1.1, Q.lo, Q.hi); }   // élastique : la course reste serrée
  if (go && !c.cut && c.boost <= 0 && !c.air && c.gauge >= .45 && c.aiSave === false && !(tr.relief && (tr.open[(c.prog + 60) % N] || tr.open[(c.prog + 30) % N]))) { const f = (c.prog + 45) % N; if (tr.tx[c.prog] * tr.tx[f] + tr.tz[c.prog] * tr.tz[f] > .97 && Math.random() < dt * 1.5) boost = true; }
  let fire = false; if (go && c.item) { c.aiItemT -= dt; if (c.aiItemT <= 0) fire = aiWantsFire(c); }
  AIO.steer = steer; AIO.throttle = throttle; AIO.fire = fire; AIO.boost = boost; return AIO;
}

/* Aide au pilotage : un braquage (-1..1) qui remet la voiture dans l'axe de la piste et l'écarte doucement des bords.
   Le joueur garde la main : dès qu'il tourne, l'aide ne compte plus que pour une petite part. */
function assistSteer(c) {
  const tr = track; if (tr.arena) return 0; if (c.tube) return tubeSteer(c, tubeKeep(c)); let tx, tz, lat, half, goal = 0;
  if (c.cut) { const cu = tr.cuts[c.cut.k], i = c.cut.j, j = Math.min(cu.M - 1, i + 8); tx = cu.tx[j]; tz = cu.tz[j]; lat = -(c.x - cu.sx[i]) * cu.tz[i] + (c.z - cu.sz[i]) * cu.tx[i]; half = cu.half; }
  else { const i = c.prog, j = (i + 10) % tr.N; tx = tr.tx[j]; tz = tr.tz[j]; lat = -(c.x - tr.sx[i]) * tr.tz[i] + (c.z - tr.sz[i]) * tr.tx[i]; half = tr.rd[i];
    for (const L of tr.loops) { const d = (L.i - i + tr.N * 1.5) % tr.N - tr.N / 2; if (d < 45 && d > -24) goal = d > 0 && lat - L.lat < 62 ? L.lat : L.bypass; } }   // devant un looping : l'aide garde la voie choisie par le joueur
  const e = clamp((lat - goal) / (half - 46), -1.3, 1.3);
  return clamp(wrapPi(Math.atan2(tz, tx) - wayOf(c)) * 1.9 - e * e * e * 1.2, -1, 1);
}

/* ---------- turbo au dérapage ----------
   Tenir un virage serré à bonne vitesse fait glisser la voiture et charge un turbo ; il part quand on redresse. Trois niveaux : étincelles bleues, orange, violettes.
   Toucher un mur annule la charge.
   Pendant le dérapage, la voiture part de l'arrière et garde sa vitesse : c'est sa direction qui tourne vers le nez de la voiture, d'autant moins vite que le sol est meuble.
   SOIL.slide = à quelle vitesse (petit = grand angle), loss = vitesse perdue en travers, dig = creusement des sillons, clod et dust = couleurs projetées, n = quantité projetée, fog = épaisseur du nuage. */
const SOIL = {
  dirt: { slide: 3.5, loss: .55, dig: .13, clod: 0x7a5230, dust: 0xcfa878, n: 1, fog: .4, bumpy: 1, peb: .8, pc: 'dirt' }, sand: { slide: 2.9, loss: .7, dig: .19, clod: 0xdcb878, dust: 0xecd49c, n: 2.6, fog: .27, bumpy: .6, peb: .7, pc: 'sand' },
  gravel: { slide: 3.1, loss: .9, dig: .2, clod: 0xb9ab92, dust: 0xd9ccb2, n: 2.2, fog: .34, bumpy: 1.2, peb: 1.5, pc: 'stone' }, chips: { slide: 3.2, loss: .9, dig: .2, clod: 0xb87a3c, dust: 0xcfa878, n: 2.2, fog: .2, bumpy: 1.2, peb: 1.4, pc: 'chip' },
  neige: { slide: 2.7, loss: .5, dig: .16, clod: 0xeef3fa, dust: 0xf6f9fd, n: 2, fog: .22, bumpy: .5, peb: 0, pc: 'stone' },
  road: { slide: 5.2, loss: .5, dig: .16, hard: true, dust: 0xd8dade, n: .5, fog: .4, bumpy: 0 }, pipe: { slide: 5.2, loss: .5, dig: 0, hard: true, dust: 0xb9b6ae, n: .3, fog: .22, bumpy: 0 }, wood: { slide: 5, loss: .5, dig: 0, hard: true, dust: 0xd9c3a2, n: .35, fog: .34, bumpy: 0 }, slide: { slide: 4.4, loss: .3, dig: 0, hard: true, dust: 0xfff2c0, n: .2, fog: .3, bumpy: 0 },
  glace: { slide: 2.1, loss: .16, dig: 0, hard: true, clod: 0xf2f8fc, dust: 0xf6fbff, n: .9, fog: .3, bumpy: 0, clean: true, mark: 0xf4fafe }, acier: { slide: 4.2, loss: .35, dig: 0, hard: true, dust: 0xd8d2c8, n: .3, fog: .22, bumpy: 0, mark: 0x0c0b0a },
};
/* Sol mouillé : la terre colle et gicle, mais ne fait plus de poussière. */
function wetSoil(s) { if (s === SOIL.neige || s === SOIL.pipe) return s; if (!s.wet) { const d = h => h && (((h >> 16 & 255) * .62 | 0) << 16 | ((h >> 8 & 255) * .62 | 0) << 8 | (h & 255) * .62 | 0); s.wet = Object.assign({}, s, { clod: d(s.clod), dust: 0xd3dbe0, fog: s.fog * .22, sandy: s === SOIL.sand }); s.wet.wet = s.wet; } return s.wet; }
function soilOf(c) { const s = drySoil(c); return WX.w.wet > .5 ? wetSoil(s) : s; }
function drySoil(c) {
  const tr = track, park = tr.def.deco === 'park', s = tr.surf[c.prog], key = tr.def.key; if (tr.arena || c.onDeck) return SOIL[tr.def.soil] || SOIL.wood; if (!c.cut && tr.pipe[c.prog] > .5) return SOIL.pipe; if (!c.cut && tr.cave[c.prog]) return c.off > .5 || key === 'parking' ? SOIL.pipe : SOIL.dirt; if (WX.w.snow) return SOIL.neige; if (onStreet(tr, c.x, c.z) && Math.abs(c.y) < 30) return SOIL.road;
  if (tr.T && !(c.off > .5) && !c.cut && tr.tar[c.prog]) return SOIL.road; if (c.off > .5) return !park ? SOIL.gravel : s === SURF.sand ? SOIL.sand : SOIL.chips; if (!c.cut && s !== SURF.dirt) return s === SURF.sand ? SOIL.sand : s === SURF.slide ? SOIL.slide : key === 'parking' ? SOIL.road : SOIL.wood;
  return key === 'parking' ? SOIL.road : key === 'sand' ? SOIL.sand : SOIL.dirt;      // raccourcis
}
/* La carrosserie se salit en roulant, surtout en dérapage. */
function muddy(c, soil, sp, k, dt) { if (soil === SOIL.neige || soil.clean) c.mud = Math.max(0, c.mud - dt * .1); else if (soil.clod && sp > 120) { const w = soil.wet ? 3.2 : 1; if (c.mud < (soil.wet ? .82 : .6)) c.mud += dt * (.006 + .035 * k) * w; c.mudC = soil === SOIL.sand || soil.sandy ? 0xb99055 : soil.wet ? 0x573c25 : 0x6b4a2c; } }
/* Direction dans laquelle la voiture avance vraiment : en dérapage, ce n'est plus celle de son nez. */
function wayOf(c) { const k = c.drift ? .85 : clamp((c.slick - .2) * 1.3, 0, .75); return k > 0 && c.vx * c.vx + c.vz * c.vz > 22500 ? c.a + clamp(wrapPi(Math.atan2(c.vz, c.vx) - c.a), -1.3, 1.3) * k : c.a; }
/* Dans un virage pris vite, les roues projettent des gravillons vers l'extérieur ; sur le gravier du bord, encore plus. */
function gravelTurn(c, soil, sp, dt) {
  if (!soil.peb || sp < 190 || c.air) return; const sl = clamp(c.slipS || 0, -1, 1), k = clamp((Math.abs(c.steerV) - .25) * sp / 620 + Math.abs(sl) * 1.1 + c.off * .25, 0, 1); if (k < .08) return;
  throwGravel(c, soil, k, Math.abs(sl) > .12 ? Math.sign(sl) : -Math.sign(c.steerV || 1), dt);
}
/* Gerbes de terre ou de sable arrachées par les roues arrière : k = force, de 0 à 1. */
function roost(c, soil, k, dt) {
  if ((c.roostT = (c.roostT || 0) - dt) > 0 || !inSight(c.x, c.z)) return; c.roostT = c.human ? .016 : .032; const fx = Math.cos(c.a), fz = Math.sin(c.a), sl = clamp(c.slipS || 0, -1, 1), sp = Math.hypot(c.vx, c.vz), ux = sp > 30 ? c.vx / sp : fx, uz = sp > 30 ? c.vz / sp : fz;
  for (const s of [-1, 1]) {
    const x = c.x - fx * 33 - fz * 29 * s, z = c.z - fz * 33 + fx * 29 * s, y = c.gy + 5, out = sl * 170;      // la terre part vers l'arrière et vers l'extérieur du virage
    if (soil.clod) for (let q = k * soil.n * .8; Math.random() < q; q--) { const b = 70 + Math.random() * 190 * k; clod(x, y, z, c.vx * .35 - fx * b - fz * out + rnd(110), 90 + Math.random() * 230 * k, c.vz * .35 - fz * b + fx * out + rnd(110), 1 + Math.random() * Math.random() * 3.6, .7, soil.clod); }
    if (Math.random() < k * .42) { puff(x, y + 3, z, soil.dust, 1, 34, (soil.hard ? 9 : 13) * (.7 + .5 * k), soil.hard ? .5 : .6, 40 + 40 * k, 20, soil.fog * (.6 + .4 * k)); const p = puffs[puffs.length - 1]; p.vx += c.vx * .12 - fz * out * 1.1 - ux * 20; p.vz += c.vz * .12 + fx * out * 1.1 - uz * 20; }
  }
}
const DRIFT = [{ t: .55, col: 0x4fd8ff, dur: .5, pow: 1.5 }, { t: 1.15, col: 0xff9a2a, dur: .85, pow: 1.75 }, { t: 1.9, col: 0xb57bff, dur: 1.25, pow: 2 }];
function driftLevel(c) { let l = -1; for (let k = 0; k < 3; k++) if (c.driftT >= DRIFT[k].t) l = k; return l; }
function stepDrift(c, dt, steer, sp, go) {
  const want = go && Math.abs(steer) > (c.drift ? .3 : .52) && sp > (c.drift ? 200 : 255) && c.spinOut <= 0 && (!c.drift || steer * c.drift > 0);
  c.hardT = want ? (c.hardT || 0) + dt : 0; const hard = want && (c.drift || c.hardT > .2 + .16 * c.pace);      // une petite correction en ligne droite ne déclenche pas de dérapage : il faut tenir le virage
  if (hard && c.wallCd <= 0) {
    c.driftOff = 0; if (!c.drift) { c.drift = Math.sign(steer); if (c.human) sfx.slide(); } const was = driftLevel(c); c.driftT += dt * (.55 + .45 * Math.min(1, Math.abs(steer) / .85)); const now = driftLevel(c); if (now > was && c.human) sfx.drift(now);
    if (now >= 0 && Math.random() < dt * 55) { const s = c.drift > 0 ? -1 : 1, fx = Math.cos(c.a), fz = Math.sin(c.a); puff(c.x - fx * 32 - fz * 28 * s, c.gy + 6, c.z - fz * 32 + fx * 28 * s, DRIFT[now].col, 2, 90, 4.5, .28, 110, 420); }
  } else if (c.drift) {
    if (c.wallCd > 0) { c.drift = c.driftT = 0; return; }
    if ((c.driftOff += dt) > .13) { const l = driftLevel(c); if (l >= 0 && sp > 200) { c.boost = Math.max(c.boost, DRIFT[l].dur); c.boostPow = Math.max(c.boostPow, DRIFT[l].pow); stats.drifts++; if (l > 0) figure(c, 'drift' + l); if (c.human) sfx.nitro(false); } c.drift = c.driftT = 0; c.align = .32; }
  } else c.driftT = 0;
}
/* ---------- une voiture, un pas de simulation ---------- */
const PACE = .4;                                  // élan maximal : +40 % de vitesse de pointe au bout d'environ 2,5 s de ligne droite
/* Aspiration : juste derrière une autre voiture, on roule un peu plus vite et la jauge se remplit mieux. */
function slipstream(c, dt, sp, fx, fz) {
  let on = false; if (sp > 300 && c.off < .3) for (const o of cars) { if (o === c || o.dead > 0 || o.loop) continue; const dx = o.x - c.x, dz = o.z - c.z, u = dx * fx + dz * fz; if (u > 70 && u < 520 && Math.abs(-dx * fz + dz * fx) < 46 && Math.abs(o.y - c.y) < 50 && o.vx * fx + o.vz * fz > 220) { on = true; break; } }
  c.tow = clamp(c.tow + dt * (on ? 1.8 : -2.4), 0, 1); if (c.tow >= 1 && on && !(c.towN > simTime - 7 && c.towN <= simTime)) { c.towN = simTime; stats.tows++; if (c.human) sfx.whoosh(); }
}
const LPO = {};
/* Dans le looping : la voiture suit la bande, essieux posés dessus. On ne s'y double pas : celle de derrière reste derrière. */
function stepLoop(c, dt) {
  const l = c.loop, L = l.L; let adv = l.v * dt / loopPace(L, l.th);
  for (const o of cars) {
    if (o === c || !o.loop || o.loop.L !== L || o.dead > 0) continue; const gap = (o.loop.th - l.th) * L.R; if (gap < 0 || (gap === 0 && o.id > c.id)) continue;
    if (gap < 2 * CAR_HL + 8) { if (l.v > o.loop.v) { const dv = l.v - o.loop.v; l.v = o.loop.v - dv * .2; if (!o.net) o.loop.v += dv * .5; } if (gap < 2 * CAR_HL + 2) adv = 0; }
  }
  l.th += adv; l.v = Math.max(300, l.v);
  if (l.th >= TAU + (CAR_HL + 1) / L.R) {
    loopPoint(L, l.th, 0, _lp); c.x = _lp.x; c.z = _lp.z; c.y = c.gy = 0; c.vy = 0; c.gy0 = null; c.vg = 0; c.air = false; c.a = L.a; c.vx = L.ca * l.v * 1.08; c.vz = L.sa * l.v * 1.08; c.boost = Math.max(c.boost, .8); c.boostPow = Math.max(c.boostPow, 1.9); c.loop = null; c.pitchV = 0; c.rollV = 0; figure(c, 'loop'); return;
  }
  loopPose(L, l.th, l.w0 * Math.max(0, 1 - Math.max(0, l.th) / 1.2), LPO); c.x = LPO.x; c.y = LPO.y; c.z = LPO.z; c.a = L.a; const k = Math.cos(clamp(l.th, 0, TAU)); c.vx = L.ca * l.v * k; c.vz = L.sa * l.v * k;
}
/* À l'approche d'un looping, la voiture est guidée dans la voie d'entrée ou poussée vers la voie d'à côté, comme par un entonnoir : elle n'est jamais à cheval sur la bande. */
function loopApproach(c, dt) {
  for (const L of track.loops) {
    const dx = c.x - L.x, dz = c.z - L.z, u = dx * L.ca + dz * L.sa, w = -dx * L.sa + dz * L.ca, va = c.vx * L.ca + c.vz * L.sa, u0 = -CAR_HL - 1, da = wrapPi(L.a - c.a), out = L.hw + 3 + CAR_HW + 3;
    if (u < -340 || u > u0 + 30 || va < 15 || Math.abs(da) > 1.1 || w < -out || w > out) continue;
    const enter = w < L.hw + 14, room = L.hw - CAR_HW - 2, goal = enter ? clamp(w, -room, room) : out, allow = .34 * Math.max(0, u0 - u), off = w - goal, over = Math.abs(off) - allow;
    if (over > 0) {
      const g = off < 0 ? 1 : -1, sh = Math.min(over, Math.max(1.2, va * dt * .6)) * g; c.x -= L.sa * sh; c.z += L.ca * sh;
      const vl = (-c.vx * L.sa + c.vz * L.ca) * g, need = Math.min(va * .34, 220); if (vl < need) { const k = (need - vl) * Math.min(1, dt * 14) * g; c.vx -= L.sa * k; c.vz += L.ca * k; }
    }
    if (enter && u > u0 - 150) { c.a += da * Math.min(1, dt * (u > u0 - 60 ? 16 : 6)); c.spin *= Math.exp(-10 * dt); }
    if (enter && u >= u0 && Math.abs(off) < 3 && Math.abs(da) < .3) { c.loop = { L, th: u / L.R, v: Math.max(va, 430), w0: goal }; c.a = L.a; c.spinOut = 0; c.spin = 0; c.rollV = 0; stats.loops++; if (c.human) sfx.loop(); return; }
  }
}
function land(c, hit) {
  const v = Math.min(hit === undefined ? -c.vy : hit, tubeFlying(c) ? 260 : 1e9); airLand(c); c.vy = 0; c.air = false; c.tumbleRate = 0; c.spin *= .4;
  if (v > 200) wearCar(c, Math.min(3.2, (v - 160) * .008), v > 330 ? 1 : 0);
  if (v > 150) { c.susV = -Math.min(v, 520) * .45 * (1 - .4 * c.uS); puff(c.x, c.gy + 4, c.z, dustOf(c), 8, 120, 8, .5, 40, 100); if (c.human) { sfx.land(); shake = Math.max(shake, .14); } const top = (track.relief ? 760 : 560) * (1 + .35 * c.uS); if (v > top) damageCar(c, 2 + (v - top) * .02); }
}
/* Couleur de la poussière selon le sol. */
function dustOf(c) { const s = track.surf[c.prog]; return track.T && track.tar[c.prog] && !(c.off > .5) && !c.cut ? 0xd2cfc8 : !track.relief || s === SURF.dirt || track.def.key === 'parking' ? track.def.theme.dust : s === SURF.sand ? 0xecd49c : s === SURF.wood ? 0xd9c3a2 : 0xfff2c0; }
/* Le sol sous la voiture, sur un circuit en relief : hauteur (GND.y), pente dans l'axe de la voiture et dévers, d'après ses quatre roues. off : elle est passée par-dessus un bord ouvert. */
const GND = { y: 0, pitch: 0, roll: 0, off: false };
/* Planche en hauteur sous la voiture : chaque essieu est à sa propre hauteur. Au bout de la planche, l'essieu avant déjà dans le vide prolonge la pente. */
const DCK = { y: 0, pitch: 0 };
function deckUnder(c) {
  DCK.y = DCK.pitch = 0; const tr = track; if (!tr.decks || !tr.decks.length) return false; const ca = Math.cos(c.a) * AXLE, sa = Math.sin(c.a) * AXLE, m = deckY(tr, c.x, c.z, c.y); let f = deckY(tr, c.x + ca, c.z + sa, c.y + 20), r = deckY(tr, c.x - ca, c.z - sa, c.y + 20);
  if (!m && (f > 24 || r > 24 || !f)) return false; if (!f && m > 20) f = 2 * m - r; if (!r && m > 20) r = 2 * m - f; DCK.y = m ? Math.max(m - 3, (f + r) / 2) : (f + r) / 2; DCK.pitch = Math.atan2(f - r, 2 * AXLE); return true;
}
/* Hauteur du sol ou de la planche, pour les objets. */
function floorY(tr, x, z, i, y) { const g = groundY(tr, x, z, i), d = tr.decks && tr.decks.length ? deckY(tr, x, z, y === undefined ? 0 : y) : 0; return d > 0 ? Math.max(g, d) : g; }
function groundUnder(c) {
  c.onDeck = false; soilUnder(c); const r = c.y < GND.y + 70 ? onRamp(c) : null; c.ramp = r; if (r) { c.rampA = RMP.pitch; if (RMP.gh > 0) { GND.y += RMP.gh; GND.pitch = RMP.pitch + (track.T ? GND.pitch : 0); GND.roll = 0; } }
}
/* Sur un raccourci de colline : le terrain lui-même, ou les planches posées dessus. */
function cutUnder(c, tr, ca, sa) {
  if (deckUnder(c) && DCK.y > landY(tr, c.x, c.z) - 2) { GND.y = DCK.y; GND.pitch = DCK.pitch; GND.roll = 0; GND.off = false; c.onDeck = true; return; } const at = (u, w) => landY(tr, c.x + ca * u - sa * w, c.z + sa * u + ca * w), f = at(AXLE, 0), r = at(-AXLE, 0), R = at(0, 30), L = at(0, -30); GND.off = false; GND.y = (f + r) / 2; GND.pitch = Math.atan2(f - r, 2 * AXLE); GND.roll = Math.atan2(L - R, 60);
}
function soilUnder(c) {
  const tr = track, ca = Math.cos(c.a), sa = Math.sin(c.a); if (!tr.relief) { humpUnder(c, tr, ca, sa); return; } if (tr.T && c.cut) { cutUnder(c, tr, ca, sa); return; } const i = c.cut ? nearestOn(tr, c.x, c.z, c.gy || 0).i : c.prog; if (deckUnder(c) && DCK.y > groundY(tr, c.x, c.z, i) - 2) { GND.y = DCK.y; GND.pitch = DCK.pitch; GND.roll = 0; GND.off = false; c.onDeck = true; return; } GND.y = groundY(tr, c.x, c.z, i); GND.off = !c.cut && tr.open[GP.i] === 1 && Math.abs(GP.lat) > tr.half[GP.i] + 8; GND.pitch = GND.roll = 0; if (c.cut && GND.y < 1) return;
  if (GND.off) { GND.y = landY(tr, c.x, c.z); return; } const lim = tr.half[GP.i] + 7, at = (u, w) => { const x = c.x + ca * u - sa * w, z = c.z + sa * u + ca * w, y = groundY(tr, x, z, GP.i); return Math.abs(GP.lat) > lim ? GND.y : y; };
  const f = at(AXLE, 0), r = at(-AXLE, 0), R = at(0, 30), L = at(0, -30); GND.y = (f + r) / 2; GND.pitch = Math.atan2(f - r, 2 * AXLE); GND.roll = Math.atan2(L - R, 60);
}
/* Le sol de l'arène : plat, sauf sur les bosses. Les quatre roues donnent la pente et le dévers, quel que soit le sens où on les prend. */
function humpUnder(c, tr, ca, sa) {
  GND.y = GND.pitch = GND.roll = 0; GND.off = false; if (!tr.humps.some(b => (b.x - c.x) ** 2 + (b.z - c.z) ** 2 < (b.R + 45) ** 2)) return;
  const at = (u, w) => humpY(tr, c.x + ca * u - sa * w, c.z + sa * u + ca * w), f = at(AXLE, 0), r = at(-AXLE, 0), R = at(0, 30), L = at(0, -30); GND.y = (f + r) / 2; GND.pitch = Math.atan2(f - r, 2 * AXLE); GND.roll = Math.atan2(L - R, 60);
}
/* Mouvement vertical en relief : tant que la voiture touche le sol, elle en suit la pente ; si le sol descend plus vite que la chute, elle décolle. */
function stepVertical(c, dt) {
  const was = c.ramp, up = c.air; groundUnder(c);
  if (was && !c.ramp && !up) {                  // on quitte un tremplin en bois par le haut : on décolle
    const va = c.vx * was.ca + c.vz * was.sa; if ((c.x - was.x) * was.ca + (c.z - was.z) * was.sa > was.len && va > 120) { c.vy = va * was.h / was.len * 1.2 + 55; c.y = Math.max(c.y, was.h + (was.y || 0)); c.gy0 = null; c.air = c.jumped = true; c.airT = 0; stats.jumps++; if (c.human) sfx.jump(); }
  }
  const g = GND.y, vg = c.gy0 === null ? 0 : clamp((g - c.gy0) / dt, -800, 800), step = c.gy0 === null ? 0 : g - c.gy0; c.gy0 = c.gy = g;
  if (track.humps.length) {                     // bosse de terre : l'élan pris dans la montée fait décoller la voiture juste avant le sommet
    c.climb = up || g < 2 ? 0 : Math.max(vg, c.climb || 0); if (!up && g > 12 && c.climb > 62 && vg < c.climb * .74) { c.vy = Math.min(430, c.climb * 1.3 + 75); c.vg = c.climb = 0; c.y = Math.max(c.y, g) + 1; c.air = c.jumped = true; c.airT = 0; stats.jumps++; if (c.human) sfx.jump(); }
  }
  c.vy -= track.grav * dt; const ny = c.y + c.vy * dt;
  if (ny <= g + (c.air ? 0 : .5) && step > -16) {
    const hit = vg - c.vy; c.y = g - c.y > 16 && !c.air ? Math.min(g, c.y + 420 * dt) : g; if (c.air) { if (c.airT > .12) land(c, hit); c.vg = Math.max(-300, Math.min(vg, 60)); } c.vg += (vg - c.vg) * .25; c.vy = Math.min(c.vg, 330); c.air = false; c.airT = 0;
  } else { c.y = Math.max(ny, g); if (c.y > g + 3) { if (!c.air) { c.air = true; c.airT = 0; } } if (c.air) { c.airT += dt; if (c.airT > .3 && !c.jumped) { c.jumped = true; stats.jumps++; if (c.human) sfx.jump(); } } }
  if (!c.cut && track.pipe[c.prog] > .4) { const R = track.pr[c.prog], a = Math.min(Math.abs(GP.lat), R - 4), top = track.sy[c.prog] + R + Math.sqrt(R * R - a * a) - 30; if (c.y > top) { c.y = top; if (c.vy > 0) c.vy *= -.25; } }      // le plafond du tuyau
  if (!c.cut && track.cave[c.prog]) { const top = track.sy[c.prog] + caveRoof(track, caveOf(track, c.prog), c.prog) - 44; if (c.y > top) { c.y = top; if (c.vy > 0) c.vy *= -.25; } }      // celui du souterrain
  if (!c.air) c.jumped = false; c.pitchG = GND.pitch; c.rollG = GND.roll; c.slope = c.air ? 0 : Math.sin(GND.pitch);
}
/* Contre un mur : la voiture garde sa vitesse le long du mur et son nez se remet dans l'axe. De face, elle rebondit et se retourne vers la piste. */
function wallBounce(c, nx, nz, px, pz) {
  const vn = -(c.vx * nx + c.vz * nz); if (vn <= 0) return 0; const sp = Math.hypot(c.vx, c.vz), front = clamp(vn / (sp || 1) * 1.6 - .6, 0, 1);      // front : 0 = en frôlant, 1 = de face
  const k = 1.06 + (.3 + (track.LY.bounce || 0)) * front; c.vx += nx * vn * k; c.vz += nz * vn * k; const s = 1 - .03 * front; c.vx *= s; c.vz *= s;
  let tx = -nz, tz = nx; const i = c.prog, d0 = tx * track.tx[i] + tz * track.tz[i]; if (c.cut ? tx * c.vx + tz * c.vz < 0 : d0 < 0) { tx = -tx; tz = -tz; }
  const da = wrapPi(Math.atan2(tz, tx) - c.a); if (Math.abs(da) < 2.4) { c.a += da * (.05 + .05 * (1 - front)); c.spin *= .9; } return vn;
}
/* Points du contour de la voiture testés contre le bord de la piste (dans son repère : avant, côté). */
const RIM = [[44, 35], [44, -35], [-44, 35], [-44, -35], [0, 35], [0, -35], [47, 15], [47, -15], [-47, 21], [-47, -21]];
function wallCollide(c) {
  const tr = track; let hitV = 0, hx = 0, hz = 0, hnx = 0, hnz = 0;
  const note = (v, px, pz, nx, nz) => { if (v > hitV) { hitV = v; hx = px; hz = pz; hnx = nx; hnz = nz; } };
  const mid = trackHit(tr, c.x, c.z, tr.relief && !c.cut ? c.prog : undefined, c.gy), near = mid.mi, m0 = mid.m, lost = tr.relief && mid.m > 0, bare = lost || (tr.open[near] === 1 && mid.cut < 0);   // lost : déjà passée par-dessus le bord
  if (lost && !c.air && c.y < landY(tr, c.x, c.z) + 6) GND.off = true;   // bare : pas de bord ici, on peut tomber
  const wedge = m0 > -33 && mid.mainM < 30 && !bare && !c.air && Math.hypot(c.vx, c.vz) < 260;      // à cheval sur la pointe entre la piste et un raccourci (sinon le centre n'est jamais si près du bord) : seule la piste compte, on y glisse en douceur
  const hy = wedge ? 999 : tr.relief && !c.cut && !(mid.cut >= 0 && tr.cuts[mid.cut].deck) && (tr.surf[near] === SURF.wood || tr.surf[near] === SURF.slide) ? 99 : c.gy;     // sur le bois et le toboggan, la rambarde sépare toujours la piste du raccourci voisin
  if (mid.m > -64 && !bare) for (let pass = 0; pass < 3; pass++) {      // on corrige d'abord le point le plus enfoncé, puis on revérifie
    const ca = Math.cos(c.a), sa = Math.sin(c.a); let over = .02, nx = 0, nz = 0, bx = 0, bz = 0;
    for (const q of RIM) {
      const px = c.x + ca * q[0] - sa * q[1], pz = c.z + sa * q[0] + ca * q[1], h = trackHit(tr, px, pz, near, hy); if (h.m - 1 <= over || h.d < .01) continue;
      over = h.m - 1; nx = (h.x - px) / h.d; nz = (h.z - pz) / h.d; bx = px; bz = pz;
    }
    if (over <= .02) break; if (wedge) { over = Math.min(over, 3); pass = 3; } else if (tr.relief && c.air && over > 10) { over = 10; pass = 3; }     // elle arrive en vol par-dessus un bord : poussée en douceur, jamais d'un coup
    c.x += nx * over; c.z += nz * over; note(wallBounce(c, nx, nz, bx + nx * over, bz + nz * over), bx, bz, -nx, -nz);
  }
  carBox(c, BA);
  const fixed = b => { if (Math.abs(b.x - c.x) + Math.abs(b.z - c.z) > 90 + b.hl * 1.5 || !boxHit(BA, b)) return false; let nx = -OV.nx, nz = -OV.nz; const w = wedge ? (nx * lx + nz * lz) / ld : 0; if (w < 0) { nx -= lx / ld * w; nz -= lz / ld * w; }      // sur une pointe, on ne repousse jamais du côté opposé à la piste
    const d = Math.min(OV.d, 9), px = OV.px, pz = OV.pz; c.x += nx * d; c.z += nz * d; BA.x = c.x; BA.z = c.z; note(wallBounce(c, nx, nz, px, pz), px, pz, -nx, -nz); return true; };
  let tip = wedge; const lx = tr.sx[near] - c.x, lz = tr.sz[near] - c.z, ld = Math.hypot(lx, lz) || 1;
  if (m0 > -90 && !bare) for (const b of tr.ends) { if (Math.abs(b.y - c.gy) > 40 || c.y > b.y + 44) continue; BC.x = b.x; BC.z = b.z; BC.c = Math.cos(b.a); BC.s = Math.sin(b.a); BC.hl = b.len / 2 - 1; BC.hw = 5.5; if (fixed(BC)) { tip = true; if (c.auto && c.aiPlan >= 0) { c.aiPlan = -1; c.cutLap = c.lap; } } }      // un ordi qui rate l'entrée du raccourci n'insiste pas
  if (tip && !bare && !c.air && Math.hypot(c.vx, c.vz) < 150) {     // coincée sur une pointe : elle glisse vers la piste et se remet dans l'axe, au lieu de rester bloquée
    const t = Math.atan2(tr.tz[near], tr.tx[near]); c.x += lx / ld * 190 * STEP; c.z += lz / ld * 190 * STEP; c.a += clamp(wrapPi(t - c.a), -1, 1) * 3 * STEP; carBox(c, BA);
  }
  for (const s of tr.solids) if (!(tr.T && Math.abs(c.gy - s.y0) > 150) && !(s.top && c.y > s.top - 4) && !(s.from && (c.x - s.x) * s.c + (c.z - s.z) * s.s < 30)) fixed(s);              // même en l'air : sinon une voiture soufflée par une explosion retombe coincée derrière le garde-corps
  for (const r of tr.ramps) {                     // l'arrière d'un tremplin est un mur ; ses côtés écartent en douceur la voiture qui passe trop près
    const u = (c.x - r.x) * r.ca + (c.z - r.z) * r.sa; if (r.soft && u > -80 && u < r.len + 44 && c.y - r.y < r.h && !c.ramp) { const w = -(c.x - r.x) * r.sa + (c.z - r.z) * r.ca, o = r.w / 2 + 38 - Math.abs(w); if (Math.abs(w) > r.w / 2 - 6 && o > 0) { const q = Math.min(o, 340 * STEP) * Math.sign(w); c.x -= r.sa * q; c.z += r.ca * q; } }
    if (u < r.len + 12 || u > r.len + 80 || c.y - r.y > r.h * .6) continue;
    BC.x = r.x + r.ca * (r.len - 7); BC.z = r.z + r.sa * (r.len - 7); BC.c = r.ca; BC.s = r.sa; BC.hl = 7; BC.hw = r.w / 2; fixed(BC);
  }
  if (hitV > 170 && c.y - c.gy < 30 && c.wallCd <= 0) {
    c.wallCd = .18; c.cleanT = 0; c.pace *= .55;                // on a touché un mur : la jauge de boost repasse à sa vitesse de recharge normale
    puff(hx, c.y + 12, hz, 0xffffff, 4, 120, 3, .3, 100, 500);
    if (hitV > 225) { if (!damageCar(c, 2 + (hitV - 225) * .042, hx, hz) && c.dead <= 0) puff(hx, c.y + 14, hz, 0xffd24a, 4, 160, 2.6, .3, 120, 700); if (hitV > 300) knockBlocks(tr, hx, hz, 30, hnx, hnz, hitV, c.gy); if (c.human) { tr.LY.bounce ? sfx.gomme() : sfx.crash(); shake = Math.max(shake, .16); } }
    else { if (c.inv <= 0 && c.shield <= 0) { showHit(c, hx, hz, .02); wearCar(c, 1); } if (c.human) sfx.bump(); }
  }
}
/* Tremplin sous la voiture : chaque essieu est à sa propre hauteur, la caisse suit la pente. Retourne le tremplin (ou null) et note la hauteur dans RMP. */
const RMP = { gh: 0, pitch: 0 };
function onRamp(c) {
  RMP.gh = RMP.pitch = 0;
  for (const r of track.ramps) {
    const dx = c.x - r.x, dz = c.z - r.z, u = dx * r.ca + dz * r.sa, w = -dx * r.sa + dz * r.ca, f = Math.cos(c.a) * r.ca + Math.sin(c.a) * r.sa, e = AXLE * Math.abs(f);
    if (u < -e || u > r.len || Math.abs(w) > r.w / 2) continue;
    const h = v => Math.max(0, v) * r.h / r.len, hf = h(u + e), hr = h(u - e); RMP.gh = (hf + hr) / 2; RMP.pitch = Math.atan2(hf - hr, 2 * AXLE) * (f < 0 ? -1 : 1); return r;
  }
  return null;
}
/* Dans l'arène, il n'y a pas de tour : on note seulement où est la voiture, et on la libère si elle est coincée. */
function arenaProgress(c, dt, go) {
  nearestOn(track, c.x, c.z); c.prog = NEAR.i; c.cut = null; if (!go || c.out) return; if (Math.hypot(c.vx, c.vz) < 40 && !c.air) c.stuckT += dt; else c.stuckT = 0; if (Math.hypot(c.x - (c.ax || 0), c.z - (c.az || 0)) > 120) { c.ax = c.x; c.az = c.z; c.runT = 0; } else if (c.auto) c.runT += dt;
  if (c.stuckT > 3 || (c.auto && c.runT > 4.5)) { c.stuckT = c.runT = 0; pickUp(c, false); }
}
function trackProgress(c, dt, go) {
  if (track.arena) return arenaProgress(c, dt, go);
  const tr = track, N = tr.N; let np = -1; if (!tr.relief) GND.off = false;
  if (c.cut) {                                   // sur un raccourci : la progression avance de l'entrée vers la sortie
    const cu = tr.cuts[c.cut.k]; let b = 1e18, bj = c.cut.j;
    for (let k = -5; k <= 14; k++) { const j = c.cut.j + k; if (j < 0 || j >= cu.M) continue; const dx = cu.sx[j] - c.x, dz = cu.sz[j] - c.z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    c.cut.j = bj; np = (cu.iA + Math.round(bj / (cu.M - 1) * ((cu.iB - cu.iA + N) % N))) % N;
  } else {
    let b = 1e18, bj = 0;
    for (let k = -6; k <= 28; k++) { const j = ((c.prog + k) % N + N) % N, dx = tr.sx[j] - c.x, dz = tr.sz[j] - c.z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } }
    if (Math.sqrt(b) < (tr.pipe[bj] > 0 ? Math.max(tr.half[bj], tr.pr[bj] + 20) : tr.half[bj]) + 30) np = bj; else if (!c.loop) c.offT += dt;
  }
  if (np >= 0) { if (np < c.prog - N / 2) c.lap++; else if (np > c.prog + N / 2) c.lap--; c.prog = np; c.offT = 0; }
  const sp = Math.hypot(c.vx, c.vz);
  if (go && sp < (c.auto ? 48 : 60) && !c.loop) c.stuckT += dt; else c.stuckT = 0; if (sp > 220) c.revN = 0;
  if (c.offT > 2 || (c.auto && c.revN >= 3) || (tr.relief && GND.off && !c.air && c.y < landY(tr, c.x, c.z) + 6)) { if (c.offT <= 2 && GND.off) { stats.falls++; say(c, 'fall'); } pickUp(c, false); return; }
  if (c.auto && go && !c.loop && !c.air) { const k = carKey(c); if (!(Math.abs(k - (c.runK || 0)) < 9)) { c.runK = k; c.runT = 0; } else if ((c.runT = (c.runT || 0) + dt) > 3.2) { c.runT = 0; c.aiPlan = -1; pickUp(c, false); return; } }      // elle n'avance plus depuis 3 s (pointe, coin) : la main la reprend
  wrongWay(c, dt, sp);
  if (gstate === 'race' && !c.finished) {
    if (c.lap > c.lapMax) { c.lapMax = c.lap; const t = raceTime - c.lapT0; c.lapT0 = raceTime; c.laps.push(t); if (MODE === 'time' && c.human) ghostLap(c, t); }
    if (c.lap === LAPS && MODE !== 'elim' && !c.lastLapSaid) { c.lastLapSaid = true; say(c, 'lastLap'); if (c.human) sfx.lastLap(); }
    if (c.lap > LAPS) { c.finished = true; c.time = raceTime; if (c.human) sfx.finish(); say(c, 'finish'); c.auto = true; c.jam = 0; c.power = c.base = Math.min(c.base, .8); }
  }
}
/* À contresens depuis un moment ? wrongT > .6 affiche la flèche « demi-tour » ; wrongA = angle à rattraper (positif : tourner à droite). */
function wrongWay(c, dt, sp) {
  const tr = track, cu = c.cut && tr.cuts[c.cut.k], j = cu ? Math.min(c.cut.j, cu.M - 2) : 0; let tx = tr.tx[c.prog], tz = tr.tz[c.prog]; if (cu) { tx = cu.sx[j + 1] - cu.sx[j]; tz = cu.sz[j + 1] - cu.sz[j]; }
  const d = wrapPi(Math.atan2(tz, tx) - c.a), bad = gstate === 'race' && !c.finished && !c.auto && !c.air && !c.loop && c.spinOut <= 0 && Math.abs(d) > (c.wrongT > .6 ? 1.35 : 1.9), was = c.wrongT;
  c.wrongT = bad ? Math.min(9, c.wrongT + dt) : Math.max(0, Math.min(c.wrongT, .9) - dt * 3); if (Math.abs(d) < 2.7 || !c.wrongA) c.wrongA = d || .01;      // presque dos à la route : on garde le côté déjà indiqué
  if (bad && c.human && c.wrongT > .6 && Math.floor((c.wrongT - .6) / 1.3) !== Math.floor((was - .6) / 1.3)) sfx.wrong();
}
/* Heure de passage de chaque voiture à chaque endroit du parcours : c'est ce qui donne les écarts en secondes. */
const HSTEP = 6;
function logPass(c) { const k = Math.floor(carKey(c) / HSTEP); if (k <= c.histK) return; for (let q = c.histK < 0 ? k : c.histK + 1; q <= k; q++) if (q >= 0) c.hist[q] = raceTime; c.histK = k; }
/* Secondes entre la voiture a (devant) et la voiture b (derrière). Quand a n'est jamais passée là où est b (au départ), on estime avec la distance. */
function gapTime(a, b) {
  const kb = carKey(b), t = a.hist[Math.floor(kb / HSTEP)], v = Math.max(300, Math.hypot(b.vx, b.vz)); return t === undefined ? Math.max(0, carKey(a) - kb) * track.L / track.N / v : Math.max(0, raceTime - t);
}
/* Entrée dans un raccourci : avec assez de jauge, on le traverse à fond ; sinon on y roule moins vite, d'autant moins qu'il en manque. */
function enterCut(c, cu, j) {
  const fwd = c.vx * cu.tx[j] + c.vz * cu.tz[j] > 40 && j < cu.M * .55, e = fwd ? Math.min(1, (c.gauge + .02) / cu.cost) : 0, ok = e >= 1, g0 = c.gauge;
  c.cut = { k: cu.k, on: ok, j, e }; onCut = cu.k; if (fwd) { c.gauge = Math.max(0, c.gauge - cu.cost); c.cutLap = c.lap; }
  if (ok) { stats.cuts++; say(c, 'cutOk'); if (c.human) sfx.cut(); } else if (fwd) { say(c, 'cutNo', [g0, cu.cost]); if (c.human) sfx.deny(); }
}
/* La voiture cachée vit plus vite que les autres : son temps est multiplié par uT, en deux petits pas pour rester précis. */
function runCar(c, dt, go) { const n = c.uT > 1 ? 2 : 1, q = dt * c.uT / n; for (let k = 0; k < n; k++) { tubeIn(c); stepCar(c, n > 1 ? q : dt, go); tubeOut(c); } }
function stepCar(c, dt, go) {
  const tr = track;
  const rt = dt / SPD / c.uT; stepSigns(c, rt); for (const f of c.figs) f.t -= rt; if (c.figs.length && c.figs[c.figs.length - 1].t <= 0) c.figs.pop();
  if (c.out) { if (c.carry) stepCarry(c, dt); return; }
  if (c.dead > 0) { if (c.carry) stepCarry(c, dt); if ((c.dead -= dt) <= 0) respawn(c, !c.carry || c.carry.fix); return; }
  stepHand(c, dt); if (c.dead > 0) return; if (c.hand > 0 && (c.hand += dt) > .7) c.hand = 0;
  if (c.inv > 0) c.inv -= dt; if (c.shield > 0) c.shield -= dt; if (c.boost > 0) c.boost -= dt; if (c.spinOut > 0) c.spinOut -= dt; if (c.oilImm > 0) c.oilImm -= dt; if (c.hitT > 0) c.hitT -= dt; if (c.wallCd > 0) c.wallCd -= dt; if (c.itemT > 0) c.itemT -= dt; if (c.jam > 0) c.jam -= dt; if (c.flat > 0) c.flat -= dt;
  if (c.boost <= 0) c.boostPow = 0;
  if (c.roul > 0 && (c.roul -= dt) <= 0) { c.item = c.pending; c.pending = null; c.itemNew = c.human && firstTime(c, c.item); c.itemT = c.itemNew ? 2.6 : 0; c.aiItemT = (.6 + Math.random() * 2.2) * lvl().aim; if (c.human) sfx.itemReady(); }
  c.susV += (-c.sus * 260 - c.susV * 14) * dt; c.sus += c.susV * dt;
  // jauge de boost : elle se remplit seule, et deux fois plus vite après 5 s sans toucher de mur
  c.cleanT += dt;
  if (go && c.boost <= 0 && c.gauge < 1 && c.flat <= 0) { c.gauge = Math.min(1, c.gauge + dt / 15 * c.uB * (c.pl ? 1 + Math.min(1, c.cleanT / 5) : lvl().gauge) * (1 + .6 * c.tow) * (c.tube && Math.abs(c.tube.ph) > .8 ? 2.5 : 1)); if (c.gauge >= 1 && c.human) { sfx.full(); say(c, 'full'); } }

  let steer = 0, throttle = go ? 1 : 0, fire = false;
  if (c.auto) { const o = aiControl(c, dt, go); steer = o.steer; throttle = o.throttle; fire = o.fire; if (o.boost) useBoost(c); }
  else {
    const i = input[c.inp]; if (i.fire) { fire = go; i.fire = false; } if (i.boost) { if (go) useBoost(c); i.boost = false; } if (go && (i.kb || i.tb)) throttle = -.65;
    if (i.sm > 0) {
      // joystick en vue de dessus : on pointe la direction voulue à l'écran, la voiture s'oriente d'elle-même vers elle
      const vf0 = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a), diff = wrapPi(i.sa - wayOf(c));
      steer = clamp(diff * 2.6, -1, 1) * i.sm; if (vf0 < -20) steer = -steer; if (c.tube && Math.cos(c.tube.ph) < 0) steer = -steer;
      if (Math.abs(diff) > 1.5 && vf0 > 260 && throttle > 0) throttle = .35;
      c.steerH = steer;
    } else {
      let active;
      if (i.rel || i.px) { const sx = i.rel ? i.sx : i.px; c.steerH += (sx - c.steerH) * Math.min(1, dt * 14); active = Math.abs(sx) > .12; }   // volant : braquage proportionnel au déplacement du pouce
      else {
        // flèches, zones tactiles et clavier : le braquage monte progressivement (petites touches = petites corrections) et revient vite au centre
        const raw = ((i.kr || i.tr) ? 1 : 0) - ((i.kl || i.tl) ? 1 : 0), up = raw !== 0 && raw * c.steerH >= 0;
        c.steerH += (raw - c.steerH) * Math.min(1, dt * (up ? 7 - 3 * clamp((Math.hypot(c.vx, c.vz) - 300) / 350, 0, 1) : 16)); active = raw !== 0;      // plus on va vite, plus le volant est doux
      }
      steer = c.steerH;
      if (c.tube && active) c.tube.hold = simTime;
      if (i.assist && throttle > 0 && c.slick > .3 && !c.air && !c.tube && !c.cut && c.boost <= 0 && tooFast(c, Math.hypot(c.vx, c.vz)) > 1.25) throttle = .2;      // l'aide lève un peu le pied, mais c'est au joueur de freiner
      if (c.tube && i.assist && active) { const w = wrapPi(c.a - c.tube.a0); if (steer * w > 0) steer *= 1 - clamp((Math.abs(w) - .6) / .35, 0, 1); }      // sur la paroi, l'aide empêche de se mettre en travers
      if (i.assist && throttle > 0 && !c.air && !(c.tube && active)) { const as = assistSteer(c); steer = active ? (steer * as > 0 ? steer * .62 + as * .38 : clamp(steer + as * .22, -1, 1)) : as * .8 + steer * .2; }
    }
  }
  // plantée contre un obstacle alors qu'on accélère : elle glisse d'elle-même sur le côté et se remet dans l'axe ; si ça dure, la main la reprend
  if (!c.auto && go && throttle > 0 && c.stuckT > .45 && !c.air && !c.loop && !c.tube && !tr.arena) {
    const cu = c.cut && tr.cuts[c.cut.k], j = cu ? Math.min(c.cut.j, cu.M - 1) : c.prog, tx = cu ? cu.tx[j] : tr.tx[j], tz = cu ? cu.tz[j] : tr.tz[j], lat = -(c.x - (cu ? cu.sx[j] : tr.sx[j])) * tz + (c.z - (cu ? cu.sz[j] : tr.sz[j])) * tx, room = Math.abs(lat) < (cu ? cu.half : tr.rd[j]) - 40, s = (lat < 0 ? -1 : 1) * (room ? 1 : -1) * 130 * dt;
    c.x -= tz * s; c.z += tx * s; c.a += clamp(wrapPi(Math.atan2(tz, tx) - c.a), -1, 1) * 3.2 * dt; if (c.stuckT > 3) { c.stuckT = 0; pickUp(c, false); return; }
  }
  if (c.jam > 0) steer = c.auto ? clamp(steer * .35 + Math.sin(simTime * 5 + c.id) * .8, -1, 1) : -steer;      // commandes brouillées : gauche et droite sont inversées
  if (c.spinOut > 0) steer = 0;
  c.steerV += (steer - c.steerV) * Math.min(1, dt * 10);
  if (fire && c.item && !c.loop) useItem(c);
  if (c.loop) { stepLoop(c, dt); trackProgress(c, dt, go); return; }

  const fx = Math.cos(c.a), fz = Math.sin(c.a), th = tr.def.theme, sp = Math.hypot(c.vx, c.vz);
  if (c.tube) tubeHold(c); else stepVertical(c, dt);

  if (c.air) {
    if (tr.relief && !c.cut && tr.decks.length && c.y > 150) { const h = trackHit(tr, c.x, c.z, undefined, c.y); if (h.cut >= 0 && h.mainM > 4 && tr.cuts[h.cut].fly) enterCut(c, tr.cuts[h.cut], h.j); }      // saut du pont : la voiture peut quitter le tablier déjà en l'air
    airTrick(c, dt, steer, !c.auto && (input[c.inp].kb || input[c.inp].tb)); c.a += (c.spin + steer * .7) * dt; c.spin *= Math.exp(-(tr.relief ? 2.5 : .5) * dt); c.drift = 0; c.tumble += c.tumbleRate * dt; c.vx *= 1 - .12 * dt; c.vz *= 1 - .12 * dt; c.slip = 0;
  } else {
    if (c.tumble) { c.tumble = wrapPi(c.tumble) * Math.exp(-14 * dt); if (Math.abs(c.tumble) < .01) c.tumble = 0; } if (c.flip) { c.flip = wrapPi(c.flip) * Math.exp(-14 * dt); if (Math.abs(c.flip) < .01) c.flip = 0; }
    let grip = tr.def.grip * (c.uG === c.uL || soilOf(c).hard ? c.uG : c.uL) * (1 + c.uW * clamp((sp - 300) / 360, 0, 1)), drag = 1.1 + .3 * Math.abs(steer), accel = 520 * c.power * (c.boost > 0 ? 1 + .5 * (c.uP - 1) : c.uP) * (1 - .065 * c.stage) * (c.flat > 0 ? .5 : 1); const Q = roadOf(c, soilOf(c), sp), dg = tr.def.grip * Q.g; grip *= Q.g; accel *= throttle < 0 && c.vx * fx + c.vz * fz > 20 ? Q.b : Q.a + (1 - Q.a) * clamp((sp - 180) / 260, 0, 1); drag += Q.d; if (throttle <= 0 && Q.b < 1) drag -= .72 * (1 - Q.b); if (c.wet > 0) grip *= .6; if (tr.def.glide) { accel *= tr.def.glide[throttle < 0 && sp > 60 ? 2 : 0]; drag -= tr.def.glide[1]; } /* sur la glace : on lance moins fort, on freine mal, et la voiture file toute seule */ { const d = tideCar(c, dt, sp); if (d > 0) { drag += 1.5 * d; grip *= 1 - .25 * d; } } const sf = tr.surf[c.prog];
    if (sf === SURF.sand && !c.cut) { grip *= .78; drag += .1; } else if (sf === SURF.slide) { grip *= .8; c.boost = Math.max(c.boost, .12); c.boostPow = Math.max(c.boostPow, 1.25); }
    const hit = trackHit(tr, c.x, c.z, tr.relief && !c.cut ? c.prog : undefined, c.gy), hc = c.tube ? -1 : hit.cut, hj = hit.j, mainM = hit.mainM, mi = hit.mi;
    if (hc >= 0 && mainM > 4) {
      const cu = tr.cuts[hc];
      if (!c.cut || c.cut.k !== hc) enterCut(c, cu, hj);
      if (c.cut.on && cu.calm) accel *= 1.2; else if (c.cut.on) { c.boost = Math.max(c.boost, .25); c.boostPow = Math.max(c.boostPow, 1.6); }
      else { const e = c.cut.e || 0; accel *= 1 + .3 * e; drag += tr.cuts[hc].slow * (1 - e); if (sp > 40 && Math.random() < dt * 30) puff(c.x, c.gy + 5, c.z, th.dust, 1, 80, 7, .45, 90, 300); }
    } else if (c.cut && mainM < -14) { c.cut = null; c.prog = mi; }   // revenu sur la piste : on se recale sur le point de piste le plus proche
    // hors de la route : gravier ou copeaux. On ralentit et ça secoue, mais on garde la main.
    { const rd = tr.rd[mi], w = tr.half[mi] - rd, f = c.cut || w < 12 || tr.cave[mi] || onStreet(tr, c.x, c.z) && c.y > -30 ? 0 : clamp((mainM + tr.half[mi] + 16 - rd) / 46, 0, 1); c.off += (f - c.off) * Math.min(1, dt * 20); if (f > 0) { if (sp > 200) wearCar(c, 1.5 * f * dt * sp / 400, Math.random() < .5 ? 2 : 3); drag += .8 * f * Math.max(.4, 2 - c.uL) * (1 - .5 * c.uS); grip *= 1 - .16 * f * (1 - .8 * c.uS); if (sp > 140) c.susV += rnd(1) * 420 * (1 - .7 * c.uS) * f * dt * Math.min(2, sp / 300) * 60 * .1; } }
    // élan : pied au plancher et volant presque droit, la voiture prend de plus en plus de vitesse ; un virage serré, le gravier ou un choc le font perdre
    { c.stAvg = (c.stAvg || 0) + (c.steerV - (c.stAvg || 0)) * Math.min(1, dt * 2.6); const st = Math.abs(c.stAvg), up = go && throttle > 0 && c.off < .3 && st < .5 && c.spinOut <= 0 && !c.cut; c.pace = clamp(c.pace + dt * (up ? .42 : st > .75 || c.off > .5 || throttle <= 0 ? -.75 : -.1), 0, 1);      // braquage moyen : de petites pressions sur les flèches ne cassent pas l'élan
      const b = c.boost > 0 ? .3 : 1; accel *= 1 + PACE * c.pace * b; slipstream(c, dt, sp, fx, fz); accel *= 1 + .16 * c.tow * b; }      // pendant un boost, l'élan compte moins : on ne dépasse pas une vitesse contrôlable
    for (const h of WX.haz) {
      const dx = c.x - h.x, dz = c.z - h.z; if (dx * dx + dz * dz > h.r * h.r || Math.abs(c.gy - h.y) > 30) continue;
      if (c.air) continue; if (h.kind === 'ice') { grip = Math.max(grip * (c.human ? .3 : .5), .55); accel *= .7; continue; } if (h.kind === 'water') { grip *= .5; drag += .45; if (sp > 90) c.mud = Math.max(0, c.mud - dt * .9); continue; } if (h.kind === 'mud') drag += 2.3; else if (sp > 130) slipOut(c);
      if (Math.random() < dt * 28 && sp > 70) puff(c.x, c.gy + 5, c.z, h.kind === 'mud' ? 0x75502f : 0x2a2b33, 1, 90, 5, .4, 130, 600);
    }
    for (const o of oils) { const dx = c.x - o.x, dz = c.z - o.z; if (dx * dx + dz * dz < o.r * o.r && sp > 130 && Math.abs(c.gy - o.y) < 40) slipOut(c); }
    stepDrift(c, dt, c.tube ? 0 : steer, sp, go); const soil = soilOf(c), sliding = c.drift && c.driftT > .05, slide = soil.slide * (.45 + .55 * Q.g), rough = WX.w.wet > .6 ? 1 + 1.3 * WX.w.wet : 1;
    // sillons : dans le sable, rouler dans une trace déjà tassée freine moins ; en traverser une secoue la voiture
    if (soil.dig && !soil.hard && !c.cut) { const d = Q.r, j = d - (c.rutP || 0); if (soil === SOIL.sand) drag += .16 * (1 - Math.min(1, d * 1.6)); c.rutP = (c.rutP || 0) + j * Math.min(1, dt * 14); if (sp > 160 && Math.abs(j) > .1) { c.susV -= j * 420 * soil.bumpy * rough * dt * 60 * .12; if (rough > 1) c.spin += j * (Math.random() - .5) * sp * dt * .05 * rough; } } else c.rutP = (c.rutP || 0) * Math.exp(-9 * dt);
    const hb = bankCar(c, sp, dt); if (BK.on) bankHit(c, hb, sp, dt); if (hb > 0) drag += 1.5 * hb;      // dans le bourrelet de neige ou de boue, ça freine
    coatStep(c, soil, sp, dt);
    if (c.spinOut > 0) { grip *= .06; c.a += c.spinDir * 10 * dt; throttle *= .3; }
    if (c.boost > 0) accel *= c.boostPow || 1.9;
    let vf = c.vx * fx + c.vz * fz, vl = -c.vx * fz + c.vz * fx;
    if (c.boost <= 0 && vf > 480 * Math.max(1, c.uP) * (1 + PACE * c.pace) * (1 + .16 * c.tow)) drag += 1.1;                 // après un boost, la vitesse retombe vite à la normale ; un meilleur moteur relève cette vitesse
    vf += (accel * throttle - drag * vf - tr.grav * c.slope * (c.slope * vf > 0 ? .45 : .8)) * dt; 
    if (sliding && vf > 100) { const v0 = Math.hypot(vf, vl), b = Math.atan2(vl, vf), k = v0 * (1 - soil.loss * Math.sin(b) ** 2 * dt), nb = b * Math.exp(-slide * grip / dg * dt); vf = k * Math.cos(nb); vl = k * Math.sin(nb); }
    else vl *= Math.exp(-(c.align > 0 ? grip * .62 : grip) * dt);
    if (c.tube) { const g = tubePull(c, sp) * dt, b = c.a - c.tube.a0; vf += g * Math.sin(b); vl += g * Math.cos(b); } else if (!c.cut && tr.pipe[c.prog] > 0) vl += tr.grav * Math.sin(c.rollG || 0) * .9 * dt;      // sur la paroi du tuyau, la pente ramène vers le fond
    c.slip = Math.abs(vl); c.slipS = clamp(vl / 260, -1, 1);
    let st = steer; if (c.wheelOff >= 0) st += (c.wheelOff % 2 ? .25 : -.25) * Math.min(1, Math.abs(vf) / 200);
    const turn = (2.6 - .95 * clamp((Math.abs(vf) - 320) / 400, 0, 1)) * (1 - .26 * (1 - Q.g) * clamp((Math.abs(vf) - 220) / 260, 0, 1)) * (1 + .3 * ((soil.hard ? c.uG : c.uL) - 1));      // direction un peu moins vive à pleine vitesse ; de meilleurs pneus tournent plus court
    let yaw = st * turn * clamp(vf / 120, -1, 1);
    if (sliding && vf > 100) {                   // en travers : le braquage choisit l'angle, donc le rayon du virage ; contre-braquer le referme
      const b = Math.atan2(-vl, vf), rate = turn * (.3 + .82 * clamp(st * c.drift, -1, 1)), goal = c.drift * clamp(rate / slide, .1, .84); yaw = slide * b + clamp((goal - b) * 7, -4.5, 4.5);
    } else if (c.align > 0) { c.align -= dt; yaw += clamp(Math.atan2(vl, Math.max(60, vf)) * (tr.def.glide ? 3.5 : 9 * Q.g), -4, 4); }      // sortie de dérapage : la voiture se remet dans l'axe
    if (Q.y && !sliding && !c.tube) yaw = c.yawL += (yaw - c.yawL) * (1 - Math.exp(-dt / Q.y)); else c.yawL = yaw;      // sol glissant : le nez met un temps à répondre, puis continue sur sa lancée
    c.a += (yaw + c.spin) * dt; c.spin *= Math.exp(-5 * dt);
    c.vx = fx * vf - fz * vl; c.vz = fz * vf + fx * vl;
    for (const p of tr.pads) { const dx = c.x - p.x, dz = c.z - p.z; if (Math.abs(dx * p.ca + dz * p.sa) < p.len / 2 && Math.abs(-dx * p.sa + dz * p.ca) < p.w / 2 + 10 && Math.abs(c.gy - p.y) < 40) { if (c.boost < .4 && c.human) sfx.pad(); c.boost = Math.max(c.boost, .95); c.boostPow = Math.max(c.boostPow, 1.9); } }
    if (!c.tube) loopApproach(c, dt); if (c.loop) { stepLoop(c, 0); trackProgress(c, dt, go); return; }
    // poussière, traces de pneus, fumée et étincelles quand la voiture est abîmée
    if (c.boost > 0 && (c.dustT -= dt) <= 0) { c.dustT = .035; puff(c.x - fx * 38, c.gy + 8, c.z - fz * 38, 0xffcf5a, 1, 40, 6, .38, 30, -30); }
    const spray = Math.max(clamp((c.slip - 60) / 170, 0, 1), go && throttle > 0 && sp < 210 && !soil.hard ? .55 : 0, !soil.hard && sp > 240 ? .1 : 0); if (spray > 0) roost(c, soil, spray, dt); gravelTurn(c, soil, sp, dt);
    if (soil.dig && !c.cut) rutCar(tr, c, soil, dt);
    muddy(c, soil, sp, spray, dt);
    if (c.slip > 75 && (soil.hard || c.cut) && !(c.tube && Math.abs(c.tube.ph) > .7) && (c.skidT -= dt) <= 0) { c.skidT = .035; const sv = Math.hypot(c.vx, c.vz), sa = sv > 30 ? Math.atan2(c.vz, c.vx) : c.a; for (const s of [-1, 1]) skidMark(c.x - fx * 30 - fz * 29 * s, c.z - fz * 30 + fx * 29 * s, 5.5, soil.mark || 0, sa, 13 + sv * .036, c.gy - Math.sin(c.pitchG) * 30 - Math.sin(c.rollG) * 29 * s, c.pitchG, c.rollG); }
    if (c.wheelOff >= 0 && Math.abs(vf) > 80 && Math.random() < dt * 30) puff(c.x + fx * (c.wheelOff < 2 ? 27 : -27) - fz * (c.wheelOff % 2 ? 25 : -25), c.gy + 3, c.z + fz * (c.wheelOff < 2 ? 27 : -27) + fx * (c.wheelOff % 2 ? 25 : -25), 0xffd24a, 1, 90, 2.5, .3, 110, 700);
  }
  if (c.air && !c.loop) coatStep(c, SOIL.dirt, Math.hypot(c.vx, c.vz), dt);      // en l'air, les roues tournent à vide et se décrottent
  if (c.stage >= 1 && (c.smokeT -= dt) <= 0) { c.smokeT = .2 - .04 * c.stage; damageSmoke(c); }
  if (c.tube) tubeMove(c, dt); else { c.x += c.vx * dt; c.z += c.vz * dt; }

  lifeCar(c, dt); surpriseCar(c, dt); if (c.dead > 0) return;
  for (const b of tr.bumpers) {
    if (Math.abs(c.y - b.y) > 30 || Math.abs(b.x - c.x) + Math.abs(b.z - c.z) > 100 + b.r * 1.5 || carDist(c, b.x, b.z) >= b.r) continue;
    const nx = -OV.nx, nz = -OV.nz, over = b.r - OV.d, px = OV.px, pz = OV.pz, vn = c.vx * nx + c.vz * nz; c.x += nx * over; c.z += nz * over;
    c.spin = clamp(c.spin + ((px - c.x) * nz - (pz - c.z) * nx) * .05, -4, 4); if (vn < 0) { c.vx -= 2 * vn * nx; c.vz -= 2 * vn * nz; } c.vx += nx * 360; c.vz += nz * 360;
    b.pulse = 1; if (b.auto !== undefined) autoHit(b, nx, nz, -vn); puff(px, b.y + 16, pz, 0xffd24a, 5, 150, 4, .3, 120, 500); damageCar(c, 1.5, px, pz); if (c.human) { b.auto !== undefined ? sfx.gomme() : sfx.boing(); shake = Math.max(shake, .1); }
  }
  if (!c.tube && !tubeFlying(c)) wallCollide(c);
  trackProgress(c, dt, go);
}

/* ---------- collisions entre voitures : on se pousse, on se fait tourner, on s'abîme ---------- */
function carCollisions() {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (a.tube && b.tube && a.tube.q === b.tube.q) { if (!(a.net && b.net) && a.dead <= 0 && b.dead <= 0) tubeHit(a, b); continue; } if (a.parked || b.parked || (a.net && b.net) || a.dead > 0 || b.dead > 0 || (a.loop && b.loop) || Math.abs(a.y - b.y) > (a.loop || b.loop ? 75 : 34 + 100 * Math.max(Math.abs(a.slope), Math.abs(b.slope)))) continue;   // une voiture qui redescend du looping écarte tôt celle qui se trouve dessous
    if (Math.hypot(a.x - b.x, a.z - b.z) > 118 || !boxHit(carBox(a, BA), carBox(b, BB))) continue;
    if (track.relief && OV.d > 12 && Math.abs(a.y - b.y) > 9 && (a.air || b.air)) {      // l'une retombe sur l'autre : elle rebondit sur son toit au lieu de s'y enfoncer
      const up = a.y > b.y ? a : b, lo = up === a ? b : a; if (!up.net) { up.y = Math.max(up.y, lo.y + 35); if (up.vy < 60) { up.vy = 250; up.air = true; up.airT = 0; up.vx += (up.x - lo.x) * 1.5; up.vz += (up.z - lo.z) * 1.5; if (up.human) sfx.boing(); if (!lo.net) damageCar(lo, 2); } } continue;
    }
    // une voiture distante ou engagée dans le looping ne bouge pas : c'est l'autre qui s'écarte
    const nx = OV.nx, nz = OV.nz, px = OV.px, pz = OV.pz, ma = !a.net && !a.loop, mb = !b.net && !b.loop, push = Math.min(OV.d, 9) / (ma && mb ? 2 : 1);
    if (ma) { a.x -= nx * push; a.z -= nz * push; } if (mb) { b.x += nx * push; b.z += nz * push; }
    const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel >= 0) continue; a.bumpT = b.bumpT = simTime;
    const jv = rel * (.9 + (track.LY.bounce || 0) * .5), ka = a.shield > 0 ? .3 : b.shield > 0 ? 1.7 : 1, kb = b.shield > 0 ? .3 : a.shield > 0 ? 1.7 : 1;
    const hit = (c, m, k) => {                    // m = élan reçu, dans la direction n
      if (c.net) return; if (c.loop) { c.loop.v = clamp(c.loop.v + (nx * c.loop.L.ca + nz * c.loop.L.sa) * m * k, 300, 900); return; }
      c.vx += nx * m * k; c.vz += nz * m * k; c.spin = clamp(c.spin + clamp(((px - c.x) * nz - (pz - c.z) * nx) * m * .00016, -3, 3), -7, 7);
    };
    hit(a, jv, ka); hit(b, -jv, kb);
    if (rel < -110) {
      puff(px, a.y + 16, pz, 0xffffff, 5, 130, 3, .3, 100, 500);
      if (track.arena) {                         // dans l'arène, celui qui percute avec son nez fait mal à l'autre et s'abîme peu
        const nose = (c, s) => { const fx = Math.cos(c.a), fz = Math.sin(c.a), u = ((px - c.x) * fx + (pz - c.z) * fz) / CAR_HL; return u > .68 && (fx * nx + fz * nz) * s > .55; }, na = nose(a, 1), nb = nose(b, -1), dmg = Math.min(20, (-rel - 110) * .036 + 2.2) * (.75 - .0625 * (cars.length - 4));      // plus on est nombreux, plus on est percuté : chaque choc fait un peu moins mal
        if (!a.net) damageCar(a, dmg * (nb && !na ? 1.8 : na && !nb ? .3 : 1), px, pz, b); else { a.lastBy = b; a.lastByT = simTime; } if (!b.net) damageCar(b, dmg * (na && !nb ? 1.8 : nb && !na ? .3 : 1), px, pz, a); else { b.lastBy = a; b.lastByT = simTime; }
      } else if (rel < -160) { const dmg = Math.min(11, (-rel - 160) * .036 + 1.8); const va = a.vx * nx + a.vz * nz + ka * -jv, vb = -(b.vx * nx + b.vz * nz) + kb * -jv, q = clamp((va - vb) / 400, -1, 1); damageCar(a, dmg * (1.05 - .4 * q), px, pz, b); damageCar(b, dmg * (1.05 + .4 * q), px, pz, a); } else for (const q of [a, b]) if (q.inv <= 0 && q.shield <= 0) { showHit(q, px, pz, .02); wearCar(q, .9); }
      if (a.human || b.human) { track.LY.bounce ? sfx.gomme() : rel < -210 ? sfx.crash() : sfx.bump(); shake = Math.max(shake, .12); }
    }
  }
}

/* ---------- objets et accessoires en mouvement ---------- */
function stepProps(dt) {
  for (const p of props) {
    if (!p.alive) continue; const ball = p.kind === 'ball';
    for (const c of cars) {
      if (c.dead > 0 || c.loop || Math.abs(c.y - p.y) > (ball ? 46 : 29) || Math.abs(p.x - c.x) + Math.abs(p.z - c.z) > 130 || carDist(c, p.x, p.z) > p.r) continue;
      const s = Math.hypot(c.vx, c.vz), nx = OV.nx, nz = OV.nz;
      if (p.kind === 'amphora' && s > 120) { breakCrate(p); c.vx *= .96; c.vz *= .96; if (c.human) sfx.crash(); break; }
      if (p.kind === 'crate' && s > 230) { breakCrate(p); c.vx *= .85; c.vz *= .85; damageCar(c, 3, p.x, p.z); if (c.human) sfx.crash(); break; }
      if (p.kind === 'barrel' && s > 310) { p.alive = false; dynGroup.remove(p.vis); booms.push({ x: p.x, z: p.z, y: p.y, i: p.i, t: .01 }); break; }
      p.x = OV.px + nx * (p.r + .5); p.z = OV.pz + nz * (p.r + .5); const kick = ball ? 1.35 : 1.05; p.vx = c.vx * kick + nx * 90; p.vz = c.vz * kick + nz * 90; if (s > 150 && p.kind !== 'puck') p.vy = Math.min(ball ? 420 : 360, s * (ball ? .6 : .45));
      if (!c.net) { const k = 1 - PROP[p.kind].slow; c.vx *= k; c.vz *= k; } if (s > 150 && c.human) ball ? sfx.boing() : sfx.bump();
      const h = trackHit(track, p.x, p.z, track.relief ? p.i : undefined, p.y); if (h.m > -p.r && p.vy <= 0) p.vy = 230;     // coincé entre la voiture et la barrière : il saute par-dessus
    }
    if (!p.alive) continue;
    const sp = Math.hypot(p.vx, p.vz), up = p.y > p.g || p.vy > 0;
    if (sp > 1 || up) {
      p.x += p.vx * dt; p.z += p.vz * dt; p.g = groundY(track, p.x, p.z, p.i); if (track.relief) p.i = GP.i; if (!up) { if (p.y > p.g + 4) p.vy = 0; else p.y = p.g; }
      if (p.y > p.g || p.vy > 0) {
        p.vy -= GRAV * dt; p.y += p.vy * dt; if (!ball) { p.vis.rotation.x += 9 * dt; p.vis.rotation.z += 6 * dt; }
        if (p.y <= p.g) { p.y = p.g; p.vy = p.vy < -(ball ? 90 : 200) ? -p.vy * (ball ? .66 : .35) : 0; if (!p.vy && !ball) { p.vis.rotation.x = 0; p.vis.rotation.z = 0; } }
      } else { const k = Math.exp(-(ball ? .7 : p.kind === 'puck' ? .35 : 3) * dt); p.vx *= k; p.vz *= k; }
      if (ball && sp > 4) { _q.setFromAxisAngle(_p.set(p.vz / sp, 0, -p.vx / sp), sp * dt / p.r); p.vis.quaternion.premultiply(_q); }
      if (p.y - p.g < (ball ? 40 : 18)) {        // au ras du sol, la barrière l'arrête aussi (d'un côté comme de l'autre)
        const h = trackHit(track, p.x, p.z, track.relief ? p.i : undefined, p.y), side = h.m < 7 ? -1 : 1, over = side < 0 ? h.m + p.r - 1 : p.r + 15 - h.m;
        if (over > 0 && h.d > .01 && !(track.open[h.mi] && h.cut < 0)) { const nx = (p.x - h.x) / h.d * side, nz = (p.z - h.z) / h.d * side, vn = p.vx * nx + p.vz * nz; p.x += nx * over; p.z += nz * over; if (vn < 0) { p.vx -= nx * vn * 1.5; p.vz -= nz * vn * 1.5; } }
      }
      p.x = clamp(p.x, -200, WW + 200); p.z = clamp(p.z, -200, WH + 200); p.vis.position.set(p.x, p.y + (ball ? p.r : 0), p.z);
    }
  }
}
function stepMissiles(dt) {
  const tr = track, N = tr.N;
  for (let k = missiles.length - 1; k >= 0; k--) {
    const m = missiles[k]; m.life -= dt; let tgt = null, best = tr.relief ? 430 : 540, hit = m.life <= 0;
    const fx = Math.cos(m.a), fz = Math.sin(m.a);
    for (const c of cars) { if (c === m.owner || c.dead > 0 || c.loop) continue; const dx = c.x - m.x, dz = c.z - m.z, d = Math.hypot(dx, dz) + Math.abs(c.y - m.y + 20) * 2; if (d < best && dx * fx + dz * fz > d * .3) { best = d; tgt = c; } }
    let ax, az; if (tgt) { ax = tgt.x; az = tgt.z; } else { const j = (m.prog + 14) % N, sl = besideLoop(j); ax = tr.sx[j] - tr.tz[j] * sl; az = tr.sz[j] + tr.tx[j] * sl; }
    m.a += clamp(wrapPi(Math.atan2(az - m.z, ax - m.x) - m.a), -5.5 * dt, 5.5 * dt);
    m.x += Math.cos(m.a) * 900 * dt; m.z += Math.sin(m.a) * 900 * dt; m.y += (floorY(tr, m.x, m.z, m.prog, m.y) + 20 - m.y) * Math.min(1, dt * 14);
    let b = 1e18, bj = m.prog; for (let q = -2; q <= 22; q++) { const j = ((m.prog + q) % N + N) % N, dx = tr.sx[j] - m.x, dz = tr.sz[j] - m.z, d = dx * dx + dz * dz; if (d < b) { b = d; bj = j; } } m.prog = bj;
    for (const c of cars) if (c.dead <= 0 && !c.loop && (c !== m.owner || m.life < 2.6) && Math.abs(c.y - m.y + 20) < 70 && carDist(c, m.x, m.z) < 9) hit = true;
    for (const p of props) if (p.alive && Math.abs(p.y - m.y) < 60 && Math.hypot(p.x - m.x, p.z - m.z) < p.r + 8) hit = true;
    for (const bp of tr.bumpers) if (Math.hypot(bp.x - m.x, bp.z - m.z) < bp.r + 6) hit = true;
    if (trackHit(tr, m.x, m.z, tr.relief ? m.prog : undefined, m.y - 20).m > 2) hit = true;
    if (tr.disc && Math.hypot(tr.disc.x - m.x, tr.disc.z - m.z) < tr.disc.hub + 6) hit = true;
    if ((m.smoke -= dt) <= 0) { m.smoke = .025; puff(m.x - fx * 16, m.y, m.z - fz * 16, 0xe8e8ee, 1, 14, 6, .45, 10, -20); puff(m.x - fx * 12, m.y, m.z - fz * 12, 0xff9a2a, 1, 10, 4, .15, 0, 0); }
    m.vis.position.set(m.x, m.y, m.z); m.vis.rotation.y = -m.a;
    if (hit) { dynGroup.remove(m.vis); missiles.splice(k, 1); explode(m.x, m.z, m.y - 20, m.prog, m.owner); }
  }
}
function takeBox(b) { b.t = 4; puff(b.x, b.y + 28, b.z, 0xffd24a, 6, 150, 5, .4, 150, 500); puff(b.x, b.y + 28, b.z, 0xffffff, 4, 120, 4, .4, 150, 500); }
function takeWrench(k) { const w = wrenches[k]; if (w.s >= 0) giftT[w.s] = 11; puff(w.x, w.y + 28, w.z, 0x35d873, 9, 150, 5, .5, 150, 400); for (const h of [0xe5383b, 0xf4f4f0, 0x1f9d55]) puff(w.x, w.y + 34, w.z, h, 4, 190, 3.2, .8, 230, 520); dynGroup.remove(w.vis); wrenches.splice(k, 1); }
function stepItems(dt, go) {
  for (let k = mines.length - 1; k >= 0; k--) {
    const m = mines[k]; if (m.dead) { dynGroup.remove(m.vis); mines.splice(k, 1); continue; }
    m.arm -= dt; m.vis.userData.light.scale.setScalar(m.arm > 0 ? 3 : 5 + Math.sin(simTime * 14) * 2.2);
    if (m.arm <= 0) for (const c of cars) if (!c.net && c.dead <= 0 && !c.loop && Math.abs(c.y - m.y) < 26 && carDist(c, m.x, m.z) < 12) { m.dead = true; booms.push({ x: m.x, z: m.z, y: m.y, i: m.i, by: m.by, t: 0 }); netEv('nx', m.id); break; }
  }
  for (let k = oils.length - 1; k >= 0; k--) { const o = oils[k]; if ((o.life -= dt) <= 0) { dynGroup.remove(o.vis); scorchMark(o.x, o.z, o.r * .85, 0x1b1a1f, o.y, o.i); oils.splice(k, 1); } }
  for (let bi = 0; bi < boxes.length; bi++) {
    const b = boxes[bi]; if (b.t > 0) { b.t -= dt; b.vis.visible = false; continue; }
    b.vis.visible = true;
    for (const c of cars) if (!c.net && c.dead <= 0 && !c.loop && (b.wall ? !!c.tube && c.tube.q === b.wall.q && Math.abs(c.tube.u - b.wall.u) < 58 && Math.abs(wrapPi(c.tube.ph - b.wall.ph)) * c.tube.R < 42 : Math.abs(c.y - b.y) < (c.tube ? 62 : 44) && carDist(c, b.x, b.z) < 15)) {
      takeBox(b); netEv('b', bi); if (c.human) sfx.box();
      if (!c.item && c.roul <= 0) { c.pending = rollItem(c.rank); c.roul = .8; } break;
    }
  }
  if (go && (!NET.on || NET.host) && MODE !== 'time' && !sudden()) stepGifts(dt);      // en ligne, c'est l'hôte qui fait apparaître les cadeaux
  for (let k = wrenches.length - 1; k >= 0; k--) {
    const w = wrenches[k]; 
    for (const c of cars) if (!c.net && c.dead <= 0 && !c.loop && Math.abs(c.y - w.y) < 44 && carDist(c, w.x, w.z) < 19) { openGift(c); netEv('wp', w.id); takeWrench(k); break; }
  }
  for (let k = booms.length - 1; k >= 0; k--) { const b = booms[k]; if ((b.t -= dt) <= 0) { booms.splice(k, 1); explode(b.x, b.z, b.y, b.i, b.by); } }
}

/* ---------- fin de course et classement selon le mode ---------- */
function rankOrder(a, b) {
  if (a.out !== b.out) return a.out ? 1 : -1; if (a.out) return b.outAt - a.outAt || a.id - b.id; if (MODE === 'arena') return b.lives - a.lives || b.kos - a.kos || b.hp - a.hp || a.id - b.id;
  return a.finished && b.finished ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : carKey(b) - carKey(a);
}
/* La course est-elle finie ? Retourne le temps à laisser avant d'afficher les résultats (0 : pas finie). */
function raceOver() {
  const hum = cars.filter(c => c.pl), left = alive(); if (!hum.length) return 0;
  if (MODE === 'arena' || MODE === 'elim') { if (left.length > 1) return left.some(c => c.pl) ? 0 : 2.6; const w = left[0]; if (w && !w.finished) { w.finished = true; w.time = raceTime; if (w.human) sfx.finish(); w.auto = true; w.jam = 0; } return 2; }
  // la course s'arrête quand tous les joueurs ont fini, ou 25 s après l'arrivée du premier joueur
  const fin = hum.filter(c => c.finished).length; if (fin && firstFinT < 0) firstFinT = raceTime; return fin === hum.length || (firstFinT >= 0 && raceTime - firstFinT > 25) ? 1.3 : 0;
}
/* Élimination : dès que tous les autres ont bouclé le tour, la main géante emporte le dernier. En ligne, c'est l'hôte qui décide. */
function stepElim(dt) {
  const A = alive(); if (A.length < 2) return; const k = 5 - A.length, last = A.reduce((a, b) => carKey(a) < carKey(b) ? a : b);
  if (last.human && last.lap <= k && A.some(c => c !== last && c.lap * track.N + c.prog > (k + .6) * track.N) && !(simTime - (last.warnT === undefined ? -9 : last.warnT) < 4)) { last.warnT = simTime; say(last, 'danger'); sfx.wrong(); }
  if (NET.on && !NET.host) return; if (A.filter(c => c.lap > k || c.finished).length < A.length - 1) return;
  eliminate(last); if (NET.on && NET.hs) { (NET.hs.out || (NET.hs.out = [])).push(last.id); NET.sendT = 0; }
}
function eliminate(c) {
  if (c.out) return; if (c.loop) { c.loop = null; c.y = c.gy; } c.tube = null; c.out = true; c.outAt = raceTime; c.finished = false; c.boost = c.shield = c.spinOut = c.jam = c.flat = 0; c.vx = c.vz = c.vy = 0; c.cut = null; c.drift = 0; c.flipA = null; c.flip = 0; stats.outs++;
  c.carry = { t: 0, T: 1.9, wait: 0, gone: true, p0: { x: c.x, y: c.y, z: c.z, a: c.a }, p1: { x: c.x, y: c.y, z: c.z, a: c.a }, tum: wrapPi(c.tumble) }; c.dead = 1e9; say(c, 'elim'); tell('outElim', c); sfx.out();
}

/* ---------- un pas de jeu ----------
   gstate : 'menu' (démonstration), 'setup' (réglages des joueurs, voitures sur la grille), 'countdown', 'race', 'done'. */
function update(dt) {
  simTime += dt;
  if (gstate === 'countdown') {
    countT = NET.on ? netCountdown() : countT - dt / SPD; const n = Math.ceil(countT);
    if (n !== lastBeep) { lastBeep = n; if (n > 0) sfx.beep(); }
    if (countT <= 0) { gstate = 'race'; goT = .9; sfx.go(); }
  }
  const go = gstate !== 'countdown' && gstate !== 'setup';
  if (gstate === 'race') raceTime = NET.on ? netRaceClock() : raceTime + dt;
  if (goT > 0) goT -= dt / SPD; if (shake > 0) shake -= dt;
  const hs = cars.filter(c => c.pl && !c.finished);
  humanKey = hs.length ? hs.reduce((s, c) => s + carKey(c), 0) / hs.length : null;
  stepLife(dt); stepDog(dt);
  for (const c of cars) if (c.parked) { c.vx = c.vz = c.vy = 0; c.y = c.gy; c.air = false; c.tumble = c.flip = 0; } else if (c.net) { if (!c.out) stepRemote(c, dt); else if (c.carry) stepCarry(c, dt); } else { onCut = c.cut ? c.cut.k : -1; runCar(c, dt, go); onCut = -1; }
  if (sudden() && !suddenSaid) { suddenSaid = true; tell('sudden'); sfx.wrong(); }
  if (gstate === 'race') { for (const c of cars) if (!c.net) closePass(c); stepCoins(dt); if (MODE === 'elim') stepElim(dt); if (MODE === 'time') ghostTick(dt); } if (news && (news.t -= dt / SPD) <= 0) news = null;
  stepAutos(dt); carCollisions(); stepProps(dt); stepMissiles(dt); stepItems(dt, go);
  const sorted = cars.slice().sort(rankOrder);
  sorted.forEach((c, i) => c.rank = i + 1); if (gstate === 'race') for (const c of cars) logPass(c);
  if (gstate === 'race' && (!NET.on || NET.host)) {
    const w = raceOver(); if (w > 0) { doneT += dt; if (doneT > w) { gstate = 'done'; if (onRaceEnd) onRaceEnd(sorted); } }
  }
}
