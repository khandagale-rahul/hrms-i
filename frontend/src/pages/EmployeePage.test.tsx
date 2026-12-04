import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { buildEmployee } from '../test/fixtures'
import { renderEmployeeRoute, requestBody } from '../test/employeeRoutes'
import { stubApi } from '../test/stubApi'

describe('EmployeePage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the employee’s details', async () => {
    const employee = buildEmployee({ id: 7, full_name: 'Ana Lima', employee_code: 'EMP-00007', email: 'ana@example.com' })
    stubApi({ 'GET /api/v1/employees/7': () => Response.json(employee) })

    renderEmployeeRoute('/employees/7')

    expect(await screen.findByRole('heading', { name: 'Ana Lima' })).toBeInTheDocument()
    for (const text of ['EMP-00007', 'ana@example.com', 'Software Engineer', 'Engineering', 'United Kingdom', '£54,000.00', '1 April 2022', 'Active']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/employees/7/edit')
    expect(screen.getByRole('link', { name: /Employees/ })).toHaveAttribute('href', '/employees')
  })

  it('shows the leaving date of a leaver', async () => {
    stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, status: 'left', left_on: '2025-06-30' })) })

    renderEmployeeRoute('/employees/7')

    expect(await screen.findByText('30 June 2025')).toBeInTheDocument()
    expect(screen.getByText('Left')).toBeInTheDocument()
    expect(screen.getByText('From the hire date up to the leaving date (30 June 2025)')).toBeInTheDocument()
  })

  it('shows the error from the server', async () => {
    stubApi({ 'GET /api/v1/employees/999': () => Response.json({ error: 'Employee not found' }, { status: 404 }) })

    renderEmployeeRoute('/employees/999')

    expect(await screen.findByText('Employee not found')).toBeInTheDocument()
  })

  describe('salary history', () => {
    const history = [
      { amount: '60000.00', effective_on: '2025-04-01' },
      { amount: '54000.00', effective_on: '2022-04-01' },
    ]

    function rows() {
      const table = screen.getByRole('table', { name: 'Salary history' })
      return within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))
    }

    it('lists the salary changes, newest first', async () => {
      stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, salary_history: history })) })

      renderEmployeeRoute('/employees/7')

      await screen.findByRole('table', { name: 'Salary history' })
      expect(rows()).toEqual([
        ['1 April 2025', '£60,000.00'],
        ['1 April 2022', '£54,000.00'],
      ])
    })

    it('records a salary change and shows the new salary and history', async () => {
      const employee = buildEmployee({ id: 7, current_salary: '60000.00', salary_history: history })
      const updated = {
        ...employee,
        current_salary: '65000.50',
        salary_history: [{ amount: '65000.50', effective_on: '2025-10-01' }, ...history],
      }
      const fetchSpy = stubApi({
        'GET /api/v1/employees/7': () => Response.json(employee),
        'POST /api/v1/employees/7/salary_changes': () => Response.json(updated, { status: 201 }),
      })
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/7')

      await user.type(await screen.findByLabelText(/^New salary \(GBP\)/), '65000.50')
      await user.type(screen.getByLabelText(/^Effective date/), '2025-10-01')
      await user.click(screen.getByRole('button', { name: 'Record salary change' }))

      await waitFor(() => expect(rows()[0]).toEqual(['1 October 2025', '£65,000.50']))
      expect(screen.getAllByText('£65,000.50')).toHaveLength(2)
      expect(screen.getByLabelText(/^New salary/)).toHaveValue('')
      expect(screen.getByLabelText(/^Effective date/)).toHaveValue('')
      expect(requestBody(fetchSpy, 'POST')).toEqual({ salary_change: { amount: '65000.50', effective_on: '2025-10-01' } })
    })

    it('shows each error from Rails next to its field and keeps what was typed', async () => {
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, salary_history: history })),
        'POST /api/v1/employees/7/salary_changes': () =>
          Response.json(
            { errors: { amount: ['must be greater than 0'], effective_on: ["can't be in the future"] } },
            { status: 422 },
          ),
      })
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/7')

      await user.type(await screen.findByLabelText(/^New salary/), '-5')
      await user.click(screen.getByRole('button', { name: 'Record salary change' }))

      await waitFor(() => expect(screen.getByLabelText(/^New salary/)).toHaveAccessibleDescription(/must be greater than 0/))
      expect(screen.getByLabelText(/^Effective date/)).toHaveAccessibleDescription(/can't be in the future/)
      expect(screen.getByLabelText(/^New salary/)).toHaveValue('-5')
      expect(rows()).toHaveLength(2)
    })

    it('shows the server’s message when the change can’t be saved', async () => {
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, salary_history: history })),
        'POST /api/v1/employees/7/salary_changes': () => Response.json({ error: 'Employee not found' }, { status: 404 }),
      })
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/7')

      await user.click(await screen.findByRole('button', { name: 'Record salary change' }))

      expect(await screen.findByText('Employee not found')).toBeInTheDocument()
    })
  })
})
