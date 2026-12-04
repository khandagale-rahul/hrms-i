import { Alert, Button, Group, Paper, Stack, Table, Text, TextInput, Title } from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ApiError, type FieldErrors } from '../api/client'
import { employeeQueryKey, type Employee } from '../api/employees'
import { recordSalaryChange, type SalaryChangeDetails } from '../api/salaryChanges'
import { formatDate, formatMoney } from '../format'
import { today } from '../inputRules'
import { useDecimalInput } from '../useDecimalInput'

const EMPTY: SalaryChangeDetails = { amount: '', effective_on: '' }

// The employee's salary changes, newest first, and a form to record a new one. Rails checks
// the amount and the date; its errors show under each field. A saved change replaces the
// cached employee, so the current salary and the history update together.
export function SalaryHistory({ employee }: { employee: Employee }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function change(field: keyof SalaryChangeDetails, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const amountInput = useDecimalInput((value) => change('amount', value))

  function fieldProps(field: keyof SalaryChangeDetails) {
    return { withAsterisk: true, error: fieldErrors[field]?.join(', ') }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setFieldErrors({})
    try {
      const updated = await recordSalaryChange(employee.id, values)
      // A refetch that started before the save would otherwise put the old salary back.
      await queryClient.cancelQueries({ queryKey: employeeQueryKey(employee.id) })
      queryClient.setQueryData(employeeQueryKey(employee.id), updated)
      void queryClient.invalidateQueries({ queryKey: ['employees'] })
      setValues(EMPTY)
      amountInput.reset()
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length > 0) setFieldErrors(e.fieldErrors)
      else setError(e instanceof ApiError ? e.message : 'Could not reach the server. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const history = employee.salary_history ?? []

  return (
    <Paper withBorder p="lg">
      <Stack>
        <Title order={3}>Salary history</Title>
        {history.length > 0 ? (
          <Table aria-label="Salary history" maw={480}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Effective date</Table.Th>
                <Table.Th>Salary</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {history.map((entry) => (
                <Table.Tr key={entry.effective_on}>
                  <Table.Td>{formatDate(entry.effective_on)}</Table.Td>
                  <Table.Td>{formatMoney(entry.amount, employee.currency)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        ) : (
          <Text c="dimmed">No salary changes recorded.</Text>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="sm">
            <Title order={4}>Record salary change</Title>
            <Group align="flex-start">
              <TextInput
                label={`New salary (${employee.currency})`}
                description="Annual gross base salary"
                inputMode="decimal"
                value={values.amount}
                onChange={(e) => amountInput.change(e.target.value)}
                {...fieldProps('amount')}
                error={amountInput.hint ?? fieldProps('amount').error}
              />
              <TextInput
                label="Effective date"
                description={`From the hire date up to ${employee.left_on ? `the leaving date (${formatDate(employee.left_on)})` : 'today'}`}
                type="date"
                max={employee.left_on ?? today()}
                value={values.effective_on}
                onChange={(e) => change('effective_on', e.target.value)}
                {...fieldProps('effective_on')}
              />
            </Group>
            {error && <Alert color="red">{error}</Alert>}
            <Group>
              <Button type="submit" loading={submitting}>
                Record salary change
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Paper>
  )
}
