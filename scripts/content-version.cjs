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
 *   · CONTENT — public/generated (44 MB of curriculum, banks, AI index, notebooks exports);
 *   · SHELL   — public/brand + favicon.ico (the art a page or an install can pin).
 *
 * A digest over the real bytes rather than a counter also means re-running a generator that
 * produces identical output does not invalidate a single cached file.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SW_PATH = path.join(ROOT, 'public', 'sw.js');
const CONTENT_ROOT = path.join(ROOT, 'public', 'generated');
const SHELL_ROOTS = [path.join(ROOT, 'public', 'brand'), path.join(ROOT, 'public', 'favicon.ico')];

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

const contentDigest = () => digestOf([CONTENT_ROOT], 12);
const shellDigest = () => digestOf(SHELL_ROOTS, 8);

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
  for (const key of stale) console.error(`  ${key}: sw.js has ${pinned[key]}, the files hash to ${expected[key]}`);
  console.error('public/generated or public/brand changed since the caches were stamped — run `npm run sw:version`.');
  return false;
}

module.exports = { digestOf, contentDigest, shellDigest, expectedNames, pinnedNames, mismatches, stamp, check };

if (require.main === module) {
  if (process.argv.includes('--write')) {
    const changed = stamp();
    console.log(`${changed ? 'stamped' : 'already current'}: ${expectedNames().content}`);
  } else {
    process.exitCode = check() ? 0 : 1;
  }
}
