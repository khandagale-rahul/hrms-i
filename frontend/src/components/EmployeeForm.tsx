import { Alert, Button, Group, Paper, Select, SimpleGrid, Stack, TextInput } from '@mantine/core'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, type FieldErrors } from '../api/client'
import { employeeQueryKey, type Employee, type EmployeeDetails } from '../api/employees'
import { fetchReferenceData } from '../api/referenceData'
import { today } from '../inputRules'
import { useDecimalInput } from '../useDecimalInput'

type Props = {
  initialValues: EmployeeDetails
  /** Sends the details to Rails; the form shows the errors Rails returns. */
  save: (details: EmployeeDetails) => Promise<Employee>
  submitLabel: string
  cancelTo: string
}

// Adds or edits an employee. Rails does the validation: fields are only marked as required,
// and each error Rails returns shows under its field. The salary field shows only when
// initialValues has one (adding an employee). On success it opens the employee's page.
export function EmployeeForm({ initialValues, save, submitLabel, cancelTo }: Props) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: referenceData, error: referenceError } = useQuery({
    queryKey: ['reference_data'],
    queryFn: fetchReferenceData,
    staleTime: Infinity,
  })
  const [values, setValues] = useState(initialValues)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // False once the user has left the form, so a save that finishes later doesn't pull them back.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const salaryInput = useDecimalInput((value) => change('current_salary', value))
  const withSalary = initialValues.current_salary !== undefined
  const fields = Object.keys(initialValues)
  // Errors Rails returns for something the form has no field for, named after it
  // ("Left on must be ..."); "base" errors are whole sentences already.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !fields.includes(field))
    .flatMap(([field, messages]) => messages.map((message) => (field === 'base' ? message : `${humanize(field)} ${message}`)))
  const currency = referenceData?.countries.find((country) => String(country.id) === values.country_id)?.currency

  function change(field: keyof EmployeeDetails, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function fieldProps(field: keyof EmployeeDetails) {
    return { withAsterisk: true, error: fieldErrors[field]?.join(', ') }
  }

  const options = (items: { id: number; name: string }[] = []) =>
    items.map((item) => ({ value: String(item.id), label: item.name }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setFieldErrors({})
    try {
      const employee = await save(values)
      // A refetch that started before the save would otherwise put the old details back.
      await queryClient.cancelQueries({ queryKey: employeeQueryKey(employee.id) })
      queryClient.setQueryData(employeeQueryKey(employee.id), employee)
      void queryClient.invalidateQueries({ queryKey: ['employees'] })
      if (mounted.current) navigate(`/employees/${employee.id}`, { replace: true })
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length > 0) setFieldErrors(e.fieldErrors)
      else setError(e instanceof ApiError ? e.message : 'Could not reach the server. Try again.')
      setSubmitting(false)
    }
  }

  return (
    <Paper withBorder p="lg" maw={720}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {referenceError && (
            <Alert color="red" title="Could not load the countries, departments and job titles">
              {referenceError instanceof ApiError ? referenceError.message : 'Could not reach the server. Try again.'}
            </Alert>
          )}
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              label="Full name"
              value={values.full_name}
              onChange={(e) => change('full_name', e.target.value)}
              {...fieldProps('full_name')}
            />
            <TextInput
              label="Email"
              type="email"
              value={values.email}
              onChange={(e) => change('email', e.target.value)}
              {...fieldProps('email')}
            />
            <Select
              label="Country"
              data={options(referenceData?.countries)}
              value={values.country_id || null}
              onChange={(value) => change('country_id', value ?? '')}
              searchable
              {...fieldProps('country_id')}
            />
            <Select
              label="Department"
              data={options(referenceData?.departments)}
              value={values.department_id || null}
              onChange={(value) => change('department_id', value ?? '')}
              searchable
              {...fieldProps('department_id')}
            />
            <Select
              label="Job title"
              data={options(referenceData?.job_titles)}
              value={values.job_title_id || null}
              onChange={(value) => change('job_title_id', value ?? '')}
              searchable
              {...fieldProps('job_title_id')}
            />
            <TextInput
              label="Hire date"
              type="date"
              max={today()}
              value={values.hire_date}
              onChange={(e) => change('hire_date', e.target.value)}
              {...fieldProps('hire_date')}
            />
            {withSalary && (
              <TextInput
                label={currency ? `Salary (${currency})` : 'Salary'}
                description="Annual gross base salary"
                inputMode="decimal"
                value={values.current_salary}
                onChange={(e) => salaryInput.change(e.target.value)}
                {...fieldProps('current_salary')}
                error={salaryInput.hint ?? fieldProps('current_salary').error}
              />
            )}
          </SimpleGrid>
          {otherErrors.length > 0 && (
            <Alert color="red">
              {otherErrors.map((message) => (
                <div key={message}>{message}</div>
              ))}
            </Alert>
          )}
          {error && <Alert color="red">{error}</Alert>}
          <Group>
            <Button type="submit" loading={submitting}>
              {submitLabel}
            </Button>
            <Button component={Link} to={cancelTo} variant="default">
              Cancel
            </Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  )
}

// "left_on" → "Left on"
function humanize(field: string): string {
  const words = field.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
