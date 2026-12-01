import type { ReactNode } from "react";

import { ActiveChildProvider } from "@/features/children/ActiveChildProvider";
import { queryKeys } from "@/lib/query/query-keys";
import { isId, Prefetched } from "@/lib/server/prefetch";

export default async function ActiveChildLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ childId: string }>;
}) {
  const { childId } = await params;
  return (
    <Prefetched
      queries={
        isId(childId)
          ? [{ queryKey: queryKeys.children.detail(childId), path: `/children/${childId}` }]
          : []
      }
    >
      <ActiveChildProvider>{children}</ActiveChildProvider>
    </Prefetched>
  );
}
