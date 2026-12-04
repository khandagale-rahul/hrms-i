import { Badge } from '@mantine/core'
import type { Employee } from '../api/employees'

export function StatusBadge({ status }: { status: Employee['status'] }) {
  return (
    <Badge color={status === 'active' ? 'green' : 'gray'} variant="light">
      {status === 'active' ? 'Active' : 'Left'}
    </Badge>
  )
}
