# Origine des photos et objets numérisés

Photos, relevés de surfaces et objets 3D de la bibliothèque Poly Haven (polyhaven.com), placés sous licence CC0 (libres de droits), recadrés, recolorés et allégés pour le jeu.

- Panoramas (`t0`…`t6` : `sky.jpg`, `env.jpg`, lumière de `js/lieux.js`) : spiaggia_di_mondello, suburban_garden, goegap, driving_school, green_point_park, kloofendal_48d_partly_cloudy_puresky, freight_station
- Sols (`ground`, `road`, `sand`, `wood`, `run/`) : playground_sand, aerial_sand, gravel_floor, wood_chips, dirt, dirt_floor, coast_sand_01, red_laterite_soil_stones, asphalt_02, asphalt_04, dense_sand, sandstone_blocks_08, brown_planks_03 ; pelouses `t1` et `t4` calculées à partir des plantes numérisées grass_medium_01, grass_medium_02, dandelion_01, weed_plant_02
- Matières (`mat/`) : brown_planks_03, weathered_planks, park_sand, concrete_floor_worn_001, metal_plate, plywood, rock_boulder_dry, concrete_pavement, hessian_380, sandstone_blocks_05 (gradins des arènes), rusty_corrugated_iron, rust_coarse_01, rusty_metal_04, metal_grate_rusty, corrugated_iron_02 (casse automobile : `tole`, `rouille`, `ferraille`, `platelage`, `bac`)
- Objets (`js/scans.js`) : cardboard_box_01, old_tyre, Barrel_01, namaqualand_boulder_02, namaqualand_boulder_05, fishermans_hat

# Arènes

Le décor de `js/arenes.js` est inspiré des arènes de Nîmes, sans en être la copie exacte. Images générées par IA pour ce jeu (Higgsfield) : spectateurs (`t5/props.webp` : 24 personnages fictifs, filmés dans des vidéos générées par IA, puis détourés et découpés image par image), porte (`mat/porte.jpg`) et bannière au crocodile et au palmier (`mat/banniere.jpg`). La statue (`js/gens/croco.js`) est un modèle 3D généré de la même façon, puis allégé.

# Casse automobile

- Sols (`t6/ground`, `t6/road`) : gravel_ground_01 et brown_mud_dry, bibliothèque Poly Haven (polyhaven.com), licence CC0.
- `js/gens/casse.js` : doberman, épaves, pelle à aimant et cube de ferraille, objets imaginaires. Images puis modèles 3D générés par IA pour ce jeu (Higgsfield), allégés et repeints par `scripts/casse/`. Aucune marque ni modèle réel. Le squelette, les poses et le comportement du chien sont calculés par `js/casse.js`.
- `js/gens/chien.js` : aboiements, grognement, morsure et chaîne générés par IA pour ce jeu (Higgsfield), puis coupés et compressés.

# Main géante
`js/gens/main.js` : main fictive. Image de départ puis modèle 3D générés par IA pour ce jeu (Higgsfield, Meshy), ensuite allégé, muni d'os, posé sur la voiture et prolongé par sa manche avec `scripts/park/main.mjs`. Aucune personne réelle n'a servi de modèle.

# Têtes en 3D

Repérage du visage, relief et découpage de la silhouette : modèles MediaPipe (licence Apache 2.0, texte dans `vendor/mediapipe.LICENSE`), convertis pour tourner directement dans le jeu. La photo du joueur n'est envoyée à aucun service.

# Sons

- `js/sons.js` : chocs, roulement, moteur, atterrissage et souffle du boost générés par IA pour ce jeu, puis découpés et raccordés.
- `js/gens/public.js` : voix du public, explosion, souffle et voix du « POWWW » générés par IA pour ce jeu (Higgsfield), puis coupés, mixés et compressés. Aucune voix réelle n'a été imitée.
- `js/gens/meteo.js` : pluie légère, pluie battante, tonnerre et gerbe d'eau générés par IA pour ce jeu (Higgsfield), puis coupés, mis en boucle et compressés.
- Tout le reste (moteurs, signaux, effets) est calculé par `js/audio.js`.

# Garage, accueil et police

- Coques des voitures (`js/gens/coque_*.js`) : modèles 3D imaginaires générés par IA pour ce jeu (Higgsfield), puis allégés et repeints par `scripts/buggy/`. Aucune marque ni modèle réel.
- Logo (`logo.webp`) : généré par IA pour ce jeu (Higgsfield), puis nettoyé et recadré.
- Atelier (`garage/atelier.jpg`) : image générée par IA pour ce jeu (Higgsfield), étiquettes effacées.
- Cartes des circuits (`pistes/*.jpg`) : photos prises dans le jeu.
- Pneus, jantes, ailerons, moteurs, batteries, amortisseurs, protections, peintures et décos : dessinés par `js/pieces.js`, `js/formes.js` et `js/world.js`.
- Écran d'attente (`attente/moonwalk.webp`, `attente/moonwalk-haut.webp`) : ombre d'un danseur fictif. Modèle 3D généré par IA pour ce jeu (Higgsfield), chapeau, pas de danse et trait de crayon calculés par `scripts/moonwalk`.
- Ciel couvert (`meteo/ciel.webp`) : moitié haute du ciel « overcast_soil_puresky » de Poly Haven (polyhaven.com), licence CC0, réduite et compressée.
- Police Kanit (`fonts/`, et les quatre lettres en relief de `js/ko.js`) : licence SIL Open Font License 1.1, texte dans `fonts/OFL.txt`.

# Bords de piste et passages en forêt

- Arbres, plantes et objets au bord des circuits (`t*/props.webp`), arbres et sous-bois des passages en forêt (`mat/foret.webp`), plafond de feuilles (`mat/feuilles.webp`) : images générées par IA pour ce jeu (Higgsfield), puis détourées et assemblées en planches. Aucune marque ni lieu réel.
- Tapis de feuilles mortes (`mat/sousbois.jpg`) : forest_leaves_03, bibliothèque Poly Haven (polyhaven.com), licence CC0.

# Patinoire et autotamponneuses

- Glace, gradins du haut et leurs reflets (`t7/`), fête foraine de nuit, plancher d'acier, auvent rayé et leurs reflets (`t8/`) : images générées par IA pour ce jeu (Higgsfield), puis redressées, raccordées et réduites.
- `js/gens/tampon.js` : autotamponneuse imaginaire, image puis modèle 3D générés par IA pour ce jeu (Higgsfield), allégé et repeint avec `scripts/casse/casse.mjs`. Aucune marque ni modèle réel.
- Balustrades, vitres, sièges, charpentes, écran géant, piliers et enseignes : dessinés par `js/salles.js`.

# Nouveaux tracés : rues, falaises, haies et conteneurs

- Façades de brique, de crépi et de verre, vitrines, étages, haie taillée et conteneurs (`mat/facade-*`, `mat/vitrines.jpg`, `mat/etage*`, `mat/haie*`, `mat/conteneur*`) : images générées par IA pour ce jeu (Higgsfield), puis redressées, raccordées et réduites ; les reliefs (`_n.jpg`) en sont calculés. Aucune marque, aucune enseigne ni lieu réel.
