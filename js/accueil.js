'use strict';
/* L'accueil : la voiture du joueur, garée au bord du circuit choisi, dans son vrai décor, pendant que les autres passent à fond derrière elle.
   Pour chaque circuit : où elle est garée (part du tour, bord : 1 à droite de la piste, -1 à gauche, retrait depuis le bord) et de quel côté on la regarde (angle par rapport au sens de la piste). */
const HEROS = [[.15, 1, 62, 0], [.075, 1, 62, 0], [.035, -1, 62, 0], [.075, -1, 62, 0], [.025, -1, 62, 0], [.3, 1, 40, 0], [.187, -1, 62, 0]];
const HERO = { on: false, az: 0, side: 1, x: 0, y: 0, z: 0, t: 0, fx: .5, fy: .5, fw: 1, fh: 1 };
function parkHero() {
  const c = cars[0], tr = track, [f, side, inn, az] = HEROS[trackIdx] || [.45, -1, 62, 0], i = Math.floor(f * tr.N) % tr.N, w = tr.half[i] - inn, tx = tr.tx[i], tz = tr.tz[i]; if (!c) return;
  c.parked = true; c.x = tr.sx[i] - tz * w * side; c.z = tr.sz[i] + tx * w * side; c.y = c.gy = tr.sy[i]; c.gy0 = null; c.vx = c.vz = c.vy = 0; c.prog = i; HERO.az = Math.atan2(tz, tx) + az * Math.PI / 180; c.a = HERO.az + side * -.62; c.hand = c.drift = 0; HERO.on = true; HERO.side = side; HERO.x = c.x; HERO.y = c.y; HERO.z = c.z; eggPark();
}
/* L'appareil est posé au ras du sol devant la voiture ; il va et vient doucement. fx, fy, fw, fh : la partie de l'écran que le menu laisse libre. */
function heroCamera(V, dt) {
  const H = HERO, cam = V.cam; heroFree(V, dt); eggStep(dt); heroClear(dt); H.t += dt; const a = H.az + (calm() ? 0 : .13 * Math.sin(H.t * .22)), D = 330, up = 50 + (calm() ? 0 : 7 * Math.sin(H.t * .17 + 1)), wide = V.w / V.h, p = 122 / D / Math.max(120, Math.min(H.fw * V.w * .86, H.fh * V.h * 1.5));
  cam.fov = 2 * Math.atan(clamp(V.h * p / 2, .12, .85)) * 180 / Math.PI; cam.aspect = wide; cam.setViewOffset(V.w, V.h, V.w * (.5 - H.fx), V.h * (.5 - H.fy), V.w, V.h); cam.up.set(0, 1, 0);
  cam.position.set(H.x + Math.cos(a) * D, H.y + up, H.z + Math.sin(a) * D); cam.lookAt(H.x, H.y + 24, H.z); V.fx = H.x; V.fy = H.y; V.fz = H.z; V.sb = 420; V.focus = [D - 90, D + 190, .8, .8]; V.blur = 0; V.lens = 1.3;
}
/* Rien ne reste devant l'image : un ballon ou un cône poussé par les autres roule vers le milieu de la piste, les autres voitures contournent la nôtre, et les débris s'effacent vite. */
function heroClear(dt) {
  const H = HERO, ca = Math.cos(H.az), sa = Math.sin(H.az); if (!H.on) return; for (const p of props) { const x = p.x - H.x, z = p.z - H.z, u = x * ca + z * sa, l = (z * ca - x * sa) * H.side; if (!p.alive || u < -70 || u > 450 || l > p.r + 95 || l < -p.r - 95) continue; p.x += sa * H.side * 420 * dt; p.z -= ca * H.side * 420 * dt; }
  for (const c of cars) { if (c.parked || c.dead > 0 || c.out || c.loop || c.tube) continue; const x = c.x - H.x, z = c.z - H.z, d = Math.hypot(x, z) || 1; if (d < 125) { c.x += x / d * (125 - d); c.z += z / d * (125 - d); }
    if (!track.arena) continue; const u = x * ca + z * sa, l = (z * ca - x * sa) * H.side; if (u < -90 || u > 430 || l < -210 || l > 400) continue;      // dans une arène, elles roulent partout : on les écarte vers le milieu, en tournant leur course
    const k = l > -150 ? 1 : .35, ix = sa * H.side, iz = -ca * H.side, v = c.vx * ix + c.vz * iz, want = 340 * k; if (v < want) { const q = Math.min(want - v, 2600 * dt); c.vx += ix * q; c.vz += iz * q; } c.a += clamp(wrapPi(Math.atan2(iz, ix) - c.a), -1, 1) * 5 * dt * k; if (l > -150) { c.x += ix * 170 * dt; c.z += iz * 170 * dt; } }
  for (let i = debris.length - 1; i >= 0; i--) { const b = debris[i], o = b.o.position, x = o.x - H.x, z = o.z - H.z, u = x * ca + z * sa; if (b.age > .45 && u > -60 && u < 400 && Math.abs(z * ca - x * sa) < 190) { dynGroup.remove(b.o); debris.splice(i, 1); } }
}
/* ---------- la surprise ----------
   Tout au fond de l'accueil, une voiture inconnue est garée. Rien ne le dit : il faut la voir, et la toucher. Elle demande alors son code ; ensuite, la toucher change de voiture (celle qu'on ne conduit pas attend au fond).
   EGGS : pour chaque circuit, où elle est garée par rapport à la voiture du joueur, téléphone debout puis couché : recul (en s'éloignant de l'appareil), décalage vers la gauche de l'image, posée sur des caisses (1) ou par terre (0). */
const EGGS = [[420, 60, 1, 560, 110, 1], [420, 30, 1, 420, 110, 1], [420, 60, 1, 560, 110, 1], [420, 60, 1, 560, 90, 1], [420, 30, 1, 420, 110, 1], [300, -90, 1, 600, -160, 0], [420, -75, 1, 420, 110, 1], [420, -30, 1, 600, -165, 0], [420, -30, 1, 600, -165, 0]];
const EGG = { v: null, box: null, on: false, x: 0, y: 0, z: 0, a: 0, t: 0, i: 0, lat: 0, wide: false }, EGG_C = 37, _eg = new THREE.Vector3();
function eggPark() {
  const E = EGG, W = E.wide = CW > CH, q = EGGS[trackIdx] || EGGS[0], u = q[W ? 3 : 0], l = q[W ? 4 : 1], up = q[W ? 5 : 2], ca = Math.cos(HERO.az), sa = Math.sin(HERO.az); E.x = HERO.x - ca * u - sa * l; E.z = HERO.z - sa * u + ca * l; const k = trackHit(track, E.x, E.z), i = E.i = k.mi, y = groundY(track, E.x, E.z, i); E.lat = track.arena ? 0 : (E.z - track.sz[i]) * track.tx[i] - (E.x - track.sx[i]) * track.tz[i]; E.y = y + (up ? EGG_C : 0); E.a = HERO.az - .8; E.on = true;
  if (!E.v) { if (!CARART.body) return; E.v = makeCarVis(0); attachCarModel(E.v); if (carLite) E.v.modelMat.normalMap = E.v.wheelMat.normalMap = null; } eggDress(); E.v.root.position.set(E.x, E.y, E.z); E.v.root.rotation.set(0, -E.a, 0); dynGroup.add(E.v.root);
  if (E.box) { dynGroup.remove(E.box); E.box = null; } if (!up) return;
  const B = E.box = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = makePropVis('crate'); m.scale.setScalar(EGG_C / 33 * .995); m.position.set((i % 3 - 1) * (EGG_C + 1), 0, (i < 3 ? -.5 : .5) * (EGG_C + 1)); m.rotation.y = (i * 7 % 4) * Math.PI / 2 + (i % 2 ? .02 : -.02); B.add(m); } B.position.set(E.x, y, E.z); B.rotation.y = -E.a; dynGroup.add(B);
}
/* Au fond attend celle qu'on ne conduit pas. */
function eggDress() { if (EGG.v) dress(EGG.v, SEC.on ? shopLook() : secLook(), SEC.on ? atelier.on.paint : PAINTS.length - 1); }
function eggStep(dt) { const E = EGG; if (!E.on) return; if (!E.v || E.wide !== CW > CH) return eggPark(); E.t += dt; for (const c of cars) if (!c.parked) { const x = c.x - E.x, z = c.z - E.z, d = Math.hypot(x, z) || 1; if (d < 98) { c.x += x / d * (98 - d); c.z += z / d * (98 - d); } } if (E.v.glow) glowCar(E.v, null, E.t); }
/* Le doigt est-il sur elle ? On accepte un peu à côté : elle est petite. */
function eggHit(x, y) {
  const E = EGG, V = views[0]; if (!E.on || !E.v || !V || V.p >= 0 || $('home').hidden) return false; const at = (dy, s) => { _eg.set(E.x + Math.sin(HERO.az) * s, E.y + dy, E.z - Math.cos(HERO.az) * s).project(V.cam); return [(_eg.x + 1) / 2 * V.w, (1 - _eg.y) / 2 * V.h]; }, a = at(18, 0), b = at(18, 50), r = Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.15);
  return _eg.z < 1 && Math.abs(x - a[0]) < r && Math.abs(y - a[1]) < Math.max(26, r * .6);
}
function eggSwap(on) {
  secTake(on); paintSeats(false); dressAll(); eggDress(); const c = cars[0]; if (c) { c.fixT = .6; puff(c.x, c.y + 14, c.z, 0xffffff, 9, 150, 8, .6, 60, -20); } puff(EGG.x, EGG.y + 14, EGG.z, 0xffffff, 9, 150, 8, .6, 60, -20); initAudio(); sfx.part(); sfx.nitro(true); toast(T(on ? 's_take' : 's_back'));
}
function eggInput() {
  const S = $('secret'), f = $('s-form'), e = $('s-in'), shut = () => { S.hidden = true; e.value = ''; f.classList.remove('bad'); };
  $('menu').addEventListener('click', q => { if (q.target !== $('menu') || !eggHit(q.clientX, q.clientY)) return; if (SEC.got) return eggSwap(!SEC.on); S.hidden = false; $('s-t').textContent = T('s_found'); $('s-p').textContent = T('s_ask'); e.placeholder = T('g_code'); e.setAttribute('aria-label', T('g_code')); initAudio(); sfx.whoosh(); e.focus({ preventScroll: true }); });
  $('s-close').onclick = shut; S.onclick = q => { if (q.target === S) shut(); }; e.oninput = () => f.classList.remove('bad'); e.onkeydown = q => { q.stopPropagation(); if (q.key === 'Escape') shut(); };
  f.onsubmit = q => { q.preventDefault(); if (!e.value.trim()) return e.focus(); initAudio(); if (!secCode(e.value)) { f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad'); sfx.wrong(); toast(T('g_codeNo'), true); return; } e.blur(); shut(); eggSwap(true); sfx.finish(); toast(T('s_yours')); };
}
/* Où l'interface laisse de la place : à côté ou au-dessus des plaques de l'accueil, ou dans la partie image de l'écran de préparation. */
function heroFree(V, dt) {
  const H = HERO; if (menu.hidden) return; if (!H.pret && !WAIT.on) { H.pret = true; document.body.classList.add('pret'); }      // le chargement est fini : le logo peut s'animer
  const box = id => $(id).getBoundingClientRect(); let l = 0, t = 0, r = CW, b = CH; V.x = V.y = 0; V.w = CW; V.h = CH; const tall = CH > CW;
  if (!$('prep').hidden) { const q = box('p-view'), s = box('p-side'), n = box('p-name'); if (tall) { V.h = Math.min(CH, Math.round(s.top + 30)); b = n.top; t = 50; } else { V.w = Math.min(CW, Math.round(s.left + 34)); r = q.right; t = 30; b = n.top + 8; } }
  else if (tall) { t = box('logo').bottom; b = box('h-nav').top; } else { l = box('h-nav').right + 6; t = 40; b = box('h-day').top; }
  const G = [(l + r) / 2 / V.w, (t + b) / 2 / V.h, (r - l) / V.w, (b - t) / V.h], k = H.set && !calm() ? 1 - Math.exp(-dt * 6) : 1; H.set = true; H.fx += (G[0] - H.fx) * k; H.fy += (G[1] - H.fy) * k; H.fw += (G[2] - H.fw) * k; H.fh += (G[3] - H.fh) * k;
}

/* ---------- pages : l'accueil, puis la préparation de la course ---------- */
Object.assign(TXT.fr, { s_found: 'Bien vu !', s_ask: 'Cette voiture ne s\'ouvre qu\'avec un code secret.', s_yours: 'La Bolide 2.0 est à toi !', s_take: 'Tu prends la Bolide 2.0', s_back: 'Tu reprends ta voiture', play: 'Jouer', options: 'Options', dayWin: 'Gagné aujourd\'hui', soloPick: 'Seul contre les ordinateurs', duoPick: 'À deux sur le même téléphone, face à face' });
Object.assign(TXT.en, { s_found: 'Well spotted!', s_ask: 'This car only opens with a secret code.', s_yours: 'The Bolide 2.0 is yours!', s_take: 'You take the Bolide 2.0', s_back: 'You take your own car back', play: 'Play', options: 'Options', dayWin: 'Won today', soloPick: 'Solo against the computer', duoPick: 'Two players on one phone, face to face' });
const capital = t => t[0].toUpperCase() + t.slice(1);
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
function showPrep(on) { $('home').hidden = on; $('prep').hidden = !on; HERO.set = false; if (on) { $('p-body').scrollTop = 0; const c = $('p-modes'), e = c.querySelector('[aria-pressed="true"]'); if (e) c.scrollLeft = e.offsetLeft - c.clientWidth / 2 + e.offsetWidth / 2; } else if (!NET.tx) { humans = 1; online = false; refreshPlayers(); } }
function openPrep(n, on) { if (NET.tx) netLeave(); onMsg(''); humans = n; online = on; refreshPlayers(); showPrep(true); }
function refreshHome() {
  $('garage-open').innerHTML = `<span>${T('garage')}<i>${COIN}${wallet}</i></span>`; $('profil-open').innerHTML = profBtn(); $('opts-open').setAttribute('aria-label', T('options')); $('prep-back').innerHTML = CHEVRON + `<span>${T('back')}</span>`; $('p-name').firstElementChild.innerHTML = THEMES[menuTrack()].name[lang] + (THEMES[menuTrack()].salle ? '' : wxTag(wxPlan(uiMode, wxSet)));
  const D = dailyOf(dayKey()), done = dayDone(); $('h-day').innerHTML = `<b>${T('md_day')}<i>${done ? '' : COIN + '+' + (120 + 20 * Math.min(5, dayStreak()))}</i></b><small>${done ? T('dayWin') + ' ✓' : capital(dayText(D))}</small>`;
}
function homeInput() {
  eggInput();
  $('prep-back').onclick = () => { if (NET.tx) netLeave(); showPrep(false); }; $('h-day').onclick = () => { openPrep(1, false); setMode('day'); showPrep(true); }; const O = $('opts'), shut = () => { O.hidden = true; $('opts-open').focus({ preventScroll: true }); };
  $('opts-open').onclick = () => { O.hidden = false; $('opts-close').focus({ preventScroll: true }); }; $('opts-close').onclick = shut; O.onclick = e => { if (e.target === O) shut(); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!O.hidden) shut(); else if (garageOpen) closeGarage(); else if (!menu.hidden && !$('prep').hidden) $('prep-back').click(); });
}
