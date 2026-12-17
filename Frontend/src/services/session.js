export function normalizeUser(user) {
  const username = user?.username || user?.email?.split('@')[0] || ''
  const parts = username.trim().split(/\s+/).filter(Boolean)
  const initials = parts.length > 1
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : username.slice(0, 2).toUpperCase()
  return {
    id: user?.id,
    name: username,
    username,
    email: user?.email,
    initials,
  }
}

export const signupLoginFailureMessage = 'Your account was created, but automatic sign-in failed. Please switch to Sign in and use your new credentials.'

export function isValidSignupPassword(password) {
  return password.length >= 8 && /[A-Z]/.test(password) && /\d/.test(password)
}
