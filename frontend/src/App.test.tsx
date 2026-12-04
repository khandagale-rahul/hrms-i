import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from './App'
import { healthOk, stubApi, unauthorized } from './test/stubApi'

const hr = { email_address: 'hr@example.com' }

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

async function fillInLogin(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('when logged out', () => {
    it('sends the user to the login page', async () => {
      stubApi({ 'GET /api/v1/session': unauthorized })

      renderApp('/')

      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
    })

    it('logs in and shows the app shell', async () => {
      const fetchSpy = stubApi({
        'GET /api/v1/session': unauthorized,
        'POST /api/v1/session': () => Response.json(hr, { status: 201 }),
        'GET /api/v1/health': healthOk,
      })
      renderApp('/')

      await fillInLogin('hr@example.com', 's3cret')

      expect(await screen.findByText('hr@example.com')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/session',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email_address: 'hr@example.com', password: 's3cret' }),
        }),
      )
    })

    it('shows the error from the server when login fails', async () => {
      stubApi({
        'GET /api/v1/session': unauthorized,
        'POST /api/v1/session': () =>
          Response.json({ error: 'Invalid email or password' }, { status: 401 }),
      })
      renderApp('/')

      await fillInLogin('hr@example.com', 'wrong')

      expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
      expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })
  })

  describe('when logged in', () => {
    it('shows the app shell with the user and API status', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/health': healthOk,
      })

      renderApp('/')

      expect(await screen.findByText('hr@example.com')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Salary Management' })).toBeInTheDocument()
      expect(await screen.findByText('API: ok')).toBeInTheDocument()
    })

    it('redirects away from the login page', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/health': healthOk,
      })

      renderApp('/login')

      expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    })

    it('logs out and returns to the login page', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/health': healthOk,
        'DELETE /api/v1/session': () => new Response(null, { status: 204 }),
      })
      renderApp('/')

      await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })

    it('shows the API as unavailable when the health check fails', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/health': () => new Response(null, { status: 500 }),
      })

      renderApp('/')

      expect(await screen.findByText('API: unavailable')).toBeInTheDocument()
    })
  })
})
