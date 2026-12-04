import { Anchor, Button, Container, Group, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/context'
import { ErrorBoundary } from './ErrorBoundary'

// Layout for logged-in pages: header with the user and a logout button.
export function AppShell() {
  const { user, logout } = useAuth()
  const { pathname, search } = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError(null)
    try {
      await logout()
    } catch (e) {
      setLogoutError(e instanceof ApiError ? e.message : 'Could not log out. Try again.')
      setLoggingOut(false)
    }
  }

  return (
    <>
      <Group component="header" justify="space-between" px="lg" py="sm" className="app-header">
        <Group gap="lg">
          <Title order={1} size="h3">
            Salary Management
          </Title>
          <Group component="nav" gap="md" aria-label="Main">
            <Anchor component={NavLink} to="/employees">
              Employees
            </Anchor>
            <Anchor component={NavLink} to="/insights">
              Insights
            </Anchor>
          </Group>
        </Group>
        <Group gap="sm">
          {logoutError && (
            <Text c="red" size="sm" role="alert">
              {logoutError}
            </Text>
          )}
          <Text size="sm">{user?.email_address}</Text>
          <Button variant="default" size="xs" onClick={handleLogout} loading={loggingOut}>
            Log out
          </Button>
        </Group>
      </Group>
      <Container size="xl" py="lg" component="main">
        <ErrorBoundary resetKey={pathname + search}>
          <Outlet />
        </ErrorBoundary>
      </Container>
    </>
  )
}
