import { useMemo, useState } from 'react'
import { BarChart3, Layers } from 'lucide-react'

const CATEGORY_META = {
  food: { label: 'Food & dining', color: '#c85a2b', bg: '#fbede7' },
  travel: { label: 'Travel', color: '#355c96', bg: '#e9eff7' },
  rent: { label: 'Home & rent', color: '#6b479c', bg: '#f1ecf8' },
  entertainment: { label: 'Fun & events', color: '#1b6b50', bg: '#e6f2ec' },
  other: { label: 'Other', color: '#5e5b55', bg: '#ece9e2' },
}

function formatMoney(amount) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0)
}

export function SpendingInsightsCard({ expenses = [], owed = 0, owe = 0 }) {
  const [mode, setMode] = useState('category')
  const [activeIndex, setActiveIndex] = useState(null)

  const { categories, totalSpent, dailySeries, maxDaily } = useMemo(() => {
    const bucket = {}
    let sum = 0
    const byDay = new Map()

    expenses.forEach((expense) => {
      const amount = Number(expense.amount) || 0
      sum += amount
      const rawCat = (expense.category || 'other').toLowerCase()
      const key = CATEGORY_META[rawCat] ? rawCat : 'other'
      if (!bucket[key]) {
        bucket[key] = { key, ...CATEGORY_META[key], total: 0, count: 0 }
      }
      bucket[key].total += amount
      bucket[key].count += 1

      const dateObj = expense.created_at ? new Date(expense.created_at) : null
      const dayKey =
        dateObj && !Number.isNaN(dateObj.getTime())
          ? dateObj.toISOString().slice(0, 10)
          : `item-${expense.id}`
      const dayLabel =
        dateObj && !Number.isNaN(dateObj.getTime())
          ? dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : 'Recent'

      const existingDay = byDay.get(dayKey) || { key: dayKey, label: dayLabel, total: 0, count: 0 }
      existingDay.total += amount
      existingDay.count += 1
      byDay.set(dayKey, existingDay)
    })

    const sortedCategories = Object.values(bucket).sort((a, b) => b.total - a.total)
    const series = Array.from(byDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([, val]) => val)
    const peak = series.reduce((max, item) => Math.max(max, item.total), 0)

    return {
      categories: sortedCategories,
      totalSpent: sum,
      dailySeries: series,
      maxDaily: peak || 1,
    }
  }, [expenses])

  const balancePool = owed + owe
  const owedRatio = balancePool > 0 ? Math.round((owed / balancePool) * 100) : 50

  return (
    <section
      aria-label="Spending breakdown"
      className="arch-card flex flex-col justify-between rounded-2xl p-6"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ece9e2] pb-4">
          <div>
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#78736a]">
              04 / Spending pulse
            </p>
            <h2 className="mt-1 font-mono-num text-xl font-semibold tracking-tight text-[#171716]">
              {expenses.length > 0 ? formatMoney(totalSpent) : 'No activity yet'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6e6a63]">
              {expenses.length > 0
                ? `Across ${expenses.length} recorded ${expenses.length === 1 ? 'expense' : 'expenses'}`
                : 'Add an expense to track category totals'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Visualization mode"
            className="inline-flex rounded-lg border border-[#dcd7cd] bg-[#f2efe8] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'category'}
              onClick={() => {
                setMode('category')
                setActiveIndex(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b] ${
                mode === 'category'
                  ? 'bg-[#171716] text-[#fcfbf9]'
                  : 'text-[#5e5b55] hover:text-[#171716]'
              }`}
            >
              <Layers size={13} aria-hidden="true" /> Mix
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'trend'}
              onClick={() => {
                setMode('trend')
                setActiveIndex(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b] ${
                mode === 'trend'
                  ? 'bg-[#171716] text-[#fcfbf9]'
                  : 'text-[#5e5b55] hover:text-[#171716]'
              }`}
            >
              <BarChart3 size={13} aria-hidden="true" /> Timeline
            </button>
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="mt-5 flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[#cbc5b9] bg-[#f7f5f0] px-4 text-center">
            <BarChart3 size={22} className="mb-2 text-[#78736a]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#171716]">Nothing charted yet</p>
            <p className="mt-1 max-w-xs text-xs text-[#6e6a63]">
              Category proportions and recent spending rhythm appear automatically once you log an expense.
            </p>
          </div>
        ) : mode === 'category' ? (
          <div className="mt-5">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#ece9e2]"
              role="img"
              aria-label="Category spending distribution bar"
            >
              {categories.map((cat, idx) => {
                const pct = totalSpent > 0 ? (cat.total / totalSpent) * 100 : 0
                return (
                  <div
                    key={cat.key}
                    style={{
                      width: `${Math.max(pct, 4)}%`,
                      backgroundColor: cat.color,
                      opacity: activeIndex === null || activeIndex === idx ? 1 : 0.35,
                    }}
                    className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full motion-reduce:transition-none"
                  />
                )
              })}
            </div>

            <ul className="mt-4 space-y-1.5">
              {categories.slice(0, 4).map((cat, idx) => {
                const pct = totalSpent > 0 ? Math.round((cat.total / totalSpent) * 100) : 0
                return (
                  <li key={cat.key}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseLeave={() => setActiveIndex(null)}
                      onFocus={() => setActiveIndex(idx)}
                      onBlur={() => setActiveIndex(null)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition hover:bg-[#f2efe8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-xs font-semibold text-[#171716]">{cat.label}</span>
                        <span className="font-mono-num text-[11px] text-[#78736a]">
                          ({cat.count})
                        </span>
                      </span>
                      <span className="flex items-center gap-2.5 font-mono-num">
                        <span className="text-xs font-semibold text-[#171716]">
                          {formatMoney(cat.total)}
                        </span>
                        <span className="w-9 text-right text-[11px] text-[#6e6a63]">
                          {pct}%
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div className="mt-5">
            <div className="flex h-6 items-center justify-between text-xs text-[#6e6a63]">
              {activeIndex !== null && dailySeries[activeIndex] ? (
                <>
                  <span className="font-semibold text-[#171716]">
                    {dailySeries[activeIndex].label} · {dailySeries[activeIndex].count}{' '}
                    {dailySeries[activeIndex].count === 1 ? 'expense' : 'expenses'}
                  </span>
                  <span className="font-mono-num font-semibold text-[#c85a2b]">
                    {formatMoney(dailySeries[activeIndex].total)}
                  </span>
                </>
              ) : (
                <span>Recent spending days (hover or focus a bar)</span>
              )}
            </div>

            <div className="mt-2 grid h-36 grid-cols-6 items-end gap-2.5 rounded-xl border border-[#e6e1d7] bg-[#f7f5f0] px-4 pb-3 pt-4">
              {dailySeries.map((day, idx) => {
                const heightPct = Math.max(14, Math.round((day.total / maxDaily) * 100))
                const isSelected = activeIndex === idx
                return (
                  <button
                    key={day.key}
                    type="button"
                    aria-label={`${day.label}: ${formatMoney(day.total)}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onFocus={() => setActiveIndex(idx)}
                    onBlur={() => setActiveIndex(null)}
                    className="group flex h-full flex-col items-center justify-end gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <span
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[28px] rounded-t-sm transition-all duration-300 motion-reduce:transition-none ${
                          isSelected
                            ? 'bg-[#c85a2b]'
                            : 'bg-[#171716]/80 group-hover:bg-[#c85a2b]'
                        }`}
                      />
                    </div>
                    <span className="truncate font-mono-num text-[10px] font-medium text-[#6e6a63]">
                      {day.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-[#ece9e2] pt-3.5">
        <div className="flex items-center justify-between font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[#78736a]">
          <span>Incoming ratio</span>
          <span>{balancePool > 0 ? `${owedRatio}% owed to you` : 'Balanced'}</span>
        </div>
      </div>
    </section>
  )
}
