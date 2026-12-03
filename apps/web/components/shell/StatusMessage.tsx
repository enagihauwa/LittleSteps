import type { ReactNode } from "react";

import { Mascot } from "@/components/ui-child";

/**
 * A friendly full-page message for "not found" and "something went wrong". It never shows
 * technical details (they can contain personal data and mean nothing to a parent or child).
 * The child variant is bigger and simpler. Provides the page's <main id="main-content">.
 */
export function StatusMessage({
  title,
  children,
  actions,
  variant = "parent",
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  variant?: "parent" | "child";
}) {
  const child = variant === "child";
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-12 text-center"
    >
      <div aria-hidden="true">
        <Mascot expression={child ? "happy" : "thinking"} size="md" />
      </div>
      <div className="flex w-full flex-col items-center gap-5 rounded-xl border-4 border-rainbow-yellow bg-surface p-6 text-fg shadow-card">
        <h1
          className={
            child ? "font-heading text-kid-heading font-bold" : "font-heading text-ui-2xl font-bold"
          }
        >
          {title}
        </h1>
        <p className={child ? "text-kid-body" : "text-ui-lg text-fg-muted"}>{children}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">{actions}</div>
      </div>
    </main>
  );
}
