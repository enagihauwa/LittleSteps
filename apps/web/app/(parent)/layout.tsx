import type { ReactNode } from "react";

/**
 * Parent area: dashboard, children, settings. Applies the parent theme (docs/DESIGN_SYSTEM.md); the full navigation shell
 * arrives in TKT-017.
 */
export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      {children}
    </div>
  );
}
