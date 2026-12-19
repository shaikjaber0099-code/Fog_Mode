import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode; pageName?: string }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.pageName ?? 'page'}]`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="fm-card mx-auto max-w-[560px]">
          <h2 className="fm-heading">Signal interrupted on this page</h2>
          <p className="text-sm" style={{ color: 'var(--mute)' }}>
            {this.state.message || 'An unexpected rendering issue occurred.'}
          </p>
          <button
            type="button"
            className="fm-btn go mt-3"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Reload section
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
