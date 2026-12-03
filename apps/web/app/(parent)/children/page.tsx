import type { Metadata } from "next";

import { ChildrenPage } from "@/features/children/ChildrenPage";

export const metadata: Metadata = { title: "Children" };

export default function Children() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-6">
      <h1 className="font-heading text-kid-title font-bold">Children</h1>
      <ChildrenPage />
    </main>
  );
}
