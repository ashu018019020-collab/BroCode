/**
 * The optional account API must not be probed on a host that cannot serve it.
 *
 * A static host answers `/api/auth/session` with an HTML 404; the browser prints that as a console
 * error even when the app handles it. The detection is a pure function so the behaviour is pinned
 * without a browser, and the client must actually use it at boot.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, register } from 'node:module';
import { fileURLToPath } from 'node:url';

register('./_ts-resolve.mjs', import.meta.url);
const api = await import('../../src/core/auth/account-api.ts');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

test('known static hosts are recognised, including their subdomains', () => {
  for (const host of ['mybrocode.vercel.app', 'brocode.netlify.app', 'user.github.io', 'site.pages.dev', 'demo.surge.sh']) {
    assert.equal(api.isKnownStaticHost(host), true, `${host} is static`);
  }
  for (const host of ['localhost', '127.0.0.1', 'mybrocode.com', 'learn.example.org', '']) {
    assert.equal(api.isKnownStaticHost(host), false, `${host} may run the API`);
  }
});

test('auto skips the probe on static hosts and keeps it elsewhere', () => {
  assert.equal(api.accountApiMissingAtBoot({ hostname: 'mybrocode.vercel.app' }), true);
  assert.equal(api.accountApiMissingAtBoot({ hostname: 'localhost' }), false);
  assert.equal(api.accountApiMissingAtBoot({ hostname: 'mybrocode.com' }), false);
});

test('the explicit modes override host detection', () => {
  assert.equal(api.accountApiMissingAtBoot({ hostname: 'mybrocode.vercel.app', mode: 'on' }), false);
  assert.equal(api.accountApiMissingAtBoot({ hostname: 'mybrocode.com', mode: 'off' }), true);
  assert.equal(api.normalizeAccountApiMode(' ON '), 'on');
  assert.equal(api.normalizeAccountApiMode('unexpected'), 'auto');
  assert.equal(api.normalizeAccountApiMode(undefined), 'auto');
});

test('the auth client initialises the flag from the host, not from a failed request', () => {
  const client = read('src/core/auth/client.ts');
  assert.match(client, /let accountApiMissing = accountApiMissingAtBoot\(/);
  assert.match(client, /VITE_ACCOUNT_API/);
  assert.match(client, /if \(accountApiMissing\) throw accountApiMissingError\(\)/,
    'the request helper still short-circuits after boot detection');
  assert.match(client, /if \(!accountApiMissing\) \{[\s\S]{0,120}console\.warn/,
    'a real outage still warns; a known static host does not');
});
