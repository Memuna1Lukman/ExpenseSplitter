export function StatCard({ label, value, note, tone = 'neutral', icon: Icon }) {
  const colors = {
    green: 'bg-[#e7f3eb] text-[#1d633d]',
    orange: 'bg-[#fcf0e8] text-[#b85823]',
    neutral: 'bg-[#eff1ec] text-[#4e5d53]',
  }

  return (
    <div className="arch-card arch-card-interactive rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#758178]">
          {label}
        </span>
        {Icon && (
          <span className={`grid h-8 w-8 place-items-center rounded-xl ${colors[tone]}`}>
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="tabular-nums font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-[#18231c]">
        {value}
      </div>
      <p
        className={`mt-1.5 text-xs font-medium ${
          tone === 'green'
            ? 'text-[#1e6b42]'
            : tone === 'orange'
            ? 'text-[#b85823]'
            : 'text-[#6c7870]'
        }`}
      >
        {note}
      </p>
    </div>
  )
}
