import type { ReactNode } from "react";

/**
 * Child mode (/play/...). Placeholder layout; the real child shell arrives in TKT-017.
 * Child routes must never link to external sites or show account details (docs/SECURITY.md).
 */
export default function ChildLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
