// Essai grandeur nature de la mise à jour automatique, sur un téléphone Android virtuel (voir android.yml).
// Une « vieille » application (version 1, avec quelques fichiers différents) est installée ; elle doit trouver la dernière
// version sur GitHub, la télécharger, repartir avec, et savoir revenir en arrière si une version ne démarre pas.
// Usage : node scripts/essai-maj.mjs vieillir <www>   |   node scripts/essai-maj.mjs <www du dépôt> <vieil apk> <version attendue> <dossier des images>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VIEUX = ['js/attente.js', 'js/ui.js', 'js/game.js', 'js/world.js', 'js/accueil.js'];
if (process.argv[2] === 'vieillir') {
  const www = process.argv[3];
  for (const f of VIEUX) appendFileSync(join(www, f), '\n// vieille version\n');
  // sans 3D, l'accueil s'affiche tout de suite : ici, l'attente dure le temps de la recherche, comme sur un vrai téléphone
  appendFileSync(join(www, 'js/attente.js'), '\n{ const fin = waitEnd; waitEnd = () => { if (MAJ.free || WAIT.maj) setTimeout(waitEnd, 200); else fin(); }; }\n');
  unlinkSync(join(www, 'assets/attente/moonwalk.webp')); // une image que la vieille version n'a pas
  process.exit(0);
}

const [www, apk, version, images] = process.argv.slice(2), N = Number(version), APPLI = 'com.minibolides.app';
mkdirSync(images, { recursive: true });
let perdu = 0;
const pause = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now();
const dire = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 60000 });
const chez = cmd => adb('shell', `run-as ${APPLI} sh -c '${cmd}'`);
const photo = nom => { try { writeFileSync(join(images, nom + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26, timeout: 60000 })); } catch (e) { dire('photo manquée', nom); } };
const etat = () => { const x = chez('cat shared_prefs/maj.xml 2>/dev/null || true'), n = k => Number((x.match(new RegExp(`name="${k}" value="(\\d+)"`)) || [])[1] || 0); return { version: n('version'), lancements: n('lancements'), mauvaise: n('mauvaise') }; };
const lancer = () => adb('shell', 'am', 'start', '-n', `${APPLI}/.MainActivity`);
const fermer = () => adb('shell', 'am', 'force-stop', APPLI);
/* La fenêtre qui reçoit les touches : ce doit être celle du jeu. */
const foyer = () => adb('shell', 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp" || true').trim().replace(/\s+/g, ' ');
const reseau = on => { for (const q of ['wifi', 'data']) adb('shell', 'svc', q, on ? 'enable' : 'disable'); };

/* Exécute du code dans la page du jeu, par les outils de développement de la WebView. */
async function page(code) {
  const pid = adb('shell', `pidof ${APPLI} || true`).trim();
  if (!pid) throw new Error('appli fermée');
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const cible = (await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(8000) })).json()).find(q => q.type === 'page');
  if (!cible) throw new Error('pas de page');
  return new Promise((ok, non) => {
    const s = new WebSocket(cible.webSocketDebuggerUrl), fin = setTimeout(() => { s.close(); non(new Error('page muette')); }, 20000);
    s.onopen = () => s.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } }));
    s.onerror = () => { clearTimeout(fin); non(new Error('page injoignable')); };
    s.onmessage = m => { const r = JSON.parse(m.data); if (r.id !== 1) return; clearTimeout(fin); s.close(); if (r.result?.exceptionDetails) non(new Error(r.result.exceptionDetails.exception?.description || 'erreur')); else ok(r.result?.result?.value); };
  });
}
/* Attend que code rende vrai ; au bout de s secondes, l'essai a échoué. */
async function attendre(quoi, code, s, suivi) {
  const fin = Date.now() + s * 1000; let dernier = '';
  while (Date.now() < fin) {
    try { const v = await page(code); if (v) { dire('✓', quoi); return v; } if (suivi) { const t = JSON.stringify(await page(suivi)); if (t !== dernier) dire('  ', dernier = t); } } catch (e) { if (e.message !== dernier) dire('  ', dernier = e.message.split('\n')[0]); if (/no devices/.test(String(e.stderr)) && ++perdu > 20) throw new Error('le téléphone virtuel s\'est arrêté'); }
    await pause(700);
  }
  photo('echec'); throw new Error(`${quoi} : rien après ${s} s`);
}
const verifier = (quoi, vrai) => { if (!vrai) { photo('echec'); throw new Error('échec : ' + quoi); } dire('✓', quoi); };
const VU = `typeof MAJ === 'undefined' ? 'page en route' : { v: MAJ.v, etat: MAJ.state, k: Math.round(MAJ.k * 100), rideau: WAIT.on, maj: WAIT.maj, texte: document.getElementById('w-maj').textContent, n: WAIT.n }`;
const pret = v => `typeof MAJ !== 'undefined' && MAJ.v === ${v} && !WAIT.on`;

try {
  adb('install', '-r', apk); adb('logcat', '-c');
  // au premier plein écran, Android affiche une bulle d'explication qui prend les touches à la place du jeu
  adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
  // Le téléphone virtuel n'a pas de carte graphique, et la 3D du jeu le fait planter : on la coupe dans sa WebView. Tout le reste tourne normalement.
  adb('shell', `echo '_ --disable-3d-apis --disable-webgl' > /data/local/tmp/webview-command-line`);

  dire('1. la vieille appli se met à jour au lancement');
  lancer();
  await attendre('le jeu tourne avec la version ' + N, `typeof MAJ !== 'undefined' && MAJ.v === ${N}`, 180, VU); photo('1-nouvelle');
  await attendre('le rideau est levé', pret(N), 120, VU); photo('2-accueil');
  for (const f of [...VIEUX, 'index.html', 'assets/attente/moonwalk.webp']) {
    const lu = await page(`fetch('${f}').then(r => r.arrayBuffer()).then(b => crypto.subtle.digest('SHA-256', b)).then(h => [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''))`);
    verifier(`${f} est celui de GitHub`, lu === createHash('sha256').update(readFileSync(join(www, f))).digest('hex'));
  }
  await pause(4000); let e = etat(); dire(JSON.stringify(e)); verifier('le jeu a confirmé son démarrage', e.version === N && e.lancements === 0);
  await page(`localStorage.setItem('essai', 'gardé')`); await pause(1500);

  dire('1 bis. les boutons du téléphone arrivent au jeu quand le joueur les a choisis');
  dire('  ', foyer()); dire('   la page parle à l\'appli :', await page(`TCH.P ? TCH.P.ecouter({ tout: false, codes: [] }).then(() => 'oui', e => 'non, ' + e.message) : 'module absent'`));
  await page(`window.vu = []; TCH.P.addListener('touche', e => vu.push(e.id + (e.bas ? '+' : '-'))); openTouches(0); 1`);
  for (const [action, code] of [['boost', 24], ['item', 137], ['left', 102]]) {
    await page(`document.querySelector('#touches [data-tc="set"][data-v="${action}"]').click(); nativeKeys(); 1`); await pause(400); adb('shell', 'input', 'keyevent', String(code));
    try { await attendre(`le bouton ${code} sert à « ${action} »`, `PSET[0].keys.${action} === 'n:${code}'`, 12, `JSON.stringify([PSET[0].keys, TCH.act, TCH.sent, vu])`); }
    catch (e) { dire('  ', foyer()); console.log(adb('logcat', '-d', '-t', '300').split('\n').filter(l => /Touches|KeyEvent|minibolides|InputDispatcher/i.test(l)).slice(-25).join('\n')); throw e; }
  }
  await page(`vu.length = 0; nativeKeys(); 1`); await pause(400); for (const code of [24, 25, 137, 102]) adb('shell', 'input', 'keyevent', String(code)); await pause(800);
  const vu = await page(`vu.join(' ')`); dire('  ', vu); verifier('seuls les boutons choisis sont pris, appui et relâchement', vu === 'n:24+ n:24- n:137+ n:137- n:102+ n:102-');
  await page(`closeTouches(); vu.length = 0; nativeKeys(); 1`); await pause(400); adb('shell', 'input', 'keyevent', '24'); await pause(800); verifier('hors course, le volume reste au téléphone', await page(`vu.length`) === 0);
  await page(`for (const a of ACTS) PSET[0].keys[a] = ''; saveSet(0); 1`);

  dire('2. sans réseau, le jeu démarre quand même, à jour');
  fermer(); reseau(false); await pause(2000); lancer(); await attendre('accueil sans réseau', pret(N), 120, VU);
  verifier('les données du joueur sont gardées', await page(`localStorage.getItem('essai')`) === 'gardé');

  dire('3. une version qui ne démarre pas est abandonnée toute seule');
  fermer(); chez(`echo "const x = ;" > no_backup/jeu/v${N}/js/ui.js`); lancer(); await attendre('retour à la version de l\'APK', pret(1), 240, VU);
  e = etat(); dire(JSON.stringify(e)); verifier('la mauvaise version est notée', e.mauvaise === N && e.version === 0);

  dire('4. elle peut être redemandée depuis les réglages');
  reseau(true); fermer(); await pause(8000); lancer(); await attendre('accueil, sans mise à jour imposée', pret(1), 120, VU);
  await page(`document.getElementById('maj-chk').click()`); await attendre('téléchargée', `MAJ.state === 'prete' && !document.getElementById('maj-go').hidden`, 120, VU); photo('3-plaque');
  await page(`document.getElementById('maj-go').click()`); await attendre('relancée avec la version ' + N, pret(N), 120, VU);

  dire('5. une page illisible : retour en arrière au bout de trois lancements');
  fermer(); chez(`echo rien > no_backup/jeu/v${N}/index.html`);
  for (let i = 0; i < 3; i++) { lancer(); await pause(6000); dire('  ', JSON.stringify(etat())); fermer(); await pause(1000); }
  lancer(); await attendre('retour à la version de l\'APK', pret(1), 120, VU);
  verifier('les fichiers de la mauvaise version sont effacés', !chez('ls no_backup/jeu').includes('v' + N));
  dire('TOUT EST BON');
} catch (e) {
  dire('ÉCHEC —', e.message); try { dire(JSON.stringify(etat()), chez('ls -la no_backup/jeu 2>&1 || true')); console.log(adb('logcat', '-d', '-t', '400').split('\n').filter(l => /Capacitor|Maj|chromium|AndroidRuntime/.test(l)).slice(-120).join('\n')); } catch (q) {}
  process.exit(1);
}
