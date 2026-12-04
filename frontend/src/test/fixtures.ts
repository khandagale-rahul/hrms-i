import type { Employee, EmployeesPage } from '../api/employees'

let nextId = 1

export function buildEmployee(overrides: Partial<Employee> = {}): Employee {
  const id = nextId++
  return {
    id,
    employee_code: `EMP-${String(id).padStart(5, '0')}`,
    full_name: `Employee ${id}`,
    email: `employee${id}@acme.example`,
    job_title: 'Software Engineer',
    department: 'Engineering',
    country: { code: 'GB', name: 'United Kingdom' },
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
