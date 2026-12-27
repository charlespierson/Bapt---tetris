'use strict';
/* Le profil de chaque joueur : son nom, et sa photo en médaillon sur un ressort au-dessus de sa voiture.
   Tout reste sur l'appareil. En ligne, le nom et la photo ne sont envoyés qu'aux joueurs de la partie (voir netCard dans net.js). */
Object.assign(TXT.fr, { profil: 'Mon profil', pfP: 'Joueur {n}', name: 'Nom', namePh: 'Ton nom', edit: 'Modifier', photo: 'Ma tête', facePos: 'Au-dessus de ma voiture', yes: 'Oui', no: 'Non', takePic: 'Prendre une photo', newPic: 'Changer la photo', pickPic: 'Choisir une image', delPic: 'Supprimer', snap: 'Prendre la photo', cancel: 'Annuler', keepPic: 'Garder', zoom: 'Zoom',
  pfHint: 'Ta photo reste sur cet appareil. En ligne, seuls les joueurs de ta partie la voient.', camHow: 'Place ton visage dans l\'ovale, puis prends la photo.', cropHow: 'Fais glisser l\'image pour centrer le visage, et règle le zoom.', camWait: 'J\'allume la caméra… Accepte si ton appareil te demande l\'autorisation.', camNo: 'Accès à la caméra refusé. Autorise-la dans les réglages de l\'appareil, ou choisis une image.', camNone: 'Caméra indisponible ici. Choisis plutôt une image.', badPic: 'Cette image ne s\'ouvre pas. Essaies-en une autre.' });
Object.assign(TXT.en, { profil: 'My profile', pfP: 'Player {n}', name: 'Name', namePh: 'Your name', edit: 'Edit', photo: 'My face', facePos: 'Above my car', yes: 'Yes', no: 'No', takePic: 'Take a photo', newPic: 'Change photo', pickPic: 'Choose a picture', delPic: 'Remove', snap: 'Take the photo', cancel: 'Cancel', keepPic: 'Keep it', zoom: 'Zoom',
  pfHint: 'Your photo stays on this device. Online, only the players in your game can see it.', camHow: 'Put your face inside the oval, then take the photo.', cropHow: 'Drag the picture to centre the face, and adjust the zoom.', camWait: 'Starting the camera… Accept if your device asks for permission.', camNo: 'Camera access denied. Allow it in your device settings, or choose a picture.', camNone: 'No camera available here. Choose a picture instead.', badPic: 'This picture cannot be opened. Try another one.' });

const NAME_MAX = 12, FACE_W = 132, FACE_H = 168, FACE_MAX = 11000;      // une photo tient dans un seul message du jeu en ligne (16 300 octets au plus)
const esc = s => String(s).replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
function cleanName(s) { return typeof s !== 'string' ? '' : Array.from(s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trimStart()).slice(0, NAME_MAX).join('').trimEnd(); }
function goodFace(f) { return typeof f === 'string' && f.length <= FACE_MAX && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(f) ? f : ''; }
const PROF = [0, 1].map(p => { const s = store('prof' + p) || {}; return { n: cleanName(s.n), f: goodFace(s.f), on: s.on !== false }; });
function saveProf(p) { store('prof' + p, PROF[p]); if (p === 0) { NET.cr++; NET.sendT = 0; } }

/* Le profil du joueur qui pilote la voiture k, sur cet appareil ou à distance. */
function cardOf(k) { if (!NET.on) return k < humans ? PROF[k] : null; const id = netSeatPeer(k); return !id ? null : id === NET.me ? PROF[0] : NET.cards.get(id) || null; }
function seatName(k) { const C = cardOf(k); return C && C.n ? C.n : T('player') + ' ' + (NET.on ? CAR_COLORS[k][lang] : k + 1); }
function seatFace(k) { const C = cardOf(k); return C && C.on ? C.f : ''; }
function carName(c) { return c.pl ? seatName(c.id) + (NET.on && c.human ? ' (' + T('you') + ')' : '') : T('cpu') + ' ' + c.color[lang]; }
/* Petite pastille devant un nom : la photo du joueur, ou la couleur de sa voiture. */
function faceChip(k, f) { const css = CAR_COLORS[k].css; return f ? `<img class="face" alt="" src="${f}" style="border-color:${css}">` : `<span class="chip" style="background:${css}"></span>`; }
function carChip(c) { return faceChip(c.id, c.pl ? seatFace(c.id) : ''); }

/* ---------- la tête sur ressort, au-dessus de la voiture ---------- */
const FACES = [null, null, null, null], _fu = new THREE.Vector3(), _fr = new THREE.Vector3(), _fc = new THREE.Vector3(), _fb = new THREE.Vector3();
function ovalPath(x, cx, cy, rx, ry) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); }
/* Le médaillon : un ressort, un anneau à la couleur de la voiture, un liseré blanc, puis la photo découpée en ovale. */
function paintFace(x, im, css) {
  x.clearRect(0, 0, 256, 400); x.lineCap = x.lineJoin = 'round';
  for (const [w, col] of [[17, 'rgba(20,24,38,.9)'], [9, '#d9dee9']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(128, 286); for (let i = 0; i < 6; i++) x.lineTo(128 + (i % 2 ? -21 : 21), 300 + i * 15); x.lineTo(128, 390); x.stroke(); }
  x.fillStyle = 'rgba(20,24,38,.55)'; ovalPath(x, 128, 150, 122, 147); x.fill(); x.fillStyle = css; ovalPath(x, 128, 148, 119, 144); x.fill(); x.fillStyle = '#fff'; ovalPath(x, 128, 148, 107, 132); x.fill();
  x.save(); ovalPath(x, 128, 148, 99, 124); x.clip(); const s = Math.max(198 / im.width, 248 / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, 128 - w / 2, 148 - h / 2, w, h); x.restore();
}
function faceSprite(k) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 400; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = maxAniso; const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: .04 }), spr = new THREE.Sprite(mat); spr.visible = false;
  return { cv, tex, mat, spr, src: '', on: false, H: 0, tx: 0, tz: 0, vx: 0, vz: 0, s: 0, vs: 0, a: 0, sp: 0, vy: 0, hit: 0 };
}
/* À chaque image : la photo est-elle toujours la bonne ? Puis la tête se balance selon les virages, les freinages, les sauts et les chocs. */
function syncFace(c, dt) {
  const src = c.pl && gstate !== 'menu' ? seatFace(c.id) : ''; let F = FACES[c.id]; if (!F) { if (!src) return; F = FACES[c.id] = faceSprite(c.id); }
  if (F.src !== src) { F.src = src; F.on = false; if (src) { const im = new Image(); im.onload = () => { if (F.src !== src) return; paintFace(F.cv.getContext('2d'), im, c.color.css); F.tex.needsUpdate = true; F.on = true; }; im.src = src; } }
  if (!F.on) return; if (F.spr.parent !== dynGroup) dynGroup.add(F.spr); if (!(dt > 0)) return;
  const sp = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a), yaw = clamp(wrapPi(c.a - F.a) / dt, -6, 6), acc = clamp((sp - F.sp) / dt, -2500, 2500), dv = clamp(c.vy - F.vy, -900, 900); F.a = c.a; F.sp = sp; F.vy = c.vy;
  const wx = clamp(-acc * .00022, -.4, .4), wz = clamp(-yaw * sp * .00032, -.5, .5); if (c.hitT > F.hit + .05) { F.vx += rnd(9); F.vz += rnd(9); F.vs -= 1.6; } F.hit = c.hitT; F.vs -= dv * .0045;
  for (let t = Math.min(dt, .1); t > 0; t -= .011) { const h = Math.min(t, .011); F.vx += ((wx - F.tx) * 170 - F.vx * 5.5) * h; F.tx += F.vx * h; F.vz += ((wz - F.tz) * 170 - F.vz * 5.5) * h; F.tz += F.vz * h; F.vs += (-F.s * 260 - F.vs * 7) * h; F.s += F.vs * h; }
  F.tx = clamp(F.tx, -.8, .8); F.tz = clamp(F.tz, -.8, .8); F.s = clamp(F.s, -.28, .28);
}
/* Avant de dessiner l'écran d'un joueur : les têtes se tournent vers sa caméra. La sienne est plus petite, pour ne pas cacher la route. */
function placeFaces(V) {
  let cam = null; for (const c of cars) {
    const F = FACES[c.id]; if (!F) continue; const v = c.vis; F.spr.visible = F.on && c.pl && V.p >= 0 && v.root.visible; if (!F.spr.visible) continue;
    if (!cam) { cam = V.cam; cam.updateMatrixWorld(); _fr.setFromMatrixColumn(cam.matrixWorld, 0); _fc.setFromMatrixColumn(cam.matrixWorld, 1); }
    const own = v.ci === V.ci, top = PSET[V.p].cam === 'top', d = cam.position.distanceTo(v.root.position), H = F.H = (own ? top ? 66 : 50 : clamp(56 + d * .03, 62, 96)) * (1 + F.s);
    _fb.set(own && !top ? -20 : -6, 33, 0).applyQuaternion(v.root.quaternion).add(v.root.position); _fu.set(F.tx, 1, F.tz).normalize().applyQuaternion(v.root.quaternion);
    let ux = _fu.dot(_fr), uy = _fu.dot(_fc); if (top || Math.hypot(ux, uy) < .25) { ux = F.tz * .8; uy = 1; } F.mat.rotation = Math.atan2(-ux, uy); F.spr.scale.set(H * .64 / Math.sqrt(1 + F.s), H, 1);
    if (top) F.spr.position.copy(_fb).addScaledVector(_fc, H * .5).addScaledVector(_fr, ux * H * .5); else F.spr.position.copy(_fb).addScaledVector(_fu, H * .5); F.mat.opacity = own ? .96 : 1;
  }
}

/* ---------- la fenêtre du profil : nom, photo prise à la caméra ou image choisie, puis recadrage ---------- */
let profOpen = false, profP = 0, SHOT = null, shotN = 0; const PFW = 264, PFH = 336;
function profBtn() { const C = PROF[0], two = !online && humans === 2; return (!two && C.f && C.on ? `<img class="face" alt="" src="${C.f}" style="border-color:${CAR_COLORS[0].css}">` : svg(FACE_SVG)) + `<b>${two ? T('pfNames') : C.n ? esc(C.n) : T('profil')}</b>`; }
const FACE_SVG = '<circle cx="12" cy="8.500" r="4.500"/><path d="M3.500 21c.8-4.500 4.200-6.500 8.500-6.500s7.700 2 8.500 6.500"/>';
Object.assign(TXT.fr, { pfNames: 'Noms et photos' }); Object.assign(TXT.en, { pfNames: 'Names and photos' });
function openProfil(p) { profP = p; profOpen = true; shotEnd(); if (gstate === 'menu') menu.hidden = true; const el = $('profil'); el.hidden = false; el.classList.toggle('flip', p === 1 && gstate !== 'menu'); renderProfil(); }
function closeProfil() { if (!profOpen) return; profOpen = false; shotEnd(); $('profil').hidden = true; if (gstate === 'menu' && !cardKind) menu.hidden = false; refreshMenu(); if (cardKind) renderCards(cardKind); }
function renderProfil() {
  const two = !NET.on && !online && humans === 2 && gstate === 'menu', C = PROF[profP];
  $('profil').querySelector('.panel').innerHTML = `<div class="head"><h1>${T('profil')}</h1>${two ? `<div class="seg">${[0, 1].map(p => `<button type="button" data-pf="tab" data-v="${p}" aria-pressed="${p === profP}">${Tn('pfP', { n: p + 1 })}</button>`).join('')}</div>` : ''}<button type="button" class="link" data-pf="close">‹ ${T('back')}</button></div>
    <div class="pf"><div class="pfpic"><canvas id="pf-cv" width="${PFW}" height="${PFH}"></canvas><video id="pf-vid" playsinline muted autoplay></video></div>
    <div class="pfcol"><label class="label" for="pf-name">${T('name')}</label><input id="pf-name" class="txt" type="text" maxlength="${NAME_MAX}" placeholder="${T('namePh')}" value="${esc(C.n)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
    <div class="label">${T('photo')}</div><div id="pf-act"></div><div class="help">${T('pfHint')}</div></div></div><input id="pf-file" type="file" accept="image/*" hidden>`;
  const nm = $('pf-name'); nm.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); }); nm.addEventListener('keyup', e => e.stopPropagation());
  nm.addEventListener('input', () => { PROF[profP].n = cleanName(nm.value); saveProf(profP); }); nm.addEventListener('blur', () => { nm.value = PROF[profP].n; });
  $('pf-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) filePic(f); }); const cv = $('pf-cv'); for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) cv.addEventListener(k, dragPic); renderShot();
}
function renderShot(msg) {
  const box = $('pf-act'); if (!box) return; const C = PROF[profP], m = SHOT ? SHOT.mode : '', b = (act, txt, cls) => `<button type="button" class="${cls || 'ghost'}" data-pf="${act}">${txt}</button>`; if (SHOT) SHOT.msg = msg; const say = t => `<div class="wait left" role="status">${t}</div>`;
  box.innerHTML = m === 'cam' ? say(T(SHOT.ready ? 'camHow' : 'camWait')) + `<div class="row">${SHOT.ready ? b('snap', T('snap'), 'go') : ''}${b('cancel', T('cancel'))}</div>`
    : m === 'crop' ? say(T('cropHow')) + `<label class="field"><span class="label">${T('zoom')}</span><input id="pf-zoom" type="range" min="1" max="4" step=".02" value="${SHOT.z}"></label><div class="row">${b('keep', T('keepPic'), 'go')}${b('cancel', T('cancel'))}</div>`
      : `<div class="row">${b('cam', T(C.f ? 'newPic' : 'takePic'), C.f ? 'ghost' : 'go')}${b('file', T('pickPic'))}${C.f ? b('del', T('delPic')) : ''}</div>${C.f ? `<div class="field onoff"><div class="label">${T('facePos')}</div><div class="seg"><button type="button" data-pf="on" aria-pressed="${C.on}">${T('yes')}</button><button type="button" data-pf="off" aria-pressed="${!C.on}">${T('no')}</button></div></div>` : ''}` + (msg ? `<div class="wait left bad" role="status">${T(msg)}</div>` : '');
  const z = $('pf-zoom'); if (z) z.addEventListener('input', () => { if (SHOT) { SHOT.z = +z.value; drawPic(); } }); drawPic();
}
/* Le cadre : l'image en fond, un voile autour de l'ovale. */
function drawPic() {
  const cv = $('pf-cv'); if (!cv) return; const x = cv.getContext('2d'), C = PROF[profP], S = SHOT; x.fillStyle = '#39415e'; x.fillRect(0, 0, PFW, PFH); const src = S && (S.mode === 'cam' ? S.ready && S.vid : S.src);
  if (src) putPic(x, src, PFW, PFH, S);
  else if (!S && C.f) { const im = new Image(); im.onload = () => { if (!SHOT && PROF[profP].f === im.src) { x.drawImage(im, 0, 0, PFW, PFH); veil(x); } }; im.src = C.f; return; }
  else { x.fillStyle = '#5d6890'; x.beginPath(); x.arc(PFW / 2, PFH * .42, PFW * .2, 0, TAU); x.fill(); ovalPath(x, PFW / 2, PFH * .93, PFW * .36, PFH * .27); x.fill(); }
  veil(x);
}
function veil(x) { x.fillStyle = 'rgba(15,18,30,.62)'; x.beginPath(); x.rect(0, 0, PFW, PFH); x.ellipse(PFW / 2, PFH / 2, PFW * .46, PFH * .46, 0, 0, TAU, true); x.fill('evenodd'); x.lineWidth = 7; x.strokeStyle = CAR_COLORS[profP].css; ovalPath(x, PFW / 2, PFH / 2, PFW * .46, PFH * .46); x.stroke(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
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
/* La photo est prise : on garde l'image fixe, on éteint la caméra, et on passe au recadrage. */
function snapPic() { const S = SHOT; if (!S || !S.ready) return; const v = S.vid, cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0); shotEnd(); SHOT = { mode: 'crop', src: cv, x: S.x, y: S.y, z: S.z, mirror: true }; sfx.click && sfx.click(); renderShot(); }
function filePic(f) {
  shotEnd(); const id = shotN, url = URL.createObjectURL(f), im = new Image(); im.onerror = () => { URL.revokeObjectURL(url); if (id === shotN) renderShot('badPic'); };
  im.onload = () => { URL.revokeObjectURL(url); if (id !== shotN || !profOpen || !im.width) return; const k = Math.min(1, 1000 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); SHOT = { mode: 'crop', src: cv, x: 0, y: 0, z: 1, mirror: false }; renderShot(); }; im.src = url;
}
/* Réduit la photo à la taille du médaillon, et baisse la qualité jusqu'à ce qu'elle tienne dans un message. */
function keepPic() {
  const S = SHOT; if (!S || S.mode !== 'crop') return; const cv = document.createElement('canvas'); cv.width = FACE_W; cv.height = FACE_H; const x = cv.getContext('2d'); x.fillStyle = '#39415e'; x.fillRect(0, 0, FACE_W, FACE_H); x.imageSmoothingQuality = 'high'; putPic(x, S.src, FACE_W, FACE_H, S);
  let f = ''; for (let q = .88; q > .15 && !f; q -= .09) f = goodFace(cv.toDataURL('image/jpeg', q)); shotEnd(); if (!f) { renderShot('badPic'); return; } PROF[profP].f = f; PROF[profP].on = true; saveProf(profP); renderShot();
}
const pinch = new Map(); let pinch0 = 0, pinchZ = 1;
function dragPic(e) {
  const S = SHOT; if (e.type === 'pointerup' || e.type === 'pointercancel') { pinch.delete(e.pointerId); pinch0 = 0; return; } if (!S || S.mode !== 'crop') return; e.preventDefault(); const cv = e.currentTarget, R = cv.getBoundingClientRect(), k = PFW / R.width, s = $('profil').classList.contains('flip') ? -1 : 1;
  if (e.type === 'pointerdown') { pinch.set(e.pointerId, [e.clientX, e.clientY]); pinch0 = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; } const p = pinch.get(e.pointerId); if (!p) return;
  if (pinch.size === 1) { S.x += (e.clientX - p[0]) * k * s; S.y += (e.clientY - p[1]) * k * s; } p[0] = e.clientX; p[1] = e.clientY;
  if (pinch.size === 2) { const [a, b] = [...pinch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!pinch0) { pinch0 = d || 1; pinchZ = S.z; } S.z = clamp(pinchZ * d / pinch0, 1, 4); const z = $('pf-zoom'); if (z) z.value = S.z; } drawPic();
}
document.getElementById('profil').addEventListener('click', e => {
  const b = e.target.closest('[data-pf]'); if (!b) return; const a = b.dataset.pf, C = PROF[profP];
  if (a === 'close') closeProfil(); else if (a === 'tab') { shotEnd(); profP = +b.dataset.v; renderProfil(); } else if (a === 'cam') camPic(); else if (a === 'file') { shotEnd(); renderShot(); $('pf-file').click(); } else if (a === 'snap') snapPic(); else if (a === 'keep') keepPic();
  else if (a === 'cancel') { shotEnd(); renderShot(); } else if (a === 'del') { C.f = ''; saveProf(profP); renderShot(); } else if (a === 'on' || a === 'off') { C.on = a === 'on'; saveProf(profP); renderShot(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && SHOT && SHOT.mode === 'cam' && SHOT.ready) { shotEnd(); renderShot(); } });      // on ne laisse pas la caméra allumée derrière une autre appli
