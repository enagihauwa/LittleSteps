import type { Metadata } from "next";

import { ChildHome } from "@/features/play/ChildHome";
import { queryKeys } from "@/lib/query/query-keys";
import { isId, Prefetched } from "@/lib/server/prefetch";

export const metadata: Metadata = { title: "Child home" };

export default async function ChildHomePage({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  return (
    <main id="main-content">
      <Prefetched
        queries={
          isId(childId)
            ? [
                {
                  queryKey: queryKeys.children.categories(childId),
                  path: `/children/${childId}/categories`,
                },
              ]
            : []
        }
      >
        <ChildHome />
      </Prefetched>
    </main>
  );
}
