"""Range un fichier GLB dans js/buggy.js (texte base64), pour qu'il se charge comme un simple script. Usage : python3 -I embed.py modele.glb js/buggy.js"""
import sys, base64
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
open(dst, 'w', encoding='utf-8').write("'use strict';\n/* Modèle 3D du buggy (fichier GLB encodé en base64), généré avec Higgsfield : une carrosserie et quatre roues séparées, aux mesures du jeu. */\nconst BUGGY_GLB = '" + base64.b64encode(b).decode() + "';\n")
print(len(b), 'octets →', dst)
