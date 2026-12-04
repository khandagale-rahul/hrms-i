import { Stack, Table, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { fetchCostBreakdown, type CostBreakdown as Breakdown } from '../../api/insights'
import { formatMoney } from '../../format'
import { CountTd, LoadError, Loading, MoneyTd, NumberTh, RateTd, RatesNote } from './shared'

// Headcount and annual salary cost of active employees, by country and by department.
export function CostBreakdown() {
  const { data, error, isFetching } = useQuery({
    queryKey: ['insights', 'cost_breakdown'],
    queryFn: fetchCostBreakdown,
  })

  if (isFetching && !data) return <Loading />
  if (error) return <LoadError title="Could not load the figures" error={error} />
  if (!data) return null
  if (data.headcount === 0 || data.usd_total === null) return <Text>No active employees.</Text>

  return (
    <Stack>
      <Text>
        {data.headcount.toLocaleString('en-US')} active employees cost {formatMoney(data.usd_total, 'USD')} a year.
      </Text>
      <ByCountry breakdown={data} usdTotal={data.usd_total} />
      <ByDepartment breakdown={data} usdTotal={data.usd_total} />
      <RatesNote dates={data.by_country.map((row) => row.rate_date)}>
        Department costs convert each salary at its country's rate. Each figure is rounded to the cent on its own,
        so the rows can differ from the total by a few cents.
      </RatesNote>
    </Stack>
  )
}

type TableProps = { breakdown: Breakdown; usdTotal: string }

function ByCountry({ breakdown, usdTotal }: TableProps) {
  return (
    <Stack gap="xs">
      <Title order={3} size="h4">
        By country
      </Title>
      <Table.ScrollContainer minWidth={640}>
        <Table striped aria-label="Cost by country">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Country</Table.Th>
              <NumberTh>Employees</NumberTh>
              <NumberTh>Local currency</NumberTh>
              <NumberTh>USD</NumberTh>
              <Table.Th>Rate</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {breakdown.by_country.map(({ country, headcount, local_total, usd_total, usd_rate }) => (
              <Table.Tr key={country.id}>
                <Table.Td>{country.name}</Table.Td>
                <CountTd count={headcount} />
                <MoneyTd amount={local_total} currency={country.currency} />
                <MoneyTd amount={usd_total} currency="USD" />
                <RateTd currency={country.currency} rate={usd_rate} />
              </Table.Tr>
            ))}
          </Table.Tbody>
          <TotalRow headcount={breakdown.headcount} usdTotal={usdTotal} before={1} after={1} />
        </Table>
      </Table.ScrollContainer>
    </Stack>
  )
}

function ByDepartment({ breakdown, usdTotal }: TableProps) {
  return (
    <Stack gap="xs">
      <Title order={3} size="h4">
        By department
      </Title>
      <Table striped maw={560} aria-label="Cost by department in USD">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Department</Table.Th>
            <NumberTh>Employees</NumberTh>
            <NumberTh>USD</NumberTh>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {breakdown.by_department.map(({ department, headcount, usd_total }) => (
            <Table.Tr key={department.id}>
              <Table.Td>{department.name}</Table.Td>
              <CountTd count={headcount} />
              <MoneyTd amount={usd_total} currency="USD" />
            </Table.Tr>
          ))}
        </Table.Tbody>
        <TotalRow headcount={breakdown.headcount} usdTotal={usdTotal} before={0} after={0} />
      </Table>
    </Stack>
  )
}

// The overall total under a table. `before`/`after` are the empty cells around the USD column.
function TotalRow({ headcount, usdTotal, before, after }: { headcount: number; usdTotal: string; before: number; after: number }) {
  const empty = (count: number, key: string) =>
    Array.from({ length: count }, (_, index) => <Table.Td key={`${key}${index}`} />)

  return (
    <Table.Tfoot>
      <Table.Tr fw={700}>
        <Table.Td>Total</Table.Td>
        <CountTd count={headcount} />
        {empty(before, 'before')}
        <MoneyTd amount={usdTotal} currency="USD" />
        {empty(after, 'after')}
      </Table.Tr>
    </Table.Tfoot>
  )
}
