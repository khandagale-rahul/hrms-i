import { Alert, Card, Group, Loader, Select, Stack, Table, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { fetchPayDistribution, type PayDistribution, type PayFigures } from '../api/insights'
import { fetchReferenceData } from '../api/referenceData'
import { formatDate, formatMoney } from '../format'

const FIGURES: { key: keyof PayFigures; label: string }[] = [
  { key: 'min', label: 'Min' },
  { key: 'p25', label: '25th percentile' },
  { key: 'median', label: 'Median' },
  { key: 'average', label: 'Average' },
  { key: 'p75', label: '75th percentile' },
  { key: 'max', label: 'Max' },
]

// What a country pays: pick a country (and optionally a job title); the choice lives in the URL.
export function InsightsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const countryId = searchParams.get('country_id') ?? ''
  const jobTitleId = searchParams.get('job_title_id') ?? ''

  const { data, error, isFetching } = useQuery({
    queryKey: ['insights', 'pay_distribution', { countryId, jobTitleId }],
    queryFn: () => fetchPayDistribution(countryId, jobTitleId),
    enabled: Boolean(countryId),
  })

  function choose(key: 'country_id' | 'job_title_id', value: string | null) {
    setSearchParams((params) => {
      if (value) params.set(key, value)
      else params.delete(key)
      return params
    })
  }

  return (
    <Stack>
      <Title order={2}>Pay in a country</Title>
      <Choices countryId={countryId} jobTitleId={jobTitleId} onChange={choose} />
      {!countryId && <Text>Pick a country to see what it pays.</Text>}
      {countryId && isFetching && !data && (
        <Group role="status" gap="xs">
          <Loader size="sm" />
          <Text>Loading figures…</Text>
        </Group>
      )}
      {countryId && error && (
        <Alert color="red" title="Could not load the figures">
          {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
        </Alert>
      )}
      {/* A failed refetch keeps the old data: hide it rather than show stale figures under the error. */}
      {countryId && data && !error && <PayCard distribution={data} />}
    </Stack>
  )
}

function Choices({
  countryId,
  jobTitleId,
  onChange,
}: {
  countryId: string
  jobTitleId: string
  onChange: (key: 'country_id' | 'job_title_id', value: string | null) => void
}) {
  const { data, error } = useQuery({ queryKey: ['reference_data'], queryFn: fetchReferenceData, staleTime: Infinity })
  const options = (items: { id: number; name: string }[] = []) =>
    items.map((item) => ({ value: String(item.id), label: item.name }))

  return (
    <Stack gap="xs">
      {error && (
        <Alert color="red" title="Could not load the countries and job titles">
          {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
        </Alert>
      )}
      <Group align="flex-end">
        <Select
          label="Country"
          placeholder="Pick a country"
          data={options(data?.countries)}
          value={countryId || null}
          onChange={(value) => onChange('country_id', value)}
          searchable
        />
        <Select
          label="Job title"
          placeholder="All job titles"
          data={options(data?.job_titles)}
          value={jobTitleId || null}
          onChange={(value) => onChange('job_title_id', value)}
          clearable
          searchable
        />
      </Group>
    </Stack>
  )
}

function PayCard({ distribution }: { distribution: PayDistribution }) {
  const { country, job_title, headcount, small_group, usd_rate, rate_date, local, usd } = distribution
  const group = job_title ? `${job_title.name} in ${country.name}` : country.name

  return (
    <Card withBorder>
      <Stack>
        <div>
          <Title order={3} size="h4">
            {group}
          </Title>
          <Text c="dimmed">
            {headcount.toLocaleString('en-US')} active {headcount === 1 ? 'employee' : 'employees'}
          </Text>
        </div>
        {small_group && (
          <Alert color="yellow" role="note">
            Only {headcount} {headcount === 1 ? 'employee' : 'employees'}: read these figures with care.
          </Alert>
        )}
        {headcount === 0 ? (
          <Text>No active employees match.</Text>
        ) : (
          <>
            <Table striped maw={560}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Figure</Table.Th>
                  <Table.Th style={{ textAlign: 'right' }}>{country.currency}</Table.Th>
                  <Table.Th style={{ textAlign: 'right' }}>USD</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {FIGURES.map(({ key, label }) => (
                  <Table.Tr key={key}>
                    <Table.Td>{label}</Table.Td>
                    <Money amount={local[key]} currency={country.currency} />
                    <Money amount={usd[key]} currency="USD" />
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Text size="sm" c="dimmed">
              1 {country.currency} = {usd_rate} USD, rate of {formatDate(rate_date)}
            </Text>
          </>
        )}
      </Stack>
    </Card>
  )
}

function Money({ amount, currency }: { amount: string | null; currency: string }) {
  return (
    <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
      {amount === null ? '–' : formatMoney(amount, currency)}
    </Table.Td>
  )
}
