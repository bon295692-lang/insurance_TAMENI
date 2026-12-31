"use client";

import {
  brandAsset,
  cardLevelFor,
  cardThemeBackground,
  DEFAULT_CARD_THEME,
  detectCardBrand,
  formatCardPreviewCvv,
  formatCardPreviewExpiry,
  formatCardPreviewNumber,
  getCardTheme,
  type CardBrand
} from "@/lib/card-design";

export type PaymentCardStatus =
  | "blocked"
  | "confirmed"
  | "cancelled"
  | "pending"
  | "transferred";

export interface PaymentCardMeta {
  id?: string;
  name?: string;
  phone?: string;
  uuid?: string;
  brand?: string;
  bank?: string;
}

export interface PaymentCardPreviewProps {
  cardNumber?: string;
  cardholderName?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cvv?: string;
  brandType?: string;
  level?: string;
  bankName?: string;
  bankImage?: string;
  amount?: number | string;
  currency?: string;
  status?: PaymentCardStatus;
  showMeta?: boolean;
  meta?: PaymentCardMeta;
  className?: string;
  ariaLabel?: string;
}

const STATUS_LABELS: Record<PaymentCardStatus, string> = {
  blocked: "⛔ بطاقة محظورة",
  confirmed: "✓ مؤكد",
  cancelled: "✗ ملغي",
  pending: "⏳ قيد الانتظار",
  transferred: "↪ منقول"
};

const STATUS_CLASS: Record<PaymentCardStatus, string> = {
  blocked: "status-blocked-card",
  confirmed: "status-confirmed",
  cancelled: "status-cancelled",
  pending: "status-pending",
  transferred: "status-confirmed"
};

export function PaymentCardPreview({
  cardNumber = "",
  cardholderName = "",
  expiryMonth = "",
  expiryYear = "",
  cvv = "",
  brandType = "",
  level = "",
  bankName = "",
  bankImage = "",
  amount,
  currency = "SAR",
  status,
  showMeta = false,
  meta,
  className = "",
  ariaLabel = "معاينة بطاقة الدفع"
}: PaymentCardPreviewProps) {
  const theme = getCardTheme(bankName);
  const background = cardThemeBackground(theme);
  const logo = bankImage || theme?.image || DEFAULT_CARD_THEME.image;
  const resolvedBrand = (
    String(brandType || "").toUpperCase() || detectCardBrand(cardNumber)
  ) as CardBrand;
  const resolvedLevel = level || cardLevelFor(resolvedBrand) || "CARD";
  const numberValue = formatCardPreviewNumber(cardNumber);
  const numberIsPlaceholder = !String(cardNumber || "").trim();
  const brandLogo = brandAsset(resolvedBrand);
  const hasMeta = Boolean(
    showMeta &&
      (meta?.brand ||
        meta?.bank ||
        meta?.id ||
        meta?.name ||
        meta?.uuid ||
        meta?.phone ||
        resolvedBrand ||
        bankName)
  );

  return (
    <div
      className={`taam-payment-card${status === "blocked" ? " is-blocked" : ""}${
        className ? ` ${className}` : ""
      }`}
      dir="ltr"
      role="group"
      aria-label={ariaLabel}
    >
      <div className="payment-card-container">
        <div className="credit-card-box" style={{ background }}>
          <div className="credit-card-header">
            <div className="bank-wrap">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="bank-logo"
                  src={logo}
                  alt={bankName || "bank"}
                  loading="eager"
                />
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {status ? (
                <span className="card-status">
                  <span className={`status-badge ${STATUS_CLASS[status]}`}>
                    {STATUS_LABELS[status]}
                  </span>
                </span>
              ) : null}
              <div className="holder">{cardholderName || "غير محدد"}</div>
            </div>
          </div>

          <div className="card-number-display">
            <span className={numberIsPlaceholder ? "card-number-placeholder" : "card-number"}>
              {numberValue}
            </span>
          </div>

          <div className="card-details">
            <div className="card-detail">
              <div className="card-label">exp </div>
              <div className="card-value">
                {formatCardPreviewExpiry(expiryMonth, expiryYear)}
              </div>
            </div>
            <div className="card-detail">
              <div className="card-label">CVV</div>
              <div className="card-value">{formatCardPreviewCvv(cvv)}</div>
            </div>
            <div className="card-detail">
              <div className="card-label">level</div>
              <div className="card-value">{resolvedLevel}</div>
            </div>
          </div>

          {amount !== undefined && amount !== null && amount !== "" ? (
            <div className="card-amount flex items-center justify-between gap-2">
              <div>
                <div className="card-label">المبلغ</div>
                <div className="card-value-amount">
                  {typeof amount === "number" ? amount.toFixed(2) : amount} {currency}
                </div>
              </div>
              {brandLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="brand-mark" src={brandLogo} alt={resolvedBrand || "card"} />
              ) : null}
            </div>
          ) : null}
        </div>

        {hasMeta ? (
          <div className="taam-card-meta">
            <div className="taam-card-meta-row">
              <div className="taam-card-meta-pair">
                <span className="taam-card-meta-key">brand:</span>
                <span className="taam-card-meta-value">{meta?.brand || resolvedBrand || "—"}</span>
              </div>
              <div className="taam-card-meta-pair">
                <span className="taam-card-meta-key">bank:</span>
                <span className="taam-card-meta-value">
                  {meta?.bank || bankName || "غير محدد"}
                </span>
              </div>
            </div>
            {meta?.id || meta?.uuid ? (
              <div className="taam-card-meta-row">
                <div className="taam-card-meta-pair">
                  <span className="taam-card-meta-key">id:</span>
                  <span className="taam-card-meta-value">{meta?.id || meta?.uuid}</span>
                </div>
                {meta?.name ? (
                  <div className="taam-card-meta-pair">
                    <span className="taam-card-meta-key">name:</span>
                    <span className="taam-card-meta-value">{meta.name}</span>
                  </div>
                ) : null}
              </div>
            ) : null}
            {meta?.phone ? (
              <div className="taam-card-meta-row">
                <div className="taam-card-meta-pair">
                  <span className="taam-card-meta-key">phone:</span>
                  <span className="taam-card-meta-value" dir="ltr">
                    {meta.phone}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
