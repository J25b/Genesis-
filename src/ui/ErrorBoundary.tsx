// Friendly error boundary screen offering a Reload action if a rendering or runtime error occurs.
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected interruption occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Genesis ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full bg-[#0d0d14] flex items-center justify-center p-6">
          <div className="genesis-panel max-w-sm w-full rounded-xl p-6 text-center space-y-4">
            <h1 className="font-genesis-serif text-2xl font-bold text-[#d9a441]">
              The chronicle paused
            </h1>
            <p className="text-sm text-[#b8a98a]">
              Something went wrong while drawing the world. Your saved town remains safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="genesis-btn-gold w-full rounded-lg px-5 py-3 cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
