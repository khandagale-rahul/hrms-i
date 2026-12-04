import { ApiError, deleteJson, getJson, postJson } from './client'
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
