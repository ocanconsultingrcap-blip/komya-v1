
const CACHE = 'komya-v1';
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
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('/index.html', c)); return res; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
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
    for (const client of windows) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      client.postMessage({ type: 'KOMYA_PUSH_NAVIGATE', entityType, entityId });
      if ('focus' in client) return client.focus();
    }
    return self.clients.openWindow(targetUrl);
  })());
});
