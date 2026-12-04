import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { buildEmployee, employeesPage, referenceData } from './test/fixtures'
import { renderWithProviders } from './test/render'
import { stubApi, unauthorized } from './test/stubApi'

const hr = { email_address: 'hr@example.com' }

const employees = employeesPage([buildEmployee({ full_name: 'Thomas Walker' })])

function renderApp(path = '/') {
  return renderWithProviders(<App />, { route: path })
}

async function fillInLogin(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText(/^Email/), email)
  await user.type(screen.getByLabelText(/^Password/), password)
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

    it('shows a server error instead of the login page when the session check fails', async () => {
      stubApi({ 'GET /api/v1/session': () => new Response(null, { status: 500 }) })

      renderApp('/')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your login')
      expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()
    })

    it('recovers when the user logs in after a failed session check', async () => {
      stubApi({
        'GET /api/v1/session': () => new Response(null, { status: 500 }),
        'POST /api/v1/session': () => Response.json(hr, { status: 201 }),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
      })
      renderApp('/login')

      await fillInLogin('hr@example.com', 's3cret')

      expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
      expect(screen.queryByText(/Could not check your login/)).not.toBeInTheDocument()
    })

    it('logs in and shows the app shell', async () => {
      const fetchSpy = stubApi({
        'GET /api/v1/session': unauthorized,
        'POST /api/v1/session': () => Response.json(hr, { status: 201 }),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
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
    it('shows the app shell and the employee list', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
      })

      renderApp('/')

      expect(await screen.findByText('hr@example.com')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Salary Management' })).toBeInTheDocument()
      expect(await screen.findByText('Thomas Walker')).toBeInTheDocument()
    })

    it('moves between the employee list and insights from the header', async () => {
      const user = userEvent.setup()
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
      })
      renderApp('/employees')

      await user.click(await screen.findByRole('link', { name: 'Insights' }))
      expect(await screen.findByRole('heading', { name: 'Pay in a country' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Insights' })).toHaveAttribute('aria-current', 'page')

      await user.click(screen.getByRole('link', { name: 'Employees' }))
      expect(await screen.findByText('Thomas Walker')).toBeInTheDocument()
    })

    it('returns to the login page when the session ends while the app is open', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': unauthorized,
        'GET /api/v1/reference_data': referenceData(),
      })

      renderApp('/employees')

      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })

    it('redirects away from the login page', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
      })

      renderApp('/login')

      expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    })

    it('logs out and returns to the login page', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
        'DELETE /api/v1/session': () => new Response(null, { status: 204 }),
      })
      renderApp('/')

      await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })

    it('returns to the login page when the session had already ended', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
        'DELETE /api/v1/session': unauthorized,
      })
      renderApp('/')

      await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })

    it('disables the logout button while logging out', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
        'DELETE /api/v1/session': () => new Promise<Response>(() => {}),
      })
      renderApp('/')

      const button = await screen.findByRole('button', { name: 'Log out' })
      await userEvent.click(button)

      expect(button).toBeDisabled()
    })

    it('stays logged in and shows the server error when logout fails', async () => {
      stubApi({
        'GET /api/v1/session': () => Response.json(hr),
        'GET /api/v1/employees?page=1': employees,
        'GET /api/v1/reference_data': referenceData(),
        'DELETE /api/v1/session': () =>
          Response.json({ error: 'Something went wrong' }, { status: 500 }),
      })
      renderApp('/')

      await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
      expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
    })
  })
})
