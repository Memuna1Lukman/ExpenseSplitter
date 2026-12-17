import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  ContactRound,
  History,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { AppSidebar } from '../components/layout/AppSidebar'
import { Topbar } from '../components/layout/Topbar'
import { BalanceSummary } from '../components/dashboard/BalanceSummary'
import { SpendingInsightsCard } from '../components/dashboard/SpendingInsightsCard'
import { DebtSimplificationCard } from '../components/dashboard/DebtSimplificationCard'
import { GroupsSummaryCard } from '../components/dashboard/GroupsSummaryCard'
import { MembersSummaryCard } from '../components/dashboard/MembersSummaryCard'
import { ExpenseList } from '../components/expenses/ExpenseList'
import { AddExpenseModal } from '../components/expenses/AddExpenseModal'
import { InviteMemberModal } from '../components/groups/InviteMemberModal'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { useExpenses } from '../hooks/useExpenses'
import * as expenseService from '../services/expenseService'
import { getSettlementScope } from '../services/settlementScope'

function ManualSettlementModal({ transfer, payeeName, groups, onClose, onSubmit }) {
  const [amount, setAmount] = useState(String(transfer.amount))
  const scope = getSettlementScope(transfer, groups)
  const [groupId, setGroupId] = useState(scope.groupId)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, submitting])

  const submit = async (event) => {
    event.preventDefault()
    if (Number(amount) <= 0 || Number(amount) > transfer.amount) {
      setError('Enter a positive amount no greater than the outstanding balance.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onSubmit({
        paid_to: transfer.to,
        amount: Number(amount),
        group_id: groupId ? Number(groupId) : null,
        idempotency_key: crypto.randomUUID(),
      })
      onClose()
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
          requestError.message ||
          'Could not record settlement.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#171716]/55 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settlement-modal-title"
        className="modal-in w-full max-w-md rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ece9e2] pb-4">
          <div>
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c85a2b]">
              Manual payment
            </p>
            <h2
              id="settlement-modal-title"
              className="mt-1 font-['Space_Grotesk'] text-xl font-bold text-[#171716]"
            >
              Record settlement
            </h2>
            <p className="mt-1 text-sm text-[#6e6a63]">
              Mark a payment to {payeeName} as completed.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close settlement dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-[#6e6a63] transition hover:bg-[#e7e3da] hover:text-[#171716] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-[#e7c1b4] bg-[#fbede7] p-3 text-xs font-semibold text-[#a33d1b]">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#5e5b55]">
              Amount (max ${Number(transfer.amount).toFixed(2)})
            </span>
            <input
              required
              autoFocus
              type="number"
              min="0.01"
              max={transfer.amount}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-[#d6d0c4] bg-white px-3.5 py-3 font-mono-num text-sm outline-none transition focus:border-[#171716] focus:ring-2 focus:ring-[#171716]/10"
            />
          </label>

          {scope.groups.length > 0 && (
            <label className="block">
              <span className="mb-1.5 block font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#5e5b55]">
                Group
              </span>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full rounded-lg border border-[#d6d0c4] bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#171716]"
              >
                {scope.groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save settlement'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CreateGroupModal({ onClose, onSubmit, initialGroup = null }) {
  const [name, setName] = useState(initialGroup?.name || '')
  const [description, setDescription] = useState(initialGroup?.description || '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, submitting])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({ name: name.trim(), description: description.trim() })
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create group')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#171716]/55 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-modal-title"
        className="modal-in w-full max-w-md rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9] p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#ece9e2] pb-4">
          <div>
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c85a2b]">
              {initialGroup ? 'Update space' : 'New space'}
            </p>
            <h2
              id="group-modal-title"
              className="mt-1 font-['Space_Grotesk'] text-xl font-bold text-[#171716]"
            >
              {initialGroup ? 'Edit group' : 'Create a group'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6e6a63]">
              Organize shared expenses for trips, housemates, or events.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close group dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-[#6e6a63] transition hover:bg-[#e7e3da] hover:text-[#171716] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-[#e7c1b4] bg-[#fbede7] p-3 text-xs font-semibold text-[#a33d1b]">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#5e5b55]">
              Group name
            </span>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Lisbon Trip, Apartment 4B"
              className="w-full rounded-lg border border-[#d6d0c4] bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#171716] focus:ring-2 focus:ring-[#171716]/10"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#5e5b55]">
              Description (optional)
            </span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Shared flights, lodging, and dinners"
              className="w-full rounded-lg border border-[#d6d0c4] bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#171716] focus:ring-2 focus:ring-[#171716]/10"
            />
          </label>
          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={submitting}>
              {submitting ? 'Saving...' : initialGroup ? 'Save changes' : 'Create group'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

function EmptyView({ type, onAdd, onAddGroup }) {
  const configs = {
    groups: {
      title: 'No groups yet',
      copy: 'Create your first group to share trips, house costs, or projects.',
      icon: UsersRound,
      btnText: 'Create a group',
      action: onAddGroup,
    },
    friends: {
      title: 'No friends added yet',
      copy: 'Send a request by email to split expenses directly or invite them to groups.',
      icon: ContactRound,
      btnText: 'Add expense',
      action: onAdd,
    },
  }
  const config = configs[type] || configs.friends
  return (
    <div className="arch-card fade-up rounded-2xl p-10 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[#fbede7] text-[#c85a2b]">
        <config.icon size={22} aria-hidden="true" />
      </div>
      <h2 className="font-['Space_Grotesk'] text-xl font-bold text-[#171716]">{config.title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-[#6e6a63]">{config.copy}</p>
      <Button type="button" variant="accent" onClick={config.action} className="mt-6">
        <Plus size={16} aria-hidden="true" /> {config.btnText}
      </Button>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard data" className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl bg-[#272623] lg:col-span-7" />
        <div className="h-72 animate-pulse rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9] lg:col-span-5" />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="h-80 animate-pulse rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9] xl:col-span-7" />
        <div className="space-y-6 xl:col-span-5">
          <div className="h-44 animate-pulse rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9]" />
          <div className="h-44 animate-pulse rounded-2xl border border-[#dcd7cd] bg-[#fcfbf9]" />
        </div>
      </div>
    </div>
  )
}

export function DashboardPage({ user, onSignOut, routeView = 'dashboard' }) {
  const navigate = useNavigate()
  const activeView = routeView
  const setActiveView = (view) => navigate(view === 'dashboard' ? '/dashboard' : `/${view}`)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState(null)
  const [inviteGroup, setInviteGroup] = useState(null)
  const [settlementTransfer, setSettlementTransfer] = useState(null)
  const [editingExpense, setEditingExpense] = useState(null)
  const [friendships, setFriendships] = useState([])
  const [friendEmail, setFriendEmail] = useState('')
  const [friendError, setFriendError] = useState('')
  const [friendSubmitting, setFriendSubmitting] = useState(false)
  const [settlements, setSettlements] = useState([])
  const [expenseSearch, setExpenseSearch] = useState('')
  const [expenseCategory, setExpenseCategory] = useState('')

  useEffect(() => {
    expenseService
      .getFriends()
      .then(setFriendships)
      .catch((requestError) =>
        setFriendError(requestError.response?.data?.detail || 'Could not load friends.')
      )
  }, [user.id])

  const refreshSettlements = () =>
    expenseService
      .getSettlements()
      .then((result) => setSettlements(result.items || []))
      .catch(() => {})

  useEffect(() => {
    refreshSettlements()
  }, [user.id])

  const refreshFriends = () =>
    expenseService
      .getFriends()
      .then(setFriendships)
      .catch(() => setFriendError('Could not refresh friends.'))

  const sendFriendRequest = async (event) => {
    event.preventDefault()
    setFriendSubmitting(true)
    setFriendError('')
    try {
      await expenseService.requestFriend(friendEmail.trim())
      setFriendEmail('')
      await refreshFriends()
    } catch (requestError) {
      setFriendError(requestError.response?.data?.detail || 'Could not send friend request.')
    } finally {
      setFriendSubmitting(false)
    }
  }

  const {
    expenses,
    groups,
    users,
    addExpense,
    addGroup,
    updateGroup,
    deleteGroup,
    transfers,
    owed,
    owe,
    total,
    settle,
    updateExpense,
    deleteExpense,
    loadData,
    loading,
    error,
  } = useExpenses(user)

  const handleSettle = async (payload) => {
    const res = await settle(payload)
    await refreshSettlements()
    return res
  }

  const resolveUserName = useCallback(
    (id) => {
      const sId = String(id)
      if (sId === String(user.id)) return 'You'
      const found = (users || []).find((u) => String(u.id) === sId)
      return found?.username || found?.email?.split('@')[0] || `User #${sId}`
    },
    [users, user.id]
  )

  const firstName = (user.name || user.username || 'User').split(' ')[0]

  const viewMeta = {
    dashboard: { title: `Overview — ${firstName}`, subtitle: 'Workspace' },
    expenses: { title: 'All expenses', subtitle: 'Shared ledger' },
    groups: { title: 'Groups', subtitle: 'Shared spaces' },
    settlements: { title: 'Settlement history', subtitle: 'Payments' },
    friends: { title: 'Friends & members', subtitle: 'Network' },
  }
  const currentMeta = viewMeta[activeView] || viewMeta.dashboard

  const query = expenseSearch.trim().toLowerCase()
  const dashboardFilteredExpenses = useMemo(() => {
    const list = query
      ? expenses.filter(
          (expense) =>
            (expense.description || '').toLowerCase().includes(query) ||
            (expense.group_name || '').toLowerCase().includes(query) ||
            (expense.paid_by_name || '').toLowerCase().includes(query)
        )
      : expenses
    return list.slice(0, 6)
  }, [expenses, query])

  const allExpensesFiltered = useMemo(() => {
    return expenses.filter(
      (expense) =>
        (!query ||
          (expense.description || '').toLowerCase().includes(query) ||
          (expense.group_name || '').toLowerCase().includes(query) ||
          (expense.paid_by_name || '').toLowerCase().includes(query)) &&
        (!expenseCategory || expense.category === expenseCategory)
    )
  }, [expenses, query, expenseCategory])

  const otherUsers = useMemo(
    () => (users || []).filter((u) => u.id !== user.id),
    [users, user.id]
  )

  const oweTransfers = useMemo(
    () => transfers.filter((t) => String(t.from) === String(user.id)),
    [transfers, user.id]
  )
  const owedTransfers = useMemo(
    () => transfers.filter((t) => String(t.to) === String(user.id)),
    [transfers, user.id]
  )
  const pendingFriendRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.addressee_id === user.id),
    [friendships, user.id]
  )

  const notifications = useMemo(() => {
    const items = []
    pendingFriendRequests.forEach((req) => {
      items.push({
        id: `friend-${req.id}`,
        type: 'friend',
        title: `Friend request from ${req.other_user?.username || req.other_user?.email || 'User'}`,
        detail: 'Tap to review in Friends',
        view: 'friends',
      })
    })
    oweTransfers.forEach((transfer) => {
      items.push({
        id: `owe-${transfer.from}-${transfer.to}`,
        type: 'settlement',
        title: `You owe ${resolveUserName(transfer.to)} $${Number(transfer.amount).toFixed(2)}`,
        detail: 'Tap to record settlement',
        transfer,
      })
    })
    return items
  }, [pendingFriendRequests, oweTransfers, resolveUserName])

  const handleNotificationAction = (item) => {
    if (item.transfer) {
      setSettlementTransfer(item.transfer)
    } else if (item.view) {
      setActiveView(item.view)
    }
  }

  return (
    <div className="app-surface flex min-h-screen text-[#171716]">
      <AppSidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onSignOut={onSignOut}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        expensesCount={expenses.length}
        groupsCount={groups.length}
        pendingSettlementsCount={oweTransfers.length}
        pendingFriendsCount={pendingFriendRequests.length}
      />

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="backdrop-in fixed inset-0 z-30 bg-[#171716]/45 backdrop-blur-xs lg:hidden"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={currentMeta.title}
          subtitle={currentMeta.subtitle}
          onAdd={() => setModalOpen(true)}
          onMenu={() => setSidebarOpen(true)}
          searchQuery={expenseSearch}
          onSearchChange={setExpenseSearch}
          notifications={notifications}
          onNotificationAction={handleNotificationAction}
          showAddButton={activeView !== 'dashboard'}
        />

        <main className="mx-auto w-full max-w-345 flex-1 p-4 sm:p-6 lg:p-10">
          {error && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7c1b4] bg-[#fbede7] p-4 text-sm text-[#a33d1b]"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <Button type="button" variant="secondary" onClick={() => loadData()}>
                <RefreshCw size={14} aria-hidden="true" /> Retry
              </Button>
            </div>
          )}

          {loading && expenses.length === 0 ? (
            <DashboardSkeleton />
          ) : activeView === 'dashboard' ? (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="fade-up stagger-1 lg:col-span-7">
                  <BalanceSummary
                    total={total}
                    owe={owe}
                    owed={owed}
                    oweCount={oweTransfers.length}
                    owedCount={owedTransfers.length}
                    onAddExpense={() => setModalOpen(true)}
                    onAddGroup={() => setGroupModalOpen(true)}
                    canQuickSettle={oweTransfers.length > 0}
                    onQuickSettle={() => setSettlementTransfer(oweTransfers[0])}
                  />
                </div>

                <div className="fade-up stagger-2 lg:col-span-5">
                  <DebtSimplificationCard
                    transfers={transfers}
                    users={users}
                    currentUser={user}
                    onSettle={setSettlementTransfer}
                    onViewHistory={() => setActiveView('settlements')}
                  />
                </div>
              </div>

              <div className="grid items-start gap-6 xl:grid-cols-12">
                <div className="fade-up stagger-3 xl:col-span-7">
                  <ExpenseList
                    expenses={dashboardFilteredExpenses}
                    title="Recent expenses"
                    subtitle={
                      query
                        ? `Filtered by "${expenseSearch}"`
                        : 'Latest shared transactions with payer & net impact'
                    }
                    currentUser={user}
                    onEdit={setEditingExpense}
                    onDelete={(expense) =>
                      window.confirm(`Delete ${expense.description || 'this expense'}?`) &&
                      deleteExpense(expense.id)
                    }
                    onViewAll={() => setActiveView('expenses')}
                    onAddExpense={() => setModalOpen(true)}
                  />
                </div>

                <div className="space-y-6 xl:col-span-5">
                  <div className="fade-up stagger-4">
                    <SpendingInsightsCard expenses={expenses} owed={owed} owe={owe} />
                  </div>

                  <div className="fade-up stagger-5 grid gap-6 md:grid-cols-2 xl:grid-cols-1">
                    <GroupsSummaryCard
                      groups={groups}
                      expenses={expenses}
                      onViewAll={() => setActiveView('groups')}
                      onCreateGroup={() => setGroupModalOpen(true)}
                      onInviteGroup={setInviteGroup}
                    />

                    <MembersSummaryCard
                      people={otherUsers}
                      transfers={transfers}
                      currentUser={user}
                      pendingRequestsCount={pendingFriendRequests.length}
                      onViewAll={() => setActiveView('friends')}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : activeView === 'expenses' ? (
            <div className="fade-up mx-auto max-w-4xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-[#171716]">
                    All expenses
                  </h2>
                  <p className="mt-0.5 font-mono-num text-xs text-[#6e6a63]">
                    {allExpensesFiltered.length} of {expenses.length} recorded transactions
                  </p>
                </div>
                <Button type="button" variant="accent" onClick={() => setModalOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Add expense
                </Button>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <label className="sr-only" htmlFor="expense-search">
                  Search expenses
                </label>
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-3.5 py-2.5 focus-within:border-[#171716] focus-within:ring-2 focus-within:ring-[#171716]/10">
                  <Search size={15} className="text-[#78736a]" aria-hidden="true" />
                  <input
                    id="expense-search"
                    value={expenseSearch}
                    onChange={(event) => setExpenseSearch(event.target.value)}
                    placeholder="Search description, group, or payer..."
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
                <label className="sr-only" htmlFor="expense-category">
                  Filter by category
                </label>
                <select
                  id="expense-category"
                  value={expenseCategory}
                  onChange={(event) => setExpenseCategory(event.target.value)}
                  className="rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#171716]"
                >
                  <option value="">All categories</option>
                  <option value="food">Food</option>
                  <option value="travel">Travel</option>
                  <option value="rent">Rent</option>
                  <option value="entertainment">Fun</option>
                </select>
              </div>

              <ExpenseList
                expenses={allExpensesFiltered}
                title="Complete ledger"
                subtitle="Filter or edit any transaction"
                currentUser={user}
                onEdit={setEditingExpense}
                onDelete={(expense) =>
                  window.confirm(`Delete ${expense.description || 'this expense'}?`) &&
                  deleteExpense(expense.id)
                }
                onAddExpense={() => setModalOpen(true)}
                showCategoryFilter={false}
              />
            </div>
          ) : activeView === 'groups' ? (
            <div className="fade-up mx-auto max-w-4xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-[#171716]">
                    Your groups
                  </h2>
                  <p className="mt-0.5 text-sm text-[#6e6a63]">
                    Shared spaces for trips, households, and recurring bills.
                  </p>
                </div>
                <Button type="button" variant="accent" onClick={() => setGroupModalOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Create group
                </Button>
              </div>

              {groups.length === 0 ? (
                <EmptyView
                  type="groups"
                  onAdd={() => setModalOpen(true)}
                  onAddGroup={() => setGroupModalOpen(true)}
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {groups.map((group) => (
                    <div
                      key={group.id}
                      className="arch-card arch-card-interactive flex flex-col justify-between rounded-2xl p-5"
                    >
                      <div className="flex items-start gap-3.5">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#ece9e2] text-[#171716]">
                          <UsersRound size={19} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-['Space_Grotesk'] text-base font-bold text-[#171716]">
                            {group.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#6e6a63]">
                            {group.description || 'No description'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 space-y-2 border-t border-[#ece9e2] pt-4">
                        <Button
                          type="button"
                          variant="secondary"
                          className="w-full"
                          onClick={() => setInviteGroup(group)}
                        >
                          <UserPlus size={15} aria-hidden="true" /> Invite member
                        </Button>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            className="flex-1"
                            onClick={() => setEditingGroup(group)}
                          >
                            Edit
                          </Button>
                          {group.created_by === user.id ? (
                            <Button
                              type="button"
                              variant="ghost"
                              className="flex-1 text-[#b84b24] hover:bg-[#fbede7]"
                              onClick={() =>
                                window.confirm(
                                  `Delete ${group.name}? This removes its expenses and members.`
                                ) && deleteGroup(group.id)
                              }
                            >
                              Delete
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              className="flex-1"
                              onClick={() =>
                                window.confirm(`Leave ${group.name}?`) &&
                                expenseService.leaveGroup(group.id).then(loadData)
                              }
                            >
                              Leave
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeView === 'settlements' ? (
            <div className="fade-up mx-auto max-w-4xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-[#171716]">
                    Settlement history
                  </h2>
                  <p className="mt-0.5 text-sm text-[#6e6a63]">
                    Manual settlements update balances while completed.
                  </p>
                </div>
                {oweTransfers.length > 0 && (
                  <Button
                    type="button"
                    variant="accent"
                    onClick={() => setSettlementTransfer(oweTransfers[0])}
                  >
                    Record settlement <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                )}
              </div>

              {settlements.length === 0 ? (
                <div className="arch-card rounded-2xl p-10 text-center">
                  <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-[#ece9e2] text-[#5e5b55]">
                    <History size={20} aria-hidden="true" />
                  </div>
                  <p className="font-['Space_Grotesk'] text-base font-bold text-[#171716]">
                    No settlements recorded yet
                  </p>
                  <p className="mt-1 text-xs text-[#6e6a63]">
                    Completed payments between you and friends will appear here.
                  </p>
                </div>
              ) : (
                <div className="arch-card divide-y divide-[#ece9e2] rounded-2xl px-5 py-2">
                  {settlements.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex flex-wrap items-center gap-3 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#171716]">
                          {payment.paid_by === user.id
                            ? `You paid ${resolveUserName(payment.paid_to)}`
                            : `${resolveUserName(payment.paid_by)} paid you`}
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] capitalize text-[#6e6a63]">
                          {payment.provider} · {payment.status}
                        </p>
                      </div>
                      <strong className="font-mono-num text-sm font-semibold text-[#1b6b50]">
                        {new Intl.NumberFormat(undefined, {
                          style: 'currency',
                          currency: payment.currency || 'USD',
                        }).format(Number(payment.amount))}
                      </strong>
                      {payment.provider === 'manual' && payment.status === 'completed' && (
                        <button
                          type="button"
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#b84b24] transition hover:bg-[#fbede7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
                          onClick={() =>
                            window.confirm('Cancel this settlement?') &&
                            expenseService
                              .cancelSettlement(payment.id)
                              .then(() => Promise.all([refreshSettlements(), loadData()]))
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="fade-up mx-auto max-w-4xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-[#171716]">
                    Friends
                  </h2>
                  <p className="mt-0.5 text-sm text-[#6e6a63]">
                    Connect with friends by email to split expenses directly.
                  </p>
                </div>
                <Button type="button" variant="accent" onClick={() => setModalOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Add expense
                </Button>
              </div>

              <form
                onSubmit={sendFriendRequest}
                className="arch-card flex flex-col gap-2.5 rounded-xl p-4 sm:flex-row"
              >
                <label className="sr-only" htmlFor="friend-email">
                  Friend email
                </label>
                <input
                  id="friend-email"
                  required
                  type="email"
                  value={friendEmail}
                  onChange={(event) => setFriendEmail(event.target.value)}
                  placeholder="friend@example.com"
                  className="min-w-0 flex-1 rounded-lg border border-[#d6d0c4] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#171716] focus:ring-2 focus:ring-[#171716]/10"
                />
                <Button type="submit" disabled={friendSubmitting}>
                  <UserPlus size={15} aria-hidden="true" />
                  {friendSubmitting ? 'Sending...' : 'Add friend'}
                </Button>
              </form>

              {friendError && (
                <div role="alert" className="rounded-lg border border-[#e7c1b4] bg-[#fbede7] p-3 text-sm text-[#a33d1b]">
                  {friendError}
                </div>
              )}

              {friendships.length === 0 ? (
                <EmptyView
                  type="friends"
                  onAdd={() => setModalOpen(true)}
                  onAddGroup={() => setGroupModalOpen(true)}
                />
              ) : (
                <div className="space-y-3">
                  {friendships.map((friendship) => (
                    <div
                      key={friendship.id}
                      className="arch-card flex flex-wrap items-center gap-3 rounded-xl p-4"
                    >
                      <Avatar
                        initials={(
                          friendship.other_user?.username ||
                          friendship.other_user?.email ||
                          'U'
                        )
                          .slice(0, 2)
                          .toUpperCase()}
                        color="#ecd9ca"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#171716]">
                          {friendship.other_user?.username || friendship.other_user?.email}
                        </p>
                        <p className="font-mono-num text-[11px] capitalize text-[#6e6a63]">
                          {friendship.status}
                        </p>
                      </div>
                      {friendship.status === 'pending' &&
                        friendship.addressee_id === user.id && (
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                expenseService
                                  .acceptFriend(friendship.id)
                                  .then(refreshFriends)
                              }
                            >
                              Accept
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() =>
                                expenseService
                                  .declineFriend(friendship.id)
                                  .then(refreshFriends)
                              }
                            >
                              Decline
                            </Button>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {modalOpen && (
            <AddExpenseModal
              onClose={() => setModalOpen(false)}
              onSubmit={addExpense}
              groups={groups}
              users={users}
              currentUser={user}
            />
          )}
          {editingExpense && (
            <AddExpenseModal
              initialExpense={editingExpense}
              onClose={() => setEditingExpense(null)}
              onSubmit={(payload) => updateExpense(editingExpense.id, payload)}
              groups={groups}
              users={users}
              currentUser={user}
            />
          )}

          {groupModalOpen && (
            <CreateGroupModal
              onClose={() => setGroupModalOpen(false)}
              onSubmit={addGroup}
            />
          )}
          {editingGroup && (
            <CreateGroupModal
              initialGroup={editingGroup}
              onClose={() => setEditingGroup(null)}
              onSubmit={(payload) => updateGroup(editingGroup.id, payload)}
            />
          )}

          {inviteGroup && (
            <InviteMemberModal
              group={inviteGroup}
              onClose={() => setInviteGroup(null)}
            />
          )}
          {settlementTransfer && (
            <ManualSettlementModal
              transfer={settlementTransfer}
              payeeName={resolveUserName(settlementTransfer.to)}
              groups={groups}
              onClose={() => setSettlementTransfer(null)}
              onSubmit={handleSettle}
            />
          )}
        </main>
      </div>
    </div>
  )
}
