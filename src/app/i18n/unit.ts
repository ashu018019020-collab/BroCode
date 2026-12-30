import type { LocaleKey } from './locales';

/** Choose the singular key when `n` is 1; otherwise use the plural key. */
export function countUnit(
  t: (key: LocaleKey, vars?: Record<string, string | number>) => string,
  n: number,
  one: LocaleKey,
  many: LocaleKey,
): string {
  return t(n === 1 ? one : many);
}
