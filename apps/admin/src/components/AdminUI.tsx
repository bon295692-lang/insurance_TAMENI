import { useId, type ReactNode } from "react";
import { useAdminI18n } from "../context/LanguageContext";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { CloseIcon } from "./AdminIcons";

export const ui = {
  input: "ui-input w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white",
  // Reference modal input style from the local admin reference stylesheet
  inputRef: "w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white",
  primaryButton: "px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm inline-flex items-center justify-center gap-1.5",
  secondaryButton: "px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm inline-flex items-center justify-center gap-1.5",
  outlineButton: "px-3 py-2 rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 text-sm inline-flex items-center justify-center gap-1.5",
  dangerButton: "px-3 py-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 text-sm inline-flex items-center justify-center gap-1.5",
  dangerSolidButton: "px-4 py-2 text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors disabled:opacity-50 text-sm inline-flex items-center justify-center gap-1.5",
  iconButton: "inline-flex items-center justify-center rounded-md border border-gray-200 bg-white p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-50",
  card: "bg-white border border-gray-200 rounded-md",
  panelHeader: "px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2 flex-wrap",
  sectionTitle: "text-lg font-semibold text-gray-900",
  muted: "text-sm text-gray-500"
};

export function Alert({
  tone = "error",
  children,
  onRetry,
  retryLabel = "إعادة المحاولة"
}: {
  tone?: "error" | "success" | "info" | "warning";
  children: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  if (!children) return null;
  const cls =
    tone === "error"
      ? "text-red-700 text-sm bg-red-50 border border-red-200"
      : tone === "success"
        ? "text-green-700 text-sm bg-green-50 border border-green-200"
        : tone === "warning"
          ? "text-amber-800 text-sm bg-amber-50 border border-amber-200"
          : "text-blue-700 text-sm bg-blue-50 border border-blue-200";
  return (
    <div className={`${cls} rounded p-2.5 mb-3 flex flex-wrap items-center justify-between gap-2`} role={tone === "error" ? "alert" : "status"}>
      <div className="min-w-0">{children}</div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline underline-offset-2">
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state-item text-sm text-gray-500 text-center py-8 px-4">{children}</div>;
}

export function LoadingBlock({ children = "جاري التحميل..." }: { children?: ReactNode }) {
  return (
    <div className="p-4 text-sm text-gray-600 inline-flex items-center gap-2" role="status" aria-live="polite">
      <span className="admin-spinner" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children
}: {
  tone?: "neutral" | "blue" | "green" | "red" | "orange" | "purple";
  children: ReactNode;
}) {
  const map: Record<string, string> = {
    neutral: "bg-gray-100 text-gray-600",
    blue: "bg-blue-50 text-blue-700",
    green: "bg-green-50 text-green-700",
    red: "bg-red-50 text-red-700",
    orange: "bg-orange-50 text-orange-700",
    purple: "bg-purple-50 text-purple-700"
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${map[tone]}`}>{children}</span>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
        {description ? <p className="mt-1 text-sm text-gray-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  title,
  meta,
  actions,
  children,
  className = ""
}: {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-gray-200 rounded-md overflow-hidden ${className}`}>
      {title || meta || actions ? (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2 flex-wrap">
          <div className="font-semibold text-gray-900 text-sm">{title}</div>
          <div className="flex items-center gap-2 text-xs text-gray-600">
            {meta}
            {actions}
          </div>
        </div>
      ) : null}
      {children}
    </section>
  );
}

function DialogHeader({
  title,
  titleId,
  onClose,
  headerAction
}: {
  title: ReactNode;
  titleId: string;
  onClose: () => void;
  headerAction?: ReactNode;
}) {
  const { t } = useAdminI18n();
  return (
    <div className="flex justify-between items-center mb-4 gap-3">
      <h3 id={titleId} className="text-lg font-semibold text-gray-900 min-w-0">{title}</h3>
      <div className="flex items-center gap-2 shrink-0">
        {headerAction}
        <button
          type="button"
          onClick={onClose}
          className="text-gray-500 hover:text-gray-800 transition-colors shrink-0 rounded-md p-1 hover:bg-gray-100"
          title={t("إغلاق")}
          aria-label={t("إغلاق")}
        >
          <CloseIcon className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  title,
  onClose,
  children,
  size = "max-w-2xl",
  footer,
  headerAction,
  closeOnBackdrop = true
}: {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: string;
  footer?: ReactNode;
  headerAction?: ReactNode;
  closeOnBackdrop?: boolean;
}) {
  const titleId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onClose);
  const { t } = useAdminI18n();

  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[10000] ui-modal-overlay p-3 sm:p-4 ${size.includes("ui-admins-modal") ? "ui-admins-overlay" : ""}`}
      role="presentation"
    >
      {closeOnBackdrop ? (
        <button
          type="button"
          className="admin-backdrop-button"
          aria-label={t("إغلاق")}
          tabIndex={-1}
          onClick={onClose}
        />
      ) : null}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-white rounded-lg shadow-xl p-4 sm:p-6 w-full ${size} max-h-[90dvh] overflow-y-auto ui-modal-panel admin-dialog-panel`}
      >
        <DialogHeader title={title} titleId={titleId} onClose={onClose} headerAction={headerAction} />
        {children}
        {footer ? <div className="mt-4 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Accessible side sheet used for visitor details and long contextual panels. */
export function AdminDrawer({
  open,
  title,
  onClose,
  children,
  footer,
  headerAction,
  size = "max-w-xl"
}: {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  headerAction?: ReactNode;
  size?: string;
}) {
  const titleId = useId();
  const drawerRef = useFocusTrap<HTMLElement>(open, onClose);
  const { t } = useAdminI18n();

  if (!open) return null;
  return (
    <div className="admin-drawer-root" role="presentation">
      <button
        type="button"
        className="admin-backdrop-button"
        aria-label={t("إغلاق")}
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`admin-drawer-panel ${size}`}
      >
        <div className="admin-drawer-header">
          <DialogHeader title={title} titleId={titleId} onClose={onClose} headerAction={headerAction} />
        </div>
        <div className="admin-drawer-body">{children}</div>
        {footer ? <div className="admin-drawer-footer">{footer}</div> : null}
      </aside>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "تأكيد",
  cancelLabel = "إلغاء",
  tone = "danger",
  loading = false,
  onConfirm,
  onCancel
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useAdminI18n();
  return (
    <AdminModal
      open={open}
      title={t(title)}
      onClose={loading ? () => undefined : onCancel}
      size="max-w-md"
      footer={
        <>
          <button type="button" className={ui.outlineButton} onClick={onCancel} disabled={loading}>
            {t(cancelLabel)}
          </button>
          <button
            type="button"
            className={tone === "danger" ? ui.dangerSolidButton : ui.primaryButton}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? t("جاري الحفظ...") : t(confirmLabel)}
          </button>
        </>
      }
    >
      <div className="text-sm leading-7 text-gray-600">{typeof message === "string" ? t(message) : message}</div>
    </AdminModal>
  );
}
