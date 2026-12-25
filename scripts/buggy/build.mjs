// Prépare le buggy pour le jeu à partir du modèle 3D généré avec Higgsfield (fichier GLB d'une seule pièce, non conservé dans le dépôt).
// Chaîne complète, à lancer hors du jeu (ces outils ne font pas partie de l'application) :
//   1. node dump.mjs modele.glb travail/          → géométrie et textures extraites
//   2. python3 classify.py travail/               → une pièce par triangle : quatre roues, châssis, carrosserie peinte
//   3. node build.mjs travail/ buggy.glb          → mise aux mesures du jeu, allègement, textures réduites, silhouette pour l'ombre
//   4. python3 embed.py buggy.glb ../../js/buggy.js
// Il faut pour cela : npm install @gltf-transform/core @gltf-transform/extensions meshoptimizer, et pip install numpy pillow.
// Les positions des roues (dans classify.py et ci-dessous) ont été mesurées sur ce modèle précis : à refaire pour un autre modèle.
// Usage : node build.mjs dossier_extrait sortie.glb [triangles_châssis] [triangles_par_roue] [taille_texture] [taille_relief] [triangles_carrosserie]
// Le dossier doit contenir part.u8 (une pièce par triangle : roues 0 à 3, châssis 4, carrosserie 5), écrit par classify.py.
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
const [dir, out, bodyT = '17000', wheelT = '2600', texS = '1024', norS = '1024', shellT = '8000'] = process.argv.slice(2);
const f32 = n => new Float32Array(new Uint8Array(fs.readFileSync(path.join(dir, n))).buffer), P0 = f32('pos.f32'), N0 = f32('nor.f32'), U0 = f32('uv.f32'), I0 = new Uint32Array(new Uint8Array(fs.readFileSync(path.join(dir, 'idx.u32'))).buffer);
const nv = P0.length / 3;
// --- repère du jeu : avant vers +x (le modèle regarde vers -x), y vers le haut, roues posées sur y = 0, 96 unités de long
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P0.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P0[i + a]); mx[a] = Math.max(mx[a], P0[i + a]); }
const K = 96 / (mx[0] - mn[0]);
// roues mesurées sur le modèle d'origine : centre (x, y), rayon, face intérieure et extérieure en |z|
const WH = { front: { x: -0.6235, y: -0.3105 }, rear: { x: 0.58, y: -0.309 }, r: 0.2575, zin: 0.452, zout: 0.689 };
const midX = -(WH.front.x + WH.rear.x) / 2;                       // milieu de l'empattement, après retournement
const P = new Float32Array(P0.length), N = new Float32Array(N0.length);
for (let i = 0; i < nv; i++) { P[3 * i] = (-P0[3 * i] - midX) * K; P[3 * i + 1] = (P0[3 * i + 1] - mn[1]) * K; P[3 * i + 2] = -P0[3 * i + 2] * K; N[3 * i] = -N0[3 * i]; N[3 * i + 1] = N0[3 * i + 1]; N[3 * i + 2] = -N0[3 * i + 2]; }
const wheels = [];                                                // 0 : avant, z < 0 · 1 : avant, z > 0 · 2 : arrière, z < 0 · 3 : arrière, z > 0
for (const [w, sx] of [[WH.front, 1], [WH.rear, -1]]) for (const sz of [-1, 1]) wheels.push({ x: (-w.x - midX) * K, y: (w.y - mn[1]) * K, z: sz * (WH.zin + WH.zout) / 2 * K, sz, r: WH.r * K, zin: WH.zin * K });
// --- pièce de chaque triangle
const PART = new Uint8Array(fs.readFileSync(path.join(dir, 'part.u8'))), parts = [[], [], [], [], [], []];
for (let t = 0; t < I0.length; t += 3) parts[PART[t / 3]].push(I0[t], I0[t + 1], I0[t + 2]);
await MeshoptSimplifier.ready;
function makePart(idx, target, center, lock) {
  // sous-maillage compact
  const map = new Map(), pos = [], att = [], ind = new Uint32Array(idx.length);
  idx.forEach((v, i) => { let j = map.get(v); if (j === undefined) { j = map.size; map.set(v, j); pos.push(P[3 * v] - center[0], P[3 * v + 1] - center[1], P[3 * v + 2] - center[2]); att.push(N[3 * v], N[3 * v + 1], N[3 * v + 2], U0[2 * v], U0[2 * v + 1]); } ind[i] = j; });
  const fp = new Float32Array(pos), fa = new Float32Array(att);
  let res = ind, err = 0;
  if (target * 3 < ind.length) [res, err] = MeshoptSimplifier.simplifyWithAttributes(ind, fp, 3, fa, 5, [.6, .6, .6, 1.2, 1.2], null, target * 3, 0.05, lock ? ['LockBorder'] : []);
  const m2 = new Map(), p2 = [], n2 = [], u2 = [], i2 = new Uint32Array(res.length);
  res.forEach((v, i) => { let j = m2.get(v); if (j === undefined) { j = m2.size; m2.set(v, j); p2.push(fp[3 * v], fp[3 * v + 1], fp[3 * v + 2]); const l = Math.hypot(fa[5 * v], fa[5 * v + 1], fa[5 * v + 2]) || 1; n2.push(fa[5 * v] / l, fa[5 * v + 1] / l, fa[5 * v + 2] / l); u2.push(fa[5 * v + 3], fa[5 * v + 4]); } i2[i] = j; });
  return { pos: new Float32Array(p2), nor: new Int8Array(n2.map(v => Math.round(Math.max(-1, Math.min(1, v)) * 127))), uv: new Uint16Array(u2.map(v => Math.round(Math.max(0, Math.min(1, v)) * 65535))), idx: m2.size < 65536 ? new Uint16Array(i2) : i2, tris: i2.length / 3, verts: m2.size, from: idx.length / 3, err };
}
// --- textures réduites (couleur, relief, rugosité/métal)
const tmp = path.join(dir, 'tmp'); fs.mkdirSync(tmp, { recursive: true });
const py = `import sys\nfrom PIL import Image\nsrc, dst, size, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])\nim = Image.open(src).convert('RGB')\nim = im.resize((size, size), Image.LANCZOS)\nim.save(dst, quality=q, optimize=True, subsampling=2)\n`;
fs.writeFileSync(path.join(tmp, 'resize.py'), py);
const shrink = (src, name, size, q) => { const dst = path.join(tmp, name); execFileSync('python3', ['-I', path.join(tmp, 'resize.py'), path.join(dir, src), dst, String(size), String(q)]); return new Uint8Array(fs.readFileSync(dst)); };
const doc = new Document(), buf = doc.createBuffer(); doc.createExtension(KHRMeshQuantization).setRequired(true);
const tex = (name, src, file, size, q) => doc.createTexture(name).setImage(shrink(src, file, size, q)).setMimeType('image/jpeg');
const mat = doc.createMaterial('buggy').setBaseColorTexture(tex('couleur', 'tex1.jpg', 'col.jpg', +texS, 86)).setRoughnessFactor(1).setMetallicFactor(1).setMetallicRoughnessTexture(tex('rugosite', 'tex2.png', 'orm.jpg', 512, 84));
if (+norS > 0) mat.setNormalTexture(tex('relief', 'tex0.png', 'nor.jpg', +norS, 84));
const scene = doc.createScene('buggy'); let total = 0, tv = 0;
const add = (name, part, tr) => {
  const prim = doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(part.pos).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(part.nor).setNormalized(true).setBuffer(buf))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(part.uv).setNormalized(true).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(part.idx).setBuffer(buf));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setTranslation(tr));
  total += part.tris; tv += part.verts; console.log(name.padEnd(7), 'triangles', part.from, '→', part.tris, 'sommets', part.verts, 'écart', part.err.toFixed(4), 'position', tr.map(v => +v.toFixed(2)));
};
add('body', makePart(parts[4], +bodyT, [0, 0, 0], true), [0, 0, 0]);
add('shell', makePart(parts[5], +shellT, [0, 0, 0], true), [0, 0, 0]);
wheels.forEach((w, i) => add('wheel' + i, makePart(parts[i], +wheelT, [w.x, w.y, w.z]), [w.x, w.y, w.z]));
// --- silhouette très simplifiée de la voiture entière : elle sert seulement à dessiner l'ombre
{
  const [si] = MeshoptSimplifier.simplifySloppy(I0, P, 3, null, 1500 * 3, 0.2), m = new Map(), sp = [], out2 = new Uint16Array(si.length);
  si.forEach((v, i) => { let j = m.get(v); if (j === undefined) { j = m.size; m.set(v, j); sp.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); } out2[i] = j; });
  const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(sp)).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(out2).setBuffer(buf));
  scene.addChild(doc.createNode('shadow').setMesh(doc.createMesh('shadow').addPrimitive(prim)));
  console.log('shadow  triangles', I0.length / 3, '→', si.length / 3, 'sommets', m.size);
}
await new NodeIO().registerExtensions([KHRMeshQuantization]).write(out, doc);
console.log('total', total, 'triangles,', tv, 'sommets →', out, fs.statSync(out).size, 'octets | rayon de roue', wheels[0].r.toFixed(2), '| échelle', K.toFixed(2));
