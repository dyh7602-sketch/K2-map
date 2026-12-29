// 다른 앱을 보는 동안 온 무전을 알림으로 띄우고, 누르면 ON-지기로 돌아온다. 화면이나 파일은 건드리지 않는다
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope)); /* 내 앱 창만: 같은 주소 아래 온지기 1·ON-지기2 창이 섞여 다른 앱이 앞으로 나오던 것 (2026-12-29) */ return c ? c.focus() : self.clients.openWindow(`${self.registration.scope}?home`); })); });
