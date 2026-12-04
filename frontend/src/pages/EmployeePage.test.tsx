import { screen } from '@testing-library/react'
import { buildEmployee } from '../test/fixtures'
import { renderEmployeeRoute } from '../test/employeeRoutes'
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
  })

  it('shows the error from the server', async () => {
    stubApi({ 'GET /api/v1/employees/999': () => Response.json({ error: 'Employee not found' }, { status: 404 }) })

    renderEmployeeRoute('/employees/999')

    expect(await screen.findByText('Employee not found')).toBeInTheDocument()
  })
})
