/** App mark: a foil-stamped book and branch on green cloth. Same artwork as the launcher icon. */
export function Logo({ size = 48, className }: { size?: number; className?: string }) {
  return <img src="./logo.webp" width={size} height={size} className={className} alt="" draggable={false} />
}
