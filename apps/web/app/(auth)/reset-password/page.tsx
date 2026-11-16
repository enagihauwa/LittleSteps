import type { Metadata } from "next";

import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-10">
      <h1 className="font-heading text-ui-xl font-bold">Choose a new password</h1>
      <ResetPasswordForm />
    </main>
  );
}
