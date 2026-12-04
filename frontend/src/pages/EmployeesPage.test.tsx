import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { buildEmployee, employeesPage } from '../test/fixtures'
import { renderWithProviders } from '../test/render'
import { stubApi } from '../test/stubApi'
import { EmployeesPage } from './EmployeesPage'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function renderPage(route = '/employees') {
  return renderWithProviders(
    <Routes>
      <Route
        path="/employees"
        element={
          <>
            <EmployeesPage />
            <LocationProbe />
          </>
        }
      />
    </Routes>,
    { route },
  )
}

describe('EmployeesPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lists employees with their details and salary in local currency', async () => {
    stubApi({
      'GET /api/v1/employees?page=1': employeesPage([
        buildEmployee({ full_name: 'Thomas Walker', employee_code: 'EMP-00001' }),
        buildEmployee({
          full_name: 'Haruto Sato',
          job_title: 'Staff Engineer',
          country: { code: 'JP', name: 'Japan' },
          currency: 'JPY',
          current_salary: '10580000.00',
          status: 'left',
          left_on: '2025-06-30',
        }),
      ]),
    })

    renderPage()

    const rows = await screen.findAllByRole('row')
    expect(within(rows[1]).getByText('EMP-00001')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Thomas Walker')).toBeInTheDocument()
    expect(within(rows[1]).getByText('£54,000.00')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Active')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Japan')).toBeInTheDocument()
    expect(within(rows[2]).getByText('¥10,580,000')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Left')).toBeInTheDocument()
  })

  it('shows the total and the current page', async () => {
    stubApi({
      'GET /api/v1/employees?page=1': employeesPage([buildEmployee()], { total_count: 10000, total_pages: 400 }),
    })

    renderPage()

    expect(await screen.findByText('10,000 employees · Page 1 of 400')).toBeInTheDocument()
  })

  it('opens the page given in the URL', async () => {
    stubApi({
      'GET /api/v1/employees?page=3': employeesPage([buildEmployee({ full_name: 'On page three' })], {
        page: 3,
        total_count: 60,
        total_pages: 3,
      }),
    })

    renderPage('/employees?page=3')

    expect(await screen.findByText('On page three')).toBeInTheDocument()
  })

  it('goes to the next page and puts it in the URL', async () => {
    stubApi({
      'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'First page' })], {
        total_count: 30,
        total_pages: 2,
      }),
      'GET /api/v1/employees?page=2': employeesPage([buildEmployee({ full_name: 'Second page' })], {
        page: 2,
        total_count: 30,
        total_pages: 2,
      }),
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Next page' }))

    expect(await screen.findByText('Second page')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/employees?page=2')
  })

  it('shows a loading state', () => {
    stubApi({ 'GET /api/v1/employees?page=1': () => new Promise<Response>(() => {}) })

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Loading employees')
  })

  it('shows the error from the server', async () => {
    stubApi({
      'GET /api/v1/employees?page=1': () => Response.json({ error: 'Something went wrong' }, { status: 500 }),
    })

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  })

  it('offers the pages when the page in the URL is past the last one', async () => {
    stubApi({
      'GET /api/v1/employees?page=999': employeesPage([], { page: 999, total_count: 30, total_pages: 2 }),
    })

    renderPage('/employees?page=999')

    expect(await screen.findByText('There is no page 999. The list has 2 pages.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'First page' })).toBeInTheDocument()
  })

  it('says "1 page" when the list has a single page', async () => {
    stubApi({
      'GET /api/v1/employees?page=5': employeesPage([], { page: 5, total_count: 3, total_pages: 1 }),
    })

    renderPage('/employees?page=5')

    expect(await screen.findByText('There is no page 5. The list has 1 page.')).toBeInTheDocument()
  })

  it('treats a malformed page in the URL as page 1', async () => {
    stubApi({ 'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'Page one' })]) })

    renderPage('/employees?page=1e3')

    expect(await screen.findByText('Page one')).toBeInTheDocument()
  })

  it('hides the previous page when the next one fails to load', async () => {
    stubApi({
      'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'First page' })], {
        total_count: 30,
        total_pages: 2,
      }),
      'GET /api/v1/employees?page=2': () => Response.json({ error: 'Something went wrong' }, { status: 500 }),
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Next page' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.queryByText('First page')).not.toBeInTheDocument()
  })

  it('says when there are no employees', async () => {
    stubApi({ 'GET /api/v1/employees?page=1': employeesPage([], { total_count: 0 }) })

    renderPage()

    expect(await screen.findByText('No employees found')).toBeInTheDocument()
  })
})
