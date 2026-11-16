import type { ReactNode } from "react";

import { ChildShell } from "@/components/shell";
import { SessionWatcher } from "@/features/auth/SessionWatcher";

/**
 * Child mode (/play/...): the child theme with Home, Back and the grown-ups door.
 * Child routes must never link to external sites or show account details (docs/SECURITY.md).
 */
export default function ChildLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="child" className="min-h-dvh bg-page font-body text-fg">
      <SessionWatcher />
      <ChildShell>{children}</ChildShell>
    </div>
  );
}
