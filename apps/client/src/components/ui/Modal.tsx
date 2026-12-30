"use client";

import { useId, type ReactNode } from "react";
import { CloseIcon } from "./Icons";
import { useFocusTrap } from "@/hooks/useFocusTrap";

export function Modal({
  open,
  title,
  children,
  onClose,
  maxWidth = 520,
  hideClose = false,
  closeOnBackdrop = true,
}: {
  open: boolean;
  title?: string;
  children: ReactNode;
  onClose?: () => void;
  maxWidth?: number;
  hideClose?: boolean;
  closeOnBackdrop?: boolean;
}) {
  const titleId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onClose);
  if (!open) return null;
  return (
    <div className="taam-modal-backdrop" role="presentation">
      {closeOnBackdrop && onClose ? (
        <button
          type="button"
          className="taam-modal-backdrop-button"
          aria-label="إغلاق النافذة"
          onClick={onClose}
        />
      ) : null}
      <div
        ref={dialogRef}
        className="taam-modal"
        style={{ maxWidth }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
      >
        {(title || !hideClose) && (
          <div className="mb-4 flex items-center justify-between gap-4">
            {title ? (
              <h3 id={titleId} className="text-lg font-bold text-slate-900">
                {title}
              </h3>
            ) : (
              <span />
            )}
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
