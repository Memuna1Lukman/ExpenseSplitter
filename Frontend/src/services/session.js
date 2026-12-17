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
