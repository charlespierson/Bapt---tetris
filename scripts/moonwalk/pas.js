/* La chorégraphie. choix = { entree, milieu, sortie } en nombre de pas ; rend { duree, pose(t) } ; x en mètres depuis le bord gauche */
const L = .60, TP = .38;
const mix = (a, b, t) => { if (typeof a === 'number' || typeof b === 'number') return lerp(a ?? b, b ?? a, t); if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerp(v, b[i], t)); const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = a[k] === undefined ? (typeof b[k] === 'number' && !/^[xhc]/.test(k) ? lerp(0, b[k], t) : b[k]) : b[k] === undefined ? (typeof a[k] === 'number' && !/^[xhc]/.test(k) ? lerp(a[k], 0, t) : a[k]) : mix(a[k], b[k], t); return o; };
const N0 = { cap: -90, h: .945, av: 0, z: 0, pel: [4, 0, 0], tor: [9, 0, 0], tet: [16, 0, 0], lean: 0, chG: 0, chD: 0, coG: [-1, .35, -.3], coD: [-1, .35, -.3], roG: 60, roD: 60, poG: 0, poD: 0, epG: 0, epD: 0 };
/* Le moonwalk. s : nombre de pas depuis le début ; le pied à plat glisse vers l'arrière, l'autre attend sur la pointe, puis les talons s'échangent d'un coup sec. */
function moon(x0, s, o = {}) {
  const n = Math.floor(s), u = s - n, d = L / 2, X = x0 + L * (s + .05 * Math.sin(2 * Math.PI * u - .5)), Xn = x0 + L * n, g = io((u - .06) / .86, 1.7), AV = -.075;
  const plat = { x: lerp(Xn - d, Xn + 3 * d, g) + AV, a: 22 * sm((u - .86) / .14) }, pointe = { x: Xn + d + AV, a: u < .84 ? 22 + 36 * out3(u / .2) : 58 * (1 - sm((u - .84) / .16)) }; const G = (n % 2 + 2) % 2 === 0;
  const w = Math.cos(Math.PI * (u - .02)) * (G ? 1 : -1), bat = Math.sin(2 * Math.PI * u), P = { ...N0, x: X, h: .905 + .008 * Math.cos(2 * Math.PI * u) };
  const pied = (q, z) => ({ x: q.x, y: 0, z, a: q.a, c: -90 }); P.piedG = pied(G ? plat : pointe, .075); P.piedD = pied(G ? pointe : plat, -.075);
  P.pel = [6, 4 * w, 0]; P.tor = [13 + 2.5 * bat, -9 * w, 0]; P.tet = [15 - 5 * bat, 0, 0]; P.av = .012 * bat;
  const br = (k) => [.02 + .23 * k, .07, -.488 + .06 * Math.abs(k)]; P.mainG = br(-w); P.mainD = br(w); P.coG = P.coD = [-1, .25, -.2]; P.poG = -8; P.poD = -8;
  if (o.chap) { const k = o.chap(s); P.chG = k; P.coG = mix(P.coG, [.9, .55, -.55], k); P.tet = mix(P.tet, [17, 0, 0], k); P.roG = lerp(P.roG, 20, k); P.poG = lerp(P.poG, 25, k); } return P;
}
/* Une suite de poses : [instant, durée du passage, pose, forme du passage] ; entre deux passages, la pose est tenue avec un souffle de vie. */
function suite(K, t, dep) { let P = dep; for (const [t0, d, Q, p] of K) { if (t <= t0) break; const k = p === 'f' ? out3((t - t0) / d) : p === 'l' ? clamp((t - t0) / d, 0, 1) : io((t - t0) / d, p || 2.4); P = mix(P, typeof Q === 'function' ? Q(t - t0) : Q, k); } return P; }
const pied = (x, z, a = 0, y = 0, c = -90, o) => { const r = { x, y, z, a, c }; if (o !== undefined) r.o = o; return r; };
/* A : arrêt net main au chapeau, coup de pied, double tour, pointes */
function numeroA(X, t, dep) {
  const x1 = X + .12, arret = { ...N0, x: x1, h: .925, cap: -72, pel: [-8, 6, 0], tor: [2, -8, 0], tet: [24, -8, 0], piedG: pied(x1 - .20, .12, 0, 0, -70), piedD: pied(x1 + .13, -.10, 60, 0, -95), chG: 1, coG: [.55, .9, -.35], roG: 20, poG: 25, mainG: [.2, 0, -.2], mainD: [-.36, .20, -.33], coD: [-.4, .5, .6], roD: 60, poD: -35, epG: 10 };
  const tape = { ...arret, tet: [13, -14, 0], tor: [-3, -8, 0], h: .94 }, leve = { ...arret, h: .955, tor: [-6, 4, 0], pel: [-8, 0, 0], tet: [12, 0, 0], piedG: pied(x1 - .34, .1, 30, .40, -85), piedD: pied(x1 + .06, -.08, 0, 0, -95), mainD: [.26, .10, -.24], coD: [-1, .4, -.4] };
  const coup = { ...leve, cap: -84, tor: [-15, 10, 0], pel: [-16, 0, 0], tet: [10, 0, 0], piedG: pied(x1 - .97, .09, 4, .70, -90), mainD: [.42, .02, -.12], poD: 0 }, serre = { ...N0, x: x1 + .10, h: 1.0, cap: -60, pel: [0, 0, 0], tor: [2, 0, 0], tet: [10, 0, 0], piedG: pied(x1 + .02, .05, 40, 0, -60), piedD: pied(x1 + .10, -.05, 40, 0, -60), mainG: [.22, -.16, -.20], mainD: [.24, -.14, -.12], coG: [-.6, 1, -.5], coD: [-.6, 1, -.5] };
  const T0 = 1.12, DT = .86, x2 = x1 + .62;
  if (t > T0 && t < T0 + DT + .02) { const k = clamp((t - T0) / DT, 0, 1), e = .5 * k + .5 * io(k, 1.8), cap = -60 + 690 * e, x = lerp(x1 + .10, x2, sm(k)), f = V(0, 0, 1).applyQuaternion(euler(0, cap, 0)), l = V(1, 0, 0).applyQuaternion(euler(0, cap, 0)), p = s => { const q = l.clone().multiplyScalar(.045 * s).addScaledVector(f, .05 + .03 * s); return { x: x + q.x, y: 0, z: q.z, a: 46, c: cap }; }; const S = { ...serre, x, h: 1.012, cap, piedG: p(1), piedD: p(-1), tet: [8, 0, 0] }; return t < T0 + .08 ? mix({ ...serre }, S, (t - T0) / .08) : S; }
  const pointes = { ...N0, x: x2, h: .985, cap: 630, av: 0, pel: [-14, 0, 0], tor: [-9, 0, 0], tet: [24, 0, 0], piedG: pied(x2 - .06, .05, 80, .076, 630, 70), piedD: pied(x2 + .01, -.05, 80, .076, 630, 70), mainG: [-.24, .16, -.40], mainD: [.30, .12, -.32], coG: [-1, .8, 0], coD: [-1, .8, 0], chD: 0, poG: -45, poD: -45, roG: 30, roD: 30, epG: 8, epD: 8 };
  if (t >= T0 + DT) return suite([[T0 + DT, .13, pointes, 'f'], [T0 + DT + .45, .5, { ...pointes, tor: [-16, 0, 0], tet: [16, 0, 0], h: .992 }, 'l']], t, numeroA(X, T0 + DT - .0001, dep));
  return suite([[0, .17, arret, 'f'], [.36, .12, tape, 'f'], [.62, .13, leve], [.74, .12, coup, 'f'], [.92, .20, serre]], t, dep);
}
numeroA.d = 2.62; numeroA.dx = .74;
/* B : pieds joints, corps raide, il penche jusqu'à défier la pesanteur ; puis il pointe le doigt */
function numeroB(X, t, dep) {
  const x1 = X + .10, droit = { ...N0, x: x1, h: .984, pel: [0, 0, 0], tor: [0, 0, 0], tet: [4, 0, 0], piedG: pied(x1 - .10, .055), piedD: pied(x1 - .085, -.055), mainG: [.0, .09, -.485], mainD: [.0, .09, -.485], roG: 80, roD: 80, piv: [x1 - .01, .15, 0], lean: 0 }, penche = { ...droit, lean: 43, tet: [-10, 0, 0] };
  const doigt = { ...N0, x: x1 + .10, h: .915, cap: -78, pel: [-10, 0, 0], tor: [-13, 8, 0], tet: [-6, 0, 0], piedG: pied(x1 - .26, .14, 0, 0, -80), piedD: pied(x1 + .36, -.10, 52, 0, -95), mainG: [.35, .04, .37], coG: [.2, .9, -1], roG: 0, poG: 0, epG: 16, mainD: [-.34, .18, -.35], coD: [-.4, .5, .6], roD: 60, poD: -35, piv: [x1 - .01, .15, 0] };
  return suite([[0, .16, droit, 'f'], [.26, .62, penche, 1.9], [1.42, .50, droit, 1.9], [1.98, .15, doigt, 'f']], t, dep);
}
numeroB.d = 2.62; numeroB.dx = .28;
function choregraphie(c) {
  const S = []; let t = 0, x = c.x0; const add = (d, dx, f) => { S.push({ t, d, x, f }); t += d; x += dx; };
  const marche = (n, o) => { const x0 = x; add(n * TP, n * L, q => moon(x0, q / TP, o)); }, num = N => { const x0 = x, p = S.length - 1; add(N.d, N.dx, q => N(x0, q, S[p].f(S[p].d - 1e-4))); };
  marche(c.entree, { chap: s => sm((s - 1.2) / .7) * (1 - sm((s - c.entree + .1) / .5)) }); num(numeroA); marche(c.milieu); num(numeroB); marche(c.sortie, { chap: s => sm((s - 2.5) / .8) * (1 - sm((s - 6.5) / .8)) });
  const pose = q => { let i = S.length - 1; while (i && S[i].t > q) i--; const a = S[i]; let P = a.f(Math.min(q - a.t, a.d)); if (i && a.f.length === 1 && q - a.t < .16 && (i === 2 || i === 4)) { const A = S[i - 1].f(S[i - 1].d - 1e-4); if (A.cap > 180) A.cap -= 720; for (const k of ['piedG', 'piedD']) if (A[k].c > 180) A[k] = { ...A[k], c: A[k].c - 720 }; P = mix(A, P, out3((q - a.t) / .16)); } return P; };
  return { duree: t, fin: x, pose };
}
