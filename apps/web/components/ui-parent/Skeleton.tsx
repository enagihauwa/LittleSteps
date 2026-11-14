import type { ReactNode } from "react";

import { VisuallyHidden } from "@/components/shared/VisuallyHidden";

/**
 * A grey placeholder block shown while content loads. Purely decorative (hidden from assistive
 * technology). Size it with classes, for example <Skeleton className="h-6 w-48" />.
 * The pulse is plain CSS, so the reduced-motion rules calm it automatically.
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-control bg-border ${className}`}
    />
  );
}

/**
 * Wrap skeletons in this so screen-reader users are told something is loading (they cannot see
 * the grey blocks). Replace the whole group with the real content when it arrives.
 */
export function SkeletonGroup({
  label = "Loading",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <VisuallyHidden>{label}</VisuallyHidden>
      {children}
    </div>
  );
}
