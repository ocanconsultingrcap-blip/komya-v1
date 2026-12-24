
const CACHE = 'komya-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return; // jamais de cache pour Supabase (données privées)
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => {
      // Cache only the real application shell, never dynamic share-preview HTML.
      if (res.ok && (u.pathname === '/' || u.pathname === '/index.html')) {
        const copy = res.clone();
        void caches.open(CACHE).then(cache => cache.put('/index.html', copy));
      }
      return res;
    }).catch(async () => (await caches.match('/index.html')) || Response.error()));
    return;
  }
  // Cache only static assets. Never cache function/API/auth or user-specific GET responses.
  const staticAsset = /\.(?:js|css|svg|png|jpe?g|webp|ico|woff2?|ttf|webmanifest)$/i.test(u.pathname);
  if (!staticAsset || u.pathname.startsWith('/.netlify/') || u.pathname.startsWith('/rest/')) return;
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      void caches.open(CACHE).then(cache => cache.put(r, copy));
    }
    return res;
  })));
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const title = payload.title || 'KOMYA';
  const options = {
    body: payload.body || 'Tu as une nouvelle notification.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.notificationId || undefined,
    renotify: false,
    data: {
      entityType: payload.entityType || null,
      entityId: payload.entityId || null,
      postId: payload.postId || null,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};
  const entityType = data.entityType;
  const entityId = data.entityId;
  let targetUrl = '/';
  if (entityType === 'post' && entityId) targetUrl = `/post/${encodeURIComponent(entityId)}`;
  else if (entityType === 'resource' && entityId) targetUrl = `/resource/${encodeURIComponent(entityId)}`;
  else if (entityType === 'conversation' && entityId) targetUrl = `/?conversation=${encodeURIComponent(entityId)}`;
  else if (entityType === 'comment' && entityId && data.postId) targetUrl = `/post/${encodeURIComponent(data.postId)}?comment=${encodeURIComponent(entityId)}`;
  else if ((entityType === 'group' || entityType === 'network') && entityId) targetUrl = `/group/${encodeURIComponent(entityId)}`;
  else if (entityType === 'profile' && entityId) targetUrl = `/profile/${encodeURIComponent(entityId)}`;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const destination = new URL(targetUrl, self.location.origin);
    for (const client of windows) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      // Si la page est déjà sur cette destination, le message permet à React
      // de rafraîchir la cible sans recharger. Sinon, naviguer le client garantit
      // le deep link même si son écouteur React n'est pas encore monté.
      if (new URL(client.url).href === destination.href) {
        client.postMessage({ type: 'KOMYA_PUSH_NAVIGATE', entityType, entityId });
        return client.focus();
      }
      if ('navigate' in client) {
        const navigated = await client.navigate(destination.href);
        if (navigated) return navigated.focus();
      }
      return client.focus();
    }
    return self.clients.openWindow(destination.href);
  })());
});
