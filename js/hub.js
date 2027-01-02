'use strict';
/* Modes de jeu côté interface : choix du mode dans le menu, garage, résultats et gains, et ce que chaque mode ajoute à l'affichage en course. Chargé avant ui.js. */
const TXT = {
  fr: { mode: 'Mode', level: 'Adversaires', lv_easy: 'Faciles', lv_normal: 'Normaux', lv_hard: 'Coriaces', lives: 'Vies', ncars: 'Voitures', meteo: 'Météo', w_auto: 'Au hasard', w_soleil: 'Ciel bleu', w_pluie: 'Pluie légère', w_orage: 'Pluie battante', w_brouillard: 'Brouillard épais', w_neige: 'Neige', w_verglas: 'Verglas', w_automne: 'Automne', wm_pluie: 'ÇA MOUILLE', wm_orage: 'DÉLUGE', wm_brouillard: 'PURÉE DE POIS', wm_neige: 'POUDREUSE', wm_verglas: 'PATINOIRE', wm_automne: 'TAPIS DE FEUILLES',
    wt_pluie: 'Ça glisse, et il faut freiner plus tôt. Les ornières se creusent et se remplissent d\'eau : change de trajectoire à chaque tour.', wt_orage: 'Freinages très longs, pneus qui flottent à pleine vitesse, et un vrai bourbier. La boue colle aux pneus : un bon saut les décrotte.', wt_brouillard: 'On n\'y voit presque rien, et le sol humide glisse un peu.', wt_neige: 'Très glissant. Roule dans les traces, ça accroche mieux, et méfie-toi des tas qui grossissent au bord.', wt_verglas: 'Une patinoire, sauf là où les roues ont déjà gratté la glace.', wt_automne: 'Les feuilles mouillées glissent : freine un peu plus tôt.',
    speed: 'Vitesse', sp_slow: 'Lente', sp_normal: 'Normale', sp_fast: 'Rapide', sp_crazy: 'Déglingos', startCrazy: 'DÉGLINGOS !', garage: 'Garage', back: 'Retour', solo: 'Seul',
    md_race: 'Course', md_cup: 'Championnat', md_elim: 'Élimination', md_arena: 'Arène', md_time: 'Contre-la-montre', md_day: 'Défi du jour',
    d_race: 'Le premier à finir tous les tours gagne. Tous les coups sont permis.', d_cup: 'Six circuits à la suite. Chaque course rapporte 10, 7, 4 ou 2 points, et les adversaires sont un peu plus rapides à chaque manche.', d_elim: 'Trois tours. À chaque tour, la main géante emporte la dernière voiture. Il n\'en reste qu\'une à la fin.',
    d_arena: 'Pas de circuit : la dernière voiture qui roule gagne. Percute avec ton nez, c\'est l\'autre qui s\'abîme. Au bout d\'une minute et demie, les chocs font deux fois plus mal.', d_time: 'Tu es seul en piste contre le fantôme de ton meilleur tour.',
    cupNext: 'Course {a} sur {b} : {t}', cupPts: '{p} points, {r}', cupNew: 'Première course : {t}', cupReset: 'Recommencer', record: 'Record', noRecord: 'Pas encore de record ici.', medals: 'or {a}, argent {b}, bronze {c}',
    dayGoal: 'Objectif', dayPrize: 'À gagner : {n} pièces', dayDone: 'Réussi aujourd\'hui ✓ Tu peux y rejouer pour le plaisir.', dayStreak: '{n} jours de suite', dayOk: 'Défi réussi !', dayKo: 'Défi manqué',
    g_win: 'gagne la course ({l})', g_elim: 'sois la dernière voiture en piste en Élimination', g_arena: 'gagne dans l\'arène (vies au départ : {n})', g_time: 'fais un tour en moins de {n} s', g_tricks: 'marque {n} points de figures en une course', g_pranks: 'gagne une course où les caisses ne donnent presque que des farces', g_coins: 'ramasse {n} pièces en une course', g_kos: 'mets {n} voitures K.-O. dans l\'arène',
    garageHint: 'Tu gagnes des pièces d\'or avec ta place, celles ramassées sur la piste, les figures et les K.-O. Les effets comptent quand tu joues seul. À deux et en ligne, tout le monde voit ta voiture, mais toutes roulent pareil.', g_stock: 'De série', g_style: 'Pour le style', g_p: 'Vitesse', g_h: 'Route', g_l: 'Terre', g_grip: 'Adhérence', g_a: 'Dégâts', g_b: 'Boost', g_w: 'Appui', g_s: 'Confort', g_on: 'Montée', g_mine: 'À toi', g_buy: 'Acheter', g_short: 'Il te manque {n} pièces d\'or', g_done: 'C\'est monté !', g_full: 'Toutes les jauges à 100 %', g_code: 'Code secret', g_codeNo: 'Ce code ne marche pas', g_codeUsed: 'Tu as déjà utilisé ce code', g_codeCoins: '+{n} pièces !', g_codeOk: '{n} est à toi !', g_model: 'Modèle', g_shell: 'Carrosserie', g_orig: 'D\'origine', g_free: 'Gratuit', g_put: 'Posée', g_paint: 'Peindre', g_painted: 'C\'est peint !', g_tintHint: 'Chaque élément a sa couleur. Une couleur payée pour un élément reste à toi : tu peux la remettre quand tu veux. Revenir à l\'origine est gratuit.', trophies: 'Trophées',
    gains: 'Gains', gn_rank: 'place', gn_coins: 'ramassées', gn_figs: 'figures', gn_kos: 'K.-O.', gn_medal: 'médaille', gn_day: 'défi', nextRace: 'Course suivante', newCup: 'Nouveau championnat', cupEnd: 'Classement final', champion: 'CHAMPION !', bestLap: 'Meilleur tour', newRecord: 'RECORD !', lapN: 'Tour {n}', outLap: 'éliminé au tour {n}', winner: 'vainqueur', lastOne: 'SEUL DEBOUT !', medal1: 'Médaille de bronze', medal2: 'Médaille d\'argent', medal3: 'Médaille d\'or', pts: 'pts', points: 'points',
    n_outElim: '{c} DEHORS !', n_outArena: '{c} À LA CASSE !', n_sudden: 'MORT SUBITE ×2',
    m_sent: 'ET TOC !', m_p_jam: 'TOUT À L\'ENVERS !', m_p_battery: 'PLUS DE JUS !', m_danger: 'DERNIER = DEHORS !', m_elim: 'DEHORS !', m_ko: 'K.-O. !', powOn: 'BYE BYE', m_record: 'RECORD !', m_flop: 'AÏE !', m_croc: 'CROC !',
    i_jam: 'Brouilleur', i_battery: 'Pile vide', i_hand: 'Main géante', f_ceil: 'TÊTE EN BAS !', f_spin: '360 !', f_tube: 'TIRE-BOUCHON !', f_big: 'EN ORBITE !', f_roll: 'TONNEAU !', f_flip: 'SALTO !', f_loop: 'LOOPING !', f_near: 'À UN POIL !', f_pass: 'POUSSE-TOI !', f_drift1: 'ÇA GLISSE', f_drift2: 'GOMME BRÛLÉE !',
    help2: 'En l\'air, tourne pour faire un tonneau, ou appuie sur la flèche du bas pour un salto : les figures rapportent des points et de l\'énergie. Le brouilleur, la pile vide et la main géante visent la voiture juste devant toi ; le bouclier en protège.' },
  en: { mode: 'Mode', level: 'Opponents', lv_easy: 'Easy', lv_normal: 'Normal', lv_hard: 'Tough', lives: 'Lives', ncars: 'Cars', meteo: 'Weather', w_auto: 'Random', w_soleil: 'Blue sky', w_pluie: 'Light rain', w_orage: 'Downpour', w_brouillard: 'Thick fog', w_neige: 'Snow', w_verglas: 'Black ice', w_automne: 'Autumn', wm_pluie: 'GETTING WET', wm_orage: 'DOWNPOUR', wm_brouillard: 'PEA SOUP', wm_neige: 'FRESH POWDER', wm_verglas: 'ICE RINK', wm_automne: 'CARPET OF LEAVES',
    wt_pluie: 'It slides, so brake earlier. Ruts get deeper and fill with water: change your line every lap.', wt_orage: 'Very long braking, tyres floating at full speed, and a real mud bath. Mud sticks to the tyres: a good jump shakes it off.', wt_brouillard: 'You can hardly see a thing, and the damp ground is a bit slippery.', wt_neige: 'Very slippery. Drive in the tracks for more grip, and watch out for the heaps growing along the edges.', wt_verglas: 'An ice rink, except where wheels have already scraped the ice off.', wt_automne: 'Wet leaves are slippery: brake a little earlier.',
    speed: 'Speed', sp_slow: 'Slow', sp_normal: 'Normal', sp_fast: 'Fast', sp_crazy: 'Bonkers', startCrazy: 'BONKERS!', garage: 'Garage', back: 'Back', solo: 'Solo',
    md_race: 'Race', md_cup: 'Championship', md_elim: 'Knockout', md_arena: 'Arena', md_time: 'Time trial', md_day: 'Daily challenge',
    d_race: 'First to finish every lap wins. Anything goes.', d_cup: 'Six tracks in a row. Each race gives 10, 7, 4 or 2 points, and opponents get slightly faster every round.', d_elim: 'Three laps. On every lap, the giant hand takes away the last car. Only one remains.',
    d_arena: 'No track: the last car running wins. Ram with your nose and the other car takes the damage. After a minute and a half, hits hurt twice as much.', d_time: 'You are alone on the track against the ghost of your best lap.',
    cupNext: 'Race {a} of {b}: {t}', cupPts: '{p} points, {r}', cupNew: 'First race: {t}', cupReset: 'Start over', record: 'Record', noRecord: 'No record here yet.', medals: 'gold {a}, silver {b}, bronze {c}',
    dayGoal: 'Goal', dayPrize: 'Prize: {n} coins', dayDone: 'Done today ✓ You can replay it for fun.', dayStreak: '{n} days in a row', dayOk: 'Challenge complete!', dayKo: 'Challenge failed',
    g_win: 'win the race ({l})', g_elim: 'be the last car on track in Knockout', g_arena: 'win in the arena (starting lives: {n})', g_time: 'do a lap in under {n} s', g_tricks: 'score {n} trick points in one race', g_pranks: 'win a race where crates give almost nothing but pranks', g_coins: 'pick up {n} coins in one race', g_kos: 'wreck {n} cars in the arena',
    garageHint: 'You earn gold coins from your finishing place, coins picked up on the track, tricks and knockouts. Effects count when you play solo. With two players and online, everyone sees your car but all cars drive the same.', g_stock: 'Stock', g_style: 'Just for looks', g_p: 'Speed', g_h: 'Tarmac', g_l: 'Dirt', g_grip: 'Grip', g_a: 'Damage', g_b: 'Boost', g_w: 'Downforce', g_s: 'Comfort', g_on: 'Fitted', g_mine: 'Yours', g_buy: 'Buy', g_short: 'You need {n} more coins', g_done: 'Fitted!', g_full: 'Every gauge at 100%', g_code: 'Secret code', g_codeNo: 'That code does not work', g_codeUsed: 'You have already used this code', g_codeCoins: '+{n} coins!', g_codeOk: '{n} is yours!', g_model: 'Model', g_shell: 'Bodywork', g_orig: 'Original', g_free: 'Free', g_put: 'Applied', g_paint: 'Paint it', g_painted: 'Painted!', g_tintHint: 'Every element has its own colour. A colour you paid for on an element stays yours: put it back whenever you like. Going back to the original is free.', trophies: 'Trophies',
    gains: 'Earnings', gn_rank: 'place', gn_coins: 'picked up', gn_figs: 'tricks', gn_kos: 'KOs', gn_medal: 'medal', gn_day: 'challenge', nextRace: 'Next race', newCup: 'New championship', cupEnd: 'Final standings', champion: 'CHAMPION!', bestLap: 'Best lap', newRecord: 'RECORD!', lapN: 'Lap {n}', outLap: 'out on lap {n}', winner: 'winner', lastOne: 'LAST ONE STANDING!', medal1: 'Bronze medal', medal2: 'Silver medal', medal3: 'Gold medal', pts: 'pts', points: 'points',
    n_outElim: '{c} OUT!', n_outArena: '{c} SCRAPPED!', n_sudden: 'SUDDEN DEATH ×2',
    m_sent: 'GOTCHA!', m_p_jam: 'ALL BACKWARDS!', m_p_battery: 'OUT OF JUICE!', m_danger: 'LAST = OUT!', m_elim: 'YOU\'RE OUT!', m_ko: 'K.O.!', powOn: 'BYE BYE', m_record: 'RECORD!', m_flop: 'OUCH!', m_croc: 'CHOMP!',
    i_jam: 'Jammer', i_battery: 'Dead battery', i_hand: 'Giant hand', f_ceil: 'UPSIDE DOWN!', f_spin: '360!', f_tube: 'CORKSCREW!', f_big: 'IN ORBIT!', f_roll: 'BARREL ROLL!', f_flip: 'BACKFLIP!', f_loop: 'LOOP!', f_near: 'BY A HAIR!', f_pass: 'MOVE OVER!', f_drift1: 'SLIDING', f_drift2: 'BURNT RUBBER!',
    help2: 'In the air, steer to do a barrel roll, or press the down arrow for a backflip: tricks give points and energy. The jammer, the dead battery and the giant hand target the car just ahead; the shield protects you from them.' },
};
const Tn = (k, o) => T(k).replace(/\{(\w)\}/g, (m, q) => o[q] === undefined ? m : o[q]);
const colon = () => lang === 'en' ? ': ' : ' : ';      // l'anglais ne met pas d'espace avant les deux-points
const secs = v => String(v).replace('.', T('sec'));

/* ---------- choix du mode ---------- */
const UMODES = ['race', 'cup', 'elim', 'arena', 'time', 'day'], NET_MODES = ['race', 'elim', 'arena'], LV = ['easy', 'normal', 'hard'], LIFE_CHOICES = [1, 2, 3];
const MODE_SVG = {
  race: '<path d="M5 21V3M5 4h14l-2.5 4.5L19 13H5"/><path d="M9.5 4v9M14 4v9M5 8.5h11.5"/>', cup: '<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3.5c0 4 1.500 5.500 4 6M17 5h3.500c0 4-1.500 5.500-4 6M12 14v4M8 21h8M9.500 18h5v3h-5z"/>',
  elim: '<circle cx="12" cy="12" r="8.500"/><path d="M6 18 18 6"/><path d="M8.500 13.500h7v-2.200l-1.500-1.800h-4l-1.500 1.800z"/>', arena: '<path d="m12 2 2.300 5.600L20 5l-2.200 5.700L22 13l-5.200 1.600L18 21l-5-3.800L8.500 22 8 16l-6 .5L6 12 2.500 7.500 8.600 8z"/>',
  time: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9M9.500 2.500h5M12 2.500V6M18 6.500l1.500 1.500"/>', day: '<path d="M4 5h16v16H4zM4 9.500h16M8 2.500V6M16 2.500V6"/><path d="m12 11.500 1.100 2.200 2.400.3-1.700 1.700.4 2.400-2.200-1.100-2.200 1.100.4-2.400-1.700-1.700 2.400-.3z"/>' };
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const COIN = '<span class="coin" aria-hidden="true"></span>';
let uiMode = store('mode'), levelSet = store('level'), livesSet = store('lives'), carsSet = store('cars'), speedSet = store('speed'), wxSet = METEO[store('wx')] ? store('wx') : 'auto', arenaPick = isArena(store('arene')) ? store('arene') : ARENA_I, trackPick = TRACK_ORDER.includes(trackIdx) ? trackIdx : TRACK_ORDER[0], DAY = null, RES = null, garageOpen = false;
if (!UMODES.includes(uiMode)) uiMode = 'race'; if (!LV.includes(levelSet)) levelSet = 'normal'; if (!LIFE_CHOICES.includes(livesSet)) livesSet = 3; if (!CAR_CHOICES.includes(carsSet)) carsSet = 8; if (!SPEED_LIST.includes(speedSet)) speedSet = 'normal';
const cupLive = () => !!cup && cup.r < TRACK_ORDER.length;
function modeOk(m) { return NET_MODES.includes(m) || (!online && humans !== 2); }
function menuTrack() { return uiMode === 'arena' ? arenaPick : uiMode === 'cup' ? TRACK_ORDER[cupLive() ? cup.r : 0] : uiMode === 'day' ? dailyOf(dayKey()).tr : trackPick; }
/* Derrière le menu : le décor du mode choisi, avec quatre ordinateurs. */
function menuScene() { swapTrack(menuTrack(), menuShow, waitRoom()); }
function menuShow() { const i = menuTrack(); setMeteo(wxPlan(uiMode, wxSet), i); setTrack(i); MODE = isArena(i) ? 'arena' : 'race'; setSpeed('normal'); farcesOnly = false; AIK = 1; LEVEL = 'normal'; LAPS = lapsSet; ARN = carsSet; startRace(0, 'menu'); parkHero(); }
/* Prépare le moteur pour la partie choisie dans le menu. */
function prepare() {
  if (!modeOk(uiMode)) uiMode = 'race'; farcesOnly = false; DAY = null; RES = null; MODE = 'race'; LEVEL = levelSet; LAPS = lapsSet; LIVES = livesSet; ARN = carsSet; setSpeed(uiMode === 'day' ? 'normal' : speedSet); let extra = 0;
  if (uiMode === 'elim') { MODE = 'elim'; LAPS = 3; } else if (uiMode === 'arena') MODE = 'arena'; else if (uiMode === 'time') MODE = 'time';
  else if (uiMode === 'cup') { if (!cupLive()) cupStart(); LEVEL = cup.lv; LAPS = 3; extra = .015 * cup.r; }
  else if (uiMode === 'day') { DAY = dailyOf(dayKey()); MODE = DAY.mode; LEVEL = DAY.level; LAPS = DAY.laps; LIVES = DAY.lives; ARN = 8; farcesOnly = DAY.kind === 'pranks'; }
  AIK = humans === 1 && !online ? rivals(extra) : 1; setMeteo(wxPlan(uiMode, wxSet), menuTrack()); setTrack(menuTrack());
}
/* Partie en ligne : tout vient de l'hôte. */
function applyHost(hs) { WAIT.todo = null; farcesOnly = false; AIK = 1; DAY = null; RES = null; MODE = hs.m; LEVEL = hs.df; LIVES = hs.lf; ARN = hs.np; setSpeed(hs.sp); LAPS = hs.m === 'elim' ? 3 : hs.lp; const was = trackIdx; setMeteo(hs.wk, hs.tr); setTrack(hs.tr); if (was !== trackIdx && webglOk && !WAIT.on && gstate !== 'race' && gstate !== 'countdown') waitShow(null, 9000); }
function setMode(m) { if (!UMODES.includes(m) || !modeOk(m)) return; uiMode = m; store('mode', m); menuScene(); refreshMenu(); $('p-body').scrollTop = 0; $('mode-' + m).scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm() ? 'auto' : 'smooth' }); }
function dayText(D) { return Tn('g_' + D.kind, { n: secs(D.n || D.lives), l: T('level').toLowerCase() + ' ' + T('lv_' + D.level).toLowerCase() }) + ' · ' + THEMES[D.tr].name[lang]; }
function modeInfo() {
  let h = uiMode === 'day' ? '' : T('d_' + uiMode); if (uiMode === 'arena' && THEMES[arenaPick].info) h += ' <b>' + THEMES[arenaPick].info[lang] + '</b>';
  if (uiMode === 'cup') h += '<b>' + (cupLive() && cup.r ? Tn('cupNext', { a: cup.r + 1, b: TRACK_ORDER.length, t: THEMES[TRACK_ORDER[cup.r]].name[lang] }) + ' · ' + Tn('cupPts', { p: cup.pts[0], r: ord(cupRank().indexOf(0) + 1) }) + `</b> <button type="button" class="link in" id="cup-reset">${T('cupReset')}</button>` : Tn('cupNew', { t: THEMES[TRACK_ORDER[0]].name[lang] }) + '</b>');
  if (uiMode === 'time') { const b = bestOf(trackPick, speedSet), M = medalTimes(trackPick), f = t => fmt(t, SPEEDS[speedSet]); h += '<b>' + (b ? T('record') + colon() + f(b.t) + (medalOf(trackPick, b.t) ? ' · ' + T('medal' + medalOf(trackPick, b.t)) : '') : T('noRecord')) + '</b> ' + Tn('medals', { a: f(M[2]), b: f(M[1]), c: f(M[0]) }); }
  if (uiMode === 'day') { const n = dayStreak(); h = `<b>${T('dayGoal')}${colon()}${dayText(dailyOf(dayKey()))}.</b> ` + (dayDone() ? T('dayDone') : Tn('dayPrize', { n: 120 + 20 * Math.min(5, n) })) + (n > 1 ? ' ' + Tn('dayStreak', { n }) + '.' : ''); }
  if (uiMode === 'day' || uiMode === 'cup') { const k = wxPlan(uiMode, wxSet); if (!THEMES[menuTrack()].salle) h += ' ' + wxTag(k) + wxTip(k); }
  return h;
}
function refreshMenu() {
  for (const m of UMODES) { const b = $('mode-' + m); b.setAttribute('aria-pressed', m === uiMode); b.disabled = !modeOk(m); b.innerHTML = `<span>${T('md_' + m)}</span>`; }
  $('mode-info').innerHTML = modeInfo(); const r = $('cup-reset'); if (r) r.onclick = () => { cupQuit(); menuScene(); refreshMenu(); };
  $('f-level').hidden = uiMode === 'time' || uiMode === 'day' || (uiMode === 'cup' && cupLive() && cup.r > 0); $('f-laps').hidden = !(uiMode === 'race' || uiMode === 'time'); $('f-lives').hidden = $('f-cars').hidden = uiMode !== 'arena'; $('f-speed').hidden = uiMode === 'day'; $('f-wx').hidden = ['time', 'day', 'cup'].includes(uiMode) || (uiMode === 'arena' && !!THEMES[arenaPick].salle); for (const k of ['auto', ...METEO_LIST]) { const b = $('wx-' + k); b.innerHTML = wxIcon(k) + T('w_' + k); b.setAttribute('aria-pressed', k === wxSet); } $('wx-tip').textContent = wxSet === 'auto' || wxSet === 'soleil' || uiMode === 'arena' ? '' : T('wt_' + wxSet); $('tracks').hidden = !['race', 'elim', 'time', 'arena'].includes(uiMode); for (const i of TRACK_ORDER.concat(ARENAS)) { const b = $('track-' + i); b.hidden = isArena(i) !== (uiMode === 'arena'); b.setAttribute('aria-pressed', i === menuTrack()); }
  for (const l of LV) { const b = $('lv-' + l); b.textContent = T('lv_' + l); b.setAttribute('aria-pressed', l === levelSet); } for (const n of LIFE_CHOICES) $('lf-' + n).setAttribute('aria-pressed', n === livesSet); for (const n of CAR_CHOICES) $('cn-' + n).setAttribute('aria-pressed', n === carsSet);
  for (const k of SPEED_LIST) { const b = $('sp-' + k); b.textContent = T('sp_' + k); b.setAttribute('aria-pressed', k === speedSet); }
  refreshHome(); if (garageOpen) renderGarage();
}
function setLevel(l) { if (!LV.includes(l)) return; levelSet = l; store('level', l); if (cup && !cup.r) { cup.lv = l; store('cup', cup); } refreshMenu(); }
function pickMeteo(k) { if (k !== 'auto' && !METEO[k]) return; wxSet = k; store('wx', k); if (k === 'auto') { WX.next = wxRoll(); while (WX.next === WX.k) WX.next = wxRoll(); } menuScene(); refreshMenu(); }
const wxTip = k => k === 'soleil' ? '' : ' <b>' + T('wt_' + k) + '</b>';
const wxIcon = k => svg(`<path d="${METEO_SVG[k]}"/>`), wxTag = k => `<i class="wx">${wxIcon(k)}${T('w_' + k)}</i>`;
function pickSpeed(k) { if (!SPEED_LIST.includes(k)) return; speedSet = k; store('speed', k); refreshMenu(); }
function setLives(n) { livesSet = n; store('lives', n); refreshMenu(); }
function setCars(n) { carsSet = n; store('cars', n); menuScene(); refreshMenu(); }

/* ---------- résultats et gains : calculés une seule fois, à la fin de la course ---------- */
function settle(sorted) {
  const kind = NET.on || humans === 2 ? 'race' : uiMode; RES = { kind, mode: MODE, gains: [], cup: null, day: null };
  for (const p of [0, 1]) { if (p >= humans) continue; const me = cars[VIEW[p].ci], g = payout(me, sorted.indexOf(me) + 1, kind === 'day' ? MODE : kind); g.day = 0; RES.gains[p] = g; }
  const g = RES.gains[0], me = cars[VIEW[0].ci];
  if (kind === 'cup' && cupLive()) { RES.cup = { r: cup.r, got: cupScore(sorted), pts: cup.pts.slice(), order: cupRank(), end: !cupLive() }; }
  if (kind === 'day' && DAY) { const won = dayWon(DAY, me, sorted.indexOf(me) + 1), first = won && DAY.key === dayKey() && !dayDone(); RES.day = { won }; if (first) { g.day = dayReward(); g.total += g.day; } }
  earn(RES.gains.reduce((s, q) => s + (q ? q.total : 0), 0));
}
function gainsRow(g) { if (!g) return ''; const L = ['rank', 'coins', 'figs', 'kos', 'medal', 'day'].filter(k => g[k] > 0).map(k => `${T('gn_' + k)} ${g[k]}`).join(' · '); return `<div class="gains">${COIN}<b>+${g.total}</b><span>${L}</span></div>`; }
/* Encore en piste : trois points qui avancent. */
const DOTS = '<i class="dots" aria-hidden="true"><i></i><i></i><i></i></i>';
function resultCard(p) {
  const me = cars[VIEW[p].ci], pos = lastSorted.indexOf(me) + 1, K = RES || { kind: 'race', mode: MODE, gains: [] }, best = me.laps.length ? Math.min(...me.laps) : 0;
  const li = (c, a, b, d) => `<li${c === me ? ' class="me"' : ''}><span class="pos">${a}</span>${carChip(c)}<span class="who">${b}</span><span class="time">${d}</span></li>`;
  let title = pos === 1 ? T('win') : ord(pos), rows, go = T('again');
  if (K.mode === 'time') { rows = me.laps.map((t, i) => `<li${t === best ? ' class="me"' : ''}><span class="pos">${i + 1}</span><span class="who">${Tn('lapN', { n: i + 1 })}</span><span class="time">${fmt(t)}</span></li>`).join(''); const n = medalOf(trackIdx, best); title = (GHOST.isNew ? T('newRecord') : T('bestLap')) + ' ' + fmt(best) + (n ? ` <span class="med m${n}">${T('medal' + n)}</span>` : ''); }
  else if (K.cup) { const C = K.cup; title = C.end ? (C.order[0] === 0 ? T('champion') : T('cupEnd') + colon() + ord(C.order.indexOf(0) + 1)) : `${pos === 1 ? T('win') : ord(pos)} <small>${C.r + 1}/${TRACK_ORDER.length}</small>`; rows = C.order.map((k, i) => li(cars[k], ord(i + 1), esc(carName(cars[k])), `<em>+${C.got[k]}</em> ${C.pts[k]} ${T('pts')}`)).join(''); go = C.end ? T('newCup') : T('nextRace'); }
  else { if (pos === 1 && K.mode !== 'race') title = T('lastOne'); rows = lastSorted.map((c, i) => li(c, ord(i + 1), esc(carName(c)), K.mode === 'arena' ? c.kos + ' ' + T('gn_kos') : K.mode === 'elim' ? (i ? c.out ? Tn('outLap', { n: 4 - i }) : DOTS : T('winner')) : c.finished ? fmt(c.time) : DOTS)).join(''); }
  if (K.day) title = K.day.won ? T('dayOk') : T('dayKo'); const goal = K.day && DAY ? `<div class="wait left">${T('dayGoal')}${colon()}${dayText(DAY)}.${DAY.kind === 'tricks' ? ` ${me.score} ${T('points')}.` : DAY.kind === 'coins' ? ` ${me.coins}/${DAY.n}.` : ''}</div>` : '';
  const btns = NET.on ? (NET.host ? `<button type="button" class="go" data-act="again">${T('again')}</button>` : `<div class="wait grow">${T('onWaitHost')}</div>`) + `<button type="button" class="ghost" data-act="menu">${T('leave')}</button>`
    : `<button type="button" class="go" data-act="again">${go}</button><button type="button" class="ghost" data-act="setup">${T('settings')}</button><button type="button" class="ghost" data-act="menu">${T('menu')}</button>`;
  return `<div class="card"><div class="chead"><span class="dot" style="background:${me.color.css}"></span><b>${title}</b></div>${goal}<ol class="rank">${rows}</ol>${gainsRow(K.gains[p])}<div class="row">${btns}</div></div>`;
}

/* ---------- affichage en course ---------- */
/* La voiture que montre un écran : la sienne, ou celle du meilleur encore en piste quand on est éliminé. */
function viewCar(V) { const c = cars[V.ci]; if (!c || !c.out || gstate !== 'race' || raceTime - c.outAt < 2.1) return c; let b = null; for (const o of cars) if (!o.out && o.dead <= 0 && (!b || o.rank < b.rank)) b = o; return b || c; }
function heart(c, x, y, s, on) { c.beginPath(); c.moveTo(x, y + s * .8); c.bezierCurveTo(x - s * 1.5, y - s * .2, x - s * .75, y - s * 1.15, x, y - s * .35); c.bezierCurveTo(x + s * .75, y - s * 1.15, x + s * 1.5, y - s * .2, x, y + s * .8); c.closePath(); c.fillStyle = on ? '#ff4b5c' : 'rgba(255,255,255,.22)'; c.fill(); }
function chipBox(c, x, y, w, h) { c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x, y, w, h, h / 2); c.fill(); }
/* Pastille en haut à gauche : tour, vies ou tour en cours selon le mode, puis les pièces ramassées. Retourne sa largeur. */
function drawLapChip(c, V, car, x, y, fs, ch) {
  c.font = `800 ${fs}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; const dot = () => { c.fillStyle = car.color.css; c.beginPath(); c.arc(x + fs * .85, y + ch / 2, fs * .33, 0, TAU); c.fill(); }; let w;
  if (MODE === 'arena') { const t = car.kos + ' ' + T('gn_kos'), hs = fs * .52, n = Math.max(LIVES, 1); w = fs * 1.7 + n * hs * 2.5 + fs * .4 + c.measureText(t).width + fs * .7; chipBox(c, x, y, w, ch); dot(); for (let i = 0; i < n; i++) heart(c, x + fs * 1.7 + hs + i * hs * 2.5, y + ch / 2, hs, i < car.lives); c.fillStyle = '#fff'; c.fillText(t, x + fs * 1.7 + n * hs * 2.5 + fs * .4, y + ch / 2 + 1); }
  else { const t = car.finished ? '' : clamp(car.lap, 1, LAPS) + '/' + LAPS; w = (t ? c.measureText(t).width + fs * .45 : 0) + fs * 2.1; chipBox(c, x, y, w, ch); flagIcon(c, x + fs * .7, y + ch * .22, ch * .6); c.fillStyle = '#fff'; if (t) c.fillText(t, x + fs * 1.95, y + ch / 2 + 1); }
  if (coinList.length && car.human) { const t = String(car.coins), x1 = x + w + 6, w1 = c.measureText(t).width + fs * 2; chipBox(c, x1, y, w1, ch); c.fillStyle = '#ffb81f'; c.beginPath(); c.arc(x1 + fs * .85, y + ch / 2, fs * .42, 0, TAU); c.fill(); c.fillStyle = '#ffe07a'; c.beginPath(); c.arc(x1 + fs * .85, y + ch / 2, fs * .25, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillText(t, x1 + fs * 1.45, y + ch / 2 + 1); }
}
/* En haut à droite, à la place du classement : dans l'arène, les vies des autres ; en contre-la-montre, le chrono et l'écart avec le fantôme. */
function drawArenaPanel(c, V, car, u) {
  const O = cars.filter(o => o !== car).sort((a, b) => a.rank - b.rank), w = 104 * u, rh = (O.length > 3 ? 15 : 18) * u, top = 36 * u, h = top + O.length * rh + 6 * u, x = V.w - hudMargin(V, 1, h) - w, y = V.ins.t + 10; c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x, y, w, h, 12 * u); c.fill(); c.textBaseline = 'middle';
  const left = Math.max(0, SUDDEN - raceTime / SPD), t = sudden() ? '× 2' : Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'); c.font = `800 ${Math.round(23 * u)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = sudden() ? '#ff5b5b' : left < 15 ? '#ffd24a' : '#fff'; c.fillText(t, x + w / 2, y + top * .5 + 3 * u);
  O.forEach((o, i) => { const yy = y + top + rh * (i + .5); c.globalAlpha = o.out ? .4 : 1; c.fillStyle = o.color.css; c.beginPath(); c.arc(x + 17 * u, yy, 5 * u, 0, TAU); c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.stroke(); if (o.out) { c.fillStyle = '#fff'; c.font = `800 ${Math.round(12 * u)}px ${FONT}`; c.textAlign = 'left'; c.fillText('K.-O.', x + 32 * u, yy + 1); } else for (let k = 0; k < LIVES; k++) heart(c, x + 38 * u + k * 15 * u, yy, 5.4 * u, k < o.lives); c.globalAlpha = 1; });
  V.top = y + h + (V.w > 560 ? 0 : 7 + miniSize(V, w)[1]); return { x, y, w, h };
}
function drawClockPanel(c, V, car, u) {
  const w = 118 * u, top = 36 * u, rh = 20 * u, h = top + 2 * rh + 8 * u, x = V.w - hudMargin(V, 1, h) - w, y = V.ins.t + 10, b = GHOST.best; c.fillStyle = 'rgba(15,18,30,.74)'; rr(c, x, y, w, h, 12 * u); c.fill(); c.textBaseline = 'middle';
  c.font = `800 ${Math.round(24 * u)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(fmt(gstate === 'race' && !car.finished ? raceTime - car.lapT0 : car.laps.length ? car.laps[car.laps.length - 1] : 0).slice(0, -1), x + w / 2, y + top * .5 + 3 * u);
  if (!V.dl || !(simTime - V.dl.at < .2 && simTime >= V.dl.at)) V.dl = { at: simTime, v: gstate === 'race' && ghostGap(car) !== null ? ghostGap(car) / SPD : null }; const d = V.dl.v;
  { const yy = y + top + rh * .5; cupIcon(c, x + 21 * u, yy, 8.5 * u); c.font = `800 ${Math.round(14 * u)}px ${FONT}`; c.textAlign = 'right'; c.fillStyle = '#ffd24a'; c.fillText(b ? fmt(b.t) : '–', x + w - 12 * u, yy + 1); c.font = `800 ${Math.round(18 * u)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = d === null ? 'rgba(255,255,255,.5)' : d > 0 ? '#ff7a68' : '#7dffb0'; c.fillText(d === null ? '–' : (d >= 0 ? '+' : '−') + secs(Math.abs(d).toFixed(1)) + ' s', x + w / 2, yy + rh * 1.08); } V.top = y + h + (V.w > 560 ? 0 : 7 + miniSize(V, w)[1]); return { x, y, w, h };
}
/* Figures réussies : sous la voiture, la dernière en grand, la précédente plus petite au-dessus. */
function drawFigs(c, V, car, u) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (let i = Math.min(1, car.figs.length - 1); i >= 0; i--) { const f = car.figs[i], k = clamp((1.9 - f.t) * 9, 0, 1), s = (i ? 13 : 18) * u * (i ? 1 : 1.35 - .35 * k), t = (f.k === 'jump' ? '' : T('f_' + f.k) + '  ') + '+' + f.p + (f.n > 1 ? '  ×' + f.n : ''), y = V.h * .79 - i * 21 * u; c.globalAlpha = clamp(f.t * 3, 0, 1) * (i ? .7 : 1); c.font = `italic 900 ${Math.round(s)}px ${FONT}`; c.lineWidth = s * .22; c.strokeStyle = 'rgba(15,18,30,.82)'; c.strokeText(t, V.w / 2, y); c.fillStyle = f.n > 2 ? '#ff9ad2' : f.n > 1 ? '#ffd24a' : '#fff'; c.fillText(t, V.w / 2, y); }
  c.globalAlpha = 1;
}
/* Annonce pour tout le monde : élimination, mort subite. */
function drawNews(c, V) {
  if (!news) return; const s = clamp(V.w * .03, 13, 22), t = Tn('n_' + news.k, { c: news.c ? carName(news.c).toUpperCase() : '' }); c.font = `italic 900 ${Math.round(s)}px ${FONT}`; const w = c.measureText(t).width + s * (news.c ? 2.6 : 1.6), h = s * 1.9, x = V.w / 2 - w / 2, y = Math.max(V.h * .17, V.w > 560 ? 0 : V.top + 6); c.globalAlpha = clamp(news.t * 3, 0, 1); c.fillStyle = 'rgba(178,18,32,.94)'; rr(c, x, y, w, h, h / 2); c.fill(); if (news.c) { c.fillStyle = news.c.color.css; c.beginPath(); c.arc(x + s, y + h / 2, s * .38, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); } c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(t, x + s * (news.c ? 1.8 : .8), y + h / 2 + 1); c.globalAlpha = 1;
}
/* Commandes brouillées : des parasites discrets sur l'image, et l'icône des flèches croisées. */
let staticArt = null;
function drawJam(c, V, car) {
  if (!(car.jam > 0)) return; if (!staticArt) { staticArt = document.createElement('canvas'); staticArt.width = 256; staticArt.height = 128; const x = staticArt.getContext('2d'), R = seeded(9); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${R() < .5 ? '230,220,255' : '40,20,70'},${.12 + R() * .3})`; x.fillRect(R() * 256, Math.floor(R() * 64) * 2, 4 + R() * 26, 2); } }
  const k = clamp(car.jam * 2, 0, 1), q = Math.floor(simTime * 9); c.save(); c.globalAlpha = .4 * k; c.drawImage(staticArt, -((q * 97) % 200), -((q * 61) % 90), V.w + 220, V.h + 110); c.globalAlpha = .16 * k; c.fillStyle = '#7a3bdc'; c.fillRect(0, 0, V.w, V.h); c.globalAlpha = k; if (!car.msg) { c.translate(V.w / 2, V.h * .2); itemIcon(c, 'jam', Math.min(V.w, V.h) * .07); } c.restore();
}
/* Ralenti : deux bandes sombres, comme au cinéma. */
function drawSlow(c, V) { if (!(slowT > 0)) return; const h = V.h * .085 * clamp(slowT * 5, 0, 1); c.fillStyle = 'rgba(8,10,18,.88)'; c.fillRect(0, 0, V.w, h); c.fillRect(0, V.h - h, V.w, h); }
function drawLapTime(c, V, car) {
  if (MODE !== 'time' || !(car.lapShow > simTime) || !car.laps.length) return; const s = Math.min(V.h * .12, V.w * .085), a = clamp((car.lapShow - simTime) * 3, 0, 1), d = car.lapDelta, y = Math.max(V.h * .44, V.top || 0); c.globalAlpha = a; outlined(c, fmt(car.laps[car.laps.length - 1]) + (d === null || d === undefined ? '' : '  ' + (d >= 0 ? '+' : '−') + Math.abs(d / SPD).toFixed(2)), V.w / 2, y, s * .75, d === null || d < 0 ? '#7dffb0' : '#ffb0a0'); c.globalAlpha = 1;
}
/* Dessin des trois farces sur le bouton d'objet. */
function prankIcon(c, it, s) {
  if (it === 'jam') { c.lineWidth = s * .15; for (const d of [1, -1]) { c.beginPath(); c.moveTo(-s * .6 * d, -s * .26 * d); c.lineTo(s * .5 * d, -s * .26 * d); c.stroke(); c.beginPath(); c.moveTo(s * .28 * d, -s * .56 * d); c.lineTo(s * .64 * d, -s * .26 * d); c.lineTo(s * .28 * d, s * .04 * d); c.stroke(); } }
  else if (it === 'battery') { c.lineWidth = s * .13; rr(c, -s * .62, -s * .34, s * 1.08, s * .68, s * .1); c.stroke(); c.fillRect(s * .5, -s * .15, s * .16, s * .3); c.fillStyle = '#ffd24a'; c.fillRect(-s * .5, -s * .21, s * .17, s * .42); }
  else { const f = (x, y, h) => { rr(c, x * s, y * s, s * .21, h * s, s * .1); c.fill(); }; rr(c, -s * .42, -s * .1, s * .84, s * .66, s * .22); c.fill(); f(-.42, -.58, .7); f(-.17, -.7, .8); f(.08, -.66, .8); f(.3, -.48, .7); c.save(); c.translate(-s * .36, s * .22); c.rotate(-.75); rr(c, -s * .5, -s * .11, s * .55, s * .22, s * .1); c.fill(); c.restore(); }
}
