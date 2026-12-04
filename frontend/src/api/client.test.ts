import { ApiError, deleteJson, getJson, onUnauthorized, postJson } from './client'
import { stubApi } from '../test/stubApi'

describe('api client', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('posts JSON and returns the parsed body', async () => {
    const fetchSpy = stubApi({ 'POST /api/x': () => Response.json({ ok: true }, { status: 201 }) })

    await expect(postJson('/api/x', { a: 1 })).resolves.toEqual({ ok: true })
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/x',
      expect.objectContaining({
        method: 'POST',
        body: '{"a":1}',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    )
  })

  it('sends DELETE as JSON and handles the empty response', async () => {
    const fetchSpy = stubApi({ 'DELETE /api/x': () => new Response(null, { status: 204 }) })

    await expect(deleteJson('/api/x')).resolves.toBeUndefined()
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/x',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    )
  })

  it('raises ApiError when a success response other than 204 is empty', async () => {
    stubApi({ 'POST /api/x': () => new Response(null, { status: 201 }) })

    await expect(postJson('/api/x', {})).rejects.toMatchObject({
      status: 201,
      message: 'Unexpected response from server',
    })
  })

  it('raises ApiError with the status and the server message', async () => {
    stubApi({ 'GET /api/x': () => Response.json({ error: 'Nope' }, { status: 401 }) })

    const error = await getJson('/api/x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, message: 'Nope' })
  })

  it('raises ApiError when a success response is not JSON', async () => {
    stubApi({ 'GET /api/x': () => new Response('<html>', { status: 200 }) })

    await expect(getJson('/api/x')).rejects.toMatchObject({
      status: 200,
      message: 'Unexpected response from server',
    })
  })

  it('raises ApiError with a generic message when the body is not JSON', async () => {
    stubApi({ 'GET /api/x': () => new Response('oops', { status: 500 }) })

    await expect(getJson('/api/x')).rejects.toMatchObject({
      status: 500,
      message: 'Request failed with status 500',
    })
  })
})

describe('onUnauthorized', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calls the handler when an API call returns 401', async () => {
    stubApi({ 'GET /api/v1/employees': () => Response.json({ error: 'Not logged in' }, { status: 401 }) })
    const handler = vi.fn()
    const unsubscribe = onUnauthorized(handler)

    await expect(getJson('/api/v1/employees')).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
    unsubscribe()
  })

  it('leaves session calls to the auth code', async () => {
    stubApi({ 'GET /api/v1/session': () => Response.json({ error: 'Not logged in' }, { status: 401 }) })
    const handler = vi.fn()
    const unsubscribe = onUnauthorized(handler)

    await expect(getJson('/api/v1/session')).rejects.toMatchObject({ status: 401 })
    expect(handler).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('calls the handler for paths that only start like the session path', async () => {
    stubApi({ 'GET /api/v1/sessions': () => Response.json({ error: 'Not logged in' }, { status: 401 }) })
    const handler = vi.fn()
    const unsubscribe = onUnauthorized(handler)

    await expect(getJson('/api/v1/sessions')).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
    unsubscribe()
  })

  it('ends the session once when several requests from it get 401', async () => {
    stubApi({ 'GET /api/v1/employees': () => Response.json({ error: 'Not logged in' }, { status: 401 }) })
    const handler = vi.fn()
    const unsubscribe = onUnauthorized(handler)

    await Promise.allSettled([getJson('/api/v1/employees'), getJson('/api/v1/employees')])
    expect(handler).toHaveBeenCalledOnce()

    // A request sent after that belongs to a new session and is handled again.
    await expect(getJson('/api/v1/employees')).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('ignores a late 401 from a request sent before logging in again', async () => {
    let releaseLateResponse: (response: Response) => void = () => {}
    stubApi({
      'GET /api/v1/employees?page=2': () => new Promise<Response>((resolve) => (releaseLateResponse = resolve)),
      'POST /api/v1/session': () => Response.json({ email_address: 'hr@example.com' }, { status: 201 }),
    })
    const handler = vi.fn()
    const unsubscribe = onUnauthorized(handler)

    const late = getJson('/api/v1/employees?page=2')
    await postJson('/api/v1/session', { email_address: 'hr@example.com', password: 'x' })
    releaseLateResponse(Response.json({ error: 'Not logged in' }, { status: 401 }))

    await expect(late).rejects.toMatchObject({ status: 401 })
    expect(handler).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('stops calling the handler after unsubscribing', async () => {
    stubApi({ 'GET /api/v1/employees': () => Response.json({ error: 'Not logged in' }, { status: 401 }) })
    const handler = vi.fn()
    onUnauthorized(handler)()

    await expect(getJson('/api/v1/employees')).rejects.toMatchObject({ status: 401 })
    expect(handler).not.toHaveBeenCalled()
  })
})
