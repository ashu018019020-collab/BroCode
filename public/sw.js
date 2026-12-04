/* BroCode — service worker (runtime caching).
 * Strategy: precache nothing at install (content is static files under scope);
 * cache-first for immutable app assets and content files, network-first for the JSON
 * content packs (curriculum / question banks / tracks) so a content update is never
 * shadowed by a stale cache. All app assets are local — nothing leaves the device.
 *
 * Both cache names are CONTENT-ADDRESSED: they are digests of the files they hold, stamped
 * here by `npm run sw:version` (scripts/content-version.cjs), so regenerating content or art
 * renames its cache and purges the stale one on activate. They are independent on purpose —
 * a pandas output fix must not force every icon to refetch, and a new icon must not refetch
 * 44 MB of generated JSON. Nothing about the tab icon's cache-buster counter reaches this file.
 */
const SHELL_CACHE = 'aiml-shell-720c1689'; // digest of everything cached cache-first: brand, datasets, pdf, sqljs, pyodide, root icons
const CONTENT_CACHE = 'aiml-content-a06a6b3a9089'; // digest of public/generated + public/notebooks
const CACHES = [SHELL_CACHE, CONTENT_CACHE];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL_CACHE).then(() => caches.open(CONTENT_CACHE)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !CACHES.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

/** Store an OK response for later offline use; never cache errors or HTML under an asset path. */
const remember = (cacheName, req, res) => {
  const type = res.headers.get('content-type') ?? '';
  if (res.ok && !type.includes('text/html')) {
    const copy = res.clone();
    caches.open(cacheName).then((c) => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // never handle cross-origin

  // Navigation requests: network-first with cache fallback (SPA)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r ?? caches.match(new Request('./index.html')))),
    );
    return;
  }

  // Generated content — curriculum, question banks, AI knowledge, notebooks, exported datasets.
  // Every one of them is produced by a script, so they live in the content cache and are
  // invalidated together by its digest.
  const isContent = url.pathname.includes('/generated/') || url.pathname.includes('/notebooks');
  if (isContent) {
    // JSON packs: network-first, so a content fix is visible without waiting for a cache purge.
    if (/\.json$/i.test(url.pathname) || /\.json\.gz$/i.test(url.pathname)) {
      e.respondWith(
        fetch(req)
          .then((res) => remember(CONTENT_CACHE, req, res))
          // The offline miss must stay a NON-OK response (504) with a named error body: a loader
          // that checks response.ok routes this to its error state, and none may mistake a
          // placeholder for real data on a device that has never cached the pack.
          .catch(() => caches.match(req).then((r) => r ?? new Response(JSON.stringify({ error: 'offline-never-cached' }), { status: 504, headers: { 'content-type': 'application/json' } }))),
      );
      return;
    }
    // Other generated files (CSV, Markdown, text): cache-first.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => remember(CONTENT_CACHE, req, res))));
    return;
  }

  // Static assets: cache-first
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          // Images are the brand tile + install icons; nothing else in `public/` is a bitmap. Without
          // this, a cached load falls back to cached HTML but the sidebar logo stays broken.
          const cacheable = url.pathname.startsWith('/assets') || url.pathname.includes('/pyodide') || url.pathname.includes('/datasets') || url.pathname.includes('/pdf') || url.pathname.includes('/sqljs') || /\.(png|svg|ico)$/i.test(url.pathname);
          return cacheable ? remember(SHELL_CACHE, req, res) : res;
        }),
    ),
  );
});
