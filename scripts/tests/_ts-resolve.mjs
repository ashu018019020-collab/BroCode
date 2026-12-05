/**
 * Test-only ESM resolver hook: lets the test runner load the app's real TypeScript engines.
 *
 * Vite resolves `./progress` to `progress.ts` for us, so the app source uses extensionless imports
 * (required by the project's `bundler` module resolution). Node's ESM resolver does not, which is
 * why the engine tests could only reach modules with no runtime imports of their own. This hook
 * appends the `.ts` extension for relative specifiers before handing resolution back to Node, so
 * `npm test` exercises the real gated progress engine and the real next-step ladder instead of a
 * copy of their logic.
 *
 * `.tsx` is handled too, through the already-installed esbuild: a component test must render the
 * REAL screen, not a source-text copy of it. The transform is test-only and does not touch the
 * Vite build. `import.meta.env.DEV` is defined here because the app is normally compiled by Vite.
 *
 * Type-only imports are erased by Node's type stripping, so the loaded graph stays small.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const HAS_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;

export function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !HAS_EXTENSION.test(specifier)) {
    for (const suffix of ['.ts', '.tsx', '/index.ts', '/index.tsx']) {
      try {
        const candidate = new URL(`${specifier}${suffix}`, context.parentURL);
        if (fs.existsSync(fileURLToPath(candidate))) return nextResolve(`${specifier}${suffix}`, context);
      } catch {
        // A non-file parent URL is not ours to resolve; fall through to Node's error.
      }
    }
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (/\.tsx(?:$|\?)/.test(url)) {
    const file = fileURLToPath(url.split('?')[0]);
    const { code } = transformSync(fs.readFileSync(file, 'utf8'), {
      loader: 'tsx',
      format: 'esm',
      jsx: 'automatic',
      target: 'node20',
      sourcefile: file,
      define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
    });
    return { format: 'module', source: code, shortCircuit: true };
  }
  return nextLoad(url, context);
}
