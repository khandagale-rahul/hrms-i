import { postJson } from './client'
import type { Employee } from './employees'

/** What the leaver form sends. Rails validates the date. */
export type LeavingDetails = {
  left_on: string
}

/** Marks the employee as left from the leaving date. Returns the employee with the new status. */
export function markAsLeft(employeeId: number, details: LeavingDetails): Promise<Employee> {
  return postJson<Employee>(`/api/v1/employees/${employeeId}/leaving`, { leaving: details })
}
