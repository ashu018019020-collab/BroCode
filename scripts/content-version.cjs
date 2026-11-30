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
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, length);
}

const contentRoots = () => CONTENT_ROOTS;
const contentDigest = () => digestOf(contentRoots(), 12);
const shellDigest = () => digestOf(shellRoots(), 8);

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
  const before = fs.readFileSync(SW_PATH, 'utf8');
  const { shell, content } = expectedNames();
  const after = before
    .replace(SHELL_LINE, `const SHELL_CACHE = '${shell}';`)
    .replace(CONTENT_LINE, `const CONTENT_CACHE = '${content}';`);
  if (after !== before) fs.writeFileSync(SW_PATH, after);
  return after !== before;
}

/** Which cache names sw.js has wrong, given what the files hash to now. */
function mismatches(pinned, expected) {
  return Object.keys(expected).filter((key) => pinned[key] !== expected[key]);
}

function check() {
  const pinned = pinnedNames();
  const expected = expectedNames();
  const stale = mismatches(pinned, expected);
  if (stale.length === 0) {
    console.log(`service worker caches are current (${pinned.content})`);
    return true;
  }
  for (const key of stale) console.error(`  ${key} cache: sw.js has ${pinned[key]}, the files hash to ${expected[key]}`);
  console.error('a file one of the caches serves changed since they were stamped — run `npm run sw:version`.');
  return false;
}

module.exports = {
  digestOf, shellRoots, contentRoots, contentDigest, shellDigest, expectedNames, pinnedNames, mismatches,
  stamp, check,
};

if (require.main === module) {
  if (process.argv.includes('--write')) {
    const changed = stamp();
    console.log(`${changed ? 'stamped' : 'already current'}: ${expectedNames().content}`);
  } else {
    process.exitCode = check() ? 0 : 1;
  }
}
