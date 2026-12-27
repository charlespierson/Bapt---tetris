// Prépare les voitures garées : moins de triangles, logos effacés, textures réduites avec un masque de peinture, puis js/carmodels.js.
// Usage : node voitures.mjs dossier_glb sortie.js
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dedup, prune, weld, simplify, quantize } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [dir, out] = process.argv.slice(2), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voit')); await MeshoptDecoder.ready; await MeshoptSimplifier.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const PY = `import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
b, mr, nor, out, name = sys.argv[1:6]
B = Image.open(b).convert('RGB')
if name == 'hatch':
    d = ImageDraw.Draw(B); d.rectangle((1812, 506, 1874, 545), fill=(240, 241, 242))     # l'écusson du hayon
M = Image.open(mr).convert('RGB')
a = np.asarray(B).astype(float); m = np.asarray(M).astype(float)
lum = a.mean(2); sat = a.max(2) - a.min(2)
p = np.clip((lum - 95) / 60, 0, 1) * np.clip((40 - sat) / 15, 0, 1) * np.clip((150 - m[..., 1]) / 40, 0, 1) * np.clip((110 - m[..., 2]) / 40, 0, 1)     # clair, gris, lisse, non métallique : c'est de la peinture
P = Image.fromarray((p * 255).astype('uint8')).filter(ImageFilter.MedianFilter(5))
if name == 'hatch':
    d = ImageDraw.Draw(P); d.rectangle((1812, 506, 1874, 545), fill=255); ImageDraw.Draw(M).rectangle((1812, 506, 1874, 545), fill=M.getpixel((1770, 525)))
g = np.asarray(M).copy(); g[..., 0] = np.asarray(P)
B.resize((1024, 1024), Image.LANCZOS).save(out + '_b.jpg', quality=84, optimize=True, subsampling=0)
Image.fromarray(g).resize((1024, 1024), Image.LANCZOS).save(out + '_m.jpg', quality=80, optimize=True, subsampling=0)
N = Image.open(nor).convert('RGB')
if name == 'hatch': ImageDraw.Draw(N).rectangle((1812, 506, 1874, 545), fill=(128, 128, 255))
N.resize((1024, 1024), Image.LANCZOS).save(out + '_n.jpg', quality=76, optimize=True)
`;
const res = {}; for (const [name, ratio] of [['hatch', .66], ['van', .74]]) {
  const doc = await io.read(path.join(dir, name + '.glb')), root = doc.getRoot(), m = root.listMaterials()[0], T = { b: m.getBaseColorTexture(), m: m.getMetallicRoughnessTexture(), n: m.getNormalTexture() }, f = {};
  for (const k in T) { f[k] = path.join(tmp, name + k); fs.writeFileSync(f[k], T[k].getImage()); } execFileSync('python3', ['-I', '-c', PY, f.b, f.m, f.n, path.join(tmp, name), name], { stdio: 'inherit' });
  for (const k in T) T[k].setImage(new Uint8Array(fs.readFileSync(path.join(tmp, `${name}_${k}.jpg`)))).setMimeType('image/jpeg'); m.setOcclusionTexture(null).setEmissiveTexture(null);
  for (const q of root.listMeshes()) for (const p of q.listPrimitives()) p.setAttribute('TANGENT', null);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: .004 }), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  const glb = await io.writeBinary(doc); let tri = 0; for (const q of root.listMeshes()) for (const p of q.listPrimitives()) tri += p.getIndices().getCount() / 3; fs.writeFileSync(path.join(dir, name + '_petit.glb'), glb); res[name] = Buffer.from(glb).toString('base64'); console.log(name, tri, 'triangles', Math.round(glb.length / 1024), 'Ko');
}
fs.writeFileSync(out, "'use strict';\n/* Voitures garées (fichiers GLB encodés en base64 ; canal rouge de la carte de matière = zones de peinture). Fichier généré par scripts/park/voitures.mjs. */\nconst CAR_GLB = " + JSON.stringify(res) + ";\nif (typeof loadParked === 'function') loadParked();\n"); console.log(out, Math.round(fs.statSync(out).size / 1024), 'Ko');
