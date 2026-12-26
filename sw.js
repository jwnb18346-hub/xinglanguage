const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, '');
const CACHE_NAME = `xingo-v69-2bb00d1c717a-${BASE_PATH || 'root'}`;
const APP_SHELL = ['/', '/manifest.json', '/xingo-mark.svg', '/xingo-logo.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png'];

// Filled from this build's hashed JS/CSS; no book, video, user data or account URLs.
const BOOT_FILES = ["/assets/ExamReview-BolUlKoa.js","/assets/ExamReview-CkDNJVqk.css","/assets/FoundationLab-DNKRrA1p.js","/assets/FoundationLab-DutNeRYz.css","/assets/Library-v-divJSh.js","/assets/ListeningCheck-D4pONeB0.css","/assets/ListeningCheck-DOGQ39t9.js","/assets/LocalAccountModal-ByzGO1bM.css","/assets/LocalAccountModal-Dz98COOQ.js","/assets/Progress-B_q0FDZU.js","/assets/Progress-DmZ6CMSZ.css","/assets/ReadingHome-Bf_3HDsG.css","/assets/ReadingHome-rOzGjGqJ.js","/assets/Welcome-B7yYLu9v.js","/assets/Welcome-DC_5rV1z.css","/assets/a11y-CE8YMLzF.js","/assets/courseHistory-DfhbLFnU.js","/assets/icons-B1KL0uM5.js","/assets/index-D_UN99zh.css","/assets/index-XhtXoGsA.js","/assets/learning-environment-B-pddmHe.js","/assets/learning-resources-DdAl8L11.js","/assets/learningBackup-MXaOYoiz.js","/assets/react-60gMgO7D.js","/assets/readingNext-COA6uzNp.js","/assets/rolldown-runtime-D9-fqq9M.js","/assets/useCourseCursor-CQOEua5O.js"];
const root = BASE_PATH + '/';
const html = response => /text\/html/i.test(response.headers.get('content-type') || '');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const paths = [...APP_SHELL, ...BOOT_FILES].map(path => BASE_PATH + path);
    await cache.addAll(paths.map(path => new Request(new URL(path, self.location.origin), {cache: path.includes('/assets/') ? 'default' : 'no-cache'})));
    for (const path of paths) {
      const entry = await cache.match(path);
      if (!entry || (path === root ? !html(entry) : html(entry))) {
        await cache.delete(path);
        throw Error('Incomplete offline package');
      }
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys().catch(() => []);
    for (const key of keys) {
      const version = key.match(/^xingo-v\d+-(?:[a-f0-9]{12}-)?(.+)$/);
      if (version?.[1] === (BASE_PATH || 'root') && key !== CACHE_NAME)
        await caches.delete(key).catch(() => false);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

async function navigate(request) {
  let response;
  try {
    response = await fetch(request);
    if (response.status < 500) return response;
  } catch { /* fall through to the matching offline shell */ }
  const cached = await caches.open(CACHE_NAME).then(cache => cache.match(root)).catch(() => null);
  return (cached && html(cached) && cached) || response ||
    new Response('离线内容尚未准备好，请联网后重试。', { status:503, headers:{'Content-Type':'text/plain; charset=utf-8'} });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(root)) return;
  const pathname = url.pathname.slice(BASE_PATH.length);
  if (pathname === '/health.json' || pathname.startsWith('/api/') || pathname.startsWith('/audio/') || pathname.startsWith('/downloads/')) return;
  if (url.searchParams.has('code') || url.searchParams.has('error') || url.searchParams.has('token_hash')) return;
  if (request.mode === 'navigate') {
    if (!/\.[a-z0-9]+$/i.test(pathname) || pathname.endsWith('/index.html')) event.respondWith(navigate(request));
    return;
  }
  if (!pathname.startsWith('/assets/') && !pathname.startsWith('/books/text/') && !APP_SHELL.includes(pathname)) return;
  const job = (async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    const cached = await cache?.match(request).catch(() => undefined);
    if (cached && cached.status === 200 && !html(cached)) return {response: cached};
    if (cached) await cache.delete(request).catch(() => false);
    const response = await fetch(request);
    const persist = cache && response.status === 200 && !html(response) && !/no-store/i.test(response.headers.get('cache-control') || '');
    const saved = persist ? cache.put(request, response.clone()).catch(() => undefined) : undefined;
    return { response, saved };
  })();
  event.respondWith(job.then(result => result.response));
  event.waitUntil(job.then(result => result.saved).catch(() => undefined));
});
