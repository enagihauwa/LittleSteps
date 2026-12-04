import { type ComponentPropsWithoutRef, forwardRef } from "react";

import {
  CONTROL_CLASSES,
  controlBorder,
  FieldError,
  FieldHint,
  FieldLabel,
  useFieldIds,
} from "./Field";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<ComponentPropsWithoutRef<"select">, "children"> {
  label: string;
  options: SelectOption[];
  /** Text of an empty first option such as "Choose an age group". Omit when a value is preselected. */
  placeholder?: string;
  hint?: string;
  error?: string;
}

/**
 * A native select (best keyboard, screen-reader and mobile behaviour), with the same label,
 * hint and error handling as TextField. Works with react-hook-form's `register`.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, options, placeholder, hint, error, required, id: idProp, className = "", ...rest },
  ref,
) {
  const { id, hintId, errorId, describedBy } = useFieldIds(idProp, Boolean(hint), Boolean(error));

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <FieldLabel htmlFor={id} required={required}>
        {label}
      </FieldLabel>
      {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${CONTROL_CLASSES} ${controlBorder(Boolean(error))} cursor-pointer appearance-none pr-12`}
          {...rest}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {/* The browser's own arrow sits hard against the edge, so the arrow is drawn here with room around it. */}
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-fg"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
});
