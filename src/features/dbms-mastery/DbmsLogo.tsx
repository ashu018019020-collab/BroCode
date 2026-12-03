/**
 * The DBMS Masterclass course mark.
 *
 * A layered database cylinder wired to three schema nodes: storage, relations and
 * distributed access in one flat SVG, shared by the course card, the course page and the
 * Question Bank card.
 */
export function DbmsLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="DBMS Masterclass">
      <defs>
        <linearGradient id="dbms-cylinder" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset="0.5" stopColor="#2E86C1" />
          <stop offset="1" stopColor="#0B4F6C" />
        </linearGradient>
        <linearGradient id="dbms-node" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A78BFA" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="22" ry="5" fill="#0B4F6C" opacity="0.18" />
      <path d="M12 20v27c0 4.4 9 8 20 8s20-3.6 20-8V20" fill="url(#dbms-cylinder)" />
      <ellipse cx="32" cy="20" rx="20" ry="8" fill="#BAE6FD" />
      <ellipse cx="32" cy="20" rx="14" ry="5" fill="none" stroke="#0B4F6C" strokeWidth="1.4" opacity="0.55" />
      <path d="M12 31c0 4.4 9 8 20 8s20-3.6 20-8" fill="none" stroke="#EAF6FB" strokeWidth="2" opacity="0.75" />
      <path d="M12 42c0 4.4 9 8 20 8s20-3.6 20-8" fill="none" stroke="#EAF6FB" strokeWidth="1.5" opacity="0.45" />
      <path d="M32 12V4M32 4H18M32 4h14" fill="none" stroke="#93C5FD" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="4" r="3.2" fill="url(#dbms-node)" />
      <circle cx="48" cy="4" r="3.2" fill="url(#dbms-node)" />
      <circle cx="32" cy="4" r="2.4" fill="#EAF6FB" />
      <path d="M17 38l9 4M47 38l-9 4" fill="none" stroke="#EAF6FB" strokeWidth="1.4" strokeDasharray="2 3" opacity="0.75" />
      <circle cx="17" cy="38" r="2" fill="#A78BFA" />
      <circle cx="47" cy="38" r="2" fill="#A78BFA" />
    </svg>
  );
}
