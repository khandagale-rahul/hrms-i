import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { costBreakdown, countryComparison, countryPay, payDistribution, referenceData } from '../test/fixtures'
import { renderWithProviders } from '../test/render'
import { stubApi } from '../test/stubApi'
import { InsightsPage } from './InsightsPage'

const india = 'GET /api/v1/insights/pay_distribution?country_id=1'
const comparison = 'GET /api/v1/insights/country_comparison'
const cost = 'GET /api/v1/insights/cost_breakdown'

function SearchProbe() {
  return <div data-testid="search">{useLocation().search}</div>
}

function stubPage(routes: Parameters<typeof stubApi>[0] = {}) {
  return stubApi({ 'GET /api/v1/reference_data': referenceData(), ...routes })
}

function renderPage(route = '/insights') {
  return renderWithProviders(
    <Routes>
      <Route
        path="/insights"
        element={
          <>
            <InsightsPage />
            <SearchProbe />
          </>
        }
      />
    </Routes>,
    { route },
  )
}

function row(name: string, table?: string) {
  return within(screen.getByRole('table', { name: table })).getByRole('row', { name: new RegExp(`^${name}`) })
}

describe('InsightsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('asks for a country before loading any figures', async () => {
    const fetch = stubPage()

    renderPage()

    expect(await screen.findByText('Pick a country to see what it pays.')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('shows the figures in local currency and USD, with the headcount and rate', async () => {
    stubPage({ [india]: payDistribution() })

    renderPage('/insights?country_id=1')

    expect(await screen.findByText('12 active employees')).toBeInTheDocument()
    expect(row('Median')).toHaveTextContent('₹1,500,000.25$17,700.00')
    expect(row('Min')).toHaveTextContent('₹1,000,000.00$11,800.00')
    expect(row('Max')).toHaveTextContent('₹2,000,000.50$23,600.01')
    expect(screen.getByText('1 INR = 0.0118 USD, rate of 1 December 2026')).toBeInTheDocument()
  })

  it('puts the picked country and job title in the URL and loads their figures', async () => {
    const user = userEvent.setup()
    stubPage({
      [india]: payDistribution(),
      [`${india}&job_title_id=5`]: payDistribution({
        job_title: { id: 5, name: 'Software Engineer' },
        headcount: 7,
      }),
    })
    renderPage()

    await user.click(await screen.findByRole('combobox', { name: 'Country' }))
    await user.click(await screen.findByRole('option', { name: 'India' }))
    await user.click(screen.getByRole('combobox', { name: 'Job title' }))
    await user.click(await screen.findByRole('option', { name: 'Software Engineer' }))

    expect(await screen.findByText('7 active employees')).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('?country_id=1&job_title_id=5')
  })

  it('warns that a small group is read with care', async () => {
    stubPage({ [india]: payDistribution({ headcount: 3, small_group: true }) })

    renderPage('/insights?country_id=1')

    expect(await screen.findByRole('note')).toHaveTextContent('Only 3 employees: read these figures with care.')
  })

  it('says so when nobody matches', async () => {
    const empty = { min: null, p25: null, median: null, average: null, p75: null, max: null }
    stubPage({ [india]: payDistribution({ headcount: 0, local: empty, usd: empty }) })

    renderPage('/insights?country_id=1')

    expect(await screen.findByText('No active employees match.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('says so when the countries and job titles cannot load', async () => {
    stubApi({ 'GET /api/v1/reference_data': () => new Response(null, { status: 500 }) })

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the countries and job titles')
  })

  it("shows Rails' error message", async () => {
    stubPage({ [india]: () => Response.json({ error: 'Country not found' }, { status: 404 }) })

    renderPage('/insights?country_id=1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Country not found')
  })
})

describe('InsightsPage tabs', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('opens on pay in a country', async () => {
    stubPage()

    renderPage()

    expect(await screen.findByRole('tab', { name: 'Pay in a country', selected: true })).toBeInTheDocument()
  })

  it.each(['bogus', 'toString'])('falls back to pay in a country for an unknown view (%s)', async (view) => {
    stubPage()

    renderPage(`/insights?view=${view}`)

    expect(await screen.findByRole('tab', { name: 'Pay in a country', selected: true })).toBeInTheDocument()
    expect(screen.getByText('Pick a country to see what it pays.')).toBeInTheDocument()
  })

  it('puts the tab in the URL and drops the other choices', async () => {
    const user = userEvent.setup()
    stubPage({ [india]: payDistribution(), [cost]: costBreakdown() })
    renderPage('/insights?country_id=1')

    await user.click(await screen.findByRole('tab', { name: 'Cost' }))

    expect(screen.getByTestId('search')).toHaveTextContent(/^\?view=cost$/)
    expect(await screen.findByRole('table', { name: 'Cost by country' })).toBeInTheDocument()
  })
})

describe('InsightsPage: compare countries', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows each country in USD with its headcount and rate', async () => {
    stubPage({ [comparison]: countryComparison() })

    renderPage('/insights?view=compare')

    expect(await screen.findByRole('table', { name: 'Pay by country in USD' })).toBeInTheDocument()
    expect(row('India')).toHaveTextContent(
      'India12$11,800.00$14,750.00$17,700.00$17,700.00$20,650.00$23,600.011 INR = 0.0118 USD',
    )
    expect(screen.getByText(/Rates of 1 December 2026\./)).toBeInTheDocument()
  })

  it('flags small groups', async () => {
    stubPage({ [comparison]: countryComparison({ countries: [countryPay({ headcount: 2, small_group: true })] }) })

    renderPage('/insights?view=compare')

    expect(within(await screen.findByRole('row', { name: /^India/ })).getByText('small group')).toBeInTheDocument()
  })

  it('narrows every country to the picked job title, kept in the URL', async () => {
    const user = userEvent.setup()
    stubPage({
      [comparison]: countryComparison(),
      [`${comparison}?job_title_id=5`]: countryComparison({
        job_title: { id: 5, name: 'Software Engineer' },
        countries: [countryPay({ headcount: 4 })],
      }),
    })
    renderPage('/insights?view=compare')

    await user.click(await screen.findByRole('combobox', { name: 'Job title' }))
    await user.click(await screen.findByRole('option', { name: 'Software Engineer' }))

    expect(await screen.findByRole('row', { name: /^India 4 / })).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('?view=compare&job_title_id=5')
  })

  it('says so when nobody matches', async () => {
    stubPage({ [comparison]: countryComparison({ countries: [] }) })

    renderPage('/insights?view=compare')

    expect(await screen.findByText('No active employees match.')).toBeInTheDocument()
  })

  it("shows Rails' error message", async () => {
    stubPage({ [`${comparison}?job_title_id=9`]: () => Response.json({ error: 'Job title not found' }, { status: 404 }) })

    renderPage('/insights?view=compare&job_title_id=9')

    expect(await screen.findByRole('alert')).toHaveTextContent('Job title not found')
  })
})

describe('InsightsPage: cost', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the headcount and cost by country, in local currency and USD, with the rate', async () => {
    stubPage({ [cost]: costBreakdown() })

    renderPage('/insights?view=cost')

    expect(await screen.findByText('15 active employees cost $535,400.02 a year.')).toBeInTheDocument()
    expect(row('India', 'Cost by country')).toHaveTextContent('India12₹3,000,000.50$35,400.011 INR = 0.0118 USD')
    expect(row('Total', 'Cost by country')).toHaveTextContent('Total15$535,400.02')
  })

  it('shows the headcount and cost by department in USD', async () => {
    stubPage({ [cost]: costBreakdown() })

    renderPage('/insights?view=cost')

    expect(await screen.findByRole('table', { name: 'Cost by department in USD' })).toBeInTheDocument()
    expect(row('Engineering', 'Cost by department in USD')).toHaveTextContent('Engineering10$400,000.01')
    expect(row('Total', 'Cost by department in USD')).toHaveTextContent('Total15$535,400.02')
  })

  it('says so when nobody is active', async () => {
    stubPage({ [cost]: costBreakdown({ headcount: 0, usd_total: null, by_country: [], by_department: [] }) })

    renderPage('/insights?view=cost')

    expect(await screen.findByText('No active employees.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it("shows Rails' error message", async () => {
    stubPage({ [cost]: () => Response.json({ error: 'Not found' }, { status: 404 }) })

    renderPage('/insights?view=cost')

    expect(await screen.findByRole('alert')).toHaveTextContent('Not found')
  })
})
