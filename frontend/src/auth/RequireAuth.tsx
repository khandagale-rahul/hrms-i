import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './context'

// Renders the child routes for a logged-in user; otherwise sends them to
// /login and remembers where they were going.
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p role="status">Loading…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  return <Outlet />
}
