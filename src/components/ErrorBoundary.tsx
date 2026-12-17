import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#DCE0FF] p-6 text-[#11131C] dark:bg-[#0F111A] dark:text-[#F1F4FF]">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[4px_4px_0px_#06070C]">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Something interrupted the studio
            </h1>
            <p className="mt-2 text-sm font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              Reload the session to restore your spatial audio workspace and account state.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-2 text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Voskchat
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
