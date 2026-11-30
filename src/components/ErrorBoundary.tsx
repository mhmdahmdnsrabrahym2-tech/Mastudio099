import React from 'react';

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
    return { hasError: true, message: error.message };
  }

  override componentDidCatch(error: Error) {
    console.error('MA BUILDING UI Error:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080808] text-[#F5F2EB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#121212] border border-[#D4AF37]/30 rounded-lg p-8 space-y-4 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#D4AF37]">
              MA BUILDING
            </h1>
            <p className="text-sm text-[#A39F96]">
              An unexpected error occurred while rendering this view. Please reload the page.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
