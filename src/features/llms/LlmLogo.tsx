/**
 * The Large Language Models course mark.
 *
 * A token stream enters a small attention grid: each row attends to the tokens before it, and the
 * highlighted cell is the next-token prediction. Inline so it ships with the app and has no network
 * dependency.
 */
export function LlmLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Large Language Models">
      <defs>
        <linearGradient id="llm-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#llm-bg)" />
      <g fill="#EAF7FF" opacity=".92">
        <rect x="7" y="8" width="7" height="5" rx="1.4" />
        <rect x="17" y="8" width="7" height="5" rx="1.4" opacity=".7" />
        <rect x="27" y="8" width="7" height="5" rx="1.4" opacity=".45" />
        <rect x="37" y="8" width="5" height="5" rx="1.4" opacity=".25" />
      </g>
      <g stroke="#CFFAFE" strokeWidth=".7" opacity=".5">
        <path d="M9 17h13M9 22h23M9 27h31M9 32h21" />
        <path d="M14 17v15M22 17v15M31 17v10M38 22v5" />
      </g>
      <g fill="#CFFAFE">
        <circle cx="9" cy="17" r="1.5" /><circle cx="22" cy="17" r="1.5" />
        <circle cx="31" cy="17" r="1.5" /><circle cx="38" cy="17" r="1.5" />
        <circle cx="9" cy="22" r="1.5" /><circle cx="14" cy="22" r="1.5" />
        <circle cx="31" cy="22" r="1.5" /><circle cx="38" cy="22" r="1.5" />
        <circle cx="14" cy="27" r="1.5" /><circle cx="22" cy="27" r="1.5" /><circle cx="31" cy="27" r="1.5" />
      </g>
      <circle cx="38" cy="27" r="3.2" fill="#FDE68A" />
    </svg>
  );
}
