export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message = `Request failed with status ${status}`) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  // Rails rejects state-changing requests that aren't JSON (CSRF defence).
  if (method !== 'GET') headers['Content-Type'] = 'application/json'

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    throw new ApiError(response.status, await errorMessage(response))
  }

  if (response.status === 204) return undefined as T

  try {
    return (await response.json()) as T
  } catch {
    // Empty or non-JSON body where JSON was expected
    throw new ApiError(response.status, 'Unexpected response from server')
  }
}

// Rails returns { error: "..." }; fall back to the default message otherwise.
async function errorMessage(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error
    }
  } catch {
    // Not JSON
  }
  return undefined
}

export function getJson<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export function deleteJson(path: string): Promise<void> {
  return request<void>('DELETE', path)
}
