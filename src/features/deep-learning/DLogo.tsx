/**
 * The Deep Learning course mark.
 *
 * A deeper network than the ML mark: four inputs feeding three hidden layers drawn as offset
 * columns, with a highlighted output node. Inline so it ships with the app and has no network
 * dependency.
 */
export function DLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Deep Learning">
      <defs>
        <linearGradient id="dl-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#dl-bg)" />
      <g stroke="#EAF7FF" strokeWidth="0.8" opacity=".42">
        <path d="M9 12 19 7M9 20l10-3M9 28l10 3M9 36l10 5" />
        <path d="M19 7l10 6M19 17l10-2M19 27l10 2M19 34l10-4" />
        <path d="M29 13l10 11M29 25l10 1M29 34l10-8" />
      </g>
      <g fill="#EAF7FF">
        <circle cx="8" cy="12" r="1.9" /><circle cx="8" cy="20" r="1.9" />
        <circle cx="8" cy="28" r="1.9" /><circle cx="8" cy="36" r="1.9" />
        <circle cx="19" cy="7" r="2" /><circle cx="19" cy="17" r="2" />
        <circle cx="19" cy="27" r="2" /><circle cx="19" cy="34" r="2" />
        <circle cx="29" cy="13" r="2" /><circle cx="29" cy="25" r="2" /><circle cx="29" cy="34" r="2" />
      </g>
      <circle cx="40" cy="24" r="3" fill="#67E8F9" />
    </svg>
  );
}
