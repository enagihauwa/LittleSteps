import type { Metadata } from "next";

import { PrivacyNotice } from "@/features/legal/PrivacyNotice";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <main id="main-content">
      <PrivacyNotice />
    </main>
  );
}
