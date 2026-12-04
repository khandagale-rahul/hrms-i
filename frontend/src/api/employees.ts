import { getFile, getJson, patchJson, postJson, type DownloadedFile } from './client'

export type Employee = {
  id: number
  employee_code: string
  full_name: string
  email: string
  job_title: string
  job_title_id: number
  department: string
  department_id: number
  country: { code: string; name: string }
  country_id: number
  currency: string
  /** Decimal string, e.g. "54000.50". */
  current_salary: string
  status: 'active' | 'left'
  hire_date: string
  left_on: string | null
  /** Newest first. Only on a single employee's response, not in the list. */
  salary_history?: SalaryHistoryEntry[]
}

export type SalaryHistoryEntry = {
  /** Decimal string, e.g. "54000.50". */
  amount: string
  effective_on: string
}

export type EmployeesPage = {
  employees: Employee[]
  meta: { page: number; per_page: number; total_count: number; total_pages: number }
}

/** The list's search, filters and sort, as the API (and the page URL) name them. */
export const LIST_PARAMS = ['q', 'country_id', 'department_id', 'job_title_id', 'status', 'sort', 'direction'] as const

export type ListParams = Partial<Record<(typeof LIST_PARAMS)[number], string>>

// The query string always starts with the page, then the params that are set, in LIST_PARAMS order.
export function fetchEmployees(page: number, params: ListParams = {}): Promise<EmployeesPage> {
  return getJson<EmployeesPage>(`/api/v1/employees?${listQuery(params, { page: String(page) })}`)
}

/** Every employee matching the list's search, filters and sort, as a CSV download (not one page). */
export function employeesCsvUrl(params: ListParams): string {
  const query = listQuery(params).toString()
  return query ? `/api/v1/employees.csv?${query}` : '/api/v1/employees.csv'
}

export function downloadEmployeesCsv(params: ListParams): Promise<DownloadedFile> {
  return getFile(employeesCsvUrl(params))
}

function listQuery(params: ListParams, start: Record<string, string> = {}): URLSearchParams {
  const query = new URLSearchParams(start)
  for (const key of LIST_PARAMS) {
    const value = params[key]
    if (value) query.set(key, value)
  }
  return query
}

/** What the employee form sends. Ids and amounts stay strings; Rails validates and converts them. */
export type EmployeeDetails = {
  full_name: string
  email: string
  country_id: string
  department_id: string
  job_title_id: string
  hire_date: string
  /** Only when adding an employee: later salaries are salary changes. */
  current_salary?: string
}

/**
 * The cache key for one employee. The page has the URL's id ("07") and a save has the number (7),
 * so the id is read the way Rails reads it (its leading digits) and both use the same key. An id
 * with no digits keeps its own key.
 */
export function employeeQueryKey(id: number | string) {
  const number = Number.parseInt(String(id), 10)
  return ['employee', Number.isNaN(number) ? String(id) : String(number)] as const
}

export function fetchEmployee(id: string): Promise<Employee> {
  return getJson<Employee>(`/api/v1/employees/${encodeURIComponent(id)}`)
}

export function createEmployee(details: EmployeeDetails): Promise<Employee> {
  return postJson<Employee>('/api/v1/employees', { employee: details })
}

export function updateEmployee(id: number, details: EmployeeDetails): Promise<Employee> {
  return patchJson<Employee>(`/api/v1/employees/${id}`, { employee: details })
}
