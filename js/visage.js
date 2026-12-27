'use strict';
/* Du portrait au relief : trouve le visage sur une photo, mesure son relief (468 points) et détoure la tête, le tout sur l'appareil. Aucune photo n'est envoyée pour ce calcul.
   Trois petits réseaux de neurones libres (MediaPipe, licence Apache 2.0) rangés dans visagemodele.js, chargé seulement au moment où l'on fait sa tête. Le calcul est écrit ici en JavaScript simple : pas de bibliothèque, et ça marche hors connexion. */
let VM = null, vmLoad = null;
function b64buf(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }
function loadVisage() {
  if (VM) return Promise.resolve(VM); if (vmLoad) return vmLoad;
  return vmLoad = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/visagemodele.js'; s.onload = () => { const M = window.VISAGE_MODELE; if (!M) { vmLoad = null; no(new Error('modele')); return; } VM = { det: netPrep(M.det), rel: netPrep(M.rel), fond: netPrep(M.fond) }; ok(VM); }; s.onerror = () => { vmLoad = null; s.remove(); no(new Error('modele')); }; document.head.appendChild(s); });
}
/* Poids : entiers 8 bits avec une échelle par canal, ou flottants 16 bits. */
function half(h) { const e = h >> 10 & 31, m = h & 1023, s = h >> 15 ? -1 : 1; return e ? e === 31 ? s * 65504 : s * Math.pow(2, e - 15) * (1 + m / 1024) : s * m * 5.960464477539063e-8; }
function netPrep(G) {
  const B = b64buf(G.b), W = G.w.map(w => { const [o, n, k, o2, ch] = w, r = new Float32Array(n); if (!k) { const h = new Uint16Array(B, o, n); for (let i = 0; i < n; i++) r[i] = half(h[i]); } else { const q = new Int8Array(B, o, n), s = new Float32Array(B, o2, ch), m = n / ch; for (let c = 0; c < ch; c++) for (let i = 0; i < m; i++) r[c * m + i] = q[c * m + i] * s[c]; } return r; });
  const last = new Int32Array(G.n).fill(-1); G.ops.forEach((o, i) => { for (const a of Array.isArray(o[1]) ? o[1] : [o[1]]) last[a] = i; if (o[0] === 'a' || o[0] === 'm') last[o[5]] = i; }); for (const o of G.o) last[o] = 1e9; return { G, W, last };
}
const actF = (y, a) => { if (a === 1) { for (let i = 0; i < y.length; i++) if (y[i] < 0) y[i] = 0; } else if (a === 3) for (let i = 0; i < y.length; i++) y[i] = y[i] < 0 ? 0 : y[i] > 6 ? 6 : y[i]; return y; };
/* Marge à gauche et en haut quand la sortie garde la taille de l'entrée (règle « SAME »). */
const same = (n, m, k, s) => Math.max((m - 1) * s + k - n, 0) >> 1;
function netRun(N, input) {
  const { G, W, last } = N, T = []; T[G.i] = input;
  G.ops.forEach((o, n) => {
    const k = o[0], x = Array.isArray(o[1]) ? null : T[o[1]], out = o[2]; let y;
    if (k === 'c' || k === 'd') {
      const [ih, iw, ic] = o[3], [oh, ow, oc] = o[4], w = W[o[5]], b = o[6] < 0 ? null : W[o[6]], kh = o[7], kw = o[8], st = o[9], pt = o[10] ? 0 : same(ih, oh, kh, st), pl = o[10] ? 0 : same(iw, ow, kw, st); y = new Float32Array(oh * ow * oc);
      if (k === 'd') { const ks = kh * kw; for (let r = 0; r < oh; r++) for (let q = 0; q < ow; q++) { const d = (r * ow + q) * oc; for (let a = 0; a < kh; a++) { const yy = r * st + a - pt; if (yy < 0 || yy >= ih) continue; for (let e = 0; e < kw; e++) { const xx = q * st + e - pl; if (xx < 0 || xx >= iw) continue; const s = (yy * iw + xx) * ic, f = a * kw + e; for (let c = 0; c < oc; c++) y[d + c] += x[s + c] * w[c * ks + f]; } } if (b) for (let c = 0; c < oc; c++) y[d + c] += b[c]; } }
      else if (kh === 1 && kw === 1 && st === 1) { const m = oh * ow, i4 = ic & ~3; for (let p = 0; p < m; p++) { const s = p * ic, d = p * oc; for (let c = 0; c < oc; c++) { let v = b ? b[c] : 0; const f = c * ic; let i = 0; for (; i < i4; i += 4) v += x[s + i] * w[f + i] + x[s + i + 1] * w[f + i + 1] + x[s + i + 2] * w[f + i + 2] + x[s + i + 3] * w[f + i + 3]; for (; i < ic; i++) v += x[s + i] * w[f + i]; y[d + c] = v; } } }
      else { const ks = kh * kw * ic; for (let r = 0; r < oh; r++) for (let q = 0; q < ow; q++) { const d = (r * ow + q) * oc; for (let c = 0; c < oc; c++) { let v = b ? b[c] : 0; for (let a = 0; a < kh; a++) { const yy = r * st + a - pt; if (yy < 0 || yy >= ih) continue; for (let e = 0; e < kw; e++) { const xx = q * st + e - pl; if (xx < 0 || xx >= iw) continue; const s = (yy * iw + xx) * ic, f = c * ks + (a * kw + e) * ic; for (let i = 0; i < ic; i++) v += x[s + i] * w[f + i]; } } y[d + c] = v; } } }
      actF(y, o[11]);
    } else if (k === 'p') { const ic = o[3][2], a = W[o[5]]; y = new Float32Array(x.length); for (let i = 0; i < x.length; i += ic) for (let c = 0; c < ic; c++) { const v = x[i + c]; y[i + c] = v < 0 ? v * a[c] : v; } }
    else if (k === 'a' || k === 'm') { const z = T[o[5]], n1 = x.length; y = new Float32Array(n1); if (z.length === n1) for (let i = 0; i < n1; i++) y[i] = k === 'a' ? x[i] + z[i] : x[i] * z[i]; else { const c = z.length; for (let i = 0; i < n1; i++) y[i] = k === 'a' ? x[i] + z[i % c] : x[i] * z[i % c]; } actF(y, o[7]); }
    else if (k === 'M' || k === 'A') { const [ih, iw, ic] = o[3], [oh, ow] = o[4], kh = o[5], kw = o[6], st = o[7], pt = o[8] ? 0 : same(ih, oh, kh, st), pl = o[8] ? 0 : same(iw, ow, kw, st), mx = k === 'M'; y = new Float32Array(oh * ow * ic); for (let r = 0; r < oh; r++) for (let q = 0; q < ow; q++) for (let c = 0; c < ic; c++) { let v = mx ? -1e30 : 0, m = 0; for (let a = Math.max(0, r * st - pt), ae = Math.min(ih, r * st - pt + kh); a < ae; a++) for (let e = Math.max(0, q * st - pl), ee = Math.min(iw, q * st - pl + kw); e < ee; e++) { const u = x[(a * iw + e) * ic + c]; if (mx) { if (u > v) v = u; } else { v += u; m++; } } y[(r * ow + q) * ic + c] = mx ? v : v / m; } }
    else if (k === 'P') { const [ih, iw, ic] = o[3], [oh, ow, oc] = o[4], [[pt], [pl], [pc]] = o[5]; y = new Float32Array(oh * ow * oc); for (let r = 0; r < ih; r++) for (let q = 0; q < iw; q++) { const s = (r * iw + q) * ic, d = ((r + pt) * ow + q + pl) * oc + pc; for (let c = 0; c < ic; c++) y[d + c] = x[s + c]; } }
    else if (k === 'h') { y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const v = x[i]; y[i] = v <= -3 ? 0 : v >= 3 ? v : v * (v + 3) / 6; } }
    else if (k === 'r') { y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) if (x[i] > 0) y[i] = x[i]; }
    else if (k === 's') { y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = 1 / (1 + Math.exp(-x[i])); }
    else if (k === 'b') { const [ih, iw, ic] = o[3], [oh, ow] = o[4], al = o[5], hp = o[6], sy = al && oh > 1 ? (ih - 1) / (oh - 1) : ih / oh, sx = al && ow > 1 ? (iw - 1) / (ow - 1) : iw / ow; y = new Float32Array(oh * ow * ic); for (let r = 0; r < oh; r++) { const fy = Math.max(0, hp ? (r + .5) * sy - .5 : r * sy), y0 = Math.min(ih - 1, fy | 0), y1 = Math.min(ih - 1, y0 + 1), ty = fy - y0; for (let q = 0; q < ow; q++) { const fx = Math.max(0, hp ? (q + .5) * sx - .5 : q * sx), x0 = Math.min(iw - 1, fx | 0), x1 = Math.min(iw - 1, x0 + 1), tx = fx - x0; for (let c = 0; c < ic; c++) { const A = x[(y0 * iw + x0) * ic + c], B = x[(y0 * iw + x1) * ic + c], C = x[(y1 * iw + x0) * ic + c], D = x[(y1 * iw + x1) * ic + c]; y[(r * ow + q) * ic + c] = (A + (B - A) * tx) * (1 - ty) + (C + (D - C) * tx) * ty; } } } }
    else if (k === 't') { const [ih, iw, ic] = o[3], [oh, ow, oc] = o[4], w = W[o[5]], b = W[o[6]], kh = o[7], kw = o[8], st = o[9]; y = new Float32Array(oh * ow * oc); for (let r = 0; r < ih; r++) for (let q = 0; q < iw; q++) { const s = (r * iw + q) * ic; for (let a = 0; a < kh; a++) for (let e = 0; e < kw; e++) { const yy = r * st + a, xx = q * st + e; if (yy >= oh || xx >= ow) continue; for (let c = 0; c < oc; c++) { let v = 0; const f = (c * kh * kw + a * kw + e) * ic; for (let i = 0; i < ic; i++) v += x[s + i] * w[f + i]; y[(yy * ow + xx) * oc + c] += v; } } } for (let i = 0; i < y.length; i++) y[i] += b[i % oc]; }
    else if (k === '=') y = x;
    else if (k === 'C') { const L = o[1].map(a => T[a]); y = new Float32Array(L.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of L) { y.set(a, p); p += a.length; } }
    T[out] = y; for (const a of Array.isArray(o[1]) ? o[1] : k === 'a' || k === 'm' ? [o[1], o[5]] : [o[1]]) if (last[a] === n) T[a] = null;
  });
  return G.o.map(a => T[a]);
}

/* ---------- 1. trouver le visage ---------- */
/* Lit une zone carrée de l'image (centre, côté, inclinaison) en n × n pixels. */
const VCV = {};
function vCanvas(w, h) { const k = w + 'x' + h; if (!VCV[k]) { const c = document.createElement('canvas'); c.width = w; c.height = h; VCV[k] = c.getContext('2d', { willReadFrequently: true }); } return VCV[k]; }
function vRead(src, cx, cy, side, ang, n, lo) {
  const x = vCanvas(n, n), k = n / side; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = 'high'; x.translate(n / 2, n / 2); x.scale(k, k); x.rotate(-ang); x.translate(-cx, -cy); x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
  const d = x.getImageData(0, 0, n, n).data, o = new Float32Array(n * n * 3), a = lo ? 2 / 255 : 1 / 255, b = lo ? -1 : 0; for (let i = 0, j = 0; i < d.length; i += 4) { o[j++] = d[i] * a + b; o[j++] = d[i + 1] * a + b; o[j++] = d[i + 2] * a + b; } return o;
}
/* Le détecteur regarde toute l'image, puis le centre de plus près si le visage est petit. Rend la boîte et les deux yeux du visage le plus net. */
function vDetect(src) {
  const W = src.width, H = src.height, S = Math.max(W, H); let best = null;
  for (const [cx, cy, side] of [[W / 2, H / 2, S], [W / 2, H * .42, S * .55], [W * .35, H * .45, S * .5], [W * .65, H * .45, S * .5]]) {
    const [reg, cls] = netRun(VM.det, vRead(src, cx, cy, side, 0, 128, 1)); let i = 0;
    for (const [n, m] of [[16, 2], [8, 6]]) for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) for (let a = 0; a < m; a++, i++) {
      const s = 1 / (1 + Math.exp(-cls[i])); if (s < .5 || (best && s <= best.s)) continue; const e = i * 16, ax = (q + .5) / n, ay = (r + .5) / n, X = v => cx + (v / 128 + ax - .5) * side, Y = v => cy + (v / 128 + ay - .5) * side;
      best = { s, x: X(reg[e]), y: Y(reg[e + 1]), w: Math.max(reg[e + 2], reg[e + 3]) / 128 * side, ang: Math.atan2(Y(reg[e + 7]) - Y(reg[e + 5]), X(reg[e + 6]) - X(reg[e + 4])) };
    }
    if (best && best.s > .7) break;
  }
  return best;
}
/* ---------- 2. mesurer le relief : 468 points, en pixels de l'image, z vers l'appareil ---------- */
function vMesh(src, B) {
  let { x, y, w, ang } = B, L = null, sc = 0; let side = w * 1.5;
  for (let t = 0; t < 3; t++) {
    const o = netRun(VM.rel, vRead(src, x, y, side, ang, 192, 0)), p = o[0], k = side / 192, c = Math.cos(ang), s = Math.sin(ang); sc = 1 / (1 + Math.exp(-o[1][0])); if (sc < .5) return null; L = new Float32Array(1404);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 468; i++) { const u = (p[i * 3] - 96) * k, v = (p[i * 3 + 1] - 96) * k; L[i * 3] = x + u * c - v * s; L[i * 3 + 1] = y + u * s + v * c; L[i * 3 + 2] = -p[i * 3 + 2] * k; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; x += mx * c - my * s; y += mx * s + my * c; side = Math.max(x1 - x0, y1 - y0) * 1.5; ang = Math.atan2(L[263 * 3 + 1] - L[33 * 3 + 1], L[263 * 3] - L[33 * 3]);
  }
  return L;
}
/* Meilleure superposition du visage de référence (en cm) sur les points mesurés : échelle, rotation (quaternion, méthode de Horn), position. */
function vFit(L) {
  const C = HEAD_CAN, K = HEAD_CAL, a = [0, 0, 0], b = [0, 0, 0]; let ws = 0; for (const [i, w] of K) { ws += w; for (let j = 0; j < 3; j++) { a[j] += w * C[i * 3 + j]; b[j] += w * L[i * 3 + j]; } } for (let j = 0; j < 3; j++) { a[j] /= ws; b[j] /= ws; }
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let sa = 0, sb = 0; for (const [i, w] of K) for (let p = 0; p < 3; p++) { const u = C[i * 3 + p] - a[p], v0 = L[i * 3 + p] - b[p]; sa += w * u * u; sb += w * v0 * v0; for (let q = 0; q < 3; q++) M[p][q] += w * u * (L[i * 3 + q] - b[q]); }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = M, N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]]; let sh = 0; for (const r of N) sh = Math.max(sh, r.reduce((s, v) => s + Math.abs(v), 0));
  let v = [1, .01, .01, .01]; for (let t = 0; t < 300; t++) { const n = N.map((r, i) => r.reduce((s, e, j) => s + e * v[j], sh * v[i])), l = Math.hypot(...n); v = n.map(e => e / l); }
  return { s: Math.sqrt(sb / sa), q: [v[1], v[2], v[3], v[0]], a, b };
}
/* ---------- 3. la photo recadrée, remise droite, à l'échelle : 1 cm de visage = CUT_K pixels ---------- */
const CUT_W = 320, CUT_H = 400, CUT_X = 13, CUT_Y = 18, CUT_K = CUT_W / 26, SIL_N = 72, SIL_Y = 1.5;      // l'origine est entre les yeux et le nez ; la silhouette est mesurée tout autour du point (0, SIL_Y)
const vWait = () => new Promise(r => setTimeout(r, 30));
/* Rend { f : photo JPEG, g : relief et silhouette } ou null si aucun visage n'est trouvé. manual : visage posé à la main dans l'ovale (dessin, animal…), on lui donne le relief de référence. */
async function vHead(src, manual) {
  await loadVisage(); await vWait(); let L = null;
  if (!manual) { const B = vDetect(src); if (!B) return null; await vWait(); L = vMesh(src, B); if (!L) return null; await vWait(); }
  else { const kx = manual.w * .84 / 15.4, ky = manual.h * .84 / 17.7; L = new Float32Array(1404); for (let i = 0; i < 468; i++) { L[i * 3] = manual.x + HEAD_CAN[i * 3] * kx; L[i * 3 + 1] = manual.y - (HEAD_CAN[i * 3 + 1] + .1) * ky; L[i * 3 + 2] = HEAD_CAN[i * 3 + 2] * ky; } }
  for (let i = 0; i < 468; i++) L[i * 3 + 1] *= -1; const F = vFit(L), s = F.s, R = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...F.q)), e = R.elements, roll = Math.atan2(e[1], e[0]) , c = Math.cos(-roll), z = Math.sin(-roll);
  const o = new THREE.Vector3(...F.a).applyMatrix4(R).multiplyScalar(-s).add(new THREE.Vector3(...F.b)), G = new Float32Array(1404); for (let i = 0; i < 468; i++) { const X = (L[i * 3] - o.x) / s, Y = (L[i * 3 + 1] - o.y) / s; G[i * 3] = X * c - Y * z; G[i * 3 + 1] = X * z + Y * c; G[i * 3 + 2] = (L[i * 3 + 2] - o.z) / s; }
  /* le même changement de repère, pour l'image */
  const map = (X, Y) => { const u = (X - o.x) / s, v = (-Y - o.y) / s; return [u * c - v * z, u * z + v * c]; }, [A, B, C] = [map(0, 0), map(1, 0), map(0, 1)], put = (x, k, ox, oy) => x.setTransform((B[0] - A[0]) * k, -(B[1] - A[1]) * k, (C[0] - A[0]) * k, -(C[1] - A[1]) * k, (A[0] + ox) * k, (oy - A[1]) * k);
  const cv = document.createElement('canvas'); cv.width = CUT_W; cv.height = CUT_H; const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#8a6a58'; x.fillRect(0, 0, CUT_W, CUT_H); x.imageSmoothingQuality = 'high'; put(x, CUT_K, CUT_X, CUT_Y); x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
  let sil = null, safe = null, X8 = [1, 1, 90, 66, 50, 205, 160, 135]; if (!manual) { const w = vCanvas(256, 256), k = 256 / 38; w.setTransform(1, 0, 0, 1, 0, 0); w.fillStyle = '#777'; w.fillRect(0, 0, 256, 256); w.imageSmoothingQuality = 'high'; put(w, k, 19, 20); w.drawImage(src, 0, 0); w.setTransform(1, 0, 0, 1, 0, 0); const d = w.getImageData(0, 0, 256, 256).data, a = new Float32Array(196608); for (let i = 0, j = 0; i < d.length; i += 4) { a[j++] = d[i] / 255; a[j++] = d[i + 1] / 255; a[j++] = d[i + 2] / 255; } const m = netRun(VM.fond, a)[0]; safe = new Float32Array(SIL_N); sil = vSil(G, (X, Y) => { const u = (X + 19) * k, v = (20 - Y) * k; return u < 0 || v < 0 || u > 255 || v > 255 ? 0 : m[(v | 0) * 256 + (u | 0)]; }, safe); X8 = vTints(x, G, sil, safe); await vWait(); }
  else { const rx = manual.w / 2 / s, ry = manual.h / 2 / s, [mx, my] = map(manual.x, manual.y); safe = new Float32Array(SIL_N); sil = vSil(G, (X, Y) => Math.pow((X - mx) / rx, 2) + Math.pow((Y - my) / ry, 2) < 1 ? 1 : 0, safe); X8 = vTints(x, G, sil, safe); X8[0] = X8[1] = 0; }
  const gain = vFill(x, sil, G, safe); for (let i = 2; i < 8; i++) X8[i] = Math.min(255, X8[i] * gain); let f = ''; for (let q = .86; q > .3 && !f; q -= .08) f = goodFace(cv.toDataURL('image/jpeg', q)); if (!f) return null;
  const I = new Int16Array(1404 + SIL_N + 8); for (let i = 0; i < 1404; i++) I[i] = Math.round(clamp(G[i] * 1000, -32000, 32000)); for (let i = 0; i < SIL_N; i++) I[1404 + i] = Math.round(sil[i] * 1000); for (let i = 0; i < 8; i++) I[1404 + SIL_N + i] = Math.round(X8[i]); let t = ''; const U = new Uint8Array(I.buffer); for (let i = 0; i < U.length; i++) t += String.fromCharCode(U[i]); return { f, g: btoa(t) };
}
/* Silhouette de la tête et des cheveux : distance au bord pour chaque direction autour du point (0, SIL_Y). Le cou et les épaules sont laissés de côté. */
function vOval(G, a) { const c = Math.cos(a), s = Math.sin(a); let r = 0; const n = HEAD_OVAL.length; for (let i = 0; i < n; i++) { const p = HEAD_OVAL[i] * 3, q = HEAD_OVAL[(i + 1) % n] * 3, x1 = G[p], y1 = G[p + 1] - SIL_Y, dx = G[q] - x1, dy = G[q + 1] - SIL_Y - y1, d = c * dy - s * dx; if (Math.abs(d) < 1e-6) continue; const t = (x1 * dy - y1 * dx) / d, u = (x1 * s - y1 * c) / d; if (t > 0 && u >= -.001 && u <= 1.001 && t > r) r = t; } return r; }
function vSil(G, mask, safe) {
  const chin = G[152 * 3 + 1], raw = new Float32Array(SIL_N), low = chin - 1.1;
  for (let i = 0; i < SIL_N; i++) {
    const a = i / SIL_N * TAU, c = Math.cos(a), s = Math.sin(a), r0 = vOval(G, a) + .45; let max = 12.8; if (Math.abs(c) > .01) max = Math.min(max, 12.6 / Math.abs(c)); if (s > .01) max = Math.min(max, (CUT_Y - SIL_Y - .4) / s); if (s < -.01) max = Math.min(max, (SIL_Y - low) / -s);
    if (safe) { let t = r0 * .72; while (t < max && mask(c * t, SIL_Y + s * t) > .62) t += .1; safe[i] = Math.max(r0 * .72, t - .42); }
    let r = r0, out = 0; for (let t = r0; t < max; t += .12) { if (mask(c * t, SIL_Y + s * t) > .5) { r = t; out = 0; } else if ((out += .12) > .7) break; } raw[i] = Math.max(r0, r - .28);
  }
  let a = raw; for (let t = 0; t < 2; t++) { const b = new Float32Array(SIL_N); for (let i = 0; i < SIL_N; i++) { const w = [-2, -1, 0, 1, 2].map(d => a[(i + d + SIL_N) % SIL_N]); b[i] = t ? (w[0] + w[1] * 2 + w[2] * 3 + w[3] * 2 + w[4]) / 9 : w.slice().sort((p, q) => p - q)[2]; } a = b; }
  for (let i = 0; i < SIL_N; i++) a[i] = Math.max(a[i], vOval(G, i / SIL_N * TAU) + .3); return a;
}
const silAt = (S, a) => { const t = ((a / TAU % 1 + 1) % 1) * SIL_N, i = Math.floor(t), k = t - i; return S[i % SIL_N] * (1 - k) + S[(i + 1) % SIL_N] * k; };
/* Couleurs des cheveux et de la peau, et oreilles : si les cheveux ne les cachent pas, la silhouette s'arrête au bord du visage et l'oreille est ajoutée en relief (voir tete3d.js). Rend [oreille à gauche, à droite, cheveux r v b, peau r v b]. */
function vTints(x, G, S, safe) {
  const s = x.getImageData(0, 0, CUT_W, CUT_H).data, px = (X, Y) => { const p = (clamp(((CUT_Y - Y) * CUT_K) | 0, 0, CUT_H - 1) * CUT_W + clamp(((X + CUT_X) * CUT_K) | 0, 0, CUT_W - 1)) * 4; return [s[p], s[p + 1], s[p + 2]]; }, med = L => [0, 1, 2].map(j => { const a = L.map(c => c[j]).sort((p, q) => p - q); return a[a.length >> 1]; }), at = (i, r) => px(Math.cos(i / SIL_N * TAU) * r, SIL_Y + Math.sin(i / SIL_N * TAU) * r);
  const skin = med([50, 280, 117, 346, 205, 425, 118, 347, 101, 330, 36, 266].map(i => px(G[i * 3], G[i * 3 + 1]))), T = []; for (let i = 9; i <= 27; i++) for (const k of [.99, .96, .93]) T.push(at(i, Math.min(safe[i], S[i]) * k)); const hair = med(T), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const ears = [SIL_N / 2, 0].map(m => { let n = 0, k = 0; for (let d = -3; d <= 4; d++) { const i = (m + (m ? d : -d) + SIL_N) % SIL_N, r0 = vOval(G, i / SIL_N * TAU); for (const e of [-.3, .1, .5, .9]) { if (r0 + e > S[i]) continue; const c = at(i, r0 + e); k++; if (D(c, skin) < D(c, hair) * .95) n++; } } return !k || n / k > .5 || D(skin, hair) < 26 ? 1 : 0; });
  ears.forEach((on, q) => { if (on) for (let d = -8; d <= 8; d++) { const i = (q ? d + SIL_N : SIL_N / 2 + d) % SIL_N, r = vOval(G, i / SIL_N * TAU) + .32, k = Math.abs(d) < 6 ? 0 : (Math.abs(d) - 5) / 4; S[i] = Math.min(S[i], r + Math.max(0, S[i] - r) * k); } }); return [...ears, ...hair, ...skin];
}
/* Efface l'arrière-plan : hors de la silhouette, on prolonge la couleur du bord. Et on remet la photo à une clarté normale. */
function vFill(x, S, G, safe) {
  const im = x.getImageData(0, 0, CUT_W, CUT_H), d = im.data, src = new Uint8ClampedArray(d); let l = 0, n = 0; const E = new Float32Array(SIL_N); for (let i = 0; i < SIL_N; i++) E[i] = Math.min(S[i] - .1, safe ? Math.min(safe[(i + SIL_N - 1) % SIL_N], safe[i], safe[(i + 1) % SIL_N]) : 99); for (const i of [50, 280, 117, 346, 151, 6, 199, 205, 425]) { const u = Math.round((G[i * 3] + CUT_X) * CUT_K), v = Math.round((CUT_Y - G[i * 3 + 1]) * CUT_K), p = (clamp(v, 0, CUT_H - 1) * CUT_W + clamp(u, 0, CUT_W - 1)) * 4; l += .3 * src[p] + .59 * src[p + 1] + .11 * src[p + 2]; n++; } const g = clamp(Math.pow(150 / Math.max(20, l / n), .6), .8, 1.7);
  for (let v = 0; v < CUT_H; v++) for (let u = 0; u < CUT_W; u++) { const X = (u + .5) / CUT_K - CUT_X, Y = CUT_Y - (v + .5) / CUT_K - SIL_Y, r = Math.hypot(X, Y), R = silAt(E, Math.atan2(Y, X)); let p = (v * CUT_W + u) * 4; const q = p; if (r > R) { const k = R / r, u2 = clamp(((X * k + CUT_X) * CUT_K) | 0, 0, CUT_W - 1), v2 = clamp(((CUT_Y - SIL_Y - Y * k) * CUT_K) | 0, 0, CUT_H - 1); p = (v2 * CUT_W + u2) * 4; } for (let j = 0; j < 3; j++) { const e = src[p + j] / 255 * g; d[q + j] = 255 * (e < .8 ? e : .8 + .2 * (1 - Math.exp(-(e - .8) / .2))); } }
  x.putImageData(im, 0, 0); return g;
}
