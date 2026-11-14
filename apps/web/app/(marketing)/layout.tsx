import type { ReactNode } from "react";

/**
 * Landing, privacy and terms. Applies the parent theme (docs/DESIGN_SYSTEM.md); the full navigation shell
 * arrives in TKT-017.
 */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      {children}
    </div>
  );
}
