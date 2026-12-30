import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class AdminErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Admin UI error boundary caught an error", error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <section className="admin-access-denied" role="alert">
        <div className="admin-access-card">
          <div className="admin-access-icon" aria-hidden="true">!</div>
          <h1>حدث خطأ غير متوقع</h1>
          <p>تعذر عرض هذا القسم. يمكنك إعادة المحاولة أو العودة إلى لوحة التحكم.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => this.setState({ error: null })}>
              إعادة المحاولة
            </button>
            <a className="btn-ghost" href="/dashboard">
              العودة إلى لوحة التحكم
            </a>
          </div>
        </div>
      </section>
    );
  }
}

export function AdminRouteFallback() {
  return (
    <div className="admin-route-loading" role="status" aria-live="polite">
      <span className="admin-spinner" aria-hidden="true" />
      <span>جاري التحميل...</span>
    </div>
  );
}
