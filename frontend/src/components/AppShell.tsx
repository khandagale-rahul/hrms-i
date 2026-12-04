import { Outlet } from 'react-router'
import { useAuth } from '../auth/context'

// Layout for logged-in pages: header with the user and a logout button.
export function AppShell() {
  const { user, logout } = useAuth()

  return (
    <>
      <header className="app-header">
        <h1>Salary Management</h1>
        <span>{user?.email_address}</span>
        <button type="button" onClick={() => void logout()}>
          Log out
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
