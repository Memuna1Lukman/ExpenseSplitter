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
        color: '#dce5dd',
      }
    }
    const found = (users || []).find((u) => String(u.id) === sId)
    if (found) {
      return {
        name: found.username || found.email?.split('@')[0] || `User #${sId}`,
        initials: (found.username || found.email || 'U').slice(0, 2).toUpperCase(),
        color: '#ecd9ca',
      }
    }
    return {
      name: `User #${sId}`,
      initials: 'FR',
      color: '#dfe3e8',
    }
  }

  return (
    <section
      aria-label="Pending settlements"
      className="arch-card flex h-full flex-col justify-between rounded-2xl p-6"
    >
      <div>
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#ece9e2] pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c85a2b]">
              <Sparkles size={11} aria-hidden="true" />
              02 / Settlements
            </p>
            <h2 className="mt-1 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#171716]">
              Pending transfers
            </h2>
            <p className="mt-0.5 text-xs text-[#6e6a63]">
              Shortest path to clear open balances.
            </p>
          </div>

          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-2.5 py-1.5 text-xs font-semibold text-[#171716] transition hover:border-[#b9b2a4] hover:bg-[#efece6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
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
                  className={`flex flex-wrap items-center gap-2.5 rounded-xl border p-3 transition ${
                    userOwes
                      ? 'border-[#e9c8b9] bg-[#fbede7]/75'
                      : 'border-[#e6e1d7] bg-[#f7f5f0]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Avatar initials={from.initials} color={from.color} size="sm" />
                    <span className="truncate text-xs font-bold text-[#171716]">{from.name}</span>
                    <ArrowRight size={13} className="shrink-0 text-[#78736a]" aria-hidden="true" />
                    <Avatar initials={to.initials} color={to.color} size="sm" />
                    <span className="truncate text-xs font-bold text-[#171716]">{to.name}</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <strong
                      className={`font-mono-num text-sm font-semibold ${
                        userOwes ? 'text-[#b84b24]' : 'text-[#1b6b50]'
                      }`}
                    >
                      ${Number(transfer.amount).toFixed(2)}
                    </strong>

                    {userOwes && onSettle ? (
                      <button
                        type="button"
                        onClick={() => onSettle(transfer)}
                        className="rounded-lg bg-[#c85a2b] px-3 py-1.5 text-xs font-semibold text-[#fcfbf9] transition duration-150 hover:bg-[#b04c22] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171716] motion-reduce:transition-none"
                      >
                        Settle
                      </button>
                    ) : userIsOwed ? (
                      <span className="rounded-md bg-[#e6f2ec] px-2 py-1 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#1b6b50]">
                        Incoming
                      </span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-[#d6e4dc] bg-[#edf5f0] px-4 py-5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#d8ebe0] text-[#1b6b50]">
              <CheckCircle2 size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#171716]">All balances settled</p>
              <p className="text-xs text-[#54665c]">No pending transfers required right now.</p>
            </div>
          </div>
        )}
      </div>

      {transfers.length > 4 && (
        <p className="mt-4 border-t border-[#ece9e2] pt-3 font-mono-num text-[11px] text-[#78736a]">
          +{transfers.length - 4} more simplified {transfers.length - 4 === 1 ? 'transfer' : 'transfers'}
        </p>
      )}
    </section>
  )
}
