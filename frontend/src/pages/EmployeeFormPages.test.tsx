import { screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { today } from '../inputRules'
import { buildEmployee, referenceData } from '../test/fixtures'
import { renderEmployeeRoute, requestBody } from '../test/employeeRoutes'
import { stubApi } from '../test/stubApi'

async function choose(user: UserEvent, label: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('NewEmployeePage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('adds an employee and opens their page', async () => {
    const created = buildEmployee({ id: 42, full_name: 'Ana Lima' })
    const fetchSpy = stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'POST /api/v1/employees': () => Response.json(created, { status: 201 }),
      'GET /api/v1/employees/42': () => Response.json(created),
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.type(screen.getByLabelText(/^Full name/), 'Ana Lima')
    await user.type(screen.getByLabelText(/^Email/), 'ana@example.com')
    await choose(user, /^Country/, 'United Kingdom')
    await choose(user, /^Department/, 'Engineering')
    await choose(user, /^Job title/, 'Software Engineer')
    await user.type(screen.getByLabelText(/^Hire date/), '2024-03-01')
    await user.type(screen.getByLabelText(/^Salary \(GBP\)/), '54000.50')
    await user.click(screen.getByRole('button', { name: 'Add employee' }))

    expect(await screen.findByRole('heading', { name: 'Ana Lima' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees\/42$/)
    expect(requestBody(fetchSpy, 'POST')).toEqual({
      employee: {
        full_name: 'Ana Lima',
        email: 'ana@example.com',
        country_id: '2',
        department_id: '3',
        job_title_id: '5',
        hire_date: '2024-03-01',
        current_salary: '54000.50',
      },
    })
  })

  it('shows the salary’s currency once a country is chosen', async () => {
    stubApi({ 'GET /api/v1/reference_data': referenceData() })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    expect(screen.getByLabelText(/^Salary/)).toBeInTheDocument()
    await choose(user, /^Country/, 'India')

    expect(screen.getByLabelText(/^Salary \(INR\)/)).toBeInTheDocument()
  })

  it('takes only a decimal amount, with up to two decimals, as the salary', async () => {
    stubApi({ 'GET /api/v1/reference_data': referenceData() })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.type(screen.getByLabelText(/^Salary/), '54000.5')
    expect(screen.getByLabelText(/^Salary/)).not.toHaveAccessibleDescription(/Use digits/)
    await user.type(screen.getByLabelText(/^Salary/), ',05')

    expect(screen.getByLabelText(/^Salary/)).toHaveValue('54000.50')
    expect(screen.getByLabelText(/^Salary/)).toHaveAccessibleDescription(/Use digits and one decimal point/)
  })

  it('says why a pasted amount with a comma is refused', async () => {
    stubApi({ 'GET /api/v1/reference_data': referenceData() })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByLabelText(/^Salary/))
    await user.paste('54,000.00')

    expect(screen.getByLabelText(/^Salary/)).toHaveValue('')
    expect(screen.getByLabelText(/^Salary/)).toHaveAccessibleDescription(/Use digits and one decimal point/)
  })

  it('offers hire dates up to today', () => {
    stubApi({ 'GET /api/v1/reference_data': referenceData() })
    renderEmployeeRoute('/employees/new')

    expect(screen.getByLabelText(/^Hire date/)).toHaveAttribute('max', today())
  })

  it('shows each error from Rails next to its field', async () => {
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'POST /api/v1/employees': () =>
        Response.json({ errors: { email: ['has already been taken'], country_id: ['must exist'] } }, { status: 422 }),
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByRole('button', { name: 'Add employee' }))

    await waitFor(() => expect(screen.getByLabelText(/^Email/)).toHaveAccessibleDescription('has already been taken'))
    expect(screen.getByRole('combobox', { name: /^Country/ })).toHaveAccessibleDescription('must exist')
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees\/new$/)
  })

  it('names the field of an error the form has no field for', async () => {
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'POST /api/v1/employees': () =>
        Response.json({ errors: { base: ['Something is off.'], left_on: ['must be after the hire date'] } }, { status: 422 }),
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByRole('button', { name: 'Add employee' }))

    expect(await screen.findByText('Something is off.')).toBeInTheDocument()
    expect(screen.getByText('Left on must be after the hire date')).toBeInTheDocument()
  })

  it('shows the message when saving fails for another reason', async () => {
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'POST /api/v1/employees': () => Response.json({ error: 'Something broke' }, { status: 500 }),
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByRole('button', { name: 'Add employee' }))

    expect(await screen.findByText('Something broke')).toBeInTheDocument()
  })

  it('stays where the user went if they leave before the save finishes', async () => {
    let finishSave: (response: Response) => void = () => {}
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'POST /api/v1/employees': () => new Promise<Response>((resolve) => (finishSave = resolve)),
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByRole('button', { name: 'Add employee' }))
    await user.click(screen.getByRole('link', { name: 'Cancel' }))
    finishSave(Response.json(buildEmployee({ id: 42 }), { status: 201 }))

    await waitFor(() => expect(screen.getByText('Employee list')).toBeInTheDocument())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees$/)
  })

  it('goes back to the list on cancel', async () => {
    stubApi({ 'GET /api/v1/reference_data': referenceData() })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/new')

    await user.click(screen.getByRole('link', { name: 'Cancel' }))

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees$/)
  })
})

describe('EditEmployeePage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('opens with the employee’s details and no salary field', async () => {
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'GET /api/v1/employees/7': () => Response.json(buildEmployee({ id: 7, full_name: 'Ana Lima' })),
    })

    renderEmployeeRoute('/employees/7/edit')

    expect(await screen.findByLabelText(/^Full name/)).toHaveValue('Ana Lima')
    expect(screen.getByLabelText(/^Hire date/)).toHaveValue('2022-04-01')
    await waitFor(() => expect(screen.getByRole('combobox', { name: /^Country/ })).toHaveValue('United Kingdom'))
    expect(screen.queryByLabelText(/^Salary/)).not.toBeInTheDocument()
  })

  it('saves the changes and opens the employee’s page', async () => {
    let current = buildEmployee({ id: 7, full_name: 'Ana Lima', email: 'ana@example.com' })
    const fetchSpy = stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'GET /api/v1/employees/7': () => Response.json(current),
      'PATCH /api/v1/employees/7': () => {
        current = { ...current, full_name: 'Ana Souza' }
        return Response.json(current)
      },
    })
    const user = userEvent.setup()
    renderEmployeeRoute('/employees/7/edit')

    const name = await screen.findByLabelText(/^Full name/)
    await user.clear(name)
    await user.type(name, 'Ana Souza')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('heading', { name: 'Ana Souza' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/employees\/7$/)
    expect(requestBody(fetchSpy, 'PATCH')).toEqual({
      employee: {
        full_name: 'Ana Souza',
        email: 'ana@example.com',
        country_id: '2',
        department_id: '3',
        job_title_id: '5',
        hire_date: '2022-04-01',
      },
    })
  })

  it('shows the error when the employee can’t be loaded', async () => {
    stubApi({
      'GET /api/v1/reference_data': referenceData(),
      'GET /api/v1/employees/999': () => Response.json({ error: 'Employee not found' }, { status: 404 }),
    })

    renderEmployeeRoute('/employees/999/edit')

    expect(await screen.findByText('Employee not found')).toBeInTheDocument()
  })
})
