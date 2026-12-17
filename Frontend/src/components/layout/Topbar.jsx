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
    <header className="sticky top-0 z-20 border-b border-[#dcd7cd] bg-[#f5f3ee]/92 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] text-[#171716] transition hover:bg-[#e7e3da] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b] lg:hidden"
            onClick={onMenu}
          >
            <Menu size={19} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono-num text-[10px] font-medium uppercase tracking-[0.18em] text-[#78736a]">
              <span>{subtitle}</span>
              <span aria-hidden="true" className="text-[#c5bfb3]">/</span>
              <span className="hidden sm:inline">{date}</span>
            </div>
            <h1 className="truncate font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#171716] sm:text-xl">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {onSearchChange && (
            <div className="hidden items-center gap-2 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-3 py-2 text-[#5e5b55] transition focus-within:border-[#171716] focus-within:ring-2 focus-within:ring-[#171716]/10 md:flex">
              <Search size={15} aria-hidden="true" className="shrink-0 text-[#78736a]" />
              <input
                aria-label="Search expenses"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                className="w-40 bg-transparent text-sm text-[#171716] placeholder:text-[#8d877d] outline-none lg:w-52"
                placeholder="Search ledger..."
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange('')}
                  className="rounded p-0.5 text-[#78736a] hover:bg-[#e7e3da] hover:text-[#171716]"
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
              className="relative grid h-10 w-10 place-items-center rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] text-[#171716] transition hover:border-[#b9b2a4] hover:bg-[#efece6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
            >
              <Bell size={17} aria-hidden="true" />
              {notifications.length > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#c85a2b] ring-2 ring-[#fcfbf9]" />
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Activity notifications"
                className="menu-in absolute right-0 mt-2 w-80 rounded-xl border border-[#dcd7cd] bg-[#fcfbf9] p-4 shadow-[0_22px_48px_-14px_rgba(23,23,22,0.24)]"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#ece9e2] pb-2.5">
                  <h2 className="font-['Space_Grotesk'] text-sm font-bold text-[#171716]">
                    Pending activity
                  </h2>
                  <span className="rounded-md bg-[#ece9e2] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#5e5b55]">
                    {notifications.length}
                  </span>
                </div>

                {notifications.length === 0 ? (
                  <div className="rounded-lg bg-[#f2efe8] p-4 text-center">
                    <CheckCircle2 size={20} className="mx-auto mb-1.5 text-[#1b6b50]" aria-hidden="true" />
                    <p className="text-xs font-medium text-[#5e5b55]">
                      All caught up. No pending actions.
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
                          className="flex w-full items-start gap-2.5 rounded-lg border border-[#e6e1d7] bg-[#f7f5f0] p-2.5 text-left transition hover:border-[#bfb8aa] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
                        >
                          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#fbede7] text-[#c85a2b]">
                            {item.type === 'friend' ? (
                              <UserPlus size={14} aria-hidden="true" />
                            ) : (
                              <ArrowRight size={14} aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#171716]">{item.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-[#78736a]">{item.detail}</p>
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
            <Button type="button" variant="accent" onClick={onAdd} className="hidden sm:inline-flex">
              <Plus size={16} aria-hidden="true" /> Add expense
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
