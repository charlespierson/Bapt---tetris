'use strict';
/* Le profil de chaque joueur : son nom, et sa tête en 3D sur un ressort au-dessus de sa voiture, sculptée à partir d'une photo (voir visage.js et tete3d.js).
   Tout reste sur l'appareil. En ligne, le nom et la photo ne sont envoyés qu'aux joueurs de la partie (voir netCard dans net.js). */
Object.assign(TXT.fr, { profil: 'Mon profil', pfP: 'Joueur {n}', name: 'Nom', namePh: 'Ton nom', edit: 'Modifier', photo: 'Ma tête en 3D', facePos: 'Au-dessus de ma voiture', yes: 'Oui', no: 'Non', takePic: 'Prendre une photo', newPic: 'Refaire la photo', pickPic: 'Choisir une image', delPic: 'Supprimer', snap: 'Prendre la photo', cancel: 'Annuler', keepPic: 'Garder', zoom: 'Zoom', save: 'Sauvegarder', saved: 'Profil sauvegardé', hatL: 'Style', byHand: 'La placer moi-même',
  h_nu: 'Tête nue', h_casque: 'Casque', h_casquette: 'Casquette', h_bob: 'Aventurier', h_viking: 'Viking', h_roi: 'Couronne', h_astro: 'Astronaute',
  pfHint: 'Une seule photo de face suffit : ta tête est sculptée sur cet appareil, et la photo n\'en sort pas. En ligne, seuls les joueurs de ta partie voient ta tête et entendent ton cri.', camHow: 'Regarde l\'appareil bien en face, le visage dans l\'ovale et bien éclairé.', cropHow: 'Fais glisser l\'image pour mettre la tête dans l\'ovale, et règle le zoom.', camWait: 'J\'allume la caméra… Accepte si ton appareil te demande l\'autorisation.', sculpt: 'Je sculpte ta tête en 3D…', camNo: 'Accès à la caméra refusé. Autorise-la dans les réglages de l\'appareil, ou choisis une image.', camNone: 'Caméra indisponible ici. Choisis plutôt une image.', badPic: 'Cette image ne s\'ouvre pas. Essaies-en une autre.', noFace: 'Je ne trouve pas de visage sur cette photo. Mets-toi bien de face, avec de la lumière. Pour un animal ou un dessin, place-le toi-même.', noModel: 'La sculpture n\'a pas pu démarrer. Vérifie ta connexion et réessaie.' });
Object.assign(TXT.en, { profil: 'My profile', pfP: 'Player {n}', name: 'Name', namePh: 'Your name', edit: 'Edit', photo: 'My 3D head', facePos: 'Above my car', yes: 'Yes', no: 'No', takePic: 'Take a photo', newPic: 'Retake photo', pickPic: 'Choose a picture', delPic: 'Remove', snap: 'Take the photo', cancel: 'Cancel', keepPic: 'Keep it', zoom: 'Zoom', save: 'Save', saved: 'Profile saved', hatL: 'Style', byHand: 'Place it myself',
  h_nu: 'Bare head', h_casque: 'Helmet', h_casquette: 'Cap', h_bob: 'Explorer', h_viking: 'Viking', h_roi: 'Crown', h_astro: 'Astronaut',
  pfHint: 'One front photo is enough: your head is sculpted on this device, and the photo never leaves it. Online, only the players in your game see your head and hear your shout.', camHow: 'Look straight at the camera, face inside the oval, with good light.', cropHow: 'Drag the picture to put the head inside the oval, and adjust the zoom.', camWait: 'Starting the camera… Accept if your device asks for permission.', sculpt: 'Sculpting your head in 3D…', camNo: 'Camera access denied. Allow it in your device settings, or choose a picture.', camNone: 'No camera available here. Choose a picture instead.', badPic: 'This picture cannot be opened. Try another one.', noFace: 'No face found in this photo. Face the camera, with good light. For a pet or a drawing, place it yourself.', noModel: 'Sculpting could not start. Check your connection and try again.' });

const NAME_MAX = 12, FACE_MAX = 64000;      // taille de la photo encodée ; en ligne elle est envoyée en plusieurs morceaux (voir netNote)
const esc = s => String(s).replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
function cleanName(s) { return typeof s !== 'string' ? '' : Array.from(s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trimStart()).slice(0, NAME_MAX).join('').trimEnd(); }
function goodFace(f) { return typeof f === 'string' && f.length <= FACE_MAX && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(f) ? f : ''; }
/* n : nom, f : photo de la tête détourée, g : son relief, h : couvre-chef, m : bouille, c : coiffure, b : barbe (voir figurines.js), v et e : cri de victoire et son effet (voir cri.js), on : tête affichée ou non. */
const goodRelief = g => typeof g === 'string' && g.length === 3960 && /^[A-Za-z0-9+/=]+$/.test(g) ? g : '', goodHat = h => HATS.includes(h) ? h : 'casque';
const PROF = [0, 1].map(p => { const s = store('prof' + p) || {}; return { n: cleanName(s.n), f: goodFace(s.f), g: goodRelief(s.g), h: s.h ? goodHat(s.h) : 'nu', m: goodMug(s.m), c: goodCoif(s.c), b: goodBarbe(s.b), v: goodCri(s.v), e: goodFx(s.e), on: s.on !== false }; });
function saveProf(p) { store('prof' + p, PROF[p]); if (p === 0) { NET.cr++; NET.sendT = 0; } }

/* Le profil du joueur qui pilote la voiture k, sur cet appareil ou à distance. */
function cardOf(k) { if (!NET.on) return k < humans ? PROF[k] : null; const id = netSeatPeer(k); return !id ? null : id === NET.me ? PROF[0] : NET.cards.get(id) || null; }
function seatName(k) { const C = cardOf(k); return C && C.n ? C.n : T('player') + ' ' + (NET.on ? colOf(k)[lang] : k + 1); }
function seatFace(k) { const C = cardOf(k); return C && C.on ? C.f : ''; }
function carName(c) { return c.pl ? seatName(c.id) + (NET.on && c.human ? ' (' + T('you') + ')' : '') : T('cpu') + ' ' + c.color[lang]; }
/* Petite pastille devant un nom : la photo du joueur, ou la couleur de sa voiture. */
function faceChip(k, f) { const css = colOf(k).css; return f ? `<img class="face" alt="" src="${f}" style="border-color:${css}">` : `<span class="chip" style="background:${css}"></span>`; }
function carChip(c) { return faceChip(c.id, c.pl ? seatFace(c.id) : ''); }

/* ---------- la tête sur ressort, au-dessus de la voiture ---------- */
const FACES = [null, null, null, null], _fu = new THREE.Vector3(), _fc = new THREE.Vector3(), _fb = new THREE.Vector3(), _fd = new THREE.Vector3(), _fx = new THREE.Vector3(), _fm = new THREE.Matrix4(), _fq = new THREE.Quaternion(), COIL = 9;
/* À chaque image : est-ce toujours la bonne tête ? Puis elle se balance selon les virages, les freinages, les sauts et les chocs ; elle crie dans les sauts, grimace quand ça tape et parle quand le joueur parle. */
function syncFace(c, dt) {
  const C = c.pl && gstate !== 'menu' ? cardOf(c.id) : null, ok = !!(C && C.on && C.f && C.g); let F = FACES[c.id]; if (!F) { if (!ok) return; F = FACES[c.id] = { T: null, f: '', h: '', on: false, vis: false, top: new THREE.Vector3(), tx: 0, tz: 0, vx: 0, vz: 0, s: 0, vs: 0, a: 0, sp: 0, vy: 0, hit: 0, yo: 0, yv: 0, ow: 0, ha: 0, cry: null, gn: 3 + c.id, gt: 0, gk: 0, t: c.id * 2.1 }; }
  if (!ok) { F.on = false; return; }
  if (F.f !== C.f || F.h !== C.h || F.m !== C.m || F.c !== C.c || F.b !== C.b || F.col !== SEATP[c.id]) { F.f = C.f; F.h = C.h; F.m = C.m; F.c = C.c; F.b = C.b; F.col = SEATP[c.id]; F.on = false; if (F.T) F.T.dispose(); F.T = makeHead(C.f, C.g, C.h, c.id, T => { T.ready = true; }, C.m, C); if (F.T) F.T.body.position.y = COIL; }
  const T = F.T; F.on = !!(T && T.ready); if (!F.on) return; if (T.root.parent !== dynGroup) dynGroup.add(T.root); if (!(dt > 0)) return;
  const sp = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a), yaw = clamp(wrapPi(c.a - F.a) / dt, -6, 6), acc = clamp((sp - F.sp) / dt, -2500, 2500), dv = clamp(c.vy - F.vy, -900, 900); F.a = c.a; F.sp = sp; F.vy = c.vy; F.t += dt;
  const wx = clamp(-acc * .00022, -.4, .4), wz = clamp(-yaw * sp * .00032, -.5, .5); if (c.hitT > F.hit + .05) { F.vx += rnd(9); F.vz += rnd(9); F.vs -= 1.6; F.yv += (Math.random() < .5 ? -1 : 1) * (7 + Math.random() * 13); F.ow = .7; } F.hit = c.hitT; F.vs -= dv * .0045; F.ow -= dt; F.ha -= dt; F.gt -= dt; if ((F.gn -= dt) < 0) { F.gn = 3.5 + Math.random() * 6; F.gt = 1.3; F.gk = Math.floor(Math.random() * 3); } if (F.ha > 0) F.vs += Math.sin(F.t * 24) * 46 * dt;
  const look = clamp(-yaw * .28, -.55, .55) + .3 * Math.sin(F.t * .62) * Math.sin(F.t * .27 + 1);
  for (let t = Math.min(dt, .1); t > 0; t -= .011) { const h = Math.min(t, .011); F.vx += ((wx - F.tx) * 170 - F.vx * 5.5) * h; F.tx += F.vx * h; F.vz += ((wz - F.tz) * 170 - F.vz * 5.5) * h; F.tz += F.vz * h; F.vs += (-F.s * 260 - F.vs * 7) * h; F.s += F.vs * h; F.yv += (Math.sin(look - F.yo) * 46 - F.yv * 4.6) * h; F.yo += F.yv * h; }
  F.tx = clamp(F.tx, -.8, .8); F.tz = clamp(F.tz, -.8, .8); F.s = clamp(F.s, -.28, .28);
  const fly = c.air && !c.loop && c.y - (c.gy || 0) > 22 ? 1 : 0, talk = talkOf(c.id) === 2 ? .15 + .6 * Math.abs(Math.sin(F.t * 11) * Math.sin(F.t * 7.3 + 1)) : 0, ow = F.ow > 0 ? 1 : 0, cry = criMouth(F.cry), zig = T.R.zig, ha = F.ha > 0 && !cry ? 1 : 0, win = c.finished ? 1 : 0, go = c.boost > 0 ? 1 : 0, gr = zig && F.gt > 0 && !ow && !ha && !talk && gstate !== 'setup' ? F.gk : -1;
  /* la bouille : yeux qui sortent dans les chocs et les sauts, langue et joues au vent avec le boost, fou rire quand on éclate quelqu'un, et de temps en temps une grimace pour rien */
  headLive(T, dt, { open: Math.max(talk, cry, fly, c.loop ? .8 : 0, ow * (zig ? .8 : .45), go * (zig ? .55 : .3), win * .55, ha * (.35 + .6 * Math.abs(Math.sin(F.t * 12))), gr === 0 ? .6 : gr === 2 ? .25 : 0), shut: zig ? (ow && F.ow < .28 ? 1 : ha ? .62 : 0) : ow, brow: Math.max(fly, c.loop ? 1 : 0, win * .6, gr >= 0 ? .8 : 0, ow * (zig ? 1 : 0)),
    pop: ow ? 1 : fly || c.loop ? .8 : gr === 1 ? 1 : gr === 0 ? .25 : c.hp < 30 ? .3 : 0, odd: gr === 1, vent: go, tong: Math.max(go, ha * .85, gr === 0 ? 1 : 0, c.loop ? .7 : 0, win * .8) }); if (T.hatG && T.hatG.userData.tip) T.hatG.userData.tip.material.emissiveIntensity = Math.sin(F.t * 7) > .3 ? 1.8 : .15;
}
/* Avant de dessiner l'écran d'un joueur : les têtes regardent sa caméra, en tournant un peu dans les virages. La sienne est plus petite, pour ne pas cacher la route. */
function placeFaces(V) {
  let cam = null; for (const c of cars) {
    const F = FACES[c.id]; if (!F || !F.T) continue; const v = c.vis, T = F.T, R = T.root; const grip = handGrip(c); if (F.grip > .5 && grip <= .5) F.vs += 5; F.grip = grip; F.vis = R.visible = F.on && c.pl && V.p >= 0 && v.root.visible && grip < .93; if (!F.vis) continue;      // tenue par la main géante, la tête rentre dans la voiture, puis ressort d'un coup
    if (!cam) { cam = V.cam; cam.updateMatrixWorld(); } if (V.pow && V.pow.cine && V.pow.by === c && V.pow.k > .6) { V.pow.face = true; powFace(V, F); continue; } F.T.glow(1); const own = v.ci === V.ci, top = PSET[V.p].cam === 'top', d = cam.position.distanceTo(v.root.position), k = (own ? top ? 1.95 : 1.62 : clamp(1.45 + d * .0023, 1.7, 3.4)) * (1 - grip);
    _fb.set(own && !top ? -14 : -6, 31, 0).applyQuaternion(v.root.quaternion).add(v.root.position); _fu.set(F.tx, 1, F.tz).normalize().applyQuaternion(v.root.quaternion); if (_fu.y < -.2 && !c.loop && !c.tube && !tubeFlying(c)) _fu.y = Math.abs(_fu.y);
    /* repère du ressort : sa direction, et le devant tourné vers la caméra */
    _fd.copy(cam.position).sub(_fb).normalize(); const el = Math.asin(clamp(_fd.dot(_fu), -1, 1)); _fc.copy(_fd).addScaledVector(_fu, -_fd.dot(_fu)); if (_fc.lengthSq() < 1e-4) _fc.set(0, 0, 1); _fc.normalize(); _fx.crossVectors(_fu, _fc); _fm.makeBasis(_fx, _fu, _fc); R.quaternion.setFromRotationMatrix(_fm); R.position.copy(_fb); R.scale.setScalar(k);
    const L = COIL * (1 + F.s * 1.6); T.coil.scale.set(1, L, 1); T.body.position.y = L; T.body.scale.set(1 - F.s * .25, 1 + F.s * .5, 1 - F.s * .25); T.body.rotation.set(-clamp(el, -.3, 1.4) * .62, F.yo, -F.yo * .12, 'YXZ'); F.top.copy(_fb).addScaledVector(_fu, (L + T.tall * (1 - el * .12)) * k + 5); if (top) F.top.addScaledVector(_fc, -T.tall * k * .5);
  }
}

/* Pendant le ralenti du K.-O., la tête du vainqueur surgit en grand dans un coin de l'image et se marre. */
function powFace(V, F) {
  const K = V.pow, cam = V.cam, T = F.T, d = 62, hh = Math.tan(cam.fov * Math.PI / 360) * d, hw = hh * V.w / V.h, k = Math.min(hh * 1.32 / (COIL + T.tall), hw * (V.w > V.h ? .72 : .6) / 15), a = clamp((K.t - .3) / .3, 0, 1), z = clamp((K.t - (POW_T - POW_BACK - .12)) / .18, 0, 1), up = (a < 1 ? 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2) : 1) * (1 - z * z), R = T.root; T.glow(1.9);
  _fx.setFromMatrixColumn(cam.matrixWorld, 0); _fu.setFromMatrixColumn(cam.matrixWorld, 1); _fc.setFromMatrixColumn(cam.matrixWorld, 2); R.position.copy(cam.position).addScaledVector(_fc, -d).addScaledVector(_fx, -hw + Math.min(hw * .8, 23 * k)).addScaledVector(_fu, -hh * 1.03 - (1 - up) * hh * 1.5);
  _fm.makeBasis(_fx, _fu, _fc); R.quaternion.setFromRotationMatrix(_fm); R.scale.setScalar(k); const L = COIL * (1 + F.s * 1.6); T.coil.scale.set(1, L, 1); T.body.position.y = L; T.body.scale.set(1 - F.s * .3, 1 + F.s * .6, 1 - F.s * .3); T.body.rotation.set(.04 + .07 * Math.sin(F.t * 12), .34 + .16 * Math.sin(F.t * 5), .1 * Math.sin(F.t * 7.5), 'YXZ');
}

/* ---------- la fenêtre du profil : nom, photo prise à la caméra ou image choisie, puis recadrage ---------- */
let profOpen = false, profP = 0, SHOT = null, shotN = 0; const PFW = 264, PFH = 336;
function profBtn() { const C = PROF[0], two = !online && humans === 2; return (!two && C.f && C.on ? `<img class="face" alt="" src="${C.f}" style="border-color:${colOf(0).css}">` : svg(FACE_SVG)) + `<b>${two ? T('pfNames') : C.n ? esc(C.n) : T('profil')}</b>`; }
const BACK_SVG = '<path d="M9 14.500 4 9.500l5-5"/><path d="M4 9.500h10.500a5.250 5.250 0 0 1 0 10.500H11"/>';
const FACE_SVG = '<circle cx="12" cy="8.500" r="4.500"/><path d="M3.500 21c.8-4.500 4.200-6.500 8.500-6.500s7.700 2 8.500 6.500"/>';
Object.assign(TXT.fr, { pfNames: 'Noms et photos' }); Object.assign(TXT.en, { pfNames: 'Names and photos' });
function openProfil(p) { profP = p; profOpen = true; shotEnd(); if (gstate === 'menu') menu.hidden = true; const el = $('profil'); el.hidden = false; el.classList.toggle('flip', p === 1 && gstate !== 'menu'); renderProfil(); }
function closeProfil() { if (!profOpen) return; profOpen = false; pvDrop(); shotEnd(); criStop(true); criHush(); $('profil').hidden = true; if (gstate === 'menu' && !cardKind) menu.hidden = false; refreshMenu(); if (cardKind) renderCards(cardKind); }
function renderProfil() {
  const two = !NET.on && !online && humans === 2 && gstate === 'menu', C = PROF[profP];
  $('profil').querySelector('.panel').innerHTML = `<div class="head"><h1>${T('profil')}</h1>${two ? `<div class="seg">${[0, 1].map(p => `<button type="button" data-pf="tab" data-v="${p}" aria-pressed="${p === profP}">${Tn('pfP', { n: p + 1 })}</button>`).join('')}</div>` : ''}</div>
    <div class="pf"><div class="pfpic"><canvas id="pf-cv" width="${PFW}" height="${PFH}"></canvas><canvas id="pf-3d" width="594" height="756" hidden></canvas><video id="pf-vid" playsinline muted autoplay></video></div>
    <div class="pfcol"><label class="label" for="pf-name">${T('name')}</label><input id="pf-name" class="txt" type="text" maxlength="${NAME_MAX}" placeholder="${T('namePh')}" value="${esc(C.n)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
    <div class="seg pfsec">${[['tete', 'photo'], ['cri', 'criL']].map(q => `<button type="button" data-pf="sec" data-v="${q[0]}" aria-pressed="${profSec === q[0]}">${T(q[1])}</button>`).join('')}</div><div id="pf-act"></div><div id="pf-cri"></div><div class="help">${T('pfHint')}</div></div></div><div class="row sticky"><button type="button" class="go save" data-pf="close">${svg(BACK_SVG)}<span>${T('save')}</span></button></div><input id="pf-file" type="file" accept="image/*" hidden>`;
  const nm = $('pf-name'); nm.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); }); nm.addEventListener('keyup', e => e.stopPropagation());
  nm.addEventListener('input', () => { PROF[profP].n = cleanName(nm.value); saveProf(profP); }); nm.addEventListener('blur', () => { nm.value = PROF[profP].n; });
  $('pf-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) filePic(f); }); const cv = $('pf-cv'); for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) { cv.addEventListener(k, dragPic); $('pf-3d').addEventListener(k, spinPic); } renderShot(); renderCri(); profPart();
}
/* Deux volets : ma tête, mon cri. */
let profSec = 'tete'; function profPart(v) { if (v) { if (v !== profSec && CRI.rec) { criStop(true); renderCri(); } profSec = v; } $('pf-act').hidden = profSec !== 'tete'; $('pf-cri').hidden = profSec !== 'cri'; document.querySelectorAll('#profil [data-pf="sec"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === profSec)); }
function renderShot(msg) {
  const box = $('pf-act'); if (!box) return; const C = PROF[profP], m = SHOT ? SHOT.mode : '', b = (act, txt, cls) => `<button type="button" class="${cls || 'ghost'}" data-pf="${act}">${txt}</button>`; if (SHOT) SHOT.msg = msg; const say = t => `<div class="wait left" role="status">${t}</div>`; $('profil').querySelector('.save').disabled = m === 'calc';
  box.innerHTML = m === 'cam' ? say(T(SHOT.ready ? 'camHow' : 'camWait')) + `<div class="row">${SHOT.ready ? b('snap', T('snap'), 'go') : ''}${b('cancel', T('cancel'))}</div>`
    : m === 'calc' ? `<div class="sculpt" role="status"><i></i>${T('sculpt')}</div>`
    : m === 'lost' ? `<div class="wait left bad" role="status">${T('noFace')}</div><div class="row">${b('cam', T('newPic'), 'go')}${b('hand', T('byHand'))}${b('cancel', T('cancel'))}</div>`
    : m === 'crop' ? say(T('cropHow')) + `<label class="field"><span class="label">${T('zoom')}</span><input id="pf-zoom" type="range" min="1" max="4" step=".02" value="${SHOT.z}"></label><div class="row">${b('keep', T('keepPic'), 'go')}${b('cancel', T('cancel'))}</div>`
      : `<div class="row">${b('cam', T(C.f ? 'newPic' : 'takePic'), C.f ? 'ghost' : 'go')}${b('file', T('pickPic'))}${C.f ? b('del', T('delPic')) : ''}</div>${C.f ? `<div class="label">${T('mugL')}</div><div class="seg hats">${MUGS.map(m => `<button type="button" data-pf="mug" data-v="${m}" aria-pressed="${m === C.m}">${T('m_' + m)}</button>`).join('')}</div>${C.m === 'normale' ? '' : [['coif', 'c', COIFS], ['barbe', 'b', BARBES]].map(([k, f, L]) => `<div class="label">${T(k + 'L')}</div><div class="seg hats">${L.map(v => `<button type="button" data-pf="${k}" data-v="${v}" aria-pressed="${v === C[f]}">${T(f + '_' + v)}</button>`).join('')}</div>`).join('')}<div class="label">${T('hatL')}</div><div class="seg hats">${HATS.map(h => `<button type="button" data-pf="hat" data-v="${h}" aria-pressed="${h === C.h}">${T('h_' + h)}</button>`).join('')}</div><div class="field onoff"><div class="label">${T('facePos')}</div><div class="seg"><button type="button" data-pf="on" aria-pressed="${C.on}">${T('yes')}</button><button type="button" data-pf="off" aria-pressed="${!C.on}">${T('no')}</button></div></div>` : ''}` + (msg ? `<div class="wait left bad" role="status">${T(msg)}</div>` : '');
  const z = $('pf-zoom'); if (z) z.addEventListener('input', () => { if (SHOT) { SHOT.z = +z.value; drawPic(); } }); drawPic();
}
/* La tête en 3D, qui tourne dans le cadre. Elle est dessinée dans un coin de l'image du jeu juste avant celle-ci, puis recopiée. */
const PV = { T: null, f: '', h: '', sc: null, cam: null, yaw: 0, hold: 0, x: 0, t: 0 };
function pvDrop() { if (PV.T) PV.T.dispose(); PV.T = null; PV.f = PV.h = ''; }
function pvFrame(dt) {
  if (!profOpen || !webglOk) return; const cv = $('pf-3d'), C = PROF[profP]; if (!cv) return; const want = !SHOT && C.f && C.g; if (!want) { cv.hidden = true; return; }
  if (!PV.sc) { const s = PV.sc = new THREE.Scene(); s.background = canvasTex(32, 128, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#56658c'); g.addColorStop(.62, '#2f3a58'); g.addColorStop(1, '#1b2135'); x.fillStyle = g; x.fillRect(0, 0, W, H); }); const a = new THREE.DirectionalLight(0xfff0dc, 2.1), b = new THREE.DirectionalLight(0x9fc4ff, 1.1); a.position.set(-40, 60, 80); b.position.set(70, 30, -50); s.add(a, b, new THREE.HemisphereLight(0xdfe8ff, 0x6a6470, .95)); PV.cam = new THREE.PerspectiveCamera(24, 396 / 504, 10, 400); }
  if (PV.f !== C.f || PV.h !== C.h || PV.m !== C.m || PV.c !== C.c || PV.b !== C.b || PV.p !== profP) { const same = PV.f === C.f; pvDrop(); PV.f = C.f; PV.h = C.h; PV.m = C.m; PV.c = C.c; PV.b = C.b; PV.p = profP; PV.T = makeHead(C.f, C.g, C.h, profP, T => { T.ready = true; }, C.m, C); if (PV.T) { PV.T.body.position.y = COIL; PV.T.coil.scale.set(1, COIL, 1); PV.sc.add(PV.T.root); } PV.t = same ? 1.7 : 0; } const T = PV.T; if (!T || !T.ready) return;
  PV.t += dt; if (!PV.hold) { const w = .75 * Math.sin(PV.t * .9); PV.yaw += (w - PV.yaw) * Math.min(1, dt * 3); } const cry = criMouth(CRI.now), g = PV.t % 2.6 > 1.2 && !cry ? Math.floor(PV.t / 2.6) % 4 : -1; headLive(T, dt, { open: cry || [.95, .7, .2, .5][g] || 0, brow: cry || g >= 0 ? 1 : 0, pop: [.5, .2, 1, 0][g] || cry * .6, odd: g === 2, tong: g === 1 || g === 3 ? 1 : 0, vent: g === 3 ? 1 : 0 });      // elle essaie ses grimaces l'une après l'autre
  const far = clamp(T.tall / 34, 1, 1.4); T.root.rotation.y = PV.yaw; T.root.position.y = -COIL - 16.5 + Math.sin(PV.t * 2.2) * .5;
  const pr = renderer.getPixelRatio(), M = renderer.domElement, h = Math.min(756, M.height), w = Math.min(M.width, Math.round(h * 396 / 504)), zm = T.fig ? .87 : 1; PV.cam.position.set(0, 6, 121 * far * zm); PV.cam.lookAt(0, (C.h === 'viking' ? 3 : (far - 1) * 14) + (T.fig ? 2.5 : 0), 0); PV.sc.environment = scene.environment; renderer.setRenderTarget(null); renderer.setViewport(0, 0, w / pr, h / pr); renderer.setScissor(0, 0, w / pr, h / pr); renderer.setScissorTest(true); renderer.render(PV.sc, PV.cam);
  const x = cv.getContext('2d'); x.drawImage(M, 0, M.height - h, w, h, 0, 0, cv.width, cv.height); cv.hidden = false;
}
function spinPic(e) { if (e.type === 'pointerdown') { PV.hold = 1; PV.x = e.clientX; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} } else if (e.type === 'pointermove') { if (PV.hold) { e.preventDefault(); PV.yaw += (e.clientX - PV.x) * .014 * ($('profil').classList.contains('flip') ? -1 : 1); PV.x = e.clientX; } } else { PV.hold = 0; PV.t = Math.asin(clamp(Math.sin(PV.yaw) / .75, -1, 1)) / .9; } }
/* Le cadre : l'image en fond, un voile autour de l'ovale. */
function ovalPath(x, X, Y, rx, ry) { x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, TAU); }
function drawPic() {
  const cv = $('pf-cv'); if (!cv) return; const x = cv.getContext('2d'), C = PROF[profP], S = SHOT; x.fillStyle = '#39415e'; x.fillRect(0, 0, PFW, PFH); const src = S && (S.mode === 'cam' ? S.ready && S.vid : S.src);
  if (src) putPic(x, src, PFW, PFH, S);
  else if (!S && C.f && C.g) return; else if (!S && C.f) { const im = new Image(); im.onload = () => { if (!SHOT && PROF[profP].f === im.src) { x.drawImage(im, 0, 0, PFW, PFH); veil(x); } }; im.src = C.f; return; }
  else {      // pas encore de photo : une silhouette casquée sur son ressort
    x.strokeStyle = '#8f9bc4'; x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 4; i++) { const y = PFH * .86 + i * 13; x.beginPath(); x.moveTo(PFW * .4, y + 8); x.lineTo(PFW * .6, y); x.stroke(); }
    x.fillStyle = '#6f7ca8'; ovalPath(x, PFW / 2, PFH * .79, PFW * .29, PFH * .065); x.fill(); x.fillStyle = colOf(profP).css; ovalPath(x, PFW / 2, PFH * .43, PFW * .335, PFH * .29); x.fill(); x.fillStyle = '#e9ecf5'; ovalPath(x, PFW / 2, PFH * .5, PFW * .235, PFH * .235); x.fill(); x.fillStyle = '#6f7ca8'; x.font = `800 ${PFW * .34}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', PFW / 2, PFH * .52); return;
  }
  veil(x);
}
function veil(x) { x.fillStyle = 'rgba(15,18,30,.62)'; x.beginPath(); x.rect(0, 0, PFW, PFH); x.ellipse(PFW / 2, PFH / 2, PFW * .46, PFH * .46, 0, 0, TAU, true); x.fill('evenodd'); x.lineWidth = 7; x.strokeStyle = colOf(profP).css; ovalPath(x, PFW / 2, PFH / 2, PFW * .46, PFH * .46); x.stroke(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
/* Dessine l'image source (vidéo ou photo) dans un cadre w × h, avec le décalage et le zoom choisis. */
function putPic(x, src, w, h, S) {
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height; if (!sw || !sh) return; const k = Math.max(PFW / sw, PFH / sh) * S.z, mx = Math.max(0, (sw * k - PFW) / 2), my = Math.max(0, (sh * k - PFH) / 2); S.x = clamp(S.x, -mx, mx); S.y = clamp(S.y, -my, my);
  x.save(); x.scale(w / PFW, h / PFH); x.translate(PFW / 2 + S.x, PFH / 2 + S.y); if (S.mirror) x.scale(-1, 1); x.drawImage(src, -sw * k / 2, -sh * k / 2, sw * k, sh * k); x.restore();
}
function shotEnd() { shotN++; const S = SHOT; SHOT = null; if (S && S.stream) for (const t of S.stream.getTracks()) t.stop(); const v = $('pf-vid'); if (v) v.srcObject = null; }
async function camPic() {
  shotEnd(); const id = shotN, md = navigator.mediaDevices; if (!md || !md.getUserMedia) { renderShot('camNone'); return; } SHOT = { mode: 'cam', ready: false, x: 0, y: 0, z: 1.15, mirror: true }; renderShot(); let st = null;
  try { st = await md.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false }); } catch (e) { if (id === shotN) { shotEnd(); renderShot(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'camNo' : 'camNone'); } return; }
  if (id !== shotN || !SHOT) { for (const t of st.getTracks()) t.stop(); return; }      // fenêtre fermée entre-temps
  const S = SHOT, v = S.vid = $('pf-vid'); S.stream = st; v.srcObject = st; try { await v.play(); } catch (e) {} const loop = () => { if (SHOT !== S || S.mode !== 'cam') return; if (v.videoWidth) { if (!S.ready) { S.ready = true; renderShot(); } drawPic(); } requestAnimationFrame(loop); }; loop();
}
/* La photo est prise : on garde l'image fixe, on éteint la caméra, et on sculpte. */
function snapPic() { const S = SHOT; if (!S || !S.ready) return; const v = S.vid, cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0); shotEnd(); sculptPic(cv); }
function filePic(f) {
  shotEnd(); const id = shotN, url = URL.createObjectURL(f), im = new Image(); im.onerror = () => { URL.revokeObjectURL(url); if (id === shotN) renderShot('badPic'); };
  im.onload = () => { URL.revokeObjectURL(url); if (id !== shotN || !profOpen || !im.width) return; const k = Math.min(1, 1400 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); sculptPic(cv); }; im.src = url;
}
/* Du portrait à la tête en 3D. hand : zone tracée à la main quand aucun visage n'est reconnu (animal, dessin…). */
async function sculptPic(cv, hand) {
  shotEnd(); const id = shotN, p = profP, S = SHOT = { mode: 'calc', src: cv, x: 0, y: 0, z: 1, mirror: false }; renderShot(); let r = null; try { r = await vHead(cv, hand); } catch (e) { if (id === shotN) { shotEnd(); renderShot('noModel'); } return; }
  if (id !== shotN || SHOT !== S) return; if (!r) { S.mode = 'lost'; renderShot(); return; } shotEnd(); Object.assign(PROF[p], { f: r.f, g: r.g, on: true }); saveProf(p); renderShot();
}
function handPic() { const S = SHOT; if (!S || S.mode !== 'crop') return; const cv = document.createElement('canvas'); cv.width = PFW * 2; cv.height = PFH * 2; const x = cv.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high'; putPic(x, S.src, cv.width, cv.height, S); sculptPic(cv, { x: PFW, y: PFH, w: PFW * 1.84, h: PFH * 1.84 }); }
/* Une photo prise avec une ancienne version du jeu n'a pas encore de relief : on la sculpte en arrière-plan. */
async function oldFaces() { for (const p of [0, 1]) { const C = PROF[p], f = C.f; if (!f || C.g) continue; try { const im = new Image(); im.src = f; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width * 2; cv.height = im.height * 2; const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, cv.width, cv.height); const r = await vHead(cv) || await vHead(cv, { x: im.width, y: im.height, w: im.width * 1.84, h: im.height * 1.84 }); if (r && PROF[p].f === f) { Object.assign(PROF[p], r); saveProf(p); } } catch (e) {} } }
setTimeout(oldFaces, 2500);
/* Petit mot de confirmation, en bas de l'écran. */
let toastT = 0; function toast(txt, no) { const el = $('toast'); el.textContent = (no ? '✗ ' : '✓ ') + txt; el.classList.toggle('no', !!no); el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); }
const pinch = new Map(); let pinch0 = 0, pinchZ = 1;
function dragPic(e) {
  const S = SHOT; if (e.type === 'pointerup' || e.type === 'pointercancel') { pinch.delete(e.pointerId); pinch0 = 0; return; } if (!S || S.mode !== 'crop') return; e.preventDefault(); const cv = e.currentTarget, R = cv.getBoundingClientRect(), k = PFW / R.width, s = $('profil').classList.contains('flip') ? -1 : 1;
  if (e.type === 'pointerdown') { pinch.set(e.pointerId, [e.clientX, e.clientY]); pinch0 = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; } const p = pinch.get(e.pointerId); if (!p) return;
  if (pinch.size === 1) { S.x += (e.clientX - p[0]) * k * s; S.y += (e.clientY - p[1]) * k * s; } p[0] = e.clientX; p[1] = e.clientY;
  if (pinch.size === 2) { const [a, b] = [...pinch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!pinch0) { pinch0 = d || 1; pinchZ = S.z; } S.z = clamp(pinchZ * d / pinch0, 1, 4); const z = $('pf-zoom'); if (z) z.value = S.z; } drawPic();
}
document.getElementById('profil').addEventListener('click', e => {
  const b = e.target.closest('[data-pf]'); if (!b) return; const a = b.dataset.pf, C = PROF[profP];
  if (a === 'close') { const nm = $('pf-name'); if (nm) C.n = cleanName(nm.value); saveProf(profP); closeProfil(); toast(T('saved')); } else if (a === 'tab') { shotEnd(); criStop(true); criHush(); profP = +b.dataset.v; renderProfil(); } else if (a === 'cam') camPic(); else if (a === 'file') { shotEnd(); renderShot(); $('pf-file').click(); } else if (a === 'snap') snapPic(); else if (a === 'keep') handPic(); else if (a === 'hand') { SHOT.mode = 'crop'; renderShot(); } else if (a === 'sec') profPart(b.dataset.v); else if (a === 'mug') { C.m = goodMug(b.dataset.v); saveProf(profP); renderShot(); } else if (a === 'coif') { C.c = goodCoif(b.dataset.v); saveProf(profP); renderShot(); } else if (a === 'barbe') { C.b = goodBarbe(b.dataset.v); saveProf(profP); renderShot(); } else if (a.startsWith('cri')) criClick(a, b.dataset.v); else if (a === 'hat') { C.h = goodHat(b.dataset.v); saveProf(profP); renderShot(); }
  else if (a === 'cancel') { shotEnd(); renderShot(); } else if (a === 'del') { C.f = C.g = ''; saveProf(profP); renderShot(); } else if (a === 'on' || a === 'off') { C.on = a === 'on'; saveProf(profP); renderShot(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && SHOT && SHOT.mode === 'cam' && SHOT.ready) { shotEnd(); renderShot(); } });      // on ne laisse pas la caméra allumée derrière une autre appli
