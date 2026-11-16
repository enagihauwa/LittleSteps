import type { ReactNode } from "react";

import { ParentFrame } from "@/features/auth/ParentFrame";

/** Parent area: dashboard, children, settings. Parent theme with top bar and navigation. */
export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      <ParentFrame>{children}</ParentFrame>
    </div>
  );
}
