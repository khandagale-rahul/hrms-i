import { Alert, Group, Loader, Table, Text } from '@mantine/core'
import { ApiError } from '../../api/client'
import { formatDate, formatMoney } from '../../format'

export function Loading() {
  return (
    <Group role="status" gap="xs">
      <Loader size="sm" />
      <Text>Loading figures…</Text>
    </Group>
  )
}

export function LoadError({ title, error }: { title: string; error: Error }) {
  return (
    <Alert color="red" title={title}>
      {error instanceof ApiError ? error.message : 'Could not reach the server. Try again.'}
    </Alert>
  )
}

const numeric = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const

export function NumberTh({ children }: { children: React.ReactNode }) {
  return <Table.Th style={{ textAlign: 'right' }}>{children}</Table.Th>
}

export function MoneyTd({ amount, currency }: { amount: string | null; currency: string }) {
  return <Table.Td style={numeric}>{amount === null ? '–' : formatMoney(amount, currency)}</Table.Td>
}

export function CountTd({ count, children }: { count: number; children?: React.ReactNode }) {
  return (
    <Table.Td style={numeric}>
      {count.toLocaleString('en-US')}
      {children}
    </Table.Td>
  )
}

export function RateTd({ currency, rate }: { currency: string; rate: string }) {
  return (
    <Table.Td c="dimmed">
      1 {currency} = {rate} USD
    </Table.Td>
  )
}

// "Rates of 1 December 2026." The rates usually share one date; list each one if not.
export function RatesNote({ dates, children }: { dates: string[]; children?: React.ReactNode }) {
  return (
    <Text size="sm" c="dimmed">
      Rates of {[...new Set(dates)].map(formatDate).join(', ')}. {children}
    </Text>
  )
}
