import { Stack, Title } from '@mantine/core'
import { createEmployee } from '../api/employees'
import { EmployeeForm } from '../components/EmployeeForm'

const emptyDetails = {
  full_name: '',
  email: '',
  country_id: '',
  department_id: '',
  job_title_id: '',
  hire_date: '',
  current_salary: '',
}

export function NewEmployeePage() {
  return (
    <Stack>
      <Title order={2}>Add employee</Title>
      <EmployeeForm initialValues={emptyDetails} save={createEmployee} submitLabel="Add employee" cancelTo="/employees" />
    </Stack>
  )
}
