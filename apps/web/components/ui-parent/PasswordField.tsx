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
 * A password input with a show/hide toggle. The toggle is a real button with a STABLE name
 * ("Show password") and aria-pressed for its state (changing the name as well would announce the
 * state twice); it looks pressed when the password is visible, never submits the form, and keeps
 * keyboard focus when used.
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
        <div className="flex items-stretch gap-2">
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
          <button
            type="button"
            aria-pressed={visible}
            onClick={() => setVisible((value) => !value)}
            className="min-h-touch-parent shrink-0 cursor-pointer rounded-control border-2 border-border-strong bg-surface px-3 text-ui-sm font-semibold text-fg aria-pressed:border-transparent aria-pressed:bg-brand aria-pressed:text-on-brand"
          >
            Show password
          </button>
        </div>
        {error ? <FieldError id={errorId}>{error}</FieldError> : null}
      </div>
    );
  },
);
