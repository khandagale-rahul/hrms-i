import { Route, Routes } from 'react-router'
import { EditEmployeePage } from '../pages/EditEmployeePage'
import { EmployeePage } from '../pages/EmployeePage'
import { NewEmployeePage } from '../pages/NewEmployeePage'
import { LocationProbe } from './LocationProbe'
import { renderWithProviders } from './render'

// The employee pages with their real routes, so tests can follow links and redirects between them.
export function renderEmployeeRoute(route: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/employees" element={<p>Employee list</p>} />
        <Route path="/employees/new" element={<NewEmployeePage />} />
        <Route path="/employees/:id" element={<EmployeePage />} />
        <Route path="/employees/:id/edit" element={<EditEmployeePage />} />
      </Routes>
      <LocationProbe />
    </>,
    { route },
  )
}

/** The parsed JSON body of the first request sent with this method. */
export function requestBody(fetchSpy: { mock: { calls: unknown[][] } }, method: string): unknown {
  const call = fetchSpy.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === method)
  return call && JSON.parse((call[1] as RequestInit).body as string)
}
