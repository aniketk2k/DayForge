import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
  resetKey?: string
}

type ErrorBoundaryState = {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HabitTrack feature failed to render', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <section className="card p-8 text-center" role="alert">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">This section could not be loaded</h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">Your saved workspace is safe. Reload the page to try again.</p>
        <button className="btn-primary mt-5" type="button" onClick={() => window.location.reload()}>
          Reload HabitTrack
        </button>
      </section>
    )
  }
}
