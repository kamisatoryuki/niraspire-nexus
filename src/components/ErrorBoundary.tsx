import React from 'react';
import { Button } from './ui';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-lg p-6">
            <h1 className="text-base font-display font-semibold text-[#0F172A]">Something went wrong</h1>
            <p className="text-sm text-[#64748B] mt-2 break-words">{this.state.message}</p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Reload workspace
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
