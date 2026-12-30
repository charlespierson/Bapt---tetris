// Fabrique l'annonce de mise à jour (maj.txt) : la liste des fichiers du jeu avec leur empreinte.
// L'application Android la lit au lancement et ne télécharge que ce qui a changé (voir MiseAJour.java).
// Usage : node scripts/maj.mjs <dossier www> <version> <adresse de base> <fichier de sortie>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Version minimale de la coquille Android. À augmenter ici et dans MajPlugin.java (NATIF) quand les fichiers
// du jeu ont besoin de quelque chose de nouveau dans l'APK : les anciennes applications proposeront alors
// d'installer la nouvelle au lieu de se mettre à jour toutes seules.
const NATIF = 1;

const [www, version, base, sortie] = process.argv.slice(2);
if (!www || !/^[1-9]\d*$/.test(version || '') || !/^https?:\/\/.*\/$/.test(base || '') || !sortie) {
  console.error('Usage : node scripts/maj.mjs <www> <version> <adresse de base/> <sortie>');
  process.exit(1);
}

const lignes = [];
let total = 0;
(function lister(dossier) {
  for (const e of readdirSync(join(www, dossier), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const chemin = dossier ? `${dossier}/${e.name}` : e.name;
    if (e.isDirectory()) {
      lister(chemin);
      continue;
    }
    // mêmes caractères que ceux acceptés par l'application
    if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/.test(chemin)) {
      console.error(`maj — nom de fichier refusé par l'application : ${chemin}`);
      process.exit(1);
    }
    const octets = readFileSync(join(www, chemin));
    total += octets.length;
    lignes.push(`f ${createHash('sha256').update(octets).digest('hex')} ${octets.length} ${chemin}`);
  }
})('');

const texte = ['mini-bolides-maj 1', `version ${version}`, `natif ${NATIF}`, `base ${base}`, ...lignes, `fin ${lignes.length}`, ''].join('\n');
writeFileSync(sortie, texte);
console.log(`maj — version ${version} : ${lignes.length} fichiers, ${(total / 1048576).toFixed(1)} Mo, annonce de ${(texte.length / 1024).toFixed(0)} Ko`);
