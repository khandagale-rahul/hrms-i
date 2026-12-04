import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { employeeQueryKey, type Employee } from '../api/employees'
import { markAsLeft } from '../api/leavings'
import { today } from '../inputRules'

// A button that opens a dialog asking for the leaving date. Rails checks the date; its error
// shows under the field, and any other error above the buttons. The saved employee replaces
// the cached one, so the page shows the new status at once.
export function MarkAsLeaver({ employee }: { employee: Employee }) {
  const queryClient = useQueryClient()
  const [opened, setOpened] = useState(false)
  const [leftOn, setLeftOn] = useState('')
  const [dateError, setDateError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function open() {
    setLeftOn('')
    setDateError(undefined)
    setError(null)
    setOpened(true)
  }

  // Closing while a save runs would let its result land in a reopened dialog.
  function close() {
    if (!submitting) setOpened(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setDateError(undefined)
    setError(null)
    try {
      const updated = await markAsLeft(employee.id, { left_on: leftOn })
      // A refetch that started before the save would otherwise put the old status back.
      await queryClient.cancelQueries({ queryKey: employeeQueryKey(employee.id) })
      queryClient.setQueryData(employeeQueryKey(employee.id), updated)
      void queryClient.invalidateQueries({ queryKey: ['employees'] })
      setOpened(false)
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length > 0) {
        const { left_on, ...others } = e.fieldErrors
        setDateError(left_on?.join(', '))
        const otherMessages = Object.values(others).flat()
        if (otherMessages.length > 0) {
          setError(otherMessages.join(', '))
          // Such as "already left": the cached employee is out of date, so reload it.
          void queryClient.invalidateQueries({ queryKey: employeeQueryKey(employee.id) })
        }
      } else {
        setError(e instanceof ApiError ? e.message : 'Could not reach the server. Try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button variant="light" color="red" onClick={open}>
        Mark as leaver
      </Button>
      <Modal opened={opened} onClose={close} title="Mark as leaver">
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="sm">
            <Text size="sm">
              {employee.full_name} will be shown as left. Their record and salary history are kept.
            </Text>
            <TextInput
              label="Leaving date"
              description="On or after the hire date and the latest salary change, up to today"
              type="date"
              max={today()}
              withAsterisk
              value={leftOn}
              onChange={(e) => setLeftOn(e.target.value)}
              error={dateError}
            />
            {error && <Alert color="red">{error}</Alert>}
            <Group justify="flex-end">
              <Button variant="default" onClick={close} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" color="red" loading={submitting}>
                Mark as leaver
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  )
}
