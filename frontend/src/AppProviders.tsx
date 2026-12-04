import { MantineProvider } from '@mantine/core'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

type Props = {
  queryClient: QueryClient
  children: ReactNode
  /** "test" turns off Mantine's transitions and portals, so tests can see dropdown options. */
  mantineEnv?: 'default' | 'test'
}

export function AppProviders({ queryClient, children, mantineEnv = 'default' }: Props) {
  return (
    <MantineProvider defaultColorScheme="light" env={mantineEnv}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </MantineProvider>
  )
}
