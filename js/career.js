'use strict';
/* La progression du joueur, gardée sur l'appareil : pièces, garage, championnat, records avec leur fantôme, défi du jour. */
function store(k, v) { try { if (v === undefined) { const s = localStorage.getItem('mb-' + k); return s ? JSON.parse(s) : null; } localStorage.setItem('mb-' + k, JSON.stringify(v)); } catch (e) {} return null; }
const okInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

/* ---------- pièces et garage ----------
   Chaque amélioration a cinq crans. Elles servent quand on joue seul ; à deux et en ligne, tout le monde a la même voiture. */
const PARTS = ['motor', 'tyres', 'armor', 'turbo'], PART_COST = [60, 120, 220, 360, 550], PART_MAX = PART_COST.length, KIT0 = { p: 1, g: 1, a: 1, b: 1 };
let wallet = store('coins'), garage = store('garage'); if (!okInt(wallet, 0, 1e7)) wallet = 0; if (!garage || typeof garage !== 'object') garage = {}; for (const k of PARTS) if (!okInt(garage[k], 0, PART_MAX)) garage[k] = 0;
function earn(n) { wallet = Math.max(0, wallet + Math.round(n)); store('coins', wallet); }
function garageKit() { return { p: 1 + .022 * garage.motor, g: 1 + .035 * garage.tyres, a: 1 - .085 * garage.armor, b: 1 + .1 * garage.turbo }; }
function buyPart(k) { const l = garage[k]; if (!PARTS.includes(k) || l >= PART_MAX || wallet < PART_COST[l]) return false; earn(-PART_COST[l]); garage[k] = l + 1; store('garage', garage); sfx.repair(); return true; }
/* Les ordinateurs suivent en partie le moteur du joueur : une amélioration se sent, sans rendre la course gagnée d'avance. */
function rivals(extra) { return (1 + .012 * garage.motor) * (1 + (extra || 0)); }

/* Des pièces d'or posées sur la piste, par rangées de quatre. Elles reviennent au bout d'un moment. */
let coinList = [], coinMesh = null;
/* Endroits où l'on ne pose rien : obstacles, loopings, tremplins, caisses, accélérateurs. */
function badSpot(tr, i, lat, x, z) { const N = tr.N; return tr.noSpawn[i] || tr.surf[i] === SURF.slide || tr.obst.some(o => Math.abs((o.i - i + N * 1.5) % N - N / 2) < 14 && Math.abs(o.lat - lat) < 90) || tr.loops.some(L => Math.hypot(L.x - x, L.z - z) < 330) || tr.ramps.some(r => Math.hypot(r.x - x, r.z - z) < 230) || tr.boxSpots.some(b => Math.hypot(b.x - x, b.z - z) < 70) || tr.pads.some(p => Math.hypot(p.x - x, p.z - z) < 90); }
function coinSpots(tr) {
  if (tr.coinSpots) return tr.coinSpots; const N = tr.N, out = [], R = seeded(400 + tr.index);
  for (let g = 0; g < 9; g++) {
    const i0 = Math.round((g + .35 + R() * .4) * N / 9), l0 = (R() - .5) * 170, l1 = clamp(l0 + (R() - .5) * 150, -95, 95), row = [];
    for (let k = 0; k < 4; k++) { const i = (i0 + k * 9) % N, lat = l0 + (l1 - l0) * k / 3, x = tr.sx[i] - tr.tz[i] * lat, z = tr.sz[i] + tr.tx[i] * lat; if (badSpot(tr, i, lat, x, z)) break; row.push({ x, z, y: groundY(tr, x, z, i) }); } if (row.length === 4) out.push(...row);
  }
  return tr.coinSpots = out;
}
function resetCoins(on) {
  coinList = []; coinMesh = null; if (!on) return; coinList = coinSpots(track).map(s => ({ x: s.x, y: s.y, z: s.z, t: 0 })); if (!coinList.length) return;
  const g = geoCache.coin || (geoCache.coin = mergeGeo(grp((() => { const m = cylMesh(17, 17, 4.5, 22, lam(0xffb81f), 0, 0, 0); m.rotation.x = Math.PI / 2; return m; })(), (() => { const m = cylMesh(12.5, 12.5, 6, 20, lam(0xffe07a), 0, 0, 0); m.rotation.x = Math.PI / 2; return m; })(), boxMesh(4, 13, 7.4, lam(0xe09a10), 0, 0, 0))));
  coinMesh = new THREE.InstancedMesh(g, matCache.coin || (matCache.coin = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a4500 })), coinList.length); coinMesh.frustumCulled = false; coinMesh.castShadow = true; dynGroup.add(coinMesh);
}
function stepCoins(dt) {
  for (const q of coinList) {
    if (q.t > 0) { q.t -= dt; continue; }
    for (const c of cars) if (c.human && c.dead <= 0 && !c.loop && Math.abs(c.x - q.x) + Math.abs(c.z - q.z) < 130 && Math.abs(c.y - q.y) < 60 && carDist(c, q.x, q.z) < 22) { q.t = 14; c.coins++; stats.coins++; puff(q.x, q.y + 28, q.z, 0xffcf5a, 6, 120, 4, .4, 140, 300); sfx.coin(c.coins); break; }
  }
}
function syncCoins(t) { if (!coinMesh) return; coinList.forEach((q, i) => coinMesh.setMatrixAt(i, _m.compose(_p.set(q.x, q.y + 27 + Math.sin(t * 3 + i) * 3, q.z), _q.setFromEuler(_e.set(0, t * 2.6 + i * .35, 0)), _s.setScalar(q.t > 0 ? 0 : 1)))); coinMesh.instanceMatrix.needsUpdate = true; }

/* ---------- contre-la-montre : records et fantôme ----------
   Le meilleur tour est enregistré 20 fois par seconde : [x, z, hauteur, direction, tangage, roulis]. */
const GHOST = { rec: [], play: null, best: null, isNew: false, t: 0 }, GSTEP = .05;
const bestKey = (i, sp) => 'best' + i + (sp && sp !== 'normal' ? '-' + sp : '');      // un record par vitesse de jeu
function bestOf(i, sp) { const b = store(bestKey(i, sp)); return b && fin(b.t) && Array.isArray(b.g) && b.g.length % 6 === 0 && b.g.every(fin) && b.n === TRACKS[i].N ? b : null; }
function ghostStart() { GHOST.rec = []; GHOST.t = 0; GHOST.isNew = false; GHOST.first = GHOST.best = bestOf(trackIdx, SPEED); ghostArm(); }
function ghostArm() { const c = cars[1], b = GHOST.best; c.ghost = b ? b.g : null; c.vx = c.vz = 0; if (b) ghostLook(c.vis, true); }
function ghostLook(v, on) { if (!v || !!v.ghosted === on || !v.modelMat) return; v.ghosted = on; for (const m of [v.modelMat, v.wheelMat]) { m.transparent = on; m.opacity = on ? .52 : 1; m.needsUpdate = true; } v.root.traverse(o => { if (o.isMesh) { if (on) { o.userData.cs = o.castShadow; o.castShadow = false; } else if (o.userData.cs !== undefined) o.castShadow = o.userData.cs; } }); }
function ghostTick(dt) {
  const c = cars.find(q => q.human); if (!c || c.finished) { cars[1].ghost = null; return; } const lt = raceTime - c.lapT0;
  if (lt >= GHOST.rec.length / 6 * GSTEP) GHOST.rec.push(Math.round(c.x), Math.round(c.z), Math.round(c.y), Math.round(c.a * 100) / 100, Math.round((c.loop ? c.loop.th : c.pitchV + c.flip) * 100) / 100, Math.round((c.rollV + c.tumble) * 100) / 100);
  const g = cars[1], G = g.ghost; if (!G) return; const q = lt / GSTEP, i = Math.floor(q), f = q - i, n = G.length / 6; if (i >= n - 1) { g.vis.root.visible = false; g.gone = true; return; } g.gone = false;
  const a = i * 6, b = a + 6, L = k => G[a + k] + (G[b + k] - G[a + k]) * f, px = g.x, pz = g.z; g.x = L(0); g.z = L(1); g.y = g.gy = L(2); g.a = G[a + 3] + wrapPi(G[b + 3] - G[a + 3]) * f; g.pitchV = L(4); g.rollV = L(5); if (dt > 0) { g.vx = clamp((g.x - px) / dt, -900, 900); g.vz = clamp((g.z - pz) / dt, -900, 900); }
}
/* Un tour bouclé : est-ce un record ? */
function ghostLap(c, t) {
  if (t < 5) return; const b = GHOST.best; c.lapDelta = b ? t - b.t : null; c.lapShow = simTime + 3.5; if (!b || t < b.t) { GHOST.best = { t: Math.round(t * 1000) / 1000, n: track.N, g: GHOST.rec }; GHOST.isNew = true; store(bestKey(trackIdx, SPEED), GHOST.best); say(c, 'record'); sfx.finish(); ghostArm(); } GHOST.rec = [];
}
/* Écart en direct avec le fantôme : le temps qu'il a mis pour arriver là où l'on est. */
function ghostGap(c) {
  const G = GHOST.best && GHOST.best.g; if (!G || c.finished) return null; const lt = raceTime - c.lapT0, n = G.length / 6, k0 = c.gk === undefined || c.gkL !== c.lap ? 0 : c.gk; let b = 1e18, bi = k0; for (let i = Math.max(0, k0 - 20); i < Math.min(n, k0 + 60); i++) { const dx = G[i * 6] - c.x, dz = G[i * 6 + 1] - c.z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } } c.gk = bi; c.gkL = c.lap; return lt - bi * GSTEP;
}
/* Médailles : temps à battre au tour, en secondes, dans l'ordre bronze, argent, or (réglés d'après des tours chronométrés). */
const MEDALS = [[36, 32.5, 30], [38, 34.5, 31.5], [38, 34, 31], [42, 38, 35], [48, 42.5, 39.5]];
function medalTimes(i) { return MEDALS[i] || null; }
function medalOf(i, t) { const M = medalTimes(i); return !M || !t ? 0 : t <= M[2] ? 3 : t <= M[1] ? 2 : t <= M[0] ? 1 : 0; }

/* ---------- championnat : cinq courses, des points, des pièces ---------- */
const CUP_PTS = [10, 7, 4, 2], CUP_COINS = [80, 50, 30, 15];
let cup = store('cup'), trophies = store('trophies') || {};
if (cup && !(okInt(cup.r, 0, TRACK_ORDER.length) && Array.isArray(cup.pts) && cup.pts.length === 4 && cup.pts.every(v => okInt(v, 0, 999)) && ['easy', 'normal', 'hard'].includes(cup.lv))) cup = null;
function cupStart() { cup = { r: 0, pts: [0, 0, 0, 0], lv: LEVEL }; store('cup', cup); }
function cupQuit() { cup = null; store('cup', null); }
function cupRank() { return [0, 1, 2, 3].sort((a, b) => cup.pts[b] - cup.pts[a] || a - b); }
/* Résultat d'une course du championnat. Retourne les points gagnés par chaque voiture. */
function cupScore(sorted) { const g = [0, 0, 0, 0]; sorted.forEach((c, i) => { g[c.id] = CUP_PTS[i]; cup.pts[c.id] += CUP_PTS[i]; }); cup.r++; if (cup.r >= TRACK_ORDER.length) { const p = cupRank().indexOf(0) + 1; if (p <= 3 && !(trophies[cup.lv] <= p)) { trophies[cup.lv] = p; store('trophies', trophies); } } store('cup', cup); return g; }

/* ---------- défi du jour : le même pour tout le monde, tiré de la date ---------- */
const DAY_KINDS = ['win', 'elim', 'arena', 'time', 'tricks', 'pranks', 'coins', 'kos'];
function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dailyOf(key) {
  let h = 2166136261; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; const R = seeded(h), kind = DAY_KINDS[Math.floor(R() * DAY_KINDS.length)], tr = kind === 'arena' || kind === 'kos' ? ARENA_I : TRACK_ORDER[Math.floor(R() * TRACK_ORDER.length)];
  const D = { key, kind, tr, mode: kind === 'elim' ? 'elim' : tr === ARENA_I ? 'arena' : kind === 'time' ? 'time' : 'race', level: kind === 'win' && R() < .4 ? 'hard' : 'normal', lives: 1 + Math.floor(R() * 2), laps: 3, n: 0 };
  if (kind === 'time') D.n = medalTimes(tr)[1]; if (kind === 'tricks') D.n = 1200 + 200 * Math.floor(R() * 5); if (kind === 'coins') D.n = 20 + 5 * Math.floor(R() * 3); if (kind === 'kos') { D.n = 2; D.lives = 3; } return D;
}
let dayLog = store('day'); if (!dayLog || typeof dayLog !== 'object') dayLog = {};
function dayDone() { return dayLog.last === dayKey(); }
function dayStreak() { const y = new Date(); y.setDate(y.getDate() - 1); return dayLog.last === dayKey() || dayLog.last === dayKey(y) ? dayLog.n || 0 : 0; }
/* Le défi est-il réussi ? me = ma voiture, pos = ma place. */
function dayWon(D, me, pos) { return D.kind === 'time' ? me.laps.some(t => t <= D.n) : D.kind === 'tricks' ? me.score >= D.n : D.kind === 'coins' ? me.coins >= D.n : D.kind === 'kos' ? me.kos >= D.n : pos === 1; }
function dayReward() { const n = dayStreak() + 1; dayLog = { last: dayKey(), n }; store('day', dayLog); return 120 + 20 * Math.min(5, n - 1); }

/* ---------- gains à la fin d'une course ---------- */
const RANK_COINS = [40, 25, 15, 5];
function payout(me, pos, mode) {
  const g = { rank: mode === 'cup' ? CUP_COINS[pos - 1] : mode === 'time' ? 0 : RANK_COINS[pos - 1], coins: me.coins * 2, figs: Math.round(me.score / 60), kos: MODE === 'arena' ? me.kos * 15 : 0, medal: 0 };
  if (mode === 'time' && me.laps.length) { const b = Math.min(...me.laps), was = medalOf(trackIdx, GHOST.first && GHOST.first.t), now = medalOf(trackIdx, b); g.medal = Math.max(0, now - was) * 40; g.now = now; }
  g.total = g.rank + g.coins + g.figs + g.kos + g.medal; return g;
}
