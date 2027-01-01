'use strict';
/* Jeu en ligne : un joueur crée une partie et donne son code, les autres le rejoignent (4 joueurs au plus, les places libres vont aux ordinateurs).
   Chaque appareil simule sa propre voiture ; celui de l'hôte simule aussi les ordinateurs. Chacun envoie l'état de ses voitures 20 fois par seconde,
   et affiche celles des autres en prolongeant leur dernier état connu. Les appareils se parlent directement (WebRTC, bibliothèque PeerJS) après une
   mise en relation par un serveur public ; les messages des autres joueurs passent par l'appareil de l'hôte. */
const NET = { on: false, host: false, code: '', me: '', hostId: '', seat: -1, ready: 0, phase: 'off', raceN: -1, hs: null, peers: new Map(), tx: null,
  off: 0, rtt: -1, samples: [], lastEcho: -1, ev: [], evSeq: 0, idN: 0, sendT: 0, propT: 0, dirty: false, scene: '', roster: '', tries: 0, link: true, back: 0, openAt: 0, badV: false, cards: new Map(), cr: 1 };
const NET_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PEER_PREFIX = 'minibolides-', PEER_OLD = ['minibolides-v6-', 'minibolides-v5-'], NET_V = 20;   // NET_V : à augmenter quand un circuit ou les messages changent, deux versions différentes du jeu ne jouent pas ensemble
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const fin = v => typeof v === 'number' && isFinite(v);

/* ---------- horloge commune : tout le monde compte le temps à l'heure de l'hôte ---------- */
function netNow() { return performance.now() + NET.off; }
function netCountdown() { return NET.hs && NET.hs.T0 ? (NET.hs.T0 - netNow()) / 1000 : 3; }
function netRaceClock() { return NET.hs && NET.hs.T0 ? Math.max(0, (netNow() - NET.hs.T0) / 1000) * SPD : 0; }
function netLive() { return NET.phase === 'race' || NET.phase === 'done'; }
function netId() { return NET.on ? (NET.seat + 1) * 100000 + (++NET.idN) : 0; }
/* Signale un événement de course aux autres joueurs (objet posé, caisse prise...). Les derniers événements sont renvoyés à chaque envoi, pour qu'aucun ne se perde. */
function netEv() {
  if (!NET.on || NET.phase !== 'race') return; const e = [++NET.evSeq];
  for (let i = 0; i < arguments.length; i++) { const v = arguments[i]; e.push(typeof v === 'number' ? r2(v) : v); }
  e.at = performance.now(); NET.ev.push(e); if (NET.ev.length > 16) NET.ev.shift();
}

/* ---------- liaison entre appareils (PeerJS) : l'hôte porte un identifiant tiré du code, les autres se connectent à lui ---------- */
/* Mise en relation : le serveur public oublie une partie dès que le téléphone de l'hôte perd sa liaison avec lui (autre appli à l'écran, réseau qui change).
   L'hôte s'y réinscrit donc sans relâche, et l'invité réessaie pendant une minute en disant à chaque fois où il en est. */
const NET_ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478?transport=tcp', 'turn:us-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' }], sdpSemantics: 'unified-plan' };   // relais publics fournis par défaut avec PeerJS
function txOpen(code, asHost, h) {
  const tx = { peer: null, id: '', conns: new Map(), up: null, closed: false, opened: false, failed: false }, goal = PEER_PREFIX + code.toLowerCase();
  let tryC = null, wait = 0, links = 0, state = '', probed = false; const until = performance.now() + 60000;
  const fail = why => { if (tx.closed || tx.failed || (why !== 'version' && tx.opened)) return; tx.failed = true; h.fail(why); }, step = s => { if (s !== state) { state = s; h.step(s); } };
  tx.send = g => {
    if (tx.closed) return;
    try { if (asHost) { const m = { a: [[tx.id, g]] }; for (const c of tx.conns.values()) if (c.open) c.send(m); } else if (tx.up && tx.up.open) tx.up.send({ p: g }); } catch (e) {}
  };
  /* Message isolé (profil, réglage de la voix), pour un seul joueur ou pour tous : il ne passe qu'une fois. */
  tx.tell = (q, to) => { if (tx.closed) return; try { if (asHost) { const m = { q: [tx.id, q] }; for (const [id, c] of tx.conns) if (c.open && (!to || to === id)) c.send(m); } else if (tx.up && tx.up.open) tx.up.send({ q, to: to || '' }); } catch (e) {} };
  tx.pcs = () => { const m = new Map(); if (asHost) { for (const [id, c] of tx.conns) if (c.open && c.peerConnection) m.set(id, c.peerConnection); } else if (tx.up && tx.up.peerConnection) m.set(goal, tx.up.peerConnection); return m; };
  tx.close = () => {
    const kill = () => { try { if (tx.peer) tx.peer.destroy(); } catch (e) {} }; tx.closed = true; clearTimeout(tx.timer); clearTimeout(tx.link); clearInterval(tx.watch);
    if (asHost && tx.conns.size) { for (const c of tx.conns.values()) try { c.send({ bye: 1 }); } catch (e) {} setTimeout(kill, 300); } else kill();      // l'hôte prévient avant de partir
  };
  tx.timer = setTimeout(() => fail('net'), 15000);
  let peer;
  if (typeof Peer === 'undefined') { setTimeout(() => fail('preview'), 0); return tx; }
  try { const opt = Object.assign({ debug: 0, config: NET_ICE }, window.__mbPeer || {}); peer = tx.peer = asHost ? new Peer(goal, opt) : new Peer(opt); } catch (e) { setTimeout(() => fail('net'), 0); return tx; }
  const relink = ms => { clearTimeout(tx.link); tx.link = setTimeout(() => { if (tx.closed || peer.destroyed || !peer.disconnected) return; try { peer.reconnect(); } catch (e) {} relink(6000); }, ms); };
  /* De retour à l'écran, ou réseau retrouvé : la liaison avec le serveur peut être morte sans que le téléphone le sache, on la refait. Les joueurs déjà reliés le restent. */
  tx.wake = () => { if (tx.closed || peer.destroyed || !tx.id) return; try { if (!peer.disconnected) peer.disconnect(); } catch (e) {} relink(150); };
  const again = ms => { const c = tryC; tryC = null; clearInterval(tx.watch); if (c) try { c.close(); } catch (e) {} clearTimeout(tx.timer); tx.timer = setTimeout(join, ms); };
  function join() {
    if (tx.closed || tx.failed || tx.up) return;
    if (performance.now() > until || links > 2) { fail(state === 'link' ? 'nolink' : state === 'asleep' ? 'asleep' : 'nohost'); return; }
    if (peer.disconnected) { tx.timer = setTimeout(join, 700); return; }
    const c = tryC = peer.connect(goal, { reliable: false, serialization: 'json' }), t0 = performance.now(); let bad = false; if (!c) { again(1500); return; } if (!state) step('search');
    c.on('open', () => { if (tx.closed || tx.up) return; tx.up = c; clearInterval(tx.watch); clearTimeout(tx.timer); tx.opened = true; h.open(tx.id); });
    c.on('data', d => { if (d && d.bye) h.bye(); else if (d && Array.isArray(d.a)) for (const q of d.a) if (Array.isArray(q) && typeof q[0] === 'string' && q[1] && typeof q[1] === 'object') h.peer(q[0], q[1]); if (d && Array.isArray(d.q) && typeof d.q[0] === 'string') h.note(d.q[0], d.q[1]); });
    c.on('close', () => { if (tx.up === c && !tx.closed) h.lost(); }); c.on('error', () => { bad = true; });
    tx.watch = setInterval(() => {                // où en est-on ? L'hôte a répondu : reste à relier les deux téléphones. Personne ne répond : son jeu est en veille.
      if (tryC !== c || tx.up) return; const pc = c.peerConnection, el = performance.now() - t0, there = !!(pc && pc.remoteDescription);
      if (there) step('link'); else if (el > 9000) step('asleep'); if (bad || (there && el > 20000) || (!there && el > 14000)) { if (there || state === 'link') links++; again(1200); }
    }, 300);
    if (!probed) { probed = true; for (const old of PEER_OLD) { const o = peer.connect(old + code.toLowerCase(), { reliable: false, serialization: 'json' }); if (!o) continue; o.on('error', () => {}); let n = 0; const T = setInterval(() => { if (o.peerConnection && o.peerConnection.remoteDescription && !tx.opened) fail('old'); if (tx.closed || tx.failed || tx.opened || ++n > 24) { clearInterval(T); try { o.close(); } catch (e) {} } }, 500); } }   // l'hôte a-t-il une ancienne version du jeu ?
  }
  peer.on('open', id => { if (tx.closed) return; tx.id = id; clearTimeout(tx.link); h.link(true); if (asHost) { clearTimeout(tx.timer); if (!tx.opened) { tx.opened = true; h.open(id); } } else if (!wait) { wait = 1; clearTimeout(tx.timer); join(); } });
  peer.on('connection', c => {
    if (!asHost || tx.conns.size >= 7) { try { c.close(); } catch (e) {} return; }
    c.on('open', () => { tx.conns.set(c.peer, c); });
    c.on('data', d => {                           // l'hôte reçoit l'état d'un joueur et le fait suivre aux autres
      if (d && d.q && typeof d.q === 'object') { const to = typeof d.to === 'string' ? d.to : ''; if (!to || to === tx.id) h.note(c.peer, d.q); if (to !== tx.id) for (const [id, o] of tx.conns) if (o !== c && o.open && (!to || to === id)) { try { o.send({ q: [c.peer, d.q] }); } catch (e) {} } return; }
      if (!d || !d.p || typeof d.p !== 'object') return; h.peer(c.peer, d.p);
      const m = { a: [[c.peer, d.p]] }; for (const o of tx.conns.values()) if (o !== c && o.open) { try { o.send(m); } catch (e) {} }
    });
    c.on('close', () => { if (tx.conns.get(c.peer) === c) { tx.conns.delete(c.peer); h.leave(c.peer); } });
    c.on('error', () => {});
  });
  peer.on('error', e => {
    const t = e && e.type; if (t === 'unavailable-id') fail('taken'); else if (t === 'peer-unavailable') { if (!asHost && !tx.up && String(e.message).includes(goal)) { step('absent'); again(1500); } } else if (!tx.id) fail('net');
  });
  peer.on('disconnected', () => { if (tx.closed || peer.destroyed || !tx.id) return; h.link(false); relink(1200); });      // serveur de mise en relation perdu : les liaisons entre appareils continuent, on s'y réinscrit
  return tx;
}

/* ---------- créer, rejoindre, quitter ---------- */
function netNewCode() { let s = ''; for (let i = 0; i < 5; i++) s += NET_ALPHA[Math.floor(Math.random() * NET_ALPHA.length)]; return s; }
/* Places de la partie : quatre sur un circuit, jusqu'à huit dans l'arène (réglage np de l'hôte). */
const netCap = hs => hs && hs.m === 'arena' ? hs.np : 4, netSeats = hs => Array.from({ length: netCap(hs || NET.hs) }, (_, k) => k);
function netShuffle(hs) { return netSeats(hs).sort(() => Math.random() - .5); }
function netStop() { NET.cards.clear(); if (NET.tx) NET.tx.close(); NET.tx = null; NET.on = false; NET.phase = 'off'; NET.peers.clear(); NET.hs = null; NET.seat = -1; NET.ready = 0; NET.raceN = -1; NET.scene = ''; NET.roster = ''; NET.off = 0; NET.rtt = -1; NET.samples = []; NET.lastEcho = -1; NET.ev = []; voxStop(); }
function netLeave() { netStop(); NET.code = ''; }
function netAbort(why) { netLeave(); onlineClosed(why); }
function netCreate() { NET.tries = 0; NET.back = 0; netStart(netNewCode(), true); }
function netJoin(code) { NET.tries = 0; NET.back = 0; netStart(code, false); }
/* La liaison avec l'hôte est tombée : on revient tout seul dans sa partie, pendant une minute au plus. */
function netRejoin() { const code = NET.code, n = NET.back + 1; if (n > 5) { netAbort('lost'); return; } netStop(); onlineClosed('back'); NET.tries = 0; NET.back = n; netStart(code, false); }
function netStart(code, asHost) {
  netStop(); NET.code = code; NET.host = asHost; NET.hostId = PEER_PREFIX + code.toLowerCase(); NET.phase = 'join'; NET.link = true; NET.badV = false; NET.openAt = 0;
  const tx = NET.tx = txOpen(code, asHost, {
    open(id) {
      if (NET.tx !== tx) return; NET.me = id; NET.on = true; NET.dirty = true; NET.openAt = performance.now();
      if (asHost) { NET.seat = 0; NET.hs = { v: NET_V, ph: 'lobby', n: 1, lv: 1, m: NET_MODES.includes(uiMode) ? uiMode : 'race', df: levelSet, lf: livesSet, tr: uiMode === 'arena' ? arenaPick : trackPick, lp: lapsSet, sp: speedSet, np: carsSet, wx: wxSet, wk: wxPlan('race', wxSet), seats: { [id]: 0 } }; NET.hs.grid = netShuffle(); netEnterLobby(); } else netWait();
    },
    peer(id, g) { if (NET.tx === tx) netRecv(id, g); },
    note(id, q) { if (NET.tx === tx && q && typeof q === 'object') netNote(id, q); },
    leave(id) { if (NET.tx === tx) { NET.peers.delete(id); NET.cards.delete(id); NET.dirty = true; } },
    fail(why) {
      if (NET.tx !== tx) return; if (why === 'taken' && asHost && NET.tries++ < 4) { netStart(netNewCode(), true); return; }
      if (why === 'net' && NET.tries++ < 2) { setTimeout(() => { if (NET.tx === tx) netStart(code, asHost); }, 1200); return; }      // réseau hésitant : deux autres essais avant de renoncer
      netAbort(why === 'taken' ? 'net' : NET.back && why !== 'old' ? 'lost' : why);
    },
    step(s) { if (NET.tx === tx && !NET.back) onlineStep(s); }, link(ok) { if (NET.tx === tx && NET.link !== ok) { NET.link = ok; NET.dirty = true; } },
    lost() { if (NET.tx === tx) netRejoin(); }, bye() { if (NET.tx === tx) netAbort('bye'); },
  });
}

/* ---------- places et joueurs ---------- */
function netSeatPeer(k) { const s = NET.hs && NET.hs.seats; if (s) for (const id in s) if (s[id] === k) return id; return null; }
function netOwner(k) { return netSeatPeer(k) || NET.hostId; }          // les voitures sans joueur sont celles de l'hôte (ordinateurs)
function netSeatTaken(k) { return !!netSeatPeer(k); }
function netSeatHost(k) { return netSeatPeer(k) === NET.hostId; }
function netIsReady(k) { const id = netSeatPeer(k), lv = NET.hs ? NET.hs.lv : -1; if (!id) return false; if (id === NET.me) return NET.ready === lv; const P = NET.peers.get(id); return !!(P && P.g && P.g.rd === lv); }
function netToggleReady() { NET.ready = NET.hs && NET.ready !== NET.hs.lv ? NET.hs.lv : 0; NET.dirty = true; NET.sendT = 0; }
/* Description de la course pour startRace : ma voiture, l'ordre sur la grille, qui est piloté par une personne, qui est simulé sur cet appareil. */
function netScene() {
  const hs = NET.hs, S = netSeats(), pl = S.map(k => hs.ph === 'lobby' ? netSeatTaken(k) : Array.isArray(hs.pl) && hs.pl.includes(k));
  return { seat: NET.seat, order: hs.grid, pl, local: S.map(k => k === NET.seat || (NET.host && !netSeatTaken(k))) };
}
function netEnterLobby() { NET.phase = 'lobby'; NET.ready = 0; NET.dirty = true; NET.sendT = 0; onlineLobby(); }
function netWait() { NET.phase = 'wait'; NET.dirty = true; onlineWait(); }
function netBeginRace() { NET.phase = 'race'; NET.raceN = NET.hs.n; NET.ready = 0; NET.ev = []; NET.idN = 0; NET.propT = 0; NET.sendT = 0; onlineGo(); }

/* ---------- l'hôte : attribue les places, lance la course, annonce le classement ---------- */
function netHostTick(now) {
  const hs = NET.hs, seats = hs.seats;
  for (const id in seats) { if (id === NET.me) continue; const P = NET.peers.get(id); if (!P || now - P.at > 10000) netDrop(id); }   // joueur parti ou muet depuis 10 s
  if (hs.ph !== 'lobby') return;
  for (const P of NET.peers.values()) {
    if (P.g && P.g.v !== NET_V) { if (!NET.badV) { NET.badV = true; NET.dirty = true; } continue; } if (P.id in seats) continue; const used = Object.values(seats), free = netSeats().find(k => !used.includes(k)); if (free === undefined) break;
    seats[P.id] = free; NET.dirty = true; NET.sendT = 0;
  }
  if (!document.hidden && NET.ready === hs.lv && Object.keys(seats).every(id => netIsReady(seats[id]))) {   // tout le monde est prêt : départ dans 3 secondes et demie
    hs.ph = 'go'; hs.T0 = Math.round(performance.now() + 3600); hs.pl = Object.values(seats); netBeginRace(); netSend();
  }
}
/* Un joueur est parti : sa place se libère ; en course, un ordinateur reprend sa voiture là où elle est. */
function netDrop(id) {
  const hs = NET.hs, k = hs.seats[id]; delete hs.seats[id]; NET.peers.delete(id); NET.cards.delete(id); NET.dirty = true; NET.sendT = 0;
  if (hs.ph === 'lobby') return; if (Array.isArray(hs.pl)) hs.pl = hs.pl.filter(q => q !== k);
  const c = netLive() ? cars[k] : null; if (!c || !c.net) return;
  c.net = false; c.pl = false; c.human = false; c.auto = true; c.nt = null; if (c.out) return; c.jam = c.flat = 0; c.flipA = null; c.flip = 0; c.loop = c.tube = null; c.cut = null; c.carry = null; c.gy0 = null; c.dead = c.dead > 0 ? .5 : 0; c.boost = 0; c.shield = 0; c.inv = 1;
  c.spin = 0; c.tumble = 0; c.tumbleRate = 0; c.vy = 0; c.air = c.y > 1; c.spinOut = 0; c.stuckT = 0; c.offT = 0; c.aiPlan = -1;
}
/* Règles de la partie, choisies par l'hôte. m : mode, tr : décor, lp : tours, df : difficulté, lf : vies, sp : vitesse, wx : météo voulue (ou « auto »), wk : météo de cette course. */
function netRules(hs) { return NET_MODES.includes(hs.m) && LV.includes(hs.df) && LIFE_CHOICES.includes(hs.lf) && CAR_CHOICES.includes(hs.np) && LAP_CHOICES.includes(hs.lp) && SPEED_LIST.includes(hs.sp) && METEO_LIST.includes(hs.wk) && (hs.wx === 'auto' || hs.wx === hs.wk) && !!THEMES[hs.tr] && isArena(hs.tr) === (hs.m === 'arena'); }
function netHostSet(f, v) {
  const hs = NET.hs; if (!NET.host || !hs || hs.ph !== 'lobby' || !['m', 'tr', 'lp', 'df', 'lf', 'sp', 'np', 'wx'].includes(f) || hs[f] === v) return; const q = Object.assign({}, hs, { [f]: v }); if (f === 'm') q.tr = v === 'arena' ? arenaPick : trackPick; if (f === 'wx') q.wk = wxPlan('race', v);
  if (!netRules(q)) return; const cap = netCap(q), S = hs.seats, ids = Object.keys(S); if (ids.length > cap) { NET.msg = Tn('onTooMany', { n: ids.length, c: cap }); NET.dirty = true; return; } NET.msg = '';
  hs[f] = v; hs.tr = q.tr; hs.wk = q.wk; for (const id of ids) if (S[id] >= cap) S[id] = netSeats().find(k => !Object.values(S).includes(k));      // moins de places : les derniers arrivés se décalent
  if (hs.grid.length !== cap) hs.grid = netShuffle(); hs.lv++; netEnterLobby();
}
function netHostLobby() {                         // après une course : retour au salon pour tout le monde
  const hs = NET.hs; if (!NET.host) return; hs.ph = 'lobby'; hs.n++; hs.lv++; hs.wk = wxPlan('race', hs.wx); hs.grid = netShuffle(); delete hs.T0; delete hs.pl; delete hs.res; delete hs.out; netEnterLobby();
}
function netHostDone(sorted) { const hs = NET.hs; hs.ph = 'done'; hs.res = sorted.map(c => [c.id, c.finished ? r2(c.time) : -1, c.out ? 1 : 0, c.kos]); NET.phase = 'done'; netSend(); }

/* ---------- un joueur : suit ce que l'hôte annonce ---------- */
function netHostState(hs) {
  if (hs && typeof hs === 'object' && hs.v !== NET_V) { netAbort('version'); return; }
  if (!hs || typeof hs !== 'object' || !hs.seats || typeof hs.seats !== 'object' || !Array.isArray(hs.grid) || !netRules(hs) || hs.grid.slice().sort().join('') !== netSeats(hs).join('') || !fin(hs.n) || !fin(hs.lv)) return;
  NET.hs = hs; const s = hs.seats[NET.me]; NET.seat = netSeats().includes(s) ? s : -1;
  const roster = JSON.stringify(hs.seats) + hs.ph; if (roster !== NET.roster) { NET.roster = roster; NET.dirty = true; }
  if (hs.ph === 'lobby') {
    const scene = hs.n + '|' + hs.lv + '|' + [hs.tr, hs.lp, hs.m, hs.df, hs.lf, hs.sp, hs.np, hs.wk].join() + '|' + hs.grid.join('') + '|' + NET.seat;
    if (NET.seat < 0) { if (NET.phase !== 'wait') netWait(); } else if (NET.phase !== 'lobby' || NET.scene !== scene) { NET.scene = scene; netEnterLobby(); }
  } else if (hs.ph === 'go') {
    if (NET.raceN === hs.n && netLive() && NET.seat >= 0) { for (const c of cars) c.pl = Array.isArray(hs.pl) && hs.pl.includes(c.id); if (MODE === 'elim' && Array.isArray(hs.out)) for (const k of hs.out) if (cars[k] && !cars[k].out) eliminate(cars[k]); }   // un joueur parti en cours de route devient un ordinateur
    else if (NET.seat >= 0 && Array.isArray(hs.pl) && hs.pl.includes(NET.seat) && fin(hs.T0)) netBeginRace();
    else if (NET.phase !== 'wait') netWait();
  } else if (hs.ph === 'done') {
    if (NET.phase === 'race' && NET.raceN === hs.n && NET.seat >= 0) netResults(hs.res); else if (NET.phase !== 'done' && NET.phase !== 'wait') netWait();
  }
}
function netResults(res) {
  NET.phase = 'done'; const sorted = [];
  if (Array.isArray(res)) for (const q of res) { const c = Array.isArray(q) ? cars[q[0]] : null; if (!c || sorted.includes(c)) continue; c.finished = fin(q[1]) && q[1] >= 0; if (c.finished) c.time = q[1]; c.out = !!q[2]; if (fin(q[3])) c.kos = q[3]; sorted.push(c); }
  for (const c of cars) if (!sorted.includes(c)) sorted.push(c);
  gstate = 'done'; if (onRaceEnd) onRaceEnd(sorted);
}

/* ---------- nom et tête des joueurs ----------
   Chacun annonce le numéro de sa carte dans son état ; celui qui ne l'a pas encore la demande. La tête (photo détourée + relief) est trop grosse pour un seul message :
   elle voyage en morceaux, et l'on ne redemande que ceux qui manquent. */
const CARD_BIT = 12000, CARD_BITS = 11;
function netCard(P, now) { const C = NET.cards.get(P.id), r = P.g.cr; if (!fin(r) || (C && C.r === r) || now - (P.cardT || -1e9) < 1500) return; P.cardT = now; const B = P.bits, m = B && B.r === r ? B.L.map((d, i) => d === null ? i : -1).filter(i => i >= 0) : null; NET.tx.tell(m ? { y: 'card?', m } : { y: 'card?' }, P.id); }
function netNote(id, q) {
  if (q.y === 'card?') { const C = PROF[0], hd = C.on && C.f && C.g ? C.g + C.f : '', all = hd + C.v, t = Math.max(1, Math.ceil(all.length / CARD_BIT)); for (let i = 0; i < t; i++) if (!Array.isArray(q.m) || q.m.includes(i)) NET.tx.tell({ y: 'card', r: NET.cr, n: C.n, h: C.h, m: C.m, c: C.c, b: C.b, e: C.e, l: hd.length, k: myLook(), i, t, d: all.substr(i * CARD_BIT, CARD_BIT) }, id); }
  else if (q.y === 'card') {
    const P = NET.peers.get(id); if (!fin(q.r) || !P) return; if (typeof q.d !== 'string') { NET.cards.set(id, { r: q.r, n: cleanName(q.n), f: goodFace(q.f), g: '', h: 'casque', m: 'patate', v: '', e: 'normal', on: true }); NET.dirty = true; return; }      // carte d'une ancienne version : la photo reste dans les listes
    if (!Number.isInteger(q.t) || q.t < 1 || q.t > CARD_BITS || !Number.isInteger(q.i) || q.i < 0 || q.i >= q.t || q.d.length > CARD_BIT) return; let B = P.bits; if (!B || B.r !== q.r || B.L.length !== q.t) B = P.bits = { r: q.r, L: new Array(q.t).fill(null) }; B.L[q.i] = q.d; if (B.L.includes(null)) return;
    const all = B.L.join(''), l = Number.isInteger(q.l) ? clamp(q.l, 0, all.length) : 0, g = goodRelief(all.slice(0, Math.min(l, 3960))); P.bits = null; NET.cards.set(id, { r: q.r, n: cleanName(q.n), f: g ? goodFace(all.slice(3960, l)) : '', g, h: goodHat(q.h), m: goodMug(q.m), c: goodCoif(q.c), b: goodBarbe(q.b), v: goodCri(all.slice(l)), e: goodFx(q.e), k: cleanLook(q.k), on: true }); NET.dirty = true; if (NET.on) dressAll();
  } else voxNote(id, q);
}

/* ---------- réception ---------- */
function netRecv(id, g) {
  if (!fin(g.k)) return; const now = performance.now();
  let P = NET.peers.get(id); if (!P) { P = { id, k: -1, kAt: 0, at: 0, ev: -1, g: null }; NET.peers.set(id, P); NET.dirty = true; }
  if (g.k <= P.k) return;                         // arrivé dans le désordre : on garde le plus récent
  if (!P.g || P.g.rd !== g.rd) NET.dirty = true;
  P.k = g.k; P.kAt = now; P.at = now; P.g = g; netCard(P, now);
  if (!NET.host && id === NET.hostId) { netClock(g, now); if (g.hs) netHostState(g.hs); }
  if (!NET.on || !netLive() || g.rn !== NET.raceN) return;
  if (Array.isArray(g.c) && fin(g.t)) for (const s of g.c) {
    if (!Array.isArray(s) || s.length < 22 || !s.every(fin)) continue; const c = cars[s[0]];
    if (c && c.net && netOwner(c.id) === id) netApplyCar(c, s, g.t);
  }
  if (Array.isArray(g.ev)) for (const e of g.ev) if (Array.isArray(e) && fin(e[0]) && e[0] > P.ev) { P.ev = e[0]; netEvent(e); }
  if (id === NET.hostId && Array.isArray(g.pp)) netProps(g.pp);
}
/* Écart entre mon horloge et celle de l'hôte : l'hôte renvoie mon dernier horodatage et le temps qu'il l'a gardé ; on retient la mesure au trajet le plus court. */
function netClock(g, now) {
  if (!NET.samples.length) NET.off = g.k - now;
  const e = g.e && g.e[NET.me]; if (!Array.isArray(e) || !fin(e[0]) || !fin(e[1]) || e[0] === NET.lastEcho) return; NET.lastEcho = e[0];
  const rtt = now - e[0] - e[1]; if (rtt < 0 || rtt > 3000) return;
  NET.samples.push([rtt, g.k + rtt / 2 - now]); if (NET.samples.length > 16) NET.samples.shift();
  let b = NET.samples[0]; for (const q of NET.samples) if (q[0] < b[0]) b = q; NET.off = b[1]; NET.rtt = b[0];
}
/* État d'une voiture, en 22 nombres. */
function netCarState(c) {
  const f = (c.boost > 0 ? 1 : 0) | (c.shield > 0 ? 2 : 0) | (c.dead > 0 && !(c.carry && c.carry.wait <= 0) ? 4 : 0) | (c.finished ? 8 : 0) | (c.air ? 16 : 0) | (c.inv > 0 ? 32 : 0) | (c.slip > 75 && !c.air ? 64 : 0) | (c.carry && c.carry.wait <= 0 ? 128 : 0);
  return [c.id, r1(c.x), r1(c.z), r1(c.y), r3(wrapPi(c.a)), Math.round(c.vx), Math.round(c.vz), Math.round(c.vy), r2(c.steerV), f, Math.round(c.hp), c.wheelOff, c.lap, c.prog, r2(c.time), r2(c.tumble), c.loop ? r3(c.loop.th) : -9, r2(c.flip), c.lives, (c.out ? 1 : 0) | (c.jam > 0 ? 2 : 0) | (c.flat > 0 ? 4 : 0) | (c.wet > 0 ? 8 : 0), c.tube ? r3(c.tube.ph) : -9, c.tube ? r3(c.tube.b) : 0];                  // -9 : pas dans un looping, pas dans un tuyau
}
function netApplyCar(c, s, t) {
  if (c.out) return; if (MODE === 'arena') { c.lives = clamp(s[18] | 0, 0, 3); if (s[19] & 1) { if (c.dead <= 0) { c.hp = 0; c.stage = 4; wreck(c); } c.lives = 0; c.out = true; c.outAt = raceTime; c.dead = 1e9; stats.outs++; tell('outArena', c); return; } }
  const p = c.nt, f = s[9], n = { t, x: s[1], z: s[2], y: s[3], a: s[4], vx: s[5], vz: s[6], vy: s[7], st: s[8], f, tu: s[15], th: s[16], fl: s[17], ph: s[20], tb: s[21], w: 0, snap: !p };
  if (p && t > p.t) { const q = (t - p.t) / 1000 * SPD; n.w = clamp(wrapPi(n.a - p.a) / q, -6, 6); if (n.th > -5 && p.th > -5) n.lw = clamp((n.th - p.th) / q, 0, 9); if (n.ph > -5 && p.ph > -5) n.wp = clamp(wrapPi(n.ph - p.ph) / q, -6, 6); }
  c.nt = n; c.lap = s[12] | 0; c.prog = ((s[13] | 0) % track.N + track.N) % track.N; c.finished = !!(f & 8); c.time = s[14];
  const hp = s[10], wasDead = c.dead > 0;
  if (f & 4) { if (!wasDead) { c.hp = 0; c.stage = 4; wreck(c); } c.dead = 1; return; }
  if (wasDead) { c.dead = 0; healCar(c, 100, true); c.hp = 100; c.stage = 0; c.wheelOff = -1; refreshVis(c); n.snap = true; }
  const st = hp < 24 ? 3 : hp < 48 ? 2 : hp < 72 ? 1 : 0;
  while (c.stage < st) { c.stage++; applyStage(c, c.stage, s[11] >= 0 && s[11] < 4 ? s[11] | 0 : 0); }
  if (st < c.stage) { c.stage = st; refreshVis(c); }
  if (hp < c.hp - .5) { c.hitT = .3; const d = c.hp - hp; c.hp = hp; showHit(c, undefined, undefined, Math.min(1, d / 11)); checkWing(c); } else if (hp > c.hp + 5) healCar(c, hp - c.hp); c.hp = hp;
}
function netEvent(e) {
  const t = e[1], ok = (a, b) => { for (let i = a; i <= b; i++) if (!fin(e[i])) return false; return true; };
  if (t === 'b') { const b = boxes[e[2]]; if (b && b.t <= 0) takeBox(b); }
  else if (t === 'w') { if (ok(2, 4) && wrenches.length < 6) spawnWrench(e[3], e[4], e[2], fin(e[5]) ? e[5] : 0); }
  else if (t === 'wp') { const k = wrenches.findIndex(w => w.id === e[2]); if (k >= 0) takeWrench(k); }
  else if (t === 'm') { const o = cars[e[8]]; if (o && ok(2, 7) && missiles.length < 12) spawnMissile(e[3], e[4], e[5], e[6], ((e[7] | 0) % track.N + track.N) % track.N, o, e[2]); }
  else if (t === 'o') { if (ok(2, 4) && oils.length < 16) spawnOil(e[3], e[4], e[2], fin(e[5]) ? e[5] : 0); }
  else if (t === 'n') { if (ok(2, 4) && mines.length < 16) spawnMine(e[3], e[4], e[2], fin(e[5]) ? e[5] : 0); }
  else if (t === 'nx') { const m = mines.find(q => q.id === e[2]); if (m && !m.dead) { m.dead = true; booms.push({ x: m.x, z: m.z, y: m.y, i: m.i, t: 0 }); } }
  else if (t === 'ko') { if (cars[e[2]]) creditKo(cars[e[2]], cars[e[3]]); }
  else if (t === 'p') { const o = cars[e[3]], q = cars[e[4]]; if (PRANKS[e[2]] && o && q && o !== q) prank(o, PRANKS[e[2]], q); }
  else if (t === 's') { if (ok(2, 3)) shockAt(e[2], e[3], cars[e[4]] || null, fin(e[5]) ? e[5] : 0); }
}
/* Les accessoires (pneus, caisses...) suivent ceux de l'hôte quand ils sont au repos, pour que tout le monde voie les mêmes obstacles. */
function netProps(pp) {
  for (let i = 0; i < props.length && i < pp.length; i++) {
    const p = props[i], q = pp[i]; if (!Array.isArray(q) || !p.alive) continue;
    if (!q[2]) { breakCrate(p); continue; }
    if (!fin(q[0]) || !fin(q[1]) || p.y > p.g + 1 || Math.hypot(p.vx, p.vz) > 30 || Math.hypot(q[0] - p.x, q[1] - p.z) < 24) continue;
    p.x = q[0]; p.z = q[1]; p.vx = p.vz = 0; p.i = nearestOn(track, p.x, p.z, p.y).i; p.y = p.g = groundY(track, p.x, p.z, p.i); p.vis.position.set(p.x, p.y + (p.kind === 'ball' ? p.r : 0), p.z);
  }
}

/* ---------- une voiture distante : on prolonge son dernier état connu et on corrige en douceur ---------- */
function stepRemote(c, dt) {
  if (c.hitT > 0) c.hitT -= dt; const n = c.nt; if (!n) return;
  const raw = (netNow() - n.t) / 1000, age = clamp(raw, 0, .3) * SPD, live = raw < .3 ? 1 : 0, tx = n.x + n.vx * age, tz = n.z + n.vz * age, k = 1 - Math.exp(-dt * 12);
  if (n.snap || Math.hypot(tx - c.x, tz - c.z) > 320) { c.x = tx; c.z = tz; c.y = n.y; c.a = n.a; n.snap = false; }
  else { c.x += n.vx * dt * live + (tx - c.x) * k; c.z += n.vz * dt * live + (tz - c.z) * k; c.a += wrapPi(n.a + n.w * age - c.a) * k; c.y += (n.y - c.y) * Math.min(1, dt * 18); }
  c.vx = n.vx * live; c.vz = n.vz * live; c.vy = n.vy; c.steerV += (n.st - c.steerV) * Math.min(1, dt * 12);
  const f = n.f; c.boost = f & 1 ? .2 : 0; c.boostPow = 1.9; c.shield = f & 2 ? 1 : 0; c.air = !!(f & 16); c.inv = f & 32 ? 1 : 0; c.tumble = n.tu; c.flip = n.fl;
  if (n.th > -5 && track.loops.length) {
    if (!c.loop) { let L = track.loops[0]; for (const q of track.loops) if (Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(L.x - c.x, L.z - c.z)) L = q; c.loop = { L, th: n.th, v: 430, w0: 0 }; }
    // dans le looping, la voiture reste posée sur la bande : on prolonge son avancée au lieu de lisser sa position dans l'espace
    const l = c.loop, w = n.lw === undefined ? 430 / l.L.R : n.lw, want = Math.min(TAU + (CAR_HL + 1) / l.L.R, n.th + w * age); l.v = w * l.L.R; l.th += w * dt * live + (want - l.th) * k; loopPose(l.L, l.th, 0, LPO); c.x = LPO.x; c.y = LPO.y; c.z = LPO.z; c.a = l.L.a;
  } else c.loop = null;
  const tub = tubeRemote(c, n, dt, age, live, k); if (!tub) { groundUnder(c); c.gy = GND.y; c.pitchG = GND.pitch; c.rollG = GND.roll; c.slope = c.air ? 0 : Math.sin(GND.pitch); if (!c.air && live && Math.abs(c.y - c.gy) < 40) c.y += (c.gy - c.y) * Math.min(1, dt * 30); }
  c.held = !!(f & 128); if (c.held) c.hand = .001; else if (c.hand > 0 && (c.hand += dt) > .7) c.hand = 0;
  const ramp = c.air || tub ? null : onRamp(c); if (ramp) c.rampA = RMP.pitch;
  c.ramp = ramp; if (c.dead > 0) return;
  const fx = Math.cos(c.a), fz = Math.sin(c.a);
  const vl = -c.vx * fz + c.vz * fx, soil = soilOf(c); c.slip = c.air || !live ? 0 : Math.abs(vl); c.slipS = clamp(vl / 260, -1, 1);
  if (live && !c.air) { muddy(c, soil, Math.hypot(c.vx, c.vz), clamp((c.slip - 60) / 170, 0, 1), dt); const k = Math.max(clamp((c.slip - 60) / 170, 0, 1), !soil.hard && Math.hypot(c.vx, c.vz) > 240 ? .1 : 0); if (k > 0) roost(c, soil, k, dt); gravelTurn(c, soil, Math.hypot(c.vx, c.vz), dt); if (soil.dig && !c.cut) rutCar(track, c, soil, dt); if (BK.on) bankHit(c, bankCar(c, Math.hypot(c.vx, c.vz), dt), Math.hypot(c.vx, c.vz), dt); }
  if (live) { if (soil.dig && !soil.hard && !c.air && !c.cut) c.rutD = rutUnder(c); coatStep(c, soil, Math.hypot(c.vx, c.vz), dt); }
  if (((f & 64) || c.boost > 0) && live && !c.air && (c.dustT -= dt) <= 0) {
    c.dustT = .05; if (c.boost > 0) puff(c.x - fx * 38, c.gy + 8, c.z - fz * 38, 0xffcf5a, 1, 40, 8, .5, 30, -30);
    if ((f & 64) && soil.hard) { const sv = Math.hypot(c.vx, c.vz), sa = sv > 30 ? Math.atan2(c.vz, c.vx) : c.a; for (const s of [-1, 1]) skidMark(c.x - fx * 30 - fz * 29 * s, c.z - fz * 30 + fx * 29 * s, 5.5, 0, sa, 13 + sv * .036, c.gy - Math.sin(c.pitchG) * 30 - Math.sin(c.rollG) * 29 * s, c.pitchG, c.rollG); }
  }
  if (c.stage >= 1 && (c.smokeT -= dt) <= 0) { c.smokeT = .2 - .04 * c.stage; damageSmoke(c); }
}

/* ---------- envoi, et suivi à chaque image ---------- */
function netSend() {
  const tx = NET.tx; if (!tx || !NET.on) return; const now = performance.now();
  const g = { v: NET_V, k: Math.round(now), t: Math.round(now + NET.off), s: NET.seat, rd: NET.ready, rn: netLive() ? NET.raceN : 0, cr: NET.cr, vo: VOX.mic ? 1 + VOX.talk : 0 };
  if (NET.host) { g.hs = NET.hs; const e = {}; for (const P of NET.peers.values()) e[P.id] = [P.k, Math.round(now - P.kAt)]; g.e = e; }
  if (netLive()) {
    if (NET.ev.length && now - NET.ev[0].at > 4000) NET.ev = NET.ev.filter(e => now - e.at <= 4000);
    g.c = cars.filter(c => !c.net).map(netCarState); g.ev = NET.ev;
    if (NET.host && now - NET.propT > 500) { NET.propT = now; g.pp = props.map(p => [r1(p.x), r1(p.z), p.alive ? 1 : 0]); }
  }
  tx.send(g);
}
function netFrame(dt) {
  if (!NET.on) return; const now = performance.now();
  if (NET.host) netHostTick(now);
  else { const H = NET.peers.get(NET.hostId), at = H ? H.at : NET.openAt; if (now - at > 15000) { netRejoin(); return; } if (H && NET.hs && now - NET.openAt > 20000) NET.back = 0; }   // plus de nouvelles de l'hôte
  voxFrame(dt); if ((NET.sendT -= dt) <= 0) { NET.sendT = netLive() ? (NET.peers.size > 3 ? .075 : .05) : .2; netSend(); }
}
/* Le jeu passe derrière une autre appli : au salon, on continue de donner signe de vie tant que le téléphone le permet. De retour, on se réinscrit aussitôt. */
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = performance.now(); return; } if (!NET.tx) return; const now = performance.now(); for (const P of NET.peers.values()) P.at = now; if (NET.on) NET.openAt = now;
  if (now - hidAt > 1500) NET.tx.wake && NET.tx.wake(); NET.sendT = 0;
});
addEventListener('online', () => { if (NET.tx && NET.tx.wake) NET.tx.wake(); });
setInterval(() => { if (document.hidden && NET.on && !netLive()) netFrame(1); }, 1000);
