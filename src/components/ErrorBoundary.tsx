import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BrandMark } from './BrandMark';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[EMS] render error:', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('ems_conversations_v1');
      localStorage.removeItem('ems_active_conversation_v1');
      localStorage.removeItem('ems_preferences_v1');
      localStorage.removeItem('ems_theme_v1');
      localStorage.removeItem('fil_conversations_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAF9F7] p-6 text-[#171614] dark:bg-[#111211] dark:text-[#F0EFEA]">
        <div className="w-full max-w-[420px] rounded-2xl border border-[#E5E1D9] bg-white p-6 text-center shadow-sm dark:border-[#2B2E2B] dark:bg-[#181A18]">
          <div className="mb-4 flex justify-center">
            <BrandMark size="lg" />
          </div>
          <h1 className="font-display text-xl font-semibold">
            EMS a rencontré une erreur d’affichage
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#625E57] dark:text-[#97948E]">
            Recharge la page pour reprendre, ou réinitialise le cache local si le problème persiste.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-xl bg-[#0F5C46] px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0A4534] dark:bg-[#34C697] dark:text-[#0B2219]"
            >
              Recharger EMS
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="rounded-xl border border-[#E2DDD3] bg-[#F4F2ED] px-4 py-2 text-[13.5px] font-medium text-[#171614] transition-colors hover:bg-[#E5E1D9] dark:border-[#2B2E2B] dark:bg-[#111211] dark:text-[#F0EFEA] dark:hover:bg-[#242724]"
            >
              Réinitialiser le cache
            </button>
          </div>
        </div>
      </div>
    );
  }
}
