import { Stack, Tabs, Title } from '@mantine/core'
import { useSearchParams } from 'react-router'
import { CostBreakdown } from '../components/insights/CostBreakdown'
import { CountryComparison } from '../components/insights/CountryComparison'
import { PayInCountry } from '../components/insights/PayInCountry'

const VIEWS = { pay: 'Pay in a country', compare: 'Compare countries', cost: 'Cost' } as const
type View = keyof typeof VIEWS

function isView(value: string | null): value is View {
  return value !== null && Object.hasOwn(VIEWS, value)
}

// Insights in three tabs. The tab is in the URL (?view=); switching tabs drops the other choices.
export function InsightsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view = searchParams.get('view')
  const current: View = isView(view) ? view : 'pay'

  function choose(value: string | null) {
    if (!isView(value) || value === current) return
    setSearchParams(value === 'pay' ? {} : { view: value })
  }

  return (
    <Stack>
      <Title order={2}>Insights</Title>
      <Tabs value={current} onChange={choose} keepMounted={false}>
        <Tabs.List mb="md">
          {Object.entries(VIEWS).map(([value, label]) => (
            <Tabs.Tab key={value} value={value}>
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="pay">
          <PayInCountry />
        </Tabs.Panel>
        <Tabs.Panel value="compare">
          <CountryComparison />
        </Tabs.Panel>
        <Tabs.Panel value="cost">
          <CostBreakdown />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
