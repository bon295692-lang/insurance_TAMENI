"use client";

import { useApp } from "@/components/providers/AppProvider";
import { CloseIcon } from "./Icons";

export function ToastHost() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="taam-toast-host" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`taam-toast taam-toast--${toast.kind}`}>
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={() => dismissToast(toast.id)} aria-label="إغلاق">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
