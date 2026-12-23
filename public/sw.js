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
        // no-cache: спросить сервер, а не взять страницу, которую браузер хранит до 10 минут
        const res = await fetch(req, { cache: 'no-cache' });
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

// Старые файлы сборки, на которые новая версия уже не ссылается, удаляем из кэша.
// Страница ссылается на главный файл (index-*.js), а он — на файлы разделов; проверяем по обоим.
async function pruneAssets(res, cache) {
  try {
    const html = await res.text();
    const entry = html.match(/assets\/index-[\w-]+\.js/)?.[0];
    if (!entry) return;
    const main = await fetch(new URL(entry, self.registration.scope));
    if (!main.ok) return;
    // обходим ссылки по цепочке: страница → главный файл → разделы → их словари
    let refs = html + (await main.text());
    const assets = (await cache.keys()).filter((k) => k.url.includes('/assets/'));
    const nameOf = (k) => new URL(k.url).pathname.split('/').pop();
    const live = new Set();
    for (let grew = true; grew;) {
      grew = false;
      for (const k of assets) {
        const name = nameOf(k);
        if (live.has(name) || !refs.includes(name)) continue;
        live.add(name);
        grew = true;
        if (name.endsWith('.js')) refs += await (await cache.match(k)).text();
      }
    }
    for (const k of assets) if (!live.has(nameOf(k))) await cache.delete(k);
  } catch { /* не страшно */ }
}
