import { ArrowDownLeft, ArrowUpRight, House, Pencil, Plane, Popcorn, Trash2, Utensils } from 'lucide-react'
import { Avatar } from '../ui/Avatar'

const icons = {
  food: Utensils,
  travel: Plane,
  rent: House,
  entertainment: Popcorn,
}

const categoryStyles = {
  food: { bg: '#fbede7', color: '#b84b24' },
  travel: { bg: '#e9eff7', color: '#355c96' },
  rent: { bg: '#f1ecf8', color: '#6b479c' },
  entertainment: { bg: '#e6f2ec', color: '#1b6b50' },
}

export function ExpenseItem({ expense, currentUser, onEdit, onDelete }) {
  const Icon = icons[expense.category] || Utensils
  const style = categoryStyles[expense.category] || { bg: '#ece9e2', color: '#5e5b55' }
  const amountNum = Number(expense.amount) || 0
  const formatMoney = (value) =>
    new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: expense.currency || 'USD',
    }).format(value)

  const youPaid =
    String(expense.paid_by) === String(currentUser?.id) ||
    expense.paidBy === 'you' ||
    (currentUser?.username && expense.paid_by_name === currentUser.username)

  const groupLabel = expense.group_name || expense.group || 'Personal'
  const formattedDate = expense.created_at
    ? new Date(expense.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : expense.date || 'Today'

  let shareAmount
  let isPositive

  if (expense.splits && expense.splits.length > 0) {
    const mySplit = expense.splits.find((s) => String(s.user_id) === String(currentUser?.id))
    if (youPaid) {
      const myShare = mySplit ? Number(mySplit.amount_owed) : amountNum / expense.splits.length
      shareAmount = Math.max(0, amountNum - myShare)
      isPositive = true
    } else {
      shareAmount = mySplit ? Number(mySplit.amount_owed) : amountNum / expense.splits.length
      isPositive = false
    }
  } else {
    const participantsCount = expense.participants?.length || 1
    const share = amountNum / participantsCount
    if (youPaid) {
      shareAmount = Math.max(0, amountNum - share)
      isPositive = true
    } else {
      shareAmount = share
      isPositive = false
    }
  }

  const isNeutral = shareAmount < 0.005
  const shareText = isNeutral
    ? '$0.00'
    : `${isPositive ? '+' : '-'}$${shareAmount.toFixed(2)}`

  const payerInitials = youPaid
    ? currentUser?.initials || 'ME'
    : expense.paid_by_name?.slice(0, 2).toUpperCase() || 'FR'
  const payerName = youPaid ? 'You paid' : `${expense.paid_by_name || 'Friend'} paid`

  return (
    <div className="group flex flex-wrap items-center gap-3 border-b border-[#ece9e2] py-3.5 transition-colors last:border-0 hover:bg-[#f7f5f0]/90 sm:flex-nowrap sm:rounded-xl sm:px-2.5">
      <div
        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-black/5"
        style={{ backgroundColor: style.bg, color: style.color }}
      >
        <Icon size={17} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-[#171716]">
            {expense.description || 'Expense'}
          </p>
          <span className="hidden shrink-0 rounded-md border border-[#e0dbd0] bg-[#f2efe8] px-2 py-0.5 text-[10px] font-semibold text-[#5e5b55] sm:inline-block">
            {groupLabel}
          </span>
        </div>
        <p className="mt-0.5 font-mono-num text-[11px] text-[#78736a]">
          <span className="sm:hidden">{groupLabel} · </span>
          {formattedDate}
          <span className="sm:hidden"> · {payerName}</span>
        </p>
      </div>

      <div className="hidden min-w-[120px] items-center gap-2 sm:flex">
        <Avatar initials={payerInitials} color={youPaid ? '#dce5dd' : '#ecd9ca'} size="sm" />
        <span className="truncate text-xs font-medium text-[#5e5b55]">{payerName}</span>
      </div>

      <div className="ml-auto text-right font-mono-num">
        <p className="text-sm font-semibold text-[#171716]">{formatMoney(amountNum)}</p>
        <p
          className={`mt-0.5 flex items-center justify-end gap-1 text-xs font-semibold ${
            isNeutral ? 'text-[#78736a]' : isPositive ? 'text-[#1b6b50]' : 'text-[#b84b24]'
          }`}
        >
          {isNeutral ? (
            shareText
          ) : isPositive ? (
            <>
              <ArrowDownLeft size={12} aria-hidden="true" /> {shareText}
            </>
          ) : (
            <>
              <ArrowUpRight size={12} aria-hidden="true" /> {shareText}
            </>
          )}
        </p>
      </div>

      {(onEdit || onDelete) && (
        <div className="flex items-center gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          {onEdit && (
            <button
              type="button"
              aria-label={`Edit ${expense.description || 'expense'}`}
              onClick={() => onEdit(expense)}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#5e5b55] transition hover:bg-[#e7e3da] hover:text-[#171716] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b]"
            >
              <Pencil size={14} aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              aria-label={`Delete ${expense.description || 'expense'}`}
              onClick={() => onDelete(expense)}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#78736a] transition hover:bg-[#fbede7] hover:text-[#b84b24] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c85a2b]"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
