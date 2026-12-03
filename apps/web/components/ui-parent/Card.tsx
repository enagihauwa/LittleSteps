import { createElement, type ReactNode, useId } from "react";

export type HeadingLevel = 2 | 3 | 4;

/**
 * A white panel. With a `title` it becomes a labelled region (<section>) with a real heading;
 * choose `headingLevel` to keep the page's heading order correct (the page title is the h1).
 */
export function Card({
  title,
  headingLevel = 2,
  children,
  footer,
  className = "",
}: {
  title?: string;
  headingLevel?: HeadingLevel;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  const classes = `flex flex-col gap-4 rounded-card bg-surface p-6 text-fg shadow-card ${className}`;

  const body = (
    <>
      {title
        ? createElement(
            `h${headingLevel}`,
            { id: headingId, className: "font-heading text-ui-xl font-bold" },
            title,
          )
        : null}
      <div>{children}</div>
      {footer ? <div className="border-t-2 border-border pt-4">{footer}</div> : null}
    </>
  );

  return title ? (
    <section aria-labelledby={headingId} className={classes}>
      {body}
    </section>
  ) : (
    <div className={classes}>{body}</div>
  );
}
