import type { ReactNode } from "react";

import { ChildScenery, ChildShell } from "@/components/shell";
import { SessionWatcher } from "@/features/auth/SessionWatcher";
import { BreakReminderProvider } from "@/features/break/BreakReminder";

/**
 * Child mode (/play/...): the child theme with Home, Back and the grown-ups door.
 * Child routes must never link to external sites or show account details (docs/SECURITY.md).
 * The parent's break reminder (TKT-060) wraps child mode, so it counts a whole visit.
 */
export default function ChildLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="child" className="relative isolate min-h-dvh bg-page font-body text-fg">
      <ChildScenery />
      <SessionWatcher />
      <BreakReminderProvider>
        <ChildShell>{children}</ChildShell>
      </BreakReminderProvider>
    </div>
  );
}
