import { type ComponentPropsWithoutRef, forwardRef } from "react";

import {
  CONTROL_CLASSES,
  controlBorder,
  FieldError,
  FieldHint,
  FieldLabel,
  useFieldIds,
} from "./Field";

export interface TextFieldProps extends Omit<ComponentPropsWithoutRef<"input">, "size"> {
  /** Always visible. A placeholder is never a substitute for a label. */
  label: string;
  hint?: string;
  /** The error message to show. Passing one marks the field invalid and announces it. */
  error?: string;
  className?: string;
}

/**
 * A labelled text input. The label, hint and error are programmatically tied to the input;
 * errors are announced when they appear. Works with react-hook-form's `register` (the ref is
 * forwarded) so the first invalid field can receive focus.
 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, required, id: idProp, className = "", type = "text", ...rest },
  ref,
) {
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
        type={type}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${CONTROL_CLASSES} ${controlBorder(Boolean(error))}`}
        {...rest}
      />
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
});
