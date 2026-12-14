import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SiteBackground } from './SiteBackground';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          displayMessage = `Data access error (${parsed.operationType} on ${parsed.path ?? 'resource'}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="relative min-h-screen flex items-center justify-center p-6">
          <SiteBackground />
          <div className="relative z-10 max-w-lg w-full bg-white/95 dark:bg-[#131D17]/95 backdrop-blur-sm border border-slate-200 dark:border-[#26362C] rounded-xl p-8">
            <h2 className="text-xl font-semibold text-[#111C16] dark:text-[#EDF5EF] mb-2">
              Unable to complete request
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#9BB0A3] mb-6 leading-relaxed">{displayMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              Reload villageAgriConnect
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
