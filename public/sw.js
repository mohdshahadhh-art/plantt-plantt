// Chène Plant Care - Production Service Worker for Offline PWA Support, Push Notifications & Click Deep-Linking
const CACHE_NAME = 'chene-plant-care-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/default-avatar.jpg',
  '/plants/fallback-plant.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('Pre-cache error:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Cache & network strategy (skips API routes & Vite dev HMR modules)
self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  if (event.request.method !== 'GET' || !url.startsWith('http')) {
    return;
  }

  if (
    url.includes('/api/') ||
    url.includes('/@vite') ||
    url.includes('/@react-refresh') ||
    url.includes('/src/') ||
    url.includes('/node_modules/')
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return networkResponse;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
        });
    })
  );
});

// Message listener for push notification triggers from client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'TRIGGER_PUSH_NOTIFICATION') {
    const { title, options } = event.data;
    event.waitUntil(
      self.registration.showNotification(title || '🌿 Chène Plant Care', {
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        ...options
      })
    );
  }
});

// Native Web Push Event
self.addEventListener('push', (event) => {
  let data = {
    title: '🌿 Plant Care Reminder',
    body: 'One of your houseplants needs attention.',
    actionUrl: '/'
  };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: data.tag || 'plant-care-reminder',
      renotify: true,
      data: { actionUrl: data.actionUrl || '/' }
    })
  );
});

// Periodic Background Sync (when supported by Chromium/PWA)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'plant-care-check') {
    event.waitUntil(
      fetch('/api/cron/run-reminders').catch(() => {})
    );
  }
});

// Notification Click Handler: navigates or focuses app to the relevant plant
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.actionUrl || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({ type: 'NOTIFICATION_NAVIGATE', actionUrl: targetUrl });
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
