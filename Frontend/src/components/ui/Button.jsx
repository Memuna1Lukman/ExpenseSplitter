export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles =
    variant === 'primary'
      ? 'bg-[#14231a] text-[#f7f8f4] shadow-sm hover:bg-[#1e3528]'
      : variant === 'accent'
      ? 'bg-[#1d5b3a] text-white shadow-sm hover:bg-[#164a2e]'
      : variant === 'light'
      ? 'bg-[#f7f8f4] text-[#14231a] shadow-sm hover:bg-white'
      : variant === 'dark-ghost'
      ? 'border border-white/20 bg-white/8 text-[#eef3ee] hover:bg-white/14'
      : variant === 'secondary'
      ? 'border border-[#d9ddd3] bg-white text-[#1e2c23] hover:border-[#c5cbbd] hover:bg-[#f7f8f4]'
      : variant === 'danger'
      ? 'border border-[#efc7bc] bg-[#fdf2ef] text-[#a9442a] hover:bg-[#fae4de]'
      : 'text-[#506055] hover:bg-[#eceee8] hover:text-[#18231c]'

  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-150 ease-out active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100 ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
