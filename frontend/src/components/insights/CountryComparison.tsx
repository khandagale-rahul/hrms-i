import { Badge, Select, Stack, Table, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { fetchCountryComparison } from '../../api/insights'
import { fetchReferenceData } from '../../api/referenceData'
import { CountTd, LoadError, Loading, MoneyTd, NumberTh, RateTd, RatesNote } from './shared'
import { FIGURES } from './figures'

// Pay in every country side by side, in USD, optionally for one job title (kept in the URL).
export function CountryComparison() {
  const [searchParams, setSearchParams] = useSearchParams()
  const jobTitleId = searchParams.get('job_title_id') ?? ''

  const { data, error, isFetching } = useQuery({
    queryKey: ['insights', 'country_comparison', { jobTitleId }],
    queryFn: () => fetchCountryComparison(jobTitleId),
  })

  function chooseJobTitle(value: string | null) {
    setSearchParams((params) => {
      if (value) params.set('job_title_id', value)
      else params.delete('job_title_id')
      return params
    })
  }

  return (
    <Stack>
      <JobTitleSelect value={jobTitleId} onChange={chooseJobTitle} />
      {isFetching && !data && <Loading />}
      {error && <LoadError title="Could not load the figures" error={error} />}
      {/* A failed refetch keeps the old data: hide it rather than show stale figures under the error. */}
      {data && !error && (data.countries.length === 0 ? (
        <Text>No active employees match.</Text>
      ) : (
        <>
          <Table.ScrollContainer minWidth={900}>
            <Table striped aria-label="Pay by country in USD">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Country</Table.Th>
                  <NumberTh>Employees</NumberTh>
                  {FIGURES.map(({ key, short }) => (
                    <NumberTh key={key}>{short}</NumberTh>
                  ))}
                  <Table.Th>Rate</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data.countries.map(({ country, headcount, small_group, usd_rate, usd }) => (
                  <Table.Tr key={country.id}>
                    <Table.Td>{country.name}</Table.Td>
                    <CountTd count={headcount}>
                      {small_group && (
                        <Badge color="yellow" variant="light" ml="xs">
                          small group
                        </Badge>
                      )}
                    </CountTd>
                    {FIGURES.map(({ key }) => (
                      <MoneyTd key={key} amount={usd[key]} currency="USD" />
                    ))}
                    <RateTd currency={country.currency} rate={usd_rate} />
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          <RatesNote dates={data.countries.map((row) => row.rate_date)}>
            Countries with no active employees in the group are not listed. Read small groups with care.
          </RatesNote>
        </>
      ))}
    </Stack>
  )
}

function JobTitleSelect({ value, onChange }: { value: string; onChange: (value: string | null) => void }) {
  const { data, error } = useQuery({ queryKey: ['reference_data'], queryFn: fetchReferenceData, staleTime: Infinity })

  return (
    <Stack gap="xs">
      {error && <LoadError title="Could not load the job titles" error={error} />}
      <Select
        label="Job title"
        placeholder="All job titles"
        data={(data?.job_titles ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
        value={value || null}
        onChange={onChange}
        clearable
        searchable
        maw={320}
      />
    </Stack>
  )
}
