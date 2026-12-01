import type { Metadata } from "next";

import { CategoryScreen } from "@/features/play/CategoryScreen";
import { queryKeys } from "@/lib/query/query-keys";
import { safeCategorySlug } from "@/lib/routes";
import { isId, Prefetched } from "@/lib/server/prefetch";

export const metadata: Metadata = { title: "Lessons" };

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ childId: string; slug: string }>;
}) {
  const { childId, slug } = await params;
  const safe = safeCategorySlug(slug);
  return (
    <main id="main-content">
      <Prefetched
        queries={
          isId(childId) && safe
            ? [
                {
                  queryKey: queryKeys.children.lessons(childId, safe),
                  path: `/children/${childId}/categories/${safe}/lessons`,
                },
              ]
            : []
        }
      >
        <CategoryScreen slug={slug} />
      </Prefetched>
    </main>
  );
}
