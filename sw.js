/* 成语记忆卡片 Service Worker：缓存单文件应用，装到主屏后断网也能用 */
const CACHE = 'idiom-cards-v1';
const APP = './成语记忆卡片.html';
const PRECACHE = [
  APP,
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(async cache => {
      // 逐个添加：某个资源缺失（比如图标还没上传）时，不影响应用本体入缓存
      await Promise.all(PRECACHE.map(url => cache.add(url).catch(() => undefined)));
      await self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(APP, { ignoreSearch: true });
        const network = fetch(req)
          .then(res => {
            if (res && res.ok) cache.put(APP, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await network) || new Response('当前离线，请联网后再试一次。', {
          status: 503,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
      })(),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      cached =>
        cached ||
        fetch(req).then(res => {
          if (res && res.ok) caches.open(CACHE).then(cache => cache.put(req, res.clone()));
          return res;
        }),
    ),
  );
});
