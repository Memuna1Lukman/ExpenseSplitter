import {
  CircleDollarSign,
  ContactRound,
  History,
  LayoutDashboard,
  LogOut,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react'
import { Avatar } from '../ui/Avatar'

export function AppSidebar({
  activeView,
  setActiveView,
  user,
  onSignOut,
  open,
  onClose,
  expensesCount = 0,
  groupsCount = 0,
  pendingSettlementsCount = 0,
  pendingFriendsCount = 0,
}) {
  const items = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'expenses', label: 'All expenses', icon: WalletCards, count: expensesCount },
    { id: 'groups', label: 'Groups', icon: UsersRound, count: groupsCount || null },
    {
      id: 'friends',
      label: 'Friends',
      icon: ContactRound,
      badge: pendingFriendsCount > 0 ? pendingFriendsCount : null,
    },
    {
      id: 'settlements',
      label: 'Settlements',
      icon: History,
      badge: pendingSettlementsCount > 0 ? pendingSettlementsCount : null,
    },
  ]

  return (
    <aside
      aria-label="Primary navigation"
      className={`${
        open ? 'translate-x-0' : '-translate-x-full'
      } fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-[#e2e4dc] bg-[#fafaf7] px-5 py-6 transition-transform duration-200 ease-out motion-reduce:transition-none lg:static lg:translate-x-0`}
    >
      <div className="mb-9 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => {
            setActiveView('dashboard')
            onClose?.()
          }}
          className="group flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#14231a] text-[#f7f8f4] shadow-sm transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none">
            <CircleDollarSign size={19} aria-hidden="true" />
          </span>
          <div>
            <span className="block font-['Space_Grotesk'] text-[16px] font-bold tracking-tight text-[#14231a]">
              ExpenseSplitter
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b877e]">
              Shared ledger
            </span>
          </div>
        </button>

        <button
          type="button"
          aria-label="Close navigation"
          className="grid h-9 w-9 place-items-center rounded-xl text-[#647369] transition hover:bg-[#eceee8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a] lg:hidden"
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="mb-2.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#838f86]">
        Workspace
      </div>

      <nav className="space-y-1.5">
        {items.map(({ id, label, icon: Icon, count, badge }) => {
          const isActive = activeView === id
          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setActiveView(id)
                onClose?.()
              }}
              className={`group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a] motion-reduce:transition-none ${
                isActive
                  ? 'bg-[#14231a] text-[#f7f8f4] shadow-sm'
                  : 'text-[#55635a] hover:bg-[#eceee8] hover:text-[#18231c]'
              }`}
            >
              <Icon
                aria-hidden="true"
                size={18}
                strokeWidth={isActive ? 2.2 : 1.8}
                className={isActive ? 'text-[#9ad1a7]' : 'text-[#6d7b72] group-hover:text-[#18231c]'}
              />
              <span className="truncate">{label}</span>
              {typeof count === 'number' && count > 0 && (
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-white/14 text-[#e5efe6]'
                      : 'bg-[#e7eae2] text-[#55635a]'
                  }`}
                >
                  {count}
                </span>
              )}
              {badge && (
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    isActive
                      ? 'bg-[#9ad1a7] text-[#14231a]'
                      : 'bg-[#fcf0e8] text-[#b85823]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="mt-auto pt-6">
        <div className="rounded-2xl border border-[#e2e4dc] bg-white p-3.5 shadow-[0_2px_10px_rgba(20,35,26,0.03)]">
          <div className="flex items-center gap-3">
            <Avatar initials={user.initials} color="#cfe4d3" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#18231c]">{user.name}</p>
              <p className="truncate text-xs text-[#6e7b72]">{user.email}</p>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={onSignOut}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#6e7b72] transition hover:bg-[#fdf2ef] hover:text-[#a9442a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
            >
              <LogOut aria-hidden="true" size={17} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}
