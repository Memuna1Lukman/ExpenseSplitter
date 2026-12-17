export function StatCard({ label, value, note, tone = 'neutral', icon: Icon }) {
  const colors = {
    green: 'bg-[#e6f2ec] text-[#1b6b50]',
    orange: 'bg-[#fbede7] text-[#b84b24]',
    neutral: 'bg-[#ece9e2] text-[#5e5b55]',
  }

  return (
    <div className="arch-card arch-card-interactive rounded-xl p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#78736a]">
          {label}
        </span>
        {Icon && (
          <span className={`grid h-8 w-8 place-items-center rounded-md ${colors[tone]}`}>
            <Icon size={15} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="font-mono-num text-2xl font-semibold tracking-tight text-[#171716]">
        {value}
      </div>
      <p
        className={`mt-1.5 text-xs font-medium ${
          tone === 'green'
            ? 'text-[#1b6b50]'
            : tone === 'orange'
            ? 'text-[#b84b24]'
            : 'text-[#5e5b55]'
        }`}
      >
        {note}
      </p>
    </div>
  )
}
