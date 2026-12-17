export function Avatar({ initials, color = '#e4dfd4', size = 'md', className = '' }) {
  const dimensions =
    size === 'sm'
      ? 'h-7 w-7 text-[10px]'
      : size === 'lg'
      ? 'h-11 w-11 text-sm'
      : 'h-9 w-9 text-xs'

  return (
    <span
      aria-hidden="true"
      className={`${dimensions} inline-flex shrink-0 items-center justify-center rounded-md border border-black/8 font-mono-num font-semibold tracking-tight text-[#171716] ${className}`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  )
}
