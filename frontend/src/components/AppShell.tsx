import { useState } from 'react'
import { Outlet } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/context'

// Layout for logged-in pages: header with the user and a logout button.
export function AppShell() {
  const { user, logout } = useAuth()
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
      <header className="app-header">
        <h1>Salary Management</h1>
        {logoutError && <span role="alert">{logoutError}</span>}
        <span>{user?.email_address}</span>
        <button type="button" onClick={handleLogout} disabled={loggingOut}>
          Log out
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
