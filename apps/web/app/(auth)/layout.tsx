import type { ReactNode } from "react";

import { AuthShell, ChildScenery } from "@/components/shell";

/** Register, log in and password reset: the parent theme in a simple centred frame. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="relative isolate min-h-dvh bg-page font-body text-fg">
      <ChildScenery calm />
      <AuthShell>{children}</AuthShell>
    </div>
  );
}
