/**
 * DSA's course mark: a small binary tree over an array baseline, drawn inline so it ships with the
 * bundle and needs no raster asset. The emerald/gold pair matches the course's `tone="green"`.
 */
export function DsaLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Data Structures and Algorithms"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id="dsa-mark" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="0.55" stopColor="#10b981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="dsa-edge" x1="18" y1="22" x2="46" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a7f3d0" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#dsa-mark)" opacity="0.14" />
      <rect x="6" y="6" width="52" height="52" rx="14" fill="none" stroke="url(#dsa-mark)" strokeWidth="2" opacity="0.75" />
      <path d="M32 17v10M18 33v8M46 33v8M32 27 18 33M32 27l14 6" stroke="url(#dsa-edge)" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
      <circle cx="32" cy="16" r="5" fill="#0f172a" stroke="#34d399" strokeWidth="2.4" />
      <circle cx="18" cy="34" r="4.4" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.2" />
      <circle cx="46" cy="34" r="4.4" fill="#0f172a" stroke="#a7f3d0" strokeWidth="2.2" />
      <rect x="12" y="45" width="9" height="9" rx="2.2" fill="#34d399" opacity="0.9" />
      <rect x="24" y="45" width="9" height="9" rx="2.2" fill="#fbbf24" opacity="0.9" />
      <rect x="36" y="45" width="9" height="9" rx="2.2" fill="#a7f3d0" opacity="0.9" />
      <rect x="48" y="45" width="4" height="9" rx="1.6" fill="#34d399" opacity="0.55" />
    </svg>
  );
}
