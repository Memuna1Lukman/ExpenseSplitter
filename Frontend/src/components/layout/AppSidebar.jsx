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
    { id: 'dashboard', index: '01', label: 'Overview', icon: LayoutDashboard },
    { id: 'expenses', index: '02', label: 'All expenses', icon: WalletCards, count: expensesCount },
    { id: 'groups', index: '03', label: 'Groups', icon: UsersRound, count: groupsCount || null },
    {
      id: 'friends',
      index: '04',
      label: 'Friends',
      icon: ContactRound,
      badge: pendingFriendsCount > 0 ? pendingFriendsCount : null,
    },
    {
      id: 'settlements',
      index: '05',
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
      } fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-white/10 bg-[#171716] px-5 py-6 text-[#eae6df] transition-transform duration-200 ease-out motion-reduce:transition-none lg:static lg:translate-x-0`}
    >
      <div className="mb-8 flex items-center justify-between border-b border-white/10 pb-5">
        <button
          type="button"
          onClick={() => {
            setActiveView('dashboard')
            onClose?.()
          }}
          className="group flex items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d96b38]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#c85a2b] text-[#fcfbf9] transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none">
            <CircleDollarSign size={18} aria-hidden="true" />
          </span>
          <div>
            <span className="block font-['Space_Grotesk'] text-[16px] font-bold tracking-tight text-[#fcfbf9]">
              ExpenseSplitter
            </span>
            <span className="block font-mono-num text-[10px] uppercase tracking-[0.2em] text-[#9b958b]">
              Ledger Studio
            </span>
          </div>
        </button>

        <button
          type="button"
          aria-label="Close navigation"
          className="grid h-9 w-9 place-items-center rounded-lg text-[#b3ada2] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d96b38] lg:hidden"
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="mb-3 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8f897f]">
        <span>Index</span>
        <span className="font-mono-num">v2.0</span>
      </div>

      <nav className="space-y-1">
        {items.map(({ id, index, label, icon: Icon, count, badge }) => {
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
              className={`group relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d96b38] motion-reduce:transition-none ${
                isActive
                  ? 'bg-[#fcfbf9] font-semibold text-[#171716]'
                  : 'text-[#c9c3b8] hover:bg-white/[0.07] hover:text-[#fcfbf9]'
              }`}
            >
              <span
                className={`font-mono-num text-[10px] ${
                  isActive ? 'text-[#c85a2b]' : 'text-[#7e786e] group-hover:text-[#b3ada2]'
                }`}
              >
                {index}
              </span>
              <Icon
                aria-hidden="true"
                size={17}
                strokeWidth={isActive ? 2.2 : 1.75}
                className={isActive ? 'text-[#171716]' : 'text-[#9b958b] group-hover:text-[#fcfbf9]'}
              />
              <span className="truncate">{label}</span>
              {typeof count === 'number' && count > 0 && (
                <span
                  className={`ml-auto rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-medium ${
                    isActive
                      ? 'bg-[#ece9e2] text-[#171716]'
                      : 'bg-white/10 text-[#c9c3b8]'
                  }`}
                >
                  {count}
                </span>
              )}
              {badge && (
                <span
                  className={`ml-auto rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-semibold ${
                    isActive
                      ? 'bg-[#c85a2b] text-[#fcfbf9]'
                      : 'bg-[#c85a2b]/25 text-[#f4a582]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-5">
        <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <Avatar initials={user.initials} color="#e5ded0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#fcfbf9]">{user.name}</p>
            <p className="truncate text-xs text-[#9b958b]">{user.email}</p>
          </div>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#9b958b] transition hover:bg-[#c85a2b]/20 hover:text-[#f4a582] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d96b38]"
          >
            <LogOut aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
