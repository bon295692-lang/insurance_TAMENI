"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "taam-btn taam-btn--primary",
  secondary: "taam-btn taam-btn--secondary",
  outline: "taam-btn taam-btn--outline",
  ghost: "taam-btn taam-btn--ghost",
  danger: "taam-btn taam-btn--danger",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "taam-btn--sm",
  md: "",
  lg: "taam-btn--lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    leadingIcon,
    className = "",
    children,
    disabled,
    type = "button",
    ...props
  },
  ref,
) {
  const classes = [
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    fullWidth ? "taam-btn--full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="taam-spinner taam-spinner--sm" aria-hidden="true" /> : leadingIcon}
      <span>{children}</span>
    </button>
  );
});
