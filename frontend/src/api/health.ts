import { getJson } from './client'

export type Health = { status: string }

export function fetchHealth(): Promise<Health> {
  return getJson<Health>('/api/v1/health')
}
