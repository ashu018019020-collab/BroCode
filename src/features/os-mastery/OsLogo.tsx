/**
 * Operating Systems course mark: a CPU die with a scheduler timeline across it, drawn inline so it
 * ships with the bundle. Cyan matches the course's `tone="cyan"`.
 */
export function OsLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Operating Systems"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id="os-mark" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="0.55" stopColor="#06b6d4" />
          <stop offset="1" stopColor="#0e7490" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#os-mark)" opacity="0.14" />
      <rect x="6" y="6" width="52" height="52" rx="14" fill="none" stroke="url(#os-mark)" strokeWidth="2" opacity="0.75" />
      <rect x="18" y="18" width="28" height="28" rx="6" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
      <path d="M18 24h-5M18 32h-5M18 40h-5M46 24h5M46 32h5M46 40h5M24 18v-5M32 18v-5M40 18v-5M24 46v5M32 46v5M40 46v5" stroke="#67e8f9" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      <rect x="24" y="26" width="7" height="5" rx="1.4" fill="#22d3ee" />
      <rect x="33" y="26" width="7" height="5" rx="1.4" fill="#a5f3fc" opacity="0.75" />
      <rect x="24" y="34" width="16" height="4" rx="1.4" fill="#0e7490" />
      <circle cx="46" cy="46" r="3" fill="#fbbf24" />
    </svg>
  );
}
