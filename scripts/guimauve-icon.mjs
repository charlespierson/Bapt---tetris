// Dessine l'image d'origine de l'icône du Pays de Guimauve (resources/guimauve-icon.png, 1024 × 1024)
// avec les dessins du jeu lui-même (guimauve/js/art.js) : Praline la petite licorne sur fond rose.
// À lancer depuis la racine du dépôt :  node scripts/guimauve-icon.mjs   (nécessite Playwright)
// Puis :  python3 -I scripts/generate-android-icons.py --source resources/guimauve-icon.png \
//             --res android/app/src/guimauve/res --shift-down 0
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// « require » plutôt qu'« import » : Playwright est alors trouvé aussi quand il est installé hors du dépôt.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id="c" width="1024" height="1024" style="display:block"></canvas><style>body{margin:0}</style>');
await page.addScriptTag({ path: join(root, 'guimauve', 'js', 'art.js') });
await page.evaluate(() => {
  const c = document.getElementById('c').getContext('2d'), S = 1024;
  // rose uni sur les bords (ils sont prolongés autour de l'icône), halo crème au centre
  c.fillStyle = '#ffb3cb'; c.fillRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 80, S / 2, S / 2, 500); g.addColorStop(0, '#fff6ea'); g.addColorStop(1, 'rgba(255,179,203,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // quelques étincelles autour d'elle
  [[200, 300, 34], [830, 250, 44], [790, 730, 30], [230, 760, 40], [512, 130, 26]].forEach(p => { c.save(); c.translate(p[0], p[1]); sparklePath(c, p[2]); c.fillStyle = '#fff'; c.fill(); c.restore(); });
  // Praline, toute contente
  c.save(); c.translate(S / 2 - 14, S / 2 + 392); c.scale(6.7, 6.7);
  drawUnicorn(c, .35, { mood: 'happy' });
  c.restore();
});
await page.locator('#c').screenshot({ path: join(root, 'resources', 'guimauve-icon.png') });
await browser.close();
console.log('resources/guimauve-icon.png écrit');
