// Copie les fichiers web du jeu (qui restent à la racine du dépôt) dans www/,
// le dossier que Capacitor embarque dans l'application Android.
// Aucune dépendance : uniquement les modules intégrés de Node.
//
// Sans argument : Mini Bolides. Avec le nom d'un des petits jeux (node scripts/build-web.mjs tissou,
// guimauve ou monde) : son dossier tout entier, pour l'application « Tissou la petite araignée »,
// « Le Pays de Guimauve » ou « Mon Petit Monde ».
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');

const game = process.argv[2];
if (game) {
  if (!['tissou', 'guimauve', 'monde'].includes(game)) {
    console.error(`build:web — jeu inconnu : ${game} (attendu : tissou, guimauve ou monde).`);
    process.exit(1);
  }
  const src = join(root, game);
  if (!existsSync(join(src, 'index.html'))) {
    console.error(`build:web — ${game}/index.html introuvable.`);
    process.exit(1);
  }
  rmSync(out, { recursive: true, force: true });
  cpSync(src, out, { recursive: true });
  console.log(`build:web — ${game}/ copié dans www/`);
  process.exit(0);
}

// Fichiers et dossiers à copier ; chacun est ignoré s'il n'existe pas (encore).
const FILES = ['index.html', 'manifest.webmanifest', 'sw.js'];
const DIRS = ['js', 'assets', 'vendor', 'icons'];

// On repart toujours d'un dossier www/ vide.
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const copied = [];
const missing = [];

for (const name of FILES) {
  const src = join(root, name);
  if (existsSync(src)) {
    cpSync(src, join(out, name));
    copied.push(name);
  } else {
    missing.push(name);
  }
}

for (const name of DIRS) {
  const src = join(root, name);
  if (existsSync(src)) {
    cpSync(src, join(out, name), { recursive: true });
    copied.push(`${name}/`);
  } else {
    missing.push(`${name}/`);
  }
}

// Sans index.html, l'application n'aurait rien à afficher : on échoue clairement.
if (!copied.includes('index.html')) {
  console.error('build:web — index.html introuvable à la racine du dépôt.');
  process.exit(1);
}

console.log(`build:web — copié dans www/ : ${copied.join(', ')}`);
if (missing.length > 0) {
  console.log(`build:web — absent, ignoré : ${missing.join(', ')}`);
}
