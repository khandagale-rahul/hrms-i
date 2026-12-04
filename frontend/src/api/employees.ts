import { getJson } from './client'

export type Employee = {
  id: number
  employee_code: string
  full_name: string
  email: string
  job_title: string
  department: string
  country: { code: string; name: string }
  currency: string
  /** Decimal string, e.g. "54000.50". */
  current_salary: string
  status: 'active' | 'left'
  hire_date: string
  left_on: string | null
}

export type EmployeesPage = {
  employees: Employee[]
  meta: { page: number; per_page: number; total_count: number; total_pages: number }
}

export function fetchEmployees(page: number): Promise<EmployeesPage> {
  return getJson<EmployeesPage>(`/api/v1/employees?page=${page}`)
}
