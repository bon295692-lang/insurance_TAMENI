"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: (reset: () => void, error: Error) => ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== "undefined") {
      console.error("Client UI error boundary caught an error", error, info.componentStack);
    }
  }

  reset = (): void => this.setState({ error: null });

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(this.reset, this.state.error);
    return (
      <section role="alert" className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
        <div className="taam-card w-full">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600" aria-hidden="true">
            !
          </div>
          <h1 className="text-xl font-bold text-slate-900">حدث خطأ غير متوقع</h1>
          <p className="mt-2 text-sm leading-7 text-slate-600">
            تعذر عرض هذا القسم. يمكنك إعادة المحاولة أو العودة إلى الصفحة الرئيسية.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={this.reset} className="taam-btn taam-btn--primary">
              إعادة المحاولة
            </button>
            <a href="/" className="taam-btn taam-btn--outline">
              العودة للرئيسية
            </a>
          </div>
        </div>
      </section>
    );
  }
}
