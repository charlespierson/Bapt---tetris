'use strict';
/* La météo. Elle change à chaque course et ne bouge plus pendant la course.
   sun, sky : force du soleil et du ciel ; gris : lumière qui vient de partout (nuages) ; hue, sunT : teintes ; cloud : part du ciel couverte, over : couleur des nuages, land : assombrissement de l'horizon ;
   fog : [début, fin], fogC : couleur de la brume, haze : [force, hauteur en degrés] sur le ciel ; snow, wet, frost, leaf : état du sol ; rain, flakes, fall : ce qui tombe ; lamp : phares ; spots : [sorte, nombre, rayon mini, maxi] ajoutés sur la piste. */
const METEO = {
  soleil: {},
  pluie: { sun: .3, sky: 1.2, gris: .9, hue: [.95, 1, 1.07], cloud: 1, over: [1, 1.04, 1.1], land: [.74, .78, .82], fog: [900, 13000], fogC: [.7, .74, .78], haze: [.62, 7], wet: .7, rain: .42, dark: .22, spots: ['water', 5, 46, 62] },
  orage: { sun: .1, sky: 1.12, gris: 1, hue: [.86, .96, 1.14], cloud: 1, over: [.68, .72, .8], land: [.52, .56, .62], fog: [320, 7600], fogC: [.5, .54, .6], haze: [.78, 9], wet: 1, rain: 1, lamp: .9, dark: .1, storm: true, spots: ['water', 9, 56, 84] },
  brouillard: { sun: .08, sky: .98, gris: .95, hue: [1, 1.01, 1.03], cloud: 1, over: [.95, .97, 1], land: [.8, .82, .84], fog: [80, 1350], fogC: [.75, .78, .8], haze: [1, 30], wet: .34, lamp: .85, dark: .12 },
  neige: { sun: .24, sky: .98, gris: .88, hue: [.95, 1, 1.08], cloud: 1, over: [1.06, 1.1, 1.16], land: [.8, .84, .9], fog: [420, 6200], fogC: [.79, .83, .88], haze: [.8, 9], snow: 1, flakes: 1, lamp: .25, dark: .2 },
  verglas: { sun: .7, sunT: [1.02, .94, .84], sky: .98, gris: .3, hue: [.9, 1, 1.15], cloud: .3, over: [1.1, 1.15, 1.22], land: [.92, .97, 1.04], fog: [1500, 16000], fogC: [.79, .87, .94], haze: [.6, 6], frost: 1, dark: .46, spots: ['ice', 9, 58, 92] },
  automne: { sun: .92, sunT: [1.07, .94, .74], sky: .92, gris: .25, hue: [1.06, 1, .9], cloud: .22, over: [1.16, 1.1, 1], land: [1, .96, .88], fog: [2300, 17000], fogC: [.88, .84, .76], haze: [.5, 6], leaf: 1, fall: 1, dark: .5 },
};
const METEO_LIST = Object.keys(METEO); for (const k of METEO_LIST) METEO[k] = Object.assign({ k, sun: 1, sky: 1, gris: 0, hue: [1, 1, 1], cloud: 0, haze: [0, 8], snow: 0, wet: 0, frost: 0, leaf: 0, rain: 0, flakes: 0, fall: 0, lamp: 0, dark: .58 }, METEO[k]);
/* k : le temps de la course en cours ; next : celui de la prochaine (en mode « surprise ») ; haz : flaques et plaques de glace du circuit. Les uniformes uT, uS et uDark sont partagés par les décors peints et leurs ombres. */
const WX = { k: 'soleil', w: METEO.soleil, next: null, set: 'auto', lamp: 0, haz: [], obst: [], t: 0, uT: { value: new THREE.Color(1, 1, 1) }, uS: { value: new THREE.Vector2(0, 0) }, uDark: { value: .58 }, amb: null, env: {}, drops: null, rings: null, leaves: null, kick: [], kickM: null, tube: null, bolt: 0, ready: false };

/* ---------- le choix ---------- */
/* Tirage au sort sans répéter les deux derniers temps. */
function wxRoll() { const past = [].concat(store('wxlast') || []).slice(-2), L = METEO_LIST.filter(k => !past.includes(k)); return L[Math.floor(Math.random() * L.length)]; }
function wxUse(k) { store('wxlast', [].concat(store('wxlast') || [], k).slice(-2)); }
/* Le temps de la prochaine course, selon le mode : ciel bleu en contre-la-montre (les records se comparent), imposé pour le défi du jour et pour chaque manche du championnat, sinon au choix ou au hasard. */
function wxPlan(mode, set) {
  if ((mode === 'arena' || mode === 'day') && mode === uiMode && THEMES[menuTrack()].salle) return 'soleil';      // dans une salle, pas de météo
  if (mode === 'time') return 'soleil'; if (mode === 'day') return METEO_LIST[seedOf('m' + dayKey()) % METEO_LIST.length];
  if (mode === 'cup' && cup) { const L = METEO_LIST.slice(), R = seeded(cup.w || (cup.w = 1 + Math.floor(Math.random() * 1e6), store('cup', cup), cup.w)); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L[(cup.r || 0) % L.length]; }
  if (METEO[set]) return set; return WX.next || (WX.next = wxRoll());
}
function seedOf(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h; }
/* Au départ d'une course : ce temps ne reviendra pas tout de suite, et le suivant est à tirer. */
function wxStart() { if (track.def.salle) return; wxUse(WX.k); WX.next = null; loadWxSounds(); }
const wxDue = () => wxPlan(uiMode, wxSet) !== WX.k;
/* Dessins des pictogrammes (24 × 24), pour le menu et l'affichage avant le départ. */
const METEO_SVG = { auto: 'M4 7h3.5l9 10H20M4 17h3.5l2.6-2.9M13.8 9.9 16.5 7H20M17.6 4.4 20.2 7l-2.6 2.600M17.600 14.400 20.200 17l-2.600 2.600', soleil: 'M12 7.800a4.200 4.200 0 1 0 0 8.400a4.200 4.200 0 1 0 0-8.400zM12 2.500v2.200M12 19.300v2.200M2.500 12h2.200M19.300 12h2.200M5.300 5.300l1.500 1.500M17.200 17.200l1.500 1.500M5.300 18.700l1.500-1.500M17.200 6.800l1.500-1.500',
  pluie: 'M7 14.500a4 4 0 0 1 .4-8 5.200 5.200 0 0 1 9.800 1.300 3.400 3.400 0 0 1-.4 6.700zM9.500 17.800l-.9 2.400M14.500 17.800l-.9 2.400', orage: 'M7 13a4 4 0 0 1 .4-8 5.200 5.200 0 0 1 9.800 1.300 3.400 3.400 0 0 1-.4 6.700M12.600 10.500l-2.800 4.700h3.700l-2.200 4.600M7.200 16l-1.300 3.500M17.600 16l-1.300 3.500', brouillard: 'M4 7.500h11M18 7.500h2M4 12h3M10 12h10M4 16.500h12M19 16.500h1',
  neige: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.800 4.300 12 6.300l2.200-2M9.800 19.700l2.200-2 2.200 2M4.300 10.600l2.800-.9-.6-2.900M19.700 13.400l-2.800.9.6 2.900M19.700 10.600l-2.800-.9.6-2.900M4.300 13.400l2.800.9-.6 2.900', verglas: 'M12 3l7 5.200v7.600L12 21l-7-5.200V8.200zM12 3v6.500M5 8.200l7 1.300 7-1.300M12 9.500 8.500 18.400M12 9.500l3.500 8.900', automne: 'M5 19.500c1-3 3-5.500 6.500-8M6.500 16.500C4.500 9 10 4.500 19.500 4.500c.4 9-4 15-11.600 13.200' };
/* Pendant le compte à rebours, sous les feux : le temps qu'il fait, en un mot. Rien par beau temps. */
const wxPaths = {};
function drawMeteo(c, V, y0) {
  const k = WX.k; if (k === 'soleil') return; const u = clamp(Math.min(V.h * .1, V.w * .075), 17, 48), name = T('wm_' + k); c.save(); c.font = `italic 900 ${Math.round(u)}px ${FONT}`; const w = Math.min(c.measureText(name).width, V.w * .7), z = u * 1.5 / 24, y = y0 + u * 1.05; c.restore();
  c.save(); c.translate(V.w / 2 - w / 2 - u * .95, y - u * .8 + (calm() ? 0 : Math.sin(performance.now() / 300) * u * .06)); c.scale(z, z); const P = wxPaths[k] || (wxPaths[k] = new Path2D(METEO_SVG[k])); trait(c, P, '#fff', 2.3); c.restore(); c.save(); c.translate(u * .9, 0); claque(c, V, name, y, u, '#fff', 1); c.restore();
}
/* Applique un temps au circuit i. S'il est déjà en place, il se rhabille tout de suite ; sinon il s'habillera en se construisant. */
function setMeteo(k, i) { if (!METEO[k] || THEMES[i === undefined ? trackIdx : i].salle) k = 'soleil'; const same = WX.k === k; WX.k = k; WX.w = METEO[k]; if (!same && WX.ready && worldGroup && (i === undefined || i === track.index)) { wxDress(track); wxSky(track); } loadWxSounds(); }

/* ---------- lumière, ciel, matières ---------- */
const WXIM = { im: null, ask: false };
function wxSkyImage() { if (WXIM.ask) return; WXIM.ask = true; const im = new Image(), free = hold(); im.onerror = free; im.onload = () => { free(); WXIM.im = im; const t = new THREE.Texture(im); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; SKYU.uOver.value = t; if (WX.ready) wxSky(track); }; im.src = 'assets/meteo/ciel.webp'; }
/* Ciel, brume et reflets. Rappelée quand une image du décor arrive. */
function wxSky(tr) {
  const w = WX.w, i = tr.index; if (w.cloud > 0 || w.rain) wxSkyImage(); const F = w.fogC ? _c.setRGB(...w.fogC) : TEX.sky[i] ? _c.copy(FOGC[i]) : _c.set(tr.def.theme.sky);
  scene.fog.color.copy(F); SKYU.uFogC.value.copy(F); const far = gstate === 'menu' && w.k === 'brouillard' ? 1.9 : 1; scene.fog.near = (w.fog ? w.fog[0] : 4500) * far; scene.fog.far = (w.fog ? w.fog[1] : 26000) * far;
  SKYU.uGris.value = SKYU.uOver.value ? w.cloud : 0; if (w.over) SKYU.uSkyT.value.setRGB(...w.over); SKYU.uLand.value.set(...(w.land || [1, 1, 1]), w.snow - w.leaf); SKYU.uHaze.value.set(w.haze[0], w.haze[1]);
  if (w.cloud < .5 || !WXIM.im) { setCarEnv(i); return; }
  // les carrosseries reflètent les nuages
  if (!WX.env[w.k]) { const c = canvasTex(512, 256, (x, W, H) => { x.drawImage(WXIM.im, 0, 0, W, H / 2); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${w.over.map(v => Math.round(Math.min(1, v) * 255)).join()})`; x.fillRect(0, 0, W, H / 2); x.globalCompositeOperation = 'source-over'; const g = x.createLinearGradient(0, H / 2, 0, H); if (w.snow) { g.addColorStop(0, '#c3cad3'); g.addColorStop(1, '#aab2bd'); } else { g.addColorStop(0, w.storm ? '#3c4148' : '#6d7274'); g.addColorStop(1, w.storm ? '#23262b' : '#484a49'); } x.fillStyle = g; x.fillRect(0, H / 2, W, H / 2); }); if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer); const t = envData(c.image); WX.env[w.k] = pmrem.fromEquirectangular(t); t.dispose(); c.dispose(); }
  envI = i; scene.environment = WX.env[w.k].texture;
}
/* Habille le circuit : lumière, état du sol, flaques ou glace, feuilles mortes. */
function wxDress(tr) {
  const w = WX.w; WX.ready = true; WX.lamp = Math.max(w.lamp || 0, tr.def.lamp || 0); WX.bolt = 0; WX.t = 0; setSun(tr.def.theme, tr.index); if (!WX.amb) { WX.amb = new THREE.AmbientLight(0x000000, 1); scene.add(WX.amb); } const dry = tr.arena ? .8 : 1; WX.amb.color.setRGB(w.snow * dry, w.wet * dry, w.frost ? w.frost * dry : -w.leaf);
  const b = w.sun * .42 + w.sky * .58, g = w.gris * .5; WX.uT.value.setRGB(...w.hue.map((h, q) => Math.pow(clamp(b, .2, 1), .62) * (1 + (h - 1) * .7) * (w.sunT ? 1 + (w.sunT[q] - 1) * .5 : 1))); WX.uS.value.set(w.snow + .42 * w.frost, w.leaf); WX.uDark.value = w.dark; PIPES.sky.value.setRGB(...w.hue.map(h => clamp(b, .2, 1) * h)).multiply(_c.setRGB(.86 + .14 * g, .95, 1.06));
  if (WX.group) { WX.group.parent && WX.group.parent.remove(WX.group); disposeGroup(WX.group); } WX.group = new THREE.Group(); worldGroup.add(WX.group); const late = LATE[w.k] || 0, S = w.spots && !tr.arena ? wxSpots(tr, [w.spots[0], w.spots[1] + late, w.spots[2], w.spots[3]]) : []; { const e = late ? Math.max(2, Math.round(S.length / late)) : 0; let n = 0; S.forEach((h, k) => { h.t0 = e && k % e === 1 ? 14 + 20 * n++ : 0; }); }      // certaines flaques n'apparaissent qu'au fil de la course
  WX.pools = []; WX.haz = tr.hazards.concat(S); WX.obst = tr.obst.concat(S.map(h => ({ i: h.i, lat: h.lat }))); for (const h of S) { h.rM = h.r; h.mesh = makePuddle(h, tr); WX.group.add(h.mesh); if (h.kind === 'water') { h.aP0 = h.mesh.geometry.attributes.aP.array.slice(); WX.pools.push(h); } }
  buildBanks(tr); if (w.leaf) wxLitter(tr); WX.kick.length = 0; WX.kickM = null; wxFall(tr);
}
/* Où poser flaques et plaques de glace : sur du plat, loin des sauts, des tuyaux et des autres obstacles, d'un côté ou de l'autre pour qu'on puisse passer à côté. Toujours aux mêmes places pour un circuit : tous les téléphones en ligne voient la même piste. */
function wxSpots(tr, [kind, n, r0, r1]) {
  const R = seeded(4200 + tr.index * 17 + n), L = [], N = tr.N, step = tr.L / N; let was = -1; for (let t = 0; t < n * 60; t++) {      // un tour de piste découpé en n secteurs : au plus un par secteur
    const sec = Math.floor(t / 60); if (sec === was) continue; const i = Math.floor((sec + R()) / n * N) % N, r = r0 + R() * (r1 - r0), lim = tr.rd[i] - r * .75, lat = (R() < .5 ? -1 : 1) * (30 + R() * Math.max(0, lim - 30)); if ((tr.T ? Math.abs(tr.sy[(i + 26) % N] - tr.sy[(i - 26 + N) % N]) > 12 : Math.abs(tr.sy[i]) > 1) || tr.surf[i] !== SURF.dirt && tr.def.deco === 'park' || i < 40 || i > N - 60) continue; let ok = true;
    for (let k = -26; k <= 26 && ok; k += 2) { const q = (i + k + N) % N; if (tr.pipe[q] > 0 || tr.open[q] || tr.lip[q] || (!tr.T && Math.abs(tr.sy[q]) > 1)) ok = false; } const x = tr.sx[i] - tr.tz[i] * lat, z = tr.sz[i] + tr.tx[i] * lat; if (!ok || onStreet(tr, x, z) || (tr.tide && z > tr.tide.high - 160)) continue;
    const far = (o, d) => Math.hypot(o.x - x, o.z - z) > d; if (!tr.ramps.every(o => far(o, 330)) || !tr.loops.every(o => far(o, 420)) || !tr.bumpers.every(o => far(o, 200)) || !tr.hazards.every(o => far(o, 340)) || !tr.pads.every(o => far(o, 190)) || !L.every(o => far(o, 380)) || !tr.arches.every(o => far(o, 170)) || tr.cuts.some(c => { for (let j = 0; j < c.M; j += 3) if (Math.hypot(c.sx[j] - x, c.sz[j] - z) < c.half + r + 20) return true; return false; })) continue;
    was = sec; L.push({ kind, i, lat, x, z, y: groundY(tr, x, z, i), a: Math.atan2(tr.tz[i], tr.tx[i]), r });
  } return L;
}

/* ---------- ce qui tombe du ciel ----------
   Tout est calculé par la carte graphique : un nuage de gouttes (ou de flocons, ou de feuilles) entoure chaque caméra et se referme sur lui-même. Rien ne tombe dans les tuyaux. */
const FALL_VS = `uniform vec3 uEye, uBox, uVel, uCam; uniform float uT, uSize, uExpo, uSway; uniform vec4 uTube[30], uCave; uniform vec2 uCaveL; attribute vec4 aS; varying vec2 vC; varying float vA;
#define TAU 6.2831853
float shelter(vec3 p) { for (int i = 0; i < 30; i++) { if (uTube[i].z <= 0.0) break; vec2 e = p.xz - uTube[i].xy; if (dot(e, e) < uTube[i].z && p.y < uTube[i].w) return 0.0; } if (uCaveL.x > 0.0 && p.y < uCaveL.y) { vec2 e = p.xz - uCave.xy; float s = dot(e, uCave.zw); if (s > 0.0 && s < uCaveL.x && abs(dot(e, vec2(-uCave.w, uCave.z))) < 1400.0) return 0.0; } return 1.0; }
`;
const RAIN_VS = FALL_VS + `void main() {
  vec3 v = uVel * (0.82 + 0.36 * aS.w), q = aS.xyz * uBox + v * uT; q.xz += uSway * vec2(sin(uT * (0.7 + aS.w) + aS.x * 40.0), cos(uT * (0.6 + aS.y) + aS.z * 40.0)); vec3 p = mod(q - uEye, uBox) - uBox * 0.5 + uEye, o = p - uEye;
  vec4 a = viewMatrix * vec4(p, 1.0); vec3 d = mat3(viewMatrix) * ((uCam - v) * uExpo); float l = length(a.xyz), w = uSize * (0.6 + 0.8 * aS.w), wide = max(w, l * 0.00085); vec3 s = normalize(cross(d + vec3(1e-3), a.xyz)), u = normalize(d);
  vC = position.xy; vA = smoothstep(26.0, 120.0, l) * (1.0 - smoothstep(0.36, 0.5, length(o.xz) / uBox.x)) * shelter(p) * w / wide; a.xyz += d * position.y * 0.5 + (s * position.x + u * position.y) * wide; gl_Position = vA < 0.004 || a.z > -8.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * a;
}`;
const RAIN_FS = 'uniform vec4 uCol; varying vec2 vC; varying float vA;\nvoid main() { float a = (1.0 - smoothstep(0.15, 1.0, length(vC))) * vA * uCol.a; if (a < 0.004) discard; gl_FragColor = vec4(uCol.rgb, a); }';
/* Impacts de la pluie : de petites couronnes qui s'ouvrent au ras du sol. */
const RING_VS = FALL_VS + `uniform vec3 uSol;      // le sol sous la caméra : hauteur et pente
void main() {
  float c = uT * 2.6 + aS.w * 9.0, k = floor(c), f = c - k; vec2 h = fract(aS.xy * 7.3 + vec2(k * 0.618, k * 0.414)); vec3 p = vec3(0.0); p.xz = mod(h * uBox.xz - uEye.xz, uBox.xz) - uBox.xz * 0.5 + uEye.xz; p.y = uSol.x + 1.8 + dot(p.xz - uEye.xz, uSol.yz); vec4 a = viewMatrix * vec4(p, 1.0); float l = length(a.xyz);
  vC = position.xy; vA = (1.0 - f) * (1.0 - smoothstep(0.3, 0.5, length(p.xz - uEye.xz) / uBox.x)) * shelter(p); p.xz += position.xy * (1.5 + 6.0 * f); gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const RING_FS = 'uniform vec4 uCol; varying vec2 vC; varying float vA;\nvoid main() { float d = length(vC), a = smoothstep(0.62, 0.84, d) * (1.0 - smoothstep(0.86, 1.0, d)) * vA * uCol.a; if (a < 0.01) discard; gl_FragColor = vec4(uCol.rgb, a); }';
const LEAF_VS = FALL_VS.replace('varying vec2 vC;', 'varying vec2 vC; varying vec3 vK;') + `void main() {
  vec3 v = uVel * (0.7 + 0.6 * aS.w), q = aS.xyz * uBox + v * uT; q.xz += uSway * vec2(sin(uT * (0.7 + aS.w) + aS.x * 40.0), cos(uT * (0.6 + aS.y) + aS.z * 40.0)); vec3 p = mod(q - uEye, uBox) - uBox * 0.5 + uEye;
  float a1 = uT * (1.4 + 2.0 * aS.x) + aS.y * 60.0, a2 = uT * (0.9 + 1.7 * aS.z) + aS.w * 60.0; vec3 X = vec3(cos(a1), 0.0, sin(a1)), Y = vec3(-sin(a1) * sin(a2), cos(a2), cos(a1) * sin(a2)); p += (X * position.x + Y * position.y) * uSize * (0.7 + 0.6 * aS.x); vec4 m = viewMatrix * vec4(p, 1.0);
  float c = aS.w < 0.5 ? 0.0 : 1.0; vC = vec2(c, 1.0) * 0.25 + vec2(0.0, 0.25) + (position.xy * 0.485 + 0.5) * 0.25; vK = mix(vec3(0.98, 0.72, 0.22), vec3(0.86, 0.36, 0.12), aS.z) * (0.75 + 0.35 * abs(cos(a2))); vA = smoothstep(60.0, 150.0, -m.z) * (1.0 - smoothstep(0.38, 0.5, length((p - uEye).xz) / uBox.x)) * shelter(p); gl_Position = vA < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * m;
}`;
const LEAF_FS = 'uniform sampler2D map; varying vec2 vC; varying vec3 vK; varying float vA;\nvoid main() { vec4 t = texture2D(map, vC); if (t.a * vA < 0.35) discard; gl_FragColor = vec4(mix(t.rgb, dot(t.rgb, vec3(0.33)) * vK * 2.0, 0.75), 1.0); }';
function fallMesh(vs, fs, n, u, o) {
  const g = new THREE.InstancedBufferGeometry(), R = seeded(99 + n), S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = R(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n;
  const U = { uEye: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uSize: { value: 1 }, uExpo: { value: 0 }, uSway: { value: 0 }, uCol: { value: new THREE.Vector4(1, 1, 1, 1) }, uTube: { value: WX.tube }, uCave: { value: WX.cave }, uCaveL: { value: WX.caveL } }; for (const k in u) { const v = u[k]; if (Array.isArray(v)) U[k].value.set(...v); else U[k] = { value: v }; }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide }, o))); m.frustumCulled = false; m.renderOrder = 8; m.userData.n = n; m.userData.own = true; return m;
}
function wxFall(tr) {
  const w = WX.w; WX.tube = Array.from({ length: 30 }, () => new THREE.Vector4(0, 0, 0, 0)); let n = 0; const tot = tr.pipes.reduce((a, q) => a + q.len, 0); for (const q of tr.pipes) { const m = Math.max(2, Math.floor(30 * q.len / tot)), gap = q.len / (m - 1); for (let k = 0; k < m && n < 30; k++) { const i = (q.i0 + Math.round(k / (m - 1) * q.n)) % tr.N, R = Math.max(tr.pr[i] + 40, gap * .62); WX.tube[n++].set(tr.sx[i], tr.sz[i], R * R, tr.sy[i] + tr.pr[i] * 2 + 24); } }
  WX.cave = new THREE.Vector4(); WX.caveL = new THREE.Vector2(); if (tr.caves.length) { const q = tr.caves[0], A = caveAxis(tr, q); WX.cave.set(A.x, A.z, A.tx, A.tz); WX.caveL.set(q.len, -8); }
  WX.drops = WX.rings = WX.leaves = null; const add = m => { WX.group.add(m); return m; };
  if (w.rain) { const d = w.storm ? 1 : .55; WX.drops = add(fallMesh(RAIN_VS, RAIN_FS, Math.round(1900 * w.rain), { uBox: [1300, 760, 1300], uVel: w.storm ? [-330, -1750, 140] : [-90, -1400, 60], uSize: .85, uExpo: 1 / 52, uCol: w.storm ? [.74, .8, .88, .5] : [.86, .91, .96, .42] })); WX.rings = add(fallMesh(RING_VS, RING_FS, Math.round(700 * w.rain), { uBox: [1100, 1, 1100], uCol: [.86, .92, .97, .22 * d + .06], uSol: new THREE.Vector3() }, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); WX.rings.renderOrder = 3; }
  if (w.flakes) WX.drops = add(fallMesh(RAIN_VS, RAIN_FS, 2300, { uBox: [1500, 800, 1500], uVel: [-90, -190, 50], uSize: 2.5, uExpo: 1 / 90, uSway: 26, uCol: [.97, .98, 1, .92] }));
  if (w.fall) { const U = { uBox: [1700, 620, 1700], uVel: [-110, -82, 50], uSize: 11, uSway: 46, map: blankTex('rgba(0,0,0,0)') }; const m = WX.leaves = add(fallMesh(LEAF_VS, LEAF_FS, 120, U, { transparent: false, depthWrite: true })); onMat('bits.webp', im => { const t = new THREE.Texture(im); t.needsUpdate = true; m.material.uniforms.map.value = t; }); }
}
/* Juste avant de dessiner une vue : le nuage se place devant sa caméra, et les traits s'inclinent avec la vitesse. */
const _wf = new THREE.Vector3();
function wxView(V) {
  if (!WX.drops && !WX.leaves) return; const p = V.cam.position, gap = lifeT - (V.wxT || 0), W = V.wxV || (V.wxV = new THREE.Vector3()); if (V.wxP && gap > .001 && gap < .2 && V.wxP.distanceTo(p) < 400) W.lerp(_wf.copy(p).sub(V.wxP).divideScalar(gap), .4); else if (!V.wxP || gap < 0 || gap > .2) W.set(0, 0, 0); (V.wxP || (V.wxP = new THREE.Vector3())).copy(p); V.wxT = lifeT; V.cam.getWorldDirection(_wf); _wf.y = 0; if (_wf.lengthSq() > .001) _wf.normalize();
  for (const m of [WX.drops, WX.rings, WX.leaves]) { if (!m) continue; const U = m.material.uniforms, b = U.uBox.value; U.uEye.value.copy(p).addScaledVector(_wf, b.x * .34); U.uEye.value.y += m === WX.rings ? 0 : b.y * .2; U.uCam.value.copy(W); U.uT.value = WX.t; if (m === WX.rings && track.T) { const e = U.uEye.value; U.uSol.value.set(landY(track, e.x, e.z), LG.x, LG.z); } m.geometry.instanceCount = (p.y < -40 && caveShade(track, p.x, p.z, p.y) < .75) || (track.T && track.pipes.length && pipeShade(track, p.x, p.z, p.y) < .4) ? 0 : Math.round(m.userData.n * (carLite ? .5 : 1) * (views.length > 1 ? .7 : 1)); }
}

/* ---------- feuilles mortes ---------- */
const LEAFC = [0xe2a13a, 0xd9772c, 0xc6532a, 0xe8c04c, 0xa9672f, 0xb98a3c];
const leafCell = (R, c) => { const k = (c === undefined ? R() < .5 : c) ? 5 : 4; return [(k % 4) / 4 + .004, 1 - (Math.floor(k / 4) + 1) / 4 + .004, .242, .242]; };
/* Le tapis de feuilles : épais au bord, en traînées sur la piste. */
function wxLitter(tr) {
  if (tr.arena) return; buildBitsMat(); const n = 2100, R = seeded(6100 + tr.index), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cell = new Float32Array(n * 4), M = new THREE.InstancedMesh(g, matCache.bitsM, n); let k = 0, heap = [0, 0, 0];
  for (let t = 0; t < n * 6 && k < n; t++) {
    if (t % 22 === 0) heap = [Math.floor(R() * tr.N), (R() < .5 ? -1 : 1) * (R() < .34 ? R() * .9 : 1 + R() * .5), 40 + R() * 90]; const i = (heap[0] + Math.round((R() - .5) * 14) + tr.N) % tr.N; if (tr.pipe[i] > 0 || (!tr.T && tr.sy[i] > 200) || tr.sy[i] < -.5) continue; const lat = tr.half[i] * heap[1] + (R() + R() - 1) * heap[2] * .8, x = tr.sx[i] - tr.tz[i] * lat + (R() - .5) * 50, z = tr.sz[i] + tr.tx[i] * lat + (R() - .5) * 50, on = Math.abs(lat) < tr.half[i] - 8; if (tr.tide && z > tr.tide.high - 90) continue; if (!on && ((!tr.T && tr.sy[i] > 1) || !openGround(tr, x, z, 6))) continue;
    const d = 15 + R() * 13; cell.set(leafCell(R), k * 4); M.setMatrixAt(k, _m.compose(_p.set(x, (on ? groundY(tr, x, z, i) : soilY(tr, x, z)) + 2.3 + R() * 1.6, z), _q.setFromEuler(_e.set((R() - .5) * .5, R() * TAU, (R() - .5) * .5)), _s.set(d, 1, d))); M.setColorAt(k, _c.set(LEAFC[Math.floor(R() * LEAFC.length)]).multiplyScalar(1.1 + R() * .5)); k++;
  }
  M.count = k; g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); M.frustumCulled = false; M.receiveShadow = true; M.renderOrder = 1; M.userData.own = true; WX.group.add(M);
}
/* Les feuilles soulevées par les voitures : elles tourbillonnent derrière, retombent et s'effacent. */
function kickLeaves(c, n, sp) {
  if (!WX.kickM) { buildBitsMat(); const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cell = new Float32Array(110 * 4), R = seeded(12); for (let i = 0; i < 110; i++) cell.set(leafCell(R), i * 4); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); const M = WX.kickM = new THREE.InstancedMesh(g, matCache.bitsM, 110); for (let i = 0; i < 110; i++) M.setColorAt(i, _c.set(LEAFC[i % LEAFC.length]).multiplyScalar(1.4)); M.count = 0; M.frustumCulled = false; M.userData.own = true; WX.group.add(M); }
  const ca = Math.cos(c.a), sa = Math.sin(c.a); for (let k = 0; k < n; k++) { if (WX.kick.length >= 110) WX.kick.shift(); const s = Math.random() < .5 ? -1 : 1, u = -34 - Math.random() * 30, v = rnd(40); WX.kick.push({ x: c.x + ca * u - sa * (v + 22 * s), y: c.gy + 5, z: c.z + sa * u + ca * (v + 22 * s), g: c.gy, vx: c.vx * .42 - sa * s * 90 + rnd(110), vy: 90 + Math.random() * 190 + sp * .1, vz: c.vz * .42 + ca * s * 90 + rnd(110), r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [rnd(14), rnd(9), rnd(14)], t: 3 + Math.random() * 2, d: 15 + Math.random() * 12 }); }
}
function stepLeaves(dt) {
  const M = WX.kickM; if (!M) return; let n = 0; for (let k = WX.kick.length - 1; k >= 0; k--) { const f = WX.kick[k]; f.t -= dt; if (f.t <= 0) { WX.kick.splice(k, 1); continue; } const e = Math.exp(-1.9 * dt); f.vx *= e; f.vz *= e; f.vy = Math.max(f.vy - 420 * dt, -95); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < f.g + 2.6) { f.y = f.g + 2.6; f.vx *= .8; f.vz *= .8; f.w = [0, 0, 0]; f.r[0] *= .8; f.r[2] *= .8; } else for (let q = 0; q < 3; q++) f.r[q] += f.w[q] * dt; }
  for (const f of WX.kick) { const d = f.d * Math.min(1, f.t * 1.6); M.setMatrixAt(n++, _m.compose(_p.set(f.x, f.y, f.z), _q.setFromEuler(_e.set(f.r[0], f.r[1], f.r[2])), _s.set(d, 1, d))); } M.count = n; M.instanceMatrix.needsUpdate = true;
}

/* ---------- à chaque image ---------- */
function syncWx(tr, dt) {
  WX.t += dt; const w = WX.w; stepLeaves(dt); syncEau(tr, dt);
  if (w.storm) {                                   // éclairs : de loin en loin, une lueur dans les nuages, puis le tonnerre
    const k = Math.floor(lifeT / 9), h = Math.sin(k * 127.1 + tr.index) * 43758.5453, r = h - Math.floor(h), at = k * 9 + 1 + r * 6, u = lifeT - at, on = r > .28 && u > 0 && u < .55 && !calm(); const f = on ? Math.max(Math.exp(-u * 16), .7 * Math.exp(-Math.abs(u - .2) * 22)) : 0; SKYU.uFlash.value = f * .75; skyLight.intensity = (tr.def.theme.fill || 1) * (1 + f * 1.7);
    if (r > .28 && u > 0 && WX.bolt !== k) { WX.bolt = k; if (gstate !== 'menu') wxShout('tonnerre', .5 + .4 * r, .86 + .22 * r, .5 + r * 1.6); }
  } else if (SKYU.uFlash.value) { SKYU.uFlash.value = 0; skyLight.intensity = tr.def.theme.fill || 1; }
}
/* Neige, feuilles et route mouillée projetées par les roues. */
function wxWheels(c, sp, dt, fx, fz) {
  const w = WX.w; if (c.air || sp < 170 || (!c.cut && (track.pipe[c.prog] > 0 || track.cave[c.prog]))) return; const k = Math.min(1, sp / 700);
  if (w.leaf && Math.random() < dt * (7 + 16 * (c.off > .4 ? 1 : 0) + 12 * Math.min(1, c.slip / 200)) * k) kickLeaves(c, 1 + (Math.random() * 2.4 | 0), sp);
  if (w.snow && Math.random() < dt * 34 * k) { const s = Math.random() < .5 ? -1 : 1; clod(c.x - fx * 34 - fz * 27 * s, c.gy + 5, c.z - fz * 34 + fx * 27 * s, c.vx * .3 + rnd(80), 90 + Math.random() * 170 * k, c.vz * .3 + rnd(80), 1.5 + Math.random() * 2.4, .5, 0xf1f5fb, 700); if (Math.random() < .5) puff(c.x - fx * 40 - fz * 26 * s, c.gy + 7, c.z - fz * 40 + fx * 26 * s, 0xf4f7fc, 1, 40, 8 + 8 * k, .55, 60, -10, .3); }
  if (w.wet > .6) wetWheels(c, sp, dt, fx, fz, k);
}

/* ---------- sons ---------- */
const WXS = { ask: false, ok: false, bed: null, bk: '' };
function loadWxSounds() {
  if (WXS.ask || !actx) return; WXS.ask = true; const s = document.createElement('script'); s.src = 'js/gens/meteo.js'; s.onerror = () => s.remove();
  s.onload = () => { s.remove(); const L = Object.keys(METEO_MP3); let left = L.length; for (const k of L) { const b = atob(METEO_MP3[k]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); delete METEO_MP3[k]; const end = () => { if (!--left) WXS.ok = true; }; actx.decodeAudioData(a.buffer, B => { SND['m_' + k] = k === 'pluie' || k === 'averse' ? seamless(B) : B; end(); }, end); } }; document.head.appendChild(s);
}
function wxShout(name, vol, rate, delay) { const B = SND['m_' + name]; if (!audible() || !B) return false; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = B; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); g.connect(masterGain); s.start(actx.currentTime + (delay || 0)); return true; }
/* Le fond : la pluie, étouffée quand on passe dans un tuyau. live : une course se joue. */
function wxBed(live) {
  if (!actx || !WXS.ok) return; const w = WX.w, k = w.storm ? 'averse' : w.rain ? 'pluie' : '', t = actx.currentTime; if (WXS.bk !== k) { if (WXS.bed) { const b = WXS.bed; b.g.setTargetAtTime(0, t, .3); setTimeout(() => { try { b.s.stop(); } catch (e) {} }, 1500); } WXS.bed = null; WXS.bk = k; if (k) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 16000; f.connect(masterGain); WXS.bed = loopOf(SND['m_' + k], f, 0); WXS.bed.f = f.frequency; } }
  if (!WXS.bed) return; let s = 1; for (const c of cars) if (c.human) s = Math.min(s, c.shade === undefined ? 1 : c.shade); WXS.bed.g.setTargetAtTime(live ? (w.storm ? .62 : .5) * (.35 + .65 * s) : 0, t, .25); WXS.bed.f.setTargetAtTime(500 + 15500 * s * s, t, .15);
}
