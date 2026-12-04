import { createContext, useContext } from 'react'
import type { CurrentUser } from '../api/session'

export type Auth = {
  user: CurrentUser | null
  loading: boolean
  /** The first session check failed for a reason other than "not logged in". */
  sessionCheckFailed: boolean
  login: (emailAddress: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}
