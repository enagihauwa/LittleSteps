import type { Metadata } from "next";

import { StatusMessage } from "@/components/shell/StatusMessage";
import { ButtonLink } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for any address that does not exist. Uses the parent theme (grown-ups type addresses). */
export default function NotFound() {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      <StatusMessage
        title="We can't find that page"
        actions={<ButtonLink href={ROUTES.home}>Go to the home page</ButtonLink>}
      >
        The link may be old or mistyped. Nothing is wrong with your account.
      </StatusMessage>
    </div>
  );
}
