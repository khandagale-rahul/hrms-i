import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as session from '../api/session'
import { AuthContext, type Auth } from './context'

// Asks the API who is logged in once on load, then tracks login and logout.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<session.CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    session
      .fetchSession()
      .then((current) => {
        if (!cancelled) setUser(current)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (emailAddress: string, password: string) => {
    setUser(await session.login(emailAddress, password))
  }, [])

  const logout = useCallback(async () => {
    await session.logout()
    setUser(null)
  }, [])

  const value = useMemo<Auth>(() => ({ user, loading, login, logout }), [user, loading, login, logout])

  return <AuthContext value={value}>{children}</AuthContext>
}
