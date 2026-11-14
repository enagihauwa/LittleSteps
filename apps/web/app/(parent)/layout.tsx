import type { ReactNode } from "react";

/** Parent area: dashboard, children, settings. Placeholder layout; the real shell arrives in TKT-017. */
export default function ParentLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
