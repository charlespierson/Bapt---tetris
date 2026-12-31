# Redonne une seule texture propre à un modèle allégé : dépliage neuf (xatlas) puis recopie des couleurs du modèle d'origine, point par point.
# Appelé par coque.mjs (option "cuire") : cuire.py dossier texture.png taille
import sys, json
import numpy as np, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
D, src, size = sys.argv[1], sys.argv[2], int(sys.argv[3]); rd = lambda n, t, k: np.fromfile(f'{D}/{n}.bin', t).reshape(-1, k)
P, N, T, F = rd('P', np.float32, 3), rd('N', np.float32, 3), rd('T', np.float32, 2), rd('F', np.uint32, 3); p, f = rd('p', np.float32, 3), rd('f', np.uint32, 3)
# points semés sur le modèle d'origine, avec leur couleur et leur orientation
A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; fn = np.cross(B - A, C - A); ar = np.linalg.norm(fn, axis=1) / 2; rng = np.random.default_rng(1); k = rng.choice(len(F), 3_000_000 if size > 600 else 700_000, p=ar / ar.sum()); u, v = rng.random(len(k), np.float32), rng.random(len(k), np.float32); w = u + v > 1; u[w], v[w] = 1 - u[w], 1 - v[w]; g = (1 - u - v)[:, None]; u, v = u[:, None], v[:, None]
mixv = lambda X: X[F[k, 0]] * g + X[F[k, 1]] * u + X[F[k, 2]] * v
S, SN, uv = mixv(P), mixv(N), mixv(T); im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); h, wd = im.shape[:2]; px = np.clip((uv[:, 0] % 1) * wd, 0, wd - 1).astype(int), np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int); col = im[px[1], px[0]]
SN /= np.maximum(np.linalg.norm(SN, axis=1, keepdims=True), 1e-6); K = 2.2; tree = cKDTree(np.hstack([S, SN * K]) + rng.normal(0, 6e-3, (len(S), 6)).astype(np.float32))                                          # l'orientation compte dans la distance : on ne prend pas la couleur du revers d'une plaque
at = xatlas.Atlas(); at.add_mesh(p, f); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_cost = 4.; po.resolution = size; po.padding = 5; po.bilinear = True; at.generate(co, po); vm, ix, tx = at[0]; print('morceaux', at.chart_count, 'atlas', at.width, at.height, 'rempli', round(float(at.utilization) if np.isscalar(at.utilization) else float(at.utilization[0]), 2))
q = p[vm]; fnn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); vn = np.zeros_like(p); [np.add.at(vn, f[:, j], fnn) for j in range(3)]; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-6)
_, near = tree.query(np.hstack([p, vn * K]), k=12, workers=-1); sn = SN[near].mean(1); sn /= np.maximum(np.linalg.norm(sn, axis=1, keepdims=True), 1e-6); vn = np.where((sn * vn).sum(1, keepdims=True) > .2, sn, vn); qn = vn[vm]
# chaque point de la nouvelle texture : où est-il sur la voiture ?
pos = np.zeros((size, size, 3), np.float32); nor = np.zeros_like(pos); hit = np.zeros((size, size), bool); uvp = tx * size
for t in ix:
    a, b, c = uvp[t]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c) - 1), 0).astype(int); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c) + 1), size).astype(int); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
    X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); v1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w1 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; ok = (v1 >= -.01) & (w1 >= -.01) & (v1 + w1 <= 1.01)
    if not ok.any(): continue
    v1, w1 = v1[ok][:, None], w1[ok][:, None]; yy, xx = (Y[ok] - .5).astype(int), (X[ok] - .5).astype(int); pos[yy, xx] = q[t[0]] * (1 - v1 - w1) + q[t[1]] * v1 + q[t[2]] * w1; nor[yy, xx] = qn[t[0]] * (1 - v1 - w1) + qn[t[1]] * v1 + qn[t[2]] * w1; hit[yy, xx] = True
_, near = tree.query(np.hstack([pos[hit], nor[hit] * K]), k=5, workers=-1); out = np.zeros((size, size, 3), np.float32); out[hit] = np.median(col[near], axis=1)
# les creux trop fins pour la forme allégée (écailles, rivets) restent dans la couleur : plus sombres au fond, un peu plus clairs sur l'arête
me = S[near[:, 0]]; mn = SN[near[:, 0]]; s2 = S[:700_000 if size > 600 else 250_000]; s2 = s2 + rng.normal(0, 4e-3, s2.shape).astype(np.float32); _, n2 = cKDTree(s2).query(me, k=48, workers=-1); cav = ((s2[n2] - me[:, None]).mean(1) * mn).sum(1); out[hit] *= np.clip(1 - 5.5 * cav, .42, 1.18)[:, None]
_, (iy, ixx) = distance_transform_edt(~hit, return_indices=True); out = out[iy, ixx]
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'{D}/cuit.png'); q.astype(np.float32).tofile(f'{D}/q.bin'); qn.astype(np.float32).tofile(f'{D}/qn.bin'); tx.astype(np.float32).tofile(f'{D}/u.bin'); ix.astype(np.uint32).tofile(f'{D}/i.bin')
