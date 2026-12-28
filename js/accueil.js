'use strict';
/* L'accueil : la voiture du joueur, garée au bord du circuit choisi, dans son vrai décor, pendant que les autres passent à fond derrière elle.
   Pour chaque circuit : où elle est garée (part du tour, bord : 1 à droite de la piste, -1 à gauche, retrait depuis le bord) et de quel côté on la regarde (angle par rapport au sens de la piste). */
const HEROS = [[.45, -1, 62, 0], [.075, 1, 62, 0], [.275, 1, 62, 0], [.075, 1, 62, 0], [.5, 1, 62, 0], [.3, 1, 40, 0]];
const HERO = { on: false, az: 0, x: 0, y: 0, z: 0, t: 0, fx: .5, fy: .5, fw: 1, fh: 1 };
function parkHero() {
  const c = cars[0], tr = track, [f, side, inn, az] = HEROS[trackIdx] || HEROS[0], i = Math.floor(f * tr.N) % tr.N, w = tr.half[i] - inn, tx = tr.tx[i], tz = tr.tz[i]; if (!c) return;
  c.parked = true; c.x = tr.sx[i] - tz * w * side; c.z = tr.sz[i] + tx * w * side; c.y = c.gy = tr.sy[i]; c.gy0 = null; c.vx = c.vz = c.vy = 0; c.prog = i; HERO.az = Math.atan2(tz, tx) + az * Math.PI / 180; c.a = HERO.az + side * -.62; c.hand = c.drift = 0; HERO.on = true; HERO.x = c.x; HERO.y = c.y; HERO.z = c.z;
}
/* L'appareil est posé au ras du sol devant la voiture ; il va et vient doucement. fx, fy, fw, fh : la partie de l'écran que le menu laisse libre. */
function heroCamera(V, dt) {
  const H = HERO, cam = V.cam; heroFree(V, dt); H.t += dt; const a = H.az + (calm() ? 0 : .13 * Math.sin(H.t * .22)), D = 330, up = 50 + (calm() ? 0 : 7 * Math.sin(H.t * .17 + 1)), wide = V.w / V.h, p = 122 / D / Math.max(120, Math.min(H.fw * V.w * .86, H.fh * V.h * 1.5));
  cam.fov = 2 * Math.atan(clamp(V.h * p / 2, .12, .85)) * 180 / Math.PI; cam.aspect = wide; cam.setViewOffset(V.w, V.h, V.w * (.5 - H.fx), V.h * (.5 - H.fy), V.w, V.h); cam.up.set(0, 1, 0);
  cam.position.set(H.x + Math.cos(a) * D, H.y + up, H.z + Math.sin(a) * D); cam.lookAt(H.x, H.y + 24, H.z); V.fx = H.x; V.fy = H.y; V.fz = H.z; V.sb = 420; V.focus = [D - 90, D + 190, .8, .8]; V.blur = 0; V.lens = 1.3;
}
/* Où l'interface laisse de la place : à côté ou au-dessus des plaques de l'accueil, ou dans la partie image de l'écran de préparation. */
function heroFree(V, dt) {
  const H = HERO; if (menu.hidden) return; const box = id => $(id).getBoundingClientRect(); let l = 0, t = 0, r = CW, b = CH; V.x = V.y = 0; V.w = CW; V.h = CH; const tall = CH > CW;
  if (!$('prep').hidden) { const q = box('p-view'), s = box('p-side'), n = box('p-name'); if (tall) { V.h = Math.min(CH, Math.round(s.top + 30)); b = n.top; t = 50; } else { V.w = Math.min(CW, Math.round(s.left + 34)); r = q.right; t = 30; b = n.top + 8; } }
  else if (tall) { t = box('logo').bottom; b = box('h-nav').top; } else { l = box('h-nav').right + 6; t = 40; b = box('h-day').top; }
  const G = [(l + r) / 2 / V.w, (t + b) / 2 / V.h, (r - l) / V.w, (b - t) / V.h], k = H.set && !calm() ? 1 - Math.exp(-dt * 6) : 1; H.set = true; H.fx += (G[0] - H.fx) * k; H.fy += (G[1] - H.fy) * k; H.fw += (G[2] - H.fw) * k; H.fh += (G[3] - H.fh) * k;
}

/* ---------- pages : l'accueil, puis la préparation de la course ---------- */
Object.assign(TXT.fr, { play: 'Jouer', options: 'Options', dayWin: 'Gagné aujourd\'hui', soloPick: 'Seul contre les ordinateurs', duoPick: 'À deux sur le même téléphone, face à face' });
Object.assign(TXT.en, { play: 'Play', options: 'Options', dayWin: 'Won today', soloPick: 'Solo against the computer', duoPick: 'Two players on one phone, face to face' });
const capital = t => t[0].toUpperCase() + t.slice(1);
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
function showPrep(on) { $('home').hidden = on; $('prep').hidden = !on; HERO.set = false; if (on) { $('p-body').scrollTop = 0; const c = $('p-modes'), e = c.querySelector('[aria-pressed="true"]'); if (e) c.scrollLeft = e.offsetLeft - c.clientWidth / 2 + e.offsetWidth / 2; } else if (!NET.tx) { humans = 1; online = false; refreshPlayers(); } }
function openPrep(n, on) { if (NET.tx) netLeave(); onMsg(''); humans = n; online = on; refreshPlayers(); showPrep(true); }
function refreshHome() {
  $('garage-open').innerHTML = `<span>${T('garage')}<i>${COIN}${wallet}</i></span>`; $('profil-open').innerHTML = profBtn(); $('opts-open').setAttribute('aria-label', T('options')); $('prep-back').innerHTML = CHEVRON + `<span>${T('back')}</span>`; $('p-name').firstElementChild.textContent = TRACKS[menuTrack()].def.name[lang];
  const D = dailyOf(dayKey()), done = dayDone(); $('h-day').innerHTML = `<b>${T('md_day')}<i>${done ? '' : COIN + '+' + (120 + 20 * Math.min(5, dayStreak()))}</i></b><small>${done ? T('dayWin') + ' ✓' : capital(dayText(D))}</small>`;
}
function homeInput() {
  $('prep-back').onclick = () => { if (NET.tx) netLeave(); showPrep(false); }; $('h-day').onclick = () => { openPrep(1, false); setMode('day'); showPrep(true); }; const O = $('opts'), shut = () => { O.hidden = true; $('opts-open').focus({ preventScroll: true }); };
  $('opts-open').onclick = () => { O.hidden = false; $('opts-close').focus({ preventScroll: true }); }; $('opts-close').onclick = shut; O.onclick = e => { if (e.target === O) shut(); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!O.hidden) shut(); else if (garageOpen) closeGarage(); else if (!menu.hidden && !$('prep').hidden) $('prep-back').click(); });
}
