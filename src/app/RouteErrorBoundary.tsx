import { Component, type ReactNode } from 'react'
import { buttonClasses } from '../ui/Button'
import { PageHeading } from '../ui/PageHeading'

type Props = {
  /** The current path: when it changes, a caught error is forgotten and the new page renders. */
  resetKey: string
  children: ReactNode
}

type State = { failed: boolean; key: string }

/**
 * Catches a page that fails to render, most often a page's chunk that is gone after a new deploy
 * or a rollback (reloadOnStaleChunk.ts reloads once first). Only the page area shows the failure:
 * the navigation and footer stay, so the visitor can go elsewhere, and going elsewhere clears it.
 */
export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page">
        <PageHeading>This page did not load.</PageHeading>
        <p className="page-lede">The site may have changed since you opened it. A reload fetches the new one.</p>
        <p>
          <button type="button" className={buttonClasses('primary')} onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </p>
      </div>
    )
  }
}
