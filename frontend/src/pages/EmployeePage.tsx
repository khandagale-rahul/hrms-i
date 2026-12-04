import { Alert, Anchor, Button, Group, Loader, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { employeeQueryKey, fetchEmployee } from '../api/employees'
import { MarkAsLeaver } from '../components/MarkAsLeaver'
import { SalaryHistory } from '../components/SalaryHistory'
import { StatusBadge } from '../components/StatusBadge'
import { formatDate, formatMoney } from '../format'

export function EmployeePage() {
  const { id = '' } = useParams()
  const { data: employee, error, isPending } = useQuery({ queryKey: employeeQueryKey(id), queryFn: () => fetchEmployee(id) })

  return (
    <Stack>
      <Anchor component={Link} to="/employees" size="sm">
        ← Employees
      </Anchor>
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
        <>
          <Group justify="space-between" align="flex-start">
            <Stack gap={4}>
              <Group gap="sm">
                <Title order={2}>{employee.full_name}</Title>
                <StatusBadge status={employee.status} />
              </Group>
              <Text c="dimmed">{employee.employee_code}</Text>
            </Stack>
            <Group gap="sm">
              <Button component={Link} to={`/employees/${employee.id}/edit`} variant="default">
                Edit
              </Button>
              {employee.status === 'active' && <MarkAsLeaver key={employee.id} employee={employee} />}
            </Group>
          </Group>
          <Paper withBorder p="lg">
            <SimpleGrid component="dl" cols={{ base: 1, sm: 2, md: 3 }} m={0}>
              <Detail label="Email">{employee.email}</Detail>
              <Detail label="Job title">{employee.job_title}</Detail>
              <Detail label="Department">{employee.department}</Detail>
              <Detail label="Country">{employee.country.name}</Detail>
              <Detail label="Salary">{formatMoney(employee.current_salary, employee.currency)}</Detail>
              <Detail label="Hire date">{formatDate(employee.hire_date)}</Detail>
              {employee.left_on && <Detail label="Left on">{formatDate(employee.left_on)}</Detail>}
            </SimpleGrid>
          </Paper>
          {/* Keyed so a typed change or its errors don't carry over to another employee. */}
          <SalaryHistory key={employee.id} employee={employee} />
        </>
      )}
    </Stack>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text component="dt" size="sm" c="dimmed">
        {label}
      </Text>
      <Text component="dd" m={0}>
        {children}
      </Text>
    </div>
  )
}
