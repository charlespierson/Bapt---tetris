'use strict';
/* Interface : écrans des joueurs (un seul, ou deux face à face), commandes, affichage, réglages par joueur, langue, boucle principale. */
const glCanvas = document.getElementById('gl'), hud = document.getElementById('hud'), hctx = hud.getContext('2d');
const $ = id => document.getElementById(id);
const FONT = '"Kanit",system-ui,sans-serif';
const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
const ITEM_COL = { recharge: '#12b5f5', missile: '#e5383b', oil: '#30323c', mine: '#565c6b', shield: '#1fb7b0', shock: '#a04be0', jam: '#7a3bdc', battery: '#c2452a', hand: '#d98a4a' };
const MSG_COL = { full: '#4fd8ff', cutOk: '#4be08a', cutNo: '#ff5b5b', lastLap: '#ffd24a', wreck: '#ff8a5b', birds: '#dfe9ff', gulls: '#dfe9ff', crows: '#dfe9ff', near: '#ffe08a', tow: '#9fe8ff', shower: '#9fe0ff', legs: '#7dffb0', ouch: '#ff8a5b', swing: '#ff8a5b', fall: '#ff8a5b', wing: '#ff8a5b', shell: '#ff8a5b', wheel: '#ff8a5b', drift1: '#ffb04a', drift2: '#c79bff', cart: '#ff8a5b', rock: '#ff8a5b', spray: '#9fe0ff', tide: '#9fe0ff', sent: '#c79bff', p_jam: '#c79bff', p_battery: '#ff8a5b', p_hand: '#ffcf9a', danger: '#ff5b5b', elim: '#ff5b5b', ko: '#7dffb0', life: '#ff8a5b', record: '#ffd24a', flop: '#ff8a5b', gift: '#4be08a', giftShell: '#4be08a', giftNew: '#4be08a', giftGauge: '#4fd8ff' };
let CW = 1, CH = 1, dpr = 1, dprCap = 2, safe = { t: 0, r: 0, b: 0, l: 0 };
let lang = 'fr', humans = 1, online = false, lowShadow = false, liteCars = false, perfT = 0, perfN = 0, lastSorted = null, cardKind = null, setOpen = false;
const cardHtml = ['', ''];
let views = [];                                  // un écran par joueur, ou la vue d'ensemble derrière le menu
const VIEW = { m: newView(), 0: newView(), 1: newView() }, miniCache = {};

/* ---------- nombre de tours ---------- */
const LAP_CHOICES = [3, 5, 7]; let lapsSet = 3; try { const n = +localStorage.getItem('mb-laps'); if (LAP_CHOICES.includes(n)) lapsSet = n; } catch (e) {} LAPS = lapsSet;
function setLaps(n) { lapsSet = n; if (gstate === 'menu') LAPS = n; try { localStorage.setItem('mb-laps', n); } catch (e) {} for (const k of LAP_CHOICES) $('laps-' + k).setAttribute('aria-pressed', k === n); }

/* ---------- langue ---------- */
const I18N = {
  fr: { sub: 'Buggies télécommandés : 4 voitures, tous les coups sont permis', laps: 'Tours', uturn: 'DEMI-TOUR !', sec: ',', players: 'Joueurs', p1: '1 joueur', p2: '2 face à face', decor: 'Décor', language: 'Langue', gfx: 'Image', gfxPhoto: 'Photo', gfxFast: 'Rapide', next: 'Continuer',
    help: 'Pour tourner, appuie à gauche ou à droite de ton écran. La jauge de boost se remplit toute seule, et deux fois plus vite si tu ne touches pas les murs. Plus elle est pleine, plus le boost est fort. Tiens un virage serré : la voiture dérape et charge un turbo, qui part quand tu redresses. Un raccourci coûte 50 %, 75 % ou 100 % de la jauge : avec assez de jauge tu le traverses à fond, sinon tu y roules moins vite. En ligne droite, la voiture prend de l\'élan ; colle une autre voiture pour profiter de l\'aspiration. Dans le gravier, tu ralentis, mais tu ne tapes pas tout de suite le mur. Les caisses « ? » donnent un objet, les cadeaux verts réparent la voiture et lui rendent sa carrosserie. Fonce dans les pigeons pour gagner du boost, mais gare à leur vengeance : une flaque ou la cascade rince l\'écran.',
    keys: 'Clavier : J1 ← → tourner, ↑ boost, Espace objet, ↓ marche arrière · J2 A D, W, E, S (positions d\'un clavier QWERTY).',
    player: 'Joueur', cpu: 'Ordi', ctrl: 'Commandes', arrows: 'Flèches ◀ ▶', arrowsSub: 'débutant', stick: 'Volant', stickSub: 'expert', side: 'Boost', left: 'À droite', right: 'À gauche', assist: 'Aide', aOn: 'Oui', aOnSub: 'garde l\'axe', aOff: 'Non', size: 'Taille', cam: 'Caméra', near: 'Proche', far: 'Lointaine', top: 'Dessus',
    ready: 'Prêt', readyOk: 'Prêt ✓', waiting: 'En attente de l\'autre joueur…', tall: 'Astuce : à deux, tiens le téléphone à la verticale pour avoir plus de place.', menu: 'Menu', lap: 'Tour', finished: 'Arrivé', start: 'Partez !',
    m_full: 'Boost plein !', m_cutOk: 'Raccourci !', m_cutNo: 'Jauge trop basse : moins vite', m_tow: 'Aspiration !', m_lastLap: 'Dernier tour !', m_wreck: 'En miettes !', m_birds: 'Pigeons ! +20 %', m_gulls: 'Mouettes ! +20 %', m_crows: 'Corbeaux ! +20 %', m_near: 'Frôlé ! +12 %', m_shower: 'Douche ! +12 %', m_legs: 'Entre les jambes !', m_ouch: 'Aïe !', m_swing: 'Attention à la balançoire !', m_fall: 'Tombé du pont !', m_wing: 'Aileron arraché !', m_shell: 'Carrosserie arrachée !', m_gift: 'Réparée !', m_giftShell: 'Carrosserie réparée !', m_giftNew: 'Comme neuve !', m_giftGauge: 'Cadeau ! +25 %', m_wheel: 'Roue perdue !', m_drift1: 'Super dérapage !', m_drift2: 'Dérapage de fou !',
    i_recharge: 'Recharge', i_missile: 'Missile', i_oil: 'Huile', i_mine: 'Mine', i_shield: 'Bouclier', i_shock: 'Onde de choc',
    pOn: 'En ligne', onCreate: 'Créer une partie', onJoin: 'Rejoindre', onType: 'Tape le code de la partie', onHint: 'Chacun joue sur son téléphone : un joueur crée la partie et donne son code aux autres.', onConnecting: 'Création de la partie…', onJoining: 'Connexion à la partie…',
    onTitle: 'Partie en ligne', onCode: 'Code', onShare: 'Donne ce code aux autres joueurs : dans leur menu, « En ligne », puis « Rejoindre ».', onCopy: 'Copier', onCopied: 'Copié ✓',
    you: 'toi', hostTag: 'hôte', leave: 'Quitter', mySet: 'Mes commandes', onStart: 'Départ dès que tous les joueurs sont prêts.', onWaitHost: 'L\'hôte va relancer une partie…',
    onRacing: 'Une course est en cours sans toi. Tu joueras la prochaine.', onFull: 'La partie est complète.',
    e_code: 'Tape le code à 5 caractères donné par l\'hôte.', e_nohost: 'Aucune partie trouvée avec le code {c}. Vérifie le code, et demande à ton ami de laisser le jeu ouvert à l\'écran. Il vous faut à tous les deux la dernière version du jeu.', e_lost: 'La connexion avec l\'hôte est perdue.', e_bye: 'L\'hôte a fermé la partie.',
    e_asleep: 'La partie existe, mais le téléphone de ton ami ne répond pas. Il doit revenir sur le jeu et le laisser à l\'écran. Réessaie ensuite.', e_nolink: 'La partie existe, mais vos deux téléphones n\'arrivent pas à se relier : c\'est souvent le réseau mobile qui bloque. Connectez-vous au même wifi, ou que l\'un partage sa connexion à l\'autre.',
    e_old: 'Ton ami a une ancienne version du jeu. Il doit installer la dernière, puis recréer la partie.', e_version: 'Vos deux jeux n\'ont pas la même version. Installez tous les deux la dernière, puis recréez la partie.', e_back: 'Connexion perdue. J\'essaie de te remettre dans la partie {c}…',
    s_search: 'Je cherche la partie {c}…', s_absent: 'Partie {c} introuvable pour l\'instant, je continue de chercher. Ton ami doit avoir le jeu ouvert à l\'écran.', s_asleep: 'La partie existe, mais le téléphone de ton ami ne répond pas encore. Il doit revenir sur le jeu.', s_link: 'Partie trouvée ! Je relie vos deux téléphones…',
    onKeep: 'Reviens vite ici après avoir envoyé le code, et laisse le jeu à l\'écran.', onTooMany: 'Vous êtes déjà {n} : ce choix ne laisse que {c} places.', onUnlink: 'Connexion perdue : les autres ne peuvent pas te trouver pour l\'instant. Je me reconnecte…', onBadV: 'Un joueur essaie d\'entrer avec une autre version du jeu : installez tous la dernière.',
    e_net: 'Le serveur qui met les joueurs en relation ne répond pas. Vérifie ta connexion internet, puis réessaie.', e_preview: 'Le jeu en ligne ne marche pas dans l\'aperçu sur claude.ai : utilise l\'appli ou l\'adresse web du jeu.',
    install: 'Installer l\'appli', iosHint: 'Pour installer le jeu sur iPhone ou iPad : dans Safari, touche le bouton Partager, puis « Sur l\'écran d\'accueil ».',
    win: 'Victoire !', again: 'Rejouer', settings: 'Réglages', racing: 'en course', sndOn: 'Son : oui', sndOff: 'Son : non', nogl: 'Ce navigateur ne peut pas afficher la 3D (WebGL indisponible). Essaie avec une version récente de Chrome ou de Safari.' },
  en: { sub: 'Radio-controlled buggies: 4 cars, anything goes', laps: 'Laps', uturn: 'U-TURN!', sec: '.', players: 'Players', p1: '1 player', p2: '2 face to face', decor: 'Scenery', language: 'Language', gfx: 'Picture', gfxPhoto: 'Photo', gfxFast: 'Fast', next: 'Continue',
    help: 'To steer, press the left or right side of your screen. The boost gauge fills by itself, and twice as fast if you stay off the walls. The fuller it is, the stronger the boost. Hold a tight turn: the car drifts and charges a turbo, released when you straighten up. A shortcut costs 50%, 75% or 100% of the gauge: with enough gauge you fly through it, otherwise you go slower. On straights the car builds up speed; tuck in behind another car to use its slipstream. Gravel slows you down before you reach the wall. "?" crates give an item, green gifts repair the car and put its bodywork back. Charge the pigeons to gain boost, but beware of their revenge: a puddle or the waterfall rinses the screen.',
    keys: 'Keyboard: P1 ← → steer, ↑ boost, Space item, ↓ reverse · P2 A D, W, E, S.',
    player: 'Player', cpu: 'CPU', ctrl: 'Controls', arrows: 'Arrows ◀ ▶', arrowsSub: 'beginner', stick: 'Wheel', stickSub: 'expert', side: 'Boost', left: 'On the right', right: 'On the left', assist: 'Assist', aOn: 'On', aOnSub: 'keeps you on track', aOff: 'Off', size: 'Size', cam: 'Camera', near: 'Close', far: 'Far', top: 'Top',
    ready: 'Ready', readyOk: 'Ready ✓', waiting: 'Waiting for the other player…', tall: 'Tip: for two players, hold the phone upright to get more room.', menu: 'Menu', lap: 'Lap', finished: 'Finished', start: 'Go!',
    m_full: 'Boost full!', m_cutOk: 'Shortcut!', m_cutNo: 'Low gauge: slower', m_tow: 'Slipstream!', m_lastLap: 'Final lap!', m_wreck: 'Wrecked!', m_birds: 'Pigeons! +20%', m_gulls: 'Seagulls! +20%', m_crows: 'Crows! +20%', m_near: 'Close call! +12%', m_shower: 'Shower! +12%', m_legs: 'Between the legs!', m_ouch: 'Ouch!', m_swing: 'Watch the swing!', m_fall: 'Off the bridge!', m_wing: 'Wing torn off!', m_shell: 'Bodywork gone!', m_gift: 'Repaired!', m_giftShell: 'Bodywork repaired!', m_giftNew: 'Good as new!', m_giftGauge: 'Gift! +25%', m_wheel: 'Lost a wheel!', m_drift1: 'Super drift!', m_drift2: 'Crazy drift!',
    i_recharge: 'Refill', i_missile: 'Missile', i_oil: 'Oil', i_mine: 'Mine', i_shield: 'Shield', i_shock: 'Shockwave',
    pOn: 'Online', onCreate: 'Create a game', onJoin: 'Join', onType: 'Type the game code', onHint: 'Everyone plays on their own phone: one player creates the game and gives the code to the others.', onConnecting: 'Creating the game…', onJoining: 'Joining the game…',
    onTitle: 'Online game', onCode: 'Code', onShare: 'Give this code to the other players: in their menu, "Online", then "Join".', onCopy: 'Copy', onCopied: 'Copied ✓',
    you: 'you', hostTag: 'host', leave: 'Leave', mySet: 'My controls', onStart: 'The race starts as soon as every player is ready.', onWaitHost: 'The host is about to start a new game…',
    onRacing: 'A race is in progress without you. You will play the next one.', onFull: 'The game is full.',
    e_code: 'Type the 5-character code given by the host.', e_nohost: 'No game found with code {c}. Check the code, and ask your friend to keep the game open on screen. You both need the latest version of the game.', e_lost: 'The connection to the host was lost.', e_bye: 'The host closed the game.',
    e_asleep: 'The game exists, but your friend\'s phone is not answering. They need to come back to the game and keep it on screen. Then try again.', e_nolink: 'The game exists, but your two phones cannot reach each other: mobile networks often block this. Join the same Wi-Fi, or share one phone\'s connection with the other.',
    e_old: 'Your friend has an old version of the game. They need to install the latest one, then create the game again.', e_version: 'Your two games are not the same version. Both install the latest one, then create the game again.', e_back: 'Connection lost. Trying to put you back into game {c}…',
    s_search: 'Looking for game {c}…', s_absent: 'Game {c} not found yet, still looking. Your friend must have the game open on screen.', s_asleep: 'The game exists, but your friend\'s phone is not answering yet. They need to come back to the game.', s_link: 'Game found! Connecting your two phones…',
    onKeep: 'Come straight back here after sending the code, and keep the game on screen.', onTooMany: 'There are already {n} of you: this choice only leaves {c} seats.', onUnlink: 'Connection lost: the others cannot find you right now. Reconnecting…', onBadV: 'A player is trying to join with another version of the game: everyone install the latest one.',
    e_net: 'The server that connects players is not answering. Check your internet connection, then try again.', e_preview: 'Online play does not work in the claude.ai preview: use the app or the game\'s web address.',
    install: 'Install the app', iosHint: 'To install the game on iPhone or iPad: in Safari, tap the Share button, then "Add to Home Screen".',
    win: 'You win!', again: 'Play again', settings: 'Settings', racing: 'racing', sndOn: 'Sound: on', sndOff: 'Sound: off', nogl: 'This browser cannot display 3D (WebGL unavailable). Try a recent version of Chrome or Safari.' },
};
for (const l in TXT) Object.assign(I18N[l], TXT[l]);
const T = k => I18N[lang][k] || k;
function ord(n) { return lang === 'fr' ? (n === 1 ? '1er' : n + 'e') : n + (['th', 'st', 'nd', 'rd'][n] || 'th'); }
try { const l = localStorage.getItem('mb-lang'); lang = l === 'fr' || l === 'en' ? l : ((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch (e) {}

/* ---------- réglages de chaque joueur (mémorisés sur l'appareil) ---------- */
const DEF_SET = { ctrl: 'arrows', side: 'left', size: 1, cam: 'near', assist: 'on' };
function loadSet(p) { let s = null; try { s = JSON.parse(localStorage.getItem('mb-set' + p)); } catch (e) {} return Object.assign({}, DEF_SET, s || {}); }
const PSET = [loadSet(0), loadSet(1)], READY = [false, false];
function saveSet(p) { try { localStorage.setItem('mb-set' + p, JSON.stringify(PSET[p])); } catch (e) {} }

/* ---------- écrans ---------- */
function layoutViews() {
  views = [];
  if (gstate === 'menu') { const V = VIEW.m; V.p = -1; V.x = 0; V.y = 0; V.w = CW; V.h = CH; V.flip = false; views.push(V); }
  else if (humans === 1) { const V = VIEW[0]; V.p = 0; V.ci = NET.on && NET.seat >= 0 ? NET.seat : 0; V.x = 0; V.y = 0; V.w = CW; V.h = CH; V.flip = false; V.ins = { l: safe.l, r: safe.r, b: safe.b, t: safe.t }; views.push(V); }
  else {                                         // deux joueurs face à face : l'écran du haut est retourné
    const h = Math.floor(CH / 2), A = VIEW[0], B = VIEW[1];
    A.p = 0; A.ci = 0; A.x = 0; A.y = CH - h; A.w = CW; A.h = h; A.flip = false; A.ins = { l: safe.l, r: safe.r, b: safe.b, t: 0 };
    B.p = 1; B.ci = 1; B.x = 0; B.y = 0; B.w = CW; B.h = h; B.flip = true; B.ins = { l: safe.r, r: safe.l, b: safe.t, t: 0 };
    views.push(A, B);
  }
  for (const V of views) layoutButtons(V);
  for (const p of [0, 1]) { const el = $('card' + p), V = views.find(v => v.p === p) || (p === 0 && cardKind === 'wait' ? views[0] : null); el.hidden = !V || !el.innerHTML; if (V) { el.style.left = V.x + 'px'; el.style.top = V.y + 'px'; el.style.width = V.w + 'px'; el.style.height = V.h + 'px'; el.classList.toggle('flip', V.flip); } }
  $('topbar').classList.toggle('mid', humans === 2 && gstate !== 'menu');
}
function resize() {
  CW = hud.clientWidth || innerWidth; CH = hud.clientHeight || innerHeight; dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  hud.width = Math.round(CW * dpr); hud.height = Math.round(CH * dpr);
  const cs = getComputedStyle($('probe')), p = k => parseFloat(cs[k]) || 0; safe = { t: p('paddingTop'), r: p('paddingRight'), b: p('paddingBottom'), l: p('paddingLeft') };
  resizeWorld(CW, CH, dpr); layoutViews(); for (const V of views) V.snap = true;
}

/* ---------- boutons : placés dans le repère de l'écran du joueur (origine en haut à gauche de son point de vue) ---------- */
function layoutButtons(V) {
  V.buttons = []; V.zone = null; if (V.p < 0) return;
  const s = PSET[V.p], ins = V.ins, k = s.size, r = clamp(Math.min(V.w, V.h * 1.8) * .072, 23, 44) * k, m = 10, g = 9, L = ins.l + m, R = V.w - ins.r - m, bot = V.h - ins.b - m;
  const left = s.side === 'left', add = (act, x, y, rad) => V.buttons.push({ act, x, y, r: rad }), rb = r * 1.18;
  if (s.ctrl === 'stick') {
    // volant d'un côté ; de l'autre, le boost dans le coin, l'objet et la marche arrière à côté
    const rs = r * 1.5, dir = left ? -1 : 1, bx = (left ? R : L) + dir * rb;
    add('stick', left ? L + rs : R - rs, bot - rs, rs); V.zone = { x0: left ? 0 : V.w * .5, x1: left ? V.w * .5 : V.w, y0: V.h * .3 };
    add('boost', bx, bot - rb, rb);
    if (V.w < 600 * k) { add('item', bx, bot - 2 * rb - g - r, r); add('back', bx + dir * (rb + g + r * .78), bot - r * .78, r * .78); }
    else { add('item', bx + dir * (rb + g + r), bot - r, r); add('back', bx + dir * (rb + 2 * g + 2 * r + r * .78), bot - r * .78, r * .78); }
  } else {
    // une flèche sous chaque pouce : gauche dans le coin gauche, droite dans le coin droit. Tout le côté de l'écran compte comme la flèche.
    const ra = r * 1.3, bSide = left ? 1 : -1, xb = left ? R - rb : L + rb, xi = left ? L + r : R - r;
    add('left', L + ra, bot - ra, ra); add('right', R - ra, bot - ra, ra);
    add('boost', xb, bot - 2 * ra - g - rb, rb); add('item', xi, bot - 2 * ra - g - r, r);
    add('back', left ? L + 2 * ra + g + r * .78 : R - 2 * ra - g - r * .78, bot - r * .78, r * .78);
  }
}
const pointers = new Map();                      // doigt -> { V, b } (bouton) ou { V, stick: true }
function findView(X, Y) { return views.find(V => V.p >= 0 && X >= V.x && X < V.x + V.w && Y >= V.y && Y < V.y + V.h); }
function toLocal(V, e) { const b = hud.getBoundingClientRect(), X = e.clientX - b.left, Y = e.clientY - b.top; return V.flip ? [V.x + V.w - X, V.y + V.h - Y] : [X - V.x, Y - V.y]; }
function hitButton(V, x, y) { let best = null, bd = 1e9; for (const b of V.buttons) { if (b.act === 'stick') continue; const d = Math.hypot(b.x - x, b.y - y); if (d < b.r * 1.4 && d < bd) { bd = d; best = b; } } return best; }
function syncTouch() {
  for (const i of input) { i.tl = false; i.tr = false; i.tb = false; }
  for (const q of pointers.values()) { const i = input[q.V.p]; if (q.side) { if (q.side < 0) i.tl = true; else i.tr = true; continue; } if (!q.b) continue; if (q.b.act === 'left') i.tl = true; if (q.b.act === 'right') i.tr = true; if (q.b.act === 'back') i.tb = true; }
}
function moveStick(V, x, y) {
  const s = V.stick, inp = input[V.p]; let dx = x - s.bx, dy = y - s.by, d = Math.hypot(dx, dy);
  if (d > s.r) { s.bx += dx * (1 - s.r / d); s.by += dy * (1 - s.r / d); dx = x - s.bx; dy = y - s.by; d = s.r; }   // le socle suit le doigt s'il va trop loin
  s.kx = x; s.ky = y;
  if (PSET[V.p].cam === 'top') {                 // vue de dessus : on pointe la direction voulue sur l'écran
    inp.rel = false; if (d < 7) { inp.sm = 0; return; } inp.sa = Math.atan2(dy / Math.cos(TOP_TILT), dx); inp.sm = Math.min(1, (d - 7) / 18);
  } else { inp.sm = 0; inp.rel = true; inp.sx = Math.abs(dx) < 5 ? 0 : clamp((dx - Math.sign(dx) * 5) / (s.r * .7), -1, 1); }   // vue poursuite : un volant, gauche / droite
}
function clearTouches() { pointers.clear(); for (const p of [0, 1]) { VIEW[p].stick = null; const i = input[p]; i.sm = 0; i.rel = false; i.sx = 0; i.tl = i.tr = i.tb = false; } }
hud.addEventListener('pointerdown', e => {
  if (gstate === 'menu' || gstate === 'done') return; e.preventDefault();
  const r = hud.getBoundingClientRect(), V = findView(e.clientX - r.left, e.clientY - r.top); if (!V) return;
  const [x, y] = toLocal(V, e), b = hitButton(V, x, y);
  if (b && b.act !== 'left' && b.act !== 'right') { pointers.set(e.pointerId, { V, b }); if (b.act === 'boost') input[V.p].boost = true; if (b.act === 'item') input[V.p].fire = true; syncTouch(); return; }
  const sb = V.buttons.find(q => q.act === 'stick');
  if (sb) { if (!V.stick && x >= V.zone.x0 && x <= V.zone.x1 && y >= V.zone.y0) { V.stick = { r: sb.r, bx: x, by: y, kx: x, ky: y }; pointers.set(e.pointerId, { V, stick: true }); try { hud.setPointerCapture(e.pointerId); } catch (er) {} } return; }
  // flèches : toucher n'importe où à gauche ou à droite de son écran fait tourner
  pointers.set(e.pointerId, { V, side: x < V.w / 2 ? -1 : 1 }); try { hud.setPointerCapture(e.pointerId); } catch (er) {} syncTouch();
});
hud.addEventListener('pointermove', e => {
  const q = pointers.get(e.pointerId); if (!q) return; const [x, y] = toLocal(q.V, e);
  if (q.stick) { if (q.V.stick) moveStick(q.V, x, y); return; }
  if (q.side) { const sd = x < q.V.w * .47 ? -1 : x > q.V.w * .53 ? 1 : q.side; if (sd !== q.side) { q.side = sd; syncTouch(); } }
});
const releasePointer = e => { const q = pointers.get(e.pointerId); if (!q) return; pointers.delete(e.pointerId); if (q.stick) { q.V.stick = null; const i = input[q.V.p]; i.sm = 0; i.rel = false; i.sx = 0; } syncTouch(); };
hud.addEventListener('pointerup', releasePointer); hud.addEventListener('pointercancel', releasePointer);
hud.addEventListener('contextmenu', e => e.preventDefault());

const KEYS = { ArrowLeft: [0, 'kl'], ArrowRight: [0, 'kr'], ArrowDown: [0, 'kb'], ArrowUp: [0, 'boost'], Space: [0, 'fire'], KeyA: [1, 'kl'], KeyD: [1, 'kr'], KeyS: [1, 'kb'], KeyW: [1, 'boost'], KeyE: [1, 'fire'], KeyQ: [1, 'fire'] };
addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k || gstate === 'menu' || gstate === 'done' || gstate === 'setup') return; e.preventDefault(); const i = input[humans === 1 ? 0 : k[0]]; if (k[1] === 'boost' || k[1] === 'fire') { if (!e.repeat) i[k[1]] = true; } else i[k[1]] = true; });
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k && k[1][0] === 'k') { input[k[0]][k[1]] = false; if (humans === 1) input[0][k[1]] = false; } });

/* ---------- dessin de l'affichage ---------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function bolt(c, s) { c.beginPath(); c.moveTo(2 * s, -9 * s); c.lineTo(-5 * s, 1 * s); c.lineTo(-.5 * s, 1 * s); c.lineTo(-2 * s, 9 * s); c.lineTo(5 * s, -1 * s); c.lineTo(.5 * s, -1 * s); c.closePath(); c.fill(); }
function itemIcon(c, it, s) {
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = '#fff'; c.strokeStyle = '#fff';
  if (it === 'recharge') { c.lineWidth = s * .15; c.beginPath(); c.arc(0, 0, s * .66, -.5, Math.PI * 1.5); c.stroke(); bolt(c, s / 17); }
  else if (it === 'missile') {
    c.rotate(-Math.PI / 4); rr(c, -s * .5, -s * .2, s * .8, s * .4, s * .08); c.fill();
    c.beginPath(); c.moveTo(s * .3, -s * .2); c.lineTo(s * .74, 0); c.lineTo(s * .3, s * .2); c.closePath(); c.fill();
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-s * .5, k * s * .2); c.lineTo(-s * .66, k * s * .46); c.lineTo(-s * .2, k * s * .2); c.closePath(); c.fill(); }
    c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(-s * .54, -s * .13); c.lineTo(-s * .92, 0); c.lineTo(-s * .54, s * .13); c.closePath(); c.fill();
  } else if (it === 'oil') { c.beginPath(); c.moveTo(0, -s * .72); c.bezierCurveTo(s * .1, -s * .3, s * .5, 0, s * .5, s * .25); c.arc(0, s * .25, s * .5, 0, Math.PI); c.bezierCurveTo(-s * .5, 0, -s * .1, -s * .3, 0, -s * .72); c.fill(); }
  else if (it === 'mine') { c.beginPath(); c.arc(0, 0, s * .42, 0, TAU); c.fill(); c.lineWidth = s * .16; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.beginPath(); c.moveTo(Math.cos(a) * s * .4, Math.sin(a) * s * .4); c.lineTo(Math.cos(a) * s * .72, Math.sin(a) * s * .72); c.stroke(); } }
  else if (it === 'shield') { c.lineWidth = s * .16; c.beginPath(); c.moveTo(0, -s * .68); c.lineTo(s * .56, -s * .42); c.lineTo(s * .5, s * .15); c.quadraticCurveTo(s * .3, s * .6, 0, s * .74); c.quadraticCurveTo(-s * .3, s * .6, -s * .5, s * .15); c.lineTo(-s * .56, -s * .42); c.closePath(); c.stroke(); }
  else if (it === 'jam' || it === 'battery' || it === 'hand') prankIcon(c, it, s);
  else if (it === 'shock') { c.lineWidth = s * .13; for (const r of [.2, .47, .74]) { c.beginPath(); c.arc(0, 0, s * r, 0, TAU); c.stroke(); } }
  c.restore();
}
function outlined(c, txt, x, y, size, col) { c.font = `800 ${Math.round(size)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = size * .11; c.lineJoin = 'round'; c.strokeStyle = 'rgba(15,18,30,.8)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); }
/* Petit plan du circuit vu de dessus (sert aussi d'aperçu des décors dans le menu). */
function paintMini(x, tr, flat) {
  const th = tr.def.theme, line = (sx, sz, n, closed) => { x.beginPath(); x.moveTo(sx[0], sz[0]); for (let i = 1; i < n; i++) x.lineTo(sx[i], sz[i]); if (closed) x.closePath(); x.stroke(); };
  x.lineJoin = 'round'; x.lineCap = 'butt';
  if (flat) { x.fillStyle = 'rgba(15,18,30,.55)'; { const B = miniBox(tr); rr(x, B.x, B.z, B.w, B.h, .033 * B.w); x.fill(); if (tr.arena) { const Y = tr.LY; x.fillStyle = 'rgba(255,255,255,.18)'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 60; x.beginPath(); x.ellipse(Y.cx, Y.cz, Y.rx, Y.rz, 0, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#ffb21f'; for (const b of tr.bumpers) { x.beginPath(); x.arc(b.x, b.z, Math.max(46, b.r), 0, TAU); x.fill(); } return; } } x.strokeStyle = '#ffb21f'; x.lineWidth = 120; for (const cu of tr.cuts) line(cu.sx, cu.sz, cu.M, false); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 180; line(tr.sx, tr.sz, tr.N, true); return; }
  x.fillStyle = th.ground; x.fillRect(0, 0, WW, WH); const gi = IMG.ground[tr.index]; if (gi) { const q = WW / 5; for (let a = 0; a < 5; a++) for (let b = 0; b * q < WH; b++) x.drawImage(gi, a * q, b * q, q, q); }
  x.strokeStyle = '#ffb21f'; x.lineWidth = 240; for (const cu of tr.cuts) line(cu.sx, cu.sz, cu.M, false); if (tr.street) { const S = tr.street, xc = (S.x0 + S.x1) / 2; x.fillStyle = '#b3b0a7'; x.fillRect(S.x0, 0, S.x1 - S.x0, WH); x.fillStyle = '#54575e'; x.fillRect(S.x0 + S.walk, 0, S.x1 - S.x0 - 2 * S.walk, WH); x.fillStyle = '#f4f3ec'; for (let z = 60; z < WH; z += 420) x.fillRect(xc - 22, z, 44, 210); }
  x.strokeStyle = th.kerbDark; x.lineWidth = 440; line(tr.sx, tr.sz, tr.N, true); x.strokeStyle = th.road; x.lineWidth = 370; line(tr.sx, tr.sz, tr.N, true);
  x.fillStyle = '#fff'; x.fillRect(tr.sx[0] - 26, tr.sz[0] - 185, 52, 370);
}
function miniBox(tr) { if (!tr.arena) return { x: 0, z: 0, w: WW, h: WH }; const Y = tr.LY, w = Math.max(2 * Y.rx + 300, (2 * Y.rz + 260) * WW / WH), h = w * WH / WW; return { x: Y.cx - w / 2, z: Y.cz - h / 2, w, h }; }
function drawMini(c, V, P) {
  const beside = V.w > 560, w = beside ? clamp(V.w * .19, 84, 168) : P.w, h = w * WH / WW, x0 = beside ? P.x - 8 - w : P.x, y0 = beside ? P.y : P.y + P.h + 7, B = miniBox(track), k = w / B.w, key = Math.round(w * dpr);
  let m = miniCache[key]; if (!m) { m = miniCache[key] = document.createElement('canvas'); m.width = key; m.height = Math.round(h * dpr); const x = m.getContext('2d'); x.scale(key / B.w, key / B.w); x.translate(-B.x, -B.z); paintMini(x, track, true); }
  c.drawImage(m, x0, y0, w, h);
  for (const g of wrenches) { const x = x0 + (g.x - B.x) * k, y = y0 + (g.z - B.z) * k; c.fillStyle = '#0b3d22'; c.fillRect(x - 4.5, y - 4.5, 9, 9); c.fillStyle = '#3df08c'; c.fillRect(x - 3.5, y - 3.5, 7, 7); c.fillStyle = '#e0242f'; c.fillRect(x - 1, y - 3.5, 2, 7); }      // les cadeaux de réparation
  for (const q of cars) { if (q.dead > 0 && !(q.ghost && !q.gone && gstate === 'race')) continue; c.fillStyle = q.ghost ? 'rgba(255,255,255,.6)' : q.color.css; c.beginPath(); c.arc(x0 + (q.x - B.x) * k, y0 + (q.z - B.z) * k, q.id === V.ci ? 5 : 3.4, 0, TAU); c.fill(); if (q.id === V.ci) { c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); } }
}
function drawButtons(c, V) {
  const car = cars[V.ci], inp = input[V.p], col = car.color.css;
  for (const b of V.buttons) {
    if (b.act === 'stick') {
      const s = V.stick, bx = s ? s.bx : b.x, by = s ? s.by : b.y;
      c.globalAlpha = s ? .5 : .36; c.fillStyle = 'rgba(15,18,30,.6)'; c.beginPath(); c.arc(bx, by, b.r, 0, TAU); c.fill(); c.globalAlpha = s ? 1 : .6; c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(s ? s.kx : bx, s ? s.ky : by, b.r * .44, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1; continue;
    }
    let it = car.item; if (car.roul > 0) it = ITEMS[Math.floor(simTime * 14) % ITEMS.length];
    const down = b.act === 'left' ? (inp.kl || inp.tl) : b.act === 'right' ? (inp.kr || inp.tr) : b.act === 'back' ? (inp.kb || inp.tb) : b.act === 'boost' ? car.boost > 0 : false, full = car.gauge >= .995;
    c.save(); c.translate(b.x, b.y);
    c.globalAlpha = b.act === 'item' && it ? .82 : 1; c.fillStyle = b.act === 'item' ? (it ? ITEM_COL[it] : 'rgba(14,16,22,.36)') : b.act === 'boost' && full ? 'rgba(214,140,20,.78)' : 'rgba(14,16,22,.44)';
    c.beginPath(); c.arc(0, 0, b.r, 0, TAU); c.fill(); if (down && b.act !== 'boost') { c.globalAlpha = .62; c.fillStyle = col; c.fill(); } c.globalAlpha = 1; c.lineWidth = 1.6; c.strokeStyle = down ? '#fff' : 'rgba(255,255,255,.55)'; c.stroke(); c.fillStyle = 'rgba(255,255,255,.94)';
    if (b.act === 'boost') {                     // l'anneau montre le niveau de la jauge
      c.lineWidth = b.r * .13; c.strokeStyle = full ? '#fff3b0' : '#6cc6ee'; c.beginPath(); c.arc(0, 0, b.r * .78, -Math.PI / 2, -Math.PI / 2 + TAU * car.gauge); c.stroke();
      c.fillStyle = car.gauge >= .12 ? '#fff' : 'rgba(255,255,255,.4)'; bolt(c, b.r / 19);
    } else if (b.act === 'item') { if (it) itemIcon(c, it, b.r * .82); else { c.globalAlpha = .5; c.font = `800 ${Math.round(b.r)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, 2); c.globalAlpha = 1; } }
    else if (b.act === 'back') { c.font = `800 ${Math.round(b.r * .95)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('R', 0, 2); }
    else { const s = b.act === 'left' ? -1 : 1, q = b.r * .38; c.beginPath(); c.moveTo(s * q, 0); c.lineTo(-s * q * .7, -q); c.lineTo(-s * q * .7, q); c.closePath(); c.fill(); }
    if (b.act === 'item' && car.item && car.itemT > 0) { const nm = T('i_' + car.item); c.globalAlpha = Math.min(1, car.itemT * 2.5); c.translate(0, -b.r - 15); c.font = `800 13px ${FONT}`; const tw = c.measureText(nm).width + 18; c.fillStyle = ITEM_COL[car.item]; rr(c, -tw / 2, -11, tw, 22, 11); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, 0, 1); c.globalAlpha = 1; }
    c.restore();
  }
}
/* Crottes de pigeon : quatre dessins préparés une fois. Une tache blanche irrégulière, ses éclaboussures, une ombre et un cœur verdâtre. */
let poopArt = null;
function makePoops() {
  poopArt = [0, 1, 2, 3].map(v => {
    const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); let sd = 71 + v * 137; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, lobes = [], drops = [];
    const n = 11 + v; for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * .4, ray = R() < .45, r = ray ? 66 + R() * 32 : 36 + R() * 22, w = ray ? 4.5 + R() * 5 : 13 + R() * 12; lobes.push([Math.cos(a) * r, Math.sin(a) * r, w]); if (R() < .75) { const q = r + 12 + R() * 16, s = 2.5 + R() * 6; drops.push([Math.cos(a) * q, Math.sin(a) * q, s]); if (R() < .5) drops.push([Math.cos(a + .1) * (q - 13), Math.sin(a + .1) * (q - 13), s * .55]); } }
    const shape = (col, dx, dy, k) => { x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round'; x.beginPath(); x.arc(dx, dy, 52 * k, 0, TAU); x.fill(); for (const [a, b, w] of lobes) { x.lineWidth = w * 1.35 * k; x.beginPath(); x.moveTo(dx + a * .45, dy + b * .45); x.lineTo(dx + a * k, dy + b * k); x.stroke(); x.beginPath(); x.arc(dx + a * k, dy + b * k, w * k, 0, TAU); x.fill(); } for (const [a, b, s] of drops) { x.beginPath(); x.arc(dx + a, dy + b, s * k, 0, TAU); x.fill(); } };
    x.translate(S / 2, S / 2); x.filter = 'blur(3px)'; shape('rgba(20,22,16,.4)', 3, 7, 1.02); x.filter = 'none'; shape('#bdb9a4', 0, 2, 1); shape('#f7f5ec', -1, -2, .94);
    x.globalCompositeOperation = 'source-atop'; x.filter = 'blur(5px)'; for (let i = 0; i < 9; i++) { const a = R() * TAU, r = R() * 30; x.fillStyle = ['rgba(104,106,58,.75)', 'rgba(74,70,40,.7)', 'rgba(150,146,96,.6)'][i % 3]; x.beginPath(); x.ellipse(Math.cos(a) * r, Math.sin(a) * r + 4, 8 + R() * 14, 6 + R() * 9, a, 0, TAU); x.fill(); }
    x.filter = 'blur(2px)'; x.fillStyle = 'rgba(255,255,255,.95)'; for (const [a, b, w] of lobes) { x.beginPath(); x.ellipse(a * .92 - 4, b * .92 - 5, w * .34, w * .2, -.6, 0, TAU); x.fill(); } x.filter = 'none'; return cv;
  });
}
function drawPoops(c, V, car) {
  if (!poopArt) makePoops(); const base = Math.min(V.w, V.h * 1.15) * .46;
  for (const p of car.poops) {
    if (p.wait > 0) continue; const t = p.t, left = p.end - t, pop = t < .16 ? .35 + 1.0 * Math.sin(Math.min(1, t / .16) * 1.9) * .72 : 1 + .03 * Math.exp(-(t - .16) * 9), S = base * p.s * pop, slide = Math.max(0, t - .5) ** 1.5 * .028 * V.h, X = p.x * V.w, Y = p.y * V.h + slide;
    c.save(); c.globalAlpha = clamp(left / .7, 0, 1); c.translate(X, Y);
    if (t > .35) for (const [q, w, k] of [[-.17, .05, .8], [.06, .07, 1.25], [.21, .04, .55]]) {      // des coulures descendent sur la vitre
      const l = Math.min(1, (t - .35) * .5) * S * .62 * k, wd = S * w, x0 = S * q; c.fillStyle = '#c4c0ab'; rr(c, x0 - wd / 2 + 1.5, S * .1 + 2, wd, S * .12 + l, wd / 2); c.fill(); c.fillStyle = '#f3f1e6'; rr(c, x0 - wd / 2, S * .1, wd, S * .12 + l, wd / 2); c.fill(); c.beginPath(); c.arc(x0, S * .2 + l, wd * .72, 0, TAU); c.fill();
    }
    c.rotate(p.rot); c.drawImage(poopArt[p.v], -S / 2, -S / 2, S, S); c.restore();
  }
}
/* Flèche de demi-tour, du côté où il faut tourner. */
function drawUturn(c, V, car) {
  const t = car.wrongT - .6; if (t <= 0 && car.wrongT < .6) return; const s = Math.min(V.w, V.h) * .17 * (1 + .07 * Math.sin(simTime * 9)), dir = car.wrongA >= 0 ? 1 : -1, y = V.h * .37;
  c.save(); c.globalAlpha = clamp(t * 5 + .2, 0, 1); c.translate(V.w / 2, y); c.save(); c.scale(dir, 1); c.lineJoin = 'round'; c.lineCap = 'round';
  const path = () => { c.beginPath(); c.moveTo(-s * .52, s * .62); c.lineTo(-s * .52, -s * .1); c.arc(0, -s * .1, s * .52, Math.PI, 0); c.lineTo(s * .52, s * .12); }, head = () => { c.beginPath(); c.moveTo(s * .08, s * .1); c.lineTo(s * .96, s * .1); c.lineTo(s * .52, s * .68); c.closePath(); };
  c.strokeStyle = 'rgba(15,18,30,.85)'; c.lineWidth = s * .5; path(); c.stroke(); c.lineWidth = s * .2; head(); c.stroke();
  c.strokeStyle = c.fillStyle = Math.floor(simTime * 4) % 2 ? '#ffd24a' : '#ff5b3a'; c.lineWidth = s * .3; path(); c.stroke(); head(); c.fill(); c.restore();
  outlined(c, T('uturn'), 0, s * 1.12, Math.min(V.h * .1, V.w * .08), '#fff'); c.restore();
}
/* Schéma de la voiture vue de dessus : chaque côté passe du vert au rouge avec les chocs reçus ; pièces arrachées en pointillé. h = hauteur. */
function drawCarState(c, car, x, y, h) {
  const k = h / 40, col = z => `hsl(${Math.round(135 * (1 - z))},78%,${Math.round(52 - 4 * z)}%)`, Z = car.zone, lost = car.stage >= 2, box = (a, b, w, l, r, f) => { c.fillStyle = f; rr(c, a, b, w, l, r); c.fill(); };
  c.save(); c.translate(x, y); c.scale(k, k); if (car.hitT > 0) c.translate(rnd(2.4), rnd(2.4));
  for (let i = 0; i < 4; i++) { const wx = i % 2 ? 9 : -14, wy = i < 2 ? 5 : 26; if (i === car.wheelOff) { c.strokeStyle = '#ff4b4b'; c.lineWidth = 1.4; c.setLineDash([2, 2]); rr(c, wx, wy, 5, 10, 2); c.stroke(); c.setLineDash([]); } else box(wx, wy, 5, 10, 2, i === car.badWheel && car.hp < 38 ? '#ff8a3a' : '#e9ecf4'); }
  box(-5, 2, 10, 11, 3, col(Z[0])); box(-7, 13, 6.4, 14, 2, col(Z[2])); box(.6, 13, 6.4, 14, 2, col(Z[3])); box(-6, 27, 12, 8, 3, col(Z[1]));
  if (car.wing < 2) { c.save(); c.translate(0, 37); if (car.wing) c.rotate(.28); box(-10, -1.6, 20, 4, 1.6, car.wing ? '#ff8a3a' : '#e9ecf4'); c.restore(); }
  if (lost) { c.strokeStyle = '#ff4b4b'; c.lineWidth = 1.6; c.setLineDash([2.5, 2.5]); rr(c, -8, .5, 16, 35, 4); c.stroke(); }
  c.restore();
}
/* En haut à droite : la place sur quatre, et l'écart en secondes avec la voiture de devant et celle de derrière. Retourne le bas du panneau. */
/* Marge à laisser d'un côté (1 : droite, -1 : gauche) pour qu'un bloc de hauteur h, en haut de l'écran, ne passe pas sous un bouton (écrans très bas). */
function hudMargin(V, side, h) {
  let m = (side > 0 ? V.ins.r : V.ins.l) + 10; for (const b of V.buttons) if ((b.x - V.w / 2) * side > 0 && b.y - b.r < V.ins.t + 14 + h) m = Math.max(m, (side > 0 ? V.w - b.x : b.x) + b.r + 9); return m;
}
function drawRank(c, V, car, u) {
  if (MODE === 'arena') return drawArenaPanel(c, V, car, u); if (MODE === 'time') return drawClockPanel(c, V, car, u); const TOT = '/' + (car.out ? 4 : alive().length);
  const w = 104 * u, x = V.w - hudMargin(V, 1, 84 * u) - w, y = V.ins.t + 10, fs = 13.5 * u, rh = 20 * u, top = 38 * u, h = top + 2 * rh + 6 * u;
  if (!V.gap || V.gap.car !== car || !(simTime - V.gap.at < .25 && simTime >= V.gap.at)) {      // rafraîchi quatre fois par seconde, pour rester lisible
    const near = d => { const o = cars.find(q => q.rank === car.rank + d); if (!o || o.out) return null; const a = d < 0 ? o : car, b = d < 0 ? car : o, laps = Math.floor((carKey(a) - carKey(b)) / track.N), s = gapTime(a, b) / SPD; return { col: o.color.css, txt: laps > 0 ? '+' + laps + ' ' + T('lap').toLowerCase() : (s < 10 ? s.toFixed(1).replace('.', T('sec')) : Math.round(s)) + ' s' }; };
    V.gap = { car, at: simTime, rows: [near(-1), near(1)] };
  }
  c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x, y, w, h, 12 * u); c.fill(); c.textBaseline = 'middle';
  const big = 34 * u, small = 19 * u; c.font = `800 ${Math.round(big)}px ${FONT}`; const w1 = c.measureText(car.rank).width; c.font = `800 ${Math.round(small)}px ${FONT}`; const w2 = c.measureText(TOT).width, x1 = x + (w - w1 - w2 - 2) / 2;
  c.textAlign = 'left'; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText(TOT, x1 + w1 + 2, y + top * .5 + 7 * u); c.font = `800 ${Math.round(big)}px ${FONT}`; c.fillStyle = car.rank === 1 ? '#ffd24a' : '#fff'; c.fillText(car.rank, x1, y + top * .5 + 3 * u);
  V.gap.rows.forEach((g, i) => {
    const yy = y + top + rh * (i + .5) + 1 * u, q = 5 * u, xx = x + 14 * u, s = i ? 1 : -1; c.globalAlpha = g ? 1 : .35; c.fillStyle = i ? '#ff9c7a' : '#8fe3a8'; c.beginPath(); c.moveTo(xx - q, yy - s * q * .8); c.lineTo(xx + q, yy - s * q * .8); c.lineTo(xx, yy + s * q); c.closePath(); c.fill();
    if (g) { c.fillStyle = g.col; c.beginPath(); c.arc(xx + 17 * u, yy, 5 * u, 0, TAU); c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.stroke(); } c.fillStyle = '#fff'; c.font = `800 ${Math.round(fs)}px ${FONT}`; c.textAlign = 'right'; c.fillText(g ? g.txt : '–', x + w - 11 * u, yy + 1); c.globalAlpha = 1;
  });
  V.top = y + h + (V.w > 560 ? 0 : 7 + w * WH / WW); return { x, y, w, h };
}
/* Traits de vitesse sur les bords de l'écran : ils laissent toujours la voiture et la route bien visibles. */
function drawSpeed(c, V, car) {
  const k = clamp((Math.hypot(car.vx, car.vz) * SPD - 470) / 430, 0, 1); if (k <= 0 || car.dead > 0 || PSET[V.p] && PSET[V.p].cam === 'top') return;
  const x0 = V.w / 2, y0 = V.h * .44, R = Math.hypot(V.w, V.h) / 2, n = Math.round(6 + 16 * k); c.save(); c.fillStyle = car.boost > 0 ? '#fff3c4' : '#fff';
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r0 = R * (.62 + .26 * Math.random() - .1 * k), r1 = r0 + R * (.14 + .26 * Math.random()) * (.5 + k), w = .0016 + .0036 * Math.random(); c.globalAlpha = (.1 + .26 * k) * (.4 + .6 * Math.random()); c.beginPath(); c.moveTo(x0 + Math.cos(a) * r0, y0 + Math.sin(a) * r0); c.lineTo(x0 + Math.cos(a - w) * r1, y0 + Math.sin(a - w) * r1); c.lineTo(x0 + Math.cos(a + w) * r1, y0 + Math.sin(a + w) * r1); c.fill(); }
  c.restore();
}
/* Au-dessus de chaque adversaire proche : son état (vert, orange, rouge) et sa jauge de boost (bleue). On voit donc qui est à bout. */
const _tag = new THREE.Vector3();
function drawTags(c, V, car) {
  for (const o of cars) {
    if (o === car || o.dead > 0 || o.loop || !o.vis.root.visible) continue; const d = Math.hypot(o.x - V.cam.position.x, o.z - V.cam.position.z); if (d > 1500) continue;
    const F = FACES[o.id], head = F && F.vis; if (head) _tag.copy(F.top); else _tag.set(o.x, o.y + 74, o.z); _tag.project(V.cam); if (_tag.z > 1 || Math.abs(_tag.x) > 1.02 || Math.abs(_tag.y) > 1.02) continue;
    let x = (_tag.x + 1) / 2 * V.w, y = (1 - _tag.y) / 2 * V.h; if (V.flip) { x = V.w - x; y = V.h - y; }
    const k = clamp(430 / d, .55, 1.15), w = 46 * k, h = 5.5 * k, hp = Math.max(0, o.hp) / 100, bar = (yy, hh, v, col) => { c.fillStyle = col; if (v > .02) { rr(c, x - w / 2, yy, Math.max(hh, w * v), hh, hh / 2); c.fill(); } };
    c.globalAlpha = clamp((1500 - d) / 400, 0, 1) * .95; c.fillStyle = 'rgba(15,18,30,.72)'; rr(c, x - w / 2 - 3, y - 3, w + 6, (o.net ? h : h * 1.9 + 2) + 6, 4); c.fill();
    if (o.pl) { const s = clamp(13 * k + 1.5, 10, 16), nm = seatName(o.id), v = talkOf(o.id); c.font = `800 ${Math.round(s)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = s * .24; c.lineJoin = 'round'; c.strokeStyle = 'rgba(15,18,30,.85)'; const ny = y - s * .75 - 3; c.strokeText(nm, x, ny); c.fillStyle = v === 2 ? '#7dffb0' : '#fff'; c.fillText(nm, x, ny); if (v === 2) drawWaves(c, x + c.measureText(nm).width / 2 + s * .5, ny, s); }
    bar(y, h, hp, o.hitT > 0 ? '#fff' : hp > .72 ? '#35d873' : hp > .4 ? '#ffc23d' : '#ff4b4b'); if (!o.net) bar(y + h + 2, h * .9, o.gauge, o.gauge >= .995 ? '#ffd24a' : '#35c3ff');
    c.fillStyle = o.color.css; c.beginPath(); c.arc(x - w / 2 - 3, y + (o.net ? h / 2 : h), 4.4 * k, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke(); c.globalAlpha = 1;
  }
}
/* Trois ondes à côté du nom de celui qui parle. */
function drawWaves(c, x, y, s) { c.strokeStyle = '#7dffb0'; c.lineCap = 'round'; c.lineWidth = s * .16; for (let i = 0; i < 3; i++) { c.globalAlpha = .45 + .55 * Math.abs(Math.sin(performance.now() / 160 - i * .9)); c.beginPath(); c.arc(x, y, s * (.22 + i * .26), -.75, .75); c.stroke(); } c.globalAlpha = 1; }
/* Compteur : vitesse « ressentie », à l'échelle d'une vraie voiture. */
function drawKmh(c, V, car, u) {
  if (gstate !== 'race' || car.dead > 0) return; const v = Math.hypot(car.vx, car.vz), s = V.kmh = V.kmh === undefined || Math.abs(V.kmh - v) > 700 ? v : V.kmh + (v - V.kmh) * .16, n = Math.round(s * .27 * SPD), k = clamp((s * SPD - 300) / 550, 0, 1), y = V.h - V.ins.b - 16 * u, big = (25 + 7 * k) * u;
  c.font = `800 ${Math.round(big)}px ${FONT}`; c.textBaseline = 'alphabetic'; c.textAlign = 'right'; c.lineJoin = 'round'; c.lineWidth = 4 * u; c.strokeStyle = 'rgba(15,18,30,.72)'; const col = car.boost > 0 ? '#ffd24a' : car.off > .5 ? '#ffb07a' : '#fff';
  const x = V.w / 2 + 12 * u; c.strokeText(n, x, y); c.fillStyle = col; c.fillText(n, x, y); c.font = `800 ${Math.round(11.5 * u)}px ${FONT}`; c.textAlign = 'left'; c.lineWidth = 3 * u; c.strokeText('km/h', x + 4 * u, y); c.fillText('km/h', x + 4 * u, y);
}
function drawViewHud(V) {
  const c = hctx, car = viewCar(V), own = car === cars[V.ci]; if (!car) return;
  c.save(); if (V.flip) { c.translate(V.x + V.w, V.y + V.h); c.rotate(Math.PI); } else c.translate(V.x, V.y);
  c.beginPath(); c.rect(0, 0, V.w, V.h); c.clip();
  if (V.pow && drawPow(c, V)) { c.restore(); return; }
  if (gstate === 'race' || gstate === 'done') { drawSpeed(c, V, car); drawTags(c, V, car); }
  drawDrops(c, V, car); if (car.poops.length) drawPoops(c, V, car); drawJam(c, V, car); drawSlow(c, V);
  if (own && !car.out) drawButtons(c, V); else if (!own) { const s = clamp(V.w * .026, 12, 18), t = Tn('outMe', { c: carName(car) }); c.font = `800 ${Math.round(s)}px ${FONT}`; const w = c.measureText(t).width + s * 1.8; c.fillStyle = 'rgba(15,18,30,.8)'; rr(c, V.w / 2 - w / 2, V.h - V.ins.b - s * 5.2, w, s * 2.1, s); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, V.w / 2, V.h - V.ins.b - s * 4.1); }
  if (gstate !== 'setup') {
    const ins = V.ins, u = clamp(Math.min(V.w, V.h * 1.6) / 420, .8, 1.25), fs = Math.round(14 * u), ch = fs * 1.8; let y = ins.t + 10, x0 = hudMargin(V, -1, 74 * u);
    // en haut à gauche : le tour, l'état de la voiture, jauge de boost avec les repères 50 % et 75 % (coût des raccourcis)
    drawLapChip(c, V, car, x0, y, fs, ch); y += ch + 7;
    const ih = 40 * u, iw = 30 * u; c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x0 - 3, y - 3, iw + 6, ih + 4, 8 * u); c.fill(); drawCarState(c, car, x0 + iw / 2, y, ih * .92); x0 += iw + 11;
    const bw = 124 * u, hp = Math.max(0, car.hp) / 100, hh = 7 * u, gh = 14 * u, g = car.gauge, full = g >= .995;
    c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x0 - 3, y - 3, bw + 6, hh + 6, (hh + 6) / 2); c.fill();
    c.fillStyle = car.hitT > 0 ? '#fff' : hp > .5 ? '#35d873' : hp > .25 ? '#ffc23d' : '#ff4b4b'; if (hp > 0) { rr(c, x0, y, Math.max(hh, bw * hp), hh, hh / 2); c.fill(); } y += hh + 8;
    c.fillStyle = car.flat > 0 ? (Math.floor(simTime * 3) % 2 ? 'rgba(176,34,34,.9)' : 'rgba(90,20,24,.9)') : 'rgba(15,18,30,.74)'; rr(c, x0 - 3, y - 3, bw + 6, gh + 6, (gh + 6) / 2); c.fill();
    c.fillStyle = full ? (Math.floor(simTime * 6) % 2 ? '#ffd24a' : '#fff3b0') : '#12b5f5'; if (g > .01) { rr(c, x0, y, Math.max(gh, bw * g), gh, gh / 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.95)'; for (const q of [.5, .75]) c.fillRect(x0 + bw * q - 1, y - 2, 2, gh + 4);
    c.fillStyle = full ? '#7a4a00' : '#fff'; c.save(); c.translate(x0 + gh * .75, y + gh / 2); bolt(c, gh / 24); c.restore();
    if (car.cleanT > 5 && !full && car.boost <= 0) { c.font = `800 ${Math.round(12 * u)}px ${FONT}`; c.fillStyle = '#9fe8ff'; c.textAlign = 'left'; c.strokeStyle = 'rgba(15,18,30,.8)'; c.lineWidth = 3; c.strokeText('×2', x0 + bw + 9, y + gh / 2 + 1); c.fillText('×2', x0 + bw + 9, y + gh / 2 + 1); }
    if (own) drawFigs(c, V, car, u); drawMini(c, V, drawRank(c, V, car, u)); drawKmh(c, V, car, u); drawNews(c, V); drawLapTime(c, V, car);
    if (gstate === 'countdown') outlined(c, String(Math.ceil(countT)), V.w / 2, V.h * .36, Math.min(V.h * .3, V.w * .22), '#fff');
    else if (goT > 0) outlined(c, T(SPEED === 'crazy' ? 'startCrazy' : 'start'), V.w / 2, V.h * .36, Math.min(V.h * .18, V.w * .12), SPEED === 'crazy' ? '#ffb04a' : '#fff');
    else if (!own) {} else if (car.wrongT > .6) drawUturn(c, V, car);
    else if (car.msg && !V.pow) { const ms = Math.min(V.h * .11, V.w * .08); c.globalAlpha = Math.min(1, car.msg.t * 3); outlined(c, T('m_' + car.msg.k), V.w / 2, Math.max(V.h * .3, V.w > 560 ? 0 : V.top + ms * .7 + (news ? 34 : 0)), ms, MSG_COL[car.msg.k] || '#fff'); c.globalAlpha = 1; }
  }
  c.restore();
}

/* ---------- menu, réglages par joueur, résultats ---------- */
const menu = $('menu'), topbar = $('topbar');
function settingsRows(p) {
  const s = PSET[p], seg = (key, opts) => `<div class="seg">${opts.map(o => `<button type="button" data-p="${p}" data-k="${key}" data-v="${o[0]}" aria-pressed="${s[key] === o[0]}">${o[1]}${o[2] ? `<small>${o[2]}</small>` : ''}</button>`).join('')}</div>`;
  return `<div class="field"><div class="label">${T('ctrl')}</div>${seg('ctrl', [['arrows', T('arrows'), T('arrowsSub')], ['stick', T('stick'), T('stickSub')]])}</div>
      <div class="field"><div class="label">${T('assist')}</div>${seg('assist', [['on', T('aOn'), T('aOnSub')], ['off', T('aOff')]])}</div>
      <div class="field"><div class="label">${T('side')}</div>${seg('side', [['left', T('left')], ['right', T('right')]])}</div>
      <div class="field"><div class="label">${T('size')}</div><div class="seg"><button type="button" data-p="${p}" data-act="size-">−</button><span class="val">${Math.round(s.size * 100)} %</span><button type="button" data-p="${p}" data-act="size+">+</button></div></div>
      <div class="field"><div class="label">${T('cam')}</div>${seg('cam', [['near', T('near')], ['far', T('far')], ['top', T('top')]])}</div>`;
}
function setupCard(p) {
  const small = humans === 2 && CH / 2 < 250;
  return `<div class="card"><div class="chead"><span class="dot" style="background:${colOf(p).css}"></span>${PROF[p].f && PROF[p].on ? faceChip(p, PROF[p].f) : ''}<b>${esc(seatName(p))}</b><button type="button" class="ghost mini" data-act="profil" data-p="${p}">${T('profil')}</button><button type="button" class="link" data-act="menu">‹ ${T('menu')}</button></div>
    <div class="fields">${settingsRows(p)}</div>
    <button type="button" class="go${READY[p] ? ' on' : ''}" data-p="${p}" data-act="ready">${READY[p] ? T('readyOk') : T('ready')}</button>
    ${READY[p] && humans === 2 && !READY[1 - p] ? `<div class="wait">${T('waiting')}</div>` : small ? `<div class="wait">${T('tall')}</div>` : ''}</div>`;
}
/* Salon d'une partie en ligne : le code à donner, les quatre places, le décor (choisi par l'hôte), mes commandes, et le bouton Prêt. */
function lobbyCard() {
  const me = NET.seat, rd = netIsReady(me);
  const rows = netSeats().map(k => { const taken = netSeatTaken(k), col = colOf(k); return `<li${k === me ? ' class="me"' : ''}>${faceChip(k, taken ? seatFace(k) : '')}<span class="who">${taken ? esc(seatName(k)) + (k === me ? ' (' + T('you') + ')' : '') + (netSeatHost(k) ? ' · ' + T('hostTag') : '') : T('cpu') + ' ' + col[lang]}${taken ? `<i class="vo" data-vo="${k}">${svg(MIC_SVG)}</i>` : ''}</span>${k === me ? `<button type="button" class="ghost mini" data-act="profil" data-p="0">${T('edit')}</button>` : ''}<span class="time">${taken ? (netIsReady(k) ? T('readyOk') : '…') : ''}</span></li>`; }).join('');
  const hs = NET.hs, seg = (f, L, name) => NET.host ? `<div class="seg">${L.map(v => `<button type="button" data-act="on-set" data-f="${f}" data-v="${v}" aria-pressed="${v === hs[f]}">${name(v)}</button>`).join('')}</div>` : `<b>${name(hs[f])}</b>`, fld = (k, f, L, name) => `<div class="field${f === 'tr' || f === 'm' ? ' wide' : ''}"><div class="label">${T(k)}</div>${seg(f, L, name)}</div>`;
  const rules = fld('mode', 'm', NET_MODES, m => T('md_' + m)) + fld('speed', 'sp', SPEED_LIST, k => T('sp_' + k)) + (hs.m === 'arena' ? fld('ncars', 'np', CAR_CHOICES, n => n) + fld('lives', 'lf', LIFE_CHOICES, n => n) : fld('decor', 'tr', TRACK_ORDER, i => THEMES[i].name[lang])) + (hs.m === 'race' ? fld('laps', 'lp', LAP_CHOICES, n => n) : '') + fld('level', 'df', LV, l => T('lv_' + l));
  return `<div class="card lobbycard"><div class="chead"><span class="dot" style="background:${colOf(me).css}"></span><b>${T('onTitle')}</b><button type="button" class="link" data-act="menu">‹ ${T('leave')}</button></div>
    <div class="lobby"><div class="lcol">
      <div class="codebox"><span class="label">${T('onCode')}</span><b class="code">${NET.code}</b><button type="button" class="ghost mini" data-act="on-copy">${T('onCopy')}</button></div>
      <div class="wait left${NET.link && !NET.badV && !NET.msg ? '' : ' bad'}">${!NET.link ? T('onUnlink') : NET.msg ? NET.msg : NET.badV ? T('onBadV') : T('onShare') + (NET.host ? ' ' + T('onKeep') : '')}</div>
      <ol class="rank">${rows}</ol>
      <div class="microw"><button type="button" class="ghost micb" data-act="mic" aria-pressed="${!!VOX.mic}">${svg(MIC_SVG)}${T(VOX.busy ? 'micWait' : VOX.mic ? 'micOn' : 'micOff')}</button><div class="wait left${VOX.msg ? ' bad' : ''}">${T(VOX.msg || 'talkHint')}</div></div>
    </div><div class="lcol">
      ${rules}
      <details class="more"${setOpen ? ' open' : ''}><summary>${T('mySet')}</summary><div class="fields">${settingsRows(0)}</div></details>
      <button type="button" class="go${rd ? ' on' : ''}" data-p="0" data-act="ready">${rd ? T('readyOk') : T('ready')}</button>
      <div class="wait">${T('onStart')}</div>
    </div></div></div>`;
}
function waitCard() {
  const hs = NET.hs, txt = !hs ? T('onJoining') : hs.ph === 'lobby' ? T('onFull') : T('onRacing');
  return `<div class="card"><div class="chead"><b>${T('onTitle')} · ${NET.code}</b><button type="button" class="link" data-act="menu">‹ ${T('leave')}</button></div><div class="wait">${txt}</div></div>`;
}
/* Ne réécrit une carte que si son contenu change : un bouton n'est jamais remplacé sous le doigt du joueur. */
function renderCards(kind) {
  cardKind = kind;
  for (const p of [0, 1]) {
    const html = !kind || p >= humans ? '' : kind === 'setup' ? setupCard(p) : kind === 'lobby' ? lobbyCard() : kind === 'wait' ? waitCard() : resultCard(p);
    if (html !== cardHtml[p]) { cardHtml[p] = html; $('card' + p).innerHTML = html; }
  }
  layoutViews();
}
/* Durée affichée. Le moteur compte en temps « normal » : on la ramène en vraies secondes selon la vitesse du jeu. */
function fmt(t, sp) { t /= sp || SPD; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
function applyLang() {
  document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); }); if (cardKind) renderCards(cardKind);
  $('lang-fr').setAttribute('aria-pressed', lang === 'fr'); $('lang-en').setAttribute('aria-pressed', lang === 'en');
  $('snd').textContent = soundOn ? T('sndOn') : T('sndOff'); THEMES.forEach(q => { if (q.label) q.label.textContent = q.name[lang]; }); refreshMenu();
}
function refreshPlayers() {
  $('row-next').hidden = online; $('row-online').hidden = !online; $('on-hint').hidden = !online; if (!online) onMsg(''); if (!modeOk(uiMode)) setMode('race'); else refreshMenu();
}
function onMsg(txt) { const el = $('on-msg'); el.textContent = txt; el.hidden = !txt; }
function setTrack(i) { if (trackIdx === i || !THEMES[i]) return; trackIdx = i; track = TRACKS[i]; [...$('tracks').children].forEach(el => el.setAttribute('aria-pressed', el.id === 'track-' + i)); loadTheme(i); loadTrackWorld(track); }
function buildTrackButtons() {
  const box = $('tracks');
  TRACK_ORDER.forEach(i => {
    const q = THEMES[i], b = document.createElement('button'); b.type = 'button'; b.id = 'track-' + i; b.setAttribute('aria-pressed', i === trackIdx);
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = 'assets/pistes/' + q.key + '.jpg'; const s = document.createElement('span'); s.textContent = q.name[lang]; q.label = s; b.append(im, s);
    b.onclick = () => { if (trackPick === i && trackIdx === i) return; trackPick = i; menuScene(); refreshMenu(); };
    box.appendChild(b);
  });
}
function toMenu() { if (NET.tx) netLeave(); clearTouches(); topbar.hidden = true; menu.hidden = false; showPrep(false); menuScene(); refreshMenu(); renderCards(null); }
/* Sur la grille : les voitures en place, les réglages des joueurs par-dessus. Un allègement lourd resté en attente (voir EASE) se fait ici, à l'abri derrière l'animation. */
function toSetup() { if (NET.tx) netLeave(); clearTouches(); swapTrack(menuTrack(), toGrid, null, easeDue); }
function toGrid() {
  menu.hidden = true; topbar.hidden = true; READY[0] = READY[1] = false; easeNow(); setShadowSize(humans === 2 || eased > 2 ? 1024 : 2048); prepare();
  startRace(humans, 'setup'); renderCards('setup'); for (const V of views) V.snap = true; loadFoule();
}
/* À faire sur un appui du joueur : débloquer le son, passer en plein écran, garder l'écran allumé. */
function armDevice() {
  initAudio();
  try { const el = document.documentElement; if (coarse && !window.Capacitor && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); } catch (e) {}
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}
function go() {
  closeProfil();                                  // tous les joueurs sont prêts : compte à rebours
  armDevice(); topbar.hidden = false; perfT = perfN = 0; gstate = 'countdown'; countT = 3; WAIT.late = 0; renderCards(null);
}
function again() { clearTouches(); armDevice(); swapTrack(menuTrack(), () => { easeNow(); prepare(); startRace(humans, 'setup'); for (const V of views) V.snap = true; go(); }, null, easeDue); }
onRaceEnd = sorted => { lastSorted = sorted; slowT = 0; powClear(); crowdHit(3, WW / 2, WH / 2, 1); settle(sorted); topbar.hidden = true; clearTouches(); renderCards('results'); if (NET.on && NET.host) netHostDone(sorted); };

/* ---------- partie en ligne : ce que le module réseau demande à l'interface ---------- */
function onlineLobby() {                          // salon : les voitures sont sur la grille, chacun règle ses commandes
  clearTouches(); menu.hidden = true; topbar.hidden = true; humans = 1; onMsg(''); applyHost(NET.hs); setShadowSize(eased > 2 ? 1024 : 2048);
  startRace(1, 'setup', netScene()); renderCards('lobby'); for (const V of views) V.snap = true;
}
function onlineGo() { closeProfil(); clearTouches(); applyHost(NET.hs); startRace(1, 'countdown', netScene()); topbar.hidden = false; perfT = perfN = 0; renderCards(null); for (const V of views) V.snap = true; }
function onlineWait() { clearTouches(); menu.hidden = true; topbar.hidden = true; humans = 1; if (gstate !== 'menu') menuScene(); renderCards('wait'); }
function onlineClosed(why) { const code = NET.code; toMenu(); openPrep(1, true); onMsg(Tn('e_' + why, { c: code || lastCode })); if (code) lastCode = code; }
function onlineStep(s) { lastCode = NET.code; onMsg(Tn('s_' + s, { c: NET.code })); }
let lastCode = '';

for (const p of [0, 1]) $('card' + p).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, q = +d.p;
  if (d.k) { PSET[q][d.k] = d.v; saveSet(q); renderCards(cardKind); }
  else if (d.act === 'size-' || d.act === 'size+') { PSET[q].size = clamp(Math.round((PSET[q].size + (d.act === 'size+' ? .1 : -.1)) * 10) / 10, .7, 1.5); saveSet(q); renderCards(cardKind); }
  else if (d.act === 'ready') { if (NET.on) { armDevice(); netToggleReady(); renderCards('lobby'); } else { READY[q] = !READY[q]; if (READY.slice(0, humans).every(Boolean)) go(); else renderCards('setup'); } }
  else if (d.act === 'on-set') { const v = d.f === 'm' || d.f === 'df' || d.f === 'sp' ? d.v : +d.v; if (d.f === 'sp') { speedSet = v; store('speed', v); } if (d.f === 'lp') setLaps(v); if (d.f === 'tr') trackPick = v; netHostSet(d.f, v); }
  else if (d.act === 'profil') openProfil(q); else if (d.act === 'mic') voxToggle();
  else if (d.act === 'on-copy') { try { navigator.clipboard.writeText(NET.code).then(() => { b.textContent = T('onCopied'); }).catch(() => {}); } catch (er) {} }
  else if (d.act === 'menu') toMenu(); else if (d.act === 'setup') toSetup(); else if (d.act === 'again') { if (NET.on) netHostLobby(); else again(); }
});
$('card0').addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('more')) setOpen = e.target.open; }, true);
for (const m of UMODES) $('mode-' + m).onclick = () => setMode(m);
for (const l of LV) $('lv-' + l).onclick = () => setLevel(l); for (const n of LIFE_CHOICES) $('lf-' + n).onclick = () => setLives(n); for (const n of CAR_CHOICES) $('cn-' + n).onclick = () => setCars(n); for (const k of SPEED_LIST) $('sp-' + k).onclick = () => pickSpeed(k); $('garage-open').onclick = () => { initAudio(); openGarage(); }; stageInput();
for (const n of LAP_CHOICES) $('laps-' + n).onclick = () => setLaps(n);
setLaps(lapsSet);
$('profil-open').onclick = () => openProfil(0); $('mic').onclick = voxToggle; $('next').onclick = toSetup; $('quit').onclick = toMenu;
$('snd').onclick = () => { setSound(!soundOn); $('snd').textContent = soundOn ? T('sndOn') : T('sndOff'); };
$('pl-1').onclick = () => { initAudio(); openPrep(1, false); }; $('pl-2').onclick = () => { initAudio(); openPrep(2, false); };      // le son se prépare ici, pas au moment du départ
 homeInput();
$('pl-on').onclick = () => openPrep(1, true);
$('on-create').onclick = () => { initAudio(); onMsg(T('onConnecting')); netCreate(); };
/* Le code tapé ou collé, remis au propre ; le bouton « Rejoindre » apparaît au-dessus dès qu'il est complet. */
function codeTyped() { return $('on-code').value.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[I1]/g, 'L').slice(0, 5); }
function codeGood(c) { return c.length === 5 && [...c].every(k => NET_ALPHA.includes(k)); }
function codeCheck() { const good = codeGood(codeTyped()); if ($('on-join').hidden === good) { $('on-join').hidden = !good; $('on-box').classList.toggle('good', good); } }
$('on-join').onclick = () => { const code = codeTyped(); if (!codeGood(code)) { onMsg(T('e_code')); return; } $('on-code').value = code; $('on-code').blur(); initAudio(); onMsg(T('onJoining')); netJoin(code); };
$('on-code').addEventListener('input', () => { const c = codeTyped(); if (codeGood(c)) $('on-code').value = c; onMsg(c.length === 5 && !codeGood(c) ? T('e_code') : ''); codeCheck(); });
$('on-code').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('on-join').click(); }); codeCheck();
for (const k of ['photo', 'fast']) $('gfx-' + k).onclick = () => setGfx(k);
for (const l of ['fr', 'en']) $('lang-' + l).onclick = () => { lang = l; try { localStorage.setItem('mb-lang', l); } catch (e) {} applyLang(); };

/* ---------- boucle principale ---------- */
let lastTs = 0, simAcc = 0;
function frame(ts) {
  const raw = (ts - lastTs) / 1000 || 0, dt = Math.min(.066, raw); lastTs = ts; const slow = timeScale(dt); simAcc += dt * slow * SPD; const sdt = dt * SPD * slow, most = Math.ceil(8 * SPD);
  if (WAIT.on && !waitFrame()) { netFrame(dt); simAcc = 0; requestAnimationFrame(frame); return; }
  if (garageOpen && webglOk) { netFrame(dt); hctx.setTransform(dpr, 0, 0, dpr, 0, 0); hctx.clearRect(0, 0, CW, CH); engineSound([], false); stageFrame(dt); simAcc = 0; requestAnimationFrame(frame); return; }
  netFrame(dt); if (NET.dirty) { NET.dirty = false; if (cardKind === 'lobby' || cardKind === 'wait') renderCards(cardKind); }
  if (gstate === 'countdown' && !NET.on && countT > 2.9 && !gridReady()) countT = 3; if (WARM.q.length && gstate !== 'race' && !WAIT.on) warmStep(5);
  let n = 0; while (simAcc >= STEP && n < most) { update(STEP); simAcc -= STEP; n++; } if (n === most) simAcc = 0;
  // au ralenti, la simulation avance par à-coups : on dessine chaque voiture là où elle est entre deux pas
  const ahead = slow < .9 && simAcc > 0 ? simAcc : 0; if (ahead) for (const c of cars) { c.sx0 = c.x; c.sy0 = c.y; c.sz0 = c.z; if (c.dead <= 0 && !c.loop) { c.x += c.vx * ahead; c.z += c.vz * ahead; if (c.air) c.y += c.vy * ahead; } }
  for (const c of cars) { syncCar(c, sdt, simTime); syncFace(c, dt); }
  updateWorldFx(sdt, simTime, track);
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0); hctx.clearRect(0, 0, CW, CH);
  pvFrame(dt);
  for (const V of views) {
    const car = V.p >= 0 ? viewCar(V) : null; if (car !== V.seen) { V.seen = car; V.snap = true; }
    if (car) { input[V.p].assist = PSET[V.p].assist !== 'off'; placeCamera(V, car, PSET[V.p].cam, sdt, V.snap); V.snap = false; if (V.pow) powCamera(V, dt); if (shake > 0 && !POW.on) { V.cam.position.x += rnd(9); V.cam.position.y += rnd(6); V.cam.position.z += rnd(9); } } else heroCamera(V, dt);
    renderView(V, CH, !!car && car.gauge >= .995);
    if (car) drawViewHud(V);
  }
  if (ahead) for (const c of cars) { c.x = c.sx0; c.y = c.sy0; c.z = c.sz0; }
  if (views.length === 2) { hctx.fillStyle = '#0d1020'; hctx.fillRect(0, views[0].y - 2, CW, 4); }
  engineSound(cars, gstate === 'race' || gstate === 'countdown'); crowdLoop();
  { let lv = 0, kd = 'dirt'; if (gstate === 'race') for (const c of cars) if (c.human && !c.air && c.dead <= 0 && !c.loop) { const s = soilOf(c), q = clamp((c.slip - 60) / 200, 0, 1); if (q > lv) { lv = q; kd = s.hard ? 'hard' : s === SOIL.sand ? 'sand' : 'dirt'; } } slideSound(lv, kd); let wv = 0; if (gstate === 'race') for (const c of cars) if (c.human && c.dead <= 0) { wv = Math.max(wv, clamp((Math.hypot(c.vx, c.vz) * SPD - 300) / 600, 0, 1)); if (c.off > .5) wv = Math.max(wv, .4); } windSound(wv); }
  // si l'appareil peine, on allège petit à petit (deux crans d'un coup s'il est vraiment à la traîne)
  if (gstate === 'race' && raw < .5 && !window.__noAdapt) { perfT += raw; perfN++; if (perfT > 3) { const m = perfT / perfN; if (m > .027) lighten(); if (m > .045) lighten(); perfT = perfN = 0; } }
  requestAnimationFrame(frame);
}

/* Finesse de l'image. « Photo » : tout, puis allègement automatique cran par cran si l'appareil peine. « Rapide » : dessin direct, pour les téléphones modestes. */
let gfx = store('gfx') === 'fast' ? 'fast' : 'photo', eased = 0;
/* Les crans HEAVY obligent la carte graphique à refaire tous ses programmes (une vraie saccade) : ils attendent la prochaine grille de départ. */
const EASE = [() => { if (dprCap > 1.5) { dprCap = 1.5; resize(); return dpr >= 1.5; } }, () => { PHOTO.q = Math.min(PHOTO.q, 1); return true; }, () => { setShadowSize(1024); return true; }, () => { if (dprCap > 1.15) { dprCap = 1.15; resize(); } return true; }, () => { if (liteCars) return false; liteCars = true; setCarDetail(true); return true; }, () => { if (lowShadow) return false; lowShadow = true; setShadows(false); return true; }, () => { PHOTO.q = 0; return true; }], HEAVY = [4, 5];
let easeDue = false;
function easeOne() { while (eased < EASE.length) if (EASE[eased++]()) break; if (gfx === 'photo') store('ease', [eased, Date.now()]); }
function lighten() { if (gstate === 'race' && HEAVY.includes(eased)) easeDue = true; else easeOne(); }
function easeNow() { if (easeDue) { easeDue = false; easeOne(); } }
function setGfx(v, quiet) { gfx = v; const fast = v === 'fast'; eased = fast ? 2 : 0; easeDue = false; PHOTO.q = fast ? 0 : 2; dprCap = fast ? 1.5 : 2; if (liteCars !== fast) { liteCars = fast; setCarDetail(fast); } if (lowShadow) { lowShadow = false; setShadows(true); } resize(); perfT = perfN = 0; for (const k of ['photo', 'fast']) $('gfx-' + k).setAttribute('aria-pressed', k === v); if (!quiet) { store('gfx', v); store('ease', null); }
  // au lancement, on repart directement au cran trouvé la dernière fois, pour ne pas revivre les mêmes saccades ; passé une semaine, on retente un cran plus beau
  else if (!fast) { const e = store('ease'); if (Array.isArray(e) && e[0] > 0) { const n = Math.min(EASE.length, e[0] - (Date.now() - e[1] > 6048e5 ? 1 : 0)); while (eased < n) EASE[eased++](); } } }

/* ---------- démarrage ---------- */
const themeAsked = [];
function loadImg(kind, i, file, then) { const im = new Image(), free = hold(), key = (i === 4 && kind !== 'ground' ? 'p' : '') + kind + i, done = () => { free(); IMG[kind][i] = im; then(); }; im.onerror = free; im.onload = () => RELIEF.has(kind) ? loadRelief('assets/t' + i + '/' + kind + '_n.jpg', key, done) : done(); im.src = 'assets/t' + i + '/' + file; }
/* Le relief photographié d'un sol (carte d'inclinaisons), chargé avec son image. S'il manque, il est déduit de la photo. */
const RELIEF = new Set(['ground', 'road', 'sand', 'wood']);
function loadRelief(url, key, then) { const im = new Image(); im.onload = () => { if (!NMAP[key]) { const t = NMAP[key] = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; } then(); }; im.onerror = () => then(); im.src = url; }
/* Charge les images d'un décor quand on en a besoin. */
function loadTheme(i) {
  if (themeAsked[i]) return; themeAsked[i] = true; const tr = TRACKS[i], apply = () => { if (tr === track) refreshTextures(tr); };
  const run = tr.def.deco === 'park' ? 'chips' : 'gravel'; if (!IMG.run[run]) { const im = new Image(), free = im.onerror = hold(); im.onload = () => loadRelief('assets/run/' + run + '_n.jpg', 'run' + run, () => { free(); IMG.run[run] = im; if (track.def.deco === 'park' ? run === 'chips' : run === 'gravel') refreshTextures(track); }); im.src = 'assets/run/' + run + '.jpg'; }
  for (const [kind, file] of [['ground', 'ground.jpg'], ['road', 'road.jpg'], ['sky', 'sky.jpg'], ['env', 'env.jpg'], ['props', 'props.webp']].concat((tr.def.extra || []).map(k => [k, k + '.jpg']))) loadImg(kind, i, file, apply);
}
function loadImages() {
  loadTheme(trackIdx); loadImg('wood', 4, 'wood.jpg', () => refreshTextures(track)); loadImg('road', 3, 'road.jpg', () => refreshTextures(track));
  loadHand(); loadCarModel(() => { for (const v of carVis) if (v) attachCarModel(v); for (const c of cars) refreshVis(c); });
}
let webglOk = true;
try { initWorld(glCanvas); } catch (e) { webglOk = false; }
if (webglOk) {
  trackIdx = menuTrack(); track = TRACKS[trackIdx]; buildTrackButtons(); loadTrackWorld(track); menuScene(); refreshPlayers(); applyLang(); setGfx(gfx, true); loadImages();
  addEventListener('resize', resize); requestAnimationFrame(frame);
} else { waitEnd(); applyLang(); $('next').disabled = true; $('nogl').textContent = T('nogl'); $('nogl').hidden = false; }

/* ---------- appli installable : copie locale du jeu, bouton d'installation (Android), indication pour iPhone ---------- */
let isTop = false, installEvt = null; try { isTop = window.top === window.self; } catch (e) {}
const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
if (isTop && !window.Capacitor && 'serviceWorker' in navigator && location.protocol === 'https:') { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('row-install').hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; $('row-install').hidden = true; });
$('install').onclick = () => { if (!installEvt) return; try { installEvt.prompt(); } catch (e) {} installEvt = null; $('row-install').hidden = true; };
if (isTop && !standalone && !window.Capacitor && location.protocol === 'https:' && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) $('ios-hint').hidden = false;
window.__mb = { update, setMode(m) { MODE = m; }, pickMode: setMode, get mode() { return MODE; }, setTrack, startRace, get cars() { return cars; }, get gstate() { return gstate; }, get debris() { return debris.length; }, get track() { return track; }, get views() { return views; }, stats, input, PSET, damageCar, explode, useItem, useBoost, TRACKS, NET };
