// Stubs fetch with canned responses keyed by "METHOD /path".
// Each value is a function so every call gets a fresh Response.
type Routes = Record<string, () => Response | Promise<Response>>

export function stubApi(routes: Routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const method = (init?.method ?? 'GET').toUpperCase()
    const key = `${method} ${String(input)}`
    const respond = routes[key]
    if (!respond) throw new Error(`Unexpected request: ${key}`)
    return Promise.resolve(respond())
  })
}

export const unauthorized = () =>
  Response.json({ error: 'Not logged in' }, { status: 401 })

export const healthOk = () => Response.json({ status: 'ok' })
