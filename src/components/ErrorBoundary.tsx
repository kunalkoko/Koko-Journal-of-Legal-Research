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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while loading the journal interface.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('KJLR Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBFBF9] flex items-center justify-center px-6 py-16">
          <div className="max-w-xl w-full bg-white border border-[#E6E3DA] p-8 md:p-10">
            <p className="text-xs tracking-widest uppercase text-[#8B6914] font-medium mb-3">
              Koko Journal of Legal Research (KJLR)
            </p>
            <h1 className="text-2xl font-serif text-[#0B1F3A] mb-3">
              Unable to complete the requested operation
            </h1>
            <p className="text-sm text-[#4A5568] leading-relaxed mb-6">
              A platform or permission error interrupted this view. Please reload the page or return to the journal homepage.
            </p>
            <p className="text-xs font-mono text-[#64748B] bg-[#F4F3EE] p-3 mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
              }}
              className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors"
            >
              Return to Homepage
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
