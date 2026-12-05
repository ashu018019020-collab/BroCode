/**
 * Recovery-mode interaction contract.
 *
 * The source and render tests in `recovery.test.mjs` hold the screen's shape and
 * its generic copy. This file drives the two exits that can actually change what
 * the learner sees:
 *
 *  · an ordinary render error must retry IN PLACE — the child renders again, the
 *    document is not reloaded, and no exception text reaches the DOM;
 *  · a failed lazy-route import must reload the DOCUMENT instead of retrying the
 *    rejected module, and the Reload Application exit must call the same reload.
 *
 * The real boundary and the real i18n provider are mounted. `window.location` is
 * a forwarding shim so the reload is observable: jsdom's own reload is a
 * non-configurable own property, and its "Not implemented: navigation" error is
 * not a contract worth asserting.
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./_ts-resolve.mjs', import.meta.url);

const RAW = 'RAW_SECRET_DATABASE_PASSWORD_AND_INTERNAL_PATH';
const STACK = 'Explodes (src/RawInternalStack.tsx:42:7)';

const { JSDOM } = await import('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://mybrocode.test/',
});

/** Every reload the recovery screen asks for, counted instead of navigated. */
let reloadCalls = 0;
const realLocation = dom.window.location;
const locationShim = new Proxy({}, {
  get(_target, prop) {
    if (prop === 'reload') return () => { reloadCalls += 1; };
    const value = Reflect.get(realLocation, prop, realLocation);
    return typeof value === 'function' ? value.bind(realLocation) : value;
  },
  set(_target, prop, value) { return Reflect.set(realLocation, prop, value, realLocation); },
  has(_target, prop) { return prop === 'reload' || prop in realLocation; },
});
const windowProxy = new Proxy(dom.window, {
  get(target, prop) {
    if (prop === 'location') return locationShim;
    const value = Reflect.get(target, prop, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
  set(target, prop, value) { return Reflect.set(target, prop, value, target); },
});

// The boundary's real module graph reads `document` (i18n) and `localStorage`
// (store) at import time, so the browser globals come first.
const installed = [
  'window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'MouseEvent',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage',
];
const previous = new Map(installed.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
for (const key of installed) {
  Object.defineProperty(globalThis, key, {
    value: key === 'window' ? windowProxy : dom.window[key],
    configurable: true,
    writable: true,
  });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { act } = await import('react-dom/test-utils');
const { ErrorBoundary } = await import('../../src/components/ui/ErrorBoundary.tsx');
const { I18nProvider } = await import('../../src/app/i18n/index.tsx');

/** ComponentDidCatch's report is the one place the raw failure is allowed to go. */
const logged = [];
const originalError = console.error;
console.error = (...args) => { logged.push(args.map(String).join(' ')); };

function reset() {
  reloadCalls = 0;
  logged.length = 0;
}

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  return { container, root };
}

async function render(root, child) {
  await act(async () => {
    root.render(React.createElement(I18nProvider, null,
      React.createElement(ErrorBoundary, null, React.createElement(child))));
  });
}

async function click(container, label) {
  const button = [...container.querySelectorAll('button')]
    .find((candidate) => candidate.textContent?.includes(label));
  assert.ok(button, `the recovery screen must offer "${label}"`);
  await act(async () => {
    button.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  });
}

/**
 * The complete anti-detail contract, checked after EVERY step: only the generic
 * recovery surface, never the message, a stack frame, a component stack, raw
 * preformatted text or the old diagnostics disclosure.
 */
function assertGenericOnly(container) {
  const html = container.innerHTML;
  const text = container.textContent ?? '';

  assert.match(text, /BROCODE · RECOVERY MODE/);
  assert.match(text, /Something/);
  assert.match(text, /Went Off Track/);
  assert.match(text, /Your learning progress is preserved/);
  assert.match(text, /Try Again/);

  assert.ok(!text.includes(RAW), 'the raw exception message must not be rendered');
  assert.ok(!text.includes(STACK), 'the stack frame must not be rendered');
  assert.doesNotMatch(text, /\bat .*\.tsx:\d+:\d+/, 'no stack frame may be rendered');
  assert.doesNotMatch(html, /Advanced Diagnostics|Technical details|componentStack|component stack/i,
    'no diagnostics disclosure may return');
  assert.doesNotMatch(html, /<pre|<code|<details|dangerouslySetInnerHTML/i,
    'the recovery screen must not render preformatted or raw HTML error text');
}

async function unmount(root, container) {
  try {
    await act(async () => { root.unmount(); });
  } finally {
    container.remove();
  }
}

test('recovery: a thrown error renders generic copy, and Try Again retries in place', async () => {
  reset();
  let attempts = 0;
  let recover = false;

  function Flaky() {
    attempts += 1;
    // React can replay a render while handling a thrown error, so recovery is
    // armed by the retry click itself — never by the render count.
    if (!recover) throw new Error(`${RAW}\n    at ${STACK}`);
    return React.createElement('div', null, 'Recovered');
  }

  const { container, root } = mount();
  try {
    await render(root, Flaky);
    assert.ok(attempts >= 1, 'the child must really throw and reach the boundary');
    assertGenericOnly(container);
    assert.ok(logged.some((line) => line.includes(RAW)),
      'componentDidCatch must still log the original exception to the console');

    const attemptsBeforeRetry = attempts;
    recover = true;
    await click(container, 'Try Again');

    assert.equal(reloadCalls, 0, 'an ordinary render error must retry inside the app');
    assert.ok(attempts > attemptsBeforeRetry, 'the child must be rendered again');
    assert.match(container.textContent ?? '', /Recovered/);
    assert.doesNotMatch(container.textContent ?? '', /RECOVERY MODE/);
    assert.ok(!(container.textContent ?? '').includes(RAW));
  } finally {
    await unmount(root, container);
  }
});

test('recovery: Reload Application restarts the document and keeps the screen generic', async () => {
  reset();

  function AlwaysThrows() {
    throw new Error(`${RAW}\n    at ${STACK}`);
  }

  const { container, root } = mount();
  try {
    await render(root, AlwaysThrows);
    assertGenericOnly(container);
    assert.equal(reloadCalls, 0, 'mounting must not reload anything');

    await click(container, 'Reload Application');

    assert.equal(reloadCalls, 1, 'the Reload Application exit must call location.reload');
    assertGenericOnly(container);
  } finally {
    await unmount(root, container);
  }
});

test('recovery: a failed lazy import reloads instead of retrying the rejected chunk', async () => {
  reset();
  let attempts = 0;

  function LazyChunkFails() {
    attempts += 1;
    throw new Error(
      `Failed to fetch dynamically imported module: https://mybrocode.test/assets/Route-${RAW}.js`,
    );
  }

  const { container, root } = mount();
  try {
    await render(root, LazyChunkFails);
    assert.ok(attempts >= 1, 'the rejected chunk must reach the boundary');
    assertGenericOnly(container);

    const attemptsBeforeRetry = attempts;
    await click(container, 'Try Again');

    assert.equal(reloadCalls, 1,
      'a failed lazy import must reload the document instead of clearing the boundary');
    assert.equal(attempts, attemptsBeforeRetry,
      'the rejected module must not be rendered again in the same document');
    assertGenericOnly(container);
    assert.ok(logged.some((line) => line.includes('Failed to fetch dynamically imported module')),
      'the lazy-import failure must still be logged to the console');
  } finally {
    await unmount(root, container);
  }
});

after(() => {
  console.error = originalError;
  dom.window.close();
  for (const key of installed) {
    const descriptor = previous.get(key);
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});
