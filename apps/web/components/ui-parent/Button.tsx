import type { ComponentPropsWithoutRef, MouseEvent } from "react";

/** Every pairing is a declared, contrast-checked pair (styles/contrast-pairs.ts). */
export const BUTTON_VARIANTS = {
  primary: "bg-brand text-on-brand border-2 border-transparent",
  secondary: "bg-surface text-fg border-2 border-border-strong",
  danger: "bg-danger-solid text-on-danger-solid border-2 border-transparent",
  ghost: "bg-transparent text-link border-2 border-transparent underline underline-offset-4",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

export interface ButtonProps extends Omit<ComponentPropsWithoutRef<"button">, "type"> {
  variant?: ButtonVariant;
  /** Shows a spinner and ignores clicks, while keeping keyboard focus on the button. */
  loading?: boolean;
  fullWidth?: boolean;
  type?: "button" | "submit" | "reset";
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 animate-spin"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The parent-area button: compact, at least 44 px tall. While `loading` it uses aria-disabled
 * (not `disabled`) so keyboard focus is not thrown away mid-submit, and it blocks clicks and
 * form submission itself. Visible focus comes from the global focus ring.
 */
export function Button({
  variant = "primary",
  loading = false,
  fullWidth = false,
  type = "button",
  className = "",
  disabled,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault(); // also stops a submit button from submitting the form
      return;
    }
    onClick?.(event);
  }

  const classes = [
    "inline-flex min-h-touch-parent cursor-pointer items-center justify-center gap-2 rounded-control px-4 py-2",
    "text-ui-base font-semibold",
    "disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-progress",
    BUTTON_VARIANTS[variant],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={classes}
      {...rest}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}
