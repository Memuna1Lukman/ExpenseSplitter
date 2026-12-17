import { useMemo } from 'react'
import { ArrowRight, UserPlus } from 'lucide-react'
import { Avatar } from '../ui/Avatar'

export function MembersSummaryCard({
  people = [],
  transfers = [],
  currentUser,
  pendingRequestsCount = 0,
  onViewAll,
}) {
  const netWithMe = useMemo(() => {
    const map = new Map()
    const myId = String(currentUser?.id || '')
    transfers.forEach((transfer) => {
      const fromId = String(transfer.from)
      const toId = String(transfer.to)
      const amt = Number(transfer.amount) || 0
      if (toId === myId) {
        map.set(fromId, (map.get(fromId) || 0) + amt)
      } else if (fromId === myId) {
        map.set(toId, (map.get(toId) || 0) - amt)
      }
    })
    return map
  }, [transfers, currentUser?.id])

  const sortedPeople = useMemo(() => {
    return [...people].sort((a, b) => {
      const balA = Math.abs(netWithMe.get(String(a.id)) || 0)
      const balB = Math.abs(netWithMe.get(String(b.id)) || 0)
      return balB - balA
    })
  }, [people, netWithMe])

  return (
    <section
      aria-label="Member balances"
      className="arch-card rounded-3xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#758178]">
            People
          </p>
          <h2 className="mt-0.5 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#18231c]">
            Member balances
          </h2>
          <p className="mt-0.5 text-xs text-[#6d7b72]">
            {people.length > 0
              ? `${people.length} ${people.length === 1 ? 'member' : 'members'} in your network`
              : 'No members connected yet'}
          </p>
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e2e4dc] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-semibold text-[#1e2c23] transition hover:border-[#cdd3c7] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
          >
            {pendingRequestsCount > 0 ? `${pendingRequestsCount} pending` : 'View all'}{' '}
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {sortedPeople.length > 0 ? (
        <div className="space-y-2.5">
          {sortedPeople.slice(0, 4).map((person) => {
            const net = netWithMe.get(String(person.id)) || 0
            const theyOweYou = net > 0.005
            const youOweThem = net < -0.005
            const initials = (person.username || person.email || 'U').slice(0, 2).toUpperCase()

            return (
              <div
                key={person.id}
                className="flex items-center gap-3 rounded-2xl border border-[#eceee7] bg-[#fafaf7] px-3.5 py-2.5"
              >
                <Avatar initials={initials} color="#f2cfb0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#18231c]">
                    {person.username || person.email}
                  </p>
                  <p className="text-xs text-[#6d7b72]">
                    {theyOweYou
                      ? 'Owes you'
                      : youOweThem
                      ? 'You owe'
                      : 'Settled up'}
                  </p>
                </div>
                <span
                  className={`tabular-nums rounded-full px-2.5 py-1 text-xs font-bold ${
                    theyOweYou
                      ? 'bg-[#e8f4ec] text-[#1e6b42]'
                      : youOweThem
                      ? 'bg-[#fcf0e8] text-[#b85823]'
                      : 'bg-[#eff1ec] text-[#5a685f]'
                  }`}
                >
                  {theyOweYou
                    ? `+$${Math.abs(net).toFixed(2)}`
                    : youOweThem
                    ? `-$${Math.abs(net).toFixed(2)}`
                    : '$0.00'}
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#d7dbd1] bg-[#fafaf7] p-5 text-center">
          <UserPlus size={18} className="mx-auto mb-2 text-[#6d7b72]" aria-hidden="true" />
          <p className="text-xs font-semibold text-[#3a493f]">No members yet</p>
          <p className="mt-1 text-xs text-[#6d7b72]">
            Add a friend by email or invite someone to a group to split costs.
          </p>
        </div>
      )}
    </section>
  )
}
