import { useEffect, useState } from 'react'
import { fetchHealth } from '../api/health'

type ApiStatus = 'checking' | 'ok' | 'unavailable'

const statusLabels: Record<ApiStatus, string> = {
  checking: 'API: checking…',
  ok: 'API: ok',
  unavailable: 'API: unavailable',
}

// Placeholder home page until the employee list lands in M3.
export function HomePage() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking')

  useEffect(() => {
    let cancelled = false

    fetchHealth()
      .then((health) => {
        if (!cancelled) setApiStatus(health.status === 'ok' ? 'ok' : 'unavailable')
      })
      .catch(() => {
        if (!cancelled) setApiStatus('unavailable')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return <p role="status">{statusLabels[apiStatus]}</p>
}
