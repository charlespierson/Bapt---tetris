# Origine des photos et objets numérisés

Photos, relevés de surfaces et objets 3D de la bibliothèque Poly Haven (polyhaven.com), placés sous licence CC0 (libres de droits), recadrés, recolorés et allégés pour le jeu.

- Panoramas (`t0`…`t5` : `sky.jpg`, `env.jpg`, lumière de `js/lieux.js`) : spiaggia_di_mondello, suburban_garden, goegap, driving_school, green_point_park, kloofendal_48d_partly_cloudy_puresky
- Sols (`ground`, `road`, `sand`, `wood`, `run/`) : playground_sand, aerial_sand, gravel_floor, wood_chips, dirt, dirt_floor, coast_sand_01, red_laterite_soil_stones, asphalt_02, asphalt_04, dense_sand, sandstone_blocks_08, brown_planks_03 ; pelouses `t1` et `t4` calculées à partir des plantes numérisées grass_medium_01, grass_medium_02, dandelion_01, weed_plant_02
- Matières (`mat/`) : brown_planks_03, weathered_planks, park_sand, concrete_floor_worn_001, metal_plate, plywood, rock_boulder_dry, concrete_pavement, hessian_380, sandstone_blocks_05 (gradins des arènes)
- Objets (`js/scans.js`) : cardboard_box_01, old_tyre, Barrel_01, namaqualand_boulder_02, namaqualand_boulder_05, fishermans_hat

# Arènes

Le décor de `js/arenes.js` est inspiré des arènes de Nîmes, sans en être la copie exacte. Images générées par IA pour ce jeu (Higgsfield) : spectateurs (`t5/props.webp` : 24 personnages fictifs, filmés dans des vidéos générées par IA, puis détourés et découpés image par image), porte (`mat/porte.jpg`) et bannière au crocodile et au palmier (`mat/banniere.jpg`). La statue (`js/gens/croco.js`) est un modèle 3D généré de la même façon, puis allégé.

# Passants

`js/gens/` et `js/foulees.js` : personnages fictifs. Images de départ puis modèles 3D générés par IA pour ce jeu (Higgsfield, Meshy), ensuite allégés, retouchés et animés par `scripts/park/passants.mjs`. Aucune personne réelle n'a servi de modèle.

# Main géante
`js/gens/main.js` : main fictive. Image de départ puis modèle 3D générés par IA pour ce jeu (Higgsfield, Meshy), ensuite allégé, muni d'os, posé sur la voiture et prolongé par sa manche avec `scripts/park/main.mjs`. Aucune personne réelle n'a servi de modèle.

# Têtes en 3D

Repérage du visage, relief et découpage de la silhouette : modèles MediaPipe (licence Apache 2.0, texte dans `vendor/mediapipe.LICENSE`), convertis pour tourner directement dans le jeu. La photo du joueur n'est envoyée à aucun service.

# Sons

- `js/sons.js` : chocs, roulement, moteur, atterrissage et souffle du boost générés par IA pour ce jeu, puis découpés et raccordés.
- `js/gens/public.js` : voix du public, explosion, souffle et voix du « POWWW » générés par IA pour ce jeu (Higgsfield), puis coupés, mixés et compressés. Aucune voix réelle n'a été imitée.
- Tout le reste (moteurs, signaux, effets) est calculé par `js/audio.js`.

# Garage, accueil et police

- Coques des voitures (`js/gens/coque_*.js`) : modèles 3D imaginaires générés par IA pour ce jeu (Higgsfield), puis allégés et repeints par `scripts/buggy/`. Aucune marque ni modèle réel.
- Atelier (`garage/atelier.jpg`) : image générée par IA pour ce jeu (Higgsfield), étiquettes effacées.
- Cartes des circuits (`pistes/*.jpg`) : photos prises dans le jeu.
- Pneus, jantes, ailerons, moteurs, batteries, amortisseurs, protections, peintures et décos : dessinés par `js/pieces.js`, `js/formes.js` et `js/world.js`.
- Fientes sur l'écran (`mat/crottes.webp`) : image générée par IA pour ce jeu (Higgsfield), puis détourée.
- Écran d'attente (`attente/*.webp`) : voitures, roue et pigeon photographiés dans le jeu ; le fond et le chemin sont tirés des ciels et des sols cités plus haut, la haie est dessinée.
- Police Kanit (`fonts/`, et les quatre lettres en relief de `js/ko.js`) : licence SIL Open Font License 1.1, texte dans `fonts/OFL.txt`.
