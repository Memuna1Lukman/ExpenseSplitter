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
      className="arch-card rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#ece9e2] pb-3.5">
        <div>
          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#78736a]">
            05 / Spaces
          </p>
          <h2 className="mt-0.5 font-['Space_Grotesk'] text-base font-bold tracking-tight text-[#171716]">
            Active groups
          </h2>
        </div>

        {onViewAll && groups.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-2.5 py-1 text-xs font-semibold text-[#171716] transition hover:border-[#b9b2a4] hover:bg-[#efece6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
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
                className="flex items-center gap-3 rounded-xl border border-[#e6e1d7] bg-[#f7f5f0] p-3 transition hover:border-[#bfb8aa] hover:bg-white"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#ece9e2] text-[#171716]">
                  <UsersRound size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#171716]">{group.name}</p>
                  <p className="truncate font-mono-num text-[11px] text-[#6e6a63]">
                    {stats.count > 0
                      ? `${stats.count} ${stats.count === 1 ? 'item' : 'items'} · $${stats.total.toFixed(2)}`
                      : group.description || 'No expenses yet'}
                  </p>
                </div>
                {onInviteGroup && (
                  <button
                    type="button"
                    aria-label={`Invite member to ${group.name}`}
                    onClick={() => onInviteGroup(group)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d6d0c4] bg-[#fcfbf9] px-2.5 py-1.5 text-xs font-semibold text-[#171716] transition hover:border-[#b9b2a4] hover:bg-[#efece6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c85a2b]"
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
        <div className="rounded-xl border border-dashed border-[#cbc5b9] bg-[#f7f5f0] p-5 text-center">
          <p className="text-xs font-semibold text-[#171716]">No groups created yet</p>
          <p className="mt-1 text-xs text-[#6e6a63]">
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
