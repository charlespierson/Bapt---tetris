# Remet la peinture d'une texture générée à plat : la teinte rouge garde ses creux, sans les reflets peints. Usage : peinture.py entrée sortie taille
import sys
import numpy as np
from PIL import Image, ImageFilter
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB').resize((size, size), Image.LANCZOS); a = np.asarray(im).astype(np.float32) / 255
mx = a.max(2); rel = (a[..., 0] - np.maximum(a[..., 1], a[..., 2])) / np.maximum(mx, 1e-3); m = np.clip((rel - .3) / .3, 0, 1) * (a[..., 0] > .12)
med = float(np.median(a[..., 0][m > .9])); print('rouge médian', round(med, 3), 'part peinte', round(float((m > .5).mean()), 3))
r = .62 * np.clip(1 + .75 * (a[..., 0] / med - 1), .25, 1.12); flat = np.stack([r, r * .12, r * .12], 2); o = a * (1 - m[..., None]) + flat * m[..., None]
Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(dst, quality=88, optimize=True, subsampling=0)
