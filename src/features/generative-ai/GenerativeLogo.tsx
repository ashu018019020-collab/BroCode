/**
 * The Generative AI course mark: a spark over a token stream, drawn inline so it needs no network.
 */
export function GenerativeLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Generative AI">
      <defs>
        <linearGradient id="generative-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7C3AED" />
          <stop offset="0.55" stopColor="#DB2777" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#generative-bg)" />
      <path
        d="M24 8l2.6 8.4L35 19l-8.4 2.6L24 30l-2.6-8.4L13 19l8.4-2.6L24 8z"
        fill="#FEF3C7"
      />
      <g fill="none" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" opacity=".85">
        <path d="M10 32h8M18 36h12M30 32h8" />
        <circle cx="10" cy="32" r="1.4" fill="#FDE68A" />
        <circle cx="38" cy="32" r="1.4" fill="#FDE68A" />
      </g>
      <g fill="#FDF2F8">
        <circle cx="20" cy="34" r="1.2" />
        <circle cx="24" cy="34" r="1.2" opacity=".75" />
        <circle cx="28" cy="34" r="1.2" opacity=".5" />
      </g>
    </svg>
  );
}
