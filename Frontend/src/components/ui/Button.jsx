export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles =
    variant === 'primary'
      ? 'bg-[#171716] text-[#fcfbf9] shadow-xs hover:bg-[#2c2b28]'
      : variant === 'accent'
      ? 'bg-[#c85a2b] text-[#fcfbf9] shadow-xs hover:bg-[#b04c22]'
      : variant === 'light'
      ? 'bg-[#fcfbf9] text-[#171716] shadow-xs hover:bg-white'
      : variant === 'dark-ghost'
      ? 'border border-white/18 bg-white/[0.06] text-[#f2eee7] hover:border-white/30 hover:bg-white/12'
      : variant === 'secondary'
      ? 'border border-[#d6d0c4] bg-[#fcfbf9] text-[#171716] hover:border-[#b9b2a4] hover:bg-[#f2efe8]'
      : variant === 'danger'
      ? 'border border-[#e7c1b4] bg-[#fbede7] text-[#a33d1b] hover:bg-[#f6dfd6]'
      : 'text-[#5e5b55] hover:bg-[#e7e3da] hover:text-[#171716]'

  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold tracking-tight transition duration-150 ease-out active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100 ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
