"use client";

import type { ReactNode } from "react";
import { CloseIcon } from "./Icons";

export function Modal({
  open,
  title,
  children,
  onClose,
  maxWidth = 520,
  hideClose = false,
}: {
  open: boolean;
  title?: string;
  children: ReactNode;
  onClose?: () => void;
  maxWidth?: number;
  hideClose?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="taam-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="taam-modal" style={{ maxWidth }}>
        {(title || !hideClose) && (
          <div className="mb-4 flex items-center justify-between gap-4">
            {title ? <h3 className="text-lg font-bold text-slate-900">{title}</h3> : <span />}
            {!hideClose && onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                aria-label="إغلاق"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            ) : null}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
