'use strict';
/* Le garage : la voiture du joueur sur l'établi, qu'on fait tourner du doigt, et le rayon de pièces à côté. Une pièce touchée se monte tout de suite sur la voiture, même pas encore achetée : on voit avant de payer.
   La photo de l'atelier sert de fond ; l'appareil photo 3D est réglé sur le même point de vue qu'elle, si bien que la voiture est vraiment posée sur le bois. */
const STAGE = { v: null, t: null, sc: null, cam: null, env: null, V: null, cat: 'body', pick: 0, open: false, yaw: -.65, w: 0, rest: 9, drag: 0, x: 0, lift: 0, zoom: 1, hop: 0, spin: 0, look: null, jobs: [], pics: new Map(), t0: 0, img: null };
/* Le point de vue de la photo, en largeurs d'image : focale, inclinaison, point de l'établi où se pose la voiture, et hauteur et recul de l'appareil au-dessus de ce point. */
const SHOP = { f: .705, tilt: .272, x: .479, y: .506, h: 89, back: 183 };
/* Pour chaque rayon : côté montré, rapprochement, coque retirée et posée derrière sur l'établi. */
const POSE = { body: [-.65, 1], tyres: [-.32, 1.1], rims: [-.12, 1.14], wing: [.82, 1.02], motor: [.62, .96, 1], battery: [-.5, .96, 1], shocks: [-.8, .98, 1], armor: [-.72, 1.02], paint: [-.5, 1], decor: [-.42, 1] };
const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- le décor ---------- */
function stageInit() {
  const S = STAGE, s = S.sc = new THREE.Scene(); S.cam = new THREE.PerspectiveCamera(2 * Math.atan(.375 / SHOP.f) * 180 / Math.PI, 4 / 3, 20, 900); S.cam.position.set((.5 - SHOP.x) / SHOP.f * 203, SHOP.h, SHOP.back); S.cam.rotation.x = -SHOP.tilt;
  S.back = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, box: { value: new THREE.Vector4(0, 0, 1, 1) }, on: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: 'uniform sampler2D map; uniform vec4 box; uniform float on; varying vec2 vUv; void main() { vec3 c = texture2D(map, box.xy + vUv * box.zw).rgb; gl_FragColor = vec4(mix(vec3(0.16, 0.11, 0.07), c, on), 1.0); }', depthTest: false, depthWrite: false });
  const b = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.back); b.frustumCulled = false; b.renderOrder = -10; s.add(b);
  const lamp = new THREE.DirectionalLight(0xffdcae, 1.05); lamp.position.set(-95, 190, -30); lamp.castShadow = true; const c = lamp.shadow.camera; c.left = c.bottom = -120; c.right = c.top = 120; c.near = 40; c.far = 420; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0008; lamp.shadow.normalBias = .4; lamp.shadow.radius = 3; S.lamp = lamp;
  const win = new THREE.DirectionalLight(0xdfeaff, .55); win.position.set(160, 95, 60); s.add(lamp, win, new THREE.HemisphereLight(0xfff1de, 0x7a4d28, .28));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(700, 500), new THREE.ShadowMaterial({ opacity: .5, depthWrite: false })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.renderOrder = -5; s.add(fl);
  // le plateau tournant
  const top = canvasTex(512, 512, (x, W) => { x.fillStyle = '#26272a'; x.fillRect(0, 0, W, W); x.translate(W / 2, W / 2); for (let i = 0; i < 90; i++) { x.save(); x.rotate(i * TAU / 90); x.fillStyle = i % 5 ? 'rgba(240,238,230,.42)' : '#f0eee6'; x.fillRect(W * .5 - (i % 5 ? 22 : 34), -1.2, i % 5 ? 12 : 24, 2.4); x.restore(); } x.strokeStyle = 'rgba(255,255,255,.05)'; for (let r = 20; r < 215; r += 5) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); } });
  S.disc = new THREE.Group(); const plate = new THREE.Mesh(new THREE.CircleGeometry(59.2, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: top, roughness: .82, metalness: 0, envMapIntensity: .3 })), rim = new THREE.Mesh(new THREE.LatheGeometry([[57, 0], [61.4, 0], [62, .6], [62, 4.6], [61.2, 5.5], [59, 5.5]].map(p => new THREE.Vector2(...p)), 96), new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: .28, metalness: 1, envMapIntensity: .7, side: THREE.DoubleSide }));
  plate.position.y = 5.4; plate.receiveShadow = rim.receiveShadow = true; rim.castShadow = true; S.disc.add(plate, rim); s.add(S.disc);
  // vignettes : une petite scène à part, mêmes reflets
  const q = S.ts = new THREE.Scene(), a = new THREE.DirectionalLight(0xfff3e2, 1.25), e = new THREE.DirectionalLight(0xdfeaff, .6); a.position.set(-50, 110, 70); e.position.set(90, 40, 40); q.add(a, e, new THREE.HemisphereLight(0xffffff, 0xb8aea0, .5)); S.tcam = new THREE.PerspectiveCamera(24, 4 / 3, 5, 2000); S.hold = new THREE.Group(); q.add(S.hold);
  const im = new Image(); im.onload = () => { S.img = im; const t = new THREE.Texture(im); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; S.back.uniforms.map.value = t; S.back.uniforms.on.value = 1; stageEnv(im); }; im.src = 'assets/garage/atelier.jpg'; stageEnv(null);
}
/* Ce que reflètent la carrosserie et les chromes : le mur d'outils, l'établi, la fenêtre et une rampe de néons au plafond. */
function stageEnv(im) {
  const t = envData(canvasTex(512, 256, (x, W, H) => {
    let g = x.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, '#6d665c'); g.addColorStop(1, '#8d7d68'); x.fillStyle = g; x.fillRect(0, 0, W, H / 2); g = x.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, '#8f765c'); g.addColorStop(1, '#5c4a3a'); x.fillStyle = g; x.fillRect(0, H / 2, W, H / 2);
    if (im) for (const [u, f] of [[.05, 1], [.55, -1]]) { x.save(); x.translate((u + .2) * W, 0); x.scale(f, 1); x.drawImage(im, 0, 0, im.width * .74, im.height * .52, -.2 * W, H * .22, .4 * W, H * .29); x.restore(); }
    x.fillStyle = '#ffffff'; x.fillRect(W * .37, H * .27, W * .07, H * .2); x.fillStyle = '#fff4e0'; x.fillRect(W * .02, H * .12, W * .4, H * .045); x.fillRect(W * .56, H * .15, W * .3, H * .04); x.fillStyle = '#ffe2b0'; x.beginPath(); x.arc(W * .13, H * .3, H * .03, 0, TAU); x.fill();
  }).image); if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer); const r = pmrem.fromEquirectangular(t); t.dispose(); if (STAGE.env) STAGE.env.dispose(); STAGE.env = r; STAGE.sc.environment = STAGE.ts.environment = r.texture;
}
function stageCar() {
  if (!CARART.body) return false; const S = STAGE; if (S.v) return true; const mk = () => { const v = makeCarVis(0); attachCarModel(v); for (const m of [v.modelMat, v.wheelMat]) m.userData.u.uDust = { value: new THREE.Vector4(.3, .25, .2, 0) }; v.ring.visible = v.flame.visible = v.shield.visible = false; if (v.caster) v.caster.visible = false; if (carLite) v.modelMat.normalMap = v.wheelMat.normalMap = null; return v; };
  S.v = mk(); S.t = mk(); S.sc.add(S.v.root, S.v.mshell); S.v.root.position.y = 5.5; stageDress(); return true;
}
function stageDress() { const S = STAGE; if (!S.v || !S.look) return; dress(S.v, S.look, S.look[8]); for (const r of [S.v.root, S.v.mshell]) r.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); const g = S.v.mshell.geometry; if (!g.boundingBox) g.computeBoundingBox(); S.low = g.boundingBox.min.y; }

/* ---------- une image du garage ---------- */
function stageFrame(dt) {
  const S = STAGE; if (!S.sc) stageInit(); const ready = stageCar(), box = $('g-view').getBoundingClientRect(), side = $('g-side').getBoundingClientRect(), wide = side.left > 4, W = wide ? Math.min(CW, side.left + 34) : CW, H = wide ? CH : Math.min(CH, side.top + 30); if (W < 20 || H < 20) return;
  const P = POSE[S.cat], k = calm() ? 1 : 1 - Math.exp(-dt * 5); S.t0 += dt; S.rest += dt;
  if (S.drag) S.w *= Math.exp(-dt * 10); else if (S.rest < 2.6) { S.yaw += S.w * dt; S.w *= Math.exp(-dt * 2.6); } else { const goal = P[0] + (calm() ? 0 : .2 * Math.sin(S.t0 * .55)); S.w = 0; S.yaw = S.yaw - wrapPi(S.yaw - goal) * (calm() ? 1 : 1 - Math.exp(-dt * 2.4)); }
  S.lift += ((P[2] || 0) - S.lift) * k; S.zoom += (P[1] - S.zoom) * k; S.hop = Math.max(0, S.hop - dt * 1.7); S.spin *= Math.exp(-dt * 1.6);
  // cadrage : la voiture au milieu de la partie libre, la photo couvre tout le reste
  const free = wide ? side.left : W, bars = $('g-bars').offsetHeight, fy = (H - (wide ? 0 : 30) - bars * .8) / 2 / H + .015, s = Math.max(W, H / .75, Math.min(free * .8 / .46, (H - bars) * .92 / .34) * S.zoom), cw = W / s, ch = H / s, cx = clamp(SHOP.x - free / 2 / W * cw, 0, 1 - cw), cy = clamp(SHOP.y - .02 - S.lift * .035 - fy * ch, 0, .75 - ch);
  S.back.uniforms.box.value.set(cx, 1 - (cy + ch) / .75, cw, ch / .75); S.cam.setViewOffset(1, .75, cx, cy, cw, ch); S.cam.updateMatrixWorld();
  if (ready) {
    const v = S.v, b = S.hop > 0 && !calm() ? Math.sin(S.hop * 16) * S.hop * S.hop * 5 : 0; S.disc.rotation.y = v.root.rotation.y = S.yaw; v.sprung.position.y = b; const q = clamp(S.lift * 1.04 - .02, 0, 1), l = q * q * (3 - 2 * q); v.mshell.position.set(4 * l, (5.5 + b) * (1 - l) + (.4 - S.low) * l + Math.sin(Math.PI * q) * 38, -97 * l); v.mshell.rotation.set(0, S.yaw + wrapPi(-.42 - S.yaw) * l, 0);
    v.wheels.forEach((w, i) => { w.g.position.y = w.y0; w.g.rotation.y = i < 2 && !P[2] ? -.3 * clamp(S.zoom * 4 - 4.2, 0, 1) : 0; w.tyre.rotation.z -= S.spin * dt * 9; });
  }
  renderer.setScissorTest(true); const pr = renderer.getPixelRatio(); for (let n = 0; n < 2 && S.jobs.length && ready; n++) stagePic(S.jobs.shift(), pr, H);
  renderer.setViewport(0, CH - H, W, H); renderer.setScissor(0, CH - H, W, H); S.lamp.castShadow = true; const V = S.V || (S.V = { p: -1, blur: 0, lens: 1, photo: { tone: [.06, 1, .06, .2] } }); V.cam = S.cam; V.scene = S.sc; V.focus = [120, 235, .5, .4]; photoView(V, 0, CH - H, W, H);
}

/* ---------- vignettes : la vraie pièce, photographiée une fois puis gardée ---------- */
const TW = 256, TH = 150;
const PICDEP = { body: 1, paint: 1, decor: 1, tyres: 1, rims: 1, wing: 1 };
function picKey(k, i) { const L = S_look().slice(), q = LOOK_KEYS.indexOf(k); L[q] = i; const n = { tyres: [2, 8], rims: [1, 8], wing: [0, 8], body: [2, 1, 3, 8, 9], paint: [0, 1, 2, 3, 9], decor: [0, 1, 2, 3, 8] }[k] || []; return k + i + ':' + n.map(j => L[j]).join() + (document.documentElement.dataset.theme || '') + S_tile(); }
const S_look = () => STAGE.look, S_tile = () => getComputedStyle(document.documentElement).getPropertyValue('--tile').trim() || '#e4e1d8';
function stagePic(j, pr) {
  const S = STAGE, { k, i, key } = j; if (S.pics.has(key)) return showPic(j); const L = S.look.slice(), q = LOOK_KEYS.indexOf(k), t = S.t; L[q] = i; if (k === 'paint' || k === 'decor') { L[4] = L[5] = L[6] = L[7] = 0; } const n = COQUES[L[0]];
  if (n && !(COQ[n] && COQ[n].ok)) { loadCoque(n, () => { if (S.open && S.cat === k) S.jobs.push(j); }); return; }
  dress(t, L, L[8]); const h = S.hold, full = k === 'body' || k === 'paint' || k === 'decor'; h.clear(); h.rotation.set(0, 0, 0); let az = -.62, el = .3, o;
  if (full) { if (k === 'body') { t.guard.visible = false; } o = t.root; }
  else if (k === 'tyres' || k === 'rims') { const w = t.wheels[1].tyre; o = new THREE.Mesh(w.geometry, w.material); az = -.5; el = .16; }
  else if (k === 'wing') { o = new THREE.Group(); if (i || COQUES[L[0]]) for (const m of t.mwing.children) { const c = new THREE.Mesh(m.geometry, m.material); c.position.copy(m.position); o.add(c); } az = -.95; el = .34; if (!o.children.length) o.add(new THREE.Mesh(wingGeo(1, 0), t.mechMat)); }
  else if (k === 'armor') { o = new THREE.Group(); o.add(new THREE.Mesh(CARART.body, t.modelMat), new THREE.Mesh(t.deck.geometry, t.mechMat)); if (i) o.add(new THREE.Mesh(guardGeo(i), t.mechMat)); az = -.8; el = .45; }
  else { o = new THREE.Mesh(k === 'shocks' ? shockGeo(i) : partGeo(k, i), t.mechMat); az = k === 'shocks' ? -.35 : -.7; el = k === 'shocks' ? .3 : .55; if (k === 'shocks') o.rotation.z = .45; }
  h.add(o); h.updateMatrixWorld(true); const bb = new THREE.Box3(); if (full) bb.set(new THREE.Vector3(-50, 0, -36), new THREE.Vector3(50, 58, 36)); else bb.setFromObject(o); const c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() / 2, d = r / Math.sin(12 * Math.PI / 180) * (full ? .8 : k === 'wing' ? .8 : k === 'shocks' ? .72 : .92);
  const cam = S.tcam; cam.position.set(c.x - Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(c); S.ts.background = new THREE.Color(S_tile()); renderer.setRenderTarget(null); renderer.setViewport(0, CH - TH / pr, TW / pr, TH / pr); renderer.setScissor(0, CH - TH / pr, TW / pr, TH / pr); renderer.render(S.ts, cam); h.clear();
  const M = renderer.domElement, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; cv.getContext('2d').drawImage(M, 0, 0, TW, TH, 0, 0, TW, TH); if (S.pics.size > 160) S.pics.delete(S.pics.keys().next().value); S.pics.set(key, cv); showPic(j);
}
function showPic(j) { const cv = STAGE.cat === j.k && $('g-items').querySelector(`[data-i="${j.i}"] canvas`); if (cv) { cv.getContext('2d').drawImage(STAGE.pics.get(j.key), 0, 0); cv.classList.add('on'); } }
function askPics() { const S = STAGE; S.jobs = []; KITS[S.cat].items.forEach((_, i) => { const key = picKey(S.cat, i), j = { k: S.cat, i, key }; if (S.pics.has(key)) showPic(j); else S.jobs.push(j); }); }

/* ---------- le rayon de pièces ---------- */
const lng = a => a[lang === 'en' ? 1 : 0];
/* L'effet d'une pièce en quelques mots, par rapport à la pièce de série. */
function effectOf(k, i) {
  const f = KITS[k].items[i][3]; if (!f) return KITS[k].items.some(q => q[3]) ? T('g_stock') : T('g_style'); const N = { p: 'g_p', h: 'g_h', l: 'g_l', a: 'g_a', b: 'g_b', w: 'g_w', s: 'g_s' }, pc = (v, s) => (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 1000) / 10 + ' %', o = [];
  if (f.h && f.h === f.l) o.push(T('g_grip') + ' ' + pc(f.h - 1)); else for (const q of ['h', 'l']) if (f[q] && f[q] !== 1) o.push(T(N[q]) + ' ' + pc(f[q] - 1)); if (f.p) o.unshift(T('g_p') + ' ' + pc(f.p - 1)); if (f.a) o.push(T('g_a') + ' ' + pc(f.a - 1)); if (f.b) o.push(T('g_b') + ' ' + pc(f.b - 1)); if (f.w) o.push(T('g_w') + ' ' + pc(f.w)); if (f.s) o.push(T('g_s') + ' ' + pc(f.s)); return o.join(' · ').replace(/(\d)\.(\d)/g, lang === 'fr' ? '$1,$2' : '$1.$2');
}
function pickPart(i, quiet) {
  const S = STAGE, k = S.cat, q = LOOK_KEYS.indexOf(k); S.pick = i; if (owns(k, i) && atelier.on[k] !== i) { wearPart(k, i); if (!quiet) { initAudio(); sfx.part(); } } const L = myLook(); L[q] = i; const same = S.look && S.look.join() === L.join(); S.look = L; if (!same) { stageDress(); S.hop = 1; if (k === 'tyres' || k === 'rims') S.spin = 1; S.rest = 9; }
  garageState(); if (!quiet) showPick();
}
function showPick() { const e = $('g-items').querySelector('[aria-pressed="true"]'); if (e) e.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
function openCat(k) { const S = STAGE; S.cat = k; S.look = myLook(); S.pick = atelier.on[k]; S.rest = 9; stageDress(); renderShelf(); }
function renderShelf() {
  const S = STAGE, K = KITS[S.cat]; $('g-cats').innerHTML = KIT.map(c => `<button type="button" role="tab" data-c="${c.k}" aria-selected="${c.k === S.cat}"><span>${lng(c.n)}</span></button>`).join('');
  $('g-items').innerHTML = K.items.map((it, i) => `<button type="button" class="g-it" data-i="${i}"><canvas width="${TW}" height="${TH}" aria-hidden="true"></canvas><b>${lng(it)}</b><small>${effectOf(S.cat, i)}</small><span class="g-st"></span></button>`).join('')
    + `<div class="g-note">${LV.filter(l => trophies[l]).map(l => `<span class="tro t${trophies[l]}">${svg(MODE_SVG.cup)}${T('lv_' + l)} · ${ord(trophies[l])}</span>`).join('')}<p>${T('garageHint')}</p></div>`;
  $('g-cats').querySelectorAll('button').forEach(b => b.onclick = () => { openCat(b.dataset.c); const n = $('g-cats').querySelector('[aria-selected="true"]'); n.focus({ preventScroll: true }); }); $('g-items').querySelectorAll('.g-it').forEach(b => b.onclick = () => pickPart(+b.dataset.i));
  const n = $('g-cats').querySelector('[aria-selected="true"]'), C = $('g-cats'); C.scrollLeft = n.offsetLeft - C.clientWidth / 2 + n.offsetWidth / 2; garageState(); const e = $('g-items').querySelector('[aria-pressed="true"]'); $('g-items').scrollTop = e.offsetTop > $('g-items').clientHeight - 60 ? e.offsetTop - 8 : 0;
}
function garageState() {
  const S = STAGE, k = S.cat, it = KITS[k].items[S.pick], have = owns(k, S.pick), short = it[2] - wallet; $('g-purse').innerHTML = COIN + `<b>${wallet}</b>`;
  $('g-items').querySelectorAll('.g-it').forEach(b => { const i = +b.dataset.i, on = atelier.on[k] === i; b.setAttribute('aria-pressed', i === S.pick); b.classList.toggle('worn', on); b.lastElementChild.innerHTML = on ? T('g_on') : owns(k, i) ? T('g_mine') : COIN + KITS[k].items[i][2]; });
  $('g-act').hidden = have; $('g-act').innerHTML = have ? '' : short > 0 ? `<p>${Tn('g_short', { n: `<b>${short}</b>` })}</p>` : `<button type="button" class="go" id="g-buy"><span>${T('g_buy')}</span><span class="g-pr">${COIN}${it[2]}</span></button>`;
  const y = $('g-buy'); if (y) y.onclick = () => { initAudio(); if (buyPart(k, S.pick)) { sfx.coin(0); sfx.repair(); S.hop = 1; S.spin = 1; garageState(); toast(T('g_done')); } };
  const A = kitBars(myLook()), B = kitBars(S.look), f = v => (v * 100).toFixed(1); $('g-bars').innerHTML = KIT_BARS.map(([q, n]) => { const a = A[q], b = B[q], d = b - a; return `<div class="g-bar"><span>${lng(n)}</span><i><u style="width:${f(Math.min(a, b))}%"></u>${Math.abs(d) > .004 ? `<u class="${d > 0 ? 'up' : 'dn'}" style="width:${f(Math.abs(d))}%"></u>` : ''}</i></div>`; }).join(''); askPics();
}
/* La langue ou le thème a changé pendant que le garage est ouvert. */
function renderGarage() { if (STAGE.open) renderShelf(); }
function openGarage(cat) {
  const S = STAGE; S.open = garageOpen = true; menu.hidden = true; $('garage').hidden = false; $('g-back').innerHTML = CHEVRON + '<span>' + T('back') + '</span>'; S.yaw = -2.2; S.zoom = .9; S.lift = 0; openCat(KITS[cat] ? cat : S.cat);
}
function closeGarage() { STAGE.open = garageOpen = false; STAGE.jobs = []; $('garage').hidden = true; menu.hidden = false; menuScene(); refreshMenu(); }
function stageInput() {
  const S = STAGE, e = $('g-view'), up = () => { S.drag = 0; S.rest = 0; }; $('g-back').onclick = closeGarage;
  e.onpointerdown = q => { if (q.target.closest('button')) return; S.drag = 1; S.x = q.clientX; S.w = 0; try { e.setPointerCapture(q.pointerId); } catch (er) {} }; e.onpointermove = q => { if (!S.drag) return; const d = (q.clientX - S.x) * .011; S.x = q.clientX; S.yaw += d; S.w = clamp(S.w * .6 + d * 24, -7, 7); }; e.onpointerup = e.onpointercancel = up;
  $('g-side').addEventListener('keydown', q => { const t = q.target; if (t.getAttribute('role') !== 'tab' || !['ArrowRight', 'ArrowLeft'].includes(q.key)) return; const i = KIT.findIndex(c => c.k === t.dataset.c), n = KIT[(i + (q.key === 'ArrowRight' ? 1 : KIT.length - 1)) % KIT.length].k; openCat(n); $('g-cats').querySelector('[aria-selected="true"]').focus(); });
}
