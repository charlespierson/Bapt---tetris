// Prépare les modèles de l'aire de jeux : moins de triangles, textures réduites, une seule foulée d'animation, puis tout dans js/parkmodels.js.
// Usage : node models.mjs dossier_glb sortie.js   (dépendances : @gltf-transform/core, extensions, functions, meshoptimizer ; python3 + Pillow pour les textures)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, quantize } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [dir, out] = process.argv.slice(2), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'park')); await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const PY = 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert("RGB").resize((int(sys.argv[3]),) * 2, Image.LANCZOS)\nim.save(sys.argv[2], quality=int(sys.argv[4]), optimize=True)\n';
const CYCLE = 42 / 30;                            // durée d'une foulée complète (deux pas) dans l'animation d'origine
const LIST = { boy: [.62, 1024, 80], dad: [.62, 1024, 80], pigeon: [.75, 512, 80], pigfly: [.85, 512, 80], bucket: [.6, 512, 82], hand: [.62, 512, 82], castle: [.6, 1024, 78] };   // part de triangles gardée, taille et qualité de la texture
const res = {}; let tot = 0;
for (const [name, [ratio, size, q]] of Object.entries(LIST)) {
  const doc = await io.read(path.join(dir, name + '.glb')), root = doc.getRoot();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TANGENT', null);
  for (const an of root.listAnimations()) for (const ch of an.listChannels()) {
    const s = ch.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), w = s.getOutput().getElementSize(), kind = ch.getTargetPath(), hips = ch.getTargetNode().getName() === 'Hips';
    if (kind === 'scale' || (kind === 'translation' && !hips)) { ch.dispose(); s.dispose(); continue; }
    // une foulée, une clé sur deux ; les dernières clés rejoignent en douceur la première, pour boucler sans à-coup
    const T = [], V = []; const at = i => Array.from(v.slice(i * w, i * w + w)), first = at(0), end = at(42);
    for (let k = 0; k <= 42; k += 2) { const a = at(k), f = Math.max(0, (k - 30) / 12); let sg = 1; if (w === 4) { let d = 0; for (let c = 0; c < 4; c++) d += end[c] * first[c]; sg = d < 0 ? -1 : 1; } T.push(k / 30); const r = a.map((x, c) => x + (first[c] * sg - end[c]) * f); if (w === 4) { const l = Math.hypot(...r); r.forEach((x, c) => r[c] = x / l); } V.push(...r); }
    s.setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(T)).setBuffer(root.listBuffers()[0])); s.setOutput(doc.createAccessor().setType(w === 4 ? 'VEC4' : 'VEC3').setArray(new Float32Array(V)).setBuffer(root.listBuffers()[0]));
  }
  for (const m of root.listMaterials()) { m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null); }
  for (const t of root.listTextures()) { const a = path.join(tmp, name + '.in'), b = path.join(tmp, name + '.jpg'); fs.writeFileSync(a, t.getImage()); execFileSync('python3', ['-I', '-c', PY, a, b, String(size), String(q)]); t.setImage(new Uint8Array(fs.readFileSync(b))).setMimeType('image/jpeg'); }
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: .02 }), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
  const glb = await io.writeBinary(doc); let tri = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tri += p.getIndices().getCount() / 3;
  fs.writeFileSync(path.join(tmp, name + '.glb'), glb); res[name] = Buffer.from(glb).toString('base64'); tot += glb.length; console.log(name, tri, 'triangles', Math.round(glb.length / 1024), 'Ko');
}
fs.writeFileSync(out, "'use strict';\n/* Modèles 3D de l'aire de jeux (fichiers GLB encodés en base64). Fichier généré par scripts/park/models.mjs. */\nconst PARK_GLB = " + JSON.stringify(res) + ";\nif (typeof loadParkModels === 'function') loadParkModels();\n");
console.log('total', Math.round(tot / 1024), 'Ko →', out, Math.round(fs.statSync(out).size / 1024), 'Ko ; copies dans', tmp);
