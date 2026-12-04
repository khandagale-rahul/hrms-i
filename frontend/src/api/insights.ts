import { getJson } from './client'

/** Decimal strings, e.g. "54000.50"; all null when nobody matches. */
export type PayFigures = Record<'min' | 'p25' | 'median' | 'average' | 'p75' | 'max', string | null>

export type PayDistribution = {
  country: { id: number; name: string; currency: string }
  job_title: { id: number; name: string } | null
  headcount: number
  /** Set by Rails when the group is too small to read much into. */
  small_group: boolean
  /** USD per 1 unit of the local currency, e.g. "0.0118". */
  usd_rate: string
  rate_date: string
  local: PayFigures
  usd: PayFigures
}

export function fetchPayDistribution(countryId: string, jobTitleId?: string): Promise<PayDistribution> {
  const query = new URLSearchParams({ country_id: countryId })
  if (jobTitleId) query.set('job_title_id', jobTitleId)
  return getJson<PayDistribution>(`/api/v1/insights/pay_distribution?${query}`)
}
