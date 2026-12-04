import { employeeQueryKey, employeesCsvUrl } from './employees'

describe('employeeQueryKey', () => {
  it('gives the URL id and the saved number the same key', () => {
    expect(employeeQueryKey('07')).toEqual(employeeQueryKey(7))
  })

  it('reads the id as Rails does, from its leading digits', () => {
    for (const [id, key] of [['7abc', '7'], ['7.5', '7'], ['1e3', '1'], ['0x10', '0']]) {
      expect(employeeQueryKey(id)).toEqual(['employee', key])
    }
  })

  it('keeps a separate key for each id without digits', () => {
    expect(employeeQueryKey('abc')).not.toEqual(employeeQueryKey('xyz'))
  })
})

describe('employeesCsvUrl', () => {
  it('is the plain CSV path when nothing is set', () => {
    expect(employeesCsvUrl({})).toBe('/api/v1/employees.csv')
  })

  it('adds the search, filters and sort that are set, in the list’s order', () => {
    expect(employeesCsvUrl({ direction: 'desc', sort: 'salary', status: '', country_id: '2', q: 'ana' })).toBe(
      '/api/v1/employees.csv?q=ana&country_id=2&sort=salary&direction=desc',
    )
  })

  it('encodes the search text', () => {
    expect(employeesCsvUrl({ q: 'Anne-Marie & co' })).toBe('/api/v1/employees.csv?q=Anne-Marie+%26+co')
  })
})
