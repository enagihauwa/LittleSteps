import type { ReactNode } from "react";

import { ChildScenery } from "@/components/shell";
import { ParentFrame } from "@/features/auth/ParentFrame";

/** Parent area: dashboard, children, settings. Parent theme with top bar and navigation. */
export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="relative isolate min-h-dvh bg-page font-body text-fg">
      <ChildScenery calm sunOnWideOnly />
      <ParentFrame>{children}</ParentFrame>
    </div>
  );
}
