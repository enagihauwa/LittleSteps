import type { Metadata } from "next";

import { SettingsPage } from "@/features/settings/SettingsPage";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4 md:p-6">
      <h1 className="font-heading text-kid-title font-bold">Settings</h1>
      <SettingsPage />
    </main>
  );
}
