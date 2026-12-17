import { describe, expect, it } from 'vitest'
import { simplifyDebts } from './debtSimplificationService'

describe('simplifyDebts', () => {
  it('cancels cycles and returns no transfer for a balanced graph', () => {
    expect(simplifyDebts({ 1: 0, 2: 0, 3: 0 })).toEqual([])
  })

  it('matches debtors and creditors with cent precision', () => {
    const result = simplifyDebts({ 1: -10.01, 2: 7.01, 3: 3 })
    expect(result).toEqual([
      { from: '1', to: '2', amount: 7.01 },
      { from: '1', to: '3', amount: 3 },
    ])
  })
})
