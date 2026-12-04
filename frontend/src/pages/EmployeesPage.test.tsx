import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { buildEmployee, employeesPage, referenceData } from '../test/fixtures'
import { renderWithProviders } from '../test/render'
import { stubApi } from '../test/stubApi'
import { EmployeesPage } from './EmployeesPage'

function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <div data-testid="location">{location.pathname + location.search}</div>
      <button onClick={() => navigate(-1)}>Browser back</button>
    </>
  )
}

// Every render also loads the filter options.
function stubPage(routes: Parameters<typeof stubApi>[0]) {
  return stubApi({ 'GET /api/v1/reference_data': referenceData(), ...routes })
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
    stubPage({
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

  it('links each name to the employee’s page, and offers to add one', async () => {
    stubPage({ 'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ id: 7, full_name: 'Thomas Walker' })]) })

    renderPage()

    expect(await screen.findByRole('link', { name: 'Thomas Walker' })).toHaveAttribute('href', '/employees/7')
    expect(screen.getByRole('link', { name: 'Add employee' })).toHaveAttribute('href', '/employees/new')
  })

  describe('Export CSV', () => {
    const listRoute = '/employees?page=2&q=ana&country_id=2&sort=name&direction=desc'
    const csvKey = 'GET /api/v1/employees.csv?q=ana&country_id=2&sort=name&direction=desc'
    const listStub = {
      'GET /api/v1/employees?page=2&q=ana&country_id=2&sort=name&direction=desc': employeesPage([buildEmployee()]),
    }
    const csvFile = () =>
      new Response('Employee code\n', { headers: { 'Content-Disposition': 'attachment; filename="employees-2026-12-04.csv"' } })

    // jsdom can't save files: record what would be saved instead.
    function captureSaves() {
      const saved: string[] = []
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv')
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        saved.push(`${this.download} ${this.href}`)
      })
      return saved
    }

    it('downloads the list with its search, filters and sort, not the page, under the server’s filename', async () => {
      stubPage({ ...listStub, [csvKey]: csvFile })
      const saved = captureSaves()
      renderPage(listRoute)

      await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))

      await vi.waitFor(() => expect(saved).toEqual(['employees-2026-12-04.csv blob:csv']))
    })

    it('shows that it is working while the file is built', async () => {
      stubPage({ ...listStub, [csvKey]: () => new Promise<Response>(() => {}) })
      renderPage(listRoute)

      await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))

      expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled()
    })

    it('shows Rails’ message and saves nothing when the export fails', async () => {
      stubPage({ ...listStub, [csvKey]: () => Response.json({ error: 'Something broke' }, { status: 500 }) })
      const saved = captureSaves()
      renderPage(listRoute)

      await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))

      expect(await screen.findByText('Something broke')).toBeInTheDocument()
      expect(saved).toEqual([])
    })
  })

  it('shows the total and the current page', async () => {
    stubPage({
      'GET /api/v1/employees?page=1': employeesPage([buildEmployee()], { total_count: 10000, total_pages: 400 }),
    })

    renderPage()

    expect(await screen.findByText('10,000 employees · Page 1 of 400')).toBeInTheDocument()
  })

  it('opens the page given in the URL', async () => {
    stubPage({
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
    stubPage({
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
    stubPage({ 'GET /api/v1/employees?page=1': () => new Promise<Response>(() => {}) })

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Loading employees')
  })

  it('shows the error from the server', async () => {
    stubPage({
      'GET /api/v1/employees?page=1': () => Response.json({ error: 'Something went wrong' }, { status: 500 }),
    })

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  })

  it('offers the pages when the page in the URL is past the last one', async () => {
    stubPage({
      'GET /api/v1/employees?page=999': employeesPage([], { page: 999, total_count: 30, total_pages: 2 }),
    })

    renderPage('/employees?page=999')

    expect(await screen.findByText('There is no page 999. The list has 2 pages.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'First page' })).toBeInTheDocument()
  })

  it('says "1 page" when the list has a single page', async () => {
    stubPage({
      'GET /api/v1/employees?page=5': employeesPage([], { page: 5, total_count: 3, total_pages: 1 }),
    })

    renderPage('/employees?page=5')

    expect(await screen.findByText('There is no page 5. The list has 1 page.')).toBeInTheDocument()
  })

  it('treats a malformed page in the URL as page 1', async () => {
    stubPage({ 'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'Page one' })]) })

    renderPage('/employees?page=1e3')

    expect(await screen.findByText('Page one')).toBeInTheDocument()
  })

  it('hides the previous page when the next one fails to load', async () => {
    stubPage({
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
    stubPage({ 'GET /api/v1/employees?page=1': employeesPage([], { total_count: 0 }) })

    renderPage()

    expect(await screen.findByText('No employees found')).toBeInTheDocument()
  })

  it('says "1 employee" when one matches', async () => {
    stubPage({ 'GET /api/v1/employees?page=1': employeesPage([buildEmployee()]) })

    renderPage()

    expect(await screen.findByText('1 employee · Page 1 of 1')).toBeInTheDocument()
  })

  describe('search, filters and sort', () => {
    it('searches once typing stops, from the first page', async () => {
      stubPage({
        'GET /api/v1/employees?page=3': employeesPage([buildEmployee()], { page: 3, total_count: 60, total_pages: 3 }),
        'GET /api/v1/employees?page=1&q=ana': employeesPage([buildEmployee({ full_name: 'Ana Lima' })]),
      })
      renderPage('/employees?page=3')

      await userEvent.type(await screen.findByLabelText('Search'), 'ana')

      expect(await screen.findByText('Ana Lima')).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees\?q=ana$/)
    })

    it('filters by country, department, job title and status', async () => {
      stubPage({
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee()]),
        'GET /api/v1/employees?page=1&country_id=1': employeesPage([buildEmployee()]),
        'GET /api/v1/employees?page=1&country_id=1&department_id=4': employeesPage([buildEmployee()]),
        'GET /api/v1/employees?page=1&country_id=1&department_id=4&job_title_id=5': employeesPage([buildEmployee()]),
        'GET /api/v1/employees?page=1&country_id=1&department_id=4&job_title_id=5&status=left': employeesPage([
          buildEmployee({ full_name: 'Filtered' }),
        ]),
      })
      renderPage()

      await pick('Country', 'India')
      await pick('Department', 'Sales')
      await pick('Job title', 'Software Engineer')
      await pick('Status', 'Left')

      expect(await screen.findByText('Filtered')).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/employees?country_id=1&department_id=4&job_title_id=5&status=left',
      )
    })

    it('sorts by a column, then reverses it', async () => {
      stubPage({
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee()]),
        'GET /api/v1/employees?page=1&sort=salary&direction=asc': employeesPage([buildEmployee({ full_name: 'Lowest' })]),
        'GET /api/v1/employees?page=1&sort=salary&direction=desc': employeesPage([buildEmployee({ full_name: 'Highest' })]),
      })
      renderPage()

      await userEvent.click(await screen.findByRole('button', { name: /Salary/ }))
      expect(await screen.findByText('Lowest')).toBeInTheDocument()
      expect(screen.getByRole('columnheader', { name: /Salary/ })).toHaveAttribute('aria-sort', 'ascending')
      expect(screen.getByText(/Salaries are sorted by their value in USD/)).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: /Salary/ }))
      expect(await screen.findByText('Highest')).toBeInTheDocument()
      expect(screen.getByRole('columnheader', { name: /Salary/ })).toHaveAttribute('aria-sort', 'descending')
      expect(screen.getByTestId('location')).toHaveTextContent('/employees?sort=salary&direction=desc')
    })

    it('opens with the search, filters and sort from the URL', async () => {
      stubPage({
        'GET /api/v1/employees?page=2&q=ana&country_id=2&sort=name&direction=desc': employeesPage(
          [buildEmployee({ full_name: 'From the URL' })],
          { page: 2, total_count: 30, total_pages: 2 },
        ),
      })

      renderPage('/employees?page=2&q=ana&country_id=2&sort=name&direction=desc')

      expect(await screen.findByText('From the URL')).toBeInTheDocument()
      expect(screen.getByLabelText('Search')).toHaveValue('ana')
      expect(await screen.findByDisplayValue('United Kingdom')).toBeInTheDocument()
      expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'descending')
    })

    it('clears the search and filters', async () => {
      stubPage({
        'GET /api/v1/employees?page=1&q=ana&status=left': employeesPage([buildEmployee({ full_name: 'Filtered' })]),
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'Everyone' })]),
      })
      renderPage('/employees?q=ana&status=left')

      await userEvent.click(await screen.findByRole('button', { name: 'Clear filters' }))

      expect(await screen.findByText('Everyone')).toBeInTheDocument()
      expect(screen.getByLabelText('Search')).toHaveValue('')
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees$/)
      expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    })

    it('updates the search box when the browser goes back', async () => {
      stubPage({
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'Everyone' })]),
        'GET /api/v1/employees?page=1&q=ana': employeesPage([buildEmployee({ full_name: 'Ana Lima' })]),
      })
      renderPage()
      await userEvent.type(await screen.findByLabelText('Search'), 'ana')
      await screen.findByText('Ana Lima')

      await userEvent.click(screen.getByRole('button', { name: 'Browser back' }))

      expect(await screen.findByText('Everyone')).toBeInTheDocument()
      expect(screen.getByLabelText('Search')).toHaveValue('')
    })

    it('drops a search still being typed when the browser goes back', async () => {
      stubPage({
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee({ full_name: 'Everyone' })]),
        'GET /api/v1/employees?page=1&q=ana': employeesPage([buildEmployee({ full_name: 'Ana Lima' })]),
      })
      renderPage()
      const input = await screen.findByLabelText('Search')
      await userEvent.type(input, 'ana')
      await screen.findByText('Ana Lima')

      await userEvent.type(input, 'b')
      await userEvent.click(screen.getByRole('button', { name: 'Browser back' }))
      await new Promise((resolve) => setTimeout(resolve, 400))

      expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees$/)
      expect(screen.getByLabelText('Search')).toHaveValue('')
    })

    it('stays on the same page when the search only gains a trailing space', async () => {
      stubPage({
        'GET /api/v1/employees?page=3&q=ana': employeesPage([buildEmployee()], { page: 3, total_count: 60, total_pages: 3 }),
      })
      renderPage('/employees?q=ana&page=3')

      await userEvent.type(await screen.findByLabelText('Search'), ' ')
      await new Promise((resolve) => setTimeout(resolve, 400))

      expect(screen.getByTestId('location')).toHaveTextContent('/employees?q=ana&page=3')
    })

    it('shows loading, not an empty message, while new results load after an empty one', async () => {
      stubPage({
        'GET /api/v1/employees?page=1&q=zzz': employeesPage([], { total_count: 0 }),
        'GET /api/v1/employees?page=1': () => new Promise<Response>(() => {}),
      })
      renderPage('/employees?q=zzz')
      await screen.findByText('No employees match the search or filters')

      await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

      expect(await screen.findByLabelText('Loading page')).toBeInTheDocument()
      expect(screen.queryByText(/No employees/)).not.toBeInTheDocument()
    })

    it('shows the error when the filter options fail to load', async () => {
      stubApi({
        'GET /api/v1/reference_data': () => Response.json({ error: 'Something went wrong' }, { status: 500 }),
        'GET /api/v1/employees?page=1': employeesPage([buildEmployee()]),
      })

      renderPage()

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the filter options')
    })

    it('says when nothing matches', async () => {
      stubPage({ 'GET /api/v1/employees?page=1&q=zzz': employeesPage([], { total_count: 0 }) })

      renderPage('/employees?q=zzz')

      expect(await screen.findByText('No employees match the search or filters')).toBeInTheDocument()
    })
  })
})

// Opens a Mantine select and chooses an option.
async function pick(label: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}
