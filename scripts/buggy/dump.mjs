// Décrit un fichier GLB et en extrait la géométrie fusionnée (repère monde) et les textures. Usage : node dump.mjs modele.glb dossier_sortie
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs'; import path from 'node:path';
const [src, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src), root = doc.getRoot();
console.log('extensions :', root.listExtensionsUsed().map(e => e.extensionName).join(', ') || 'aucune');
for (const m of root.listMaterials()) console.log('matériau', JSON.stringify(m.getName()), 'couleur', m.getBaseColorFactor().map(v => +v.toFixed(2)), 'rugosité', m.getRoughnessFactor(), 'métal', m.getMetallicFactor(),
  '| base', !!m.getBaseColorTexture(), 'normale', !!m.getNormalTexture(), 'rug/métal', !!m.getMetallicRoughnessTexture(), 'occlusion', !!m.getOcclusionTexture(), 'émission', !!m.getEmissiveTexture(), '| double face', m.getDoubleSided(), 'alpha', m.getAlphaMode());
root.listTextures().forEach((t, i) => { const img = t.getImage(), ext = t.getMimeType().split('/')[1].replace('jpeg', 'jpg'), f = path.join(out, `tex${i}.${ext}`); fs.writeFileSync(f, img); console.log('texture', i, JSON.stringify(t.getName()), t.getMimeType(), t.getSize(), img.length, 'octets →', f); });
const P = [], N = [], U = [], I = []; let base = 0, k = 0;
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices(), n = pos.getCount();
    console.log('pièce', k++, JSON.stringify(node.getName()), '/', JSON.stringify(mesh.getName()), 'sommets', n, 'triangles', (idx ? idx.getCount() : n) / 3, 'attributs', prim.listSemantics().join(','), 'matériau', JSON.stringify(prim.getMaterial() && prim.getMaterial().getName()), 'mode', prim.getMode());
    const p = [0, 0, 0], q = [0, 0, 0], t = [0, 0];
    for (let i = 0; i < n; i++) {
      pos.getElement(i, p); P.push(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]);
      if (nor) { nor.getElement(i, q); const x = M[0] * q[0] + M[4] * q[1] + M[8] * q[2], y = M[1] * q[0] + M[5] * q[1] + M[9] * q[2], z = M[2] * q[0] + M[6] * q[1] + M[10] * q[2], l = Math.hypot(x, y, z) || 1; N.push(x / l, y / l, z / l); } else N.push(0, 1, 0);
      if (uv) { uv.getElement(i, t); U.push(t[0], t[1]); } else U.push(0, 0);
    }
    if (idx) for (let i = 0; i < idx.getCount(); i++) I.push(base + idx.getScalar(i)); else for (let i = 0; i < n; i++) I.push(base + i);
    base += n;
  }
}
fs.writeFileSync(path.join(out, 'pos.f32'), Buffer.from(new Float32Array(P).buffer)); fs.writeFileSync(path.join(out, 'nor.f32'), Buffer.from(new Float32Array(N).buffer));
fs.writeFileSync(path.join(out, 'uv.f32'), Buffer.from(new Float32Array(U).buffer)); fs.writeFileSync(path.join(out, 'idx.u32'), Buffer.from(new Uint32Array(I).buffer));
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); }
console.log('total : sommets', P.length / 3, 'triangles', I.length / 3, '| boîte', mn.map(v => +v.toFixed(3)), mx.map(v => +v.toFixed(3)));
