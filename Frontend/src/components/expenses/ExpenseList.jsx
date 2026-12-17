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
      className="arch-card rounded-2xl p-5 sm:p-7"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[#ece9e2] pb-4">
        <div>
          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#78736a]">
            03 / Ledger
          </p>
          <h2 className="mt-1 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#171716]">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-[#6e6a63]">{subtitle}</p>
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-3 py-1.5 text-xs font-semibold text-[#171716] transition hover:border-[#b9b2a4] hover:bg-[#efece6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
          >
            View all <ArrowRight size={13} aria-hidden="true" />
          </button>
        )}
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
                className={`rounded-md px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b] ${
                  active
                    ? 'bg-[#171716] text-[#fcfbf9]'
                    : 'border border-[#dcd7cd] bg-[#f7f5f0] text-[#5e5b55] hover:border-[#bfb8aa] hover:text-[#171716]'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )}

      {displayedExpenses.length > 0 ? (
        <div>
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
        <div className="rounded-xl border border-dashed border-[#cbc5b9] bg-[#f7f5f0] px-5 py-10 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-lg bg-[#fbede7] text-[#c85a2b]">
            <ReceiptText size={20} aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[#171716]">
            {localCategory ? 'No expenses in this category' : 'No expenses recorded yet'}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-[#6e6a63]">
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
              <Button type="button" variant="accent" onClick={onAddExpense} className="mt-4">
                <Plus size={15} aria-hidden="true" /> Add expense
              </Button>
            )
          )}
        </div>
      )}
    </section>
  )
}
