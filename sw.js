// Service Worker: يخزّن ملفات التطبيق ونصوص القرآن، ويترك الصوت للشبكة
const VERSION = 'hifz-v4';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // الصوت: لا نتدخل (ملفات كبيرة وطلبات Range)
  if (req.destination === 'audio' || url.pathname.endsWith('.mp3') || req.headers.has('range')) return;

  // نصوص القرآن: الشبكة أولاً ثم النسخة المخزنة (للقراءة بدون إنترنت)
  if (url.hostname === 'api.alquran.cloud' || (url.hostname.endsWith('mp3quran.net') && url.pathname.startsWith('/api'))) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // الخطوط: نسخة مخزنة فوراً مع تحديث في الخلفية
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy));
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // ملفات التطبيق: المخزّن أولاً
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).catch(() => caches.match('./index.html')))
    );
  }
});
