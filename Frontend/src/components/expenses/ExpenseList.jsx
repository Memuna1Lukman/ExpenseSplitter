import { useMemo, useState } from 'react'
import { ArrowRight, Plus, ReceiptText } from 'lucide-react'
import { ExpenseItem } from './ExpenseItem'
import { Button } from '../ui/Button'

const FILTER_OPTIONS = [
  { id: '', label: 'All' },
  { id: 'food', label: 'Food' },
  { id: 'travel', label: 'Travel' },
  { id: 'rent', label: 'Rent' },
  { id: 'entertainment', label: 'Fun' },
]

export function ExpenseList({
  expenses = [],
  title = 'Recent expenses',
  subtitle = 'Latest shared transactions with payer & net impact',
  currentUser,
  onEdit,
  onDelete,
  onViewAll,
  onAddExpense,
  showCategoryFilter = true,
}) {
  const [localCategory, setLocalCategory] = useState('')

  const displayedExpenses = useMemo(() => {
    if (!showCategoryFilter || !localCategory) return expenses
    return expenses.filter((expense) => expense.category === localCategory)
  }, [expenses, localCategory, showCategoryFilter])

  return (
    <section
      aria-label={title}
      className="arch-card rounded-3xl p-5 sm:p-7"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#758178]">
            Ledger
          </p>
          <h2 className="mt-0.5 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#18231c]">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-[#6d7b72]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 rounded-xl border border-[#e2e4dc] bg-[#fafaf7] px-3 py-1.5 text-xs font-semibold text-[#1e2c23] transition hover:border-[#cdd3c7] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
            >
              View all <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {showCategoryFilter && expenses.length > 0 && (
        <div
          role="group"
          aria-label="Filter expenses by category"
          className="mb-4 flex flex-wrap gap-1.5"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = localCategory === option.id
            return (
              <button
                key={option.id || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => setLocalCategory(option.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1d5b3a] ${
                  active
                    ? 'bg-[#14231a] text-[#f7f8f4]'
                    : 'border border-[#e2e4dc] bg-[#fafaf7] text-[#5a685f] hover:border-[#cfd5c9] hover:text-[#18231c]'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )}

      {displayedExpenses.length > 0 ? (
        <div className="divide-y divide-transparent">
          {displayedExpenses.map((expense) => (
            <ExpenseItem
              key={expense.id}
              expense={expense}
              currentUser={currentUser}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#d7dbd1] bg-[#fafaf7] px-5 py-10 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-[#e8f4ec] text-[#1d5b3a]">
            <ReceiptText size={20} aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[#18231c]">
            {localCategory ? 'No expenses in this category' : 'No expenses recorded yet'}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-[#6d7b72]">
            {localCategory
              ? 'Try another category filter or add a new transaction.'
              : 'Record a shared meal, trip, or household bill to start tracking balances.'}
          </p>
          {localCategory ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLocalCategory('')}
              className="mt-4"
            >
              Show all categories
            </Button>
          ) : (
            onAddExpense && (
              <Button type="button" onClick={onAddExpense} className="mt-4">
                <Plus size={15} aria-hidden="true" /> Add expense
              </Button>
            )
          )}
        </div>
      )}
    </section>
  )
}
