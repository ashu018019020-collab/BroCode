/**
 * Recovery-mode regression contract.
 *
 * The recovery screen must be a dead end for technical detail: no exception
 * message, no stack, no component stack, no "Advanced Diagnostics" disclosure.
 * The full error belongs in the console, where `componentDidCatch` sends it,
 * and the retry path must still reload for a failed lazy-route import.
 *
 * The boundary is a `.tsx` component and the test loader resolves only `.ts`
 * (see AGENTS.md), so these are source contracts on the real file — the same
 * technique `layout.test.mjs` uses for route and guard internals.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n?/g, '\n');
const boundary = read('src/components/ui/ErrorBoundary.tsx');

/** The recovery component's own body, isolated from the class and its logging. */
const screen = boundary.match(/function RecoveryScreen[\s\S]*?\n}\n\nexport class ErrorBoundary/)?.[0] ?? '';
const render = boundary.match(/\n  render\(\) \{[\s\S]*?\n  \}\n\}/)?.[0] ?? '';
const retry = boundary.match(/private retry = \(\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
const didCatch = boundary.match(/componentDidCatch\([\s\S]*?\n  \}/)?.[0] ?? '';

test('recovery: the rendered screen cannot receive or print exception detail', () => {
  assert.ok(screen, 'RecoveryScreen must stay a separate component');
  assert.match(screen, /function RecoveryScreen\(\{ onRetry \}: \{ onRetry: \(\) => void \}\)/,
    'the recovery screen may receive only the retry callback');
  assert.doesNotMatch(screen, /error\.(?:message|stack)|\bstack\b|componentStack|diagnostic/i,
    'no error message, stack or diagnostics may reach the recovery UI');
  assert.doesNotMatch(screen, /<pre|dangerouslySetInnerHTML/,
    'the recovery screen must not render preformatted or raw HTML error text');
  assert.doesNotMatch(screen, /Advanced Diagnostics|Technical details/i,
    'the removed diagnostics disclosure must not return');
});

test('recovery: state stores failure flags, never the exception', () => {
  assert.match(boundary, /interface State \{\s*failed: boolean;\s*reloadOnRetry: boolean;\s*\}/,
    'state must be two booleans, not an Error object');
  assert.doesNotMatch(boundary, /State \{ error: Error \| null \}/,
    'the boundary must not retain the thrown exception');
  assert.match(boundary, /getDerivedStateFromError\(error: Error\): State \{\s*return \{\s*failed: true,\s*reloadOnRetry: LAZY_IMPORT_FAILURE\.test\(error\?\.message \?\? ''\),\s*\};\s*\}/,
    'the error message may classify the retry, but must not be stored for display');
});

test('recovery: componentDidCatch logs the full failure to the console only', () => {
  assert.ok(didCatch, 'componentDidCatch must exist');
  assert.match(didCatch, /console\.error\('\[BroCode\] A route crashed and recovery mode was shown\.', error\)/,
    'the exception must be logged for production diagnosis');
  assert.match(didCatch, /info\.componentStack[\s\S]*console\.error\('\[BroCode\] Component stack:', info\.componentStack\)/,
    'the component stack must be logged to the console, never rendered');
  assert.doesNotMatch(didCatch, /setState\(/, 'logging must not change the recovery state');
});

test('recovery: render passes no error data and the retry path stays intact', () => {
  assert.ok(render, 'render must stay readable to this contract');
  assert.match(render, /if \(!this\.state\.failed\) return this\.props\.children;/);
  assert.match(render, /return <RecoveryScreen onRetry=\{this\.retry\} \/>;/,
    'the screen receives the retry callback and nothing else');
  assert.doesNotMatch(render, /\berror\b|\bstack\b|componentStack|diagnostic/i,
    'render must not touch exception data');

  assert.ok(retry, 'the retry handler must exist');
  assert.match(boundary, /const LAZY_IMPORT_FAILURE =\s*\/failed to fetch dynamically imported module\|importing a module script failed\|loading \(\?:css \)\?chunk \.\+ failed\/i;/,
    'a failed lazy route import must still be recognised');
  assert.match(retry, /if \(this\.state\.reloadOnRetry\) \{\s*window\.location\.reload\(\);\s*return;\s*\}/,
    'a failed lazy import must reload instead of reusing the rejected module');
  assert.match(retry, /this\.setState\(\{ failed: false, reloadOnRetry: false \}\)/,
    'an ordinary render failure must retry inside the app');
});

test('recovery: no diagnostics copy or styling remains anywhere', () => {
  const locales = read('src/app/i18n/locales.ts');
  assert.doesNotMatch(locales, /error\.diagnostics|Advanced Diagnostics/i,
    'translation packs must not carry diagnostics copy');
  const css = read('src/styles/07-header-and-courses.css');
  assert.doesNotMatch(css, /\.recovery-diag/,
    'the removed diagnostics styling must not return');
});
