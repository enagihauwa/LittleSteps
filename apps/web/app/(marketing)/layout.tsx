import type { ReactNode } from "react";

import { ChildScenery, MarketingShell } from "@/components/shell";

/** Landing, privacy and terms: the parent theme with the public header and footer. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="relative isolate min-h-dvh bg-page font-body text-fg">
      <ChildScenery calm />
      <MarketingShell>{children}</MarketingShell>
    </div>
  );
}
