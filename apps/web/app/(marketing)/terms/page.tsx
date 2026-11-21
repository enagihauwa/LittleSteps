import type { Metadata } from "next";

import { TermsOfUse } from "@/features/legal/TermsOfUse";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <main id="main-content">
      <TermsOfUse />
    </main>
  );
}
