import { formatDate, formatMoney } from './format'

describe('formatMoney', () => {
  it('formats a decimal string in its currency', () => {
    expect(formatMoney('54000.50', 'GBP')).toBe('£54,000.50')
  })

  it('uses the currency’s own decimal places', () => {
    expect(formatMoney('10580000.00', 'JPY')).toBe('¥10,580,000')
  })

  it('falls back to the plain amount for an unknown currency code', () => {
    expect(formatMoney('100.00', 'NOT A CODE')).toBe('100.00 NOT A CODE')
  })

  it('keeps large amounts exact', () => {
    expect(formatMoney('9999999999.99', 'USD')).toBe('$9,999,999,999.99')
  })
})

describe('formatDate', () => {
  it('formats an ISO date with the month name', () => {
    expect(formatDate('2024-03-01')).toBe('1 March 2024')
  })

  it('returns anything that is not a date as is', () => {
    expect(formatDate('soon')).toBe('soon')
    expect(formatDate('2024-02-30')).toBe('2024-02-30')
  })
})
