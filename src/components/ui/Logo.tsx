/** Sun rising over the steppe horizon: the moment of choosing. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="18" r="8" fill="var(--accent)" />
      <path d="M3 19.5h26" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6 24h20" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" opacity=".35" />
      <path d="M16 4.5v3M7.2 8.2l2 2M24.8 8.2l-2 2" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}
