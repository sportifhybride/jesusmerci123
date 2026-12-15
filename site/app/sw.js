/* Service worker : garde l'application utilisable hors connexion (fichiers de l'app + dernieres donnees perso consultees, effacees a la deconnexion). */
const V = 'hybride-app-v31';
const API_C = 'hybride-api-v1';
const API_OK = ['/api/app/me', '/api/app/plan', '/api/app/workouts', '/api/app/programs', '/api/app/nutrition'];
const SHELL = ['./', 'app.css', 'app.js', 'i18n.js', 'i18n-tools.js', 'i18n-train.js', 'i18n-nutri.js', 'i18n-v5.js', 'i18n-v6.js', 'i18n-v7.js', 'i18n-v8.js', 'saut.js', 'plan.js', 'i18n-v9.js', 'i18n-v10.js','i18n-v11.js', 'community.js', 'tools-math.js', 'ui.js', 'importers.js', 'tools.js', 'train.js', 'nutri.js', 'evo.js', 'remind.js', 'records.js', 'sports.js', 'install.js', 'programs.js', 'guide.js', 'cycle.js', 'fonts/inter-latin-wght-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-italic.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== API_C).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  /* donnees personnelles : reseau d'abord, copie sur le telephone seulement si le reseau manque (effacee a la deconnexion) */
  if (r.method === 'GET' && u.origin === location.origin && API_OK.includes(u.pathname)) {
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(API_C).then((c) => c.put(r, cp)); } return res; })
      .catch(() => caches.open(API_C).then((c) => c.match(r)).then((m) => m || new Response('{"error":"Hors connexion"}', { status: 503, headers: { 'content-type': 'application/json' } }))));
    return;
  }
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/app/')) return;
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('./'))));
});

/* Rappels : notification sans contenu envoyee par le serveur a l'heure choisie */
self.addEventListener('push', (e) => {
  const l = (self.navigator.language || 'fr').slice(0, 2);
  const T = { fr: 'Pense à remplir ta journée : repas, eau, sommeil, séance.', en: 'Remember to fill in your day: meals, water, sleep, workout.', es: 'Acuérdate de rellenar tu día: comidas, agua, sueño, sesión.' };
  const show = (body) => self.registration.showNotification('Sportif Hybride', { body, icon: '/app/icons/icon-192.png', badge: '/app/icons/icon-192.png', tag: 'hc-reminder', renotify: true });
  e.waitUntil(fetch('/api/app/push-next', { credentials: 'same-origin' }).then((r) => r.ok ? r.json() : {}).catch(() => ({})).then((d) => show(d && d.body ? d.body : (T[l] || T.fr))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) { if (c.url.includes('/app/') && 'focus' in c) return c.focus(); } return self.clients.openWindow('/app/'); }));
});
