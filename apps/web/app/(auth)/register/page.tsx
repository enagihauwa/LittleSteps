import type { Metadata } from "next";

import { RegisterForm } from "@/features/auth/RegisterForm";

export const metadata: Metadata = { title: "Create a parent account" };

export default function RegisterPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-10">
      <h1 className="font-heading text-kid-title font-bold">Create a parent account</h1>
      <p className="text-fg-muted">
        You set things up and stay in charge. Children never need an account.
      </p>
      <RegisterForm />
    </main>
  );
}
