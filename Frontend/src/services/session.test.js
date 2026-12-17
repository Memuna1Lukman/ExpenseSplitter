import { describe, expect, it } from 'vitest'
import { normalizeUser } from './session'
import { initialSplitValues } from './expenseEditing'

describe('session and expense edit helpers', () => {
  it('restores a stable frontend user shape from the backend profile', () => {
    expect(normalizeUser({ id: 7, username: 'Ada Lovelace', email: 'ada@example.com' })).toEqual({
      id: 7,
      name: 'Ada Lovelace',
      username: 'Ada Lovelace',
      email: 'ada@example.com',
      initials: 'AL',
    })
  })

  it('converts stored percentage split cents back to editable percentages', () => {
    const values = initialSplitValues({
      amount: '10.00',
      split_type: 'percentage',
      splits: [
        { user_id: 1, amount_owed: '3.33' },
        { user_id: 2, amount_owed: '6.67' },
      ],
    })
    expect(values[1]).toBeCloseTo(33.3)
    expect(values[2]).toBeCloseTo(66.7)
    expect(values[1] + values[2]).toBeCloseTo(100)
  })
})
