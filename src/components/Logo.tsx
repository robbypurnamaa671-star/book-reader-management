/** App mark: an open book with a bookmark, on deep forest. Same artwork as the launcher icon. */
export function Logo({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 108 108" className={className} aria-hidden="true">
      <rect width="108" height="108" rx="26" fill="#203B32" />
      <g transform="translate(54 58)">
        <path d="M-30 -16 Q-15 -22 0 -14 L0 22 Q-15 14 -30 20 Z" fill="#F5F1E8" />
        <path d="M30 -16 Q15 -22 0 -14 L0 22 Q15 14 30 20 Z" fill="#E8DFD0" />
        <path d="M0 -14 L0 22" stroke="#91A894" strokeWidth="1.6" />
        <path d="M12 -19 L12 2 L17 -3 L22 2 L22 -19.5 Q17 -20.5 12 -19 Z" fill="#C5A46D" />
      </g>
    </svg>
  )
}
