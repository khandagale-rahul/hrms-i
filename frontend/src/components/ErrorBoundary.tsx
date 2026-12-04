import { Alert, Button } from '@mantine/core'
import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; resetKey: string }
type State = { failed: boolean }

// Catches an error while a page renders, so HR sees a message and a way out instead of a
// blank page. React has no hook for this, hence the class. AppShell passes the URL as
// `resetKey`, so moving to another page, tab or filter tries again. (Keying the boundary by
// the URL instead would remount the page, and lose its state, on every search keystroke.)
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Alert color="red" title="Something went wrong on this page" role="alert">
        <Button mt="sm" variant="light" color="red" onClick={() => window.location.reload()}>
          Reload the page
        </Button>
      </Alert>
    )
  }
}
