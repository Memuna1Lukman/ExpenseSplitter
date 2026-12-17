export function getSettlementScope(transfer, groups = []) {
  if (transfer?.group_id == null) return { groupId: '', groups: [] }

  const group = groups.find((candidate) => String(candidate.id) === String(transfer.group_id))
  return {
    groupId: String(transfer.group_id),
    groups: group ? [group] : [],
  }
}
