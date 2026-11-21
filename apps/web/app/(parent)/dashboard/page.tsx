import type { Metadata } from "next";

import { DashboardPage } from "@/features/dashboard/DashboardPage";

export const metadata: Metadata = { title: "Dashboard" };

/** The parent's landing page (behind log-in): a child's progress at a glance. */
export default function Dashboard() {
  return (
    <main id="main-content">
      <DashboardPage />
    </main>
  );
}
