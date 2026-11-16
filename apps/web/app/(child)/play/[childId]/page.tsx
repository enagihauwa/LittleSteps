import type { Metadata } from "next";

import { ChildHomePlaceholder } from "@/features/children/ChildHomePlaceholder";

export const metadata: Metadata = { title: "Child home" };

export default function ChildHomePage() {
  return (
    <main id="main-content" className="flex flex-col items-center gap-4 p-6 text-center">
      <ChildHomePlaceholder />
    </main>
  );
}
