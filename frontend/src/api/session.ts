import { deleteJson, getJson, postJson } from './client'

export type CurrentUser = { email_address: string }

export function fetchSession(): Promise<CurrentUser> {
  return getJson<CurrentUser>('/api/v1/session')
}

export function login(emailAddress: string, password: string): Promise<CurrentUser> {
  return postJson<CurrentUser>('/api/v1/session', { email_address: emailAddress, password })
}

export function logout(): Promise<void> {
  return deleteJson('/api/v1/session')
}
