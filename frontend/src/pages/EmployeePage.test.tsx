import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { today } from '../inputRules'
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

    it('takes only a decimal amount, with up to two decimals, as the new salary', async () => {
      stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, salary_history: history })) })
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/7')

      await user.type(await screen.findByLabelText(/^New salary/), '-65000.505')

      expect(screen.getByLabelText(/^New salary/)).toHaveValue('65000.50')
      expect(screen.getByLabelText(/^New salary/)).toHaveAccessibleDescription(/Use digits and one decimal point/)
    })

    it('offers effective dates up to today, or up to the leaving date for a leaver', async () => {
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7 })),
        'GET /api/v1/employees/8': () => Response.json(buildEmployee({ id: 8, status: 'left', left_on: '2025-06-30' })),
      })

      const { unmount } = renderEmployeeRoute('/employees/7')
      expect(await screen.findByLabelText(/^Effective date/)).toHaveAttribute('max', today())
      unmount()

      renderEmployeeRoute('/employees/8')
      expect(await screen.findByLabelText(/^Effective date/)).toHaveAttribute('max', '2025-06-30')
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

      await user.type(await screen.findByLabelText(/^New salary/), '0')
      await user.click(screen.getByRole('button', { name: 'Record salary change' }))

      await waitFor(() => expect(screen.getByLabelText(/^New salary/)).toHaveAccessibleDescription(/must be greater than 0/))
      expect(screen.getByLabelText(/^Effective date/)).toHaveAccessibleDescription(/can't be in the future/)
      expect(screen.getByLabelText(/^New salary/)).toHaveValue('0')
      // A refused keystroke after that still says why.
      await user.type(screen.getByLabelText(/^New salary/), '-')
      expect(screen.getByLabelText(/^New salary/)).toHaveAccessibleDescription(/Use digits and one decimal point/)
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

  describe('mark as leaver', () => {
    async function openDialog() {
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/7')
      await user.click(await screen.findByRole('button', { name: 'Mark as leaver' }))
      return { user, dialog: screen.getByRole('dialog', { name: 'Mark as leaver' }) }
    }

    it('is not offered for a leaver', async () => {
      stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, status: 'left', left_on: '2025-06-30' })) })

      renderEmployeeRoute('/employees/7')

      await screen.findByText('30 June 2025')
      expect(screen.queryByRole('button', { name: 'Mark as leaver' })).not.toBeInTheDocument()
    })

    it('marks the employee as left and shows the leaving date', async () => {
      const employee = buildEmployee({ id: 7 })
      const fetchSpy = stubApi({
        'GET /api/v1/employees/7': () => Response.json(employee),
        'POST /api/v1/employees/7/leaving': () => Response.json({ ...employee, status: 'left', left_on: '2025-06-30' }),
      })
      const { user, dialog } = await openDialog()

      await user.type(within(dialog).getByLabelText(/^Leaving date/), '2025-06-30')
      await user.click(within(dialog).getByRole('button', { name: 'Mark as leaver' }))

      expect(await screen.findByText('30 June 2025')).toBeInTheDocument()
      expect(screen.getByText('Left')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Mark as leaver' })).not.toBeInTheDocument()
      expect(requestBody(fetchSpy, 'POST')).toEqual({ leaving: { left_on: '2025-06-30' } })
    })

    it('offers leaving dates up to today', async () => {
      stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7 })) })
      const { dialog } = await openDialog()

      expect(within(dialog).getByLabelText(/^Leaving date/)).toHaveAttribute('max', today())
    })

    it('shows the date error from Rails under the field and stays open', async () => {
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7 })),
        'POST /api/v1/employees/7/leaving': () =>
          Response.json({ errors: { left_on: ['must be on or after the hire date (1 April 2022)'] } }, { status: 422 }),
      })
      const { user, dialog } = await openDialog()

      await user.type(within(dialog).getByLabelText(/^Leaving date/), '2022-01-01')
      await user.click(within(dialog).getByRole('button', { name: 'Mark as leaver' }))

      await waitFor(() =>
        expect(within(dialog).getByLabelText(/^Leaving date/)).toHaveAccessibleDescription(/must be on or after the hire date \(1 April 2022\)/),
      )
      expect(within(dialog).getByLabelText(/^Leaving date/)).toHaveValue('2022-01-01')
      expect(screen.getByText('Active')).toBeInTheDocument()
    })

    it('shows an error that isn’t about the date', async () => {
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7 })),
        'POST /api/v1/employees/7/leaving': () =>
          Response.json({ errors: { base: ['This employee has already left'] } }, { status: 422 }),
      })
      const { user, dialog } = await openDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Mark as leaver' }))

      expect(await within(dialog).findByText('This employee has already left')).toBeInTheDocument()
    })

    it('reloads the employee when they have already left elsewhere', async () => {
      let employee = buildEmployee({ id: 7 })
      stubApi({
        'GET /api/v1/employees/7': () => Response.json(employee),
        'POST /api/v1/employees/7/leaving': () => {
          employee = { ...employee, status: 'left', left_on: '2025-01-31' }
          return Response.json({ errors: { base: ['This employee has already left'] } }, { status: 422 })
        },
      })
      const { user, dialog } = await openDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Mark as leaver' }))

      expect(await screen.findByText('31 January 2025')).toBeInTheDocument()
      expect(screen.getByText('Left')).toBeInTheDocument()
    })

    it('updates the page when its URL id has a leading zero', async () => {
      const employee = buildEmployee({ id: 7 })
      stubApi({
        'GET /api/v1/employees/07': () => Response.json(employee),
        'POST /api/v1/employees/7/leaving': () => Response.json({ ...employee, status: 'left', left_on: '2025-06-30' }),
      })
      const user = userEvent.setup()
      renderEmployeeRoute('/employees/07')
      await user.click(await screen.findByRole('button', { name: 'Mark as leaver' }))
      const dialog = screen.getByRole('dialog', { name: 'Mark as leaver' })

      await user.type(within(dialog).getByLabelText(/^Leaving date/), '2025-06-30')
      await user.click(within(dialog).getByRole('button', { name: 'Mark as leaver' }))

      expect(await screen.findByText('30 June 2025')).toBeInTheDocument()
      expect(screen.getByText('Left')).toBeInTheDocument()
    })

    it('closes on Cancel without sending anything', async () => {
      const fetchSpy = stubApi({ 'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7 })) })
      const { user, dialog } = await openDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(fetchSpy.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
    })
  })
})
