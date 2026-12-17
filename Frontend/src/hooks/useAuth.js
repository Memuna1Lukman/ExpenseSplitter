import { useState, useEffect } from 'react'
import * as authService from '../services/authService'
import { normalizeUser, signupLoginFailureMessage } from '../services/session'
import { getApiErrorMessage } from '../services/api'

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
  // Validate the browser's cached profile. The API interceptor emits the
  // single auth:expired event for 401 responses; other failures are transient
  // and must not sign the user out.
  useEffect(() => {
    if (user) {
      authService.getCsrf()
        .then(() => authService.getMe())
        .then((userData) => {
          const formatted = normalizeUser(userData)
          localStorage.setItem('splitwise_user', JSON.stringify(formatted))
          setUser((current) => current?.id === formatted.id && current?.email === formatted.email && current?.username === formatted.username ? current : formatted)
        })
        .catch((requestError) => {
          if (requestError.response?.status === 401) return
          // Keep the cached user during network/5xx failures. The dashboard can
          // retry once the API is reachable again.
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
      const formatted = normalizeUser(userData)
      localStorage.setItem('splitwise_user', JSON.stringify(formatted))
      setUser(formatted)
      return { success: true }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to sign in. Please check your credentials.')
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
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not create your account.')
      setError(msg)
      setLoading(false)
      return { success: false, error: msg }
    }

    try {
      const data = await authService.login(email, password)
      const userData = data.user || { email, username: name }
      const formatted = normalizeUser(userData)
      localStorage.setItem('splitwise_user', JSON.stringify(formatted))
      setUser(formatted)
      return { success: true }
    } catch {
      setError(signupLoginFailureMessage)
      return { success: false, accountCreated: true, error: signupLoginFailureMessage }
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

  const requestPasswordReset = async (email) => {
    setError(null)
    try {
      const result = await authService.requestPasswordReset(email)
      setError(result.message)
      return result
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not request a password reset.')
      setError(msg)
      return { success: false, error: msg }
    }
  }
  const resetPassword = async (token, password) => {
    setError(null)
    try {
      const result = await authService.resetPassword(token, password)
      setError(result.message)
      return result
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not reset your password.')
      setError(msg)
      return { success: false, error: msg }
    }
  }

  return { user, loading, error, signIn, signUp, signOut, requestPasswordReset, resetPassword, setError }
}
