import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { renderWithProviders } from '../test/render'
import { ErrorBoundary } from './ErrorBoundary'

function Broken(): never {
  throw new Error('render failed')
}

function Page({ broken }: { broken: boolean }) {
  return broken ? <Broken /> : <p>Page</p>
}

describe('ErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows its children when nothing fails', () => {
    renderWithProviders(
      <ErrorBoundary resetKey="/a">
        <p>Page</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('Page')).toBeInTheDocument()
  })

  it('shows a message and a reload button instead of a blank page when a page fails', () => {
    // React logs the caught error; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(
      <ErrorBoundary resetKey="/a">
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong on this page')
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument()
  })

  it('tries again when the URL changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(
      <ErrorBoundary resetKey="/insights?view=compare">
        <Page broken />
      </ErrorBoundary>,
      { wrapper: ({ children }: { children: ReactNode }) => <MantineProvider env="test">{children}</MantineProvider> },
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(
      <ErrorBoundary resetKey="/insights?view=cost">
        <Page broken={false} />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Page')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
