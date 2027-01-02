/* J2shape — service worker : l'app marche sans réseau (sous-sol de salle).
   Le lecteur de code-barres (vendor/) est mis en cache au premier scan.
   Changer VERSION à chaque mise à jour publiée. */
const VERSION = 'j2gym-43';
/* photos des Courses saines (img/c/) : cache à part, gardé d'une version à l'autre (une photo = un code-barres, elle ne change pas) */
const IMGC = 'j2gym-img-1';
const ASSETS = [
  './', 'index.html', 'app.css', 'app.js', 'nutrition.js', 'moves.js', 'league.js', 'plan.js', 'share.js', 'exinfo.js', 'fast.js', 'guide.js', 'programs.js', 'mob.js', 'savoir.js', 'photos.js', 'suivi.js', 'sommeil.js', 'semaine.js', 'courses-data.js', 'courses.js', 'defis.js', 'ai.js', 'exercises.js', 'standards.js', 'cardio.js', 'ciqual.js', 'manifest.webmanifest',
  'fonts/league-gothic.woff2', 'fonts/montserrat.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== IMGC).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* cache d'abord (instantané, hors ligne), puis mise à jour en arrière-plan */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.includes('/img/c/')) {
    e.respondWith(caches.open(IMGC).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
