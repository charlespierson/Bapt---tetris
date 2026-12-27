// Dessine l'image d'origine de l'icône de Tissou (resources/tissou-icon.png, 1024 × 1024)
// avec les dessins du jeu lui-même (tissou/js/art.js) : Tissou devant un soleil, sur fond de ciel.
// À lancer depuis la racine du dépôt :  node scripts/tissou-icon.mjs   (nécessite Playwright)
// Puis :  python3 -I scripts/generate-android-icons.py --source resources/tissou-icon.png \
//             --res android/app/src/tissou/res --shift-down 0
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// « require » plutôt qu'« import » : Playwright est alors trouvé aussi quand il est installé hors du dépôt.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id="c" width="1024" height="1024" style="display:block"></canvas><style>body{margin:0}</style>');
await page.addScriptTag({ path: join(root, 'tissou', 'js', 'art.js') });
await page.evaluate(() => {
  const c = document.getElementById('c').getContext('2d'), S = 1024;
  // ciel uni sur les bords (ils sont prolongés autour de l'icône), plus clair au centre
  c.fillStyle = '#63c5ff'; c.fillRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, 500); g.addColorStop(0, '#d6f3ff'); g.addColorStop(1, 'rgba(99,197,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // le soleil et ses rayons, derrière Tissou
  c.save(); c.translate(S / 2, S / 2 + 10); c.fillStyle = '#ffe680';
  for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.beginPath(); c.moveTo(-34, -306); c.lineTo(0, -404); c.lineTo(34, -306); c.closePath(); c.fill(); }
  c.restore();
  disc(c, S / 2, S / 2 + 10, 286, '#ffd23f', 0);
  disc(c, S / 2 - 90, S / 2 - 90, 70, 'rgba(255,255,255,.3)', 0);
  // Tissou, pattes écartées comme quand il saute
  c.save(); c.translate(S / 2 + 10, S / 2 + 268); c.scale(7.6, 7.6);
  drawHero(c, { x: 0, y: 0, face: 1, ground: false, vy: -1, vx: 0, sx: 1, sy: 1, mood: '' }, .35);
  c.restore();
});
await page.locator('#c').screenshot({ path: join(root, 'resources', 'tissou-icon.png') });
await browser.close();
console.log('resources/tissou-icon.png écrit');
