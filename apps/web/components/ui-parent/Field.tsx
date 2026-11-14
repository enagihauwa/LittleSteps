import { type ReactNode, useId } from "react";

import { VisuallyHidden } from "@/components/shared/VisuallyHidden";

/** Ids that tie a form control to its hint and error text (aria-describedby). */
export function useFieldIds(idProp: string | undefined, hasHint: boolean, hasError: boolean) {
  const generated = useId();
  const id = idProp ?? generated;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hasHint ? hintId : null, hasError ? errorId : null].filter(Boolean).join(" ") || undefined;
  return { id, hintId, errorId, describedBy };
}

/**
 * A visible label. Required fields get an asterisk for sighted users and "(required)" for screen
 * readers. The space before them is a real text node: inside the hidden span it would be dropped
 * from the accessible name ("Nickname(required)").
 */
export function FieldLabel({
  htmlFor,
  required,
  children,
}: {
  htmlFor: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="text-ui-base font-medium text-fg">
      {children}
      {required ? (
        <>
          {" "}
          <span aria-hidden="true" className="text-on-danger">
            *
          </span>
          <VisuallyHidden>(required)</VisuallyHidden>
        </>
      ) : null}
    </label>
  );
}

export function FieldHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-ui-sm text-fg-muted">
      {children}
    </p>
  );
}

/** Errors are announced when they appear (role="alert") and are tied to the control by id. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-2 text-ui-sm font-medium text-on-danger"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 fill-current">
        <path d="M10 1.5 19 17.5H1L10 1.5Zm-1 6v5h2v-5H9Zm0 6.5v2h2v-2H9Z" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

/** Shared look of text-like controls (input, select). */
export const CONTROL_CLASSES =
  "min-h-touch-parent w-full rounded-control border-2 bg-surface px-3 py-2 text-ui-base text-fg " +
  "placeholder:text-fg-muted disabled:cursor-not-allowed disabled:opacity-60";

export function controlBorder(invalid: boolean): string {
  return invalid ? "border-danger-solid" : "border-border-strong";
}
