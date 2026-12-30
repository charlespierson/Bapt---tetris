// Dessine l'image d'origine de l'icône de « Mon Petit Monde » (resources/monde-icon.png, 1024 × 1024)
// avec les dessins du jeu lui-même (monde/js/art.js) : la cabane en rondins et Noisette l'écureuil, sur fond vert tendre.
// À lancer depuis la racine du dépôt :  node scripts/monde-icon.mjs   (nécessite Playwright)
// Puis :  python3 -I scripts/generate-android-icons.py --source resources/monde-icon.png \
//             --res android/app/src/monde/res --shift-down 0
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// « require » plutôt qu'« import » : Playwright est alors trouvé aussi quand il est installé hors du dépôt.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id="c" width="1024" height="1024" style="display:block"></canvas><style>body{margin:0}</style>');
await page.addScriptTag({ path: join(root, 'monde', 'js', 'art.js') });
await page.evaluate(() => {
  const c = document.getElementById('c').getContext('2d'), S = 1024;
  // vert uni sur les bords (ils sont prolongés autour de l'icône), halo crème au centre
  c.fillStyle = '#9fe3c4'; c.fillRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 80, S / 2, S / 2, 500); g.addColorStop(0, '#fff6ea'); g.addColorStop(1, 'rgba(159,227,196,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // quelques étincelles autour
  [[170, 250, 34], [860, 230, 40], [880, 640, 26], [150, 700, 36]].forEach(p => { c.save(); c.translate(p[0], p[1]); sparklePath(c, p[2]); c.fillStyle = '#fff'; c.fill(); c.restore(); });
  // la cabane, et Noisette devant
  c.save(); c.translate(S / 2 - 40, S / 2 + 330); c.scale(3.3, 3.3); drawCabin(c, 0, 6, false); c.restore();
  c.save(); c.translate(S / 2 + 290, S / 2 + 372); c.scale(3.1, 3.1); drawAnimal(c, 'ecureuil', .35, { mood: 'happy' }); c.restore();
});
await page.locator('#c').screenshot({ path: join(root, 'resources', 'monde-icon.png') });
await browser.close();
console.log('resources/monde-icon.png écrit');
