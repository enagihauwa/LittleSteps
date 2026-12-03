import type { Metadata } from "next";

import { ParentGate } from "@/features/gate/ParentGate";

export const metadata: Metadata = { title: "Grown-ups only" };

export default function GrownUpsPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-10">
      <h1 className="font-heading text-kid-title font-bold">Grown-ups only</h1>
      <p className="text-fg-muted">Answer this question to open the parent area.</p>
      <ParentGate />
    </main>
  );
}
