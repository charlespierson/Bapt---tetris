"""Range chaque triangle du modèle dans une pièce : roues 0 à 3, châssis (4) ou carrosserie peinte (5).
Usage : python3 -I classify.py dossier_extrait   → écrit part.u8 dans ce dossier"""
import sys, numpy as np
from PIL import Image
d = sys.argv[1]
P = np.fromfile(d + '/pos.f32', dtype=np.float32).reshape(-1, 3); U = np.fromfile(d + '/uv.f32', dtype=np.float32).reshape(-1, 2); I = np.fromfile(d + '/idx.u32', dtype=np.uint32).reshape(-1, 3)
T = np.asarray(Image.open(d + '/tex1.jpg').convert('RGB')).astype(np.float32) / 255; H, W = T.shape[:2]
nt = len(I); part = np.full(nt, 4, np.uint8); C = P[I].mean(1)
# --- roues : cylindres mesurés sur le modèle (repère d'origine : l'avant regarde vers -x)
WHEELS = [(-0.6235, -0.3105, -1), (-0.6235, -0.3105, 1), (0.58, -0.309, -1), (0.58, -0.309, 1)]; R, ZIN = 0.2575, 0.452
for k, (wx, wy, sz) in enumerate(WHEELS):
    # dans le jeu l'axe z est retourné : la roue « z négatif » du jeu est du côté z positif du modèle
    part[(C[:, 2] * -sz > ZIN) & (np.hypot(C[:, 0] - wx, C[:, 1] - wy) < R * 1.035)] = k
# --- couleur de la texture en quatre points de chaque triangle
uv = U[I]; cen = uv.mean(1, keepdims=True); pts = np.concatenate([cen, uv * .6 + cen * .4], 1)
px = np.clip((pts[..., 0] * W).astype(int), 0, W - 1); py = np.clip((pts[..., 1] * H).astype(int), 0, H - 1); col = T[py, px]
r = col[..., 0]; mx = col.max(-1); mn = col.min(-1); prel = (r - np.maximum(col[..., 1], col[..., 2])) / np.maximum(r, 1e-3)
paint = ((prel > .5) & (r > .1)).mean(1) >= .5; white = (mn > .62).mean(1) >= .5
body = part == 4; shell = body & paint
# --- voisinage des triangles (sommets soudés par position)
_, inv = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_inverse=True); Wd = inv.ravel()[I]
E = np.sort(np.stack([Wd[:, [0, 1]], Wd[:, [1, 2]], Wd[:, [2, 0]]], 1), -1).reshape(-1, 2); ek = E[:, 0].astype(np.int64) * (Wd.max() + 1) + E[:, 1]
order = np.argsort(ek, kind='stable'); eks = ek[order]; tri = order // 3; same = eks[1:] == eks[:-1]; A, B = tri[:-1][same], tri[1:][same]   # paires de triangles voisins
def components(mask):
    par = np.arange(nt)
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b in zip(A[mask[A] & mask[B]], B[mask[A] & mask[B]]):
        ra, rb = find(a), find(b)
        if ra != rb: par[rb] = ra
    return np.array([find(i) if mask[i] else -1 for i in range(nt)])
def neighbours_share(comp_mask, of):
    """part des voisins extérieurs d'un groupe de triangles qui appartiennent à l'ensemble « of »"""
    out = np.concatenate([B[comp_mask[A] & ~comp_mask[B]], A[comp_mask[B] & ~comp_mask[A]]]); return (of[out].mean() if len(out) else 0), len(out)
# 1. bandes blanches entourées de peinture → carrosserie
cw = components(body & white & ~shell)
for cid in np.unique(cw[cw >= 0]):
    m = cw == cid; share, n = neighbours_share(m, shell)
    if n and share > .3: shell |= m; print('blanc → carrosserie :', m.sum(), 'triangles, voisins peints', round(float(share), 2))
# 2. petits éclats de peinture isolés → châssis ; îlots sombres enfermés dans la peinture (phares) → carrosserie
cs = components(shell)
for cid in np.unique(cs[cs >= 0]):
    m = cs == cid
    if m.sum() < 60: shell &= ~m
    else: q = P[I[m]].reshape(-1, 3); print('carrosserie, morceau de', m.sum(), 'triangles x[%.2f,%.2f] y[%.2f,%.2f] z[%.2f,%.2f]' % (q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max(), q[:, 2].min(), q[:, 2].max()))
cc = components(body & ~shell)
for cid in np.unique(cc[cc >= 0]):
    m = cc == cid; share, n = neighbours_share(m, shell)
    if m.sum() < 2500 and n and share > .85:
        shell |= m; q = P[I[m]].reshape(-1, 3); print('îlot enfermé → carrosserie :', m.sum(), 'triangles x[%.2f,%.2f] y[%.2f,%.2f] z[%.2f,%.2f]' % (q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max(), q[:, 2].min(), q[:, 2].max()))
part[shell] = 5; part.tofile(d + '/part.u8')
print('pièces :', {k: int((part == k).sum()) for k in range(6)})
