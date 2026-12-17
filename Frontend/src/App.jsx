import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AuthPage } from './pages/AuthPage'
import { LandingPage } from './pages/LandingPage'
import { DashboardPage } from './pages/DashboardPage'
import { InviteAcceptancePage } from './pages/InviteAcceptancePage'
import { useAuth } from './hooks/useAuth'
import './App.css'

function ProtectedWorkspace({ user, onSignOut, view }) {
  return <DashboardPage user={user} onSignOut={onSignOut} routeView={view} />
}

function AppRoutes() {
  const { user, loading, error, signIn, signUp, signOut, requestPasswordReset, resetPassword, setError } = useAuth()
  const [authMode, setAuthMode] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('mode') === 'reset' && params.get('token') ? 'reset' : 'signin'
  })
  const location = useLocation()
  const navigate = useNavigate()
  const inviteToken = new URLSearchParams(location.search).get('token')
  const resetToken = new URLSearchParams(location.search).get('token')

  useEffect(() => {
    if (user && (location.pathname === '/' || location.pathname === '/auth')) {
      navigate(inviteToken ? `/invites/accept?token=${encodeURIComponent(inviteToken)}` : '/dashboard', { replace: true })
    }
  }, [user, location.pathname, inviteToken, navigate])

  if (!user) {
    if (location.pathname === '/auth' || location.pathname === '/invites/accept') {
      return <AuthPage mode={authMode} onModeChange={setAuthMode} onSignIn={signIn} onSignUp={signUp} onForgotPassword={requestPasswordReset} onResetPassword={(password) => resetPassword(resetToken, password)} loading={loading} error={error} onClearError={() => setError(null)} invitePending={location.pathname === '/invites/accept'} />
    }
    return <LandingPage onGetStarted={() => navigate('/auth')} onSignIn={() => navigate('/auth')} />
  }

  return (
    <Routes>
      <Route path="/dashboard" element={<ProtectedWorkspace user={user} onSignOut={signOut} view="dashboard" />} />
      <Route path="/expenses" element={<ProtectedWorkspace user={user} onSignOut={signOut} view="expenses" />} />
      <Route path="/groups" element={<ProtectedWorkspace user={user} onSignOut={signOut} view="groups" />} />
      <Route path="/friends" element={<ProtectedWorkspace user={user} onSignOut={signOut} view="friends" />} />
      <Route path="/settlements" element={<ProtectedWorkspace user={user} onSignOut={signOut} view="settlements" />} />
      <Route path="/invites/accept" element={<InviteAcceptancePage token={inviteToken} onContinue={() => navigate('/groups', { replace: true })} />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>
}
