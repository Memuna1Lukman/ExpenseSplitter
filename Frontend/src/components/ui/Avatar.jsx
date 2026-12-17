export function Avatar({ initials, color = '#d6e5d8', size = 'md', className = '' }) {
  const dimensions =
    size === 'sm'
      ? 'h-7 w-7 text-[10px]'
      : size === 'lg'
      ? 'h-11 w-11 text-sm'
      : 'h-9 w-9 text-xs'

  return (
    <span
      aria-hidden="true"
      className={`${dimensions} inline-flex shrink-0 items-center justify-center rounded-full border border-black/5 font-bold tracking-tight text-[#1a2c21] ${className}`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  )
}
