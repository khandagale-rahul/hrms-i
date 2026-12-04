import { ApiError } from './api/client'
import { shouldRetry } from './queryClient'

describe('shouldRetry', () => {
  it('does not retry client errors such as 401 or 400', () => {
    expect(shouldRetry(0, new ApiError(401))).toBe(false)
    expect(shouldRetry(0, new ApiError(400))).toBe(false)
  })

  it('retries a server error once', () => {
    expect(shouldRetry(0, new ApiError(500))).toBe(true)
    expect(shouldRetry(1, new ApiError(500))).toBe(false)
  })

  it('retries a network failure once', () => {
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true)
    expect(shouldRetry(1, new TypeError('Failed to fetch'))).toBe(false)
  })
})
