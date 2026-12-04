import { Center, Loader } from '@mantine/core'

export function LoadingScreen() {
  return (
    <Center py={64} role="status" aria-label="Loading">
      <Loader />
    </Center>
  )
}
