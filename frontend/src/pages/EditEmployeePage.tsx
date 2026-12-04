import { Alert, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { ApiError } from '../api/client'
import { employeeQueryKey, fetchEmployee, updateEmployee, type Employee } from '../api/employees'
import { EmployeeForm } from '../components/EmployeeForm'

// The salary is not edited here: later salaries are recorded as salary changes.
function detailsOf(employee: Employee) {
  return {
    full_name: employee.full_name,
    email: employee.email,
    country_id: String(employee.country_id),
    department_id: String(employee.department_id),
    job_title_id: String(employee.job_title_id),
    hire_date: employee.hire_date,
  }
}

export function EditEmployeePage() {
  const { id = '' } = useParams()
  const { data: employee, error, isPending } = useQuery({ queryKey: employeeQueryKey(id), queryFn: () => fetchEmployee(id) })

  return (
    <Stack>
      <Title order={2}>{employee ? `Edit ${employee.full_name}` : 'Edit employee'}</Title>
      {isPending && (
        <Group role="status" gap="xs">
          <Loader size="sm" />
          <Text>Loading employee…</Text>
        </Group>
      )}
      {/* A failed background refresh keeps the loaded employee on screen. */}
      {error && !employee && (
        <Alert color="red" title="Could not load the employee">
          {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
        </Alert>
      )}
      {employee && (
        <EmployeeForm
          key={employee.id}
          initialValues={detailsOf(employee)}
          save={(details) => updateEmployee(employee.id, details)}
          submitLabel="Save changes"
          cancelTo={`/employees/${employee.id}`}
        />
      )}
    </Stack>
  )
}
