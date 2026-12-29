// 다른 앱을 보는 동안 온 무전을 알림으로 띄우고, 누르면 ON-지기로 돌아온다. 화면이나 파일은 건드리지 않는다
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => x.url.includes('/staff/')); return c ? c.focus() : self.clients.openWindow('./?home'); })); });
