// Copie les fichiers web du jeu (qui restent à la racine du dépôt) dans www/,
// le dossier que Capacitor embarque dans l'application Android.
// Aucune dépendance : uniquement les modules intégrés de Node.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');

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
