import { createElement, type ReactNode } from "react";

import type { HeadingLevel } from "./Card";

/**
 * Shown when there is nothing to display yet. It always explains what happened and, ideally,
 * offers the next step (`action`), so the screen is never a dead end. The picture is decorative.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  headingLevel?: HeadingLevel;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-10 text-center shadow-card">
      {icon ? (
        <div aria-hidden="true" className="text-ui-2xl">
          {icon}
        </div>
      ) : null}
      {createElement(`h${headingLevel}`, { className: "font-heading text-ui-xl font-bold" }, title)}
      {description ? <p className="max-w-md text-fg-muted">{description}</p> : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
