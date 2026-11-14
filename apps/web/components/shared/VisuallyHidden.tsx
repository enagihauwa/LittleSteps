import type { ReactNode } from "react";

/**
 * Text for screen readers only (for example the label of an icon-only button). It is hidden
 * visually but stays in the accessibility tree; `display: none` would remove it entirely.
 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
