/* Scores - service worker: web push notifications */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

function showNotificationFromPayload(payload) {
  const p = payload || {};
  const title = p.title || 'Scores';
  const options = {
    body: String(p.body || '').replace(/\r\n/g, '\n'),
    icon: p.icon || 'icon-192.png',
    badge: p.badge || 'badge-96.png',
    data: { url: p.url || './' }
  };
  if (p.image) options.image = p.image;
  if (p.tag) {
    options.tag = p.tag;
    options.renotify = true;
  }
  if (p.vibrate) options.vibrate = p.vibrate;
  return self.registration.showNotification(title, options);
}

self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    payload = { title: event.data ? event.data.text() : 'Scores' };
  }
  event.waitUntil(showNotificationFromPayload(payload));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const raw = (event.notification.data && event.notification.data.url) || './';
  const target = new URL(raw, self.registration.scope).href;
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      if (client.url.indexOf('/my-scores/') !== -1) {
        try { await client.focus(); } catch (err) {}
        if (client.url !== target && client.navigate) {
          try { await client.navigate(target); return; } catch (err) {}
        }
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

/* local test hook: the page can ask the worker to render a notification */
self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.type === 'test-notification') event.waitUntil(showNotificationFromPayload(d.payload));
});
