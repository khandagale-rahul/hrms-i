import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { payDistribution, referenceData } from '../test/fixtures'
import { renderWithProviders } from '../test/render'
import { stubApi } from '../test/stubApi'
import { InsightsPage } from './InsightsPage'

const india = 'GET /api/v1/insights/pay_distribution?country_id=1'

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

function row(name: string) {
  return within(screen.getByRole('table')).getByRole('row', { name: new RegExp(`^${name}`) })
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
