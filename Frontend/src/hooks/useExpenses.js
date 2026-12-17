import { useEffect, useMemo, useState, useCallback } from 'react'
import * as expenseService from '../services/expenseService'

export function useExpenses(user) {
  const [expenses, setExpenses] = useState([])
  const [groups, setGroups] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [serverBalances, setServerBalances] = useState([])

  const loadData = useCallback(async (params = {}) => {
    if (!user || !user.id) return
    setLoading(true)
    setError(null)
    try {
      const [fetchedExpenses, fetchedGroups, fetchedUsers, fetchedBalances] = await Promise.all([
        expenseService.getExpenses(params), expenseService.getGroups(), expenseService.getUsers(), expenseService.getBalances(),
      ])
      setExpenses(fetchedExpenses?.items || fetchedExpenses || [])
      setGroups(fetchedGroups || [])
      setUsers(fetchedUsers || [])
      setServerBalances(fetchedBalances || [])
    } catch (err) {
      setError(err.message || 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    // Loading is an external request initiated by this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
  }, [loadData])

  const addExpense = async (expensePayload) => {
    try {
      const created = await expenseService.createExpense(expensePayload)
      setExpenses((prev) => [created, ...prev])
      await loadData()
      return { success: true, expense: created }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create expense'
      console.error('Error adding expense:', msg)
      throw new Error(msg, { cause: err })
    }
  }

  const addGroup = async (groupPayload) => {
    try {
      const created = await expenseService.createGroup(groupPayload)
      setGroups((prev) => [...prev, created])
      return { success: true, group: created }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create group'
      console.error('Error creating group:', msg)
      throw new Error(msg, { cause: err })
    }
  }

  const updateGroup = async (id, payload) => {
    const updated = await expenseService.updateGroup(id, payload)
    setGroups((prev) => prev.map((group) => group.id === id ? updated : group))
    return updated
  }

  const deleteGroup = async (id) => {
    await expenseService.deleteGroup(id)
    setGroups((prev) => prev.filter((group) => group.id !== id))
    await loadData()
  }

  const settle = async (payload) => {
    const result = await expenseService.recordManualSettlement(payload)
    await loadData()
    return result
  }

  const updateExpense = async (id, payload) => {
    const updated = await expenseService.updateExpense(id, payload)
    setExpenses((prev) => prev.map((item) => item.id === id ? updated : item))
    await loadData()
    return updated
  }

  const deleteExpense = async (id) => {
    await expenseService.deleteExpense(id)
    setExpenses((prev) => prev.filter((item) => item.id !== id))
    await loadData()
  }

  const balances = useMemo(() => {
    const totals = {}
    serverBalances.forEach(({ from_user, to_user, amount }) => {
      const value = Number(amount)
      totals[String(from_user)] = (totals[String(from_user)] || 0) - value
      totals[String(to_user)] = (totals[String(to_user)] || 0) + value
    })
    return totals
  }, [serverBalances])
const transfers = useMemo(
  () =>
    serverBalances.map((b) => ({
      from: b.from_user,
      to: b.to_user,
      amount: Number(b.amount),
      group_id: b.group_id,
    })),
  [serverBalances]
)
  const myId = String(user?.id || 'you')
  const userBalance = balances[myId] !== undefined ? balances[myId] : 0
  const owed = Math.max(0, userBalance)
  const owe = Math.max(0, -userBalance)

  return {
    expenses,
    groups,
    users,
    loading,
    error,
    addExpense,
    addGroup,
    updateGroup,
    deleteGroup,
    settle,
    updateExpense,
    deleteExpense,
    loadData,
    balances,
    transfers,
    owed,
    owe,
    total: owed - owe,
  }
}
