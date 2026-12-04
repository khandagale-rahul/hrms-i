import { Alert, Badge, Group, Loader, Pagination, Stack, Table, Text, Title } from '@mantine/core'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { fetchEmployees, type Employee } from '../api/employees'
import { formatMoney } from '../format'

const paginationLabels = { first: 'First page', previous: 'Previous page', next: 'Next page', last: 'Last page' }

export function EmployeesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = pageFrom(searchParams.get('page'))

  const { data, error, isPending, isPlaceholderData } = useQuery({
    queryKey: ['employees', { page }],
    queryFn: () => fetchEmployees(page),
    placeholderData: keepPreviousData,
  })

  function goToPage(next: number) {
    setSearchParams((params) => {
      params.set('page', String(next))
      return params
    })
  }

  return (
    <Stack>
      <Title order={2}>Employees</Title>
      {isPending && (
        <Group role="status" gap="xs">
          <Loader size="sm" />
          <Text>Loading employees…</Text>
        </Group>
      )}
      {error && (
        <Alert color="red" title="Could not load employees">
          {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
        </Alert>
      )}
      {data && data.meta.total_count === 0 && <Text>No employees found</Text>}
      {data && data.meta.total_count > 0 && (
        <>
          {data.employees.length > 0 ? (
            <>
              <Group gap="xs">
                <Text c="dimmed">
                  {data.meta.total_count.toLocaleString('en-US')} employees · Page {data.meta.page} of{' '}
                  {data.meta.total_pages}
                </Text>
                {isPlaceholderData && <Loader size="xs" aria-label="Loading page" />}
              </Group>
              <EmployeesTable employees={data.employees} />
            </>
          ) : (
            <Text>
              There is no page {page}. The list has {data.meta.total_pages}{' '}
              {data.meta.total_pages === 1 ? 'page' : 'pages'}.
            </Text>
          )}
          <Pagination
            total={data.meta.total_pages}
            value={Math.min(page, data.meta.total_pages)}
            onChange={goToPage}
            withEdges
            getControlProps={(control) => ({ 'aria-label': paginationLabels[control] })}
          />
        </>
      )}
    </Stack>
  )
}

function EmployeesTable({ employees }: { employees: Employee[] }) {
  return (
    <Table.ScrollContainer minWidth={900}>
      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Code</Table.Th>
            <Table.Th>Name</Table.Th>
            <Table.Th>Job title</Table.Th>
            <Table.Th>Department</Table.Th>
            <Table.Th>Country</Table.Th>
            <Table.Th style={{ textAlign: 'right' }}>Salary</Table.Th>
            <Table.Th>Status</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {employees.map((employee) => (
            <Table.Tr key={employee.id}>
              <Table.Td>{employee.employee_code}</Table.Td>
              <Table.Td>{employee.full_name}</Table.Td>
              <Table.Td>{employee.job_title}</Table.Td>
              <Table.Td>{employee.department}</Table.Td>
              <Table.Td>{employee.country.name}</Table.Td>
              <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                {formatMoney(employee.current_salary, employee.currency)}
              </Table.Td>
              <Table.Td>
                <Badge color={employee.status === 'active' ? 'green' : 'gray'} variant="light">
                  {employee.status === 'active' ? 'Active' : 'Left'}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

// A missing or malformed ?page= means page 1 (same rule as the API: a positive whole number).
function pageFrom(value: string | null): number {
  const page = Number(value)
  return value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(page) ? page : 1
}
