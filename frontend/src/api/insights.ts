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

export type NamedRef = { id: number; name: string }
export type CountryRef = { id: number; name: string; currency: string }

export type CountryPay = {
  country: CountryRef
  headcount: number
  small_group: boolean
  usd_rate: string
  rate_date: string
  usd: PayFigures
}

/** Every country with someone active in the group, highest USD median first. */
export type CountryComparison = {
  job_title: NamedRef | null
  countries: CountryPay[]
}

export function fetchCountryComparison(jobTitleId?: string): Promise<CountryComparison> {
  const query = jobTitleId ? `?${new URLSearchParams({ job_title_id: jobTitleId })}` : ''
  return getJson<CountryComparison>(`/api/v1/insights/country_comparison${query}`)
}

/** Annual salary cost of active employees. Each total is rounded on its own, from exact sums. */
export type CostBreakdown = {
  headcount: number
  usd_total: string | null
  by_country: {
    country: CountryRef
    usd_rate: string
    rate_date: string
    headcount: number
    local_total: string
    usd_total: string
  }[]
  by_department: { department: NamedRef; headcount: number; usd_total: string }[]
}

export function fetchCostBreakdown(): Promise<CostBreakdown> {
  return getJson<CostBreakdown>('/api/v1/insights/cost_breakdown')
}
