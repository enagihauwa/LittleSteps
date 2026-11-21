import type { Metadata } from "next";

import { HistoryPage } from "@/features/dashboard/HistoryPage";

export const metadata: Metadata = { title: "Activity history" };

export default async function History({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  return (
    <main id="main-content">
      <HistoryPage childId={childId} />
    </main>
  );
}
