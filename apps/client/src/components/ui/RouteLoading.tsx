export function RouteLoading({ label = "جارٍ التحميل..." }: { label?: string }) {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="taam-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
