"use client";

import { forwardRef, useState } from "react";

import {
  CONTROL_CLASSES,
  controlBorder,
  FieldError,
  FieldHint,
  FieldLabel,
  useFieldIds,
} from "./Field";
import type { TextFieldProps } from "./TextField";

export type PasswordFieldProps = Omit<TextFieldProps, "type">;

/**
 * A password input with a show/hide switch under it. The switch is a real button with role "switch"
 * and a STABLE name ("Show password") and aria-checked for its state (changing the name as well
 * would announce the state twice); the knob slides to the right when the password is visible. It
 * never submits the form and keeps keyboard focus when used.
 * Set `autoComplete` to "new-password" (register, change) or "current-password" (sign in) so
 * password managers behave.
 */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(
    { label, hint, error, required, id: idProp, className = "", autoComplete, ...rest },
    ref,
  ) {
    const [visible, setVisible] = useState(false);
    const { id, hintId, errorId, describedBy } = useFieldIds(idProp, Boolean(hint), Boolean(error));

    return (
      <div className={`flex flex-col gap-1.5 ${className}`}>
        <FieldLabel htmlFor={id} required={required}>
          {label}
        </FieldLabel>
        {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
        <input
          ref={ref}
          id={id}
          type={visible ? "text" : "password"}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          className={`${CONTROL_CLASSES} ${controlBorder(Boolean(error))}`}
          {...rest}
        />
        {error ? <FieldError id={errorId}>{error}</FieldError> : null}
        <button
          type="button"
          role="switch"
          aria-checked={visible}
          onClick={() => setVisible((value) => !value)}
          className="group inline-flex min-h-touch-parent cursor-pointer items-center gap-3 self-start text-ui-base font-semibold text-fg"
        >
          <span
            aria-hidden="true"
            className="relative h-7 w-12 shrink-0 rounded-full border-2 border-border-strong bg-surface transition-colors group-aria-checked:border-transparent group-aria-checked:bg-brand"
          >
            <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-border-strong transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-on-brand" />
          </span>
          Show password
        </button>
      </div>
    );
  },
);
