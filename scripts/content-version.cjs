/**
 * The service worker's cache names, derived from the bytes they hold.
 *
 * The old `CACHE = 'aiml-v16'` was a number somebody had to remember to bump, and it was wired to
 * the tab icon's `?v=` counter — so a pandas output fix and a new logo shared one knob, and a
 * forgotten bump served stale generated JSON forever (the bug that produced v16).
 *
 *   `npm run sw:version`      stamps both names into public/sw.js
 *   `node scripts/content-version.cjs`  checks them and fails with what changed
 *
 * Two digests, because the two caches hold different things and must invalidate independently:
 *   · CONTENT — public/generated (44 MB of curriculum, banks, AI index) plus public/notebooks
 *     (the packs `npm run notebooks:write` republishes; the worker serves them from this cache);
 *   · SHELL   — everything else `public/sw.js` serves cache-first: brand art, the bundled PDFs,
 *     datasets, the sql.js/wasm runtime, Pyodide, and the root-level raster/ico files.
 *
 * The shell set is deliberately the SW's own rule rather than "the brand", which it once was: the
 * worker caches `/pdf`, `/datasets`, `/pyodide` and `/sqljs` cache-first, so a regenerated guide.pdf
 * or dataset lived in a cache whose name never changed and a learner kept the old copy forever.
 * `content-version.test.mjs` reads the worker's cacheable rule and fails if a directory it stores
 * cache-first is not covered here.
 *
 * Excluded, and only because the name already carries the version: `/assets` (Vite writes a
 * content hash into every filename) and the wheel filenames inside `public/pyodide`, which include
 * their own versions. Their bytes are still hashed — only the *decision to exclude* rests on the
 * name, so an upgrade that reuses a name is caught by the digest anyway.
 *
 * The tab icon's `?v=` cache-buster is derived from the same shell digest, in `index.html` and the
 * install manifest. It used to be the hand-typed half of that one knob: bumping it was a memory
 * test, and forgetting it shipped a new logo under an old URL to every browser that had cached it.
 * `stamp()` rewrites it with everything else; `check()` fails when it lags the art.
 *
 * A digest over the real bytes rather than a counter also means re-running a generator that
 * produces identical output does not invalidate a single cached file.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SW_PATH = path.join(ROOT, 'public', 'sw.js');
const PUBLIC = path.join(ROOT, 'public');
const CONTENT_ROOTS = [path.join(PUBLIC, 'generated'), path.join(PUBLIC, 'notebooks')];
/** Directories `public/sw.js` stores in the shell cache, in addition to the root icons below. */
const SHELL_DIRS = ['brand', 'datasets', 'pdf', 'sqljs', 'pyodide'];
/** The two files that pin the brand URLs a browser caches by name (`?v=<shell digest>`). */
const BRAND_FILES = [path.join(ROOT, 'index.html'), path.join(PUBLIC, 'manifest.webmanifest')];
const BRAND_PIN = /\?v=[0-9A-Za-z]+/g;

/**
 * The shell cache's file set: those directories, plus every root-level file the worker's
 * `\.(png|svg|ico)$` asset rule would cache. Enumerated rather than hand-listed so a new root
 * image is covered the moment it ships.
 */
function shellRoots() {
  const dirs = SHELL_DIRS.map((name) => path.join(PUBLIC, name));
  const rooted = fs
    .readdirSync(PUBLIC, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(png|svg|ico)$/i.test(entry.name))
    .map((entry) => path.join(PUBLIC, entry.name));
  return [...dirs, ...rooted];
}

/** Every file under each root, as absolute paths. */
function walkFiles(roots) {
  const files = [];
  const stack = [...roots];
  while (stack.length > 0) {
    const target = stack.pop();
    const stat = fs.statSync(target);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(target)) stack.push(path.join(target, name));
    } else {
      files.push(target);
    }
  }
  return files.sort();
}

/**
 * A digest of the trees' contents: the path (so a rename counts) and the bytes. Sorted, so the
 * filesystem's enumeration order cannot change the answer.
 */
function digestOf(roots, length) {
  const hash = crypto.createHash('sha256');
  for (const file of walkFiles(roots)) {
    hash.update(path.relative(path.join(ROOT, 'public'), file).split(path.sep).join('/'));
    hash.update('\0');
    const bytes = fs.readFileSync(file);
    // Git checks out LF on Linux/Vercel and CRLF on a Windows working tree. The same source file
    // must produce the same cache name on both, or every deploy fails `sw:version` before Vite runs.
    // Binary assets (a NUL byte in the sample) keep their exact bytes.
    const sample = bytes.subarray(0, 4096);
    hash.update(sample.includes(0) ? bytes : Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, length);
}

const contentRoots = () => CONTENT_ROOTS;
const contentDigest = () => digestOf(contentRoots(), 12);
const shellDigest = () => digestOf(shellRoots(), 8);
/** The `?v=` cache-buster on every brand URL — the shell digest, so new art cannot ship stale. */
const brandVersion = () => shellDigest();

/** The cache names sw.js must declare right now. */
function expectedNames() {
  return { shell: `aiml-shell-${shellDigest()}`, content: `aiml-content-${contentDigest()}` };
}

const SHELL_LINE = /const SHELL_CACHE = '[^']*';/;
const CONTENT_LINE = /const CONTENT_CACHE = '[^']*';/;

/** The names sw.js actually declares. */
function pinnedNames(swText = fs.readFileSync(SW_PATH, 'utf8')) {
  const shell = SHELL_LINE.exec(swText);
  const content = CONTENT_LINE.exec(swText);
  if (!shell || !content) throw new Error('public/sw.js must declare SHELL_CACHE and CONTENT_CACHE');
  return {
    shell: /'([^']*)'/.exec(shell[0])[1],
    content: /'([^']*)'/.exec(content[0])[1],
  };
}

/** Rewrite the two declarations in place; returns whether anything changed. */
function stamp() {
  let changed = false;
  const before = fs.readFileSync(SW_PATH, 'utf8');
  const { shell, content } = expectedNames();
  const after = before
    .replace(SHELL_LINE, `const SHELL_CACHE = '${shell}';`)
    .replace(CONTENT_LINE, `const CONTENT_CACHE = '${content}';`);
  if (after !== before) {
    fs.writeFileSync(SW_PATH, after);
    changed = true;
  }
  const version = brandVersion();
  for (const file of BRAND_FILES) {
    const text = fs.readFileSync(file, 'utf8');
    const next = text.replace(BRAND_PIN, `?v=${version}`);
    if (next !== text) {
      fs.writeFileSync(file, next);
      changed = true;
    }
  }
  return changed;
}

/** Which cache names sw.js has wrong, given what the files hash to now. */
function mismatches(pinned, expected) {
  return Object.keys(expected).filter((key) => pinned[key] !== expected[key]);
}

function check() {
  const pinned = pinnedNames();
  const expected = expectedNames();
  const stale = mismatches(pinned, expected);
  let ok = stale.length === 0;
  for (const key of stale) {
    console.error(`  ${key} cache: sw.js has ${pinned[key]}, the files hash to ${expected[key]}`);
    ok = false;
  }

  const version = brandVersion();
  for (const file of BRAND_FILES) {
    const pins = [...fs.readFileSync(file, 'utf8').matchAll(BRAND_PIN)].map((match) => match[0].slice(3));
    const stalePins = pins.filter((pin) => pin !== version);
    if (stalePins.length > 0) {
      console.error(`  ${path.relative(ROOT, file)}: brand URLs carry ?v=${stalePins[0]}, the art hashes to ?v=${version}`);
      ok = false;
    } else if (pins.length === 0) {
      console.error(`  ${path.relative(ROOT, file)}: no ?v= brand URL found — the art is cached by name and needs one`);
      ok = false;
    }
  }

  if (!ok) {
    console.error('a file one of the caches serves changed since they were stamped — run `npm run sw:version`.');
    return false;
  }
  console.log(`service worker caches and brand URLs are current (${pinned.content} · ?v=${version})`);
  return true;
}

module.exports = {
  digestOf, shellRoots, contentRoots, contentDigest, shellDigest, brandVersion, expectedNames, pinnedNames,
  mismatches, stamp, check,
};

if (require.main === module) {
  if (process.argv.includes('--write')) {
    const changed = stamp();
    console.log(`${changed ? 'stamped' : 'already current'}: ${expectedNames().content}`);
  } else {
    process.exitCode = check() ? 0 : 1;
  }
}
