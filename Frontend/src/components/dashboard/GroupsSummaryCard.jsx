import { useMemo } from 'react'
import { ArrowRight, FolderPlus, UserPlus, UsersRound } from 'lucide-react'
import { Button } from '../ui/Button'

export function GroupsSummaryCard({
  groups = [],
  expenses = [],
  onViewAll,
  onCreateGroup,
  onInviteGroup,
}) {
  const groupStats = useMemo(() => {
    const map = new Map()
    expenses.forEach((expense) => {
      if (!expense.group_id) return
      const current = map.get(expense.group_id) || { count: 0, total: 0 }
      current.count += 1
      current.total += Number(expense.amount) || 0
      map.set(expense.group_id, current)
    })
    return map
  }, [expenses])

  return (
    <section
      aria-label="Group summaries"
      className="arch-card rounded-3xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#758178]">
            Spaces
          </p>
          <h2 className="mt-0.5 font-['Space_Grotesk'] text-lg font-bold tracking-tight text-[#18231c]">
            Active groups
          </h2>
          <p className="mt-0.5 text-xs text-[#6d7b72]">
            {groups.length > 0
              ? `${groups.length} shared ${groups.length === 1 ? 'group' : 'groups'}`
              : 'Organize trips, flats, or events'}
          </p>
        </div>

        {onViewAll && groups.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e2e4dc] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-semibold text-[#1e2c23] transition hover:border-[#cdd3c7] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
          >
            Manage <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {groups.length > 0 ? (
        <div className="space-y-2.5">
          {groups.slice(0, 3).map((group) => {
            const stats = groupStats.get(group.id) || { count: 0, total: 0 }
            return (
              <div
                key={group.id}
                className="flex items-center gap-3 rounded-2xl border border-[#eceee7] bg-[#fafaf7] p-3 transition hover:border-[#d5dbd0] hover:bg-white"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f4ec] text-[#1d5b3a]">
                  <UsersRound size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#18231c]">{group.name}</p>
                  <p className="truncate text-xs text-[#6d7b72]">
                    {stats.count > 0
                      ? `${stats.count} ${stats.count === 1 ? 'expense' : 'expenses'} · $${stats.total.toFixed(2)}`
                      : group.description || 'No expenses yet'}
                  </p>
                </div>
                {onInviteGroup && (
                  <button
                    type="button"
                    aria-label={`Invite member to ${group.name}`}
                    onClick={() => onInviteGroup(group)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#dfe3da] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1e2c23] transition hover:border-[#c3cabd] hover:bg-[#f5f6f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
                  >
                    <UserPlus size={13} aria-hidden="true" />
                    <span className="hidden sm:inline">Invite</span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#d7dbd1] bg-[#fafaf7] p-5 text-center">
          <p className="text-xs font-semibold text-[#3a493f]">No groups created yet</p>
          <p className="mt-1 text-xs text-[#6d7b72]">
            Create a group for roommates, dinners, or upcoming travel.
          </p>
          {onCreateGroup && (
            <Button type="button" variant="secondary" onClick={onCreateGroup} className="mt-3">
              <FolderPlus size={14} aria-hidden="true" /> New group
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
