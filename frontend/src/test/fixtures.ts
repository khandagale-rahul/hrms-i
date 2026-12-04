import type { Employee, EmployeesPage } from '../api/employees'
import type { ReferenceData } from '../api/referenceData'

let nextId = 1

// Ids match referenceData() below.
export function buildEmployee(overrides: Partial<Employee> = {}): Employee {
  const id = nextId++
  return {
    id,
    employee_code: `EMP-${String(id).padStart(5, '0')}`,
    full_name: `Employee ${id}`,
    email: `employee${id}@acme.example`,
    job_title: 'Software Engineer',
    job_title_id: 5,
    department: 'Engineering',
    department_id: 3,
    country: { code: 'GB', name: 'United Kingdom' },
    country_id: 2,
    currency: 'GBP',
    current_salary: '54000.00',
    status: 'active',
    hire_date: '2022-04-01',
    left_on: null,
    ...overrides,
  }
}

export function employeesPage(
  employees: Employee[],
  meta: Partial<EmployeesPage['meta']> = {},
): () => Response {
  return () =>
    Response.json({
      employees,
      meta: { page: 1, per_page: 25, total_count: employees.length, total_pages: 1, ...meta },
    })
}

export function referenceData(overrides: Partial<ReferenceData> = {}): () => Response {
  return () =>
    Response.json({
      countries: [
        { id: 1, code: 'IN', name: 'India', currency: 'INR' },
        { id: 2, code: 'GB', name: 'United Kingdom', currency: 'GBP' },
      ],
      departments: [
        { id: 3, name: 'Engineering' },
        { id: 4, name: 'Sales' },
      ],
      job_titles: [{ id: 5, name: 'Software Engineer' }],
      ...overrides,
    })
}
