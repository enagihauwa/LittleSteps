import type { Metadata } from "next";
import Link from "next/link";

import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Goodbye" };

export default function GoodbyePage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-10">
      <h1 className="font-heading text-kid-title font-bold">Your account has been deleted</h1>
      <p className="text-fg-muted">
        Everything about your account and your children&apos;s profiles has been erased. Thank you
        for trying LittleSteps.
      </p>
      <Link className="underline" href={ROUTES.home}>
        Back to the home page
      </Link>
    </main>
  );
}
