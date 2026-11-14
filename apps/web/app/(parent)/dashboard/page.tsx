import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

/** Placeholder so the parent shell has a page. The real dashboard is TKT-066 (behind log-in, TKT-029). */
export default function DashboardPage() {
  return (
    <main id="main-content" className="flex flex-col gap-3 p-4 md:p-6">
      <h1 className="font-heading text-ui-xl font-bold">Dashboard</h1>
      <p className="text-fg-muted">Your children&apos;s progress will appear here.</p>
    </main>
  );
}
