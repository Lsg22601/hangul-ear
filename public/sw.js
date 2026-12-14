// Service worker 한글 Ear: сайт открывается с главного экрана телефона и без сети.
// Страница — сначала из сети (чтобы сразу видеть обновления), без сети — из кэша.
// Файлы сборки (assets/ с хешем в имени) и иконки — из кэша, они не меняются.
// Запросы к другим сайтам (Supabase, YouTube, ИИ) не трогаем.
const CACHE = 'hangul-ear-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) {
          cache.put('index', res.clone());
          pruneAssets(res.clone(), cache);
        }
        return res;
      } catch {
        return (await cache.match('index')) || Response.error();
      }
    })());
    return;
  }

  if (/\/assets\/|\.(png|webmanifest)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
  }
});

// Старые файлы сборки, на которые новая страница уже не ссылается, удаляем из кэша
async function pruneAssets(res, cache) {
  try {
    const html = await res.text();
    for (const key of await cache.keys()) {
      const name = new URL(key.url).pathname.split('/').pop();
      if (key.url.includes('/assets/') && name.startsWith('index-') && !html.includes(name)) await cache.delete(key);
    }
  } catch { /* не страшно */ }
}
