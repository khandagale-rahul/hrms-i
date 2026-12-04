import { getJson } from './client'

export type ReferenceData = {
  countries: { id: number; code: string; name: string; currency: string }[]
  departments: { id: number; name: string }[]
  job_titles: { id: number; name: string }[]
}

export function fetchReferenceData(): Promise<ReferenceData> {
  return getJson<ReferenceData>('/api/v1/reference_data')
}
