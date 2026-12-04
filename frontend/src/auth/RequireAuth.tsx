import { Navigate, Outlet, useLocation } from 'react-router'
import { Alert, Container } from '@mantine/core'
import { LoadingScreen } from '../components/LoadingScreen'
import { useAuth } from './context'

// Renders the child routes for a logged-in user; otherwise sends them to
// /login and remembers where they were going.
export function RequireAuth() {
  const { user, loading, sessionCheckFailed } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (user) return <Outlet />
  if (sessionCheckFailed) {
    return (
      <Container size={420} py={64}>
        <Alert color="red">Could not check your login. Reload the page to try again.</Alert>
      </Container>
    )
  }

  const from = location.pathname + location.search + location.hash
  return <Navigate to="/login" replace state={{ from }} />
}
