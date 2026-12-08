/**
 * Does this host have the optional Node account API?
 *
 * WHY THIS EXISTS. `/api/*` is served by `server/` only when an operator runs it beside the static
 * build. On a static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages) every `/api/...` call
 * is an HTML 404, which the browser prints as a console error even though `fetch()` handles it.
 * The app already falls back to Supabase, but the first probes still lit up the console on every
 * production page load. A host that is known to be static can take that fallback up front instead
 * of making a request that cannot succeed.
 *
 * This is a detection hint, not a security boundary: `request()` still treats any 404 from an
 * unknown host as "no API here" and the Supabase path is identical either way.
 */
export type AccountApiMode = 'auto' | 'on' | 'off';

/** Hosting suffixes that serve only static files for this project. */
const STATIC_HOST_SUFFIXES = [
  'vercel.app',
  'netlify.app',
  'github.io',
  'gitlab.io',
  'pages.dev',
  'surge.sh',
] as const;

export function normalizeAccountApiMode(value: unknown): AccountApiMode {
  const mode = String(value ?? '').trim().toLowerCase();
  return mode === 'on' || mode === 'off' ? mode : 'auto';
}

export function isKnownStaticHost(hostname: string): boolean {
  const host = String(hostname ?? '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host) return false;
  return STATIC_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

/**
 * The initial value of the module-level `accountApiMissing` flag.
 *
 * `VITE_ACCOUNT_API=on` forces the probe (a custom-domain deployment that runs `server/`),
 * `off` forces Supabase-only, and `auto` skips the probe on a known static host.
 */
export function accountApiMissingAtBoot({
  hostname,
  mode = 'auto',
}: {
  hostname: string;
  mode?: AccountApiMode;
}): boolean {
  const resolved = normalizeAccountApiMode(mode);
  if (resolved === 'off') return true;
  if (resolved === 'on') return false;
  return isKnownStaticHost(hostname);
}

/** The hostname the browser is on, or `''` when there is no DOM (tests, SSR). */
export function currentHostname(): string {
  return typeof location === 'undefined' ? '' : location.hostname;
}
