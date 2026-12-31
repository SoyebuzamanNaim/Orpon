"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type AriaAttributes,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { ProductIcon, type ProductIconName } from "./product-icon";

export function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
}) {
  return (
    <button
      type={type}
      className={`button ${variant === "primary" ? "" : variant} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const control = isValidElement<{
    id?: string;
    "aria-describedby"?: string;
    "aria-invalid"?: AriaAttributes["aria-invalid"];
  }>(children)
    ? children
    : null;
  const id = control?.props.id ?? generatedId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [
    control?.props["aria-describedby"],
    hint && hintId,
    error && errorId,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {control
        ? cloneElement(control, {
            id,
            "aria-describedby": describedBy || undefined,
            "aria-invalid": error ? true : control.props["aria-invalid"],
          })
        : children}
      {hint && (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "error" | "success" | "info";
}) {
  return (
    <div
      className={`notice ${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <span className="notice-icon">
        <ProductIcon
          name={
            tone === "error" ? "alert" : tone === "success" ? "check" : "info"
          }
          size={20}
        />
      </span>
      <div className="notice-content">{children}</div>
    </div>
  );
}

export function Status({ children }: { children: ReactNode }) {
  const value =
    typeof children === "string"
      ? children.trim().toLowerCase().replaceAll("_", " ")
      : "";
  const tone = [
    "recalled",
    "quarantined",
    "expired",
    "rejected",
    "suspended",
    "failed",
    "cancelled",
  ].includes(value)
    ? "danger"
    : [
          "pending",
          "pending review",
          "requested",
          "urgent",
          "draft",
          "paused",
        ].includes(value)
      ? "warning"
      : [
            "approved",
            "accepted",
            "active",
            "confirmed",
            "delivered",
            "completed",
            "fulfilled",
            "published",
          ].includes(value)
        ? "success"
        : "neutral";
  return <span className={`status status-${tone}`}>{children}</span>;
}

export function EmptyState({
  title,
  children,
  icon = "search",
}: {
  title: string;
  children?: ReactNode;
  icon?: ProductIconName;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">
        <ProductIcon name={icon} size={29} />
      </span>
      <h2>{title}</h2>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="loading-state" role="status">
      <span className="loading-ring" aria-hidden="true" />
      <span>Loading…</span>
    </div>
  );
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="password-control">
      <input {...props} type={revealed ? "text" : "password"} />
      <button
        type="button"
        aria-label={revealed ? "Hide password" : "Show password"}
        aria-pressed={revealed}
        onClick={() => setRevealed((value) => !value)}
      >
        {revealed ? "Hide" : "Show"}
      </button>
    </div>
  );
}
