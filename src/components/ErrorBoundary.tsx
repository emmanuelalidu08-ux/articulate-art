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
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center shadow-sm">
            <h1 className="font-serif text-3xl text-[#1C1917] mb-3">Something went wrong</h1>
            <p className="text-sm text-[#57534E] mb-6 leading-relaxed">
              We encountered an unexpected issue loading this view. Please refresh or return to the gallery.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="px-6 py-2.5 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-lg hover:bg-[#B4532A] transition-colors"
            >
              Return to Gallery
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
