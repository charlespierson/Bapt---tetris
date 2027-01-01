/* Cohérence des circuits : vérifie que rien ne gêne à l'entrée et à la sortie des tunnels et des souterrains, et que tremplins, loopings, caisses et accélérateurs ont chacun leur place.
   node scripts/parcours.mjs          (–v : liste aussi tout ce qu'on rencontre, dans l'ordre) */
import fs from 'node:fs'; import vm from 'node:vm';
const HEROS = JSON.parse(fs.readFileSync(new URL('../js/accueil.js', import.meta.url), 'utf8').match(/const HEROS = (\[\[.*\]\]);/)[1].replace(/([[,-] ?-?)\./g, '$10.'));      // où la voiture est garée sur l'écran d'accueil
const T = vm.runInNewContext(['traces', 'tracks'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n') + ';TRACKS', { Math, Float32Array, Uint8Array, Uint16Array, Int32Array, Array, Object, console }), verbose = process.argv.includes('-v');
let bad = 0;
for (const tr of T) {
  if (tr.arena) continue; const N = tr.N, st = tr.L / N, ev = [], add = (i, k, name, len = 0) => ev.push({ i: ((i % N) + N) % N, k, name, len });
  for (const r of tr.ramps) add(r.i, 'saut', r.big ? 'grand tremplin' : 'tremplin', r.len); for (const l of tr.loops) add(l.i, 'loop', 'looping'); for (const p of tr.pads) if (tr.T ? !(tr.pipe[p.i] >= 1) : tr.sy[p.i] < 1) add(p.i, 'pad', 'accélérateur');
  for (const q of tr.pipes) { add(q.i0 - q.lip, 'in', 'entrée de tuyau'); add(q.i0 + q.n + q.lip, 'out', 'sortie de tuyau'); } for (const q of tr.caves) { add(q.i0, 'in', 'descente'); add(q.i0 + q.n, 'out', 'remontée'); }
  if (tr.T) for (let i = 0; i < N; i++) if (tr.lip[i] && !tr.lip[(i - 1 + N) % N]) add(i, 'saut', 'saut du relief'); for (const b of tr.bumpers) add(b.i, 'butoir', 'butoir'); for (const h of tr.hazards) add(h.i, 'eau', 'flaque'); for (const a of tr.arches) add(a.i, 'arche', 'arche'); for (const c of tr.cuts) { add(c.iA, 'cutA', 'entrée de raccourci'); add(c.iB, 'cutB', 'sortie de raccourci'); }
  { let last = -99; for (const b of tr.boxSpots) if (!b.wall && Math.abs(b.i - last) > 3) { add(b.i, 'caisse', 'caisses'); last = b.i; } }
  // virage : cap qui change de plus de 25 degrés sur 400
  const turn = i => { const j = (i + Math.round(400 / st)) % N; return Math.abs(Math.atan2(tr.tx[i] * tr.tz[j] - tr.tz[i] * tr.tx[j], tr.tx[i] * tr.tx[j] + tr.tz[i] * tr.tz[j])); };
  for (let i = 0; i < N; i++) if (turn(i) > .44 && turn((i - 1 + N) % N) <= .44) add(i, 'virage', 'virage');
  const low = i => !tr.T && tr.sy[i] < -.5 || tr.pipe[i] >= 1, gap = (a, b) => ((b.i - a.i + N) % N) * st, at = e => `(${Math.round(tr.sx[e.i])}, ${Math.round(tr.sz[e.i])})`;
  // [ce qu'on rencontre d'abord, ce qui vient ensuite, distance mini]
  const RULES = [['saut', 'in', 1100], ['out', 'saut', 900], ['loop', 'in', 500], ['out', 'loop', 700], ['saut', 'saut', 700], ['saut', 'loop', 900], ['loop', 'saut', 600], ['saut', 'virage', 800], ['virage', 'saut', 500], ['saut', 'butoir', 900], ['saut', 'eau', 700],
    ['pad', 'in', 300], ['caisse', 'in', 300], ['butoir', 'in', 400], ['eau', 'in', 400], ['arche', 'in', 200], ['cutB', 'in', 400], ['out', 'pad', 300], ['out', 'caisse', 300], ['out', 'butoir', 400], ['out', 'eau', 400], ['out', 'cutA', 150], ['out', 'arche', 200],
    ['caisse', 'butoir', 250], ['caisse', 'saut', 400], ['saut', 'caisse', 450], ['caisse', 'loop', 400], ['pad', 'loop', 400], ['pad', 'saut', 400]];
  const pb = []; for (const [a, b, d] of RULES) for (const x of ev) if (x.k === a) for (const y of ev) if (y.k === b && y !== x) { const g = gap(x, y); if (g < (x.name === 'saut du relief' && b === 'in' ? 300 : d) && low(x.i) === low(y.i)) pb.push(`${x.name} ${at(x)} puis ${y.name} ${at(y)} : ${Math.round(g)}, il en faut ${d}`); }
  // l'accueil : la voiture, l'appareil posé devant elle et celle qui attend au fond ont besoin d'un bout de piste à l'air libre et à plat
  { const q = HEROS[tr.index], i = Math.floor(q[0] * N) % N, W = d => ((i + Math.round(d / st)) % N + N) % N; for (let d = -620; d <= 420; d += st) if (tr.pipe[W(d)] > 0) { pb.push(`l'accueil est garé dans un tunnel ${at({ i })}`); break; } for (let d = -120; d <= 380; d += st) if (Math.abs(tr.sy[W(d)] - tr.sy[i]) > 25) { pb.push(`l'accueil est garé dans une côte ${at({ i })}`); break; } for (const e of ev) if ((e.k === 'saut' || e.k === 'loop') && gap({ i: W(-90) }, e) < 470) pb.push(`l'accueil est garé contre un ${e.name} ${at(e)}`); }
  bad += pb.length; const dry = tr.pipes.reduce((s, q) => s + q.len, 0), dug = tr.caves.reduce((s, q) => s + q.len, 0);
  console.log(`${pb.length ? '✗' : '✓'} ${tr.def.name.fr} : ${Math.round(tr.L)} de long, ${tr.ramps.length} tremplins, ${Math.round(dry)} de tuyau, ${Math.round(dug)} sous terre`); for (const p of pb) console.log('   ' + p);
  if (verbose) { ev.sort((a, b) => a.i - b.i); ev.forEach((e, k) => console.log(`   +${String(Math.round(gap(ev[(k - 1 + ev.length) % ev.length], e))).padStart(5)}  ${e.name} ${at(e)}`)); }
}
process.exit(bad ? 1 : 0);
