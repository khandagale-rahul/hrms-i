import { isDecimalInput, today } from './inputRules'

describe('today', () => {
  afterEach(() => vi.useRealTimers())

  it('is the date in Kolkata, like Rails, whatever the browser’s time zone', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 20:00 UTC on 1 March is 01:30 on 2 March in Kolkata.
    vi.setSystemTime(new Date('2026-03-01T20:00:00Z'))
    expect(today()).toBe('2026-03-02')
    // 18:00 UTC is 23:30 on 1 March there.
    vi.setSystemTime(new Date('2026-03-01T18:00:00Z'))
    expect(today()).toBe('2026-03-01')
  })
})

describe('isDecimalInput', () => {
  it.each(['', '5', '54000', '54000.', '54000.5', '54000.50', '.5', '9999999999.99'])('accepts %j', (value) => {
    expect(isDecimalInput(value)).toBe(true)
  })

  it.each(['-5', 'abc', '54,000', '1e5', '54000.505', '1.2.3', ' 5', '+5', '99999999999'])('refuses %j', (value) => {
    expect(isDecimalInput(value)).toBe(false)
  })
})
