import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { Avatar } from '../ui/Avatar'

export function DebtSimplificationCard({
  transfers = [],
  users = [],
  currentUser,
  onSettle,
  onViewHistory,
}) {
  const getUserInfo = (id) => {
    const sId = String(id)
    if (sId === 'you' || sId === String(currentUser?.id)) {
      return {
        name: 'You',
        initials: currentUser?.initials || 'ME',
        color: '#cfe4d3',
      }
    }
    const found = (users || []).find((u) => String(u.id) === sId)
    if (found) {
      return {
        name: found.username || found.email?.split('@')[0] || `User #${sId}`,
        initials: (found.username || found.email || 'U').slice(0, 2).toUpperCase(),
        color: '#f2cfb0',
      }
    }
    return {
      name: `User #${sId}`,
      initials: 'FR',
      color: '#cfdbe6',
    }
  }

  return (
    <section
      aria-label="Pending settlements"
      className="arch-card rounded-3xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1d5b3a]">
            <Sparkles size={12} aria-hidden="true" />
            Pending settlements
          </p>
          <h2 className="mt-1 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#18231c]">
            Simplified transfers
          </h2>
          <p className="mt-0.5 text-xs text-[#6d7b72]">
            Shortest path to settle open balances.
          </p>
        </div>

        {onViewHistory && (
          <button
            type="button"
            onClick={onViewHistory}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e2e4dc] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-semibold text-[#1e2c23] transition hover:border-[#cdd3c7] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
          >
            History <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {transfers && transfers.length > 0 ? (
        <div className="space-y-2.5">
          {transfers.slice(0, 4).map((transfer) => {
            const from = getUserInfo(transfer.from)
            const to = getUserInfo(transfer.to)
            const userOwes = String(transfer.from) === String(currentUser?.id)
            const userIsOwed = String(transfer.to) === String(currentUser?.id)

            return (
              <div
                key={`${transfer.from}-${transfer.to}`}
                className={`flex flex-wrap items-center gap-2.5 rounded-2xl border p-3 transition ${
                  userOwes
                    ? 'border-[#eed9ca] bg-[#fdf7f2]'
                    : 'border-[#e6ebe4] bg-[#fafaf7]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Avatar initials={from.initials} color={from.color} size="sm" />
                  <span className="truncate text-xs font-bold text-[#18231c]">{from.name}</span>
                  <ArrowRight size={13} className="shrink-0 text-[#7c8880]" aria-hidden="true" />
                  <Avatar initials={to.initials} color={to.color} size="sm" />
                  <span className="truncate text-xs font-bold text-[#18231c]">{to.name}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <strong
                    className={`tabular-nums text-sm font-bold ${
                      userOwes ? 'text-[#b85823]' : 'text-[#1e6b42]'
                    }`}
                  >
                    ${Number(transfer.amount).toFixed(2)}
                  </strong>

                  {userOwes && onSettle ? (
                    <button
                      type="button"
                      onClick={() => onSettle(transfer)}
                      className="rounded-xl bg-[#14231a] px-3 py-1.5 text-xs font-semibold text-[#f7f8f4] transition duration-150 hover:bg-[#1e3528] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a] motion-reduce:transition-none"
                    >
                      Settle up
                    </button>
                  ) : userIsOwed ? (
                    <span className="rounded-full bg-[#e8f4ec] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1e6b42]">
                      Incoming
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-[#dce8de] bg-[#f3f9f4] px-4 py-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e1f1e4] text-[#1e6b42]">
            <CheckCircle2 size={18} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#1c3525]">All balances settled</p>
            <p className="text-xs text-[#546e5d]">No pending transfers needed right now.</p>
          </div>
        </div>
      )}
    </section>
  )
}
