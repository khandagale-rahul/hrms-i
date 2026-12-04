import { render, screen } from '@testing-library/react'
import App from './App'

function stubFetch(response: Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockReturnValue(response)
}

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the app title', async () => {
    stubFetch(Promise.resolve(Response.json({ status: 'ok' })))

    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Salary Management' }),
    ).toBeInTheDocument()
    await screen.findByText('API: ok')
  })

  it('shows the API as ok when the health check succeeds', async () => {
    const fetchSpy = stubFetch(Promise.resolve(Response.json({ status: 'ok' })))

    render(<App />)

    expect(await screen.findByText('API: ok')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/health', expect.anything())
  })

  it('shows the API as unavailable when the server returns an error', async () => {
    stubFetch(Promise.resolve(new Response(null, { status: 500 })))

    render(<App />)

    expect(await screen.findByText('API: unavailable')).toBeInTheDocument()
  })

  it('shows the API as unavailable when the request fails', async () => {
    stubFetch(Promise.reject(new TypeError('Failed to fetch')))

    render(<App />)

    expect(await screen.findByText('API: unavailable')).toBeInTheDocument()
  })
})
