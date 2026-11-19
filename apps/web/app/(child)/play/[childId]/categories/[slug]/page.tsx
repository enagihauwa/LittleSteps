import type { Metadata } from "next";

import { CategoryScreen } from "@/features/play/CategoryScreen";

export const metadata: Metadata = { title: "Lessons" };

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main id="main-content">
      <CategoryScreen slug={slug} />
    </main>
  );
}
