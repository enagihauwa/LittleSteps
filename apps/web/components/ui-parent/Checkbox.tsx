import { type ComponentPropsWithoutRef, forwardRef, type ReactNode } from "react";

import { FieldError, FieldHint, useFieldIds } from "./Field";

export interface CheckboxProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "children"
> {
  /** The text next to the box. It may contain links (for example to the privacy notice). */
  label: ReactNode;
  hint?: string;
  error?: string;
}

/**
 * A labelled checkbox. The whole row (box and text) is the click target, at least 44 px tall.
 * Hint and error are tied to the input and announced like other fields.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, error, required, id: idProp, className = "", ...rest },
  ref,
) {
  const { id, hintId, errorId, describedBy } = useFieldIds(idProp, Boolean(hint), Boolean(error));

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex min-h-touch-parent items-start gap-3">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="mt-2.5 size-6 shrink-0 cursor-pointer accent-brand"
          {...rest}
        />
        <label htmlFor={id} className="cursor-pointer py-2.5 text-ui-base text-fg">
          {label}
        </label>
      </div>
      {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
});
