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

  const pool = owed + owe
  const owedPct = pool > 0 ? Math.round((owed / pool) * 100) : 50

  return (
    <section
      aria-label="Balance overview"
      className="arch-hero-grid relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#2a2926] bg-[#171716] p-6 text-[#f7f5f0] shadow-[0_24px_50px_-24px_rgba(23,23,22,0.55)] sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#c85a2b]/18 blur-3xl"
      />

      <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a59f94]">
              <Scale size={12} aria-hidden="true" />
              01 / Net position
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                isSettled
                  ? 'bg-white/10 text-[#eae6df]'
                  : isPositive
                  ? 'bg-[#1b6b50]/35 text-[#86d4b5]'
                  : 'bg-[#c85a2b]/30 text-[#f5b08f]'
              }`}
            >
              {isSettled && <CheckCircle2 size={12} aria-hidden="true" />}
              {statusLabel}
            </span>
          </div>

          <div
            className={`mt-4 font-['Space_Grotesk'] text-4xl font-bold tracking-tight tabular-nums sm:text-[52px] sm:leading-none ${
              isSettled
                ? 'text-[#fcfbf9]'
                : isPositive
                ? 'text-[#86d4b5]'
                : 'text-[#f5b08f]'
            }`}
          >
            {formattedTotal}
          </div>

          <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[#b3ada2] sm:text-sm">
            {isSettled ? (
              <>
                <span className="font-editorial text-base italic text-[#eae6df]">Clean slate.</span>{' '}
                No open balances across your groups or friends.
              </>
            ) : isPositive ? (
              <>
                <span className="font-editorial text-base italic text-[#eae6df]">In your favor.</span>{' '}
                Net total friends owe you after simplified transfers.
              </>
            ) : (
              <>
                <span className="font-editorial text-base italic text-[#eae6df]">Balance due.</span>{' '}
                Net total you owe across shared expenses and groups.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {onAddExpense && (
            <Button type="button" variant="accent" onClick={onAddExpense}>
              <Plus size={16} aria-hidden="true" /> Add expense
            </Button>
          )}
          {canQuickSettle && onQuickSettle && (
            <Button type="button" variant="light" onClick={onQuickSettle}>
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

      <div className="relative mt-7 border-t border-white/12 pt-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
            <div>
              <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#a59f94]">
                You are owed
              </p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-[#86d4b5]">
                +{formatCurrency(owed)}
              </p>
              <p className="mt-0.5 text-xs text-[#a59f94]">
                {owed > 0.005
                  ? `From ${owedCount} ${owedCount === 1 ? 'person' : 'people'}`
                  : 'No incoming balances'}
              </p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#1b6b50]/35 text-[#86d4b5]">
              <ArrowDownLeft size={16} aria-hidden="true" />
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
            <div>
              <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#a59f94]">
                You owe
              </p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-[#f5b08f]">
                -{formatCurrency(owe)}
              </p>
              <p className="mt-0.5 text-xs text-[#a59f94]">
                {owe > 0.005
                  ? `To ${oweCount} ${oweCount === 1 ? 'person' : 'people'}`
                  : 'Nothing outstanding'}
              </p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#c85a2b]/30 text-[#f5b08f]">
              <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#8f897f]">
            <span>Balance split</span>
            <span>{pool > 0 ? `${owedPct}% owed / ${100 - owedPct}% owe` : 'Balanced'}</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            {pool > 0 ? (
              <>
                <div
                  style={{ width: `${owedPct}%` }}
                  className="h-full bg-[#4ca685] transition-all duration-500 motion-reduce:transition-none"
                />
                <div
                  style={{ width: `${100 - owedPct}%` }}
                  className="h-full bg-[#d96b38] transition-all duration-500 motion-reduce:transition-none"
                />
              </>
            ) : (
              <div className="h-full w-full bg-white/20" />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
