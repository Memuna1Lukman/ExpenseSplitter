import { useMemo, useState } from 'react'
import { BarChart3, Layers } from 'lucide-react'

const CATEGORY_META = {
  food: { label: 'Food & dining', color: '#d87234', bg: '#fcf0e8' },
  travel: { label: 'Travel', color: '#3b67b8', bg: '#edf2fb' },
  rent: { label: 'Home & rent', color: '#7c53ad', bg: '#f4eefb' },
  entertainment: { label: 'Fun & events', color: '#1d5b3a', bg: '#e8f4ec' },
  other: { label: 'Other', color: '#5a685f', bg: '#eff1ec' },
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
      className="arch-card flex flex-col justify-between rounded-3xl p-6 sm:p-7"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#758178]">
              Spending pulse
            </p>
            <h2 className="mt-1 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#18231c]">
              {expenses.length > 0 ? formatMoney(totalSpent) : 'No activity yet'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6d7b72]">
              {expenses.length > 0
                ? `Across ${expenses.length} recorded ${expenses.length === 1 ? 'expense' : 'expenses'}`
                : 'Add an expense to track category totals'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Visualization mode"
            className="inline-flex rounded-xl border border-[#e2e4dc] bg-[#f7f8f4] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'category'}
              onClick={() => {
                setMode('category')
                setActiveIndex(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1d5b3a] ${
                mode === 'category'
                  ? 'bg-white text-[#14231a] shadow-xs'
                  : 'text-[#66746b] hover:text-[#18231c]'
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
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1d5b3a] ${
                mode === 'trend'
                  ? 'bg-white text-[#14231a] shadow-xs'
                  : 'text-[#66746b] hover:text-[#18231c]'
              }`}
            >
              <BarChart3 size={13} aria-hidden="true" /> Timeline
            </button>
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="mt-6 flex h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-[#d7dbd1] bg-[#fafaf7] px-4 text-center">
            <BarChart3 size={22} className="mb-2 text-[#859289]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#3a493f]">Nothing charted yet</p>
            <p className="mt-1 max-w-xs text-xs text-[#758178]">
              Category proportions and recent spending rhythm appear automatically once you log an expense.
            </p>
          </div>
        ) : mode === 'category' ? (
          <div className="mt-6">
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-[#eff1ec]"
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

            <ul className="mt-4 space-y-2">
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
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-[#f7f8f4] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1d5b3a]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-xs font-semibold text-[#25332a]">{cat.label}</span>
                        <span className="text-[11px] text-[#78847b]">
                          {cat.count} {cat.count === 1 ? 'item' : 'items'}
                        </span>
                      </span>
                      <span className="flex items-center gap-2.5 tabular-nums">
                        <span className="text-xs font-bold text-[#18231c]">
                          {formatMoney(cat.total)}
                        </span>
                        <span className="w-9 text-right text-[11px] font-semibold text-[#6e7b72]">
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
            <div className="flex h-6 items-center justify-between text-xs text-[#6d7b72]">
              {activeIndex !== null && dailySeries[activeIndex] ? (
                <>
                  <span className="font-semibold text-[#18231c]">
                    {dailySeries[activeIndex].label} · {dailySeries[activeIndex].count}{' '}
                    {dailySeries[activeIndex].count === 1 ? 'expense' : 'expenses'}
                  </span>
                  <span className="tabular-nums font-bold text-[#1d5b3a]">
                    {formatMoney(dailySeries[activeIndex].total)}
                  </span>
                </>
              ) : (
                <span>Recent spending days (hover or focus a bar)</span>
              )}
            </div>

            <div className="mt-2 grid h-36 grid-cols-6 items-end gap-2.5 rounded-2xl border border-[#eceee7] bg-[#fafaf7] px-4 pb-3 pt-4">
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
                    className="group flex h-full flex-col items-center justify-end gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <span
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[30px] rounded-t-lg transition-all duration-300 motion-reduce:transition-none ${
                          isSelected
                            ? 'bg-[#14231a]'
                            : 'bg-[#8ec59a] group-hover:bg-[#1d5b3a]'
                        }`}
                      />
                    </div>
                    <span className="truncate text-[10px] font-semibold text-[#6e7b72]">
                      {day.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-[#eceee7] pt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#66746b]">
          <span>Owed vs. owe ratio</span>
          <span className="tabular-nums">
            {balancePool > 0 ? `${owedRatio}% incoming` : 'Balanced'}
          </span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#eff1ec]">
          {balancePool > 0 ? (
            <>
              <div
                style={{ width: `${owedRatio}%` }}
                className="h-full bg-[#1e6b42] transition-all duration-500 motion-reduce:transition-none"
              />
              <div
                style={{ width: `${100 - owedRatio}%` }}
                className="h-full bg-[#d87234] transition-all duration-500 motion-reduce:transition-none"
              />
            </>
          ) : (
            <div className="h-full w-full bg-[#cfd7cf]" />
          )}
        </div>
      </div>
    </section>
  )
}
