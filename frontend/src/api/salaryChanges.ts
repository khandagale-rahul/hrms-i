import { postJson } from './client'
import type { Employee } from './employees'

/** What the salary change form sends. The amount stays a string; Rails validates and converts it. */
export type SalaryChangeDetails = {
  amount: string
  effective_on: string
}

/** Records a new salary from an effective date. Returns the employee with the new current salary and history. */
export function recordSalaryChange(employeeId: number, details: SalaryChangeDetails): Promise<Employee> {
  return postJson<Employee>(`/api/v1/employees/${employeeId}/salary_changes`, { salary_change: details })
}
