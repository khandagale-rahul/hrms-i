/** Rails' validation errors: messages by field name, e.g. { email: ["has already been taken"] }. */
export type FieldErrors = Record<string, string[]>

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors

  constructor(status: number, message = `Request failed with status ${status}`, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

// Session calls handle their own 401s ("not logged in", "wrong password").
const SESSION_PATH = '/api/v1/session'

let unauthorizedHandler: (() => void) | null = null

// Each session gets a generation. A 401 only ends the session its request was sent in,
// so a late 401 from before a new login (or a second 401 from the same session) is ignored.
let sessionGeneration = 0

/** Runs the handler whenever an API call returns 401 (the session has ended). Returns an unsubscribe function. */
export function onUnauthorized(handler: () => void): () => void {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null
  }
}

// Sends the request and raises ApiError for any non-2xx response (running the 401 handler).
async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const generation = sessionGeneration
  const isSessionCall = path.split('?')[0] === SESSION_PATH
  const headers: Record<string, string> = { Accept: 'application/json' }
  // Rails rejects state-changing requests that aren't JSON (CSRF defence).
  if (method !== 'GET') headers['Content-Type'] = 'application/json'

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    if (response.status === 401 && !isSessionCall && generation === sessionGeneration) {
      sessionGeneration++
      unauthorizedHandler?.()
    }
    const { message, fieldErrors } = await errorDetails(response)
    throw new ApiError(response.status, message, fieldErrors)
  }

  // Logging in starts a new session.
  if (isSessionCall && method === 'POST') sessionGeneration++

  return response
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body)
  if (response.status === 204) return undefined as T

  try {
    return (await response.json()) as T
  } catch {
    // Empty or non-JSON body where JSON was expected
    throw new ApiError(response.status, 'Unexpected response from server')
  }
}

// Rails returns { error: "..." }, or { errors: { field: [...] } } for validation.
// Anything else falls back to the default message and no field errors.
async function errorDetails(response: Response): Promise<{ message?: string; fieldErrors?: FieldErrors }> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    return {} // Not JSON
  }
  if (!body || typeof body !== 'object') return {}

  const message = 'error' in body && typeof body.error === 'string' ? body.error : undefined
  const fieldErrors = 'errors' in body && isFieldErrors(body.errors) ? body.errors : undefined
  return { message, fieldErrors }
}

function isFieldErrors(value: unknown): value is FieldErrors {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((messages) => Array.isArray(messages) && messages.every((m) => typeof m === 'string'))
  )
}

export function getJson<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export function patchJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>('PATCH', path, body)
}

export function deleteJson(path: string): Promise<void> {
  return request<void>('DELETE', path)
}

/** A file the server sent, with the filename from its Content-Disposition header (null if none). */
export type DownloadedFile = { blob: Blob; filename: string | null }

/** Downloads a file (e.g. a CSV). Errors and 401s are handled as for the JSON calls. */
export async function getFile(path: string): Promise<DownloadedFile> {
  const response = await send('GET', path)
  const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? null
  return { blob: await response.blob(), filename }
}
