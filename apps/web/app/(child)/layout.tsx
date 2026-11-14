import type { ReactNode } from "react";

/**
 * Child mode (/play/...). Applies the child theme (docs/DESIGN_SYSTEM.md); the full navigation shell
 * arrives in TKT-017.
 * Child routes must never link to external sites or show account details (docs/SECURITY.md).
 */
export default function ChildLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="child" className="min-h-dvh bg-page font-body text-fg">
      {children}
    </div>
  );
}
