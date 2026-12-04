import {
  Alert,
  Anchor,
  Button,
  Group,
  Loader,
  Pagination,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { downloadEmployeesCsv, fetchEmployees, LIST_PARAMS, type Employee, type ListParams } from '../api/employees'
import { fetchReferenceData } from '../api/referenceData'
import { StatusBadge } from '../components/StatusBadge'
import { formatMoney } from '../format'
import { saveFile } from '../saveFile'

const paginationLabels = { first: 'First page', previous: 'Previous page', next: 'Next page', last: 'Last page' }

export function EmployeesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = pageFrom(searchParams.get('page'))
  const listParams = listParamsFrom(searchParams)
  const { q, country_id, department_id, job_title_id, status } = listParams
  const filtered = Boolean(q || country_id || department_id || job_title_id || status)
  const [exportError, setExportError] = useState<string | null>(null)

  const { data, error, isPending, isPlaceholderData } = useQuery({
    queryKey: ['employees', { page, ...listParams }],
    queryFn: () => fetchEmployees(page, listParams),
    placeholderData: keepPreviousData,
  })

  // Any change to the search, filters or sort starts again from page 1.
  function updateList(changes: ListParams) {
    setSearchParams((params) => {
      for (const [key, value] of Object.entries(changes)) {
        if (value) params.set(key, value)
        else params.delete(key)
      }
      params.delete('page')
      return params
    })
  }

  // First click sorts ascending; clicking the sorted column again reverses it.
  function sortBy(column: 'name' | 'salary') {
    const reverse = listParams.sort === column && listParams.direction !== 'desc'
    updateList({ sort: column, direction: reverse ? 'desc' : 'asc' })
  }

  function goToPage(next: number) {
    setSearchParams((params) => {
      params.set('page', String(next))
      return params
    })
  }

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Employees</Title>
        <Group gap="sm">
          <ExportCsvButton params={listParams} onError={setExportError} />
          <Button component={Link} to="/employees/new">
            Add employee
          </Button>
        </Group>
      </Group>
      {exportError && (
        <Alert color="red" title="Could not export employees" withCloseButton onClose={() => setExportError(null)}>
          {exportError}
        </Alert>
      )}
      <ListFilters params={listParams} filtered={filtered} onChange={updateList} />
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
      {data &&
        data.meta.total_count === 0 &&
        (isPlaceholderData ? (
          <Loader size="xs" aria-label="Loading page" />
        ) : (
          <Text>{filtered ? 'No employees match the search or filters' : 'No employees found'}</Text>
        ))}
      {data && data.meta.total_count > 0 && (
        <>
          {data.employees.length > 0 ? (
            <>
              <Group gap="xs">
                <Text c="dimmed">
                  {data.meta.total_count.toLocaleString('en-US')} {data.meta.total_count === 1 ? 'employee' : 'employees'} ·
                  Page {data.meta.page} of {data.meta.total_pages}
                </Text>
                {listParams.sort === 'salary' && <Text c="dimmed">· Salaries are sorted by their value in USD.</Text>}
                {isPlaceholderData && <Loader size="xs" aria-label="Loading page" />}
              </Group>
              <EmployeesTable employees={data.employees} params={listParams} onSort={sortBy} />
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

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'left', label: 'Left' },
]

function ListFilters({
  params,
  filtered,
  onChange,
}: {
  params: ListParams
  filtered: boolean
  onChange: (changes: ListParams) => void
}) {
  const { data, error } = useQuery({ queryKey: ['reference_data'], queryFn: fetchReferenceData, staleTime: Infinity })
  const query = params.q ?? ''
  const [text, setText] = useState(query)
  const [shownQuery, setShownQuery] = useState(query)

  // The URL's search changed (typing, Back, Forward): show it in the box, unless the box
  // already says the same apart from spaces the user is still typing.
  if (query !== shownQuery) {
    setShownQuery(query)
    if (text.trim() !== query) setText(query)
  }

  // Skips a search the box no longer shows (cleared, or replaced by Back or Forward),
  // and one that only differs from the URL by spaces.
  const search = useDebouncedCallback((value: string) => {
    if (value === text && value.trim() !== query) onChange({ q: value.trim() })
  }, 300)

  function clear() {
    search.cancel()
    setText('')
    onChange({ q: '', country_id: '', department_id: '', job_title_id: '', status: '' })
  }

  const options = (items: { id: number; name: string }[] = []) =>
    items.map((item) => ({ value: String(item.id), label: item.name }))

  return (
    <Stack gap="xs">
      {error && (
        <Alert color="red" title="Could not load the filter options">
          {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
        </Alert>
      )}
      <Group align="flex-end">
        <TextInput
          label="Search"
          placeholder="Name or employee code"
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value)
            search(event.currentTarget.value)
          }}
        />
        <Select
          label="Country"
          placeholder="All"
          data={options(data?.countries)}
          value={params.country_id ?? null}
          onChange={(value) => onChange({ country_id: value ?? '' })}
          clearable
        />
        <Select
          label="Department"
          placeholder="All"
          data={options(data?.departments)}
          value={params.department_id ?? null}
          onChange={(value) => onChange({ department_id: value ?? '' })}
          clearable
        />
        <Select
          label="Job title"
          placeholder="All"
          data={options(data?.job_titles)}
          value={params.job_title_id ?? null}
          onChange={(value) => onChange({ job_title_id: value ?? '' })}
          clearable
        />
        <Select
          label="Status"
          placeholder="All"
          data={statusOptions}
          value={params.status ?? null}
          onChange={(value) => onChange({ status: value ?? '' })}
          clearable
        />
        {filtered && (
          <Button variant="subtle" onClick={clear}>
            Clear filters
          </Button>
        )}
      </Group>
    </Stack>
  )
}

function SortableHeader({
  label,
  column,
  params,
  onSort,
  align,
}: {
  label: string
  column: 'name' | 'salary'
  params: ListParams
  onSort: (column: 'name' | 'salary') => void
  align?: 'right'
}) {
  const sorted = params.sort === column
  const descending = params.direction === 'desc'
  return (
    <Table.Th
      aria-sort={sorted ? (descending ? 'descending' : 'ascending') : 'none'}
      style={align ? { textAlign: align } : undefined}
    >
      <UnstyledButton fw={700} fz="sm" onClick={() => onSort(column)}>
        {label}
        {sorted && <span aria-hidden="true">{descending ? ' ↓' : ' ↑'}</span>}
      </UnstyledButton>
    </Table.Th>
  )
}

function EmployeesTable({
  employees,
  params,
  onSort,
}: {
  employees: Employee[]
  params: ListParams
  onSort: (column: 'name' | 'salary') => void
}) {
  return (
    <Table.ScrollContainer minWidth={900}>
      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Code</Table.Th>
            <SortableHeader label="Name" column="name" params={params} onSort={onSort} />
            <Table.Th>Job title</Table.Th>
            <Table.Th>Department</Table.Th>
            <Table.Th>Country</Table.Th>
            <SortableHeader label="Salary" column="salary" params={params} onSort={onSort} align="right" />
            <Table.Th>Status</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {employees.map((employee) => (
            <Table.Tr key={employee.id}>
              <Table.Td>{employee.employee_code}</Table.Td>
              <Table.Td>
                <Anchor component={Link} to={`/employees/${employee.id}`}>
                  {employee.full_name}
                </Anchor>
              </Table.Td>
              <Table.Td>{employee.job_title}</Table.Td>
              <Table.Td>{employee.department}</Table.Td>
              <Table.Td>{employee.country.name}</Table.Td>
              <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                {formatMoney(employee.current_salary, employee.currency)}
              </Table.Td>
              <Table.Td>
                <StatusBadge status={employee.status} />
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

function listParamsFrom(searchParams: URLSearchParams): ListParams {
  const params: ListParams = {}
  for (const key of LIST_PARAMS) {
    const value = searchParams.get(key)
    if (value) params[key] = value
  }
  return params
}

// Downloads every employee matching the list (all pages) as a CSV, through the API client
// so a 401 ends the session and Rails' error message shows here.
function ExportCsvButton({ params, onError }: { params: ListParams; onError: (message: string | null) => void }) {
  const [exporting, setExporting] = useState(false)

  async function exportCsv() {
    setExporting(true)
    onError(null)
    try {
      const file = await downloadEmployeesCsv(params)
      saveFile(file.blob, file.filename ?? 'employees.csv')
    } catch (e) {
      onError(e instanceof ApiError ? e.message : 'Could not reach the server. Try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Button variant="default" onClick={exportCsv} loading={exporting}>
      Export CSV
    </Button>
  )
}
