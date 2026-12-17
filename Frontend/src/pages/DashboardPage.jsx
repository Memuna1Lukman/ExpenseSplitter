import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, UsersRound, ContactRound, X, FolderPlus, UserPlus } from 'lucide-react'
import { AppSidebar } from '../components/layout/AppSidebar'
import { Topbar } from '../components/layout/Topbar'
import { BalanceSummary } from '../components/dashboard/BalanceSummary'
import { DebtSimplificationCard } from '../components/dashboard/DebtSimplificationCard'
import { ExpenseList } from '../components/expenses/ExpenseList'
import { AddExpenseModal } from '../components/expenses/AddExpenseModal'
import { InviteMemberModal } from '../components/groups/InviteMemberModal'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { useExpenses } from '../hooks/useExpenses'
import * as expenseService from '../services/expenseService'

function ManualSettlementModal({ transfer, groups, onClose, onSubmit }) {
  const [amount, setAmount] = useState(String(transfer.amount))
  const [groupId, setGroupId] = useState(groups[0]?.id ? String(groups[0].id) : '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    if (Number(amount) <= 0 || Number(amount) > transfer.amount) {
      setError('Enter a positive amount no greater than the outstanding balance.')
      return
    }
    setSubmitting(true)
    try {
      await onSubmit({ paid_to: transfer.to, amount: Number(amount), group_id: groupId ? Number(groupId) : null, idempotency_key: `manual-${Date.now()}-${transfer.to}` })
      onClose()
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message || 'Could not record settlement.')
    } finally { setSubmitting(false) }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173023]/35 p-4 backdrop-blur-sm">
    <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
      <h2 className="text-xl font-bold text-[#21372a]">Record settlement</h2>
      <p className="mt-1 text-sm text-[#89968d]">Mark a payment to the person you owe as completed.</p>
      {error && <div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-semibold text-[#526359]">Amount<input required type="number" min="0.01" max={transfer.amount} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe8df] px-3 py-3 outline-none focus:border-[#5a9a6b]" /></label>
        {groups.length > 0 && <label className="block text-sm font-semibold text-[#526359]">Group<select value={groupId} onChange={(e) => setGroupId(e.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe8df] px-3 py-3 outline-none"><option value="">All shared expenses</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save settlement'}</Button></div>
      </form>
    </div>
  </div>
}

function CreateGroupModal({ onClose, onSubmit, initialGroup = null }) {
  const [name, setName] = useState(initialGroup?.name || '')
  const [description, setDescription] = useState(initialGroup?.description || '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173023]/35 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#21372a]">{initialGroup ? 'Edit group' : 'Create a group'}</h2>
            <p className="text-xs text-[#8a978d]">Organize expenses with trips or housemates.</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 text-[#849188] hover:bg-[#f2f5f1]">
            <X size={18} />
          </button>
        </div>
        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[#66766c]">Group name</span>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Paris Trip, Roommates"
              className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none focus:border-[#5a9a6b]"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[#66766c]">Description (optional)</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Summer vacation expenses"
              className="w-full rounded-xl border border-[#dfe8df] bg-[#fbfcfa] px-3.5 py-3 text-sm outline-none focus:border-[#5a9a6b]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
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
      copy: 'Users who register on the app can be split with directly or added to groups.',
      icon: ContactRound,
      btnText: 'Add expense',
      action: onAdd,
    },
  }
  const config = configs[type] || configs.friends
  return (
    <div className="fade-up rounded-2xl border border-[#e3eae2] bg-white p-8 text-center shadow-[0_4px_20px_rgba(38,59,45,.04)]">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf4eb] text-[#398451]">
        <config.icon size={22} />
      </div>
      <h2 className="text-xl font-bold text-[#25382b]">{config.title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-[#859189]">{config.copy}</p>
      <Button onClick={config.action} className="mt-6">
        <Plus size={16} /> {config.btnText}
      </Button>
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
    expenseService.getFriends().then(setFriendships).catch((requestError) => setFriendError(requestError.response?.data?.detail || 'Could not load friends.'))
  }, [user.id])
  useEffect(() => {
    expenseService.getSettlements().then((result) => setSettlements(result.items || [])).catch(() => {})
  }, [user.id])

  const refreshFriends = () => expenseService.getFriends().then(setFriendships).catch(() => setFriendError('Could not refresh friends.'))
  const sendFriendRequest = async (event) => {
    event.preventDefault()
    setFriendSubmitting(true)
    setFriendError('')
    try { await expenseService.requestFriend(friendEmail.trim()); setFriendEmail(''); await refreshFriends() }
    catch (requestError) { setFriendError(requestError.response?.data?.detail || 'Could not send friend request.') }
    finally { setFriendSubmitting(false) }
  }

  const {
    expenses,
    groups,
    users,
    balances,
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

  const title =
    activeView === 'dashboard'
      ? `Good morning, ${(user.name || user.username || 'User').split(' ')[0]}`
      : activeView === 'expenses'
      ? 'All expenses'
      : activeView === 'groups'
      ? 'Groups'
      : activeView === 'settlements'
      ? 'Settlement history'
      : 'Friends'

  const visibleExpenses = activeView === 'expenses' ? expenses : expenses.slice(0, 4)
  const filteredExpenses = visibleExpenses.filter((expense) => (!expenseSearch || (expense.description || '').toLowerCase().includes(expenseSearch.toLowerCase())) && (!expenseCategory || expense.category === expenseCategory))

  // Calculate friends with active balances
  const otherUsers = (users || []).filter((u) => u.id !== user.id)

  return (
    <div className="app-surface flex min-h-screen text-[#202b24]">
      <AppSidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onSignOut={onSignOut}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        expensesCount={expenses.length}
      />

      {sidebarOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#1c3425]/20 lg:hidden"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={title}
          onAdd={() => setModalOpen(true)}
          onMenu={() => setSidebarOpen(true)}
          user={user}
        />

        <main className="mx-auto w-full max-w-340 flex-1 p-5 lg:p-9">
          {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {loading && expenses.length === 0 && <div role="status" className="mb-5 rounded-xl border border-[#dfe8df] bg-white p-5 text-sm text-[#718076]">Loading your expenses and balances...</div>}
          {activeView === 'dashboard' ? (
            <div className="fade-up space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-sm text-[#7e8d82]">
                    Here’s your shared spending at a glance.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setGroupModalOpen(true)}>
                    <FolderPlus size={16} /> New group
                  </Button>
                  <Button onClick={() => setModalOpen(true)}>
                    <Plus size={16} /> Add expense
                  </Button>
                </div>
              </div>

              <BalanceSummary total={total} owe={owe} owed={owed} />

              <div className="grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
                <ExpenseList expenses={visibleExpenses} currentUser={user} onEdit={setEditingExpense} onDelete={(expense) => window.confirm(`Delete ${expense.description || 'this expense'}?`) && deleteExpense(expense.id)} />

                <div className="space-y-6">
                  <DebtSimplificationCard
                    transfers={transfers}
                    users={users}
                    currentUser={user}
                    onSettle={setSettlementTransfer}
                  />

                  <section className="rounded-2xl border border-[#e3eae2] bg-white p-5 shadow-[0_4px_20px_rgba(38,59,45,.04)]">
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <h2 className="font-bold text-[#25382b]">Your people</h2>
                        <p className="mt-1 text-xs text-[#8a978d]">
                          {otherUsers.length > 0 ? `${otherUsers.length} members registered` : 'No members yet'}
                        </p>
                      </div>
                      {otherUsers.length > 0 && (
                        <button
                          onClick={() => setActiveView('friends')}
                          className="text-xs font-bold text-[#398451]"
                        >
                          View all
                        </button>
                      )}
                    </div>

                    {otherUsers.length > 0 ? (
                      <div className="space-y-3">
                        {otherUsers.slice(0, 4).map((person) => {
                          const pBalance = balances[String(person.id)] || 0
                          const isOwed = pBalance < 0
                          const owesYou = pBalance > 0
                          const initials = (person.username || person.email || 'U')
                            .slice(0, 2)
                            .toUpperCase()

                          return (
                            <div className="flex items-center gap-3" key={person.id}>
                              <Avatar initials={initials} color="#f2b77d" />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-[#344439]">
                                  {person.username || person.email}
                                </p>
                                <p className="text-xs text-[#8b978e]">
                                  {owesYou
                                    ? 'Owes you'
                                    : isOwed
                                    ? 'You owe'
                                    : 'Settled up'}
                                </p>
                              </div>
                              <p
                                className={`text-sm font-bold ${
                                  isOwed
                                    ? 'text-[#c3702f]'
                                    : owesYou
                                    ? 'text-[#3b8b55]'
                                    : 'text-[#8b978e]'
                                }`}
                              >
                                {owesYou
                                  ? `+$${Math.abs(pBalance).toFixed(2)}`
                                  : isOwed
                                  ? `-$${Math.abs(pBalance).toFixed(2)}`
                                  : '$0.00'}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="py-4 text-center text-xs text-[#8b978e]">
                        No other users found yet. Invite friends or create an expense to begin!
                      </p>
                    )}
                  </section>
                </div>
              </div>
            </div>
          ) : activeView === 'expenses' ? (
            <div className="fade-up max-w-3xl space-y-4">
              <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-[#21372a]">All expenses</h1>
                <Button onClick={() => setModalOpen(true)}>
                  <Plus size={16} /> Add expense
                </Button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="expense-search">Search expenses</label><input id="expense-search" value={expenseSearch} onChange={(event) => setExpenseSearch(event.target.value)} placeholder="Search expenses" className="min-w-0 flex-1 rounded-xl border border-[#dfe8df] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#5a9a6b]" /><label className="sr-only" htmlFor="expense-category">Filter by category</label><select id="expense-category" value={expenseCategory} onChange={(event) => setExpenseCategory(event.target.value)} className="rounded-xl border border-[#dfe8df] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#5a9a6b]"><option value="">All categories</option><option value="food">Food</option><option value="travel">Travel</option><option value="rent">Rent</option><option value="entertainment">Fun</option></select></div>
              <ExpenseList
                expenses={filteredExpenses}
                title="All expenses"
                currentUser={user}
                onEdit={setEditingExpense}
                onDelete={(expense) => window.confirm(`Delete ${expense.description || 'this expense'}?`) && deleteExpense(expense.id)}
              />
            </div>
          ) : activeView === 'groups' ? (
            <div className="max-w-3xl space-y-4">
              <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-[#21372a]">Your groups</h1>
                <Button onClick={() => setGroupModalOpen(true)}>
                  <Plus size={16} /> Create group
                </Button>
              </div>
              {groups.length === 0 ? (
                <EmptyView
                  type="groups"
                  onAdd={() => setModalOpen(true)}
                  onAddGroup={() => setGroupModalOpen(true)}
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {groups.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-2xl border border-[#e3eae2] bg-white p-4 shadow-sm"
                    >
                      <div className="mb-2 flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf5ee] text-[#398451]">
                          <UsersRound size={18} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-[#304336]">{group.name}</p>
                          <p className="text-xs text-[#8a978d]">
                            {group.description || 'No description'}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        className="mt-3 w-full"
                        onClick={() => setInviteGroup(group)}
                      >
                        <UserPlus size={16} /> Invite member
                      </Button>
                      <div className="mt-2 flex gap-2">
                        <Button variant="ghost" className="flex-1" onClick={() => setEditingGroup(group)}>Edit</Button>
                        {group.created_by === user.id ? (
                          <Button variant="ghost" className="flex-1 text-[#bb5e45]" onClick={() => window.confirm(`Delete ${group.name}? This removes its expenses and members.`) && deleteGroup(group.id)}>Delete</Button>
                        ) : (
                          <Button variant="ghost" className="flex-1" onClick={() => window.confirm(`Leave ${group.name}?`) && expenseService.leaveGroup(group.id).then(loadData)}>Leave</Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeView === 'settlements' ? (
            <div className="max-w-3xl space-y-4">
              <div><h1 className="text-2xl font-bold text-[#21372a]">Settlement history</h1><p className="mt-1 text-sm text-[#7e8d82]">Manual settlements change balances only while completed.</p></div>
              {settlements.length === 0 ? <div className="rounded-2xl border border-[#e3eae2] bg-white p-8 text-center text-sm text-[#8a978d]">No settlements recorded yet.</div> : <div className="space-y-2">{settlements.map((payment) => <div key={payment.id} className="flex items-center gap-3 rounded-2xl border border-[#e3eae2] bg-white p-4"><div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#304336]">{payment.paid_by === user.id ? `You paid user #${payment.paid_to}` : `User #${payment.paid_by} paid you`}</p><p className="text-xs capitalize text-[#8a978d]">{payment.provider} · {payment.status}</p></div><strong className="text-sm text-[#28663c]">{new Intl.NumberFormat(undefined, { style: 'currency', currency: payment.currency || 'USD' }).format(Number(payment.amount))}</strong>{payment.provider === 'manual' && payment.status === 'completed' && <button type="button" className="rounded-lg px-2 py-1 text-xs font-semibold text-[#bb5e45] hover:bg-red-50" onClick={() => window.confirm('Cancel this settlement?') && expenseService.cancelSettlement(payment.id).then(() => expenseService.getSettlements()).then((result) => setSettlements(result.items || []))}>Cancel</button>}</div>)}</div>}
            </div>
          ) : (
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h1 className="text-2xl font-bold text-[#21372a]">Friends</h1>
                <Button onClick={() => setModalOpen(true)}>
                  <Plus size={16} /> Add expense
                </Button>
              </div>
              <form onSubmit={sendFriendRequest} className="flex flex-col gap-2 rounded-2xl border border-[#e3eae2] bg-white p-4 shadow-sm sm:flex-row">
                <label className="sr-only" htmlFor="friend-email">Friend email</label>
                <input id="friend-email" required type="email" value={friendEmail} onChange={(event) => setFriendEmail(event.target.value)} placeholder="friend@example.com" className="min-w-0 flex-1 rounded-xl border border-[#dfe8df] px-3 py-2.5 text-sm outline-none focus:border-[#5a9a6b]" />
                <Button type="submit" disabled={friendSubmitting}>{friendSubmitting ? 'Sending...' : 'Add friend'}</Button>
              </form>
              {friendError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{friendError}</div>}
              {friendships.length === 0 ? <EmptyView type="friends" onAdd={() => setModalOpen(true)} onAddGroup={() => setGroupModalOpen(true)} /> : <div className="space-y-3">{friendships.map((friendship) => <div key={friendship.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e3eae2] bg-white p-4 shadow-sm"><Avatar initials={(friendship.other_user?.username || 'U').slice(0, 2).toUpperCase()} color="#f2b77d" /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#304336]">{friendship.other_user?.username || friendship.other_user?.email}</p><p className="text-xs text-[#8a978d] capitalize">{friendship.status}</p></div>{friendship.status === 'pending' && friendship.addressee_id === user.id && <><Button variant="secondary" onClick={() => expenseService.acceptFriend(friendship.id).then(refreshFriends)}>Accept</Button><Button variant="ghost" onClick={() => expenseService.declineFriend(friendship.id).then(refreshFriends)}>Decline</Button></>}</div>)}</div>}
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
            <CreateGroupModal initialGroup={editingGroup} onClose={() => setEditingGroup(null)} onSubmit={(payload) => updateGroup(editingGroup.id, payload)} />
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
              groups={groups}
              onClose={() => setSettlementTransfer(null)}
              onSubmit={settle}
            />
          )}
        </main>
      </div>
    </div>
  )
}
