const C = 'ink-2', FONT = /^fonts\.(googleapis|gstatic)\.com$/;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['app/', 'app/app.js', 'app/logo.webp', 'app/weather.json', 'app/bus.json', 'config.js', 'member.js', 'settings.js', 'visit.js'])).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), own = u.origin === location.origin;
  if (r.method !== 'GET' || !(own || FONT.test(u.host)) || /\.pdf$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    if (!own) { const had = await c.match(r); if (had) return had; }
    try { const got = await fetch(r); if (got.ok || got.type === 'opaque') c.put(r, got.clone()).catch(() => {}); return got; }
    catch (x) { return (await c.match(r, {ignoreSearch: own})) || (r.mode === 'navigate' && await c.match('app/')) || Response.error(); }
  })());
});
