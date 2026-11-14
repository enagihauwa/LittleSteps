import type { ReactNode } from "react";

import { ParentShell } from "@/components/shell";

/** Parent area: dashboard, children, settings. Parent theme with top bar and navigation. */
export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      <ParentShell>{children}</ParentShell>
    </div>
  );
}
