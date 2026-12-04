import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, onUnauthorized } from '../api/client'
import * as session from '../api/session'
import { AuthContext, type Auth } from './context'

// Asks the API who is logged in once on load, then tracks login and logout.
// Any later 401 means the session has ended: the user is cleared and RequireAuth sends them to login.
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<session.CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false)

  const endSession = useCallback(() => {
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  useEffect(() => onUnauthorized(endSession), [endSession])

  useEffect(() => {
    let cancelled = false

    session
      .fetchSession()
      .then((current) => {
        if (!cancelled) setUser(current)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        // 401 just means "not logged in"; anything else is a server or network problem.
        if (!isUnauthorized(error)) setSessionCheckFailed(true)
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
    setSessionCheckFailed(false)
  }, [])

  const logout = useCallback(async () => {
    try {
      await session.logout()
    } catch (error) {
      // 401: the session had already ended, so the user is logged out anyway.
      if (!isUnauthorized(error)) throw error
    }
    endSession()
  }, [endSession])

  const value = useMemo<Auth>(
    () => ({ user, loading, sessionCheckFailed, login, logout }),
    [user, loading, sessionCheckFailed, login, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}
