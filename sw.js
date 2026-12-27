'use strict';
/* Service worker de l'appli web installée : garde une copie du jeu sur l'appareil pour qu'il démarre vite et marche sans réseau (hors jeu en ligne).
   Changer le numéro de CACHE quand une image ou une bibliothèque est remplacée. */
const CACHE = 'mini-bolides-v8';
const FILES = ["./", "index.html", "manifest.webmanifest", "vendor/three.min.js", "vendor/GLTFLoader.js", "vendor/peerjs.min.js", "js/lumiere.js", "js/art.js", "js/buggy.js", "js/tracks.js", "js/audio.js", "js/world.js", "js/park.js", "js/bricole.js", "js/objets.js", "js/nature.js", "js/life.js", "js/worlds.js", "js/career.js", "js/game.js", "js/net.js", "js/hub.js", "js/profil.js", "js/voix.js", "js/ui.js", "js/parkmodels.js", "js/carmodels.js", "assets/key.jpg", "assets/t0/ground.jpg", "assets/t0/road.jpg", "assets/t0/sky.jpg", "assets/t0/props.webp", "assets/t1/ground.jpg", "assets/t1/road.jpg", "assets/t1/sky.jpg", "assets/t1/props.webp", "assets/t2/ground.jpg", "assets/t2/road.jpg", "assets/t2/sky.jpg", "assets/t2/props.webp", "assets/t3/ground.jpg", "assets/t3/road.jpg", "assets/t3/sky.jpg", "assets/t3/props.webp", "assets/t4/ground.jpg", "assets/t4/road.jpg", "assets/t4/sky.jpg", "assets/t4/props.webp", "assets/t4/sand.jpg", "assets/t4/wood.jpg", "assets/t5/ground.jpg", "assets/t5/road.jpg", "assets/t5/sky.jpg", "assets/t5/props.webp", "assets/mat/bits.webp", "assets/mat/crate.jpg", "assets/mat/drum.jpg", "assets/mat/foam.jpg", "assets/mat/gift.jpg", "assets/mat/grass.webp", "assets/mat/kerb.jpg", "assets/mat/log.jpg", "assets/mat/rock.jpg", "assets/mat/slab.jpg", "assets/run/gravel.jpg", "assets/run/chips.jpg", "icons/icon-192.png", "icons/icon-512.png"];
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
