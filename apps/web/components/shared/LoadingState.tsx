import { Mascot } from "@/components/ui-child";
import { Skeleton, SkeletonGroup } from "@/components/ui-parent";

/**
 * The standard "loading" placeholder. Announced to screen readers as "Loading" (role="status").
 * Parent variant: grey placeholder blocks. Child variant: Pip thinking, with the word "Loading".
 */
export function LoadingState({
  variant = "parent",
  label = "Loading",
}: {
  variant?: "parent" | "child";
  label?: string;
}) {
  if (variant === "child") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 p-6 text-center">
        <Mascot expression="thinking" size="md" />
        <p className="font-heading text-kid-title font-bold">{label}</p>
      </div>
    );
  }
  return (
    <SkeletonGroup label={label}>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </SkeletonGroup>
  );
}
