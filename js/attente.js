'use strict';
/* L'écran d'attente : pendant que le jeu se prépare, une voiture file sur le chemin, saute par-dessus un pigeon… qui revient se venger.
   Tout le dessin est dans la page (#wait, voir index.html) : des images légères déplacées par la carte graphique, qui continuent de bouger même quand le téléphone est occupé à lire les fichiers du jeu.
   Ce fichier est lu en premier. Il compte les fichiers en route (hold), prépare d'avance tout ce qui se dessinera en course (warm…), puis lève le rideau. */
const WAIT = { on: true, n: 0, all: 0, step: 0, at: performance.now(), seen: 0, todo: null, least: 1300, cap: 25000, bar: 0, late: 0, maj: false, lang: 'fr', el: document.getElementById('wait') };
const WAIT_TXT = {
  fr: ['On gonfle les pneus', 'On négocie avec les pigeons', 'On cherche les piles de la télécommande', 'On recolle les ailerons', 'On ratisse le gravier', 'On remplit les flaques', 'On cache les raccourcis', 'On fait briller les carrosseries', 'On essuie le pare-brise', 'On compte les roues : une, deux, trois…'],
  en: ['Pumping up the tyres', 'Negotiating with the pigeons', 'Looking for the remote\'s batteries', 'Gluing the wings back on', 'Raking the gravel', 'Filling the puddles', 'Hiding the shortcuts', 'Polishing the bodywork', 'Wiping the windscreen', 'Counting the wheels: one, two, three…'],
};
/* À appeler quand un fichier part en lecture ; la fonction rendue est à appeler quand il est prêt, ou s'il manque. */
function hold() { WAIT.n++; WAIT.all++; let off = false; return () => { if (!off) { off = true; WAIT.n--; } }; }
/* Une voiture au hasard, cinq phrases au hasard. */
function waitDress() {
  const e = WAIT.el; if (!e) return; let l = 'fr'; try { l = localStorage.getItem('mb-lang') || (/^fr/i.test(navigator.language || 'fr') ? 'fr' : 'en'); } catch (q) {} WAIT.lang = l in WAIT_TXT ? l : 'en';
  const cars = ['buggy', 'dragon', 'requin', 'fusee'].filter(c => c !== WAIT.car), c = WAIT.car = cars[Math.floor(Math.random() * cars.length)], P = (WAIT_TXT[l] || WAIT_TXT.en).slice();
  e.dataset.car = c; e.querySelector('.w-body img').src = 'assets/attente/' + c + '.webp'; for (const s of e.querySelectorAll('.w-say span')) s.textContent = P.splice(Math.floor(Math.random() * P.length), 1)[0];
}
/* Place l'animation dans le rectangle r, ou sur tout l'écran. */
function waitPlace(r) { WAIT.el.style.cssText = r ? `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--e:${Math.min(r.width * .032, r.height * .039).toFixed(2)}px;--d:-1.3s` : '--d:-1.3s'; }
addEventListener('resize', () => { const e = WAIT.el; if (e && !e.hidden && e.classList.contains('mini')) { const r = waitRoom(); if (r) waitPlace(r); } });
/* Montre l'animation, le temps que tout soit prêt (cap millisecondes au plus). */
function waitShow(r, cap) {
  const e = WAIT.el, W = WAIT, was = W.on; W.on = true; W.step = 0; W.seen = 0; W.at = performance.now(); W.least = 900; W.all = W.n; W.bar = 0; W.cap = cap || 20000; if (!e) return; if (!was) { e.hidden = true; waitDress(); } clearTimeout(W.end); e.classList.remove('out');
  e.classList.toggle('mini', !!r); if (r) menu.parentNode.insertBefore(e, menu);      // en petit : au-dessus du décor, sous le menu
  waitPlace(r); waitBar(0); void e.offsetWidth; e.hidden = false;
}
function waitBar(k, maj) { const W = WAIT; if (W.maj && !maj) return; W.bar = maj ? k : Math.max(W.bar, k); if (W.el) W.el.querySelector('.w-bar i').style.transform = `scaleX(${(.04 + .96 * W.bar).toFixed(3)})`; }
/* Tout est prêt : la voiture démarre en trombe et le rideau se lève. */
function waitEnd() { const W = WAIT, e = W.el; W.on = false; W.step = 0; W.todo = null; waitBar(1); if (!e) return; e.classList.add('out'); W.end = setTimeout(() => { e.hidden = true; }, 750); }
/* Passe au circuit i, puis fait la suite. S'il faut le construire, l'animation s'affiche d'abord, dans le rectangle r ou sur tout l'écran.
   Si l'on quitte le menu alors qu'elle joue encore en petit, elle passe en grand le temps de finir. */
function swapTrack(i, then, r, must) { const W = WAIT; W.todo = null; if (!webglOk || !W.el || (i === trackIdx && !must && (r || !W.on || !W.el.classList.contains('mini')))) { then(); return; } waitShow(r); W.todo = then; }
/* À chaque image tant que l'attente dure. Rend vrai quand le décor peut être dessiné sous le rideau. */
function waitFrame() {
  const W = WAIT, t = performance.now() - W.at; if (NET.on && (gstate === 'race' || gstate === 'countdown' && netCountdown() < 2)) { waitEnd(); return true; }      // en ligne, les autres n'attendent pas : on voit toujours le départ
  if (W.el && (menu.hidden || $('prep').hidden) && W.el.classList.contains('mini')) { W.el.classList.remove('mini'); waitPlace(null); }      // le menu est parti : l'animation prend tout l'écran
  if (W.step === 0) {
    if (W.todo) { if (++W.seen < 3) return false; const f = W.todo; W.todo = null; try { f(); } catch (e) { console.error(e); } return false; }      // d'abord montrer l'animation, ensuite seulement le gros travail
    if (W.n > 0 && (W.maj || t < W.cap)) { W.all = Math.max(W.all, W.n); waitBar(.45 + .35 * (1 - W.n / W.all)); return false; } W.step = 1; warmScene(); W.jobs = WARM.q.length || 1; return false;
  }
  if (W.step === 1) { if (WARM.q.length && t < W.cap * 1.4) { warmStep(22); waitBar(.8 + .18 * (1 - WARM.q.length / W.jobs)); return false; } W.step = 2; W.seen = 0; }
  if (++W.seen > 4 && t > W.least) waitEnd(); return true;
}

/* ---------- préchauffage ----------
   La première fois qu'un objet se dessine, la carte graphique doit fabriquer son programme, recevoir son image et sa forme : c'est ce qui faisait saccader les départs et les explosions.
   Chaque objet est donc dessiné une fois d'avance, dans une image minuscule que personne ne voit, y compris ceux qui n'apparaissent qu'en pleine course (missiles, cadeaux, flammes, lettres du POWWW…). */
const WARM = { q: [], seen: new Set(), L: 7, size: 3, rt: null, cam: null, extra: null };
function warmKey(o) { const M = Array.isArray(o.material) ? o.material : [o.material]; return M.map(m => m.uuid + '.' + m.version).join() + '|' + (o.geometry ? o.geometry.id : 0) + (o.isInstancedMesh ? 'i' : '') + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : ''); }
function warmAsk(root) { if (!root) return; root.traverse(o => { if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints) || !o.material) return; const k = warmKey(o); if (WARM.seen.has(k)) return; WARM.seen.add(k); WARM.q.push(o); }); }
/* Tout le décor en place, les voitures, et ce qui surgira plus tard. */
function warmScene() {
  if (!webglOk) return; if (!WARM.extra) { const G = WARM.extra = new THREE.Group(), add = f => { try { const o = f(); if (o) G.add(o); } catch (e) {} };
    add(makeBoxVis); add(makeGiftVis); add(makeMineVis); add(() => makeMissileVis(0xe5383b)); add(() => makeOilVis(30)); for (const k of ['crate', 'barrel', 'tyre', 'cone', 'amphora']) add(() => makePropVis(k)); add(() => powWord(3).g); add(() => flashRing(0xffffff)); if (PK.hand) add(handMesh); }
  warmAsk(scene); warmAsk(WARM.extra);
}
/* Dessine d'avance quelques objets, pendant ms millisecondes au plus. */
function warmStep(ms) {
  const Q = WARM.q, t0 = performance.now(); if (!Q.length) return; if (!WARM.cam) { WARM.cam = new THREE.PerspectiveCamera(60, 1, 5, 30000); WARM.cam.layers.set(WARM.L); }
  const cam = WARM.cam, photo = PHOTO.q && PHOTO.ok && renderer.capabilities.isWebGL2; cam.position.set(sunLight.target.position.x, 900, sunLight.target.position.z + 1); cam.lookAt(sunLight.target.position); sunLight.layers.enable(WARM.L); scene.traverse(o => { if (o.isLight) o.layers.enable(WARM.L); });
  if (photo && !WARM.rt) { WARM.rt = new THREE.WebGLMultisampleRenderTarget(32, 32, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, stencilBuffer: false }); WARM.rt.samples = 4; WARM.rt.depthTexture = new THREE.DepthTexture(32, 32, THREE.UnsignedIntType); }
  while (Q.length && performance.now() - t0 < ms) {
    const a = performance.now(), L = Q.splice(0, WARM.size), undo = []; let guest = false;
    for (const o of L) {
      let p = o, top = null; while (p) { if (!p.visible) { p.visible = true; undo.push([p, 'visible', false]); } top = p; p = p.parent; } if (top !== scene) { scene.add(top); undo.push([top, null]); }
      undo.push([o, 'frustumCulled', o.frustumCulled], [o.layers, 'mask', o.layers.mask]); o.frustumCulled = false; o.layers.enable(WARM.L);
    }
    try { renderer.setRenderTarget(photo ? WARM.rt : null); if (!photo) { renderer.setViewport(0, 0, 8, 8); renderer.setScissor(0, 0, 8, 8); } renderer.render(scene, cam); } catch (e) {}
    for (const [o, k, v] of undo.reverse()) if (k) o[k] = v; else scene.remove(o); const d = performance.now() - a; WARM.size = Math.max(1, Math.min(40, d > 26 ? WARM.size >> 1 : d < 9 ? WARM.size + 3 : WARM.size));
  }
  renderer.setRenderTarget(null);
}
/* La partie de l'écran que le menu de préparation laisse au décor (voir heroFree) ; rien si l'accueil occupe tout. */
function waitRoom() { if (menu.hidden || $('prep').hidden) return null; const s = $('p-side').getBoundingClientRect(); return CH > CW ? { left: 0, top: 0, width: CW, height: Math.min(CH, Math.round(s.top + 30)) } : { left: 0, top: 0, width: Math.min(CW, Math.round(s.left + 34)), height: CH }; }
/* Au départ : le compte à rebours patiente (cinq secondes au plus) si une carrosserie est encore en route. */
function gridReady() { const t = performance.now(); if (WAIT.n <= 0 && !WARM.q.length) return true; if (!WAIT.late) WAIT.late = t; return t - WAIT.late > 5000; }
waitDress(); waitBar(.05);
{ const free = hold(), n = 44, tick = setInterval(() => { waitBar(.05 + .38 * Math.min(1, document.scripts.length / n)); if (!WAIT.on || document.readyState === 'complete') clearInterval(tick); }, 120), done = () => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(free, free); else free(); }; if (document.readyState === 'complete') done(); else addEventListener('load', done); }
