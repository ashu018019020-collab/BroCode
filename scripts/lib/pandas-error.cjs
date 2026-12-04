'use strict';
/**
 * The exception-class contract shared by both pandas runtimes.
 *
 * A debug challenge's `error` is human-readable copy, not a byte-for-byte runtime pin, so the guard
 * compares the exception CLASS first and then the distinctive message anchors. That class check is
 * also the only thing the Pyodide audit can portably compare: pandas 2.2 and 3.0 word the same
 * failure differently, but a learner who is told "TypeError" and sees "KeyError" has been misled.
 *
 * `re.PatternError` is Python 3.13's rename of `re.error`; the course deliberately treats them as
 * the same class. Module-qualified names (`pandas.errors.IntCastingNaNError`) compare by their leaf.
 */

/** Clean an exception line without claiming its exact wording is stable. */
function normalizeError(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\s+/g, ' ')
    .replace(/\.?\s*Did you mean:.*$/i, '')
    .replace(/0x[0-9a-f]+/gi, '0xADDR')
    .replace(/\s+$/, '')
    .trim();
}

/** Exception class, tolerant of module moves and the re.error -> re.PatternError rename. */
function errorClass(value) {
  const head = normalizeError(value).split(':', 1)[0].trim();
  const leaf = head.split('.').pop().toLowerCase();
  return leaf === 'patternerror' ? 'error' : leaf;
}

module.exports = { errorClass, normalizeError };
