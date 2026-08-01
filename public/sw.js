// Mr. Trashcan Service Worker — PWA Offline Support
const CACHE = 'mrtrashcan-v1';
const STATIC = [
  '/',
  '/hub.html',
  '/signin.html',
  '/signup',
  '/admin/signin.html',
  '/admin/index.html',
  '/dispatcher/signin.html',
  '/dispatcher/index.html',
  '/runner/signin.html',
  '/runner/index.html',
  '/dashboard.html',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/favicon.svg',
  '/logo.svg'
];

self.addEventListener('install', (e: any) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC)));
  self.skipWaiting();
});

self.addEventListener('activate', (e: any) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== CACHE).map(k => caches.delete(k))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', (e: any) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached =>
      cached || fetch(e.request).then(res => {
        if (res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => {
        if (e.request.mode === 'navigate') return caches.match('/');
        return new Response('Offline', { status: 503 });
      })
    )
    );
    });

    self.addEventListener('push', (e: any) => {
    const data = e.data ? e.data.json() : { title: 'Mr. Trashcan', body: 'You have a new notification.' };
    e.waitUntil(
    self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icon-192x192.png',
    badge: '/icon-192x192.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'default',
    data: data.url || '/dashboard'
    })
    );
    });

    self.addEventListener('notificationclick', (e: any) => {
    e.notification.close();
    e.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList: any) => {
    for (const client of clientList) {
    if (client.url && 'focus' in client) return client.focus();
    }
    if (clients.openWindow) return clients.openWindow(e.notification.data || '/dashboard');
    })
    );
    });