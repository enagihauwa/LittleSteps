import type { Metadata } from "next";

import { RewardsShelf } from "@/features/rewards/RewardsShelf";

export const metadata: Metadata = { title: "My badges" };

export default function RewardsPage() {
  return (
    <main id="main-content">
      <RewardsShelf />
    </main>
  );
}
