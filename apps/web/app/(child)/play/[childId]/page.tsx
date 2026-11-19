import type { Metadata } from "next";

import { ChildHome } from "@/features/play/ChildHome";

export const metadata: Metadata = { title: "Child home" };

export default function ChildHomePage() {
  return (
    <main id="main-content">
      <ChildHome />
    </main>
  );
}
