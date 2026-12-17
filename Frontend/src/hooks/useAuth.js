import { useState, useEffect } from 'react'
import * as authService from '../services/authService'

function getInitials(name) {
  if (!name) return '??'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

export function useAuth() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('splitwise_user') || 'null')
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  // Validate the browser's cached profile; later 401 responses clear it.
  useEffect(() => {
    if (user) {
      authService.getCsrf()
        .then(() => authService.getMe())
        .then((userData) => {
          const formatted = {
            id: userData.id,
            name: userData.username,
            username: userData.username,
            email: userData.email,
            initials: getInitials(userData.username),
          }
          localStorage.setItem('splitwise_user', JSON.stringify(formatted))
          setUser((current) => current?.id === formatted.id && current?.email === formatted.email && current?.username === formatted.username ? current : formatted)
        })
        .catch(() => {
          localStorage.removeItem('splitwise_user')
          setUser(null)
        })
    }
  }, [user])

  useEffect(() => {
    const expire = () => {
      localStorage.removeItem('splitwise_user')
      setUser(null)
      setError('Your session expired. Please sign in again.')
    }
    window.addEventListener('auth:expired', expire)
    return () => window.removeEventListener('auth:expired', expire)
  }, [])

  const signIn = async ({ email, password }) => {
    setLoading(true)
    setError(null)
    try {
      const data = await authService.login(email, password)
      const userData = data.user || { email, username: email.split('@')[0] }
      const formatted = {
        id: userData.id,
        name: userData.username,
        username: userData.username,
        email: userData.email,
        initials: getInitials(userData.username),
      }
      localStorage.setItem('splitwise_user', JSON.stringify(formatted))
      setUser(formatted)
      return { success: true }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to sign in. Please check your credentials.'
      setError(msg)
      return { success: false, error: msg }
    } finally {
      setLoading(false)
    }
  }

  const signUp = async ({ name, email, password }) => {
    setLoading(true)
    setError(null)
    try {
      await authService.signup(name, email, password)
      // Auto login after sign up
      const data = await authService.login(email, password)
      const userData = data.user || { email, username: name }
      const formatted = {
        id: userData.id,
        name: userData.username,
        username: userData.username,
        email: userData.email,
        initials: getInitials(userData.username),
      }
      localStorage.setItem('splitwise_user', JSON.stringify(formatted))
      setUser(formatted)
      return { success: true }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create account. Please try again.'
      setError(msg)
      return { success: false, error: msg }
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    await authService.logout()
    localStorage.removeItem('splitwise_user')
    localStorage.removeItem('splitwise_expenses')
    setUser(null)
  }

  return { user, loading, error, signIn, signUp, signOut, setError }
}
