/**
 * NLP's course mark: a speech bubble whose text lines become a small attention graph.
 *
 * Inline SVG, like every other course logo, so it ships with the bundle, scales without a raster
 * asset and needs no new dependency. The fuchsia/cyan pair matches the course's `tone="fuchsia"`.
 */
export function NlpLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Natural Language Processing"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id="nlp-mark" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e879f9" />
          <stop offset="0.55" stopColor="#c026d3" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="nlp-line" x1="16" y1="20" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f0abfc" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#nlp-mark)" opacity="0.16" />
      <rect x="6" y="6" width="52" height="52" rx="14" fill="none" stroke="url(#nlp-mark)" strokeWidth="2" opacity="0.75" />
      <path
        d="M15 18.5h34a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H31l-8.5 7v-7H15a5 5 0 0 1-5-5v-16a5 5 0 0 1 5-5Z"
        fill="#0f172a"
        stroke="url(#nlp-mark)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M20 28h12M20 35h8" stroke="url(#nlp-line)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M38 27.5 44 24M38 32l6 6" stroke="#22d3ee" strokeWidth="1.6" opacity="0.8" />
      <circle cx="38" cy="27.5" r="2.6" fill="#22d3ee" />
      <circle cx="44.5" cy="23.5" r="2.2" fill="#f0abfc" />
      <circle cx="38" cy="32" r="2.6" fill="#f0abfc" />
      <circle cx="44.5" cy="38.5" r="2.2" fill="#22d3ee" />
    </svg>
  );
}
