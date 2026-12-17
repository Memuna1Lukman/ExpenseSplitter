export function initialSplitValues(expense) {
  const splits = expense?.splits || []
  if (expense?.split_type !== 'percentage') {
    return Object.fromEntries(splits.map((split) => [split.user_id, split.amount_owed]))
  }
  const values = {}
  splits.forEach((split, index) => {
    values[split.user_id] = index === splits.length - 1
      ? 100 - splits.slice(0, -1).reduce((sum, item) => sum + (Number(item.amount_owed) / Number(expense.amount) * 100), 0)
      : Number(split.amount_owed) / Number(expense.amount) * 100
  })
  return values
}
