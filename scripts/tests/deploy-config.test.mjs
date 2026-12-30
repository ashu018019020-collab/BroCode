/**
 * Vercel deploy config — the SPA fallback must not swallow missing files.
 *
 * The old `/((?!api/).*)` rewrite answered a missing `/assets/<old-hash>.js` with index.html at
 * 200 and an immutable cache header, so a browser that kept an old tab cached HTML for a year as
 * if it were JavaScript. The fallback now skips `/assets/` and `/api/`, and a missing asset gets a
 * real 404 with a short cache header while real hashed assets keep their immutable cache.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const config = JSON.parse(read('vercel.json'));

const rewriteSource = (config.rewrites ?? []).find((r) => r.destination === '/index.html')?.source;
assert.ok(rewriteSource, 'vercel.json keeps the SPA fallback rewrite');

test('the SPA rewrite matches app paths but never /assets or /api', () => {
  const re = new RegExp(`^${rewriteSource}$`);
  assert.ok(re.test('/'), 'the home page must still reach index.html');
  assert.ok(re.test('/lesson/s01/coding'), 'a deep path must still reach index.html');
  assert.ok(!re.test('/assets/index-Broken.js'), 'a missing asset must not be rewritten to HTML');
  assert.ok(!re.test('/assets/'), 'the asset directory itself must not be rewritten to HTML');
  assert.ok(!re.test('/assets'), 'bare /assets must not be rewritten to HTML');
  assert.ok(!re.test('/api/voice/status'), 'an API path must not be rewritten to HTML');
  assert.ok(!re.test('/api'), 'bare /api must not be rewritten to HTML');
});

test('a missing asset route returns 404 with a short cache, real assets stay immutable', () => {
  const routes = config.routes ?? [];
  const filesystemAt = routes.findIndex((r) => r.handle === 'filesystem');
  assert.ok(filesystemAt >= 0, 'routes check the real filesystem before declaring a miss');
  const notFound = routes.slice(filesystemAt + 1).find((r) => r.status === 404 && /assets/.test(r.src));
  assert.ok(notFound, 'a missing /assets path needs an explicit 404 route after the filesystem check');
  const notFoundRe = new RegExp(notFound.src);
  for (const path of ['/assets/index-Broken.js', '/assets', '/assets/', '/assets/sub/nope.js']) {
    assert.ok(notFoundRe.test(path), `${path} must hit the short-cache 404 route`);
  }
  assert.ok(!notFoundRe.test('/assetsurance'), 'the 404 route must not swallow unrelated paths');

  // The immutable rule must only match a real file path under /assets/, never the directory itself:
  // `/assets/` is a miss, so it must get the short 404 cache, not a year of immutable caching.
  const immutableRule = routes.find((r) => /immutable/.test(r.headers?.['Cache-Control'] ?? ''));
  assert.ok(immutableRule, 'real assets need an immutable cache rule');
  const immutableRe = new RegExp(immutableRule.src);
  assert.ok(immutableRe.test('/assets/index-abc123.js'), 'a real asset path matches the immutable rule');
  assert.ok(!immutableRe.test('/assets/') && !immutableRe.test('/assets'), 'the asset directory is not a real file');

  const cache = Object.entries(notFound.headers ?? {}).find(([k]) => k.toLowerCase() === 'cache-control')?.[1] ?? '';
  assert.match(cache, /max-age=\d+/, 'the asset 404 carries a Cache-Control max-age');
  const maxAge = Number(cache.match(/max-age=(\d+)/)?.[1]);
  assert.ok(maxAge > 0 && maxAge <= 600, `asset 404 cache must be short, got ${maxAge}s`);
  assert.ok(!/immutable/i.test(cache), 'a 404 must never be cached as immutable');

  const assetHeader = [
    ...(config.headers ?? [])
      .filter((h) => /\/assets\//.test(h.source))
      .flatMap((h) => h.headers ?? [])
      .map((h) => ({ key: h.key, value: h.value })),
    ...routes
      .filter((r) => /\/assets\//.test(r.src ?? '') && r.headers?.['Cache-Control'])
      .map((r) => ({ key: 'Cache-Control', value: r.headers['Cache-Control'] })),
  ].find((h) => h.key.toLowerCase() === 'cache-control')?.value ?? '';
  assert.match(assetHeader, /immutable/, 'real content-hashed assets keep the long immutable cache');
  const immutableAt = routes.findIndex((r) => /immutable/.test(r.headers?.['Cache-Control'] ?? ''));
  const notFoundAt = routes.indexOf(notFound);
  assert.ok(immutableAt >= 0 && immutableAt < filesystemAt, 'the immutable rule runs before the filesystem serves a real asset');
  assert.ok(notFoundAt > filesystemAt, 'the 404 rule runs only after the filesystem misses');

  const security = (config.headers ?? []).flatMap((h) => h.headers).map((h) => h.key);
  for (const key of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options', 'Strict-Transport-Security']) {
    assert.ok(security.includes(key), `security header ${key} must remain`);
  }
});
