import { describe, expect, it } from 'vitest'
import { isValidSignupPassword, normalizeUser, signupLoginFailureMessage } from './session'
import { getApiErrorMessage } from './api'
import { initialSplitValues } from './expenseEditing'
import { getSettlementScope } from './settlementScope'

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

  it('turns Pydantic validation arrays into readable signup errors', () => {
    expect(getApiErrorMessage({ response: { data: { detail: [
      { loc: ['body', 'password'], msg: 'Password must contain an uppercase letter and a number' },
    ] } } })).toBe('password: Password must contain an uppercase letter and a number')
  })

  it('explains when signup succeeded but automatic login did not', () => {
    expect(signupLoginFailureMessage).toContain('account was created')
    expect(signupLoginFailureMessage).toContain('Sign in')
  })

  it('matches the backend signup password requirements', () => {
    expect(isValidSignupPassword('short1A')).toBe(false)
    expect(isValidSignupPassword('lowercasepassword1')).toBe(false)
    expect(isValidSignupPassword('UppercaseOnly')).toBe(false)
    expect(isValidSignupPassword('GoodPass1')).toBe(true)
  })

  it('restricts a group transfer to its own group', () => {
    const scope = getSettlementScope({ group_id: 4 }, [{ id: 4, name: 'Trip' }, { id: 9, name: 'House' }])
    expect(scope.groupId).toBe('4')
    expect(scope.groups.map((group) => group.name)).toEqual(['Trip'])
  })

  it('does not offer a group scope for a direct transfer', () => {
    expect(getSettlementScope({ group_id: null }, [{ id: 4, name: 'Trip' }])).toEqual({ groupId: '', groups: [] })
  })
})
