// Essai grandeur nature de la mise à jour automatique, sur un téléphone Android virtuel (voir android.yml).
// Une « vieille » application (version 1, avec quelques fichiers différents) est installée ; elle doit trouver la dernière
// version sur GitHub, la télécharger, repartir avec, et savoir revenir en arrière si une version ne démarre pas.
// Usage : node scripts/essai-maj.mjs vieillir <www>   |   node scripts/essai-maj.mjs <www du dépôt> <vieil apk> <version attendue> <dossier des images>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VIEUX = ['js/ui.js', 'js/game.js', 'js/world.js', 'js/accueil.js'];
if (process.argv[2] === 'vieillir') {
  const www = process.argv[3];
  for (const f of VIEUX) appendFileSync(join(www, f), '\n// vieille version\n');
  unlinkSync(join(www, 'assets/attente/roue.webp')); // une image que la vieille version n'a pas
  process.exit(0);
}

const [www, apk, version, images] = process.argv.slice(2), N = Number(version), APPLI = 'com.minibolides.app';
mkdirSync(images, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now();
const dire = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 120000 });
const chez = cmd => adb('shell', `run-as ${APPLI} sh -c '${cmd}'`);
const photo = nom => { try { writeFileSync(join(images, nom + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26, timeout: 60000 })); } catch (e) { dire('photo manquée', nom); } };
const etat = () => { const x = chez('cat shared_prefs/maj.xml 2>/dev/null || true'), n = k => Number((x.match(new RegExp(`name="${k}" value="(\\d+)"`)) || [])[1] || 0); return { version: n('version'), lancements: n('lancements'), mauvaise: n('mauvaise') }; };
const lancer = () => adb('shell', 'am', 'start', '-n', `${APPLI}/.MainActivity`);
const fermer = () => adb('shell', 'am', 'force-stop', APPLI);
const reseau = on => { for (const q of ['wifi', 'data']) adb('shell', 'svc', q, on ? 'enable' : 'disable'); };

/* Exécute du code dans la page du jeu, par les outils de développement de la WebView. */
async function page(code) {
  const pid = adb('shell', `pidof ${APPLI} || true`).trim();
  if (!pid) throw new Error('appli fermée');
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const cible = (await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(8000) })).json()).find(q => q.type === 'page');
  if (!cible) throw new Error('pas de page');
  return new Promise((ok, non) => {
    const s = new WebSocket(cible.webSocketDebuggerUrl), fin = setTimeout(() => { s.close(); non(new Error('page muette')); }, 100000);
    s.onopen = () => s.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } }));
    s.onerror = () => { clearTimeout(fin); non(new Error('page injoignable')); };
    s.onmessage = m => { const r = JSON.parse(m.data); if (r.id !== 1) return; clearTimeout(fin); s.close(); if (r.result?.exceptionDetails) non(new Error(r.result.exceptionDetails.exception?.description || 'erreur')); else ok(r.result?.result?.value); };
  });
}
/* Attend que code rende vrai ; au bout de s secondes, l'essai a échoué. */
async function attendre(quoi, code, s, suivi) {
  const fin = Date.now() + s * 1000; let dernier = '';
  while (Date.now() < fin) {
    try { const v = await page(code); if (v) { dire('✓', quoi); return v; } if (suivi) { const t = JSON.stringify(await page(suivi)); if (t !== dernier) dire('  ', dernier = t); } } catch (e) { if (e.message !== dernier) dire('  ', dernier = e.message); }
    await pause(700);
  }
  photo('echec'); throw new Error(`${quoi} : rien après ${s} s`);
}
const verifier = (quoi, vrai) => { if (!vrai) { photo('echec'); throw new Error('échec : ' + quoi); } dire('✓', quoi); };
// Le téléphone virtuel n'a pas de carte graphique : la 3D l'étoufferait. On la coupe, le reste du jeu tourne normalement.
const VU = `typeof renderer !== 'undefined' && renderer && (renderer.render = () => {}), typeof MAJ === 'undefined' ? 'page en route' : { v: MAJ.v, etat: MAJ.state, k: Math.round(MAJ.k * 100), rideau: WAIT.on, maj: WAIT.maj, texte: document.getElementById('w-maj').textContent, n: WAIT.n }`;
const pret = v => `typeof MAJ !== 'undefined' && MAJ.v === ${v} && !WAIT.on`;

try {
  adb('install', '-r', apk); adb('logcat', '-c');
  dire('0. premier lancement sans réseau, pour choisir l\'image « Rapide »');
  reseau(false); lancer(); await attendre('réglage choisi', `typeof MAJ !== 'undefined' && MAJ.v === 1 && (localStorage.setItem('mb-gfx', '"fast"'), true)`, 300); await pause(6000); fermer(); reseau(true); await pause(8000);

  dire('1. la vieille appli se met à jour au lancement');
  lancer();
  // sur un appareil lent, l'accueil peut s'afficher avant la réponse de GitHub : une plaque propose alors de relancer
  const comment = await attendre('mise à jour téléchargée', `typeof MAJ !== 'undefined' && (MAJ.v === ${N} ? 'toute seule' : MAJ.state === 'prete' && !WAIT.on && !document.getElementById('maj-go').hidden && 'plaque')`, 600, VU); dire('  ', comment); photo('1-nouvelle');
  if (comment === 'plaque') await page(`document.getElementById('maj-go').click()`);
  await attendre('le jeu tourne avec la version ' + N, `typeof MAJ !== 'undefined' && MAJ.v === ${N}`, 300, VU);
  await attendre('le rideau est levé', pret(N), 600, VU); photo('2-accueil');
  for (const f of [...VIEUX, 'index.html', 'assets/attente/roue.webp']) {
    const lu = await page(`fetch('${f}').then(r => r.arrayBuffer()).then(b => crypto.subtle.digest('SHA-256', b)).then(h => [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''))`);
    verifier(`${f} est celui de GitHub`, lu === createHash('sha256').update(readFileSync(join(www, f))).digest('hex'));
  }
  await pause(4000); let e = etat(); dire(JSON.stringify(e)); verifier('le jeu a confirmé son démarrage', e.version === N && e.lancements === 0);
  await page(`localStorage.setItem('essai', 'gardé')`); await pause(1500);

  dire('2. sans réseau, le jeu démarre quand même, à jour');
  fermer(); reseau(false); await pause(2000); lancer(); await attendre('accueil sans réseau', pret(N), 600, VU);
  verifier('les données du joueur sont gardées', await page(`localStorage.getItem('essai')`) === 'gardé');

  dire('3. une version qui ne démarre pas est abandonnée toute seule');
  fermer(); chez(`echo "const x = ;" > no_backup/jeu/v${N}/js/ui.js`); lancer(); await attendre('retour à la version de l\'APK', pret(1), 900, VU);
  e = etat(); dire(JSON.stringify(e)); verifier('la mauvaise version est notée', e.mauvaise === N && e.version === 0);

  dire('4. elle peut être redemandée depuis les réglages');
  reseau(true); fermer(); await pause(8000); lancer(); await attendre('accueil, sans mise à jour imposée', pret(1), 600, VU);
  await page(`document.getElementById('maj-chk').click()`); await attendre('téléchargée', `MAJ.state === 'prete' && !document.getElementById('maj-go').hidden`, 300, VU); photo('3-plaque');
  await page(`document.getElementById('maj-go').click()`); await attendre('relancée avec la version ' + N, pret(N), 600, VU);

  dire('5. une page illisible : retour en arrière au bout de trois lancements');
  fermer(); chez(`echo rien > no_backup/jeu/v${N}/index.html`);
  for (let i = 0; i < 3; i++) { lancer(); await pause(6000); dire('  ', JSON.stringify(etat())); fermer(); await pause(1000); }
  lancer(); await attendre('retour à la version de l\'APK', pret(1), 600, VU);
  verifier('les fichiers de la mauvaise version sont effacés', !chez('ls no_backup/jeu').includes('v' + N));
  dire('TOUT EST BON');
} catch (e) {
  dire('ÉCHEC —', e.message); try { dire(JSON.stringify(etat()), chez('ls -la no_backup/jeu 2>&1 || true')); console.log(adb('logcat', '-d', '-t', '400').split('\n').filter(l => /Capacitor|Maj|chromium|AndroidRuntime/.test(l)).slice(-120).join('\n')); } catch (q) {}
  process.exit(1);
}
