import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bell, CheckCircle2, Menu, Plus, Search, UserPlus, X } from 'lucide-react'
import { Button } from '../ui/Button'

export function Topbar({
  title,
  subtitle = 'Shared ledger',
  onMenu,
  onAdd,
  searchQuery = '',
  onSearchChange,
  notifications = [],
  onNotificationAction,
  showAddButton = false,
}) {
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)

  const date = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())

  useEffect(() => {
    if (!notifOpen) return
    const handleOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false)
      }
    }
    const handleEsc = (event) => {
      if (event.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [notifOpen])

  return (
    <header className="sticky top-0 z-20 border-b border-[#e2e4dc] bg-[#fafaf7]/90 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e2e4dc] bg-white text-[#34433a] transition hover:bg-[#f0f2ec] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a] lg:hidden"
            onClick={onMenu}
          >
            <Menu size={19} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#758178]">
              <span>{subtitle}</span>
              <span aria-hidden="true" className="text-[#c5cbc0]">•</span>
              <span className="hidden sm:inline">{date}</span>
            </div>
            <h1 className="truncate font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#14231a] sm:text-xl">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {onSearchChange && (
            <div className="hidden items-center gap-2 rounded-xl border border-[#dfe3da] bg-white px-3 py-2 text-[#6e7b72] transition focus-within:border-[#1d5b3a] focus-within:ring-2 focus-within:ring-[#1d5b3a]/10 md:flex">
              <Search size={15} aria-hidden="true" className="shrink-0 text-[#7d8980]" />
              <input
                aria-label="Search expenses"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                className="w-40 bg-transparent text-sm text-[#18231c] placeholder:text-[#8b968e] outline-none lg:w-52"
                placeholder="Search expenses..."
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange('')}
                  className="rounded-md p-0.5 text-[#7d8980] hover:bg-[#eff1ec] hover:text-[#18231c]"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label={`Notifications${notifications.length > 0 ? ` (${notifications.length} pending)` : ''}`}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((open) => !open)}
              className="relative grid h-10 w-10 place-items-center rounded-xl border border-[#dfe3da] bg-white text-[#48574e] transition hover:border-[#c9cfc3] hover:bg-[#f5f6f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
            >
              <Bell size={17} aria-hidden="true" />
              {notifications.length > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#b85823] ring-2 ring-white" />
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Activity notifications"
                className="menu-in absolute right-0 mt-2 w-80 rounded-2xl border border-[#e2e4dc] bg-white p-4 shadow-[0_20px_48px_-12px_rgba(20,35,26,0.18)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-['Space_Grotesk'] text-sm font-bold text-[#18231c]">
                    Pending activity
                  </h2>
                  <span className="rounded-full bg-[#eff1ec] px-2 py-0.5 text-[11px] font-semibold text-[#5a685f]">
                    {notifications.length}
                  </span>
                </div>

                {notifications.length === 0 ? (
                  <div className="rounded-xl bg-[#f7f8f4] p-4 text-center">
                    <CheckCircle2 size={20} className="mx-auto mb-1.5 text-[#1e6b42]" aria-hidden="true" />
                    <p className="text-xs font-medium text-[#5a685f]">
                      You’re all caught up. No pending items.
                    </p>
                  </div>
                ) : (
                  <ul className="max-h-72 space-y-2 overflow-y-auto">
                    {notifications.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false)
                            onNotificationAction?.(item)
                          }}
                          className="flex w-full items-start gap-2.5 rounded-xl border border-[#eceee7] bg-[#fafaf7] p-2.5 text-left transition hover:border-[#cfd5c9] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
                        >
                          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fcf0e8] text-[#b85823]">
                            {item.type === 'friend' ? (
                              <UserPlus size={14} aria-hidden="true" />
                            ) : (
                              <ArrowRight size={14} aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#18231c]">{item.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-[#6d7b72]">{item.detail}</p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {showAddButton && onAdd && (
            <Button type="button" onClick={onAdd} className="hidden sm:inline-flex">
              <Plus size={16} aria-hidden="true" /> Add expense
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
