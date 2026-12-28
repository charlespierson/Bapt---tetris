'use strict';
/* Service worker de l'appli web installée : garde une copie du jeu sur l'appareil pour qu'il démarre vite et marche sans réseau (hors jeu en ligne).
   Changer le numéro de CACHE quand une image ou une bibliothèque est remplacée. */
const CACHE = 'mini-bolides-v14';
const FILES = ["./", "index.html", "manifest.webmanifest", "vendor/three.min.js", "vendor/GLTFLoader.js", "vendor/peerjs.min.js", "js/lumiere.js", "js/art.js", "js/buggy.js", "js/foulees.js", "js/tracks.js", "js/sons.js", "js/audio.js", "js/world.js", "js/park.js", "js/ponts.js", "js/bricole.js", "js/objets.js", "js/nature.js", "js/life.js", "js/worlds.js", "js/arenes.js", "js/gens/croco.js", "js/career.js", "js/game.js", "js/net.js", "js/hub.js", "js/visage.js", "js/visagemodele.js", "js/tete3d.js", "js/profil.js", "js/voix.js", "js/ui.js", "js/parkmodels.js", "js/gens/plage.js", "js/gens/mousse.js", "js/gens/jardin.js", "js/gens/fille.js", "js/gens/rando.js", "js/gens/randa.js", "js/gens/ville.js", "js/gens/dame.js", "js/carmodels.js", "js/lieux.js", "js/photo.js", "js/scans.js", "assets/key.jpg", "assets/t0/ground.jpg", "assets/t0/road.jpg", "assets/t0/sky.jpg", "assets/t0/props.webp", "assets/t1/ground.jpg", "assets/t1/road.jpg", "assets/t1/sky.jpg", "assets/t1/props.webp", "assets/t2/ground.jpg", "assets/t2/road.jpg", "assets/t2/sky.jpg", "assets/t2/props.webp", "assets/t3/ground.jpg", "assets/t3/road.jpg", "assets/t3/sky.jpg", "assets/t3/props.webp", "assets/t4/ground.jpg", "assets/t4/road.jpg", "assets/t4/sky.jpg", "assets/t4/props.webp", "assets/t4/sand.jpg", "assets/t4/wood.jpg", "assets/t5/ground.jpg", "assets/t5/road.jpg", "assets/t5/sky.jpg", "assets/t5/props.webp", "assets/mat/bits.webp", "assets/mat/crate.jpg", "assets/mat/foam.jpg", "assets/mat/gift.jpg", "assets/mat/grass.webp", "assets/mat/gradin.jpg", "assets/mat/gradin_n.jpg", "assets/mat/porte.jpg", "assets/mat/banniere.jpg", "assets/mat/log.jpg", "assets/mat/rock.jpg", "assets/mat/slab.jpg", "assets/run/gravel.jpg", "assets/run/chips.jpg", "icons/icon-192.png", "icons/icon-512.png", "assets/mat/beton.jpg", "assets/mat/beton_n.jpg", "assets/mat/bois.jpg", "assets/mat/bois_n.jpg", "assets/mat/brique.jpg", "assets/mat/brique_n.jpg", "assets/mat/contreplaque.jpg", "assets/mat/contreplaque_n.jpg", "assets/mat/corde.jpg", "assets/mat/corde_n.jpg", "assets/mat/pierre.jpg", "assets/mat/pierre_n.jpg", "assets/mat/rock_n.jpg", "assets/mat/slab_n.jpg", "assets/mat/traverse.jpg", "assets/mat/traverse_n.jpg", "assets/mat/turbo.jpg", "assets/mat/turbo_n.jpg", "assets/mat/vibreur.jpg", "assets/mat/vibreur_n.jpg", "assets/run/chips_n.jpg", "assets/run/gravel_n.jpg", "assets/t0/env.jpg", "assets/t0/ground_n.jpg", "assets/t0/road_n.jpg", "assets/t1/env.jpg", "assets/t1/ground_n.jpg", "assets/t1/road_n.jpg", "assets/t2/env.jpg", "assets/t2/ground_n.jpg", "assets/t2/road_n.jpg", "assets/t3/env.jpg", "assets/t3/ground_n.jpg", "assets/t3/road_n.jpg", "assets/t4/env.jpg", "assets/t4/ground_n.jpg", "assets/t4/road_n.jpg", "assets/t4/sand_n.jpg", "assets/t4/wood_n.jpg", "assets/t5/env.jpg", "assets/t5/ground_n.jpg", "assets/t5/road_n.jpg"];
function keep(req, res) { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); } return res; }
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/(assets|vendor|icons)\//.test(url.pathname)) {
    // images et bibliothèques : la copie locale d'abord
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => keep(req, res))));
  } else {
    // page et scripts du jeu : le réseau d'abord, pour recevoir les mises à jour ; la copie locale en secours
    e.respondWith(fetch(req).then(res => keep(req, res)).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
