'use strict';
/* Les mises à jour de l'appli Android : au lancement, pendant l'animation d'attente, le jeu regarde sur GitHub s'il existe une version plus récente.
   Si oui, l'appli ne télécharge que les fichiers qui ont changé, puis repart toute seule avec la nouvelle version (le travail est fait par MajPlugin.java et MiseAJour.java).
   Pas de réseau, réponse trop lente, téléchargement raté : on joue tout de suite avec la version qu'on a. Sur le web, rien à faire : la page est toujours à jour. */
const MAJ = { P: null, v: 0, apk: 0, at: 0, state: '', k: 0, mo: 0, free: null, late: 0, up: false, skip: false, ticks: 0, back: 0, touch: 0, why: '' };      // state : '' | cherche | charge | prete | appli | ok | rate
const MAJ_TXT = {
  fr: { load: 'Mise à jour du jeu…', end: 'C\'est prêt, on repart !', skip: 'Jouer sans attendre', version: 'Version', ask: 'Chercher une mise à jour', cherche: 'Je regarde…', ok: 'Le jeu est à jour', rate: 'Pas de réponse. Réessayer', place: 'Plus assez de place sur le téléphone. Réessayer', prete: 'Relancer avec la nouvelle version', appli: 'Installer la nouvelle appli', mo: 'Mo', b1: 'Nouvelle version prête', s1: 'Touche ici pour relancer le jeu', b2: 'Nouvelle appli à installer', s2: 'Touche ici pour la télécharger', done: 'Le jeu a été mis à jour' },
  en: { load: 'Updating the game…', end: 'Ready, here we go!', skip: 'Play without waiting', version: 'Version', ask: 'Check for updates', cherche: 'Checking…', ok: 'The game is up to date', rate: 'No answer. Try again', place: 'Not enough space on the phone. Try again', prete: 'Restart with the new version', appli: 'Install the new app', mo: 'MB', b1: 'New version ready', s1: 'Tap here to restart the game', b2: 'New app to install', s2: 'Tap here to download it', done: 'The game has been updated' },
};
function majL() { return typeof lang === 'string' ? lang : WAIT.lang; }
function majT(k) { return MAJ_TXT[majL()][k]; }
/* Le poids de ce qui reste à télécharger : « 0,8 Mo ». */
function majMo() { const m = MAJ.mo, s = m < 10 ? Math.max(.1, m).toFixed(1) : String(Math.round(m)); return (majL() === 'fr' ? s.replace('.', ',') : s) + ' ' + majT('mo'); }
/* Met à jour ce qui est affiché : l'écran d'attente, la plaque de l'accueil, la ligne des réglages. */
function majPaint() {
  const M = MAJ, S = M.state, pc = Math.floor(M.k * 100) + ' %', q = id => document.getElementById(id); if (!M.P) return;
  if (WAIT.maj) { q('w-maj').textContent = S === 'prete' ? majT('end') : majT('load') + ' ' + (M.mo ? pc + ' (' + majMo() + ')' : ''); q('w-skip').textContent = majT('skip'); q('w-skip').hidden = S === 'prete'; waitBar(M.k, true); }
  const g = q('maj-go'), r = q('row-maj'); if (!g || !r) return; r.hidden = false; g.hidden = S !== 'prete' && S !== 'appli';
  if (!g.hidden) { g.firstElementChild.textContent = majT(S === 'prete' ? 'b1' : 'b2'); g.lastElementChild.textContent = majT(S === 'prete' ? 's1' : 's2'); }
  q('maj-v').textContent = majT('version') + ' 1.0.' + M.v; const b = q('maj-chk'); b.disabled = S === 'cherche' || S === 'charge'; b.textContent = S === 'charge' ? majT('load') + ' ' + pc : majT(S === 'rate' && M.why ? M.why : S || 'ask');
}
/* Le rideau reste baissé le temps du téléchargement… et se lève dès qu'on touche « Jouer sans attendre ». */
function majCurtain(on) { const W = WAIT; if (!W.el || !!W.maj === on) return; W.maj = on; W.el.classList.toggle('maj', on); W.bar = 0; W.at = performance.now(); document.getElementById('w-skip').hidden = !on; if (on) majPaint(); else waitBar(.45); }
function majFree() { if (MAJ.free) { const f = MAJ.free; MAJ.free = null; f(); } majCurtain(false); }
/* Cherche une nouvelle version et la télécharge. asked : c'est le joueur qui l'a demandé, dans les réglages. */
async function majCheck(asked) {
  const M = MAJ; if (!M.P || M.state === 'cherche' || M.state === 'charge' || M.state === 'prete') return; const say = s => { M.state = s; majPaint(); };
  M.at = Date.now(); say('cherche');
  try {
    const r = await M.P.verifier({ force: !!asked }); if (!r.nouvelle) return say(asked ? 'ok' : ''); if (r.appli) return say('appli');
    M.k = M.mo = 0; if (!WAIT.on) majFree(); if (M.free) { clearInterval(M.late); majCurtain(true); } say('charge');
    M.mo = (await M.P.preparer()).octets / 1048576; majPaint(); await M.P.telecharger(); M.k = 1; say('prete'); if (WAIT.on && !M.up && !M.skip) { await M.P.appliquer(); setTimeout(majFree, 8000); }      // au lancement : la page se recharge, la suite se passe dans la nouvelle version. Sinon, une plaque le propose à l'accueil
    else if (!asked && M.back && majCalme()) await M.P.appliquer();      // on vient de rouvrir l'appli et personne n'a encore rien touché : elle repart toute seule avec la nouvelle version
  } catch (e) { M.why = /place/.test(e && e.message) ? 'place' : ''; say(asked || M.state === 'prete' ? 'rate' : ''); majFree(); }
}
/* Personne n'a rien touché depuis le retour dans l'appli, et l'accueil est affiché : on peut recharger le jeu sans rien faire perdre. */
function majCalme() { return MAJ.touch < MAJ.back && !document.hidden && !menu.hidden && !document.getElementById('home').hidden && !document.querySelector('#opts:not([hidden]),#profil:not([hidden])'); }
function majStart() {
  const M = MAJ, C = window.Capacitor; if (!C || !C.Plugins || !C.Plugins.Maj || !C.isNativePlatform()) return; const P = M.P = C.Plugins.Maj;
  let n = 0; M.free = hold(); document.getElementById('w-skip').onclick = () => { M.skip = true; majFree(); };
  M.late = setInterval(() => { if (++n > 50) { clearInterval(M.late); majFree(); } }, 100);      // cinq secondes de patience, sans compter les moments où le téléphone est trop occupé pour lire la réponse
  P.addListener('progres', e => { if (M.state !== 'charge') return; M.k = Math.min(1, e.fait / Math.max(1, e.total)); majPaint(); });
  P.etat().then(e => { M.v = e.version; M.apk = e.apk; majPaint(); return majCheck(false); }).catch(() => {}).then(() => { if (!WAIT.maj) { clearInterval(M.late); majFree(); } });
  /* Une seconde après le lever du rideau, on confirme à l'appli que cette version démarre bien (un téléphone sans 3D n'y est pour rien). Si le rideau ne se lève jamais, retour à la version d'origine. */
  const T0 = setInterval(() => {
    if (document.hidden || M.free) return;
    if (!WAIT.on) { M.up = true; clearInterval(T0); if (webglOk || !document.createElement('canvas').getContext('webgl')) P.confirmer().catch(() => {}); try { const old = +localStorage.getItem('mb-maj'); if (old && M.v > old) toast(majT('done')); if (M.v) localStorage.setItem('mb-maj', M.v); } catch (e) {} }
    else if (++M.ticks > 75 && M.v > M.apk) { clearInterval(T0); P.abandonner().catch(() => {}); }
  }, 1000);
  /* L'appli est souvent laissée ouverte pendant des jours : on regarde aussi chaque fois qu'on y revient, depuis le menu. */
  addEventListener('pointerdown', () => { M.touch = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden || WAIT.on || menu.hidden) return; M.back = Date.now(); if (M.state === 'prete' && majCalme()) P.appliquer().catch(() => {}); else if (Date.now() - M.at > 60e3) majCheck(false); });
  addEventListener('load', () => { const act = () => { if (M.state === 'prete') P.appliquer().catch(() => { M.state = 'rate'; majPaint(); }); else if (M.state === 'appli') P.ouvrir().catch(() => {}); else majCheck(true); }; document.getElementById('maj-go').onclick = document.getElementById('maj-chk').onclick = act; majPaint(); });
}
majStart();
