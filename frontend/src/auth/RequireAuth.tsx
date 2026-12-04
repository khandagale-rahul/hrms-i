import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './context'

// Renders the child routes for a logged-in user; otherwise sends them to
// /login and remembers where they were going.
export function RequireAuth() {
  const { user, loading, sessionCheckFailed } = useAuth()
  const location = useLocation()

  if (loading) return <p role="status">Loading…</p>
  if (user) return <Outlet />
  if (sessionCheckFailed) {
    return <p role="alert">Could not check your login. Reload the page to try again.</p>
  }

  const from = location.pathname + location.search + location.hash
  return <Navigate to="/login" replace state={{ from }} />
}
