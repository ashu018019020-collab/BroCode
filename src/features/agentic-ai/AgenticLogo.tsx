/**
 * The Agentic AI Engineering course mark: a bounded agent loop with a tool node and a human
 * approval gate. Inline so it ships with the app and has no network dependency.
 */
export function AgenticLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Agentic AI Engineering">
      <defs>
        <linearGradient id="agentic-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#059669" />
          <stop offset="0.55" stopColor="#0891B2" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#agentic-bg)" />
      <g fill="none" stroke="#D1FAE5" strokeWidth="1.6" opacity=".9">
        <rect x="8" y="14" width="14" height="10" rx="3" />
        <rect x="27" y="8" width="13" height="9" rx="3" />
        <rect x="27" y="27" width="13" height="9" rx="3" />
        <path d="M22 19h3l2-6M25 19l2 13" />
      </g>
      <g fill="#ECFEFF">
        <circle cx="11" cy="19" r="1.3" />
        <circle cx="14.5" cy="19" r="1.3" opacity=".75" />
        <circle cx="18" cy="19" r="1.3" opacity=".5" />
      </g>
      <circle cx="33.5" cy="12.5" r="2.1" fill="#FDE68A" />
      <path d="M31 33.5l1.8 1.8 3.2-3.4" fill="none" stroke="#D1FAE5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 24m-11 0a11 11 0 1 1 22 0" fill="none" stroke="#A7F3D0" strokeWidth="1" strokeDasharray="2 3" opacity=".5" />
    </svg>
  );
}
