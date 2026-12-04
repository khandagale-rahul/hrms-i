import { useLocation } from 'react-router'

/** Shows the current path, so tests can check where a link or redirect went. */
export function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}
