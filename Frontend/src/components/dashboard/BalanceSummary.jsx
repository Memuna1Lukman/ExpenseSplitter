import { ArrowDownLeft, ArrowUpRight, CheckCircle2, FolderPlus, Plus, Scale } from 'lucide-react'
import { Button } from '../ui/Button'

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value || 0))
}

export function BalanceSummary({
  total = 0,
  owe = 0,
  owed = 0,
  oweCount = 0,
  owedCount = 0,
  onAddExpense,
  onAddGroup,
  onQuickSettle,
  canQuickSettle = false,
}) {
  const isSettled = Math.abs(total) < 0.005 && owe < 0.005 && owed < 0.005
  const isPositive = total >= 0

  const statusLabel = isSettled
    ? 'All settled up'
    : isPositive
    ? 'You are owed overall'
    : 'You owe overall'

  const formattedTotal = isSettled
    ? '$0.00'
    : `${isPositive ? '+' : '-'}${formatCurrency(total)}`

  return (
    <section
      aria-label="Balance overview"
      className="arch-hero-grid relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#1d3326] bg-[#14231a] p-6 text-[#f7f8f4] shadow-[0_24px_48px_-20px_rgba(14,28,20,0.45)] sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#2b5e40]/30 blur-2xl"
      />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9eb5a6]">
              <Scale size={13} aria-hidden="true" />
              Total balance
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isSettled
                  ? 'bg-white/10 text-[#dce6de]'
                  : isPositive
                  ? 'bg-[#214a32] text-[#a7e0b6]'
                  : 'bg-[#4b2d1d] text-[#f5be9a]'
              }`}
            >
              {isSettled && <CheckCircle2 size={12} aria-hidden="true" />}
              {statusLabel}
            </span>
          </div>

          <div
            className={`mt-4 tabular-nums font-['Space_Grotesk'] text-4xl font-bold tracking-tight sm:text-5xl ${
              isSettled
                ? 'text-[#f7f8f4]'
                : isPositive
                ? 'text-[#a7e0b6]'
                : 'text-[#f5be9a]'
            }`}
          >
            {formattedTotal}
          </div>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#a8bcb0] sm:text-sm">
            {isSettled
              ? 'No outstanding balances across your shared expenses and groups.'
              : isPositive
              ? 'Net amount friends owe you after simplified group transfers.'
              : 'Net amount you owe after simplified group transfers.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onAddExpense && (
            <Button type="button" variant="light" onClick={onAddExpense}>
              <Plus size={16} aria-hidden="true" /> Add expense
            </Button>
          )}
          {canQuickSettle && onQuickSettle && (
            <Button type="button" variant="dark-ghost" onClick={onQuickSettle}>
              Settle up
            </Button>
          )}
          {onAddGroup && (
            <Button type="button" variant="dark-ghost" onClick={onAddGroup}>
              <FolderPlus size={15} aria-hidden="true" /> New group
            </Button>
          )}
        </div>
      </div>

      <div className="relative mt-7 grid grid-cols-1 gap-3 border-t border-white/12 pt-5 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9eb5a6]">
              You are owed
            </p>
            <p className="mt-1 tabular-nums font-['Space_Grotesk'] text-xl font-bold text-[#a7e0b6]">
              +{formatCurrency(owed)}
            </p>
            <p className="mt-0.5 text-xs text-[#9cb0a4]">
              {owed > 0.005
                ? `From ${owedCount} ${owedCount === 1 ? 'person' : 'people'}`
                : 'No incoming balances'}
            </p>
          </div>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#214a32] text-[#a7e0b6]">
            <ArrowDownLeft size={17} aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9eb5a6]">
              You owe
            </p>
            <p className="mt-1 tabular-nums font-['Space_Grotesk'] text-xl font-bold text-[#f5be9a]">
              -{formatCurrency(owe)}
            </p>
            <p className="mt-0.5 text-xs text-[#9cb0a4]">
              {owe > 0.005
                ? `To ${oweCount} ${oweCount === 1 ? 'person' : 'people'}`
                : 'Nothing outstanding'}
            </p>
          </div>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#4b2d1d] text-[#f5be9a]">
            <ArrowUpRight size={17} aria-hidden="true" />
          </span>
        </div>
      </div>
    </section>
  )
}
