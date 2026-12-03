import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

import { Logo } from "./Logo";

/** Frame for the public pages: logo, log-in and sign-up links, and a footer with privacy and terms. */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b-4 border-rainbow-yellow bg-surface">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <Logo />
          <nav aria-label="Account" className="ml-auto flex items-center gap-2">
            <ButtonLink href={ROUTES.login} variant="ghost">
              Log in
            </ButtonLink>
            <ButtonLink href={ROUTES.register}>Create account</ButtonLink>
          </nav>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t-2 border-border bg-surface">
        <nav
          aria-label="Footer"
          className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-ui-sm text-fg-muted"
        >
          <Link
            href={ROUTES.privacy}
            className="inline-flex min-h-touch-parent items-center underline"
          >
            Privacy
          </Link>
          <Link
            href={ROUTES.terms}
            className="inline-flex min-h-touch-parent items-center underline"
          >
            Terms
          </Link>
          <span>LittleSteps. Made for parents and little learners.</span>
        </nav>
      </footer>
    </div>
  );
}
