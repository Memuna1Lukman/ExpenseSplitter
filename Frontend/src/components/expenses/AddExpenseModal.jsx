import { useEffect, useState } from 'react'
import { Check, X, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { getGroupMembers } from '../../services/expenseService'
import { initialSplitValues } from '../../services/expenseEditing'

// These are presentation choices for the expense form, not seeded application data.
const categories = [
  { id: 'food', label: 'Food' },
  { id: 'travel', label: 'Travel' },
  { id: 'rent', label: 'Rent' },
  { id: 'entertainment', label: 'Fun' },
]

export function AddExpenseModal({ onClose, onSubmit, groups = [], users = [], currentUser, initialExpense = null }) {
  const [form, setForm] = useState(() => ({
    description: initialExpense?.description || '', amount: initialExpense?.amount || '',
    category: initialExpense?.category || 'food', notes: initialExpense?.notes || '',
    currency: initialExpense?.currency || 'USD', groupId: initialExpense?.group_id ? String(initialExpense.group_id) : '',
    payerId: initialExpense?.paid_by || currentUser?.id,
    split: initialExpense?.split_type || 'equal',
    splitValues: initialSplitValues(initialExpense),
  }))
  const [selectedUserIds, setSelectedUserIds] = useState(() => (initialExpense?.splits || []).map((split) => split.user_id))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [groupMembers, setGroupMembers] = useState([])

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape' && !submitting) onClose() }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose, submitting])

  useEffect(() => {
    if (!form.groupId) {
      // The selection is intentionally reset when switching back to a personal expense.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGroupMembers([])
      return
    }
      getGroupMembers(Number(form.groupId))
      .then((members) => {
        setGroupMembers(members)
        const editingExistingGroup = initialExpense?.group_id === Number(form.groupId)
        if (!editingExistingGroup) setSelectedUserIds(members.map((member) => member.user_id))
      })
      .catch((requestError) => setError(requestError.response?.data?.detail || 'Could not load group members.'))
  }, [form.groupId, initialExpense?.group_id])

  const update = (key, value) => {
    setError(null)
    setForm((old) => ({ ...old, [key]: value }))
  }

  const toggleUserSelection = (id) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((uid) => uid !== id) : [...prev, id]
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.description || !form.amount || Number(form.amount) <= 0) {
      setError('Please provide a valid description and amount.')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const selectedGroupId = form.groupId ? Number(form.groupId) : null
      let splits = null

      if (selectedUserIds.length > 0) {
        const allParticipants = Array.from(new Set([Number(form.payerId), ...selectedUserIds])).filter(Boolean)
        splits = allParticipants.map((uid) => ({ user_id: uid, value: form.split === 'equal' ? undefined : form.splitValues?.[uid] }))
      }

      if (!splits || splits.length === 0) {
        setError('Select at least one participant.')
        setSubmitting(false)
        return
      }
      if (form.split !== 'equal') {
        const values = splits.map((split) => Number(split.value))
        if (values.some((value) => !Number.isFinite(value) || value < 0)) {
          setError('Enter a non-negative value for every participant.')
          setSubmitting(false)
          return
        }
        splits = splits.map((split, index) => ({ ...split, value: values[index] }))
      } else {
        splits = splits.map(({ user_id }) => ({ user_id }))
      }

      const payload = {
        group_id: selectedGroupId,
        paid_by: Number(form.payerId),
        amount: Number(form.amount),
        description: form.description,
        category: form.category,
        notes: form.notes,
        currency: form.currency,
        split_type: form.split,
        splits,
      }

      await onSubmit(payload)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to save expense.')
    } finally {
      setSubmitting(false)
    }
  }

  const availableUsers = form.groupId ? groupMembers : users
  const allAvailableUsers = [currentUser, ...(availableUsers || [])].filter(Boolean).filter((user, index, list) => list.findIndex((item) => (item.user_id ?? item.id) === (user.user_id ?? user.id)) === index)
  const otherUsers = allAvailableUsers.filter((u) => (u.user_id ?? u.id) !== currentUser?.id)
  const participantId = (u) => u.user_id ?? u.id

  return (
    <div className="backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#171716]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-modal-title"
        className="modal-in max-h-[94vh] w-full overflow-auto rounded-t-2xl border border-[#dcd7cd] bg-[#fcfbf9] p-5 shadow-2xl sm:max-w-[560px] sm:rounded-2xl sm:p-7"
      >
        <div className="mb-6 flex items-start justify-between border-b border-[#ece9e2] pb-4">
          <div>
            <p className="mb-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c85a2b]">
              {initialExpense ? 'Edit transaction' : 'New transaction'}
            </p>
            <h2 id="expense-modal-title" className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-[#171716]">{initialExpense ? 'Edit expense' : 'Add an expense'}</h2>
            <p className="mt-1 text-sm text-[#6e6a63]">Saved directly to your shared ledger.</p>
          </div>
          <button
            type="button"
            aria-label="Close expense dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-[#6e6a63] transition hover:bg-[#e7e3da] hover:text-[#171716] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
              What was it for?
            </span>
            <input
              autoFocus
              required
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="e.g. Dinner, Groceries, Flight"
              className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none transition focus:border-[#5a9a6b] focus:ring-2 focus:ring-[#dceede]"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
                Amount
              </span>
              <div className="flex items-center rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 focus-within:border-[#5a9a6b]">
                <span className="text-[#91a096]">$</span>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => update('amount', e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-transparent px-2 py-3 text-sm outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">Paid by</span>
              <select value={form.payerId} onChange={(e) => update('payerId', Number(e.target.value))} className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none focus:border-[#5a9a6b]">
                {allAvailableUsers.map((user) => <option key={participantId(user)} value={participantId(user)}>{user.username || user.email}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
                Group
              </span>
              <select
                value={form.groupId}
                onChange={(e) => update('groupId', e.target.value)}
                className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none focus:border-[#5a9a6b]"
              >
                <option value="">Personal / No Group</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">Notes</span><textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} rows="2" placeholder="Optional details" className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none focus:border-[#5a9a6b]" /></label>
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">Currency</span><input required maxLength="3" value={form.currency} onChange={(e) => update('currency', e.target.value.toUpperCase())} className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm uppercase outline-none focus:border-[#5a9a6b]" /></label>
          </div>

          {otherUsers.length > 0 && (
            <div>
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
                Split with friends
              </span>
              <div className="flex flex-wrap gap-2">
                {otherUsers.map((u) => {
                  const id = participantId(u)
                  const isSelected = selectedUserIds.includes(id)
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => toggleUserSelection(id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-[#171716] text-[#fcfbf9]'
                          : 'border border-[#d6d0c4] bg-white text-[#5e5b55] hover:bg-[#f2efe8]'
                      }`}
                    >
                      {isSelected && <Check size={12} className="mr-1 inline" />}
                      {u.username || u.email}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
              Category
            </span>
            <div className="grid grid-cols-4 gap-2">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => update('category', category.id)}
                  className={`rounded-lg border px-2 py-2.5 text-center text-xs font-semibold transition ${
                    form.category === category.id
                      ? 'border-[#c85a2b] bg-[#fbede7] text-[#a33d1b]'
                      : 'border-[#dcd7cd] bg-white text-[#5e5b55] hover:bg-[#f2efe8]'
                  }`}
                >
                  <span className="mb-1 block text-base">
                    {category.id === 'food'
                      ? '🍽️'
                      : category.id === 'travel'
                      ? '✈️'
                      : category.id === 'rent'
                      ? '⌂'
                      : '🎟️'}
                  </span>
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          {form.split !== 'equal' && selectedUserIds.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[#e5ebe4] bg-[#fbfcfa] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#718076]">
                {form.split === 'exact' ? 'Amount owed by each person' : 'Percentage owed by each person'}
              </p>
              {[...new Set([Number(form.payerId), ...selectedUserIds])].map((userId) => {
                const person = allAvailableUsers.find((u) => (u?.user_id ?? u?.id) === userId)
                const currentValue = form.splitValues?.[userId] || ''
                return (
                  <label key={userId} className="flex items-center gap-3 text-sm text-[#526359]">
                    <span className="min-w-0 flex-1">{person?.username || person?.email || 'Participant'}</span>
                    <input
                      required
                      type="number"
                      min="0"
                      max={form.split === 'percentage' ? '100' : undefined}
                      step="0.01"
                      value={currentValue}
                      onChange={(event) => setForm((old) => ({ ...old, splitValues: { ...old.splitValues, [userId]: event.target.value } }))}
                      className="w-28 rounded-lg border border-[#dfe8df] bg-white px-2 py-2 text-right text-sm outline-none focus:border-[#5a9a6b]"
                    />
                    <span>{form.split === 'percentage' ? '%' : '$'}</span>
                  </label>
                )
              })}
            </div>
          )}

          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#718076]">
              Split type
            </span>
            <div className="flex flex-wrap gap-2">
              {['equal', 'exact', 'percentage'].map((split) => (
                <button
                  type="button"
                  key={split}
                  onClick={() => update('split', split)}
                  className={`rounded-md px-3.5 py-2 text-xs font-bold capitalize transition ${
                    form.split === split
                      ? 'bg-[#171716] text-[#fcfbf9]'
                      : 'bg-[#ece9e2] text-[#5e5b55]'
                  }`}
                >
                  {form.split === split && <Check size={13} className="mr-1 inline" />}
                  {split === 'equal' ? 'Equally' : split === 'exact' ? 'Exactly' : 'Percentages'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#edf1ec] pt-5">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> Saving...
                </span>
              ) : (
                initialExpense ? 'Save changes' : 'Save expense'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
