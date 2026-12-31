export function RouteLoading({ label }: { label?: string }) {
  return (
    <div
      className="fixed inset-0 bg-blue-100/50  flex items-center justify-center z-50"
      role="status"
      aria-label={label ?? "جارٍ التحميل..."}
    >
      <div className="text-center">
        <div className="mb-6" />
        <div className="mb-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
        </div>
      </div>
    </div>
  );
}
