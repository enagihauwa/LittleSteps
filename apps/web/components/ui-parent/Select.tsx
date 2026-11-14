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
      <select
        ref={ref}
        id={id}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${CONTROL_CLASSES} ${controlBorder(Boolean(error))}`}
        {...rest}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
});
