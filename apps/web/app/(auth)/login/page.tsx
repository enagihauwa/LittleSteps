import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Log in" };

/** Placeholder so the auth shell has a page. The real log-in form is TKT-029. */
export default function LoginPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-10">
      <h1 className="font-heading text-ui-xl font-bold">Log in</h1>
      <p className="text-fg-muted">Log in is coming soon.</p>
      <ButtonLink href={ROUTES.home} variant="secondary">
        Back to the home page
      </ButtonLink>
    </main>
  );
}
