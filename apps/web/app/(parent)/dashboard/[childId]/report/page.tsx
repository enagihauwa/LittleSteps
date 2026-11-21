import type { Metadata } from "next";

import { ReportPage } from "@/features/dashboard/ReportPage";

export const metadata: Metadata = { title: "Progress report" };

export default async function Report({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  return (
    <main id="main-content">
      <ReportPage childId={childId} />
    </main>
  );
}
