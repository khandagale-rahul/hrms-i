import { employeeQueryKey } from './employees'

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
