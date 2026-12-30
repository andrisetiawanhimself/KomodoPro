import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || String(error) };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="h-screen w-screen flex flex-col items-center justify-center p-6 text-center gap-4"
          style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
        >
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="max-w-lg space-y-1">
            <div className="text-base font-semibold">Terjadi Kesalahan Render UI</div>
            <p className="text-xs opacity-75 font-mono break-all">{this.state.errorMessage}</p>
          </div>
          <button
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="h-9 px-4 rounded-md bg-dignity text-slate-950 text-xs font-semibold flex items-center gap-2 hover:bg-dignity-highlight"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Pulihkan Tampilan
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
