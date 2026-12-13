/**
 * Temirtau on the horizon, drawn in lines: blocks of flats, the steel plant's
 * chimneys and the sun from the logo. Decorative, about 1 KB, no image request.
 */
export function Skyline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 64" className={className} aria-hidden data-decor preserveAspectRatio="xMaxYMax meet">
      <path d="M206 62a20 20 0 0 1 40 0z" fill="var(--accent)" />
      <path d="M226 30v-6M206 38l-4-4M246 38l4-4" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M2 62h316" />
        <path d="M14 62V40h22v22M40 62V30h18v32M62 62V44h16v18" opacity=".55" />
        <path d="M18 46h4M28 46h4M18 54h4M28 54h4M45 37h3M51 37h3M45 45h3M51 45h3M45 53h3M51 53h3" opacity=".4" />
        <path d="M96 62V48h40v14M104 48V18h7v30M120 48V24h7v30" />
        <path d="M150 62V52h34v10M160 52V32h6v20" opacity=".7" />
        <path d="M262 62V36h16v26M282 62V44h20v18" opacity=".55" />
      </g>
      <g fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" opacity=".55">
        <path d="M107.5 14c-2-3 2-5 0-8M123.5 20c-2-3 2-5 0-8M163 28c-2-3 2-5 0-8" />
      </g>
    </svg>
  )
}
